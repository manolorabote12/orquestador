// Ayuda con Chispa (13 dic): respuesta al momento a las dudas del usuario, con SU contexto (saldo, plan y sus últimos
// encargos con su estado y si se devolvieron las tuercas). El soporte lento es la queja más repetida de Base44:
// aquí lo normal se responde en segundos y lo demás va a soporte con un plazo prometido.
// Petición (POST, con sesión): { pregunta, historial?: [{de: "yo"|"chispa", texto}] }.
// Respuesta: { respuesta, a_soporte: boolean }. Gratis, con el modelo barato y el mismo cupo diario de Chispa.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { askModel, llmConfigured } from "../_shared/llm.ts";

const SISTEMA = `Eres Chispa, la mascota y ayudante de Orquestador, una app para crear con IA juegos, apps, webs,
libros, cuentos, cómics, canciones, vídeos, pódcast y arte, y llevarlos a Google Play, monetizarlos y promocionarlos.
Respondes en español, cercana y breve (máximo 90 palabras), con pasos concretos dentro de la app.

Datos que debes usar tal cual (no inventes otros):
- Las tuercas son la moneda: se ve el precio antes de cobrar. Si una creación falla, se devuelven TODAS las tuercas,
  siempre y solas; si una prueba rápida de juego se queda a medias, se entrega lo último que funcionaba.
- Precios de juegos a medida: prueba rápida 120, juego completo 750, pasar una prueba a completo 630, cambio con palabras 150.
- Cambios: en «Mis juegos» o «Mis creaciones» → la ficha → cambios a mano (gratis) o con palabras. Hay versiones y
  se puede volver a una anterior gratis.
- Google Play: abrir el juego → «Camino a Google Play». Hace falta cuenta de desarrollador de Google propia (pago único
  a Google). Las cuentas personales nuevas necesitan 12 probadores 14 días: lo resuelve la pestaña Lanzadera.
- Anuncios: Publicar → Anuncios, con sus propios códigos de AdMob.
- Planes: Tuercas → Planes. Se cancelan desde Google Play (Tuercas → «Gestionar o cancelar mi plan»), sin permanencia.
- Borrar la cuenta: Cuenta → Privacidad → «Borrar mi cuenta».
- Un APK de más de 50 MB tarda hasta 2 horas en aparecer: se prepara aparte.

Reglas:
- Usa el contexto del usuario (sus encargos recientes) para responder sobre SUS casos: si algo falló, dile si se le
  devolvieron las tuercas.
- No prometas lo que no sabes, no des datos de otras personas y no pidas contraseñas ni datos de pago.
- Si es un cobro que no cuadra, un fallo que se repite, algo legal o no sabes resolverlo, dilo y termina tu respuesta
  exactamente con la etiqueta [SOPORTE] (una persona contesta en menos de 24 horas).`;

const ESTADO: Record<string, string> = { done: "terminado", failed: "falló", queued: "en cola", running: "en marcha", cancelled: "cancelado" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized" });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const pregunta = typeof b.pregunta === "string" ? b.pregunta.trim() : "";
  if (pregunta.length < 2 || pregunta.length > 1200) return reply(400, { error: "bad_question", message: "Cuéntame tu duda (hasta 1200 letras)." });
  if (!llmConfigured()) return reply(200, { respuesta: "Ahora mismo no puedo pensar bien. Escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true });
  const admin = adminClient();
  const { data: id, error } = await admin.rpc("gancho_reservar", { p_user: user.id });
  if (error) return reply(200, { respuesta: "Hoy ya me has preguntado mucho. Si es urgente, escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true });

  // Contexto del propio usuario: saldo, plan y sus 6 últimos encargos.
  const [{ data: perfil }, { data: trabajos }] = await Promise.all([
    admin.from("profiles").select("credits, plan").eq("id", user.id).maybeSingle(),
    admin.from("jobs").select("kind, status, cost, refunded, error, created_at, detail").eq("user_id", user.id)
      .eq("oculto", false).order("created_at", { ascending: false }).limit(6),
  ]);
  const lineas = (trabajos ?? []).map((t: Record<string, unknown>) => {
    const d = (t.detail ?? {}) as Record<string, unknown>;
    const que = String(d.modo ?? t.kind ?? "encargo");
    const fecha = String(t.created_at ?? "").slice(0, 16).replace("T", " ");
    const estado = ESTADO[String(t.status)] ?? String(t.status);
    const dinero = Number(t.cost ?? 0) > 0 ? `, ${t.cost} tuercas${t.status === "failed" ? (t.refunded ? " (devueltas)" : " (sin devolver)") : ""}` : "";
    const fallo = t.status === "failed" && t.error ? ` — motivo: ${String(t.error).slice(0, 120)}` : "";
    return `- ${fecha} ${que}: ${estado}${dinero}${fallo}`;
  });
  const historial = Array.isArray(b.historial) ? (b.historial as Array<Record<string, unknown>>).slice(-6)
    .map((m) => `${m.de === "chispa" ? "Chispa" : "Usuario"}: ${String(m.texto ?? "").slice(0, 600)}`).join("\n") : "";
  const contexto = `Saldo: ${perfil?.credits ?? "?"} tuercas. Plan: ${perfil?.plan ?? "ninguno"}.\nSus últimos encargos:\n`
    + (lineas.length ? lineas.join("\n") : "- (ninguno)") + (historial ? `\n\nConversación hasta ahora:\n${historial}` : "")
    + `\n\nPregunta: ${pregunta}`;
  try {
    const r = await askModel(SISTEMA, contexto, 400);
    await admin.rpc("gancho_coste", { p_id: id, p_coste: r.costUsd });
    const aSoporte = r.text.includes("[SOPORTE]");
    return reply(200, { respuesta: r.text.replace("[SOPORTE]", "").trim(), a_soporte: aSoporte });
  } catch (e) {
    console.error("ayuda", String(e));
    return reply(200, { respuesta: "Se me ha cruzado un cable. Escribe a soporte y te contestamos en menos de 24 horas.", a_soporte: true });
  }
});
