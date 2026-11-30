// Motor de las automatizaciones (flujos) del Orquestador. Sin dependencias: corre igual en las Edge Functions (Deno)
// y en la fabrica (Node 22) para las pruebas en seco. Todo lo que toca fuera (IA, correo, Telegram, webs, datos) llega
// por «servicios», asi en una prueba se simula lo que tiene efectos y se ve paso a paso.
//
// Un flujo:
// {
//   "nombre": "Resumen de los lunes",
//   "disparador": {"tipo": "hora", "cron": "0 8 * * 1", "zona": "Europe/Madrid"}
//               | {"tipo": "webhook"} | {"tipo": "formulario", "campos": [{"nombre": "correo", "tipo": "email"}]}
//               | {"tipo": "telegram"} | {"tipo": "datos", "coleccion": "pedidos", "evento": "crear"} | {"tipo": "manual"},
//   "pasos": [
//     {"id": "web", "tipo": "leer_web", "url": "https://..."},
//     {"id": "resumen", "tipo": "ia", "pregunta": "Resume esto: {{web.texto}}", "formato": "json", "ejemplo": {"titulo": "", "urgente": false}},
//     {"tipo": "si", "condicion": {"valor": "{{resumen.urgente}}", "es": true}, "entonces": [...], "si_no": [...]},
//     {"tipo": "para_cada", "lista": "{{web.enlaces}}", "como": "enlace", "pasos": [...]},
//     {"tipo": "correo", "para": "yo", "asunto": "...", "texto": "..."},
//     {"tipo": "telegram", "texto": "...", "chat": "{{disparador.chat}}"},
//     {"tipo": "http", "metodo": "POST", "url": "...", "cabeceras": {}, "cuerpo": {...}},
//     {"tipo": "guardar", "coleccion": "resumenes", "datos": {"texto": "{{resumen.titulo}}"}},
//     {"tipo": "buscar", "id": "previos", "coleccion": "resumenes", "donde": {...}, "limite": 10},
//     {"tipo": "fijar", "id": "total", "valor": "{{previos.cantidad}}"},
//     {"tipo": "parar", "si": {"valor": "{{total}}", "mayor": 10}}
//   ]
// }
// Plantillas {{ruta.a.dato}}: disparador.*, el id de cualquier paso anterior, el «como» de un para_cada, ahora.fecha,
// ahora.hora. Si el texto es SOLO una plantilla, se conserva el tipo (lista, numero, objeto).

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export interface Servicios {
  ia(pregunta: string, op: { sistema?: string; formato: "texto" | "json"; ejemplo?: Json; memoria?: string }): Promise<Json>;
  leerWeb(url: string): Promise<{ texto: string; titulo: string; enlaces: string[] }>;
  http(metodo: string, url: string, cabeceras: Record<string, string>, cuerpo: Json | undefined): Promise<{ estado: number; datos: Json }>;
  correo(para: string, asunto: string, texto: string): Promise<void>;
  telegram(chat: string, texto: string): Promise<void>;
  guardar(coleccion: string, datos: Json): Promise<{ id: string }>;
  buscar(coleccion: string, donde: Record<string, Json>, limite: number): Promise<Json[]>;
}

export interface Registro {
  paso: string;
  tipo: string;
  ok: boolean;
  ms: number;
  resultado?: Json;
  error?: string;
  simulado?: boolean;
}

export interface Resultado {
  ok: boolean;
  parado?: string;
  error?: string;
  registro: Registro[];
  contexto: Record<string, Json>;
  usos_ia: number;
}

export const TIPOS_PASO = ["ia", "leer_web", "http", "correo", "telegram", "guardar", "buscar", "si", "para_cada", "fijar", "parar"] as const;
export const TIPOS_DISPARADOR = ["hora", "webhook", "formulario", "telegram", "datos", "manual"] as const;
const MAX_PASOS = 40;
const MAX_VUELTAS = 50;
const MAX_EJECUTADOS = 300;
const MAX_IA = 30;

