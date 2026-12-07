// Retoques a mano (7 dic): el dueño de una web o app cambia textos, datos de contacto y fotos desde la app, sin IA y
// gratis. Las fotos ya están subidas en referencias/<user>/<project>/retoque_*.{jpg,png,webp}; aquí se revisa que sean
// aptas para una web pública y se encola (queue_retoque, migración 104). La fábrica lo aplica en un minuto.
//
// Petición (POST, con sesión): { project_id, textos: [{de, a}], fotos: [{ruta: "assets/x.webp", subida}] }
// Respuesta: { job_id, credits, cost }

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { despertarFabrica } from "../_shared/fabrica.ts";
import { askModelImage, llmConfigured } from "../_shared/llm.ts";
import { MAX_BYTES, tipoImagen } from "../_shared/referencias.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUTA = /^assets\/[\w\-./]{1,160}\.(webp|png|jpe?g)$/i;

const REVISION = `Revisas una foto que una persona quiere poner en la web o app de su negocio o proyecto, que será pública.
Responde SOLO con JSON: {"apta": true|false, "motivo": "frase corta si no es apta"}.
No es apta si muestra: desnudos o contenido sexual, violencia o sangre, armas apuntando a alguien, odio o símbolos de odio,
drogas, menores en situaciones inapropiadas, o documentos con datos personales legibles (DNI, tarjetas, recetas).
Todo lo demás es apto: productos, locales, comida, paisajes, personas trabajando o posando con normalidad, logos propios.`;

function decidir(t: string): { ok: boolean; motivo: string } {
  try {
    const d = JSON.parse((t.match(/\{[\s\S]*\}/) ?? ["{}"])[0]) as { apta?: unknown; motivo?: unknown };
    if (d.apta === true) return { ok: true, motivo: "" };
    return { ok: false, motivo: typeof d.motivo === "string" ? d.motivo.slice(0, 160) : "La foto no es apta para una web pública." };
  } catch {
    return { ok: false, motivo: "No he podido revisar la foto. Prueba con otra." };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const proyecto = String(b.project_id ?? "");
  if (!UUID.test(proyecto)) return reply(400, { error: "bad_request" });
  const textos = (Array.isArray(b.textos) ? b.textos : []).slice(0, 80).map((x) => {
    const t = (x ?? {}) as Record<string, unknown>;
    return { de: String(t.de ?? "").trim().slice(0, 600), a: String(t.a ?? "").trim().slice(0, 600) };
  }).filter((t) => t.de && t.de !== t.a);
  const prefijo = `${user.id}/${proyecto}/retoque_`;
  const fotos = (Array.isArray(b.fotos) ? b.fotos : []).slice(0, 8).map((x) => {
    const f = (x ?? {}) as Record<string, unknown>;
    return { ruta: String(f.ruta ?? ""), subida: String(f.subida ?? "") };
  }).filter((f) => RUTA.test(f.ruta) && !f.ruta.includes("..") && f.subida.startsWith(prefijo) && /^[\w\-./]+$/.test(f.subida));
  if (!textos.length && !fotos.length) return reply(400, { error: "bad_idea", message: "No has cambiado nada todavía." });

  const admin = adminClient();
  if (fotos.length) {
    if (!llmConfigured()) return reply(503, { error: "ai_unavailable", message: "Ahora no puedo revisar fotos. Guarda solo los textos o prueba luego." });
    for (const f of fotos) {
      const { data: blob } = await admin.storage.from("referencias").download(f.subida);
      if (!blob) return reply(400, { error: "no_image", message: "No encuentro una de las fotos. Súbela otra vez." });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const tipo = tipoImagen(bytes);
      if (!tipo || bytes.length > MAX_BYTES) return reply(400, { error: "bad_image", message: "Usa fotos JPG, PNG o WEBP de menos de 4 MB." });
      try {
        const d = decidir((await askModelImage(REVISION, "Revisa esta foto.", bytes, tipo, 120)).text);
        if (!d.ok) return reply(422, { error: "bad_image", message: d.motivo });
      } catch {
        return reply(502, { error: "review_failed", message: "No he podido revisar las fotos ahora. Prueba otra vez." });
      }
    }
  }
  const { data, error } = await admin.rpc("queue_retoque", { p_user: user.id, p_project: proyecto, p_retoque: { textos, fotos } });
  if (error) {
    const m = error.message;
    if (m.includes("project_busy")) return reply(409, { error: "project_busy", message: "Ya se está preparando una versión nueva. Espera a que termine." });
    if (m.includes("project_not_found") || m.includes("unknown_kind")) return reply(404, { error: "project_not_found", message: "Esta creación no se puede retocar." });
    if (m.includes("budget_exceeded")) return reply(503, { error: "budget_exceeded", message: "La fábrica está parada un momento. Prueba en unos minutos." });
    console.error("queue_retoque", m);
    return reply(500, { error: "queue_failed", message: "No se pudo guardar el retoque." });
  }
  const fila = Array.isArray(data) ? data[0] : data;
  await despertarFabrica("retoque");
  return reply(200, { job_id: fila.job_id, credits: fila.credits_left, cost: fila.cost });
});
