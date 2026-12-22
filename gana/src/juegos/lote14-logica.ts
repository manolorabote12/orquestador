// Lógica pura del lote 14: Une Parejas, Laberinto de Canicas, Cambia Color, Pista de Hielo y Puentes.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== UNE PAREJAS (camino con dos giros como mucho)
export interface Parejas { cols: number; filas: number; t: number[] }
export function nivelParejas(n: number): Parejas {
  const cols = n <= 5 ? 6 : 7, filas = n <= 5 ? 8 : n <= 20 ? 9 : 10, tipos = Math.min(18, 8 + Math.floor(n / 2));
  const az = semilla(n * 6151 + 3), total = cols * filas - ((cols * filas) % 2), fichas: number[] = [];
  for (let k = 0; fichas.length < total; k++) { const v = 1 + (k % tipos); fichas.push(v, v); }
  for (let i = fichas.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [fichas[i], fichas[j]] = [fichas[j], fichas[i]]; }
  const t = Array(cols * filas).fill(0); fichas.forEach((v, i) => (t[i] = v));
  const p = { cols, filas, t };
  while (!hayPareja(p)) barajarParejas(p, az);
  return p;
}
/** Camino entre a y b por casillas vacías (y el borde de fuera) con dos giros como mucho; devuelve los puntos de giro. */
export function caminoParejas(p: Parejas, a: number, b: number): { x: number; y: number }[] | null {
  if (a === b || !p.t[a] || p.t[a] !== p.t[b]) return null;
  const W = p.cols + 2, H = p.filas + 2, libre = (x: number, y: number) => x < 1 || y < 1 || x > p.cols || y > p.filas || p.t[(y - 1) * p.cols + (x - 1)] === 0;
  const ax = (a % p.cols) + 1, ay = Math.floor(a / p.cols) + 1, bx = (b % p.cols) + 1, by = Math.floor(b / p.cols) + 1;
  // BFS por (casilla, dirección) contando giros
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], giros = new Map<string, number>(), cola: [number, number, number, number, { x: number; y: number }[]][] = [];
  for (let d = 0; d < 4; d++) cola.push([ax, ay, d, 0, [{ x: ax, y: ay }]]);
  while (cola.length) {
    const [x, y, d, g, ruta] = cola.shift()!;
    const nx = x + D[d][0], ny = y + D[d][1];
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    if (nx === bx && ny === by) return [...ruta, { x: bx, y: by }];
    if (!libre(nx, ny)) continue;
    for (let d2 = 0; d2 < 4; d2++) {
      const g2 = g + (d2 === d ? 0 : 1); if (g2 > 2) continue;
      const k = `${nx},${ny},${d2}`; if ((giros.get(k) ?? 9) <= g2) continue;
      giros.set(k, g2); cola.push([nx, ny, d2, g2, d2 === d ? ruta : [...ruta, { x: nx, y: ny }]]);
    }
  }
  return null;
}
export function hayPareja(p: Parejas): [number, number] | null {
  for (let a = 0; a < p.t.length; a++) if (p.t[a]) for (let b = a + 1; b < p.t.length; b++) if (p.t[b] === p.t[a] && caminoParejas(p, a, b)) return [a, b];
  return null;
}
export function barajarParejas(p: Parejas, az: Azar = Math.random): void {
  const pos = [...p.t.keys()].filter((i) => p.t[i]), vals = pos.map((i) => p.t[i]);
  for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]]; }
  pos.forEach((i, k) => (p.t[i] = vals[k]));
}

