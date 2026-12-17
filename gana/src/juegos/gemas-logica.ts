// Lógica de Gemas (sin pantalla; se prueba con Node): niveles con objetivo, gemas especiales, hielo y cascadas.
//  - 4 en línea → gema rayada (borra su fila o su columna al explotar).
//  - L o T (fila y columna que se cruzan) → bomba (borra 3x3).
//  - 5 en línea → arcoíris (al moverla sobre una gema, borra todas las de ese color).
//  - Hielo: la gema de una casilla con hielo se rompe en capas; el objetivo «hielo» pide romperlo todo.

export const N = 8;
export type Especial = 0 | 1 | 2 | 3 | 4; // 0 normal, 1 rayada fila, 2 rayada columna, 3 bomba, 4 arcoíris
export const NORMAL = 0, RAYA_H = 1, RAYA_V = 2, BOMBA = 3, ARCOIRIS = 4;

export interface Tablero { tipo: number[][]; esp: Especial[][]; hielo: number[][] }
export type Objetivo = { tipo: "puntos"; meta: number } | { tipo: "recoger"; color: number; cant: number } | { tipo: "hielo" };
export interface Nivel { n: number; movs: number; colores: number; objetivos: Objetivo[]; estrellas: [number, number, number]; hielo: [number, number, number][] }

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

// ------------------------------------------------------------------ niveles (generados, siempre iguales para el mismo número)

export function nivel(n: number): Nivel {
  const az = semilla(n * 97 + 13);
  // Dificultad en dientes de sierra: sube poco a poco y cada 5 niveles uno más fácil para respirar.
  const respiro = n % 5 === 0;
  const colores = n <= 3 ? 4 : n <= 25 || respiro ? 5 : (n % 3 === 0 ? 6 : 5);
  const movs = Math.max(20, 26 - Math.floor(n / 15)) + (colores === 6 ? 4 : 0) + (respiro ? 3 : 0);
  const tipo = n <= 2 ? 0 : [0, 1, 2, 1, 0, 2, 1][n % 7];
  const objetivos: Objetivo[] = [];
  let hielo: [number, number, number][] = [];
  let extraMovs = 0;
  const base = Math.round((1500 + Math.min(n, 60) * 140) * (colores === 6 ? 0.55 : 1) / 100) * 100;
  if (tipo === 0) objetivos.push({ tipo: "puntos", meta: base });
  if (tipo === 1) {
    const c1 = Math.floor(az() * colores);
    const dos = n > 12 && !respiro;
    const cant = Math.round((14 + Math.min(26, n * 0.6)) * (dos ? 0.7 : 1) * (colores === 6 ? 0.75 : 1));
    objetivos.push({ tipo: "recoger", color: c1, cant });
    if (dos) { let c2 = Math.floor(az() * colores); if (c2 === c1) c2 = (c1 + 1) % colores; objetivos.push({ tipo: "recoger", color: c2, cant }); }
  }
  if (tipo === 2) {
    objetivos.push({ tipo: "hielo" });
    const formas = [
      (x: number, y: number) => y >= 5,
      (x: number, y: number) => x === y || x === N - 1 - y,
      (x: number, y: number) => (x >= 2 && x <= 5 && y >= 2 && y <= 5),
      (x: number, y: number) => (x + y) % 3 === 0,
      (x: number, y: number) => y === 0 || y === N - 1 || x === 0 || x === N - 1,
    ];
    const f = formas[n % formas.length];
    const capas = n > 35 && !respiro && colores === 5 && n % 2 === 0 ? 2 : 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (f(x, y)) hielo.push([x, y, capas]);
    const tope = capas === 2 ? 16 : colores === 6 ? 22 : 30;
    if (hielo.length > tope) hielo = hielo.slice(hielo.length - tope);
    extraMovs = capas === 2 ? 4 : colores === 6 ? 3 : 0;
  }
  const e1 = Math.round(base * (tipo === 0 ? 1 : 0.6) / 100) * 100;
  return { n, movs: movs + extraMovs, colores, objetivos, estrellas: [e1, Math.round(e1 * 1.6 / 100) * 100, Math.round(e1 * 2.3 / 100) * 100], hielo };
}

