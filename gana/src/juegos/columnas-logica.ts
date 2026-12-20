// Lógica de Spider y FreeCell (sin pantalla, se prueba con Node). Se juega tocando: la carta tocada (y las que tiene
// encima en escalera) va sola al mejor sitio.
//  - Spider: 10 columnas, 104 cartas (1, 2 o 4 palos según el nivel); escaleras del mismo palo; K…A completa se va.
//  - FreeCell: 8 columnas boca arriba, 4 huecos libres y 4 pilas por palo; se mueven escaleras de colores alternos.

import { baraja, roja, semilla, type Carta } from "./cartas";

export interface CartaJ extends Carta { abierta: boolean }
export interface Spider { tipo: "spider"; columnas: CartaJ[][]; mazo: CartaJ[]; hechas: number; movs: number; palos: number }
export interface FreeCell { tipo: "freecell"; columnas: CartaJ[][]; huecos: (CartaJ | null)[]; pilas: CartaJ[][]; movs: number }
export type Juego = Spider | FreeCell;

export const palosDe = (n: number) => (n <= 10 ? 1 : n <= 30 ? 2 : 4);

export function nuevoSpider(n: number): Spider {
  const palos = palosDe(n), az = semilla(n * 1013 + 7);
  const b = baraja(az, 2, palos === 1 ? [0] : palos === 2 ? [0, 1] : [0, 1, 2, 3]).map((c) => ({ ...c, abierta: false }));
  const columnas: CartaJ[][] = [];
  for (let i = 0; i < 10; i++) { const col = b.splice(0, i < 4 ? 6 : 5); col[col.length - 1].abierta = true; columnas.push(col); }
  return { tipo: "spider", columnas, mazo: b, hechas: 0, movs: 0, palos };
}

export function nuevoFreeCell(n: number): FreeCell {
  const b = baraja(semilla(n * 2029 + 3)).map((c) => ({ ...c, abierta: true }));
  const columnas: CartaJ[][] = Array.from({ length: 8 }, () => []);
  b.forEach((c, i) => columnas[i % 8].push(c));
  return { tipo: "freecell", columnas, huecos: [null, null, null, null], pilas: [[], [], [], []], movs: 0 };
}

// ------------------------------------------------------------------ escaleras

/** ¿Desde la carta k de la columna hasta arriba hay una escalera que se pueda mover junta? */
export function escalera(j: Juego, col: CartaJ[], k: number): boolean {
  if (!col[k]?.abierta) return false;
  for (let i = k; i < col.length - 1; i++) {
    const a = col[i], b = col[i + 1];
    if (b.valor !== a.valor - 1) return false;
    if (j.tipo === "spider" ? a.palo !== b.palo : roja(a) === roja(b)) return false;
  }
  return true;
}

/** Cuántas cartas se pueden mover de golpe en FreeCell (huecos libres y columnas vacías). */
export function maxMovibles(f: FreeCell, aVacia: boolean): number {
  const huecos = f.huecos.filter((h) => !h).length;
  const vacias = f.columnas.filter((c) => !c.length).length - (aVacia ? 1 : 0);
  return (huecos + 1) * 2 ** Math.max(0, vacias);
}

function cabe(j: Juego, carta: CartaJ, destino: CartaJ[]): boolean {
  const t = destino[destino.length - 1];
  if (!t) return true;
  if (!t.abierta || t.valor !== carta.valor + 1) return false;
  return j.tipo === "spider" || roja(t) !== roja(carta);
}

// ------------------------------------------------------------------ jugadas

export type Movimiento = { de: "col"; i: number; k: number; a: "col" | "pila" | "hueco"; j: number } | { de: "hueco"; i: number; a: "col" | "pila"; j: number };

/** El mejor destino para lo que se toca (o null si no va a ningún sitio). */
export function mejorDestino(j: Juego, de: "col" | "hueco", i: number, k = 0): Movimiento | null {
  const carta = de === "hueco" ? (j as FreeCell).huecos[i] : j.columnas[i][k];
  if (!carta) return null;
  const cuantas = de === "hueco" ? 1 : j.columnas[i].length - k;
  if (de === "col" && !escalera(j, j.columnas[i], k)) return null;
  // 1) FreeCell: a su pila por palo
  if (j.tipo === "freecell" && cuantas === 1) {
    const p = j.pilas.findIndex((pl) => (pl.length ? pl[pl.length - 1].palo === carta.palo && pl[pl.length - 1].valor === carta.valor - 1 : carta.valor === 1));
    if (p >= 0) return de === "hueco" ? { de, i, a: "pila", j: p } : { de, i, k, a: "pila", j: p };
  }
  // 2) A una columna con carta: primero la del mismo palo (Spider), luego cualquiera
  const opciones: [number, number][] = [];
  j.columnas.forEach((col, c) => {
    if (de === "col" && c === i) return;
    if (!col.length || !cabe(j, carta, col)) return;
    if (j.tipo === "freecell" && cuantas > maxMovibles(j, false)) return;
    const t = col[col.length - 1];
    opciones.push([c, (t.palo === carta.palo ? 2 : 1)]);
  });
  opciones.sort((a, b) => b[1] - a[1]);
  if (opciones.length) return de === "hueco" ? { de, i, a: "col", j: opciones[0][0] } : { de, i, k, a: "col", j: opciones[0][0] };
  // 3) A una columna vacía (si no es mover una columna entera a otra vacía)
  const vacia = j.columnas.findIndex((col, c) => !col.length && c !== i);
  if (vacia >= 0 && !(de === "col" && k === 0)) {
    if (j.tipo === "freecell" && cuantas > maxMovibles(j, true)) return null;
    return de === "hueco" ? { de, i, a: "col", j: vacia } : { de, i, k, a: "col", j: vacia };
  }
  // 4) FreeCell: la de arriba a un hueco libre
  if (j.tipo === "freecell" && de === "col" && cuantas === 1) {
    const h = j.huecos.findIndex((x) => !x);
    if (h >= 0) return { de, i, k, a: "hueco", j: h };
  }
  return null;
}

