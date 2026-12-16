// App Gana: aviso («postback») de un proveedor de ofertas o encuestas cuando un usuario completa o pierde una oferta.
// La llama el proveedor, no la app: sin verificación de sesión (config.toml). URL que se da a cada proveedor:
//   https://<proyecto>.supabase.co/functions/v1/gana-oferta?p=<id del proveedor>&uid={user_id}&tx={transaction}&...
// La comprobación de cada uno (token, md5, hmac) y sus nombres de parámetros están en gana_proveedores.

import { adminClient } from "../_shared/http.ts";
import { leerAviso, type Proveedor } from "../_shared/gana.ts";

function texto(status: number, cuerpo: string): Response {
  return new Response(cuerpo, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") return texto(405, "method_not_allowed");
  const url = new URL(req.url);
  // Algunos proveedores mandan los datos por POST de formulario: se pasan a la URL para leerlos igual.
  if (req.method === "POST") {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("application/x-www-form-urlencoded")) {
      for (const [k, v] of new URLSearchParams(await req.text())) if (!url.searchParams.has(k)) url.searchParams.append(k, v);
    }
  }
  const id = url.searchParams.get("p") ?? "";
  const db = adminClient();
  const { data: prov } = await db.from("gana_proveedores").select("id, tipo, esquema, secreto, reparto_pct, params, ips, activo").eq("id", id).maybeSingle();
  if (!prov) return texto(404, "unknown_provider");
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  let aviso;
  try {
    aviso = await leerAviso(url, prov as Proveedor, ip);
  } catch (e) {
    console.warn("gana-oferta rechazado", id, (e as Error).message);
    return texto((e as Error).message === "firma" || (e as Error).message === "ip_no_permitida" ? 403 : 400, (e as Error).message);
  }
  const ok = (prov.params as { respuesta?: string })?.respuesta ?? "OK";
  if (aviso.anulada) {
    const { error } = await db.rpc("gana_anular", { p_proveedor: id, p_ref: aviso.tx });
    if (error) { console.error("gana_anular", error.message); return texto(500, "error"); }
    return texto(200, ok);
  }
  const { error } = await db.rpc("gana_acreditar", {
    p_user: aviso.uid, p_monedas: aviso.monedas, p_tipo: (prov as { tipo?: string }).tipo === "encuestas" ? "encuesta" : "oferta",
    p_proveedor: id, p_ref: aviso.tx, p_titulo: aviso.titulo, p_usd: aviso.usd,
  });
  if (error) {
    // Cuenta bloqueada o usuario inexistente: se contesta OK para que no reintente sin fin (queda en el registro).
    if (/blocked|foreign key|violates/.test(error.message)) { console.warn("gana-oferta sin abonar", id, error.message); return texto(200, ok); }
    console.error("gana_acreditar", error.message);
    return texto(500, "error");
  }
  return texto(200, ok);
});