// =============================================================== LABERINTO DE CANICAS
export interface Canicas { cols: number; filas: number; muros: number[]; pozos: number[]; meta: number; inicio: number }
export const CELDA_C = 52;
export function nivelCanicas(n: number): Canicas {
  const cols = 6, filas = n <= 6 ? 8 : 10, az = semilla(n * 4271 + 1), muros = Array(cols * filas).fill(15);
  const visto = new Set([0]), pila = [0];
  const vecinos = (i: number) => { const x = i % cols, y = Math.floor(i / cols); return [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]].filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cols && y + dy < filas).map(([dx, dy, b, o]) => [i + dy * cols + dx, b, o]); };
  while (pila.length) { const i = pila[pila.length - 1], l = vecinos(i).filter(([j]) => !visto.has(j)); if (!l.length) { pila.pop(); continue; } const [j, b, o] = l[Math.floor(az() * l.length)]; muros[i] &= ~b; muros[j] &= ~o; visto.add(j); pila.push(j); }
  for (let k = 0; k < 6; k++) { const i = Math.floor(az() * cols * filas), v = vecinos(i).filter(([, b]) => muros[i] & b); if (v.length) { const [j, b, o] = v[0]; muros[i] &= ~b; muros[j] &= ~o; } }
  const inicio = 0, meta = cols * filas - 1;
  // Pozos fuera del camino más corto (siempre hay una ruta limpia)
  const prev = new Map<number, number>([[inicio, -1]]), cola = [inicio];
  while (cola.length) { const i = cola.shift()!; for (const [j, b] of vecinos(i)) if (!(muros[i] & b) && !prev.has(j)) { prev.set(j, i); cola.push(j); } }
  const ruta = new Set<number>(); for (let i = meta; i >= 0; i = prev.get(i)!) ruta.add(i);
  const fuera = [...Array(cols * filas).keys()].filter((i) => !ruta.has(i));
  const pozos: number[] = [];
  for (let k = 0; k < Math.min(fuera.length, 2 + Math.floor(n / 2)); k++) { const i = fuera.splice(Math.floor(az() * fuera.length), 1)[0]; pozos.push(i); }
  return { cols, filas, muros, pozos, meta, inicio };
}
/** Mueve la canica (centro x,y en píxeles del tablero) chocando con las paredes de cada casilla. */
export function moverCanica(l: Canicas, b: { x: number; y: number; vx: number; vy: number }, ax: number, ay: number, dt: number, r = 13): void {
  b.vx = (b.vx + ax * dt) * (1 - dt * 0.8); b.vy = (b.vy + ay * dt) * (1 - dt * 0.8);
  const paso = (eje: "x" | "y") => {
    const v = eje === "x" ? b.vx : b.vy; if (!v) return;
    const cx = Math.floor(b.x / CELDA_C), cy = Math.floor(b.y / CELDA_C), i = cy * l.cols + cx, m = l.muros[i] ?? 15;
    let nuevo = (eje === "x" ? b.x : b.y) + v * dt;
    if (eje === "x") { const min = cx * CELDA_C + r, max = (cx + 1) * CELDA_C - r; if (nuevo < min && (m & 8 || cx === 0)) { nuevo = min; b.vx = -b.vx * 0.35; } if (nuevo > max && (m & 2 || cx === l.cols - 1)) { nuevo = max; b.vx = -b.vx * 0.35; } b.x = nuevo; }
    else { const min = cy * CELDA_C + r, max = (cy + 1) * CELDA_C - r; if (nuevo < min && (m & 1 || cy === 0)) { nuevo = min; b.vy = -b.vy * 0.35; } if (nuevo > max && (m & 4 || cy === l.filas - 1)) { nuevo = max; b.vy = -b.vy * 0.35; } b.y = nuevo; }
  };
  paso("x"); paso("y");
  // Esquinas de las paredes: no se cuela entre dos casillas por la diagonal
  const cx = Math.floor(b.x / CELDA_C), cy = Math.floor(b.y / CELDA_C);
  for (const [px, py] of [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]]) {
    const ex = px * CELDA_C, ey = py * CELDA_C, dx = b.x - ex, dy = b.y - ey, d = Math.hypot(dx, dy);
    if (d < r && d > 0) { b.x = ex + (dx / d) * r; b.y = ey + (dy / d) * r; }
  }
}
export const celdaCanica = (l: Canicas, b: { x: number; y: number }) => Math.floor(b.y / CELDA_C) * l.cols + Math.floor(b.x / CELDA_C);
export const centroCelda = (l: Canicas, i: number) => ({ x: (i % l.cols + 0.5) * CELDA_C, y: (Math.floor(i / l.cols) + 0.5) * CELDA_C });

