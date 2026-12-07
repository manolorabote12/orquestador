// Vista previa gratis (7 dic): antes de pagar una web o una app, la persona ve el plan (secciones o pantallas, estilo,
// funciones) y una maqueta de la portada hecha al momento. Puede pedir cambios («más oscuro», «quita la tienda») y,
// cuando le guste, encargarla: el plan viaja con el encargo (queue_creacion, migración 103) y la fábrica lo sigue.
//
// Petición (POST, con sesión): { formato: "web"|"app", idea, respuestas?, previa_id?, cambio? }
// Respuesta: { id, plan, html }. Gratis con el cupo diario de ideas (gancho_reservar) y con el modelo barato.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { askModel, llmConfigured } from "../_shared/llm.ts";
import { mensaje, sistema, validar } from "../_shared/previa.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODELO = Deno.env.get("PREVIA_MODEL") ?? "claude-haiku-5-5";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized", message: "Vuelve a iniciar sesión." });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const formato = b.formato === "web" || b.formato === "app" ? b.formato : null;
  const idea = typeof b.idea === "string" ? b.idea.trim() : "";
  if (!formato) return reply(400, { error: "bad_kind" });
  if (idea.length < 15 || idea.length > 1500) return reply(400, { error: "bad_idea", message: "Cuéntame tu idea (entre 15 y 1500 letras) y te enseño cómo quedaría." });
  const respuestas: Record<string, string> = {};
  if (b.respuestas && typeof b.respuestas === "object") {
    for (const [k, v] of Object.entries(b.respuestas as Record<string, unknown>).slice(0, 16)) {
      if (/^[a-z_]{2,30}$/.test(k) && typeof v === "string" && v.trim()) respuestas[k] = v.trim().slice(0, 300);
    }
  }
  const cambio = typeof b.cambio === "string" ? b.cambio.trim().slice(0, 600) : "";
  const previaId = typeof b.previa_id === "string" && UUID.test(b.previa_id) ? b.previa_id : "";
  if (!llmConfigured()) return reply(503, { error: "no_llm", message: "La vista previa no está disponible ahora. Puedes encargarla igualmente." });

  const admin = adminClient();
  let anterior: unknown = undefined;
  if (previaId && cambio) {
    const { data } = await admin.from("vistas_previas").select("plan").eq("id", previaId).eq("user_id", user.id).maybeSingle();
    anterior = (data as { plan?: unknown } | null)?.plan;
  }
  const { data: cupo, error } = await admin.rpc("gancho_reservar", { p_user: user.id });
  if (error) return reply(429, { error: "rate_limited", message: "Hoy ya has pedido muchas vistas previas. Sigue mañana o encárgala tal cual." });
  try {
    let coste = 0;
    let previa = null;
    // Si la primera respuesta llega rota (sin plan o sin maqueta), se pide una vez más.
    for (let i = 0; i < 2 && !previa; i++) {
      const r = await askModel(sistema(formato), mensaje(formato, idea, respuestas, anterior, cambio), 9000,
        { model: MODELO, timeoutMs: 110_000 });
      coste += r.costUsd;
      previa = validar(r.text, formato, idea);
    }
    await admin.rpc("gancho_coste", { p_id: cupo, p_coste: coste });
    if (!previa) return reply(502, { error: "preview_failed", message: "No me ha salido bien la vista previa. Prueba otra vez o encárgala tal cual." });
    const { data: id, error: e2 } = await admin.rpc("guardar_vista_previa", { p_user: user.id, p_formato: formato, p_idea: idea,
      p_plan: previa.plan, p_html: previa.html, p_coste: coste });
    if (e2) throw new Error(e2.message);
    return reply(200, { id, plan: previa.plan, html: previa.html });
  } catch (e) {
    console.error("vista-previa", String(e));
    return reply(502, { error: "preview_failed", message: "No me ha salido bien la vista previa. Prueba otra vez o encárgala tal cual." });
  }
});
