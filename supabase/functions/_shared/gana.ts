// App Gana (16 dic): lectura de los avisos («postbacks») de los proveedores de ofertas y encuestas.
// Cada proveedor llama a nuestra URL cuando un usuario completa (o se le anula) una oferta. Como cada uno usa sus
// propios nombres de parámetros y su forma de firmar, todo se configura por proveedor en gana_proveedores.params:
//
//   esquema "token":        la URL del aviso lleva ?clave=<secreto> (sirve con cualquier proveedor que deje poner
//                           la URL a mano; va por HTTPS). Opcional: lista de IPs del proveedor.
//   esquema "md5":          hash = md5(campos unidos + secreto), p. ej. CPX: md5(trans_id + "-" + secreto).
//   esquema "hmac_sha256":  firma = HMAC-SHA256(secreto, la URL sin el parámetro de la firma) en hex.
//
// Sin dependencias: se prueba con Node (pruebas/gana.mjs).

export interface ParamsProveedor {
  usuario?: string;        // parámetro con el id del usuario (por defecto "uid")
  transaccion?: string;    // id único de la transacción (por defecto "tx")
  importe?: string;        // parámetro con el importe (por defecto "monedas")
  unidad?: "monedas" | "usd" | "eur"; // qué trae el importe (por defecto "monedas": ya con nuestro ratio)
  estado?: string;         // parámetro de estado (opcional)
  anulada?: string[];      // valores de estado que significan anulación (p. ej. ["2", "reversed", "chargeback"])
  titulo?: string;         // nombre de la oferta (opcional)
  pago_usd?: string;       // lo que nos paga el proveedor, en dólares (opcional, para cuentas)
  firma?: string;          // parámetro de la firma (md5 / hmac); por defecto "hash"
  clave?: string;          // parámetro del token (esquema token); por defecto "clave"
  campos_md5?: string[];   // campos que entran en el md5, en orden
  separador_md5?: string;  // separador entre campos y secreto (por defecto "")
  respuesta?: string;      // lo que hay que contestar si va bien (por defecto "OK")
  prefijo_anulacion?: string; // algunos (ayeT: "r-") anulan mandando la transacción original con un prefijo
}

export interface Proveedor {
  id: string;
  esquema: "token" | "md5" | "hmac_sha256";
  secreto: string;
  reparto_pct?: number | null;
  params: ParamsProveedor;
  ips?: string[] | null;
}

export interface Aviso {
  uid: string;
  tx: string;
  monedas: number;
  anulada: boolean;
  titulo: string | null;
  usd: number | null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Comparación en tiempo constante (que no se pueda adivinar la firma por lo que tarda). */
export function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hmacSha256(secreto: string, texto: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto)));
}

// MD5 propio (WebCrypto no lo tiene y algunos proveedores lo siguen usando para firmar).
export function md5(texto: string): string {
  const b = new TextEncoder().encode(texto);
  const k = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  const r = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const len = b.length;
  const n = ((len + 8) >>> 6) + 1;
  const w = new Uint32Array(n * 16);
  for (let i = 0; i < len; i++) w[i >> 2] |= b[i] << ((i % 4) * 8);
  w[len >> 2] |= 0x80 << ((len % 4) * 8);
  w[n * 16 - 2] = (len * 8) >>> 0;
  w[n * 16 - 1] = Math.floor(len / 0x20000000);
  let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let o = 0; o < w.length; o += 16) {
    let [A, B, C, D] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const s = r[(i >> 4) * 4 + (i % 4)];
      const tmp = D;
      D = C;
      C = B;
      const x = (A + F + k[i] + w[o + g]) >>> 0;
      B = (B + ((x << s) | (x >>> (32 - s)))) >>> 0;
      A = tmp;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, "0")).join("")).join("");
}

/** URL sin el parámetro de la firma (lo que firman los proveedores HMAC), conservando el orden original. */
export function sinFirma(url: URL, firma: string): string {
  const q = url.search.replace(/^\?/, "").split("&").filter((p) => p && decodeURIComponent(p.split("=")[0]) !== firma).join("&");
  return url.origin + url.pathname + (q ? "?" + q : "");
}

/** Monedas para el usuario a partir del importe del aviso. Con dólares o euros se aplica nuestro reparto. */
export function monedasDe(valor: number, unidad: ParamsProveedor["unidad"], repartoPct: number, monedasPorEuro = 1000, eurPorUsd = 0.92): number {
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  if (!unidad || unidad === "monedas") return Math.floor(valor);
  const eur = unidad === "usd" ? valor * eurPorUsd : valor;
  return Math.floor(eur * monedasPorEuro * repartoPct / 100);
}

/** Comprueba y lee un aviso. Lanza Error con un motivo corto si no vale. */
export async function leerAviso(url: URL, prov: Proveedor, ip: string | null, repartoPorDefecto = 75): Promise<Aviso> {
  const p = url.searchParams;
  const c = prov.params ?? {};
  if (!prov.secreto) throw new Error("sin_secreto");
  if (prov.ips?.length && (!ip || !prov.ips.includes(ip))) throw new Error("ip_no_permitida");
  if (prov.esquema === "token") {
    if (!iguales(p.get(c.clave ?? "clave") ?? "", prov.secreto)) throw new Error("firma");
  } else if (prov.esquema === "md5") {
    const campos = (c.campos_md5 ?? [c.transaccion ?? "tx"]).map((n) => p.get(n) ?? "");
    const esperado = md5(campos.join(c.separador_md5 ?? "") + (c.separador_md5 ?? "") + prov.secreto);
    if (!iguales((p.get(c.firma ?? "hash") ?? "").toLowerCase(), esperado)) throw new Error("firma");
  } else if (prov.esquema === "hmac_sha256") {
    const esperado = await hmacSha256(prov.secreto, sinFirma(url, c.firma ?? "hash"));
    if (!iguales((p.get(c.firma ?? "hash") ?? "").toLowerCase(), esperado)) throw new Error("firma");
  } else {
    throw new Error("esquema");
  }
  const uid = (p.get(c.usuario ?? "uid") ?? "").trim();
  if (!UUID.test(uid)) throw new Error("usuario");
  const tx = (p.get(c.transaccion ?? "tx") ?? "").trim();
  if (!tx || tx.length > 200) throw new Error("transaccion");
  const estado = c.estado ? (p.get(c.estado) ?? "").toLowerCase() : "";
  let anulada = !!estado && (c.anulada ?? ["reversed", "chargeback", "2", "-1"]).map((x) => x.toLowerCase()).includes(estado);
  let txFinal = tx;
  if (c.prefijo_anulacion && tx.startsWith(c.prefijo_anulacion)) { anulada = true; txFinal = tx.slice(c.prefijo_anulacion.length); }
  const usdTxt = c.pago_usd ? p.get(c.pago_usd) : null;
  const usd = usdTxt != null && usdTxt !== "" && Number.isFinite(Number(usdTxt)) ? Number(usdTxt) : null;
  const monedas = monedasDe(Math.abs(Number(p.get(c.importe ?? "monedas") ?? "")), c.unidad, prov.reparto_pct ?? repartoPorDefecto);
  if (!anulada && monedas <= 0) throw new Error("importe");
  if (monedas > 200_000) throw new Error("importe_excesivo"); // 200 € de una vez: sospechoso, se revisa a mano.
  const titulo = c.titulo ? (p.get(c.titulo) ?? "").slice(0, 120) || null : null;
  return { uid, tx: txFinal, monedas, anulada, titulo, usd };
}
