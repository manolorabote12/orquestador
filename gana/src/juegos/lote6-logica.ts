// Lógica pura del lote 6: Parejas, Topos, Corta Frutas, Conecta 4 y Hundir la Flota.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}
const barajar = <T>(a: T[], az: Azar) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// =============================================================== PAREJAS
export const ICONOS = ["ancla", "barco", "bellota", "campana", "cereza", "cohete", "dado", "flor", "fresa", "globo", "herradura", "hoja", "limon", "llave", "luna", "manzana", "pera", "pez", "pluma", "reloj", "sandia", "seta", "sol", "sombrero", "taza", "trebol", "uva", "zanahoria"];
export interface Parejas { cols: number; filas: number; cartas: number[]; parecidas: boolean }
export function nivelParejas(n: number): Parejas {
  const tam = n <= 3 ? [4, 3] : n <= 8 ? [4, 4] : n <= 16 ? [5, 4] : n <= 30 ? [6, 4] : [6, 5];
  const [cols, filas] = tam, pares = (cols * filas) / 2, az = semilla(n * 3137 + 11);
  // Desde el nivel 12, iconos parecidos juntos (frutas con frutas) para que cueste más
  const parecidas = n >= 12;
  const base = parecidas ? [4, 8, 12, 15, 16, 20, 26, 27, 2, 21, 11, 7, 22, 14, 0, 1, 3, 5, 6, 9, 10, 13, 17, 18, 19, 23, 24, 25] : barajar([...Array(ICONOS.length).keys()], az);
  const iconos = base.slice(0, pares);
  return { cols, filas, cartas: barajar([...iconos, ...iconos], az), parecidas };
}
/** Fallos permitidos para las estrellas: ★★★ si fallas poco. */
export const estrellasParejas = (fallos: number, pares: number) => (fallos <= Math.ceil(pares * 0.5) ? 3 : fallos <= pares * 1.2 ? 2 : 1);

// =============================================================== TOPOS
export interface Asomo { t: number; hoyo: number; dur: number; tipo: "topo" | "oro" | "casco" }
export interface NivelTopos { hoyos: number; cols: number; duracion: number; objetivo: number; asomos: Asomo[] }
export function nivelTopos(n: number): NivelTopos {
  const az = semilla(n * 1913 + 7), hoyos = n <= 8 ? 9 : 12, cols = 3, duracion = 45;
  const asomos: Asomo[] = [];
  const libre: number[] = Array(hoyos).fill(0);
  let t = 1;
  const ritmo = Math.max(0.32, 0.85 - n * 0.018), dur = Math.max(0.6, 1.35 - n * 0.02);
  while (t < duracion - 1) {
    const simult = n >= 6 && az() < Math.min(0.45, n * 0.02) ? 2 : 1;
    for (let k = 0; k < simult; k++) {
      const cand = [...Array(hoyos).keys()].filter((h) => libre[h] <= t);
      if (!cand.length) continue;
      const hoyo = cand[Math.floor(az() * cand.length)], r = az();
      const tipo = n >= 4 && r < Math.min(0.22, 0.06 + n * 0.006) ? "casco" : r > 0.93 ? "oro" : "topo";
      const d = dur * (tipo === "oro" ? 0.7 : 1) * (0.85 + az() * 0.3);
      asomos.push({ t, hoyo, dur: d, tipo });
      libre[hoyo] = t + d + 0.25;
    }
    t += ritmo * (0.7 + az() * 0.6);
  }
  const buenos = asomos.filter((a) => a.tipo !== "casco").length;
  return { hoyos, cols, duracion, objetivo: Math.round(buenos * Math.min(0.75, 0.55 + n * 0.006)), asomos };
}
export const estrellasTopos = (aciertos: number, objetivo: number, cascos: number) => (cascos === 0 && aciertos >= objetivo * 1.2 ? 3 : aciertos >= objetivo * 1.1 || cascos === 0 ? 2 : 1);

