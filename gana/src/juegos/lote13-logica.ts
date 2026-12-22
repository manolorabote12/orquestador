// Lógica pura del lote 13: Cinco en Línea, Puntos y Cajas, Dulce Caída, Piano Veloz y Suma Diez.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== CINCO EN LÍNEA (11×11)
export const TAM_G = 11;
const DIR4 = [[1, 0], [0, 1], [1, 1], [1, -1]];
/** Devuelve las casillas de la línea de 5 si `i` la completa para su color, o null. */
export function lineaCinco(t: number[], i: number): number[] | null {
  const c = t[i]; if (!c) return null;
  const x0 = i % TAM_G, y0 = Math.floor(i / TAM_G);
  for (const [dx, dy] of DIR4) {
    const fila = [i];
    for (const s of [1, -1]) { let x = x0 + dx * s, y = y0 + dy * s; while (x >= 0 && y >= 0 && x < TAM_G && y < TAM_G && t[y * TAM_G + x] === c) { fila.push(y * TAM_G + x); x += dx * s; y += dy * s; } }
    if (fila.length >= 5) return fila;
  }
  return null;
}
/** Valor de poner `color` en `i`: suma de las rachas que forma en las 4 direcciones (abiertas valen más). */
function valorRacha(t: number[], i: number, color: number): number {
  const x0 = i % TAM_G, y0 = Math.floor(i / TAM_G); let v = 0;
  for (const [dx, dy] of DIR4) {
    let n = 1, abiertos = 0;
    for (const s of [1, -1]) {
      let x = x0 + dx * s, y = y0 + dy * s;
      while (x >= 0 && y >= 0 && x < TAM_G && y < TAM_G && t[y * TAM_G + x] === color) { n++; x += dx * s; y += dy * s; }
      if (x >= 0 && y >= 0 && x < TAM_G && y < TAM_G && t[y * TAM_G + x] === 0) abiertos++;
    }
    if (n >= 5) v += 100000;
    else if (n === 4) v += abiertos === 2 ? 20000 : abiertos ? 3000 : 0;
    else if (n === 3) v += abiertos === 2 ? 1500 : abiertos ? 200 : 0;
    else if (n === 2) v += abiertos === 2 ? 100 : abiertos ? 20 : 0;
    else v += abiertos;
  }
  return v;
}
export function iaCinco(t: number[], nivel: number, az: Azar = Math.random): number {
  const libres = [...t.keys()].filter((i) => !t[i]);
  if (libres.length === TAM_G * TAM_G) return Math.floor(TAM_G * TAM_G / 2);
  // Sólo casillas cerca de alguna ficha
  const cerca = libres.filter((i) => { const x = i % TAM_G, y = Math.floor(i / TAM_G); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < TAM_G && ny < TAM_G && t[ny * TAM_G + nx]) return true; } return false; });
  // La defensa pesa más con el nivel: al principio la máquina se olvida de tapar
  const defensa = Math.min(1.1, 0.45 + nivel * 0.04), ruido = Math.max(0, 300 - nivel * 25);
  let mejor = cerca[0], mv = -Infinity;
  for (const i of cerca) { const v = valorRacha(t, i, 2) + valorRacha(t, i, 1) * defensa + az() * ruido; if (v > mv) { mv = v; mejor = i; } }
  return mejor;
}

