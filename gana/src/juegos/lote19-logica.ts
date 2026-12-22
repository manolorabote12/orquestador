// Lógica pura del lote 19: Cadena de Canicas, Colorea por Números y Bombas.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== CADENA DE CANICAS
export type P = { x: number; y: number };
export const R_CANICA = 13, SEP = R_CANICA * 2;
/** Camino en espiral o serpiente (mundo 360×640) que acaba en el agujero. */
export function caminoCadena(n: number): P[] {
  const pts: P[] = [], tipo = (n - 1) % 3;
  // Espiral: acaba lejos del centro para no tapar el cañón
  if (tipo === 0) for (let t = 0; t <= 1; t += 0.004) { const a = t * Math.PI * 3.6, r = 160 - t * 82; pts.push({ x: 180 + Math.cos(a) * r, y: 330 + Math.sin(a) * r * 1.15 }); }
  else if (tipo === 1) for (let k = 0; k < 5; k++) {
    // Serpiente: filas que van y vuelven unidas por medias vueltas
    const y = 120 + k * 80, de = k % 2 ? 305 : 55, a = k % 2 ? 55 : 305, lado = k % 2 ? -1 : 1;
    for (let t = 0; t <= 1; t += 0.02) pts.push({ x: de + (a - de) * t, y });
    if (k < 4) for (let t = 0; t <= 1; t += 0.05) { const ang = -Math.PI / 2 + t * Math.PI; pts.push({ x: a + lado * Math.cos(ang) * 40, y: y + 40 + Math.sin(ang) * 40 }); }
  }
  else for (let t = 0; t <= 1; t += 0.004) { const a = t * Math.PI * 3; pts.push({ x: 180 + Math.sin(a * 1.5) * 140, y: 110 + t * 330 }); }
  return pts;
}
/** Dónde va el cañón: en el centro de la espiral o abajo en los otros caminos. */
export const tiradorCadena = (n: number): P => ((n - 1) % 3 === 0 ? { x: 180, y: 330 } : { x: 180, y: 560 });
export function largoCamino(c: P[]): number[] { const acc = [0]; for (let i = 1; i < c.length; i++) acc.push(acc[i - 1] + Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y)); return acc; }
export function puntoCadena(c: P[], acc: number[], s: number): P {
  if (s <= 0) return c[0];
  let lo = 0, hi = acc.length - 1; if (s >= acc[hi]) return c[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m] < s) lo = m; else hi = m; }
  const f = (s - acc[lo]) / (acc[hi] - acc[lo] || 1); return { x: c[lo].x + (c[hi].x - c[lo].x) * f, y: c[lo].y + (c[hi].y - c[lo].y) * f };
}
export function nivelCadena(n: number): { colores: number; bolas: number[]; vel: number } {
  const az = semilla(n * 6007 + 1), colores = Math.min(5, 3 + Math.floor(n / 6)), cuantas = Math.min(80, 30 + n * 2), bolas: number[] = [];
  // Sin tres seguidas del mismo color al principio
  for (let k = 0; k < cuantas; k++) { let c = Math.floor(az() * colores); if (k >= 2 && bolas[k - 1] === c && bolas[k - 2] === c) c = (c + 1) % colores; bolas.push(c); }
  return { colores, bolas, vel: 22 + Math.min(20, n * 1.2) };
}
/** Quita el grupo de 3 o más iguales alrededor de i (y los que se junten después, en cadena). Devuelve cuántas quitó por cada combo. */
export function quitarGrupos(bolas: number[], i: number): number[] {
  const combos: number[] = [];
  while (i >= 0 && i < bolas.length) {
    const c = bolas[i]; let a = i, b = i;
    while (a > 0 && bolas[a - 1] === c) a--;
    while (b < bolas.length - 1 && bolas[b + 1] === c) b++;
    if (b - a + 1 < 3) break;
    bolas.splice(a, b - a + 1); combos.push(b - a + 1);
    // Si las dos partes que se juntan son del mismo color, se sigue
    if (a > 0 && a < bolas.length && bolas[a - 1] === bolas[a]) i = a; else break;
  }
  return combos;
}