// =============================================================== CAMBIA COLOR
export const COLORES_CC = ["#d9412b", "#e8b33a", "#2f8f83", "#8e5bb5"];
export interface Obstaculo { tipo: "aro" | "barras"; y: number; vel: number; radio: number; fase: number; cambio: number }
export function nivelColor(n: number): Obstaculo[] {
  const az = semilla(n * 3001 + 7), obs: Obstaculo[] = [], cuantos = 6 + Math.min(14, n);
  let y = 300;
  for (let k = 0; k < cuantos; k++) {
    const tipo = k > 2 && az() < 0.3 ? "barras" : "aro";
    obs.push({ tipo, y, vel: (0.9 + az() * 0.6 + n * 0.03) * (az() < 0.5 ? -1 : 1), radio: tipo === "aro" ? 78 + az() * 20 : 0, fase: az() * Math.PI * 2, cambio: Math.floor(az() * 4) });
    y -= 330 + az() * 40;
  }
  return obs;
}
/** Color del aro en un ángulo (0 = derecha, en sentido horario) en el instante t. */
export function colorAro(o: Obstaculo, ang: number, t: number): number {
  let a = (ang - (o.fase + o.vel * t)) % (Math.PI * 2); if (a < 0) a += Math.PI * 2;
  return Math.floor(a / (Math.PI / 2)) % 4;
}
/** Barras horizontales que se desplazan: color en la x dada. */
export function colorBarras(o: Obstaculo, x: number, t: number): number {
  const ancho = 90, d = (((x - (o.fase * 60 + o.vel * 60 * t)) % (ancho * 4)) + ancho * 4) % (ancho * 4);
  return Math.floor(d / ancho);
}

// =============================================================== PISTA DE HIELO
export interface Hielo { cols: number; filas: number; rocas: Set<number>; inicio: number; iglu: number; peces: number[]; minimo: number }
const DH = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** Desliza desde i en la dirección d hasta chocar (o hasta entrar en el iglú). Devuelve la casilla final y las que recorre. */
export function deslizar(h: Hielo, i: number, d: number): { fin: number; ruta: number[] } {
  let x = i % h.cols, y = Math.floor(i / h.cols); const ruta: number[] = [];
  for (;;) {
    const nx = x + DH[d][0], ny = y + DH[d][1];
    if (nx < 0 || ny < 0 || nx >= h.cols || ny >= h.filas || h.rocas.has(ny * h.cols + nx)) break;
    x = nx; y = ny; ruta.push(y * h.cols + x);
    if (y * h.cols + x === h.iglu) break;
  }
  return { fin: y * h.cols + x, ruta };
}
export function minimoHielo(h: Hielo): number {
  const dist = new Map([[h.inicio, 0]]), cola = [h.inicio];
  while (cola.length) { const i = cola.shift()!; if (i === h.iglu) return dist.get(i)!; for (let d = 0; d < 4; d++) { const { fin } = deslizar(h, i, d); if (!dist.has(fin)) { dist.set(fin, dist.get(i)! + 1); cola.push(fin); } } }
  return -1;
}
export function nivelHielo(n: number): Hielo {
  const cols = 7, filas = 10, objetivo = Math.min(12, 3 + Math.floor(n / 2));
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 7333 + intento * 31), rocas = new Set<number>();
    const cuantas = 8 + Math.floor(az() * 6) + Math.min(6, Math.floor(n / 4));
    while (rocas.size < cuantas) rocas.add(Math.floor(az() * cols * filas));
    const libres = [...Array(cols * filas).keys()].filter((i) => !rocas.has(i));
    const inicio = libres[Math.floor(az() * libres.length)], iglu = libres[Math.floor(az() * libres.length)];
    if (inicio === iglu) continue;
    const h: Hielo = { cols, filas, rocas, inicio, iglu, peces: [], minimo: 0 };
    const m = minimoHielo(h);
    if (m < Math.min(objetivo, 3 + Math.floor(intento / 200)) || m > objetivo + 3) continue;
    // Peces en casillas por las que pasa alguna ruta (las que se alcanzan deslizando)
    const alcanzadas = new Set<number>(), cola = [inicio], vistos = new Set([inicio]);
    while (cola.length) { const i = cola.shift()!; for (let d = 0; d < 4; d++) { const r = deslizar(h, i, d); r.ruta.forEach((q) => alcanzadas.add(q)); if (!vistos.has(r.fin)) { vistos.add(r.fin); cola.push(r.fin); } } }
    alcanzadas.delete(iglu); alcanzadas.delete(inicio);
    const cand = [...alcanzadas]; for (let k = 0; k < 3 && cand.length; k++) h.peces.push(cand.splice(Math.floor(az() * cand.length), 1)[0]);
    h.minimo = m;
    return h;
  }
}