// =============================================================== PUNTOS Y CAJAS
/** Líneas: primero las horizontales ((filas+1)×cols) y luego las verticales (filas×(cols+1)). */
export interface Cajas { cols: number; filas: number; lineas: number[]; cajas: number[] }
export function nivelCajas(n: number): Cajas {
  const cols = n <= 4 ? 3 : n <= 15 ? 4 : 5, filas = n <= 4 ? 3 : n <= 15 ? 4 : 5;
  return { cols, filas, lineas: Array((filas + 1) * cols + filas * (cols + 1)).fill(0), cajas: Array(cols * filas).fill(0) };
}
/** Las 4 líneas de una caja. */
export function ladosCaja(c: Cajas, k: number): number[] {
  const x = k % c.cols, y = Math.floor(k / c.cols), H = (c.filas + 1) * c.cols;
  return [y * c.cols + x, (y + 1) * c.cols + x, H + y * (c.cols + 1) + x, H + y * (c.cols + 1) + x + 1];
}
export const cajasDeLinea = (c: Cajas, l: number) => [...c.cajas.keys()].filter((k) => ladosCaja(c, k).includes(l));
export const ladosPuestos = (c: Cajas, k: number) => ladosCaja(c, k).filter((l) => c.lineas[l]).length;
/** Pone una línea; devuelve las cajas que cierra (si cierra alguna, repite turno). */
export function ponerLinea(c: Cajas, l: number, quien: number): number[] {
  if (c.lineas[l]) return [];
  c.lineas[l] = quien;
  const cerradas = cajasDeLinea(c, l).filter((k) => ladosPuestos(c, k) === 4);
  for (const k of cerradas) c.cajas[k] = quien;
  return cerradas;
}
/** Cuántas cajas regalaría el rival en cadena si pongo esta línea (simulación codiciosa). */
function regalo(c: Cajas, l: number): number {
  const copia: Cajas = { ...c, lineas: [...c.lineas], cajas: [...c.cajas] };
  ponerLinea(copia, l, 2);
  let total = 0, sigue = true;
  while (sigue) {
    sigue = false;
    for (let k = 0; k < copia.cajas.length; k++) if (!copia.cajas[k] && ladosPuestos(copia, k) === 3) { const falta = ladosCaja(copia, k).find((q) => !copia.lineas[q])!; total += ponerLinea(copia, falta, 1).length; sigue = true; }
  }
  return total;
}
export function iaCajas(c: Cajas, nivel: number, az: Azar = Math.random): number {
  const libres = c.lineas.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  // 1) Cerrar caja si se puede (en niveles bajos a veces no se da cuenta)
  const cierra = libres.filter((l) => cajasDeLinea(c, l).some((k) => ladosPuestos(c, k) === 3));
  if (cierra.length && az() > Math.max(0, 0.4 - nivel * 0.05)) return cierra[0];
  // 2) Líneas que no dejan ninguna caja con 3 lados
  const seguras = libres.filter((l) => cajasDeLinea(c, l).every((k) => ladosPuestos(c, k) < 2));
  if (seguras.length && az() > Math.max(0, 0.3 - nivel * 0.04)) return seguras[Math.floor(az() * seguras.length)];
  // 3) La que menos regala
  if (nivel >= 4) { let mejor = libres[0], mr = Infinity; for (const l of libres) { const r = regalo(c, l); if (r < mr) { mr = r; mejor = l; } } return mejor; }
  return libres[Math.floor(az() * libres.length)];
}

