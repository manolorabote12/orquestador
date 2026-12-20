// Lógica de los solitarios «de montón» (sin pantalla, se prueba con Node):
//  - TriPeaks: tres picos de 28 cartas; se juega la carta libre que sea una más o una menos que la del montón (K↔A da la vuelta).
//  - Golf: 7 columnas de 5; igual pero sin dar la vuelta.
//  - Pirámide: 7 filas; se quitan parejas libres que sumen 13 (la K sola), también con la carta del montón.
// Un solucionador comprueba que cada reparto tiene salida (si no, se reparte otra vez).

import { baraja, semilla, type Azar, type Carta } from "./cartas";

export type Modo = "picos" | "golf" | "piramide";
export interface Pos { x: number; y: number; fila: number }    // x, y en medias cartas; para dibujar
export interface Mesa {
  modo: Modo;
  cartas: (Carta & { pos: Pos; fuera: boolean })[];
  tapan: number[][];          // tapan[i] = índices de las cartas que tapan a la i
  mazo: Carta[];              // boca abajo (se roba del final)
  monton: Carta[];            // boca arriba (la de arriba es la última)
  vueltas: number;            // en Pirámide se puede pasar el mazo 2 veces
  racha: number; puntos: number;
}

// ------------------------------------------------------------------ formas

function formaPicos(): Pos[] {
  const p: Pos[] = [];
  for (const x of [3, 9, 15]) p.push({ x, y: 0, fila: 0 });
  for (const x of [2, 4, 8, 10, 14, 16]) p.push({ x, y: 1, fila: 1 });
  for (let i = 0; i < 9; i++) p.push({ x: 1 + i * 2, y: 2, fila: 2 });
  for (let i = 0; i < 10; i++) p.push({ x: i * 2, y: 3, fila: 3 });
  return p;
}
function formaGolf(): Pos[] {
  const p: Pos[] = [];
  for (let f = 0; f < 5; f++) for (let col = 0; col < 7; col++) p.push({ x: col * 2, y: f, fila: f });
  return p;
}
function formaPiramide(): Pos[] {
  const p: Pos[] = [];
  for (let f = 0; f < 7; f++) for (let i = 0; i <= f; i++) p.push({ x: 6 - f + i * 2, y: f, fila: f });
  return p;
}

function calcularTapan(modo: Modo, pos: Pos[]): number[][] {
  return pos.map((a) => pos.map((b, j) => {
    if (modo === "golf") return b.x === a.x && b.fila > a.fila ? j : -1;           // en Golf tapa todo lo de debajo en su columna
    return b.fila === a.fila + 1 && Math.abs(b.x - a.x) === 1 ? j : -1;             // en Picos y Pirámide, las dos de la fila siguiente
  }).filter((j) => j >= 0));
}

export function crear(modo: Modo, n: number): Mesa {
  for (let intento = 0; intento < 80; intento++) {
    const az = semilla(n * 7349 + intento * 131 + (modo === "golf" ? 1 : modo === "piramide" ? 2 : 0));
    const m = repartir(modo, az);
    if (resolver(m, 25000)) return m;
  }
  return repartir(modo, semilla(n));
}

function repartir(modo: Modo, az: Azar): Mesa {
  const pos = modo === "picos" ? formaPicos() : modo === "golf" ? formaGolf() : formaPiramide();
  const b = baraja(az);
  const cartas = pos.map((p) => ({ ...b.pop()!, pos: p, fuera: false }));
  const m: Mesa = { modo, cartas, tapan: calcularTapan(modo, pos), mazo: b, monton: [], vueltas: 0, racha: 0, puntos: 0 };
  if (modo !== "piramide") m.monton.push(m.mazo.pop()!);
  return m;
}

// ------------------------------------------------------------------ reglas

export const libre = (m: Mesa, i: number) => !m.cartas[i].fuera && m.tapan[i].every((j) => m.cartas[j].fuera);
export const cima = (m: Mesa): Carta | null => m.monton[m.monton.length - 1] ?? null;
export const quedan = (m: Mesa) => m.cartas.filter((c) => !c.fuera).length;
export const ganada = (m: Mesa) => quedan(m) === 0;

/** ¿Encaja la carta sobre la del montón? (Picos y Golf) */
export function encaja(m: Mesa, c: Carta): boolean {
  const t = cima(m);
  if (!t) return false;
  const d = Math.abs(c.valor - t.valor);
  return d === 1 || (m.modo === "picos" && d === 12);
}