// ------------------------------------------------------------------ validar

export function validar(f: unknown): string[] {
  const e: string[] = [];
  const flujo = f as Record<string, unknown>;
  if (!flujo || typeof flujo !== "object") return ["el flujo tiene que ser un objeto"];
  if (typeof flujo.nombre !== "string" || !flujo.nombre.trim()) e.push("falta el nombre");
  const d = flujo.disparador as Record<string, unknown> | undefined;
  if (!d || !TIPOS_DISPARADOR.includes(d.tipo as typeof TIPOS_DISPARADOR[number])) {
    e.push(`disparador.tipo tiene que ser ${TIPOS_DISPARADOR.join("|")}`);
  } else if (d.tipo === "hora") {
    const err = validarCron(String(d.cron ?? ""));
    if (err) e.push(`disparador.cron: ${err}`);
  } else if (d.tipo === "datos" && !/^[a-z][a-z0-9_]{0,39}$/.test(String(d.coleccion ?? ""))) {
    e.push("disparador.coleccion no valida");
  }
  const ids = new Set<string>(["disparador", "ahora"]);
  const contar = { n: 0 };
  validarPasos(flujo.pasos, "pasos", e, ids, contar);
  if (contar.n > MAX_PASOS) e.push(`demasiados pasos (${contar.n}; como mucho ${MAX_PASOS})`);
  return e;
}

function validarPasos(pasos: unknown, donde: string, e: string[], ids: Set<string>, contar: { n: number }) {
  if (!Array.isArray(pasos) || pasos.length === 0) {
    e.push(`${donde}: hace falta al menos un paso`);
    return;
  }
  pasos.forEach((p0, i) => {
    const p = p0 as Record<string, unknown>;
    const aqui = `${donde}[${i}]`;
    contar.n++;
    if (!p || typeof p !== "object" || !TIPOS_PASO.includes(p.tipo as typeof TIPOS_PASO[number])) {
      e.push(`${aqui}: tipo tiene que ser ${TIPOS_PASO.join("|")}`);
      return;
    }
    if (p.id !== undefined) {
      if (typeof p.id !== "string" || !/^[a-z][a-z0-9_]{0,30}$/.test(p.id)) e.push(`${aqui}: id en minusculas (a-z, 0-9, _)`);
      else if (ids.has(p.id)) e.push(`${aqui}: el id «${p.id}» esta repetido`);
      else ids.add(p.id);
    }
    const falta = (k: string) => { if (p[k] === undefined || p[k] === "") e.push(`${aqui} (${p.tipo}): falta «${k}»`); };
    switch (p.tipo) {
      case "ia": falta("pregunta"); if (p.formato === "json" && p.ejemplo === undefined) e.push(`${aqui}: con formato json hace falta «ejemplo»`); break;
      case "leer_web": falta("url"); break;
      case "http": falta("url"); if (p.metodo && !["GET", "POST", "PUT", "PATCH", "DELETE"].includes(String(p.metodo))) e.push(`${aqui}: metodo no valido`); break;
      case "correo": falta("asunto"); falta("texto"); break;
      case "telegram": falta("texto"); break;
      case "guardar": falta("coleccion"); falta("datos"); break;
      case "buscar": falta("coleccion"); break;
      case "fijar": falta("id"); falta("valor"); break;
      case "si": falta("condicion"); validarPasos(p.entonces, `${aqui}.entonces`, e, ids, contar); if (p.si_no !== undefined) validarPasos(p.si_no, `${aqui}.si_no`, e, ids, contar); break;
      case "para_cada": falta("lista"); if (p.como !== undefined && !/^[a-z][a-z0-9_]{0,30}$/.test(String(p.como))) e.push(`${aqui}: «como» no valido`); validarPasos(p.pasos, `${aqui}.pasos`, e, new Set([...ids, String(p.como ?? "elemento")]), contar); break;
      case "parar": break;
    }
  });
}

