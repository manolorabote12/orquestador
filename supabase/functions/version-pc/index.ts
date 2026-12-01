// Función del servidor: encarga la versión de PC de un juego (Windows, Linux y navegador). La fábrica la
// exporta con Godot. Precio fijo en la tabla pricing ('game_pc'): lo cobra el servidor, nunca la app.
//
// Petición (POST, con sesión): { "project_id": "uuid" }   Respuesta: { job_id, credits, cost }

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { despertarFabrica } from "../_shared/fabrica.ts";

const ERRORS: Record<string, { status: number; message: string }> = {
  project_not_found:    { status: 404, message: "Ese juego no existe." },
  not_a_game:           { status: 409, message: "Solo los juegos tienen versión de PC." },
  project_busy:         { status: 409, message: "Ese juego ya se está fabricando. Espera a que termine." },
  insufficient_credits: { status: 402, message: "No tienes tuercas suficientes." },
  rate_limited:         { status: 429, message: "Vas muy rápido. Espera un momento." },
  daily_limit:          { status: 429, message: "Has llegado al límite de versiones de PC de hoy." },
  kind_disabled:        { status: 503, message: "La versión de PC aún no está disponible. Muy pronto." },
  budget_exceeded:      { status: 503, message: "La fábrica está a tope ahora mismo. Inténtalo más tarde." },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof body.project_id === "string" ? body.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply(400, { error: "bad_project", message: "Juego no válido." });
  const { data, error } = await adminClient().rpc("queue_pc", { p_user: user.id, p_project: projectId });
  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (code) return reply(ERRORS[code].status, { error: code, message: ERRORS[code].message });
    console.error("queue_pc", error.message);
    return reply(500, { error: "queue_failed", message: "No se pudo encargar la versión de PC." });
  }
  const row = Array.isArray(data) ? data[0] : data;
  await despertarFabrica("pc");
  return reply(200, { job_id: row.job_id, credits: row.credits_left, cost: row.cost });
});
