// App para Google Play (1 dic).
//  POST (con sesión) { "project_id" }                         -> encarga el .aab (TWA) a la fábrica: { job_id, credits }
//  POST (con sesión) { "project_id", "accion": "enlazar" }    -> publica assetlinks.json en la raíz del dominio con la
//      huella de la llave de subida y, si la ha pegado, la de Play: así Android quita la barra del navegador. { ok }
// Secretos: GITHUB_REPO y GITHUB_DISPATCH_TOKEN (los de publish-ios).

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { despertarFabrica } from "../_shared/fabrica.ts";

const ERRORS: Record<string, { status: number; message: string }> = {
  play_setup_missing:   { status: 409, message: "Antes pon tus datos de Google Play (nombre de estudio y correo), como con los juegos." },
  project_not_found:    { status: 404, message: "Esa app no existe." },
  not_an_app:           { status: 409, message: "Solo las apps se pueden llevar a Google Play así." },
  not_published:        { status: 409, message: "Primero publica la app en internet (botón «Publicar»)." },
  project_busy:         { status: 409, message: "Esa app está ocupada. Espera a que termine." },
  insufficient_credits: { status: 402, message: "No tienes tuercas suficientes." },
  daily_limit:          { status: 429, message: "Has llegado al límite de hoy." },
  kind_disabled:        { status: 503, message: "La app para Android aún no está disponible. Muy pronto." },
  budget_exceeded:      { status: 503, message: "La fábrica está a tope ahora mismo. Inténtalo más tarde." },
};
const HUELLA = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof b.project_id === "string" ? b.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply(400, { error: "bad_project", message: "App no válida." });
  const admin = adminClient();

  if (b.accion === "enlazar") {
    const repo = Deno.env.get("GITHUB_REPO") ?? "";
    const token = Deno.env.get("GITHUB_DISPATCH_TOKEN") ?? "";
    if (!repo || !token) return reply(503, { error: "not_configured", message: "La publicación aún no está configurada." });
    const { data: p } = await admin.from("projects").select("user_id, files").eq("id", projectId).maybeSingle();
    if (!p || p.user_id !== user.id) return reply(404, { error: "project_not_found", message: ERRORS.project_not_found.message });
    const a = ((p.files ?? {}) as Record<string, unknown>).android as Record<string, unknown> | undefined;
    const paquete = typeof a?.paquete === "string" && /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(a.paquete) ? a.paquete : "";
    const huellas = [a?.huella, a?.huella_play].filter((h): h is string => typeof h === "string" && HUELLA.test(h));
    if (!paquete || !huellas.length) return reply(409, { error: "no_android", message: "Primero prepara la app para Android." });
    const g = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/assetlinks.yml/dispatches`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: JSON.stringify({ ref: "main", inputs: { paquete, huellas: huellas.join(",") } }),
    });
    if (!g.ok) {
      console.error("assetlinks dispatch", g.status, (await g.text()).slice(0, 200));
      return reply(502, { error: "github", message: "No se pudo enlazar ahora mismo. Inténtalo en un rato." });
    }
    return reply(200, { ok: true, huellas: huellas.length });
  }

  const { data, error } = await admin.rpc("queue_android", { p_user: user.id, p_project: projectId });
  if (error) {
    const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (code) return reply(ERRORS[code].status, { error: code, message: ERRORS[code].message });
    console.error("queue_android", error.message);
    return reply(500, { error: "queue_failed", message: "No se pudo encargar la app para Android." });
  }
  const row = Array.isArray(data) ? data[0] : data;
  await despertarFabrica("android");
  return reply(200, { job_id: row.job_id, credits: row.credits_left, cost: row.cost });
});
