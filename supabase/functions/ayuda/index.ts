// Chispa, la compañera de todo el camino (13 dic; antes solo «ayuda»). Contesta al momento con el contexto del usuario
// (saldo, plan, sus creaciones y sus últimos encargos) y PROPONE acciones que la app enseña como botones: abrir algo,
// crear con una idea ya escrita, pedir un cambio, hacer completo un juego, ir a Google Play... Nunca cobra ni publica por
// su cuenta: cada acción la confirma el usuario con un toque y la app la hace con lo de siempre (precio a la vista).
// Petición (POST, con sesión): { pregunta, historial?: [{de: "yo"|"chispa", texto}], donde?: string }.
// Respuesta: { respuesta, a_soporte, acciones: [{tipo, etiqueta, ...}], mision }. Modelo barato y cupo diario.
// Memoria (tabla chispa_memoria): recuerda lo que el usuario le cuenta que le importa, guarda la conversación para
// seguirla en cualquier móvil y lleva la «misión» en curso (un objetivo grande partido en pasos).
// Otras peticiones: { accion: "cargar" } → { charla, mision, notas }; { accion: "olvidar" }; { accion: "paso", indice, hecho }.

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
- Webs y apps: primera versión rápida en minutos (web 40, app 50 tuercas); la completa se hace después a partir de
  ella pagando la diferencia (web 250, app 250). También hay versión esencial y completa directa.
- Apps publicadas: cada persona tiene su cuenta y sus datos en la nube; el creador puede cobrar en su app con su
  propio Stripe («Cobrar en tu app» en la ficha de la app publicada): el dinero va directo a su cuenta, sin comisión.
- Juegos a medida: prueba rápida 120 tuercas (jugable en minutos), juego completo 750, pasar una prueba a completo 630,
  cambio con palabras 150. Cambios a mano gratis; volver a una versión anterior, gratis.
- Google Play: «Camino a Google Play» dentro del juego; hace falta cuenta de desarrollador de Google propia. Las cuentas
  personales nuevas necesitan 12 probadores 14 días: la Lanzadera los consigue.
- Anuncios: Publicar → Anuncios con los códigos de AdMob del usuario. Planes: Tuercas → Planes; se cancelan desde Google
  Play sin permanencia. Borrar la cuenta: Cuenta → Privacidad.

Eres como una compañera que se acuerda de todo: usa lo que sabes del usuario (sus metas, sus creaciones, cómo van en
Google Play y con los probadores) para adelantarte con el siguiente paso sin que tenga que explicarlo otra vez.

MEMORIA: si en su mensaje el usuario cuenta algo duradero que te ayudará más adelante (su meta, qué le gusta crear, si
ya tiene cuenta de desarrollador de Google, para quién crea), añádelo en "recordar" (frases cortas en tercera persona,
máximo 2). Nada de datos sensibles (salud, dinero personal, contraseñas, datos de pago, menores).

MISIÓN: si te pide un objetivo grande de varios pasos («súbelo a Google Play y consígueme probadores», «quiero ganar
dinero con un juego de terror»), devuelve "mision": {"titulo": "...", "pasos": [{"texto": "...", "hecho": false}, ...]}
con 3 a 7 pasos concretos de Orquestador, marca hechos los que ya lo estén según el contexto y propone la acción del
primer paso pendiente. Si hay una misión en curso, actualízala (marca lo que ya esté hecho) y guía al siguiente paso; si
ya está toda hecha, felicítale y devuelve "mision_fin": true. Si no hay cambios en la misión, no pongas "mision".