// ------------------------------------------------------------------ cron (min hora dia mes dia_semana)

const RANGOS: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]];

function campoCron(c: string, [lo, hi]: [number, number]): Set<number> | null {
  const out = new Set<number>();
  for (const parte of c.split(",")) {
    const m = parte.match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/);
    if (!m) return null;
    let [a, b] = [lo, hi];
    if (m[1] !== "*") {
      const [x, y] = m[1].split("-").map(Number);
      a = x;
      b = y ?? (m[2] ? hi : x);
    }
    const paso = m[2] ? Number(m[2]) : 1;
    if (a < lo || b > hi || a > b || paso < 1) return null;
    for (let v = a; v <= b; v += paso) out.add(v);
  }
  return out;
}

export function validarCron(cron: string): string {
  const c = cron.trim().split(/\s+/);
  if (c.length !== 5) return "tiene que tener 5 partes: minuto hora dia mes dia_semana (p. ej. «0 8 * * 1» = lunes a las 8)";
  for (let i = 0; i < 5; i++) if (!campoCron(c[i], RANGOS[i])) return `la parte «${c[i]}» no es valida`;
  if (c[0] === "*") return "como mucho una vez por minuto exacto: pon un minuto concreto (p. ej. «0»)";
  return "";
}

// ¿Toca a esta hora? (fecha en la zona del flujo; por defecto Europe/Madrid)
export function cronToca(cron: string, fecha: Date, zona = "Europe/Madrid"): boolean {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour12: false, minute: "numeric", hour: "numeric",
    day: "numeric", month: "numeric", weekday: "short" }).formatToParts(fecha).map((p) => [p.type, p.value]));
  const dias: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const v = [Number(partes.minute), Number(partes.hour) % 24, Number(partes.day), Number(partes.month), dias[partes.weekday]];
  const c = cron.trim().split(/\s+/);
  return c.length === 5 && c.every((x, i) => campoCron(x, RANGOS[i])?.has(v[i]));
}

// ------------------------------------------------------------------ plantillas

function obtener(ctx: Record<string, Json>, ruta: string): Json | undefined {
  let v: Json | undefined = ctx as Json;
  for (const k of ruta.split(".")) {
    if (v === null || v === undefined || typeof v !== "object") return undefined;
    if (Array.isArray(v)) {
      if (k === "cantidad") return v.length;
      v = v[Number(k)];
    } else v = (v as Record<string, Json>)[k];
  }
  return v;
}

export function rellenar(x: Json | undefined, ctx: Record<string, Json>): Json {
  if (typeof x === "string") {
    const solo = x.match(/^\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}$/);
    if (solo) return obtener(ctx, solo[1]) ?? "";
    return x.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, r) => {
      const v = obtener(ctx, r);
      return v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    });
  }
  if (Array.isArray(x)) return x.map((y) => rellenar(y, ctx));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, rellenar(v, ctx)]));
  return x ?? null;
}

export function cumple(c: Json, ctx: Record<string, Json>): boolean {
  if (typeof c === "string" || typeof c === "boolean") {
    const v = rellenar(c, ctx);
    return !(v === false || v === "" || v === "false" || v === 0 || v === null || (Array.isArray(v) && !v.length));
  }
  if (!c || typeof c !== "object" || Array.isArray(c)) return false;
  const o = c as Record<string, Json>;
  if (Array.isArray(o.todas)) return o.todas.every((y) => cumple(y, ctx));
  if (Array.isArray(o.alguna)) return o.alguna.some((y) => cumple(y, ctx));
  const v = rellenar(o.valor, ctx);
  if ("es" in o) return JSON.stringify(v) === JSON.stringify(rellenar(o.es, ctx)) || String(v) === String(rellenar(o.es, ctx));
  if ("no_es" in o) return String(v) !== String(rellenar(o.no_es, ctx));
  if ("contiene" in o) return String(v ?? "").toLowerCase().includes(String(rellenar(o.contiene, ctx)).toLowerCase());
  if ("mayor" in o) return Number(v) > Number(rellenar(o.mayor, ctx));
  if ("menor" in o) return Number(v) < Number(rellenar(o.menor, ctx));
  if ("vacio" in o) return (v === "" || v === null || (Array.isArray(v) && !v.length)) === Boolean(o.vacio);
  return cumple(v, ctx);
}

