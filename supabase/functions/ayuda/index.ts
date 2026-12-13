// Chispa, la compañera de todo el camino (13 dic; antes solo «ayuda»). Contesta al momento con el contexto del usuario
// (saldo, plan, sus creaciones y sus últimos encargos) y PROPONE acciones que la app enseña como botones: abrir algo,
// crear con una idea ya escrita, pedir un cambio, hacer completo un juego, ir a Google Play... Nunca cobra ni publica por
// su cuenta: cada acción la confirma el usuario con un toque y la app la hace con lo de siempre (precio a la vista).
// Petición (POST, con sesión): { pregunta, historial?: [{de: "yo"|"chispa", texto}], donde?: string }.
// Respuesta: { respuesta, a_soporte, acciones: [{tipo, etiqueta, ...}] }. Modelo barato y cupo diario.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { askModel, llmConfigured } from "../_shared/llm.ts";

const FORMATOS = ["juego", "web", "app", "flujo", "cancion", "video", "podcast", "libro", "comic", "obra", "arte"];
const VISTAS = ["taller", "galeria", "juegos", "lanzadera", "tuercas", "cuenta"];

const SISTEMA = `Eres Chispa, la mascota y compañera de Orquestador: acompañas al usuario en TODO el camino para que le sea
pan comido: idea → crear → probar → cambiar → hacerlo completo → monetizar → Google Play → 12 probadores → promocionar.
Orquestador crea con IA juegos, apps, webs, automatizaciones, libros, cuentos, cómics, canciones, vídeos, pódcast y arte.
Hablas en español, cercana, breve (máximo 70 palabras), con el siguiente paso claro. Siempre que puedas, PROPÓN acciones.

Datos que usas tal cual (no inventes otros):
- Tuercas: se ve el precio antes de cobrar; si una creación falla se devuelven todas, siempre. Una prueba rápida de
  juego que se queda a medias entrega lo último que funcionaba.
- Juegos a medida: prueba rápida 120 tuercas (jugable en minutos), juego completo 750, pasar una prueba a completo 630,
  cambio con palabras 150. Cambios a mano gratis; volver a una versión anterior, gratis.
- Google Play: «Camino a Google Play» dentro del juego; hace falta cuenta de desarrollador de Google propia. Las cuentas
  personales nuevas necesitan 12 probadores 14 días: la Lanzadera los consigue.
- Anuncios: Publicar → Anuncios con los códigos de AdMob del usuario. Planes: Tuercas → Planes; se cancelan desde Google
  Play sin permanencia. Borrar la cuenta: Cuenta → Privacidad.

Respondes SOLO con JSON válido, sin nada más: {"respuesta": "...", "soporte": false, "acciones": [...]}.
Acciones posibles (como mucho 3; solo con ids y formatos que existan en el contexto):
- {"tipo":"ir","vista":"taller|galeria|juegos|lanzadera|tuercas|cuenta","proyecto":"<id opcional>","etiqueta":"..."}
- {"tipo":"crear","formato":"juego|web|app|flujo|cancion|video|podcast|libro|comic|obra|arte","idea":"la idea ya redactada y concreta","etiqueta":"..."}
- {"tipo":"cambiar","proyecto":"<id>","instruccion":"el cambio redactado claro","etiqueta":"..."}
- {"tipo":"completar","proyecto":"<id de una prueba rápida de juego>","etiqueta":"..."}
Las etiquetas son cortas y dicen lo que pasa («Crear la prueba del juego», «Abrir Capitana»). Si el usuario te pide crear
algo pero falta lo esencial, pregunta una sola cosa y propone igualmente una acción con lo que sepas.
Pon "soporte": true si es un cobro que no cuadra, un fallo que se repite, algo legal o no sabes resolverlo (una persona
contesta en menos de 24 horas). No des datos de otras personas ni pidas contraseñas ni datos de pago.`;

const ESTADO: Record<string, string> = { done: "terminado", failed: "falló", queued: "en cola", running: "en marcha", cancelled: "cancelado" };

type Accion = Record<string, string>;