// =============================================================== CORTA FRUTAS
export const FRUTAS = ["manzana", "pera", "limon", "sandia", "fresa", "uva", "cereza"];
export interface Lanzada { t: number; x: number; vx: number; vy: number; tipo: string; bomba: boolean; r: number }
export interface NivelFrutas { lanzadas: Lanzada[]; objetivo: number; duracion: number }
export const GRAV_F = 900;
export function nivelFrutas(n: number): NivelFrutas {
  const az = semilla(n * 4721 + 3), duracion = 40, lanzadas: Lanzada[] = [];
  let t = 1;
  while (t < duracion - 2) {
    const grupo = 1 + Math.floor(az() * Math.min(4, 1 + n / 5));
    for (let k = 0; k < grupo; k++) {
      const x = 60 + az() * 240, vy = -(820 + az() * 200), vx = (180 - x) * (0.6 + az() * 0.6);
      const bomba = n >= 3 && az() < Math.min(0.2, 0.05 + n * 0.006);
      const tipo = FRUTAS[Math.floor(az() * FRUTAS.length)];
      lanzadas.push({ t: t + k * 0.15, x, vx, vy, tipo, bomba, r: tipo === "sandia" ? 34 : tipo === "cereza" || tipo === "uva" ? 22 : 28 });
    }
    t += Math.max(0.9, 2.1 - n * 0.04) * (0.8 + az() * 0.4);
  }
  const frutas = lanzadas.filter((l) => !l.bomba).length;
  return { lanzadas, objetivo: Math.round(frutas * Math.min(0.8, 0.6 + n * 0.006)), duracion };
}
/** Posición de una lanzada en el tiempo t (parábola desde abajo, mundo 360 × 640). */
export const posFruta = (l: Lanzada, t: number): [number, number] => { const d = t - l.t; return [l.x + l.vx * d * 0.5, 660 + l.vy * d + (GRAV_F * d * d) / 2]; };
/** ¿Corta el trazo (a → b) el círculo (c, r)? */
export function cortaCirculo(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number): boolean {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l)) : 0;
  return Math.hypot(ax + t * dx - cx, ay + t * dy - cy) <= r;
}
export const estrellasFrutas = (cortadas: number, objetivo: number, vidas: number) => (vidas === 3 && cortadas >= objetivo * 1.15 ? 3 : cortadas >= objetivo * 1.05 || vidas === 3 ? 2 : 1);