// ------------------------------------------------------------------ tablero

export function vacio(): Tablero {
  return { tipo: Array.from({ length: N }, () => Array(N).fill(-1)), esp: Array.from({ length: N }, () => Array(N).fill(0)),
    hielo: Array.from({ length: N }, () => Array(N).fill(0)) };
}

export function copiar(t: Tablero): Tablero {
  return { tipo: t.tipo.map((f) => [...f]), esp: t.esp.map((f) => [...f]) as Especial[][], hielo: t.hielo.map((f) => [...f]) };
}

export function crear(niv: Nivel, az: Azar): Tablero {
  for (let intento = 0; intento < 50; intento++) {
    const t = vacio();
    for (const [x, y, c] of niv.hielo) t.hielo[y][x] = c;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v: number;
      do { v = Math.floor(az() * niv.colores); }
      while ((x >= 2 && t.tipo[y][x - 1] === v && t.tipo[y][x - 2] === v) || (y >= 2 && t.tipo[y - 1][x] === v && t.tipo[y - 2][x] === v));
      t.tipo[y][x] = v;
    }
    if (hayJugada(t)) return t;
  }
  throw new Error("sin tablero");
}

export interface Grupo { celdas: [number, number][]; dir: "h" | "v" }

/** Filas y columnas de 3 o más iguales (las arcoíris no cuentan como color). */
export function grupos(t: Tablero): Grupo[] {
  const out: Grupo[] = [];
  const igual = (x: number, y: number, v: number) => t.tipo[y][x] === v && t.esp[y][x] !== ARCOIRIS;
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      const v = t.tipo[y][x];
      let k = x;
      while (v >= 0 && k < N && igual(k, y, v)) k++;
      if (v >= 0 && t.esp[y][x] !== ARCOIRIS && k - x >= 3) out.push({ celdas: Array.from({ length: k - x }, (_, i) => [x + i, y] as [number, number]), dir: "h" });
      x = Math.max(k, x + 1);
    }
  }
  for (let x = 0; x < N; x++) {
    let y = 0;
    while (y < N) {
      const v = t.tipo[y][x];
      let k = y;
      while (v >= 0 && k < N && igual(x, k, v)) k++;
      if (v >= 0 && t.esp[y][x] !== ARCOIRIS && k - y >= 3) out.push({ celdas: Array.from({ length: k - y }, (_, i) => [x, y + i] as [number, number]), dir: "v" });
      y = Math.max(k, y + 1);
    }
  }
  return out;
}

export function intercambiar(t: Tablero, a: [number, number], b: [number, number]): Tablero {
  const r = copiar(t);
  for (const capa of [r.tipo, r.esp] as number[][][]) [capa[a[1]][a[0]], capa[b[1]][b[0]]] = [capa[b[1]][b[0]], capa[a[1]][a[0]]];
  return r;
}

export function hayJugada(t: Tablero): boolean {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (t.esp[y][x] === ARCOIRIS) return true;
    if (x < N - 1 && (grupos(intercambiar(t, [x, y], [x + 1, y])).length || (t.esp[y][x] && t.esp[y][x + 1]))) return true;
    if (y < N - 1 && (grupos(intercambiar(t, [x, y], [x, y + 1])).length || (t.esp[y][x] && t.esp[y + 1][x]))) return true;
  }
  return false;
}

export function esJugadaValida(t: Tablero, a: [number, number], b: [number, number]): boolean {
  if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return false;
  if (t.esp[a[1]][a[0]] === ARCOIRIS || t.esp[b[1]][b[0]] === ARCOIRIS) return true;
  if (t.esp[a[1]][a[0]] && t.esp[b[1]][b[0]]) return true; // dos especiales juntas siempre explotan
  return grupos(intercambiar(t, a, b)).length > 0;
}