// =============================================================== COLOREA POR NÚMEROS
export interface Lamina { ancho: number; alto: number; celdas: number[]; paleta: [number, number, number][] }
/** Convierte píxeles RGBA (ya reducidos a la cuadrícula) en casillas numeradas: -1 transparente, 0..k-1 color de la paleta. */
export function laminaDesdePixeles(px: Uint8ClampedArray | number[], ancho: number, alto: number, k: number): Lamina {
  const pts: [number, number, number][] = [], idx: number[] = [];
  for (let i = 0; i < ancho * alto; i++) { if (px[i * 4 + 3] < 128) { idx.push(-1); continue; } idx.push(pts.length); pts.push([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]); }
  // k-medias sencillo empezando por colores alejados entre sí
  const cent: [number, number, number][] = [];
  if (pts.length) cent.push(pts[0]);
  while (cent.length < Math.min(k, pts.length)) { let mejor = pts[0], md = -1; for (const p of pts) { const d = Math.min(...cent.map((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)); if (d > md) { md = d; mejor = p; } } cent.push([...mejor] as [number, number, number]); }
  let asign = pts.map(() => 0);
  for (let it = 0; it < 8; it++) {
    asign = pts.map((p) => { let b = 0, bd = Infinity; cent.forEach((q, j) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; b = j; } }); return b; });
    cent.forEach((_, j) => { const del = pts.filter((_, q) => asign[q] === j); if (del.length) cent[j] = [0, 1, 2].map((c) => Math.round(del.reduce((s, p) => s + p[c], 0) / del.length)) as [number, number, number]; });
  }
  // Colores ordenados de oscuro a claro (el 1 es el más oscuro); los que no se usan se quitan
  const usados = [...new Set(asign)].sort((a, b) => cent[a][0] + cent[a][1] + cent[a][2] - (cent[b][0] + cent[b][1] + cent[b][2]));
  const mapa = new Map(usados.map((j, q) => [j, q]));
  return { ancho, alto, celdas: idx.map((q) => (q < 0 ? -1 : mapa.get(asign[q])!)), paleta: usados.map((j) => cent[j]) };
}
export const tamLamina = (n: number) => Math.min(30, 14 + Math.floor(n / 2) * 2);
export const coloresLamina = (n: number) => Math.min(9, 4 + Math.floor(n / 3));

// =============================================================== BOMBAS
/** 0 suelo, 1 pilar fijo, 2 caja; poderes escondidos en algunas cajas. */
export interface Arena { cols: number; filas: number; t: number[]; poderes: Map<number, "fuego" | "bomba">; bichos: number[] }
export function nivelBombas(n: number): Arena {
  const cols = 11, filas = 13, az = semilla(n * 1201 + 7), t = Array(cols * filas).fill(0), poderes = new Map<number, "fuego" | "bomba">();
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    if (x === 0 || y === 0 || x === cols - 1 || y === filas - 1 || (x % 2 === 0 && y % 2 === 0)) { t[i] = 1; continue; }
    const cercaSalida = x + y <= 3;
    if (!cercaSalida && az() < Math.min(0.7, 0.45 + n * 0.01)) { t[i] = 2; if (az() < 0.12) poderes.set(i, az() < 0.5 ? "fuego" : "bomba"); }
  }
  const libres = [...t.keys()].filter((i) => t[i] === 0 && (i % cols) + Math.floor(i / cols) > 8), bichos: number[] = [];
  for (let k = 0; k < Math.min(8, 2 + Math.floor(n / 3)) && libres.length; k++) bichos.push(libres.splice(Math.floor(az() * libres.length), 1)[0]);
  return { cols, filas, t, poderes, bichos };
}
export const salidaBombas = (a: Arena) => a.cols + 1;
/** Casillas alcanzadas por una explosión en i con alcance r: para en los pilares y en la primera caja (que se rompe). */
export function explosion(a: Arena, i: number, r: number): number[] {
  const res = [i];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= r; k++) {
    const x = (i % a.cols) + dx * k, y = Math.floor(i / a.cols) + dy * k, j = y * a.cols + x;
    if (a.t[j] === 1) break;
    res.push(j);
    if (a.t[j] === 2) break;
  }
  return res;
}
export function pasoBicho(a: Arena, i: number, previa: number, ocupadas: Set<number>, az: Azar, objetivo = -1, listo = false): number {
  const op = [i - 1, i + 1, i - a.cols, i + a.cols].filter((j) => a.t[j] === 0 && !ocupadas.has(j));
  if (!op.length) return i;
  const sinVolver = op.filter((j) => j !== previa), cand = sinVolver.length ? sinVolver : op;
  if (listo && objetivo >= 0 && az() < 0.6) return cand.reduce((m, j) => (Math.abs((j % a.cols) - (objetivo % a.cols)) + Math.abs(Math.floor(j / a.cols) - Math.floor(objetivo / a.cols)) < Math.abs((m % a.cols) - (objetivo % a.cols)) + Math.abs(Math.floor(m / a.cols) - Math.floor(objetivo / a.cols)) ? j : m), cand[0]);
  return cand[Math.floor(az() * cand.length)];
}

// =============================================================== TORRE DE HAMBURGUESAS (atrapar y apilar)
export type Cae = "carne" | "queso" | "lechuga" | "tomate" | "cebolla" | "bota" | "pan_arriba";
export interface Caida { x: number; y: number; v: number; que: Cae; cogido: boolean }
/** Lo que va cayendo: ingredientes, alguna bota (estorbo) y la tapa de pan cuando ya se ha apilado bastante. */
export function siguienteCaida(n: number, apiladas: number, objetivo: number, az: Azar): Cae {
  if (apiladas >= objetivo && az() < 0.5) return "pan_arriba";
  if (az() < Math.min(0.3, 0.08 + n * 0.015)) return "bota";
  return (["carne", "queso", "lechuga", "tomate", "cebolla"] as const)[Math.floor(az() * 5)];
}
export const objetivoTorre = (n: number) => Math.min(20, 5 + n);
/** ¿Cae sobre la torre? Cuanto más alta, más estrecha la tolerancia (se tambalea). */
export const atrapa = (xTorre: number, xCae: number, alto: number) => Math.abs(xTorre - xCae) < Math.max(26, 60 - alto * 1.6);