// =============================================================== CONECTA 4
export const C4_COLS = 7, C4_FILAS = 6;
export type Tablero4 = number[]; // fila*7+col, 0 vacío, 1 tú, 2 la máquina
export const vacio4 = (): Tablero4 => Array(C4_COLS * C4_FILAS).fill(0);
export function soltar4(t: Tablero4, col: number, quien: number): number {
  for (let f = C4_FILAS - 1; f >= 0; f--) if (!t[f * C4_COLS + col]) { t[f * C4_COLS + col] = quien; return f; }
  return -1;
}
export const libres4 = (t: Tablero4) => [...Array(C4_COLS).keys()].filter((c) => !t[c]);
/** Las 4 casillas ganadoras de quien haya ganado, o null. */
export function ganador4(t: Tablero4): { quien: number; linea: number[] } | null {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let f = 0; f < C4_FILAS; f++) for (let c = 0; c < C4_COLS; c++) {
    const q = t[f * C4_COLS + c];
    if (!q) continue;
    for (const [dc, df] of dirs) {
      const linea = [0, 1, 2, 3].map((k) => [f + df * k, c + dc * k]);
      if (linea.every(([ff, cc]) => ff >= 0 && ff < C4_FILAS && cc >= 0 && cc < C4_COLS && t[ff * C4_COLS + cc] === q)) return { quien: q, linea: linea.map(([ff, cc]) => ff * C4_COLS + cc) };
    }
  }
  return null;
}
function valorar(t: Tablero4): number {
  // Ventanas de 4: suman las que solo tiene la máquina, restan las tuyas; el centro vale más
  let v = 0;
  for (let f = 0; f < C4_FILAS; f++) if (t[f * C4_COLS + 3] === 2) v += 3; else if (t[f * C4_COLS + 3] === 1) v -= 3;
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let f = 0; f < C4_FILAS; f++) for (let c = 0; c < C4_COLS; c++) for (const [dc, df] of dirs) {
    const fin = [f + df * 3, c + dc * 3];
    if (fin[0] < 0 || fin[0] >= C4_FILAS || fin[1] >= C4_COLS) continue;
    let m = 0, h = 0;
    for (let k = 0; k < 4; k++) { const x = t[(f + df * k) * C4_COLS + c + dc * k]; if (x === 2) m++; else if (x === 1) h++; }
    if (m && h) continue;
    v += m === 3 ? 6 : m === 2 ? 2 : 0;
    v -= h === 3 ? 8 : h === 2 ? 2 : 0;
  }
  return v;
}
function minimax(t: Tablero4, prof: number, alfa: number, beta: number, maq: boolean): number {
  const g = ganador4(t);
  if (g) return g.quien === 2 ? 10000 + prof : -10000 - prof;
  const ls = libres4(t);
  if (!ls.length || prof === 0) return valorar(t);
  const orden = ls.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));
  let mejor = maq ? -Infinity : Infinity;
  for (const c of orden) {
    const f = soltar4(t, c, maq ? 2 : 1);
    const v = minimax(t, prof - 1, alfa, beta, !maq);
    t[f * C4_COLS + c] = 0;
    if (maq) { mejor = Math.max(mejor, v); alfa = Math.max(alfa, v); } else { mejor = Math.min(mejor, v); beta = Math.min(beta, v); }
    if (beta <= alfa) break;
  }
  return mejor;
}
/** Profundidad de la máquina por nivel (1 = torpe, 6 = muy lista) y algún despiste en los primeros niveles. */
export const profundidad4 = (n: number) => Math.min(6, 1 + Math.floor(n / 4));
export function jugadaMaquina(t: Tablero4, n: number, az: Azar): number {
  const ls = libres4(t);
  if (n <= 6 && az() < 0.3 - n * 0.04) return ls[Math.floor(az() * ls.length)]; // despiste
  const prof = profundidad4(n);
  let mejor = ls[0], mejorV = -Infinity;
  for (const c of [...ls].sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3))) {
    const f = soltar4(t, c, 2);
    const v = minimax(t, prof - 1, -Infinity, Infinity, false) + az() * 0.5;
    t[f * C4_COLS + c] = 0;
    if (v > mejorV) { mejorV = v; mejor = c; }
  }
  return mejor;
}