function limpiarAcciones(bruto: unknown, proyectos: Set<string>, rapidos: Set<string>): Accion[] {
  if (!Array.isArray(bruto)) return [];
  const out: Accion[] = [];
  for (const a of bruto.slice(0, 3)) {
    if (!a || typeof a !== "object") continue;
    const x = a as Record<string, unknown>;
    const etiqueta = String(x.etiqueta ?? "").slice(0, 48);
    const p = String(x.proyecto ?? "");
    if (!etiqueta) continue;
    if (x.tipo === "ir" && VISTAS.includes(String(x.vista))) {
      out.push({ tipo: "ir", vista: String(x.vista), etiqueta, ...(p && proyectos.has(p) ? { proyecto: p } : {}) });
    } else if (x.tipo === "crear" && FORMATOS.includes(String(x.formato)) && String(x.idea ?? "").trim().length > 3) {
      out.push({ tipo: "crear", formato: String(x.formato), idea: String(x.idea).slice(0, 1200), etiqueta });
    } else if (x.tipo === "cambiar" && proyectos.has(p) && String(x.instruccion ?? "").trim().length > 3) {
      out.push({ tipo: "cambiar", proyecto: p, instruccion: String(x.instruccion).slice(0, 1000), etiqueta });
    } else if (x.tipo === "completar" && rapidos.has(p)) {
      out.push({ tipo: "completar", proyecto: p, etiqueta });
    }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized" });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const pregunta = typeof b.pregunta === "string" ? b.pregunta.trim() : "";
  if (pregunta.length < 2 || pregunta.length > 1200) return reply(400, { error: "bad_question", message: "Cuéntame (hasta 1200 letras)." });
  if (!llmConfigured()) return reply(200, { respuesta: "Ahora mismo no puedo pensar bien. Escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true, acciones: [] });
  const admin = adminClient();
  const { data: id, error } = await admin.rpc("gancho_reservar", { p_user: user.id });
  if (error) return reply(200, { respuesta: "Hoy ya hemos hablado mucho. Si es urgente, escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true, acciones: [] });

  // Contexto del propio usuario: saldo, plan, sus creaciones (con id) y sus últimos encargos.
  const [{ data: perfil }, { data: trabajos }, { data: proyectos }] = await Promise.all([
    admin.from("profiles").select("credits, plan").eq("id", user.id).maybeSingle(),
    admin.from("jobs").select("kind, status, cost, refunded, error, created_at, detail, project_id").eq("user_id", user.id)
      .eq("oculto", false).order("created_at", { ascending: false }).limit(6),
    admin.from("projects").select("id, title, files, spec, updated_at").eq("user_id", user.id)
      .order("updated_at", { ascending: false }).limit(12),
  ]);
  const ids = new Set<string>();
  const rapidos = new Set<string>();
  const lineasP = (proyectos ?? []).map((p: Record<string, unknown>) => {
    const f = (p.files ?? {}) as Record<string, unknown>;
    const s = (p.spec ?? {}) as Record<string, unknown>;
    const formato = String(s.formato ?? f.formato ?? (f.libre ? "juego a medida" : "juego"));
    ids.add(String(p.id));
    if (f.rapido) rapidos.add(String(p.id));
    const marcas = [f.rapido ? "prueba rápida" : "", f.incompleto ? "entregada a medias" : "", f.apk ? "con APK" : "",
      `versión ${f.version ?? 1}`].filter(Boolean).join(", ");
    return `- id ${p.id}: «${p.title}» (${formato}; ${marcas})`;
  });
  const lineasT = (trabajos ?? []).map((t: Record<string, unknown>) => {
    const d = (t.detail ?? {}) as Record<string, unknown>;
    const que = String(d.modo ?? t.kind ?? "encargo");
    const fecha = String(t.created_at ?? "").slice(0, 16).replace("T", " ");
    const estado = ESTADO[String(t.status)] ?? String(t.status);
    const dinero = Number(t.cost ?? 0) > 0 ? `, ${t.cost} tuercas${t.status === "failed" ? (t.refunded ? " (devueltas)" : " (sin devolver)") : ""}` : "";
    const fallo = t.status === "failed" && t.error ? ` — motivo: ${String(t.error).slice(0, 120)}` : "";
    return `- ${fecha} ${que}: ${estado}${dinero}${fallo}`;
  });
  const historial = Array.isArray(b.historial) ? (b.historial as Array<Record<string, unknown>>).slice(-8)
    .map((m) => `${m.de === "chispa" ? "Chispa" : "Usuario"}: ${String(m.texto ?? "").slice(0, 600)}`).join("\n") : "";
  const donde = typeof b.donde === "string" && VISTAS.includes(b.donde) ? b.donde : "";
  const contexto = `Saldo: ${perfil?.credits ?? "?"} tuercas. Plan: ${perfil?.plan ?? "ninguno"}.` + (donde ? ` Ahora está en la pestaña «${donde}».` : "")
    + `\nSus creaciones:\n${lineasP.length ? lineasP.join("\n") : "- (ninguna todavía)"}`
    + `\nSus últimos encargos:\n${lineasT.length ? lineasT.join("\n") : "- (ninguno)"}`
    + (historial ? `\n\nConversación hasta ahora:\n${historial}` : "") + `\n\nMensaje del usuario: ${pregunta}`;
  try {
    const r = await askModel(SISTEMA, contexto, 700);
    await admin.rpc("gancho_coste", { p_id: id, p_coste: r.costUsd });
    let j: Record<string, unknown> = {};
    try {
      j = JSON.parse(r.text.slice(r.text.indexOf("{"), r.text.lastIndexOf("}") + 1));
    } catch {
      j = { respuesta: r.text.replace("[SOPORTE]", "").trim() };
    }
    const respuesta = String(j.respuesta ?? "").trim() || "Cuéntame un poco más y te ayudo.";
    return reply(200, { respuesta, a_soporte: j.soporte === true || r.text.includes("[SOPORTE]"),
      acciones: limpiarAcciones(j.acciones, ids, rapidos) });
  } catch (e) {
    console.error("ayuda", String(e));
    return reply(200, { respuesta: "Se me ha cruzado un cable. Escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true, acciones: [] });
  }
});
