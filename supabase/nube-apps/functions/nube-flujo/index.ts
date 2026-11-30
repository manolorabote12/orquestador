// nube-flujo: ejecuta una automatizacion.
//  - POST /nube-flujo?id=<flujo>&clave=<clave>  -> webhook, formulario o Telegram (el cuerpo es el disparador)
//  - POST /nube-flujo {"id", "disparador", "seco"} con la sesion del dueno -> a mano o prueba en seco
// verify_jwt = false: la autenticacion la hace la funcion (clave del flujo o sesion del dueno).
import { createClient } from "npm:@supabase/supabase-js@2";
import { correrFlujo, type Flujo } from "../_flujos/nube.ts";
import type { Json } from "../_flujos/motor.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "content-type": "application/json" } });

function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Solo POST" }, 405);
  const u = new URL(req.url);
  const id = u.searchParams.get("id");
  const clave = u.searchParams.get("clave");

  // Del reloj (a su hora): cabecera x-reloj con la clave interna.
  const reloj = req.headers.get("x-reloj");
  if (id && reloj) {
    const { data: aj } = await admin.from("nube_ajustes").select("v").eq("k", "reloj").maybeSingle();
    if (!aj?.v || !igual(String(aj.v), reloj)) return json({ error: "no" }, 401);
    const { data: f } = await admin.from("nube_flujos").select("*").eq("id", id).eq("activo", true).maybeSingle();
    if (!f || f.disparador !== "hora") return json({ error: "No existe" }, 404);
    const trabajo = correrFlujo(admin, f as Flujo, { hora: new Date().toISOString() }, "hora");
    // @ts-ignore EdgeRuntime existe en Supabase
    if (typeof EdgeRuntime !== "undefined") { EdgeRuntime.waitUntil(trabajo); return json({ ok: true }); }
    return json(await trabajo);
  }

  // Por clave: webhook, formulario o Telegram.
  if (id && clave) {
    const { data: f } = await admin.from("nube_flujos").select("*").eq("id", id).maybeSingle();
    if (!f || !igual(String(f.clave), clave)) return json({ error: "No existe" }, 404);
    let cuerpo: Json = {};
    const tipo = req.headers.get("content-type") ?? "";
    try {
      if (tipo.includes("application/json")) cuerpo = await req.json();
      else if (tipo.includes("form")) cuerpo = Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, String(v).slice(0, 5000)]));
      else cuerpo = { texto: (await req.text()).slice(0, 20000) };
    } catch {
      return json({ error: "Cuerpo no valido" }, 400);
    }
    if (JSON.stringify(cuerpo).length > 100_000) return json({ error: "Demasiados datos" }, 413);
    // Mensajes del bot de Telegram del dueño: el primero que llega fija su chat (para «mandarme un Telegram»).
    const esTelegram = !!(cuerpo && typeof cuerpo === "object" && "update_id" in (cuerpo as Record<string, unknown>));
    if (esTelegram) {
      const m = (cuerpo as Record<string, Record<string, Record<string, unknown>>>).message;
      const tg = (f.conexiones?.telegram ?? {}) as { token?: string; chat?: string };
      if (m?.chat?.id && tg.token && !tg.chat) {
        await admin.from("nube_flujos").update({ conexiones: { ...(f.conexiones ?? {}), telegram: { ...tg, chat: String(m.chat.id) } } }).eq("id", f.id);
        await fetch(`https://api.telegram.org/bot${tg.token}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: m.chat.id, text: "Conectado: aquí te llegarán los avisos de tu automatización." }) }).catch(() => {});
        if (f.disparador !== "telegram") return json({ ok: true });
      }
      if (f.disparador !== "telegram" || !m?.text) return json({ ok: true });
      cuerpo = { texto: String(m.text).slice(0, 4000), chat: String(m.chat?.id ?? ""), nombre: String((m.from as Record<string, unknown>)?.first_name ?? "") };
    }
    if (!f.activo) return json({ error: "Esta automatizacion esta pausada" }, 409);
    if (!["webhook", "formulario", "telegram"].includes(f.disparador)) return json({ error: "Esta automatizacion no se dispara asi" }, 400);
    // Responde rapido a Telegram y a los formularios; el trabajo sigue en segundo plano.
    const trabajo = correrFlujo(admin, f as Flujo, cuerpo, f.disparador);
    // @ts-ignore EdgeRuntime existe en Supabase
    if (typeof EdgeRuntime !== "undefined") { EdgeRuntime.waitUntil(trabajo); return json({ ok: true, recibido: true }); }
    return json(await trabajo);
  }

  // Por sesion: el dueno lo lanza a mano o lo prueba en seco.
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const { data: quien } = await admin.auth.getUser(jwt);
  if (!quien?.user) return json({ error: "Entra con tu cuenta" }, 401);
  let b: { id?: string; disparador?: Json; seco?: boolean };
  try { b = await req.json(); } catch { return json({ error: "Peticion no valida" }, 400); }
  const { data: f } = await admin.from("nube_flujos").select("*").eq("id", String(b.id ?? "")).eq("dueno", quien.user.id).maybeSingle();
  if (!f) return json({ error: "No existe" }, 404);
  const seco = b.seco !== false;
  if (!seco && !f.activo) return json({ error: "Enciende la automatizacion para lanzarla de verdad" }, 409);
  return json(await correrFlujo(admin, f as Flujo, b.disparador ?? {}, seco ? "prueba" : "manual", seco));
});