// =============================================================== HUNDIR LA FLOTA
export interface Barco { celdas: number[]; tocadas: number }
export interface Mar { tam: number; barcos: Barco[]; disparos: number[] } // disparos: 0 nada, 1 agua, 2 tocado, 3 hundido
export const flotaDe = (tam: number) => (tam === 8 ? [4, 3, 3, 2, 2] : [5, 4, 3, 3, 2, 2]);
export function colocarFlota(tam: number, az: Azar): Mar {
  for (;;) {
    const ocup = new Set<number>(), barcos: Barco[] = [];
    let ok = true;
    for (const l of flotaDe(tam)) {
      let puesto = false;
      for (let k = 0; k < 200 && !puesto; k++) {
        const h = az() < 0.5, x = Math.floor(az() * (h ? tam - l + 1 : tam)), y = Math.floor(az() * (h ? tam : tam - l + 1));
        const celdas = [...Array(l)].map((_, i) => (y + (h ? 0 : i)) * tam + x + (h ? i : 0));
        // Sin tocarse (ni en diagonal): más justo y más clásico
        const alrededor = celdas.flatMap((c) => { const cx = c % tam, cy = Math.floor(c / tam), v: number[] = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < tam && ny < tam) v.push(ny * tam + nx); } return v; });
        if (alrededor.some((c) => ocup.has(c))) continue;
        celdas.forEach((c) => ocup.add(c)); barcos.push({ celdas, tocadas: 0 }); puesto = true;
      }
      if (!puesto) { ok = false; break; }
    }
    if (ok) return { tam, barcos, disparos: Array(tam * tam).fill(0) };
  }
}
/** Dispara a una casilla. Devuelve qué pasó (y el barco si se hunde). */
export function disparar(m: Mar, i: number): { res: "repetido" | "agua" | "tocado" | "hundido"; barco?: Barco } {
  if (m.disparos[i]) return { res: "repetido" };
  const b = m.barcos.find((x) => x.celdas.includes(i));
  if (!b) { m.disparos[i] = 1; return { res: "agua" }; }
  b.tocadas++;
  if (b.tocadas === b.celdas.length) { b.celdas.forEach((c) => (m.disparos[c] = 3)); return { res: "hundido", barco: b }; }
  m.disparos[i] = 2;
  return { res: "tocado", barco: b };
}
export const flotaHundida = (m: Mar) => m.barcos.every((b) => b.tocadas === b.celdas.length);
/** La máquina dispara: busca alrededor de lo tocado; desde el nivel 8 usa un mapa de probabilidad; si no, al azar (en damero). */
export function disparoMaquina(m: Mar, n: number, az: Azar): number {
  const tam = m.tam, d = m.disparos;
  const vec = (c: number) => { const x = c % tam, y = Math.floor(c / tam), v: number[] = []; if (x > 0) v.push(c - 1); if (x < tam - 1) v.push(c + 1); if (y > 0) v.push(c - tam); if (y < tam - 1) v.push(c + tam); return v; };
  const tocadas = [...d.keys()].filter((c) => d[c] === 2);
  if (tocadas.length && az() > Math.max(0, 0.35 - n * 0.05)) {
    // Si hay dos tocadas en línea, sigue la línea
    for (const a of tocadas) for (const b of tocadas) {
      if (a >= b) continue;
      const enFila = Math.floor(a / tam) === Math.floor(b / tam), paso = enFila ? 1 : tam;
      if (!enFila && a % tam !== b % tam) continue;
      const ext = [Math.min(a, b) - paso, Math.max(a, b) + paso].filter((c) => c >= 0 && c < tam * tam && !d[c] && (!enFila || Math.floor(c / tam) === Math.floor(a / tam)));
      if (ext.length) return ext[Math.floor(az() * ext.length)];
    }
    const cand = tocadas.flatMap(vec).filter((c) => !d[c]);
    if (cand.length) return cand[Math.floor(az() * cand.length)];
  }
  const libres = [...d.keys()].filter((c) => !d[c]);
  if (n >= 8) {
    // Probabilidad: cuántos barcos que quedan caben pasando por cada casilla
    const vivos = m.barcos.filter((b) => b.tocadas < b.celdas.length).map((b) => b.celdas.length);
    const peso = Array(tam * tam).fill(0);
    for (const l of vivos) for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) for (const h of [true, false]) {
      if ((h && x + l > tam) || (!h && y + l > tam)) continue;
      const cs = [...Array(l)].map((_, i) => (y + (h ? 0 : i)) * tam + x + (h ? i : 0));
      if (cs.every((c) => !d[c])) cs.forEach((c) => peso[c]++);
    }
    const max = Math.max(...libres.map((c) => peso[c]));
    const mejores = libres.filter((c) => peso[c] === max);
    return mejores[Math.floor(az() * mejores.length)];
  }
  const damero = libres.filter((c) => (c % tam + Math.floor(c / tam)) % 2 === 0);
  const pool = damero.length && n >= 3 ? damero : libres;
  return pool[Math.floor(az() * pool.length)];
}
export const tamFlota = (n: number) => (n <= 12 ? 8 : 10);