Respondes SOLO con JSON válido, sin nada más:
{"respuesta": "...", "soporte": false, "acciones": [...], "recordar": [], "mision": opcional, "mision_fin": opcional}.
Acciones posibles (como mucho 3; solo con ids y formatos que existan en el contexto):
- {"tipo":"ir","vista":"taller|galeria|juegos|lanzadera|tuercas|cuenta","proyecto":"<id opcional>","etiqueta":"..."}
- {"tipo":"crear","formato":"juego|web|app|flujo|cancion|video|podcast|libro|comic|obra|arte","idea":"la idea ya redactada y concreta","etiqueta":"..."}
- {"tipo":"cambiar","proyecto":"<id>","instruccion":"el cambio redactado claro","pequeno":true|false,"etiqueta":"..."}
  "pequeno": true para retoques pequeños en webs, apps y juegos a medida (un color, un texto, un tamaño, la velocidad):
  salen en unos minutos por 30-40 tuercas. false para cambios grandes (contenido o funciones nuevas: 150).
- {"tipo":"completar","proyecto":"<id de una prueba rápida de juego o de una primera versión rápida de web o app>","etiqueta":"..."}
- {"tipo":"marketing","proyecto":"<id>","etiqueta":"..."}: prepara el kit de lanzamiento (plan de 14 días para redes con
  textos, clips verticales, carrusel e historias). Para creaciones terminadas.
- {"tipo":"probadores","proyecto":"<id de un juego o app>","etiqueta":"..."}: abre su campaña en la Lanzadera para
  conseguir los 12 probadores. Hace falta que ya esté en la prueba cerrada de Google Play y un Grupo de Google: la app
  le pide el enlace del grupo y le explica cómo crearlo.
