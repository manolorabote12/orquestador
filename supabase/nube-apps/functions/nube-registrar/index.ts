// nube-registrar: da de alta (o actualiza) una app en la Nube cuando su creador la publica. Solo la llama el servidor
// del Orquestador (cabecera x-fabrica = la clave «fabrica» de nube_ajustes). La app nace sin dueño: la reclama quien
// entre en ella con el correo del creador ya confirmado (nube_unirse). verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const LEER = ["todos", "usuarios", "propios", "admin"];
const ESCRIBIR = ["propios", "compartido", "admin", "publico"];
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });

function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Solo POST" }, 405);
  const { data: aj } = await admin.from("nube_ajustes").select("v").eq("k", "fabrica").maybeSingle();
  if (!aj?.v || !igual(String(aj.v), req.headers.get("x-fabrica") ?? "")) return json({ error: "no" }, 401);
  let b: { id?: string; correo?: string; nombre?: string; slug?: string; esquema?: { colecciones?: Record<string, { leer?: string; escribir?: string }> }; url?: string; creditos_ia?: number };
  try { b = await req.json(); } catch { return json({ error: "json" }, 400); }
  const correo = String(b.correo ?? "").trim().toLowerCase();
  const slug = String(b.slug ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo) || !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) return json({ error: "datos" }, 400);
  const colecciones: Record<string, unknown> = {};
  for (const [n, c] of Object.entries(b.esquema?.colecciones ?? {}).slice(0, 30)) {
    if (/^[a-z][a-z0-9_]{0,39}$/.test(n) && LEER.includes(String(c?.leer)) && ESCRIBIR.includes(String(c?.escribir))) colecciones[n] = c;
  }
  const fila = { nombre: String(b.nombre ?? slug).slice(0, 80) || slug, esquema: { colecciones }, publicada: b.url ? String(b.url).slice(0, 300) : null };
  // Volver a publicar la misma app (mismo id o mismo slug y mismo creador): se actualiza.
  let existente: { id: string; correo_dueno: string | null } | null = null;
  if (b.id) existente = (await admin.from("nube_apps").select("id, correo_dueno").eq("id", b.id).maybeSingle()).data;
  if (!existente) existente = (await admin.from("nube_apps").select("id, correo_dueno").eq("slug", slug).maybeSingle()).data;
  if (existente && (existente.correo_dueno ?? "").toLowerCase() !== correo) return json({ error: "slug_ocupado" }, 409);
  if (existente) {
    const { error } = await admin.from("nube_apps").update(fila).eq("id", existente.id);
    if (error) return json({ error: error.message }, 500);
    return json({ app_id: existente.id, nueva: false });
  }
  const { data, error } = await admin.from("nube_apps").insert({ ...fila, slug, correo_dueno: correo, dueno: null,
    creditos_ia: Math.max(0, Math.min(Number(b.creditos_ia ?? 50), 1000)) }).select("id").single();
  if (error) return json({ error: error.message }, 500);
  return json({ app_id: data.id, nueva: true });
});
