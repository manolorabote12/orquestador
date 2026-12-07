// Galería de creaciones (7 dic): compartir una creación para que otros se inspiren («Haz uno como este»).
// La app sube antes la imagen (ya reducida) a referencias/<user>/<project>/galeria.webp. Aquí se revisan el texto y la
// imagen con la IA barata, se copia la imagen al almacén público y se apunta (galeria_publicar, migración 105).
//
// Petición (POST, con sesión): { project_id, autor? }. Respuesta: { ok: true } o { ok: false, motivo }.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { askModel, askModelImage, llmConfigured } from "../_shared/llm.ts";
import { MAX_BYTES, tipoImagen } from "../_shared/referencias.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REVISION = `Revisas lo que una persona quiere compartir en la galería pública de una app de creación con IA (la ve gente
de todas las edades). Responde SOLO con JSON: {"apta": true|false, "motivo": "frase corta y amable si no es apta"}.
No es apto: contenido sexual, violencia explícita, odio o insultos, drogas, datos personales de terceros (teléfonos,
direcciones, nombres completos de particulares), spam o enlaces sospechosos, o que imite marcas o personajes conocidos.
Todo lo demás es apto (negocios, aficiones, humor blanco, temas serios tratados con respeto).`;

function decidir(t: string): { ok: boolean; motivo: string } {
  try {
    const d = JSON.parse((t.match(/\{[\s\S]*\}/) ?? ["{}"])[0]) as { apta?: unknown; motivo?: unknown };
    if (d.apta === true) return { ok: true, motivo: "" };
    return { ok: false, motivo: typeof d.motivo === "string" && d.motivo ? d.motivo.slice(0, 160) : "No se puede compartir tal como está." };
  } catch {
    return { ok: false, motivo: "No he podido revisarlo ahora. Prueba otra vez." };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const id = typeof b.project_id === "string" && UUID.test(b.project_id) ? b.project_id : "";
  if (!id) return reply(400, { error: "bad_project" });
  const autor = String(b.autor ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);
  if (!llmConfigured()) return reply(503, { error: "ai_unavailable", message: "Ahora no puedo revisarlo. Prueba en un rato." });

  const admin = adminClient();
  const { data: p } = await admin.from("projects").select("id,title,spec,files").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!p) return reply(404, { error: "project_not_found", message: "Esa creación no existe." });
  const files = (p.files ?? {}) as Record<string, unknown>;
  const spec = (p.spec ?? {}) as Record<string, unknown>;
  const { data: v } = await admin.from("project_versions").select("prompt").eq("project_id", id).order("version").limit(1).maybeSingle();
  const texto = `Título: ${p.title}\nAutor: ${autor || "(sin nombre)"}\nResumen: ${String(spec.resumen ?? files.resumen ?? "").slice(0, 300)}\n`
    + `Idea: ${String((v as { prompt?: string } | null)?.prompt ?? "").slice(0, 700)}`;
  try {
    const t = decidir((await askModel(REVISION, `<compartir>\n${texto}\n</compartir>`, 150)).text);
    if (!t.ok) return reply(200, { ok: false, motivo: t.motivo });
  } catch {
    return reply(502, { error: "review_failed", message: "No he podido revisarlo ahora. Prueba otra vez." });
  }

  let imagen = "";
  const { data: blob } = await admin.storage.from("referencias").download(`${user.id}/${id}/galeria.webp`);
  if (blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const tipo = tipoImagen(bytes);
    if (!tipo || bytes.length > MAX_BYTES) return reply(400, { error: "bad_image", message: "La imagen no vale. Prueba otra vez." });
    try {
      const d = decidir((await askModelImage(REVISION, "Revisa esta imagen.", bytes, tipo, 120)).text);
      if (!d.ok) return reply(200, { ok: false, motivo: d.motivo });
    } catch {
      return reply(502, { error: "review_failed", message: "No he podido revisar la imagen. Prueba otra vez." });
    }
    const ruta = `galeria/${id}/imagen.webp`;
    const { error } = await admin.storage.from("escaparate").upload(ruta, bytes, { contentType: tipo, upsert: true, cacheControl: "86400" });
    if (error) return reply(500, { error: "upload_failed", message: "No se pudo guardar la imagen." });
    imagen = `${ruta}?v=${Date.now().toString(36)}`;
  }
  const publicada = (files.publicada ?? {}) as { url?: string };
  const enlace = typeof publicada.url === "string" && /^https:\/\//.test(publicada.url) ? publicada.url : "";
  const { error } = await admin.rpc("galeria_publicar", { p_user: user.id, p_project: id, p_autor: autor, p_imagen: imagen, p_enlace: enlace });
  if (error) {
    if (error.message.includes("unknown_kind")) return reply(409, { error: "unknown_kind", message: "Los juegos se comparten en el Escaparate." });
    console.error("galeria", error.message);
    return reply(500, { error: "failed", message: "No se pudo compartir." });
  }
  return reply(200, { ok: true });
});
