// App Gana: AdMob avisa cuando un usuario termina un anuncio con premio (verificación en el servidor, SSV).
// La llama Google, no la app (sin sesión, config.toml). En AdMob, el bloque «con premio» de la app Gana lleva esta
// URL como verificación; la app pone user_id = id de Supabase y custom_data = id del juego donde se vio (o vacío),
// o «doble» si el anuncio es para activar «Monedas x2».

import { adminClient, reply } from "../_shared/http.ts";
import { verifySsv } from "../_shared/admob-ssv.ts";
import { UUID } from "../_shared/gana.ts";

const BLOQUE = Deno.env.get("GANA_ADMOB_BLOQUE") ?? "";
const MAX_EDAD_MS = 24 * 3600_000;

Deno.serve(async (req) => {
  if (req.method !== "GET") return reply(405, { error: "method_not_allowed" });
  const url = new URL(req.url);
  if (!url.searchParams.has("signature")) return reply(200, { ok: true }); // Google prueba la URL sin firma.
  let d;
  try {
    d = await verifySsv(url);
  } catch (e) {
    console.warn("gana-anuncio rechazado:", (e as Error).message);
    return reply(400, { error: "invalid_signature" });
  }
  if (BLOQUE && !d.adUnit.endsWith(BLOQUE)) return reply(200, { result: "ignored_ad_unit" });
  if (!UUID.test(d.userId)) return reply(200, { result: "no_user" });
  if (Math.abs(Date.now() - d.timestampMs) > MAX_EDAD_MS) return reply(200, { result: "too_old" });
  const juego = url.searchParams.get("custom_data") ?? "";
  if (juego === "doble") { // «Monedas x2» durante 15 minutos
    const { data, error } = await adminClient().rpc("gana_anuncio_doble", { p_user: d.userId, p_transaccion: d.transactionId });
    if (error) {
      if (/foreign key/.test(error.message)) return reply(200, { result: "not_granted" });
      console.error("gana_anuncio_doble", error.message);
      return reply(500, { error: "grant_failed" });
    }
    return reply(200, { doble_hasta: data });
  }
  const { data, error } = await adminClient().rpc("gana_anuncio_visto", {
    p_user: d.userId, p_transaccion: d.transactionId, p_project: UUID.test(juego) ? juego : null,
  });
  if (error) {
    if (/blocked|foreign key/.test(error.message)) return reply(200, { result: "not_granted" });
    console.error("gana_anuncio_visto", error.message);
    return reply(500, { error: "grant_failed" }); // Google reintentará
  }
  return reply(200, { monedas: data });
});
