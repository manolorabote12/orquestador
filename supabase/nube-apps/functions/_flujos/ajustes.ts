// Claves de la Nube (Anthropic, Resend): primero los secretos de la funcion; si no estan, la tabla nube_ajustes, que
// solo lee el servidor. La rellena GitHub con nube-ajuste (la clave nunca se ve). Se guardan 5 minutos en memoria.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const cache = new Map<string, { v: string; t: number }>();

export async function ajuste(admin: SupabaseClient, k: string, env: string): Promise<string> {
  const deEnv = Deno.env.get(env) ?? "";
  if (deEnv) return deEnv;
  const c = cache.get(k);
  if (c && Date.now() - c.t < 300_000) return c.v;
  const { data } = await admin.from("nube_ajustes").select("v").eq("k", k).maybeSingle();
  const v = String(data?.v ?? "");
  cache.set(k, { v, t: Date.now() });
  return v;
}
