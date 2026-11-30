// nube-ajuste: guarda una clave del servidor (Anthropic, Resend) en nube_ajustes sin que nadie la vea. La llama el
// flujo de GitHub «Claves de la Nube» con la cabecera x-reloj (la clave interna de nube_ajustes). verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const PERMITIDAS = ["anthropic", "resend"];

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const { data } = await admin.from("nube_ajustes").select("v").eq("k", "reloj").maybeSingle();
  const clave = String(data?.v ?? "");
  if (!clave || req.headers.get("x-reloj") !== clave) return new Response("no", { status: 401 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return new Response("json", { status: 400 }); }
  const hechas: string[] = [];
  for (const k of PERMITIDAS) {
    const v = typeof b[k] === "string" ? (b[k] as string).trim() : "";
    if (v.length >= 20 && v.length <= 400) {
      await admin.from("nube_ajustes").upsert({ k, v });
      hechas.push(k);
    }
  }
  return new Response(JSON.stringify({ guardadas: hechas }), { headers: { "content-type": "application/json" } });
});
