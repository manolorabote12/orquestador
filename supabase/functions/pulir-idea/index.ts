// Pulir la idea (6 dic): convierte una idea en bruto en un encargo completo y pregunta lo que falta.
// Petición (POST, con sesión): { formato, idea, respuestas? }. Respuesta: { idea, nota, faltan: [{pregunta, opciones}], consejo }.
// Gratis con cupo diario (el mismo que las propuestas de Chispa) y con el modelo barato: cuesta décimas de céntimo.

import { adminClient, CORS, reply, sessionUser } from "../_shared/http.ts";
import { askModel, llmConfigured } from "../_shared/llm.ts";
import { CLAVES, mensaje, respaldo, sistema, validar } from "../_shared/pulir.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const user = await sessionUser(req);
  if (!user) return reply(401, { error: "unauthorized" });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return reply(400, { error: "bad_json" }); }
  const formato = typeof b.formato === "string" && b.formato in CLAVES ? b.formato : "";
  const idea = typeof b.idea === "string" ? b.idea.trim() : "";
  const respuestas = (b.respuestas && typeof b.respuestas === "object" ? b.respuestas : {}) as Record<string, string>;
  if (!formato) return reply(400, { error: "bad_kind" });
  if (idea.length < 3 || idea.length > 1500) return reply(400, { error: "bad_idea", message: "Escribe tu idea (hasta 1500 letras) y te ayudo a mejorarla." });
  if (!llmConfigured()) return reply(200, respaldo(formato, idea));
  const admin = adminClient();
  const { data: id, error } = await admin.rpc("gancho_reservar", { p_user: user.id });
  if (error) return reply(429, { error: "rate_limited", message: "Hoy ya has pedido muchas mejoras. Sigue mañana o créalo tal cual." });
  try {
    const r = await askModel(sistema(formato), mensaje(formato, idea, respuestas), 900);
    await admin.rpc("gancho_coste", { p_id: id, p_coste: r.costUsd });
    return reply(200, validar(r.text, idea));
  } catch (e) {
    console.error("pulir-idea", String(e));
    return reply(200, respaldo(formato, idea));
  }
});