// ------------------------------------------------------------------ resolver un paso

export interface Paso {
  quitadas: [number, number, number][];          // x, y, color (para animar y contar objetivos)
  creadas: [number, number, Especial][];        // gemas especiales que aparecen
  explosiones: [number, number, Especial][];    // especiales que han explotado (para efectos)
  hielo: [number, number][];                     // capas de hielo rotas
  puntos: number;
}

/** Explota lo que toque. `forzar` = celdas que explotan sí o sí (jugada con arcoíris o dos especiales).
 *  `mov` = las dos casillas de la jugada (ahí nace la especial). No hace caer nada: eso es `caer`. */
export function explotar(t: Tablero, cadena: number, mov: [number, number][] = [], forzar: [number, number][] = []): Paso {
  const gs = grupos(t);
  const paso: Paso = { quitadas: [], creadas: [], explosiones: [], hielo: [], puntos: 0 };
  const marcar = new Set<string>();
  const cola: [number, number][] = [];
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= N || y >= N || t.tipo[y][x] < 0) return;
    const k = `${x},${y}`;
    if (marcar.has(k)) return;
    marcar.add(k);
    if (t.esp[y][x] !== NORMAL) cola.push([x, y]);
  };
  // Especiales que nacen de los grupos (antes de borrar)
  const nace = new Map<string, Especial>();
  const enCruce = new Map<string, number>();
  for (const g of gs) for (const [x, y] of g.celdas) enCruce.set(`${x},${y}`, (enCruce.get(`${x},${y}`) ?? 0) + 1);
  for (const g of gs) {
    const cruce = g.celdas.find(([x, y]) => (enCruce.get(`${x},${y}`) ?? 0) > 1);
    const sitio = g.celdas.find(([x, y]) => mov.some((m) => m[0] === x && m[1] === y)) ?? cruce ?? g.celdas[Math.floor(g.celdas.length / 2)];
    const k = `${sitio[0]},${sitio[1]}`;
    let esp: Especial = NORMAL;
    if (g.celdas.length >= 5) esp = ARCOIRIS;
    else if (cruce) esp = BOMBA;
    else if (g.celdas.length === 4) esp = g.dir === "h" ? RAYA_V : RAYA_H;
    if (esp && (nace.get(k) ?? 0) < esp) nace.set(k, esp);
  }
  for (const g of gs) for (const [x, y] of g.celdas) add(x, y);
  for (const [x, y] of forzar) add(x, y);
  // Reacción en cadena de las especiales
  while (cola.length) {
    const [x, y] = cola.shift()!;
    const e = t.esp[y][x];
    paso.explosiones.push([x, y, e]);
    if (e === RAYA_H) for (let i = 0; i < N; i++) add(i, y);
    else if (e === RAYA_V) for (let j = 0; j < N; j++) add(x, j);
    else if (e === BOMBA) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) add(x + i, y + j);
    else if (e === ARCOIRIS) {
      // Arcoíris que explota por otra: se lleva el color más común.
      const cuenta = new Map<number, number>();
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (t.tipo[j][i] >= 0 && t.esp[j][i] !== ARCOIRIS) cuenta.set(t.tipo[j][i], (cuenta.get(t.tipo[j][i]) ?? 0) + 1);
      const col = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (col !== undefined) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (t.tipo[j][i] === col) add(i, j);
    }
  }
  for (const k of marcar) {
    const [x, y] = k.split(",").map(Number);
    const especial = nace.get(k);
    paso.quitadas.push([x, y, t.tipo[y][x]]);
    if (t.hielo[y][x] > 0) { t.hielo[y][x]--; paso.hielo.push([x, y]); }
    if (especial) { t.esp[y][x] = especial; if (especial === ARCOIRIS) t.tipo[y][x] = 9; paso.creadas.push([x, y, especial]); }
    else { t.tipo[y][x] = -1; t.esp[y][x] = NORMAL; }
  }
  paso.puntos = paso.quitadas.length * 20 * cadena + paso.explosiones.length * 60 + paso.creadas.length * 40;
  return paso;
}

