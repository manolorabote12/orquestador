// Función del servidor: encarga el videoclip de una canción (planos animados con IA al ritmo de la letra).
// La hace la fábrica (fabrica/cancion/videoclip.py) y se guarda en la ficha de la canción.
//
// Petición (POST, con sesión): { "project_id": "uuid", "formato": "horizontal" | "vertical", "letra": true }
// Respuesta: { job_id, credits }

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { despertarFabrica } from "../_shared/fabrica.ts";

const ERRORS: Record<string, { status: number; message: string }> = {
  project_not_found:  { status: 404, message: "Esa canción no existe." },
  not_a_song:         { status: 409, message: "El videoclip se hace a partir de una canción." },
  project_busy:       { status: 409, message: "Esa canción está ocupada. Espera a que termine." },
  bad_videoclip:      { status: 400, message: "Elige horizontal o vertical." },
  insufficient_credits: { status: 402, message: "No tienes tuercas suficientes." },
  rate_limited:       { status: 429, message: "Vas muy rápido. Espera un momento." },
  daily_limit:        { status: 429, message: "Has llegado al límite de videoclips de hoy." },
  kind_disabled:      { status: 503, message: "Los videoclips llegan muy pronto: los estamos terminando de probar." },
  budget_exceeded:    { status: 503, message: "La fábrica está a tope ahora mismo. Inténtalo más tarde." },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply(400, { error: "bad_project", message: "Canción no válida." });
  const formato = body.formato === "vertical" ? "vertical" : "horizontal";
  const { data, error } = await adminClient().rpc("queue_videoclip", { p_user: user.id, p_project: projectId, p_formato: formato, p_letra: body.letra !== false });
  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (code) return reply(ERRORS[code].status, { error: code, message: ERRORS[code].message });
    console.error("queue_videoclip", error.message);
    return reply(500, { error: "queue_failed", message: "No se pudo encargar el videoclip." });
  }
  const row = Array.isArray(data) ? data[0] : data;
  await despertarFabrica("videoclip");
  return reply(200, { job_id: row.job_id, credits: row.credits_left });
});