// =============================================================== DULCE CAÍDA (cuerdas, caramelo y pollito)
export interface Cuerda { ax: number; ay: number; largo: number; cortada: boolean }
export interface Dulce { x: number; y: number; px: number; py: number; cuerdas: Cuerda[]; pollito: { x: number; y: number }; estrellas: { x: number; y: number; cogida: boolean }[] }
type Diseno = { cuerdas: [number, number, number][]; caramelo: [number, number]; pollito: [number, number]; estrellas: [number, number][] };
// Pollito y estrellas colocados simulando una secuencia de cortes: siempre hay solución con las tres estrellas.
const DISENOS: Diseno[] = [
  { cuerdas: [[180, 140, 150]], caramelo: [180, 290], pollito: [180, 560], estrellas: [[180, 312], [180, 362], [180, 439]] },
  { cuerdas: [[90, 140, 170]], caramelo: [140, 290], pollito: [144, 560], estrellas: [[125, 329], [132, 378], [137, 445]] },
  { cuerdas: [[80, 140, 150], [280, 140, 150]], caramelo: [180, 260], pollito: [204, 560], estrellas: [[308, 317], [275, 373], [243, 446]] },
  { cuerdas: [[60, 160, 200], [300, 160, 140]], caramelo: [200, 280], pollito: [287, 560], estrellas: [[213, 320], [239, 365], [262, 440]] },
  { cuerdas: [[180, 120, 120], [60, 260, 140]], caramelo: [170, 240], pollito: [257, 560], estrellas: [[137, 404], [175, 432], [211, 478]] },
  { cuerdas: [[60, 130, 180], [180, 130, 140], [300, 130, 180]], caramelo: [180, 260], pollito: [164, 560], estrellas: [[252, 330], [222, 379], [196, 446]] },
  { cuerdas: [[300, 120, 230]], caramelo: [140, 240], pollito: [151, 560], estrellas: [[259, 371], [225, 409], [193, 465]] },
  { cuerdas: [[100, 120, 130], [260, 120, 130], [180, 380, 120]], caramelo: [180, 230], pollito: [284, 560], estrellas: [[133, 287], [186, 353], [232, 435]] },
];
export function nivelDulce(n: number): Dulce {
  const d = DISENOS[(n - 1) % DISENOS.length], espejo = Math.floor((n - 1) / DISENOS.length) % 2 === 1;
  const X = (x: number) => (espejo ? 360 - x : x);
  const [cx, cy] = d.caramelo;
  return {
    x: X(cx), y: cy, px: X(cx), py: cy,
    cuerdas: d.cuerdas.map(([ax, ay, l]) => ({ ax: X(ax), ay, largo: l, cortada: false })),
    pollito: { x: X(d.pollito[0]), y: d.pollito[1] }, estrellas: d.estrellas.map(([x, y]) => ({ x: X(x), y, cogida: false })),
  };
}
export const GRAV_D = 900;
/** Verlet: gravedad, rozamiento con el aire y las cuerdas como distancias máximas (si están flojas no tiran). */
export function pasoDulce(d: Dulce, dt: number): void {
  const vx = (d.x - d.px) * 0.995, vy = (d.y - d.py) * 0.995;
  d.px = d.x; d.py = d.y;
  d.x += vx; d.y += vy + GRAV_D * dt * dt;
  for (let it = 0; it < 4; it++) for (const c of d.cuerdas) {
    if (c.cortada) continue;
    const dx = d.x - c.ax, dy = d.y - c.ay, l = Math.hypot(dx, dy);
    if (l > c.largo) { d.x = c.ax + (dx / l) * c.largo; d.y = c.ay + (dy / l) * c.largo; }
  }
  for (const e of d.estrellas) if (!e.cogida && Math.hypot(e.x - d.x, e.y - d.y) < 30) e.cogida = true;
}
export const comeDulce = (d: Dulce) => Math.hypot(d.x - d.pollito.x, d.y - (d.pollito.y - 20)) < 40;
export const perdidoDulce = (d: Dulce) => d.y > 700 || d.x < -60 || d.x > 420;
/** ¿Corta el trazo (a→b) la cuerda c (del ancla al caramelo)? */
export function cortaCuerda(d: Dulce, c: Cuerda, a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  const p = { x: c.ax, y: c.ay }, q = { x: d.x, y: d.y };
  const cruz = (o: typeof a, u: typeof a, v: typeof a) => (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
  if (a.x === b.x && a.y === b.y) return false;
  // Tocar la cuerda con un extremo del trazo también la corta
  return cruz(a, b, p) * cruz(a, b, q) < 0 && cruz(p, q, a) * cruz(p, q, b) <= 0;
}

// =============================================================== PIANO VELOZ
/** Melodías de dominio público como semitonos respecto a Do. */
export const CANCIONES: { nombre: string; notas: number[] }[] = [
  { nombre: "Himno de la alegría", notas: [4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 4, 2, 2, 4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 2, 0, 0] },
  { nombre: "Martinillo", notas: [0, 2, 4, 0, 0, 2, 4, 0, 4, 5, 7, 4, 5, 7, 7, 9, 7, 5, 4, 0, 7, 9, 7, 5, 4, 0, 0, -5, 0, 0, -5, 0] },
  { nombre: "Estrellita", notas: [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0, 7, 7, 5, 5, 4, 4, 2, 7, 7, 5, 5, 4, 4, 2, 0, 0, 7, 7, 9, 9, 7] },
  { nombre: "Para Elisa", notas: [16, 15, 16, 15, 16, 11, 14, 12, 9, 0, 4, 9, 11, 4, 8, 11, 12, 4, 16, 15, 16, 15, 16, 11, 14, 12, 9, 0, 4, 9, 11, 4, 12, 11, 9] },
  { nombre: "Cielito lindo", notas: [7, 4, 4, 5, 4, 2, 0, 7, 4, 4, 5, 4, 2, 2, 7, 2, 2, 4, 2, 0, 11, 7, 2, 2, 4, 2, 0, 0, 7, 4, 4, 5, 4, 2, 0] },
];
export interface Cancion { nombre: string; teclas: { col: number; nota: number }[]; vel: number }
export function cancionPiano(n: number): Cancion {
  const c = CANCIONES[(n - 1) % CANCIONES.length], az = semilla(n * 5099 + 2), vueltas = 1 + Math.floor(n / 6);
  const teclas: { col: number; nota: number }[] = [];
  let prev = -1, rep = 0;
  for (let v = 0; v < vueltas; v++) for (const nota of c.notas) {
    let col = Math.floor(az() * 4);
    if (col === prev && rep >= 1) col = (col + 1 + Math.floor(az() * 3)) % 4;
    rep = col === prev ? rep + 1 : 0; prev = col;
    teclas.push({ col, nota });
  }
  return { nombre: c.nombre, teclas, vel: 260 + Math.min(340, n * 12) };
}

// =============================================================== SUMA DIEZ
export interface Rect { x0: number; y0: number; x1: number; y1: number }
export const COLS_S = 8, FILAS_S = 11;
export function sumaRect(t: number[], r: Rect): number { let s = 0; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) s += t[y * COLS_S + x]; return s; }
/** Todas las jugadas (rectángulos con alguna manzana que suman exactamente 10). */
export function jugadasSuma(t: number[], max = 9999): Rect[] {
  const res: Rect[] = [];
  for (let y0 = 0; y0 < FILAS_S; y0++) for (let x0 = 0; x0 < COLS_S; x0++) for (let y1 = y0; y1 < FILAS_S; y1++) for (let x1 = x0; x1 < COLS_S; x1++) {
    const s = sumaRect(t, { x0, y0, x1, y1 });
    if (s > 10) break;
    if (s === 10) { res.push({ x0, y0, x1, y1 }); if (res.length >= max) return res; }
  }
  return res;
}
/** Tablero con muchas parejas que suman 10 (se colocan a propósito) mezcladas con números al azar. */
export function nivelSuma(n: number): { t: number[]; objetivo: number; tiempo: number } {
  const az = semilla(n * 8191 + 4), t = Array(COLS_S * FILAS_S).fill(0);
  for (let i = 0; i < t.length; i++) {
    if (t[i]) continue;
    const x = i % COLS_S, vecino = x < COLS_S - 1 && !t[i + 1] ? i + 1 : i + COLS_S < t.length ? i + COLS_S : -1;
    if (vecino >= 0 && az() < 0.55) { const a = 1 + Math.floor(az() * 9); t[i] = a; t[vecino] = 10 - a || 1; if (t[vecino] === 0) t[vecino] = 1; }
    else t[i] = 1 + Math.floor(az() * 9);
  }
  for (let i = 0; i < t.length; i++) if (t[i] < 1 || t[i] > 9) t[i] = 5;
  return { t, objetivo: Math.min(70, 30 + n * 2), tiempo: 120 };
}
