// App Gana: lectura y firma de los avisos de los proveedores de ofertas.
import { createHash, createHmac } from "node:crypto";
import { leerAviso, md5, monedasDe, sinFirma } from "./.gana.mjs";

let fallos = 0;
const ok = (n, c, d = "") => { console.log((c ? "  OK   " : "  FALLO ") + n + (c ? "" : `  (${d})`)); if (!c) fallos++; };
const U = "0ac00e96-6a3d-4b02-adae-9fc4e3283eee";
const base = "https://x.supabase.co/functions/v1/gana-oferta";
const falla = async (n, f, motivo) => { try { await f(); ok(n, false, "no falló"); } catch (e) { ok(n, e.message === motivo, e.message); } };

for (const t of ["", "a", "abc", "Orquestador Gana ñ", "x".repeat(200)]) ok(`md5 «${t.slice(0, 12)}»`, md5(t) === createHash("md5").update(t).digest("hex"));

// Token en la URL
const tok = { id: "torox", esquema: "token", secreto: "s3cr3t", params: {} };
let a = await leerAviso(new URL(`${base}?p=torox&clave=s3cr3t&uid=${U}&tx=T1&monedas=750`), tok, null);
ok("token: lee usuario, transacción y monedas", a.uid === U && a.tx === "T1" && a.monedas === 750 && !a.anulada);
await falla("token: clave mala", () => leerAviso(new URL(`${base}?p=torox&clave=otra&uid=${U}&tx=T1&monedas=750`), tok, null), "firma");
await falla("usuario que no es un id", () => leerAviso(new URL(`${base}?clave=s3cr3t&uid=pepe&tx=T1&monedas=7`), tok, null), "usuario");
await falla("sin transacción", () => leerAviso(new URL(`${base}?clave=s3cr3t&uid=${U}&monedas=7`), tok, null), "transaccion");
await falla("importe cero", () => leerAviso(new URL(`${base}?clave=s3cr3t&uid=${U}&tx=1&monedas=0`), tok, null), "importe");
await falla("importe exagerado", () => leerAviso(new URL(`${base}?clave=s3cr3t&uid=${U}&tx=1&monedas=999999`), tok, null), "importe_excesivo");
await falla("IP fuera de la lista", () => leerAviso(new URL(`${base}?clave=s3cr3t&uid=${U}&tx=1&monedas=5`), { ...tok, ips: ["1.2.3.4"] }, "9.9.9.9"), "ip_no_permitida");

// MD5 tipo CPX: hash = md5(trans_id-secreto), importe en dólares con nuestro reparto (60 %), estado 2 = anulada.
const cpx = { id: "cpx", esquema: "md5", secreto: "K", reparto_pct: 60, params: { usuario: "user_id", transaccion: "trans_id", importe: "amount_usd", unidad: "usd", estado: "status", anulada: ["2"], separador_md5: "-", firma: "hash", pago_usd: "amount_usd" } };
const h = createHash("md5").update("abc-K").digest("hex");
a = await leerAviso(new URL(`${base}?p=cpx&user_id=${U}&trans_id=abc&amount_usd=1.50&status=1&hash=${h}`), cpx, null);
ok("md5: 1,50 $ → 828 monedas (60 % de 1,38 €)", a.monedas === 828 && a.usd === 1.5, String(a.monedas));
a = await leerAviso(new URL(`${base}?p=cpx&user_id=${U}&trans_id=abc&amount_usd=1.50&status=2&hash=${h}`), cpx, null);
ok("md5: estado 2 es anulación", a.anulada);
await falla("md5: hash malo", () => leerAviso(new URL(`${base}?user_id=${U}&trans_id=abc&amount_usd=1&hash=00`), cpx, null), "firma");

// HMAC sobre la URL sin la firma
const hm = { id: "ayet", esquema: "hmac_sha256", secreto: "clave-larga", params: { firma: "sig", titulo: "offer" } };
const sinf = `${base}?p=ayet&uid=${U}&tx=Z9&monedas=1200&offer=Juego%20X`;
const sig = createHmac("sha256", "clave-larga").update(sinf).digest("hex");
a = await leerAviso(new URL(`${sinf}&sig=${sig}`), hm, null);
ok("hmac: válido, con título", a.monedas === 1200 && a.titulo === "Juego X");
ok("hmac: la firma puede ir en medio", sinFirma(new URL(`${base}?a=1&sig=x&b=2`), "sig") === `${base}?a=1&b=2`);
await falla("hmac: URL tocada (más monedas)", () => leerAviso(new URL(`${sinf.replace("1200", "9000")}&sig=${sig}`), hm, null), "firma");
await falla("sin secreto configurado", () => leerAviso(new URL(`${base}?uid=${U}`), { ...tok, secreto: "" }, null), "sin_secreto");
// Anulación con prefijo en la transacción (ayeT: «r-» + la original)
const ay = { id: "ayet", esquema: "token", secreto: "s", reparto_pct: 60, params: { estado: "cb", anulada: ["1"], prefijo_anulacion: "r-", unidad: "usd", importe: "usd", pago_usd: "usd" } };
a = await leerAviso(new URL(`${base}?clave=s&uid=${U}&tx=r-777&usd=0.5&cb=1`), ay, null);
ok("prefijo r-: anula la transacción original", a.anulada && a.tx === "777", JSON.stringify(a));
a = await leerAviso(new URL(`${base}?clave=s&uid=${U}&tx=777&usd=0.5&cb=0`), ay, null);
ok("sin prefijo: alta normal (0,5 $ → 276)", !a.anulada && a.tx === "777" && a.monedas === 276, JSON.stringify(a));
ok("euros con reparto 50 %", monedasDe(2, "eur", 50) === 1000);
console.log(`== ${fallos} fallos ==`);
process.exit(fallos ? 1 : 0);
