// Publica una web o una app creada por el Estudio (30 nov).
//
// Petición (POST, con sesión): { "project_id": "uuid" }
//  1. Si es una app, la da de alta en la Nube (orquestador-apps) con el correo del creador: su dueño será quien entre
//     en ella con ese correo confirmado.
//  2. Lanza el flujo de GitHub «Sitio» que la sube a la web pública: <ORQ_WEB_BASE>/s/<slug>/.
// Respuesta: { url, slug }
//
// Secretos: NUBE_FABRICA_CLAVE (la clave «fabrica» de nube_ajustes en orquestador-apps), GITHUB_REPO y
// GITHUB_DISPATCH_TOKEN (los de publish-ios). Opcional: ORQ_WEB_BASE.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";

const NUBE_URL = "https://xsyoszhexeacwiyaisof.supabase.co";
const NUBE_CLAVE_PUBLICA = "sb_publishable_3xTnW6kwfapbAXBBnK6RzA_WDk4TfXX";
const WEB = (Deno.env.get("ORQ_WEB_BASE") ?? "https://manolorabote12.github.io/orquestador-web").replace(/\/$/, "");

function aSlug(t: string): string {
  const base = t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28) || "app";
  const azar = crypto.getRandomValues(new Uint8Array(3)).reduce((s, b) => s + b.toString(36).padStart(2, "0"), "").slice(0, 4);
  return `${base}-${azar}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof b.project_id === "string" ? b.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply(400, { error: "bad_project", message: "No válido." });
  const repo = Deno.env.get("GITHUB_REPO") ?? "";
  const token = Deno.env.get("GITHUB_DISPATCH_TOKEN") ?? "";
  const claveNube = Deno.env.get("NUBE_FABRICA_CLAVE") ?? "";
  if (!repo || !token) return reply(503, { error: "not_configured", message: "La publicación aún no está configurada." });

  const admin = adminClient();
  const { data: p } = await admin.from("projects").select("id, user_id, title, files").eq("id", projectId).maybeSingle();
  if (!p || p.user_id !== user.id) return reply(404, { error: "project_not_found", message: "No existe." });
  const files = (p.files ?? {}) as Record<string, unknown>;
  const formato = String(files.formato ?? "");
  if (!["web", "app"].includes(formato) || typeof files.sitio !== "string") return reply(400, { error: "bad_project", message: "Esto no se puede publicar como web." });
  const previa = (files.publicada ?? null) as { slug?: string; app_id?: string; cuando?: string } | null;
  if (previa?.cuando && Date.now() - new Date(previa.cuando).getTime() < 60_000) {
    return reply(429, { error: "rate_limited", message: "Se está publicando: espera un minuto." });
  }
  const slug = previa?.slug && /^[a-z0-9-]{3,40}$/.test(previa.slug) ? previa.slug : aSlug(String(p.title ?? "app"));
  const url = `${WEB}/s/${slug}/`;

  // 1 - Apps: alta en la Nube.
  let nube = "";
  let appId = previa?.app_id ?? null;
  if (formato === "app") {
    if (!claveNube) return reply(503, { error: "not_configured", message: "La nube de las apps aún no está configurada." });
    let esquema: unknown = {};
    if (typeof files.esquema === "object" && files.esquema) esquema = files.esquema;
    const r = await fetch(`${NUBE_URL}/functions/v1/nube-registrar`, {
      method: "POST", headers: { "content-type": "application/json", "x-fabrica": claveNube },
      body: JSON.stringify({ id: appId, correo: user.email, nombre: p.title, slug, esquema, url }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.app_id) {
      console.error("nube-registrar", r.status, JSON.stringify(d).slice(0, 200));
      return reply(502, { error: "nube", message: "No se pudo dar de alta la app en la nube. Inténtalo en un rato." });
    }
    appId = d.app_id;
    nube = JSON.stringify({ url: NUBE_URL, clave: NUBE_CLAVE_PUBLICA, app_id: appId });
  }

  // 2 - Subida a la web pública (GitHub).
  const { data: firmado } = await admin.storage.from("juegos").createSignedUrl(String(files.sitio), 3600);
  if (!firmado?.signedUrl) return reply(500, { error: "zip", message: "No se encontró la carpeta de la web." });
  const g = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/sitio.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    body: JSON.stringify({ ref: "main", inputs: { slug, zip: firmado.signedUrl, nube } }),
  });
  if (!g.ok) {
    console.error("sitio dispatch", g.status, (await g.text()).slice(0, 200));
    return reply(502, { error: "github", message: "No se pudo publicar ahora mismo. Inténtalo en un rato." });
  }
  const publicada = { slug, url, app_id: appId, cuando: new Date().toISOString() };
  await admin.from("projects").update({ files: { ...files, publicada } }).eq("id", projectId);
  return reply(200, { url, slug, primera: !previa });
});
