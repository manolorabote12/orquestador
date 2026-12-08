// Función del servidor: encarga un JUEGO COMPLETO a la fábrica.
//
// Flujo: sesión -> valida la idea -> queue_game (límites, presupuesto y cobro en una
// transacción; el trabajo queda en cola) -> responde al momento con el id del trabajo.
// La fábrica (trabajador en GPU/PC) lo toma, va contando el progreso en jobs.progress y al
// terminar deja el proyecto, el APK y las capturas. La app lee su trabajo para mostrarlo.
//
// Petición (POST, con la sesión del usuario en Authorization):  { "idea": "texto" }
// Respuesta 200: { job_id, credits, cost }
//
// Vista previa gratis (ver el diseño antes de pagar):
//   { "idea": "texto", "preview": true }        -> encola solo el diseño (0 tuercas)
//   { "idea": "texto", "preview_id": "<uuid>" } -> cobra y fabrica con el diseño de esa vista previa
//
// Juego a medida (sin plantilla, lo crea el Agente Estudio):
//   { "idea": "texto", "modo": "libre", "entrevista": { genero, fantasia, mecanica, unico, ... } }

import { GENEROS_ETIQUETA, PLANTILLAS } from "../_shared/cambios-datos.ts";
import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { despertarFabrica } from "../_shared/fabrica.ts";

const ERRORS: Record<string, { status: number; message: string }> = {
  bad_idea:             { status: 400, message: "Describe tu juego con entre 15 y 600 caracteres." },
  insufficient_credits: { status: 402, message: "No tienes tuercas suficientes para un juego completo." },
  rate_limited:         { status: 429, message: "Vas muy rápido. Espera un momento." },
  daily_limit:          { status: 429, message: "Has llegado al límite de juegos de hoy. Vuelve mañana." },
  budget_exceeded:      { status: 503, message: "La fábrica está a tope ahora mismo. Inténtalo más tarde; no se te ha cobrado nada." },
  kind_disabled:        { status: 503, message: "La fábrica de juegos todavía no está abierta." },
  unknown_user:         { status: 401, message: "Vuelve a iniciar sesión." },
  bad_preview:          { status: 400, message: "Ese diseño ya no está disponible (dura 2 días). Pide uno nuevo: es gratis." },
};

// Entrevista del juego a medida: lo que la app pregunta antes de fabricar (ver app/src/entrevista.ts).
const PREGUNTAS = ["genero", "fantasia", "mecanica", "unico", "referencias", "estetica", "audio", "orientacion", "publico"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const idea = typeof body.idea === "string" ? body.idea.trim() : "";
  const tope = ["web", "app", "flujo", "cancion", "video", "libro", "comic", "obra", "arte", "podcast"].includes(String(body.modo)) ? 1500 : 600;
  if (idea.length < 15 || idea.length > tope) return reply(400, { error: "bad_idea", message: ERRORS.bad_idea.message });
  // Plantilla de exito: «[plantilla:id] idea». Solo ids conocidos (la fabrica la lee y la fija).
  const marca = /^\[plantilla:([a-z0-9_]{2,40})\]/.exec(idea);
  if (marca && !PLANTILLAS.includes(marca[1])) return reply(400, { error: "bad_idea", message: "Esa plantilla no existe." });
  // Gancho original elegido en la app: «[gancho:genero:giros] idea». La fabrica lo vuelve a validar.
  const gancho = /^\[gancho:([a-z]{2,20}):([a-z_,]{0,60})\]/.exec(idea);
  if (gancho && !(gancho[1] in GENEROS_ETIQUETA)) return reply(400, { error: "bad_idea", message: "Ese tipo de juego no existe." });

  const previa = body.preview === true;
  const previaId = typeof body.preview_id === "string" ? body.preview_id : "";
  if (previaId && !UUID.test(previaId)) return reply(400, { error: "bad_preview", message: ERRORS.bad_preview.message });
  // Juego a medida: el Agente Estudio lo crea entero desde la idea y la entrevista (sin plantilla).
  // Solo se aceptan las preguntas conocidas, como texto corto (la fábrica las trata como datos).
  const libre = body.modo === "libre";
  const entrevista: Record<string, string> = {};
  if (libre && body.entrevista && typeof body.entrevista === "object") {
    for (const k of PREGUNTAS) {
      const v = (body.entrevista as Record<string, unknown>)[k];
      if (typeof v === "string" && v.trim()) entrevista[k] = v.trim().slice(0, 300);
    }
  }
  // Creaciones que no son juegos: web, app o automatizacion (misma cola que el juego a medida).
  const formato = ["web", "app", "flujo", "cancion", "video", "libro", "comic", "obra", "arte", "podcast"].includes(String(body.modo)) ? String(body.modo) : "";
  if (formato) {
    const resp: Record<string, string> = {};
    if (body.entrevista && typeof body.entrevista === "object") {
      for (const [k, v] of Object.entries(body.entrevista as Record<string, unknown>).slice(0, 16)) {
        if (/^[a-z_]{2,30}$/.test(k) && typeof v === "string" && v.trim()) resp[k] = v.trim().slice(0, 300);
      }
    }
    const larga = typeof body.idea === "string" ? body.idea.trim() : "";
    if (larga.length < 15 || larga.length > 1500) return reply(400, { error: "bad_idea", message: ERRORS.bad_idea.message });
    const { data: d, error: e } = await adminClient().rpc("queue_creacion", { p_user: user.id, p_formato: formato, p_idea: larga, p_entrevista: resp });
    if (e) {
      if (e.message.includes("kind_disabled")) return reply(409, { error: "kind_disabled", message: "Esto llega muy pronto: lo estamos terminando de probar." });
      const code = Object.keys(ERRORS).find((k) => e.message.includes(k));
      if (code) return reply(ERRORS[code].status, { error: code, message: ERRORS[code].message });
      console.error("queue_creacion", e.message);
      return reply(500, { error: "queue_failed", message: "No se pudo encargar." });
    }
    const fila = Array.isArray(d) ? d[0] : d;
    await despertarFabrica(formato);
    return reply(200, { job_id: fila.job_id, credits: fila.credits_left, cost: fila.cost });
  }
  const { data, error } = previa
    ? await adminClient().rpc("queue_preview", { p_user: user.id, p_idea: idea })
    : libre
      // Prueba rápida (8 dic): el mismo juego a medida pero construido barato, para verlo antes del completo.
      ? await adminClient().rpc(body.rapido === true ? "queue_juego_rapido" : "queue_libre", { p_user: user.id, p_idea: idea, p_entrevista: entrevista })
      : await adminClient().rpc("queue_game", { p_user: user.id, p_idea: idea, ...(previaId ? { p_preview: previaId } : {}) });
  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (code) return reply(ERRORS[code].status, { error: code, message: ERRORS[code].message });
    console.error("queue_game", error.message);
    return reply(500, { error: "queue_failed", message: "No se pudo encargar el juego." });
  }
  const row = Array.isArray(data) ? data[0] : data;
  await despertarFabrica(previa ? "vista previa" : "juego");
  return reply(200, { job_id: row.job_id, credits: row.credits_left, cost: row.cost });
});
