// nube-flujos-admin: el servidor del Orquestador gestiona aqui las automatizaciones de sus creadores (cabecera x-fabrica).
// Acciones (POST {accion, proyecto, correo, ...}):
//   instalar {nombre, definicion, creditos}  -> crea o actualiza el flujo (apagado la primera vez)
//   estado                                   -> activo, ultima, fallos, creditos, enlace, telegram, ultimas ejecuciones
//   activar {activo}                         -> enciende o apaga
//   telegram {token}                         -> conecta el bot del creador (comprueba el token y le pone el webhook)
//   probar {disparador}                      -> ejecucion en seco (sin enviar nada) y su registro
// verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";
import { correrFlujo, type Flujo } from "../_flujos/nube.ts";
import { validar, type Json } from "../_flujos/motor.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });

function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function enlace(f: { id: string; clave: string }): string {
  return `${URL_SB}/functions/v1/nube-flujo?id=${f.id}&clave=${f.clave}`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Solo POST" }, 405);
  const { data: aj } = await admin.from("nube_ajustes").select("v").eq("k", "fabrica").maybeSingle();
  if (!aj?.v || !igual(String(aj.v), req.headers.get("x-fabrica") ?? "")) return json({ error: "no" }, 401);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "json" }, 400); }
  const proyecto = String(b.proyecto ?? "");
  const correo = String(b.correo ?? "").trim().toLowerCase();
  if (!/^[0-9a-f-]{36}$/.test(proyecto) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return json({ error: "datos" }, 400);
  const { data: f } = await admin.from("nube_flujos").select("*").eq("proyecto", proyecto).maybeSingle();
  if (f && String(f.correo_dueno ?? "").toLowerCase() !== correo) return json({ error: "no" }, 403);
  const accion = String(b.accion ?? "");

  if (accion === "instalar") {
    const def = b.definicion as Record<string, unknown>;
    const errores = validar(def);
    if (errores.length) return json({ error: "flujo_no_valido", detalle: errores.slice(0, 5) }, 400);
    const nombre = String(b.nombre ?? def.nombre ?? "Automatización").slice(0, 80);
    if (f) {
      await admin.from("nube_flujos").update({ definicion: def, nombre }).eq("id", f.id);
      return json({ id: f.id, nuevo: false });
    }
    const { data, error } = await admin.from("nube_flujos").insert({ dueno: null, correo_dueno: correo, proyecto, nombre, definicion: def,
      activo: false, creditos_ia: Math.max(0, Math.min(Number(b.creditos ?? 200), 5000)) }).select("id").single();
    if (error) return json({ error: error.message }, 500);
    return json({ id: data.id, nuevo: true });
  }
  if (!f) return json({ error: "no_instalada" }, 404);

  if (accion === "estado") {
    const { data: ej } = await admin.from("nube_ejecuciones").select("inicio, ms, ok, seco, origen, error, registro").eq("flujo_id", f.id)
      .order("inicio", { ascending: false }).limit(15);
    const tg = (f.conexiones?.telegram ?? {}) as { token?: string; chat?: string };
    return json({ id: f.id, activo: f.activo, disparador: f.disparador, cron: f.cron, ultima: f.ultima, fallos: f.fallos_seguidos,
      creditos: f.creditos_ia, enlace: ["webhook", "formulario", "telegram"].includes(f.disparador) || tg.token ? enlace(f) : null,
      telegram: tg.token ? { conectado: true, chat: !!tg.chat } : { conectado: false }, ejecuciones: ej ?? [] });
  }
  if (accion === "activar") {
    const activo = b.activo === true;
    await admin.from("nube_flujos").update({ activo, ...(activo ? { fallos_seguidos: 0 } : {}) }).eq("id", f.id);
    return json({ activo });
  }
  if (accion === "telegram") {
    const token = String(b.token ?? "").trim();
    if (!/^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(token)) return json({ error: "token", mensaje: "Ese no parece un token de BotFather." }, 400);
    const yo = await fetch(`https://api.telegram.org/bot${token}/getMe`).then((r) => r.json()).catch(() => null);
    if (!yo?.ok) return json({ error: "token", mensaje: "Telegram no reconoce ese token." }, 400);
    const w = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: enlace(f), allowed_updates: ["message"] }) }).then((r) => r.json()).catch(() => null);
    if (!w?.ok) return json({ error: "webhook", mensaje: "No se pudo conectar el bot. Inténtalo otra vez." }, 502);
    await admin.from("nube_flujos").update({ conexiones: { ...(f.conexiones ?? {}), telegram: { token } } }).eq("id", f.id);
    return json({ bot: yo.result?.username ?? "" });
  }
  if (accion === "probar") {
    const r = await correrFlujo(admin, f as Flujo, (b.disparador ?? {}) as Json, "prueba", true);
    return json(r);
  }
  return json({ error: "accion" }, 400);
});
