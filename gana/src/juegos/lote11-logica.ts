// Lógica pura del lote 11: Otelo, Damas, Cruza el Camino, Invasores del Cielo y Laberinto Glotón.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== OTELO
/** Tablero 8×8: 0 vacío, 1 jugador (negras), 2 máquina (blancas). */
export type TabOtelo = number[];
const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
export function inicioOtelo(): TabOtelo { const t = Array(64).fill(0); t[27] = 2; t[36] = 2; t[28] = 1; t[35] = 1; return t; }
/** Fichas que se darían la vuelta al poner `color` en `i`. */
export function volteos(t: TabOtelo, i: number, color: number): number[] {
  if (t[i]) return [];
  const otro = 3 - color, x0 = i % 8, y0 = Math.floor(i / 8), res: number[] = [];
  for (const [dx, dy] of D8) {
    const fila: number[] = [];
    let x = x0 + dx, y = y0 + dy;
    while (x >= 0 && y >= 0 && x < 8 && y < 8 && t[y * 8 + x] === otro) { fila.push(y * 8 + x); x += dx; y += dy; }
    if (fila.length && x >= 0 && y >= 0 && x < 8 && y < 8 && t[y * 8 + x] === color) res.push(...fila);
  }
  return res;
}
export const jugadasOtelo = (t: TabOtelo, color: number) => [...Array(64).keys()].filter((i) => volteos(t, i, color).length > 0);
export function ponerOtelo(t: TabOtelo, i: number, color: number): number[] { const v = volteos(t, i, color); if (!v.length) return []; t[i] = color; for (const j of v) t[j] = color; return v; }
export const cuentaOtelo = (t: TabOtelo, color: number) => t.filter((v) => v === color).length;
const PESO = [
  100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100,
];
function valorOtelo(t: TabOtelo, color: number): number {
  let v = 0; for (let i = 0; i < 64; i++) if (t[i] === color) v += PESO[i]; else if (t[i]) v -= PESO[i];
  return v + (jugadasOtelo(t, color).length - jugadasOtelo(t, 3 - color).length) * 3;
}
function minimaxO(t: TabOtelo, color: number, prof: number, a: number, b: number): number {
  const js = jugadasOtelo(t, color);
  if (prof === 0 || (!js.length && !jugadasOtelo(t, 3 - color).length)) return valorOtelo(t, color);
  if (!js.length) return -minimaxO(t, 3 - color, prof - 1, -b, -a);
  let mejor = -Infinity;
  for (const i of js) { const c = [...t]; ponerOtelo(c, i, color); mejor = Math.max(mejor, -minimaxO(c, 3 - color, prof - 1, -b, -a)); a = Math.max(a, mejor); if (a >= b) break; }
  return mejor;
}
/** Jugada de la máquina: en niveles bajos se equivoca a propósito a veces; luego piensa más jugadas por delante. */
export function iaOtelo(t: TabOtelo, color: number, nivel: number, az: Azar = Math.random): number {
  const js = jugadasOtelo(t, color);
  if (!js.length) return -1;
  const prof = nivel <= 3 ? 1 : nivel <= 10 ? 2 : nivel <= 25 ? 3 : 4, despiste = Math.max(0, 0.35 - nivel * 0.03);
  if (az() < despiste) return js[Math.floor(az() * js.length)];
  let mejor = js[0], mv = -Infinity;
  for (const i of js) { const c = [...t]; ponerOtelo(c, i, color); const v = -minimaxO(c, 3 - color, prof - 1, -Infinity, Infinity) + az() * 0.5; if (v > mv) { mv = v; mejor = i; } }
  return mejor;
}