// =============================================================== PUENTES
export interface Isla { x: number; y: number; num: number }
export interface Puente { a: number; b: number; n: number }
export const COLS_P = 7, FILAS_P = 9;
export function vecinaIsla(islas: Isla[], i: number, dx: number, dy: number): number {
  let mejor = -1, md = 99;
  islas.forEach((o, j) => { if (j === i) return; const ddx = o.x - islas[i].x, ddy = o.y - islas[i].y; if (dx && ddy === 0 && Math.sign(ddx) === dx && Math.abs(ddx) < md) { md = Math.abs(ddx); mejor = j; } if (dy && ddx === 0 && Math.sign(ddy) === dy && Math.abs(ddy) < md) { md = Math.abs(ddy); mejor = j; } });
  return mejor;
}
/** ¿Un puente entre a y b cruzaría alguno de los existentes? */
export function cruzaPuente(islas: Isla[], ps: Puente[], a: number, b: number): boolean {
  const A = islas[a], B = islas[b];
  return ps.some((p) => {
    if (p.n === 0 || (p.a === a && p.b === b) || (p.a === b && p.b === a)) return false;
    const C = islas[p.a], D = islas[p.b];
    if (A.y === B.y && C.x === D.x) return C.x > Math.min(A.x, B.x) && C.x < Math.max(A.x, B.x) && A.y > Math.min(C.y, D.y) && A.y < Math.max(C.y, D.y);
    if (A.x === B.x && C.y === D.y) return C.y > Math.min(A.y, B.y) && C.y < Math.max(A.y, B.y) && A.x > Math.min(C.x, D.x) && A.x < Math.max(C.x, D.x);
    return false;
  });
}
/** Islas en una rejilla unidas por puentes que no se cruzan; el número de cada isla sale de su solución. */
export function nivelPuentes(n: number): { islas: Isla[]; solucion: Puente[] } {
  const objetivo = Math.min(16, 5 + Math.floor(n / 2));
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 9157 + intento * 13), islas: Isla[] = [{ x: Math.floor(az() * COLS_P), y: Math.floor(az() * FILAS_P), num: 0 }], sol: Puente[] = [];
    const ocupado = (x: number, y: number) => islas.some((o) => o.x === x && o.y === y);
    for (let k = 0; k < 400 && islas.length < objetivo; k++) {
      const i = Math.floor(az() * islas.length), [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(az() * 4)], largo = 2 + Math.floor(az() * 3);
      const nx = islas[i].x + dx * largo, ny = islas[i].y + dy * largo;
      if (nx < 0 || ny < 0 || nx >= COLS_P || ny >= FILAS_P || ocupado(nx, ny)) continue;
      // No puede haber islas en medio, ni pegada a otra, ni cruzar puentes
      let libre = true; for (let s = 1; s < largo; s++) if (ocupado(islas[i].x + dx * s, islas[i].y + dy * s)) libre = false;
      if (!libre || islas.some((o) => Math.abs(o.x - nx) + Math.abs(o.y - ny) === 1)) continue;
      const sobrePuente = sol.some((p) => { const A = islas[p.a], B = islas[p.b]; return (A.x === B.x && A.x === nx && ny > Math.min(A.y, B.y) && ny < Math.max(A.y, B.y)) || (A.y === B.y && A.y === ny && nx > Math.min(A.x, B.x) && nx < Math.max(A.x, B.x)); });
      if (sobrePuente) continue;
      islas.push({ x: nx, y: ny, num: 0 });
      const j = islas.length - 1;
      if (cruzaPuente(islas, sol, i, j) || vecinaIsla(islas, i, dx, dy) !== j) { islas.pop(); continue; }
      sol.push({ a: i, b: j, n: 1 + (az() < 0.45 ? 1 : 0) });
    }
    if (islas.length < objetivo) continue;
    // Algún puente extra entre vecinas para que haya ciclos
    for (let i = 0; i < islas.length; i++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const j = vecinaIsla(islas, i, dx, dy);
      if (j >= 0 && !sol.some((p) => (p.a === i && p.b === j) || (p.a === j && p.b === i)) && !cruzaPuente(islas, sol, i, j) && az() < 0.3) sol.push({ a: i, b: j, n: 1 });
    }
    for (const p of sol) { islas[p.a].num += p.n; islas[p.b].num += p.n; }
    return { islas, solucion: sol };
  }
}
export const puentesDe = (ps: Puente[], i: number) => ps.reduce((s, p) => s + (p.a === i || p.b === i ? p.n : 0), 0);
export function resueltoPuentes(islas: Isla[], ps: Puente[]): boolean {
  if (islas.some((o, i) => puentesDe(ps, i) !== o.num)) return false;
  const vistos = new Set([0]), cola = [0];
  while (cola.length) { const i = cola.pop()!; for (const p of ps) if (p.n) { const j = p.a === i ? p.b : p.b === i ? p.a : -1; if (j >= 0 && !vistos.has(j)) { vistos.add(j); cola.push(j); } } }
  return vistos.size === islas.length;
}