/** Aplica el movimiento. Devuelve las escaleras completas que se han ido (Spider). */
export function mover(j: Juego, m: Movimiento): number {
  let cartas: CartaJ[];
  if (m.de === "hueco") { cartas = [(j as FreeCell).huecos[m.i]!]; (j as FreeCell).huecos[m.i] = null; }
  else cartas = j.columnas[m.i].splice(m.k);
  if (m.a === "col") j.columnas[m.j].push(...cartas);
  else if (m.a === "pila") (j as FreeCell).pilas[m.j].push(cartas[0]);
  else (j as FreeCell).huecos[m.j] = cartas[0];
  if (m.de === "col") { const col = j.columnas[m.i]; if (col.length) col[col.length - 1].abierta = true; }
  j.movs++;
  return j.tipo === "spider" && m.a === "col" ? completar(j, m.j) : 0;
}

/** Spider: si la columna acaba en K…A del mismo palo, se va. */
function completar(s: Spider, c: number): number {
  const col = s.columnas[c];
  if (col.length < 13) return 0;
  const k = col.length - 13;
  if (col[k].valor !== 13 || !escalera(s, col, k)) return 0;
  col.splice(k);
  if (col.length) col[col.length - 1].abierta = true;
  s.hechas++;
  return 1;
}

/** Spider: reparte una carta a cada columna (5 veces en la partida). */
export function repartir(s: Spider): boolean {
  if (!s.mazo.length) return false;
  for (let c = 0; c < 10; c++) { const carta = s.mazo.pop()!; carta.abierta = true; s.columnas[c].push(carta); }
  for (let c = 0; c < 10; c++) completar(s, c);
  s.movs++;
  return true;
}

/** FreeCell: sube solas a las pilas las cartas que ya no hacen falta abajo. */
export function autoSubir(f: FreeCell): number {
  let n = 0, otra = true;
  while (otra) {
    otra = false;
    const minRoja = Math.min(f.pilas[1].length, f.pilas[2].length), minNegra = Math.min(f.pilas[0].length, f.pilas[3].length);
    const segura = (c: CartaJ) => c.valor <= 2 || (roja(c) ? minNegra : minRoja) >= c.valor - 1;
    for (let i = 0; i < 8 && !otra; i++) {
      const col = f.columnas[i], c = col[col.length - 1];
      if (!c || !segura(c)) continue;
      const m = mejorDestino(f, "col", i, col.length - 1);
      if (m?.a === "pila") { mover(f, m); f.movs--; n++; otra = true; }
    }
    for (let h = 0; h < 4 && !otra; h++) {
      const c = f.huecos[h];
      if (!c || !segura(c)) continue;
      const m = mejorDestino(f, "hueco", h);
      if (m?.a === "pila") { mover(f, m); f.movs--; n++; otra = true; }
    }
  }
  return n;
}

export function ganada(j: Juego): boolean {
  return j.tipo === "spider" ? j.hechas === 8 : j.pilas.every((p) => p.length === 13);
}

/** ¿Queda algo que hacer? (para la pista y para no dejar al jugador atascado sin saberlo) */
export function hayJugada(j: Juego): Movimiento | null {
  for (let i = 0; i < j.columnas.length; i++) for (let k = 0; k < j.columnas[i].length; k++) {
    const m = mejorDestino(j, "col", i, k);
    if (m && !(m.a === "col" && !j.columnas[m.j].length && k > 0 && j.columnas[i][k - 1].abierta && escalera(j, j.columnas[i], k - 1))) return m;
  }
  if (j.tipo === "freecell") for (let h = 0; h < 4; h++) { const m = mejorDestino(j, "hueco", h); if (m) return m; }
  return null;
}

export const estrellasDe = (j: Juego) => {
  const par = j.tipo === "spider" ? (j.palos === 1 ? 130 : j.palos === 2 ? 200 : 300) : 110;
  return j.movs <= par ? 3 : j.movs <= par * 1.5 ? 2 : 1;
};