// =============================================================== DAMAS (reglas inglesas: peón avanza, captura obligatoria, saltos en cadena)
/** 0 vacío, 1 peón jugador, 2 peón máquina, 3 dama jugador, 4 dama máquina. El jugador sube (hacia y=0). */
export type TabDamas = number[];
export interface MovDamas { de: number; a: number; come: number[]; ruta: number[] }
export const dueno = (v: number) => (v === 1 || v === 3 ? 1 : v === 2 || v === 4 ? 2 : 0);
export function inicioDamas(): TabDamas {
  const t = Array(64).fill(0);
  for (let i = 0; i < 64; i++) { const x = i % 8, y = Math.floor(i / 8); if ((x + y) % 2 === 1) { if (y < 3) t[i] = 2; else if (y > 4) t[i] = 1; } }
  return t;
}
function dirs(v: number): number[][] { const arriba = [[-1, -1], [1, -1]], abajo = [[-1, 1], [1, 1]]; return v >= 3 ? [...arriba, ...abajo] : v === 1 ? arriba : abajo; }
function saltos(t: TabDamas, i: number, v: number, comidas: number[], ruta: number[], out: MovDamas[], de: number): void {
  let alguno = false;
  const x = i % 8, y = Math.floor(i / 8);
  for (const [dx, dy] of dirs(v)) {
    const mx = x + dx, my = y + dy, lx = x + 2 * dx, ly = y + 2 * dy;
    if (lx < 0 || ly < 0 || lx > 7 || ly > 7) continue;
    const m = my * 8 + mx, l = ly * 8 + lx;
    if (dueno(t[m]) !== 3 - dueno(v) || t[l] || comidas.includes(m)) continue;
    alguno = true;
    // Un peón que corona al saltar se para ahí (regla inglesa)
    const corona = (v === 1 && ly === 0) || (v === 2 && ly === 7);
    const c = [...t]; c[i] = 0; c[l] = v;
    if (corona) out.push({ de, a: l, come: [...comidas, m], ruta: [...ruta, l] });
    else saltos(c, l, v, [...comidas, m], [...ruta, l], out, de);
  }
  if (!alguno && comidas.length) out.push({ de, a: i, come: comidas, ruta });
}
export function movimientosDamas(t: TabDamas, quien: number): MovDamas[] {
  const capturas: MovDamas[] = [], simples: MovDamas[] = [];
  for (let i = 0; i < 64; i++) {
    if (dueno(t[i]) !== quien) continue;
    saltos(t, i, t[i], [], [], capturas, i);
    const x = i % 8, y = Math.floor(i / 8);
    for (const [dx, dy] of dirs(t[i])) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < 8 && ny < 8 && !t[ny * 8 + nx]) simples.push({ de: i, a: ny * 8 + nx, come: [], ruta: [ny * 8 + nx] }); }
  }
  return capturas.length ? capturas : simples;
}
export function aplicarDamas(t: TabDamas, m: MovDamas): boolean {
  const v = t[m.de]; t[m.de] = 0; for (const c of m.come) t[c] = 0;
  const y = Math.floor(m.a / 8), corona = (v === 1 && y === 0) || (v === 2 && y === 7);
  t[m.a] = corona ? v + 2 : v;
  return corona;
}
function valorDamas(t: TabDamas, quien: number): number {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const d = dueno(t[i]); if (!d) continue;
    const y = Math.floor(i / 8), pieza = t[i] >= 3 ? 30 : 10 + (d === 1 ? 7 - y : y) * 0.5;
    v += d === quien ? pieza : -pieza;
  }
  return v;
}
function minimaxD(t: TabDamas, quien: number, prof: number, a: number, b: number): number {
  const ms = movimientosDamas(t, quien);
  if (!ms.length) return -1000;
  if (prof === 0) return valorDamas(t, quien);
  let mejor = -Infinity;
  for (const m of ms) { const c = [...t]; aplicarDamas(c, m); mejor = Math.max(mejor, -minimaxD(c, 3 - quien, prof - 1, -b, -a)); a = Math.max(a, mejor); if (a >= b) break; }
  return mejor;
}
export function iaDamas(t: TabDamas, nivel: number, az: Azar = Math.random): MovDamas | null {
  const ms = movimientosDamas(t, 2);
  if (!ms.length) return null;
  const prof = nivel <= 3 ? 1 : nivel <= 10 ? 3 : nivel <= 25 ? 4 : 5, despiste = Math.max(0, 0.3 - nivel * 0.03);
  if (az() < despiste) return ms[Math.floor(az() * ms.length)];
  let mejor = ms[0], mv = -Infinity;
  for (const m of ms) { const c = [...t]; aplicarDamas(c, m); const v = -minimaxD(c, 1, prof - 1, -Infinity, Infinity) + az() * 0.5; if (v > mv) { mv = v; mejor = m; } }
  return mejor;
}

