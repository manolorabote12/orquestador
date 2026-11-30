// nube-reloj: cada minuto (pg_cron) lanza las automatizaciones a las que les toca por hora.
// verify_jwt = false; se protege con la cabecera x-reloj = la clave de nube_ajustes (solo la conocen la base y la funcion).
import { createClient } from "npm:@supabase/supabase-js@2";
import { cronToca } from "../_flujos/motor.ts";
import { correrFlujo, type Flujo } from "../_flujos/nube.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
let CLAVE = "";
const POR_MINUTO = 40;

Deno.serve(async (req) => {
  if (!CLAVE) {
    const { data } = await admin.from("nube_ajustes").select("v").eq("k", "reloj").maybeSingle();
    CLAVE = String(data?.v ?? "");
  }
  if (!CLAVE || req.headers.get("x-reloj") !== CLAVE) return new Response("no", { status: 401 });
  const ahora = new Date();
  ahora.setSeconds(0, 0);
  const { data: flujos } = await admin.from("nube_flujos").select("*").eq("activo", true).eq("disparador", "hora").limit(5000);
  const tocan = (flujos ?? []).filter((f) => f.cron && cronToca(f.cron, ahora, f.zona || "Europe/Madrid")
    // Una vez por minuto aunque el reloj llame dos veces.
    && (!f.ultima || new Date(f.ultima).getTime() < ahora.getTime()));
  const lote = tocan.slice(0, POR_MINUTO);
  const trabajo = Promise.allSettled(lote.map((f) => correrFlujo(admin, f as Flujo, { hora: ahora.toISOString() }, "hora")));
  // @ts-ignore EdgeRuntime existe en Supabase
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(trabajo); else await trabajo;
  return new Response(JSON.stringify({ tocan: tocan.length, lanzados: lote.length }), { headers: { "content-type": "application/json" } });
});