/** Jugada con arcoíris: borra todas las del color de la otra gema (o, si las dos son especiales, las hace explotar). */
export function celdasArcoiris(t: Tablero, a: [number, number], b: [number, number]): [number, number][] {
  const [arc, otra] = t.esp[a[1]][a[0]] === ARCOIRIS ? [a, b] : [b, a];
  const out: [number, number][] = [arc];
  if (t.esp[otra[1]][otra[0]] === ARCOIRIS) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out.push([x, y]);
    return out;
  }
  const color = t.tipo[otra[1]][otra[0]];
  const esp = t.esp[otra[1]][otra[0]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (t.tipo[y][x] === color) {
    // Arcoíris + rayada/bomba: todas las de ese color se vuelven de ese tipo antes de explotar.
    if (esp !== NORMAL && esp !== ARCOIRIS) t.esp[y][x] = esp;
    out.push([x, y]);
  }
  t.esp[arc[1]][arc[0]] = NORMAL;
  return out;
}

/** Caída y relleno. Devuelve cuánto bajó cada gema (para animar). */
export function caer(t: Tablero, colores: number, az: Azar): number[][] {
  const caida = Array.from({ length: N }, () => Array(N).fill(0));
  for (let x = 0; x < N; x++) {
    const quedan: { y: number; v: number; e: Especial }[] = [];
    for (let y = N - 1; y >= 0; y--) if (t.tipo[y][x] >= 0) quedan.push({ y, v: t.tipo[y][x], e: t.esp[y][x] });
    const faltan = N - quedan.length;
    for (let i = 0; i < N; i++) {
      const y = N - 1 - i;
      if (i < quedan.length) { t.tipo[y][x] = quedan[i].v; t.esp[y][x] = quedan[i].e; caida[y][x] = y - quedan[i].y; }
      else { t.tipo[y][x] = Math.floor(az() * colores); t.esp[y][x] = NORMAL; caida[y][x] = faltan; }
    }
  }
  return caida;
}

/** Baraja sin perder especiales ni hielo hasta que haya jugada y no haya grupos hechos. */
export function barajar(t: Tablero, az: Azar): void {
  const fichas: [number, Especial][] = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fichas.push([t.tipo[y][x], t.esp[y][x]]);
  for (let intento = 0; intento < 200; intento++) {
    for (let i = fichas.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [fichas[i], fichas[j]] = [fichas[j], fichas[i]]; }
    fichas.forEach(([v, e], i) => { t.tipo[Math.floor(i / N)][i % N] = v; t.esp[Math.floor(i / N)][i % N] = e; });
    if (!grupos(t).length && hayJugada(t)) return;
  }
}

// ------------------------------------------------------------------ objetivos y estrellas

export interface Progreso { puntos: number; recogidas: number[]; }

export function objetivosCumplidos(niv: Nivel, t: Tablero, p: Progreso): boolean {
  return niv.objetivos.every((o) => o.tipo === "puntos" ? p.puntos >= o.meta
    : o.tipo === "recoger" ? (p.recogidas[o.color] ?? 0) >= o.cant
      : t.hielo.every((f) => f.every((v) => v === 0)));
}

export function estrellasDe(niv: Nivel, puntos: number): number {
  return puntos >= niv.estrellas[2] ? 3 : puntos >= niv.estrellas[1] ? 2 : 1;
}

export function hieloQueda(t: Tablero): number {
  return t.hielo.reduce((s, f) => s + f.filter((v) => v > 0).length, 0);
}