// =============================================================== CRUZA EL CAMINO
export interface Carril { tipo: "hierba" | "carretera" | "rio"; vel: number; cosas: { x: number; w: number }[] }
export const ANCHO_C = 360, FILA_C = 48;
/** Carriles de abajo (índice 0, salida) a arriba (meta). Siempre hay hueco para pasar y troncos para saltar. */
export function nivelCruza(n: number): Carril[] {
  const az = semilla(n * 6007 + 3), carriles: Carril[] = [{ tipo: "hierba", vel: 0, cosas: [] }];
  const bloques = 3 + Math.min(5, Math.floor(n / 4));
  for (let b = 0; b < bloques; b++) {
    const rio = b % 2 === 1 && n >= 3, cuantos = 1 + Math.floor(az() * Math.min(4, 2 + n / 8));
    for (let k = 0; k < cuantos; k++) {
      const vel = (40 + az() * (40 + n * 4)) * (az() < 0.5 ? -1 : 1);
      const cosas: { x: number; w: number }[] = [];
      if (rio) {
        // Troncos largos con huecos que nunca superan lo que una gallina puede esperar
        const w = Math.max(90, 150 - n * 2);
        for (let x = az() * 60; x < ANCHO_C + w; x += w + 50 + az() * 60) cosas.push({ x, w });
      } else {
        const w = az() < 0.25 ? 110 : 56;
        for (let x = az() * 80; x < ANCHO_C + w; x += w + Math.max(110, 190 - n * 3) + az() * 90) cosas.push({ x, w });
      }
      carriles.push({ tipo: rio ? "rio" : "carretera", vel, cosas });
    }
    carriles.push({ tipo: "hierba", vel: 0, cosas: [] });
  }
  return carriles;
}
/** Mueve las cosas de los carriles (envuelven por los lados). */
export function moverCarriles(cs: Carril[], dt: number): void {
  for (const c of cs) {
    if (!c.vel) continue;
    const vuelta = ANCHO_C + Math.max(...c.cosas.map((o) => o.w)) + 120;
    for (const o of c.cosas) { o.x += c.vel * dt; if (o.x > ANCHO_C + 60) o.x -= vuelta; if (o.x + o.w < -60) o.x += vuelta; }
  }
}
/** ¿Qué pasa si la gallina está en x en este carril? "muere" por coche o agua, "tronco" si va montada. */
export function estadoCruza(c: Carril, x: number): "bien" | "muere" | "tronco" {
  const sobre = c.cosas.some((o) => x > o.x + 6 && x < o.x + o.w - 6);
  if (c.tipo === "carretera") return c.cosas.some((o) => x > o.x - 14 && x < o.x + o.w + 14) ? "muere" : "bien";
  if (c.tipo === "rio") return sobre ? "tronco" : "muere";
  return "bien";
}

// =============================================================== INVASORES DEL CIELO
export interface Oleada { filas: number; cols: number; vel: number; bajada: number; disparo: number; jefe: boolean; vidasJefe: number }
export function oleada(n: number): Oleada {
  return { filas: Math.min(5, 2 + Math.floor(n / 4)), cols: Math.min(7, 4 + Math.floor(n / 6)), vel: 30 + n * 3, bajada: 14, disparo: Math.min(1.6, 0.35 + n * 0.04), jefe: n % 5 === 0, vidasJefe: 8 + n };
}
/** Posiciones de salida de la formación centrada. */
export function formacion(o: Oleada): { x: number; y: number }[] {
  const sep = 44, w = (o.cols - 1) * sep, res: { x: number; y: number }[] = [];
  for (let f = 0; f < o.filas; f++) for (let c = 0; c < o.cols; c++) res.push({ x: 180 - w / 2 + c * sep, y: 140 + f * 40 });
  return res;
}

