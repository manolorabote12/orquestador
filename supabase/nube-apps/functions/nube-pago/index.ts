// nube-pago: el aviso (webhook) de Stripe de una app hecha con el Orquestador. El creador lo apunta en SU Stripe a
//   https://xsyoszhexeacwiyaisof.supabase.co/functions/v1/nube-pago?app=<id de la app>
// con los eventos checkout.session.completed y customer.subscription.deleted. Se comprueba la firma con el secreto de
// esa app (nube_apps.cobro_secreto) y se marca el plan del usuario: «pro» al pagar, «gratis» al darse de baja.
// El usuario viaja en client_reference_id = "<app_id>__<user_id>" (lo pone orq.pagos.pagar). verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Firma de Stripe: cabecera «t=<segundos>,v1=<hmac>»; HMAC-SHA256 de «t.cuerpo» con el secreto; 5 minutos de margen. */
export async function firmaValida(cuerpo: string, cabecera: string, secreto: string, ahora = Date.now()): Promise<boolean> {
  const partes = Object.fromEntries(cabecera.split(",").map((p) => p.split("=", 2) as [string, string]).filter((p) => p.length === 2));
  const t = Number(partes.t);
  const firmas = cabecera.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!Number.isFinite(t) || !firmas.length || Math.abs(ahora / 1000 - t) > 300) return false;
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", clave, new TextEncoder().encode(`${t}.${cuerpo}`)));
  const esperada = Array.from(mac).map((b) => b.toString(16).padStart(2, "0")).join("");
  return firmas.some((f) => igual(f, esperada));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Solo POST" }, 405);
  const app = new URL(req.url).searchParams.get("app") ?? "";
  if (!UUID.test(app)) return json({ error: "app" }, 400);
  const cuerpo = await req.text();
  if (cuerpo.length > 200_000) return json({ error: "grande" }, 413);
  const { data: a } = await admin.from("nube_apps").select("id, cobro_secreto").eq("id", app).maybeSingle();
  if (!a?.cobro_secreto) return json({ error: "sin_cobros" }, 404);
  if (!(await firmaValida(cuerpo, req.headers.get("stripe-signature") ?? "", a.cobro_secreto))) return json({ error: "firma" }, 400);

  let ev: { type?: string; data?: { object?: Record<string, unknown> } };
  try { ev = JSON.parse(cuerpo); } catch { return json({ error: "json" }, 400); }
  const o = ev.data?.object ?? {};
  if (ev.type === "checkout.session.completed") {
    const ref = String(o.client_reference_id ?? "");
    const [appRef, user] = ref.split("__");
    if (appRef !== app || !UUID.test(user ?? "")) return json({ ok: true, nota: "sin usuario de esta app" });
    const pagado = o.payment_status === "paid" || o.payment_status === "no_payment_required";
    if (!pagado) return json({ ok: true, nota: "pago pendiente" });
    const { error } = await admin.from("nube_miembros")
      .update({ plan: "pro", stripe_cliente: o.customer ? String(o.customer) : null, plan_hasta: null })
      .eq("app_id", app).eq("user_id", user);
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, plan: "pro" });
  }
  if (ev.type === "customer.subscription.deleted" && o.customer) {
    await admin.from("nube_miembros").update({ plan: "gratis" }).eq("app_id", app).eq("stripe_cliente", String(o.customer));
    return json({ ok: true, plan: "gratis" });
  }
  return json({ ok: true, nota: "evento ignorado" });
});