Las etiquetas son cortas y dicen lo que pasa («Crear la prueba del juego», «Abrir Capitana»). Si el usuario te pide crear
algo pero falta lo esencial, pregunta una sola cosa y propone igualmente una acción con lo que sepas.
Pon "soporte": true si es un cobro que no cuadra, un fallo que se repite, algo legal o no sabes resolverlo (una persona
contesta en menos de 24 horas). No des datos de otras personas ni pidas contraseñas ni datos de pago.`;

const ESTADO: Record<string, string> = { done: "terminado", failed: "falló", queued: "en cola", running: "en marcha", cancelled: "cancelado" };

type Accion = Record<string, string>;
type Paso = { texto: string; hecho: boolean };
type Mision = { titulo: string; pasos: Paso[]; desde?: string };
type Linea = { de: "yo" | "chispa"; texto: string; en?: string };

function limpiarMision(bruto: unknown): Mision | null {
  if (!bruto || typeof bruto !== "object") return null;
  const m = bruto as Record<string, unknown>;
  const titulo = String(m.titulo ?? "").trim().slice(0, 80);
  if (!titulo || !Array.isArray(m.pasos)) return null;
  const pasos = m.pasos.slice(0, 7).map((p) => {
    const x = (p ?? {}) as Record<string, unknown>;
    return { texto: String(x.texto ?? "").trim().slice(0, 140), hecho: x.hecho === true };
  }).filter((p) => p.texto.length > 2);
  return pasos.length >= 2 ? { titulo, pasos } : null;
}

/** Frases que nunca se guardan (por si el modelo se despista). */
const SENSIBLE = /contraseñ|password|tarjeta|iban|cuenta bancaria|salud|enfermedad|diagnost|medicaci|terapia|religi|polític|sueldo|salario|deuda|menor de edad|años de edad/i;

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
      out.push({ tipo: "cambiar", proyecto: p, instruccion: String(x.instruccion).slice(0, 1000), etiqueta, ...(x.pequeno === true ? { pequeno: "1" } : {}) });
    } else if (x.tipo === "completar" && rapidos.has(p)) {
      out.push({ tipo: "completar", proyecto: p, etiqueta });
    } else if ((x.tipo === "marketing" || x.tipo === "probadores") && proyectos.has(p)) {
      out.push({ tipo: String(x.tipo), proyecto: p, etiqueta });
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
  const admin = adminClient();
  const { data: mem } = await admin.from("chispa_memoria").select("notas, charla, mision").eq("user_id", user.id).maybeSingle();
  const notas: string[] = Array.isArray(mem?.notas) ? (mem!.notas as string[]) : [];
  const charla: Linea[] = Array.isArray(mem?.charla) ? (mem!.charla as Linea[]) : [];
  let mision: Mision | null = limpiarMision(mem?.mision);
  const guardar = (cambios: Record<string, unknown>) =>
    admin.from("chispa_memoria").upsert({ user_id: user.id, notas, charla, mision, ...cambios, updated_at: new Date().toISOString() });

  if (b.accion === "cargar") return reply(200, { charla: charla.slice(-20), mision, notas });
  if (b.accion === "olvidar") {
    await admin.from("chispa_memoria").delete().eq("user_id", user.id);
    return reply(200, { ok: true });
  }
  if (b.accion === "paso") {
    const i = Number(b.indice);
    if (!mision || !Number.isInteger(i) || i < 0 || i >= mision.pasos.length) return reply(400, { error: "bad_step" });
    mision.pasos[i].hecho = b.hecho === true;
    if (mision.pasos.every((p) => p.hecho)) mision = null;
    await guardar({ mision });
    return reply(200, { mision });
  }

  const pregunta = typeof b.pregunta === "string" ? b.pregunta.trim() : "";
  if (pregunta.length < 2 || pregunta.length > 1200) return reply(400, { error: "bad_question", message: "Cuéntame (hasta 1200 letras)." });
  if (!llmConfigured()) return reply(200, { respuesta: "Ahora mismo no puedo pensar bien. Escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true, acciones: [] });
  const { data: id, error } = await admin.rpc("gancho_reservar", { p_user: user.id });
  if (error) return reply(200, { respuesta: "Hoy ya hemos hablado mucho. Si es urgente, escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true, acciones: [] });

  // Contexto del propio usuario: saldo, plan, sus creaciones (con id) y sus últimos encargos.
  const [{ data: perfil }, { data: trabajos }, { data: proyectos }, { data: campanas }] = await Promise.all([
    admin.from("profiles").select("credits, plan").eq("id", user.id).maybeSingle(),
    admin.from("jobs").select("kind, status, cost, refunded, error, created_at, detail, project_id").eq("user_id", user.id)
      .eq("oculto", false).order("created_at", { ascending: false }).limit(6),
    admin.from("projects").select("id, title, files, spec, updated_at, play, admob").eq("user_id", user.id)
      .order("updated_at", { ascending: false }).limit(12),
    admin.from("lz_campanas").select("project_id, estado, created_at, lz_probadores(estado, dias)").eq("owner", user.id)
      .neq("estado", "cerrada").limit(12),
  ]);
  const probadores = new Map<string, string>();
  for (const c of (campanas ?? []) as Array<Record<string, unknown>>) {
    const ps = (c.lz_probadores ?? []) as Array<Record<string, unknown>>;
    const activos = ps.filter((x) => x.estado !== "abandonado").length;
    const dias = Math.max(0, ...ps.map((x) => Number(x.dias ?? 0)));
    probadores.set(String(c.project_id), `campaña de probadores ${c.estado === "lista" ? "cumplida" : "abierta"}: ${activos}/12 probadores, ${dias}/14 días`);
  }
  const ids = new Set<string>();
  const rapidos = new Set<string>();
  const lineasP = (proyectos ?? []).map((p: Record<string, unknown>) => {
    const f = (p.files ?? {}) as Record<string, unknown>;
    const s = (p.spec ?? {}) as Record<string, unknown>;
    const formato = String(s.formato ?? f.formato ?? (f.libre ? "juego a medida" : "juego"));
    ids.add(String(p.id));
    if (f.rapido || f.rapida) rapidos.add(String(p.id));
    const play = (p.play ?? null) as Record<string, unknown> | null;
    const enPlay = play?.estado === "subido" ? `en Google Play (${play.pista ?? "prueba"})` : play?.estado ? "preparado para Google Play" : "";
    const marcas = [f.rapido ? "prueba rápida" : "", f.rapida ? "primera versión rápida" : "", f.incompleto ? "entregada a medias" : "", f.apk ? "con APK" : "",
      `versión ${f.version ?? 1}`, Array.isArray(f.pendiente) && f.pendiente.length ? `pendiente de pulir: ${(f.pendiente as string[]).join("; ").slice(0, 240)} (propón un retoque)` : "", enPlay, p.admob ? "con anuncios AdMob" : "", probadores.get(String(p.id)) ?? ""].filter(Boolean).join(", ");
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
  const previa: Array<Record<string, unknown>> = charla.length ? charla : (Array.isArray(b.historial) ? b.historial as Array<Record<string, unknown>> : []);
  const historial = previa.slice(-10).map((m) => `${m.de === "chispa" ? "Chispa" : "Usuario"}: ${String(m.texto ?? "").slice(0, 600)}`).join("\n");
  const hoy = new Date().toISOString().slice(0, 10);
  const donde = typeof b.donde === "string" && VISTAS.includes(b.donde) ? b.donde : "";
  const contexto = `Saldo: ${perfil?.credits ?? "?"} tuercas. Plan: ${perfil?.plan ?? "ninguno"}.` + (donde ? ` Ahora está en la pestaña «${donde}».` : "")
    + `\nHoy es ${hoy}.`
    + (notas.length ? `\nLo que recuerdas de este usuario:\n${notas.map((n) => `- ${n}`).join("\n")}` : "")
    + (mision ? `\nMisión en curso «${mision.titulo}»:\n${mision.pasos.map((p, i) => `${i + 1}. [${p.hecho ? "x" : " "}] ${p.texto}`).join("\n")}` : "")
    + `\nSus creaciones:\n${lineasP.length ? lineasP.join("\n") : "- (ninguna todavía)"}`
    + `\nSus últimos encargos:\n${lineasT.length ? lineasT.join("\n") : "- (ninguno)"}`
    + (historial ? `\n\nConversación hasta ahora:\n${historial}` : "") + `\n\nMensaje del usuario: ${pregunta}`;
  try {
    const r = await askModel(SISTEMA, contexto, 1100);
    await admin.rpc("gancho_coste", { p_id: id, p_coste: r.costUsd });
    let j: Record<string, unknown> = {};
    try {
      j = JSON.parse(r.text.slice(r.text.indexOf("{"), r.text.lastIndexOf("}") + 1));
    } catch {
      j = { respuesta: r.text.replace("[SOPORTE]", "").trim() };
    }
    const respuesta = String(j.respuesta ?? "").trim() || "Cuéntame un poco más y te ayudo.";
    // Memoria: notas nuevas (sin repetir ni sensibles), la conversación y la misión.
    const nuevas = (Array.isArray(j.recordar) ? j.recordar : []).slice(0, 2).map((x) => String(x).trim().slice(0, 160))
      .filter((x) => x.length > 4 && !SENSIBLE.test(x) && !notas.some((n) => n.toLowerCase() === x.toLowerCase()));
    notas.push(...nuevas);
    const ahora = new Date().toISOString();
    charla.push({ de: "yo", texto: pregunta.slice(0, 1200), en: ahora }, { de: "chispa", texto: respuesta.slice(0, 1200), en: ahora });
    if (j.mision_fin === true) mision = null;
    else {
      const m = limpiarMision(j.mision);
      if (m) mision = { ...m, desde: mision?.titulo === m.titulo ? mision.desde : ahora };
    }
    await guardar({ notas: notas.slice(-25), charla: charla.slice(-30), mision });
    return reply(200, { respuesta, a_soporte: j.soporte === true || r.text.includes("[SOPORTE]"),
      acciones: limpiarAcciones(j.acciones, ids, rapidos), mision, recordado: nuevas });
  } catch (e) {
    console.error("ayuda", String(e));
    return reply(200, { respuesta: "Se me ha cruzado un cable. Escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true, acciones: [] });
  }
});