// ------------------------------------------------------------------ ejecutar

class Parar extends Error {}

export async function ejecutar(flujo: Record<string, unknown>, disparador: Json, s: Servicios, ahora = new Date(), zona = "Europe/Madrid"): Promise<Resultado> {
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: zona, dateStyle: "full" }).format(ahora);
  const hora = new Intl.DateTimeFormat("es-ES", { timeZone: zona, timeStyle: "short" }).format(ahora);
  const ctx: Record<string, Json> = { disparador, ahora: { fecha, hora, iso: ahora.toISOString() } };
  const registro: Registro[] = [];
  const estado = { ejecutados: 0, ia: 0 };
  let parado: string | undefined;
  try {
    await correrPasos(flujo.pasos as Record<string, Json>[], ctx, s, registro, estado);
  } catch (e) {
    if (e instanceof Parar) parado = e.message;
    else return { ok: false, error: (e as Error).message, registro, contexto: ctx, usos_ia: estado.ia };
  }
  return { ok: true, parado, registro, contexto: ctx, usos_ia: estado.ia };
}

async function correrPasos(pasos: Record<string, Json>[], ctx: Record<string, Json>, s: Servicios, reg: Registro[], est: { ejecutados: number; ia: number }) {
  for (let i = 0; i < pasos.length; i++) {
    const p = pasos[i];
    if (++est.ejecutados > MAX_EJECUTADOS) throw new Error(`demasiados pasos en una ejecucion (mas de ${MAX_EJECUTADOS})`);
    const nombre = String(p.id ?? `${p.tipo}_${i + 1}`);
    const t0 = Date.now();
    const r: Registro = { paso: nombre, tipo: String(p.tipo), ok: true, ms: 0 };
    try {
      let salida: Json = null;
      switch (p.tipo) {
        case "ia": {
          if (++est.ia > MAX_IA) throw new Error(`demasiadas llamadas a la IA en una ejecucion (mas de ${MAX_IA})`);
          const formato = p.formato === "json" ? "json" : "texto";
          salida = await s.ia(String(rellenar(p.pregunta, ctx)).slice(0, 20000), {
            sistema: p.sistema ? String(rellenar(p.sistema, ctx)) : undefined, formato, ejemplo: p.ejemplo,
            memoria: p.memoria ? String(rellenar(p.memoria, ctx)) : undefined });
          break;
        }
        case "leer_web": {
          const url = String(rellenar(p.url, ctx));
          comprobarUrl(url);
          salida = await s.leerWeb(url) as unknown as Json;
          break;
        }
        case "http": {
          const url = String(rellenar(p.url, ctx));
          comprobarUrl(url);
          const cab = rellenar(p.cabeceras ?? {}, ctx) as Record<string, string>;
          salida = await s.http(String(p.metodo ?? "GET"), url, Object.fromEntries(Object.entries(cab).map(([k, v]) => [k, String(v)])),
            p.cuerpo === undefined ? undefined : rellenar(p.cuerpo, ctx)) as unknown as Json;
          break;
        }
        case "correo":
          await s.correo(String(rellenar(p.para ?? "yo", ctx)), String(rellenar(p.asunto, ctx)).slice(0, 200), String(rellenar(p.texto, ctx)).slice(0, 50000));
          salida = "enviado";
          break;
        case "telegram":
          await s.telegram(String(rellenar(p.chat ?? "yo", ctx)), String(rellenar(p.texto, ctx)).slice(0, 4000));
          salida = "enviado";
          break;
        case "guardar":
          salida = await s.guardar(String(p.coleccion), rellenar(p.datos, ctx)) as unknown as Json;
          break;
        case "buscar": {
          const filas = await s.buscar(String(p.coleccion), (rellenar(p.donde ?? {}, ctx) ?? {}) as Record<string, Json>, Math.min(Number(p.limite ?? 20), 100));
          salida = filas;
          break;
        }
        case "fijar":
          salida = rellenar(p.valor, ctx);
          break;
        case "si": {
          const si = cumple(p.condicion, ctx);
          salida = si;
          r.resultado = si;
          r.ms = Date.now() - t0;
          reg.push(r);
          await correrPasos((si ? p.entonces : p.si_no ?? []) as Record<string, Json>[], ctx, s, reg, est);
          if (p.id) ctx[String(p.id)] = si;
          continue;
        }
        case "para_cada": {
          let lista = rellenar(p.lista, ctx);
          if (typeof lista === "string") { const txt = lista; try { lista = JSON.parse(txt); } catch { lista = txt ? txt.split("\n").filter(Boolean) : []; } }
          if (!Array.isArray(lista)) throw new Error("«lista» no es una lista");
          const como = String(p.como ?? "elemento");
          r.resultado = `${Math.min(lista.length, MAX_VUELTAS)} vueltas`;
          r.ms = Date.now() - t0;
          reg.push(r);
          for (const [n, el] of lista.slice(0, MAX_VUELTAS).entries()) {
            ctx[como] = el;
            ctx[`${como}_n`] = n + 1;
            await correrPasos(p.pasos as Record<string, Json>[], ctx, s, reg, est);
          }
          delete ctx[como];
          delete ctx[`${como}_n`];
          continue;
        }
        case "parar":
          if (p.si === undefined || cumple(p.si, ctx)) {
            r.resultado = "parado";
            r.ms = Date.now() - t0;
            reg.push(r);
            throw new Parar(String(rellenar(p.motivo ?? "se cumple la condicion de parar", ctx)));
          }
          salida = "sigue";
          break;
        default:
          throw new Error(`tipo de paso desconocido: ${p.tipo}`);
      }
      if (p.id) ctx[String(p.id)] = salida;
      r.resultado = recortar(salida);
    } catch (e) {
      if (e instanceof Parar) throw e;
      r.ok = false;
      r.error = (e as Error).message.slice(0, 500);
      r.ms = Date.now() - t0;
      reg.push(r);
      if (p.si_falla === "seguir") continue;
      throw new Error(`paso «${nombre}»: ${r.error}`);
    }
    r.ms = Date.now() - t0;
    if ((s as { simulado?: Set<string> }).simulado?.has(String(p.tipo))) r.simulado = true;
    reg.push(r);
  }
}

function recortar(v: Json): Json {
  const t = JSON.stringify(v);
  if (t === undefined || t.length <= 3000) return v;
  return t.slice(0, 3000) + "…";
}

// Nada de direcciones internas (ni de la propia nube) desde un flujo.
export function comprobarUrl(url: string): void {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`direccion no valida: ${url.slice(0, 100)}`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("solo direcciones http(s)");
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local") || h === "metadata.google.internal"
    || /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h === "::1" || h.startsWith("fc") || h.startsWith("fd")
    || h.startsWith("fe80") || /^\d+$/.test(h)) {
    throw new Error("no se puede llamar a direcciones internas");
  }
}

// Texto legible de una pagina (sin scripts ni estilos) y sus enlaces.
export function textoDeHtml(html: string, base: string): { texto: string; titulo: string; enlaces: string[] } {
  const titulo = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const enlaces = [...new Set([...html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["']/gi)].map((m) => {
    try { return new URL(m[1], base).toString(); } catch { return ""; }
  }).filter((x) => x.startsWith("http")))].slice(0, 100);
  const texto = html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim().slice(0, 30000);
  return { texto, titulo, enlaces };
}
