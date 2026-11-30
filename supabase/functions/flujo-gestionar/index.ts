// Gestiona una automatización creada por el Estudio (30 nov): la instala en la Nube (orquestador-apps) y desde aquí se
// enciende, se prueba en seco, se conecta a Telegram y se ve su historial.
//
// Petición (POST, con sesión): { "project_id": "uuid", "accion": "estado" | "activar" | "telegram" | "probar", ... }
//   activar {activo}, telegram {token}, probar {disparador}
// La primera vez que se pide cualquier cosa, se instala (apagada) con 200 usos de IA incluidos en su precio.
// Secretos: NUBE_FABRICA_CLAVE.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";

const NUBE_URL = "https://xsyoszhexeacwiyaisof.supabase.co";
const CREDITOS_INICIALES = 200;

async function nube(clave: string, cuerpo: Record<string, unknown>): Promise<{ status: number; datos: Record<string, unknown> }> {
  const r = await fetch(`${NUBE_URL}/functions/v1/nube-flujos-admin`, {
    method: "POST", headers: { "content-type": "application/json", "x-fabrica": clave }, body: JSON.stringify(cuerpo),
  });
  return { status: r.status, datos: await r.json().catch(() => ({})) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user?.email) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof b.project_id === "string" ? b.project_id : "";
  const accion = String(b.accion ?? "estado");
  if (!/^[0-9a-f-]{36}$/i.test(projectId) || !["estado", "activar", "telegram", "probar"].includes(accion)) return reply(400, { error: "bad_request" });
  const clave = Deno.env.get("NUBE_FABRICA_CLAVE") ?? "";
  if (!clave) return reply(503, { error: "not_configured", message: "Las automatizaciones aún no están configuradas." });

  const admin = adminClient();
  const { data: p } = await admin.from("projects").select("id, user_id, title, files").eq("id", projectId).maybeSingle();
  if (!p || p.user_id !== user.id) return reply(404, { error: "project_not_found", message: "No existe." });
  const files = (p.files ?? {}) as Record<string, unknown>;
  if (files.formato !== "flujo" || typeof files.flujo !== "string") return reply(400, { error: "bad_project", message: "Esto no es una automatización." });
  const base = { proyecto: projectId, correo: user.email };

  let r = await nube(clave, { ...base, accion: "estado" });
  if (r.status === 404) {
    const { data: blob } = await admin.storage.from("juegos").download(String(files.flujo));
    if (!blob) return reply(500, { error: "flujo", message: "No se encontró la automatización." });
    const definicion = JSON.parse(await blob.text());
    const inst = await nube(clave, { ...base, accion: "instalar", nombre: p.title, definicion, creditos: CREDITOS_INICIALES });
    if (inst.status !== 200) return reply(502, { error: "nube", message: "No se pudo preparar la automatización.", detalle: inst.datos });
    r = await nube(clave, { ...base, accion: "estado" });
  }
  if (accion !== "estado") {
    const extra = accion === "activar" ? { activo: b.activo === true } : accion === "telegram" ? { token: String(b.token ?? "") }
      : { disparador: b.disparador ?? {} };
    const a = await nube(clave, { ...base, accion, ...extra });
    if (a.status !== 200) return reply(a.status === 400 ? 400 : 502, { error: "nube", message: String(a.datos.mensaje ?? "No se pudo hacer ahora mismo.") });
    if (accion === "probar") return reply(200, a.datos);
    r = await nube(clave, { ...base, accion: "estado" });
    if (accion === "telegram") r.datos.bot = a.datos.bot;
  }
  return reply(r.status === 200 ? 200 : 502, r.datos);
});