/** Picos y Golf: juega la carta i al montón. */
export function jugar(m: Mesa, i: number): boolean {
  if (m.modo === "piramide" || !libre(m, i) || !encaja(m, m.cartas[i])) return false;
  m.cartas[i].fuera = true;
  m.monton.push({ palo: m.cartas[i].palo, valor: m.cartas[i].valor });
  m.racha++;
  m.puntos += 10 * m.racha;
  return true;
}

/** Pirámide: quita la carta i sola (si es K) o con j (índice de mesa, o -1 = la del montón). */
export function parejaPiramide(m: Mesa, i: number, j: number | null): boolean {
  if (m.modo !== "piramide") return false;
  const ci = i === -1 ? cima(m) : libre(m, i) ? m.cartas[i] : null;
  if (!ci) return false;
  if (j === null) {
    if (ci.valor !== 13) return false;
    if (i === -1) m.monton.pop(); else m.cartas[i].fuera = true;
    m.racha++; m.puntos += 10 * m.racha;
    return true;
  }
  const cj = j === -1 ? cima(m) : libre(m, j) ? m.cartas[j] : null;
  if (!cj || i === j || ci.valor + cj.valor !== 13) return false;
  for (const k of [i, j]) { if (k === -1) m.monton.pop(); else m.cartas[k].fuera = true; }
  m.racha++; m.puntos += 10 * m.racha;
  return true;
}

/** Robar del mazo. En Pirámide, con el mazo vacío se le da la vuelta al montón (máximo 2 veces). */
export function robar(m: Mesa): boolean {
  if (m.mazo.length) { m.monton.push(m.mazo.pop()!); m.racha = 0; return true; }
  if (m.modo === "piramide" && m.vueltas < 2 && m.monton.length) { m.mazo = m.monton.reverse(); m.monton = []; m.vueltas++; m.racha = 0; return true; }
  return false;
}

/** Jugadas posibles ahora mismo (para la pista y para saber si se ha atascado). */
export function jugadas(m: Mesa): [number, number | null][] {
  const l = m.cartas.map((_, i) => i).filter((i) => libre(m, i));
  if (m.modo !== "piramide") return l.filter((i) => encaja(m, m.cartas[i])).map((i) => [i, null]);
  const out: [number, number | null][] = [];
  const t = cima(m);
  for (const i of l) {
    if (m.cartas[i].valor === 13) out.push([i, null]);
    if (t && m.cartas[i].valor + t.valor === 13) out.push([i, -1]);
    for (const j of l) if (j > i && m.cartas[i].valor + m.cartas[j].valor === 13) out.push([i, j]);
  }
  if (t && t.valor === 13) out.push([-1, null]);
  return out;
}

export const atascada = (m: Mesa) => !ganada(m) && !jugadas(m).length && !m.mazo.length && !(m.modo === "piramide" && m.vueltas < 2 && m.monton.length);

/** Comodín (potenciador): pone una carta cualquiera en el montón para desatascar (Picos y Golf). */
export function comodin(m: Mesa, valor: number): void { m.monton.push({ palo: 4 % 4, valor }); m.racha = 0; }

// ------------------------------------------------------------------ solucionador

const copia = (m: Mesa): Mesa => ({ ...m, cartas: m.cartas.map((c) => ({ ...c })), mazo: [...m.mazo], monton: [...m.monton] });
const clave = (m: Mesa) => m.cartas.map((c) => (c.fuera ? 1 : 0)).join("") + "|" + m.mazo.length + "|" + m.vueltas + "|" + (cima(m)?.valor ?? 0);

/** ¿Tiene salida? Búsqueda en profundidad con memoria (con un límite de pasos). */
export function resolver(m0: Mesa, limite = 25000): boolean {
  const vistos = new Set<string>();
  let pasos = 0;
  const dfs = (m: Mesa): boolean => {
    if (ganada(m)) return true;
    if (++pasos > limite) return false;
    const k = clave(m);
    if (vistos.has(k)) return false;
    vistos.add(k);
    for (const [i, j] of jugadas(m)) {
      const n = copia(m);
      if (m.modo === "piramide" ? parejaPiramide(n, i, j) : jugar(n, i)) if (dfs(n)) return true;
    }
    const n = copia(m);
    return robar(n) && dfs(n);
  };
  return dfs(copia(m0));
}

export function estrellasDe(m: Mesa): number {
  const sobran = m.mazo.length;
  return sobran >= 8 ? 3 : sobran >= 3 ? 2 : 1;
}
export { semilla };
