// Función del servidor: sube a YouTube una creación con vídeo (vídeo narrado, canción con letra o vídeo-cuento)
// al canal conectado del usuario. Gratis. La sube la fábrica (marketing/youtube.py).
//
// Petición (POST, con sesión): { "project_id": "uuid", "privacidad": "oculto" | "publico" }   Respuesta: { job_id }

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { despertarFabrica } from "../_shared/fabrica.ts";

const ERRORS: Record<string, { status: number; message: string }> = {
  project_not_found:     { status: 404, message: "Esa creación no existe." },
  no_video:              { status: 409, message: "Esta creación no tiene vídeo para YouTube." },
  project_busy:          { status: 409, message: "Esa creación está ocupada. Espera a que termine." },
  youtube_not_connected: { status: 409, message: "Antes conecta tu canal de YouTube." },
  bad_youtube:           { status: 400, message: "Elige si sale oculto o público." },
  rate_limited:          { status: 429, message: "Vas muy rápido. Espera un momento." },
  daily_limit:           { status: 429, message: "Has llegado al límite de subidas de hoy." },
  kind_disabled:         { status: 503, message: "La subida a YouTube no está disponible ahora mismo." },
  budget_exceeded:       { status: 503, message: "La fábrica está a tope ahora mismo. Inténtalo más tarde." },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply(400, { error: "bad_project", message: "Creación no válida." });
  const privacidad = body.privacidad === "publico" ? "publico" : "oculto";
  const { data, error } = await adminClient().rpc("queue_youtube", { p_user: user.id, p_project: projectId, p_privacidad: privacidad });
  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (code) return reply(ERRORS[code].status, { error: code, message: ERRORS[code].message });
    console.error("queue_youtube", error.message);
    return reply(500, { error: "queue_failed", message: "No se pudo preparar la subida." });
  }
  const row = Array.isArray(data) ? data[0] : data;
  await despertarFabrica("youtube");
  return reply(200, { job_id: row.job_id });
});