// =============================================================== LABERINTO GLOTÓN
export interface Laberinto { cols: number; filas: number; muros: number[]; queso: Set<number>; raton: number; gatos: number[] }
/** muros[i] bits: 1 arriba, 2 derecha, 4 abajo, 8 izquierda. Laberinto perfecto con algunos muros quitados (hay bucles para escapar). */
export function nivelLaberinto(n: number): Laberinto {
  const cols = 9, filas = 13, az = semilla(n * 7919 + 5), muros = Array(cols * filas).fill(15);
  const visto = new Set([0]), pila = [0];
  const vecinos = (i: number) => { const x = i % cols, y = Math.floor(i / cols); return [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]].filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cols && y + dy < filas).map(([dx, dy, b, o]) => [i + dy * cols + dx, b, o]); };
  while (pila.length) {
    const i = pila[pila.length - 1], libres = vecinos(i).filter(([j]) => !visto.has(j));
    if (!libres.length) { pila.pop(); continue; }
    const [j, b, o] = libres[Math.floor(az() * libres.length)];
    muros[i] &= ~b; muros[j] &= ~o; visto.add(j); pila.push(j);
  }
  // Bucles: quitar muros al azar (menos con el nivel para que cueste más escapar)
  const quitar = Math.max(14, 30 - n);
  for (let k = 0; k < quitar * 3 && k < 400; k++) {
    const i = Math.floor(az() * cols * filas), vs = vecinos(i).filter(([, b]) => muros[i] & b);
    if (!vs.length) continue;
    const [j, b, o] = vs[Math.floor(az() * vs.length)]; muros[i] &= ~b; muros[j] &= ~o;
    if (k > quitar) break;
  }
  const raton = (filas - 1) * cols + Math.floor(cols / 2);
  const gatos = [0, cols - 1, Math.floor(cols / 2) + cols * 5].slice(0, Math.min(3, 1 + Math.floor((n + 1) / 4)));
  const queso = new Set([...Array(cols * filas).keys()].filter((i) => i !== raton && !gatos.includes(i)));
  return { cols, filas, muros, queso, raton, gatos };
}
export function puedePasar(l: Laberinto, i: number, dir: number): number {
  const b = [1, 2, 4, 8][dir]; if (l.muros[i] & b) return -1;
  return i + [-l.cols, 1, l.cols, -1][dir];
}
/** Distancias desde una casilla (BFS por el laberinto). */
export function distancias(l: Laberinto, de: number): number[] {
  const d = Array(l.cols * l.filas).fill(Infinity); d[de] = 0; const cola = [de];
  while (cola.length) { const i = cola.shift()!; for (let k = 0; k < 4; k++) { const j = puedePasar(l, i, k); if (j >= 0 && d[j] === Infinity) { d[j] = d[i] + 1; cola.push(j); } } }
  return d;
}
/** Siguiente casilla de un gato: casi siempre la que le acerca al ratón, a veces deambula (menos con el nivel). Nunca se da la vuelta si puede evitarlo. */
export function pasoGato(l: Laberinto, gato: number, previa: number, n: number, az: Azar = Math.random, huye = false): number {
  const d = distancias(l, l.raton);
  const op = [0, 1, 2, 3].map((k) => puedePasar(l, gato, k)).filter((j) => j >= 0);
  const sinVolver = op.filter((j) => j !== previa), cand = sinVolver.length ? sinVolver : op;
  if (az() < Math.max(0.12, 0.45 - n * 0.02)) return cand[Math.floor(az() * cand.length)];
  return cand.reduce((m, j) => (huye ? d[j] > d[m] : d[j] < d[m]) ? j : m, cand[0]);
}
