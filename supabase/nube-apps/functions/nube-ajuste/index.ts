// nube-ajuste: guarda una clave del servidor (Anthropic, Resend) en nube_ajustes sin que nadie la vea. La llama el flujo
// de GitHub «Claves de la Nube»; se fia solo de su identidad (token OIDC de GitHub firmado: repositorio
// manolorabote12/orquestador, ese flujo, rama main). Sin secretos compartidos. verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const PERMITIDAS = ["anthropic", "resend", "fabrica"];
const JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const REPO = "manolorabote12/orquestador";
const FLUJO = `${REPO}/.github/workflows/nube-claves.yml@refs/heads/main`;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: "https://token.actions.githubusercontent.com", audience: "orquestador-nube" });
    if (payload.repository !== REPO || payload.job_workflow_ref !== FLUJO || payload.ref !== "refs/heads/main") throw new Error("origen");
  } catch {
    return new Response("no", { status: 401 });
  }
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
