// Cobros en una app publicada (14 dic): el creador conecta SU Stripe. El dinero va directo a su cuenta; la Nube solo
// marca «pro» a quien paga (nube-pago, con el secreto del aviso de Stripe de esa app).
//
// Petición (POST, con sesión): { "project_id": "uuid", "enlace": "https://buy.stripe.com/..." | null, "secreto": "whsec_..." }
//  - enlace null: apaga los cobros.
// Respuesta: { ok, webhook } — webhook es la dirección que el creador pega en Stripe (Desarrolladores → Webhooks).
// Secreto: NUBE_FABRICA_CLAVE (el mismo de publicar-creacion).

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";

const NUBE_URL = "https://xsyoszhexeacwiyaisof.supabase.co";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const projectId = typeof b.project_id === "string" ? b.project_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return reply(400, { error: "bad_project", message: "No válido." });
  const enlace = typeof b.enlace === "string" && b.enlace.trim() ? b.enlace.trim() : null;
  const secreto = typeof b.secreto === "string" && b.secreto.trim() ? b.secreto.trim() : null;
  if (enlace && !/^https:\/\/(buy|checkout)\.stripe\.com\/[A-Za-z0-9_\/-]{4,200}$/.test(enlace)) {
    return reply(400, { error: "enlace", message: "El enlace tiene que ser un «Enlace de pago» de Stripe (empieza por https://buy.stripe.com/)." });
  }
  if (secreto && !/^whsec_[A-Za-z0-9]{16,120}$/.test(secreto)) {
    return reply(400, { error: "secreto", message: "El secreto de firma empieza por whsec_ (lo ves en Stripe, en el webhook)." });
  }
  const claveNube = Deno.env.get("NUBE_FABRICA_CLAVE") ?? "";
  if (!claveNube) return reply(503, { error: "not_configured", message: "La nube de las apps aún no está configurada." });

  const admin = adminClient();
  const { data: p } = await admin.from("projects").select("id, user_id, files").eq("id", projectId).maybeSingle();
  if (!p || p.user_id !== user.id) return reply(404, { error: "project_not_found", message: "No existe." });
  const files = (p.files ?? {}) as Record<string, unknown>;
  const publicada = (files.publicada ?? null) as { app_id?: string } | null;
  if (files.formato !== "app" || !publicada?.app_id) {
    return reply(400, { error: "no_publicada", message: "Publica la app primero: los cobros van con la app publicada." });
  }
  const r = await fetch(`${NUBE_URL}/functions/v1/nube-registrar`, {
    method: "POST", headers: { "content-type": "application/json", "x-fabrica": claveNube },
    body: JSON.stringify({ id: publicada.app_id, correo: user.email, cobro: { enlace, secreto } }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error("cobros nube", r.status, JSON.stringify(d).slice(0, 200));
    return reply(502, { error: "nube", message: "No se pudo guardar en la nube de tu app. Inténtalo en un rato." });
  }
  const cobro = { activo: !!enlace, enlace, cuando: new Date().toISOString() };
  await admin.from("projects").update({ files: { ...files, cobro } }).eq("id", projectId);
  return reply(200, { ok: true, activo: !!enlace, webhook: `${NUBE_URL}/functions/v1/nube-pago?app=${publicada.app_id}` });
});
