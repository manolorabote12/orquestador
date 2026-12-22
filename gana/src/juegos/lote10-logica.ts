// Lógica pura del lote 10: Empuja Cajas, Conecta la Corriente, Inunda de Color, Pesca de Tesoros y Saltarín.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

// =============================================================== EMPUJA CAJAS (Sokoban)
export interface Sokoban { cols: number; filas: number; muro: boolean[]; metas: number[]; cajas: number[]; jugador: number; tirones: number }
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/**
 * Se genera al revés: las cajas empiezan en las metas y el mozo «tira» de ellas hacia atrás muchas veces.
 * Lo que queda siempre se puede resolver empujando (deshaciendo los tirones).
 */
export function nivelSokoban(n: number): Sokoban {
  const cols = n <= 8 ? 7 : n <= 25 ? 8 : 9, filas = n <= 8 ? 8 : n <= 25 ? 9 : 10;
  const numCajas = Math.min(5, 1 + Math.floor((n + 2) / 6));
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 9001 + intento * 17 + 1);
    const muro = Array.from({ length: cols * filas }, (_, i) => { const x = i % cols, y = Math.floor(i / cols); return x === 0 || y === 0 || x === cols - 1 || y === filas - 1; });
    // Unos cuantos muros por dentro (bloques de 1 o 2)
    for (let k = 0; k < Math.floor(cols * filas * 0.07); k++) { const x = 2 + Math.floor(az() * (cols - 4)), y = 2 + Math.floor(az() * (filas - 4)); muro[y * cols + x] = true; if (az() < 0.4) muro[y * cols + x + (az() < 0.5 ? 1 : -1)] = true; }
    const libres = [...Array(cols * filas).keys()].filter((i) => !muro[i]);
    if (!conectado(cols, muro, libres)) continue;
    const metas: number[] = [];
    while (metas.length < numCajas) { const i = libres[Math.floor(az() * libres.length)]; if (!metas.includes(i)) metas.push(i); }
    const cajas = [...metas];
    let jugador = libres.find((i) => !cajas.includes(i))!;
    let tirones = 0;
    // Tirar: el mozo está al lado de una caja, se aleja un paso y la caja le sigue
    for (let paso = 0; paso < 300 + n * 20; paso++) {
      const d = DIRS[Math.floor(az() * 4)], nx = (jugador % cols) + d[0], ny = Math.floor(jugador / cols) + d[1], ni = ny * cols + nx;
      if (muro[ni] || cajas.includes(ni)) continue;
      const detras = jugador - d[1] * cols - d[0], k = cajas.indexOf(detras);
      if (k >= 0 && az() < 0.7) { cajas[k] = jugador; tirones++; }
      jugador = ni;
    }
    const enMeta = cajas.filter((c) => metas.includes(c)).length;
    if (tirones < 4 + numCajas * 3 || enMeta > 0) continue;
    return { cols, filas, muro, metas, cajas, jugador, tirones };
  }
}
function conectado(cols: number, muro: boolean[], libres: number[]): boolean {
  const vistos = new Set([libres[0]]), cola = [libres[0]];
  while (cola.length) { const i = cola.pop()!; for (const [dx, dy] of DIRS) { const j = i + dy * cols + dx; if (!muro[j] && !vistos.has(j)) { vistos.add(j); cola.push(j); } } }
  return vistos.size === libres.length;
}
/** Mueve al mozo; si hay una caja y detrás está libre, la empuja. Devuelve qué pasó. */
export function moverSokoban(s: Sokoban, dir: number): "" | "anda" | "empuja" | "choca" {
  const [dx, dy] = DIRS[dir], sig = s.jugador + dy * s.cols + dx;
  if (s.muro[sig]) return "choca";
  const k = s.cajas.indexOf(sig);
  if (k >= 0) {
    const tras = sig + dy * s.cols + dx;
    if (s.muro[tras] || s.cajas.includes(tras)) return "choca";
    s.cajas[k] = tras; s.jugador = sig; return "empuja";
  }
  s.jugador = sig; return "anda";
}
export const sokobanResuelto = (s: Sokoban) => s.cajas.every((c) => s.metas.includes(c));

// =============================================================== CONECTA LA CORRIENTE
/** Conexiones de cada casilla como bits: 1 arriba, 2 derecha, 4 abajo, 8 izquierda. */
export interface Corriente { tam: number; piezas: number[]; giros: number[]; fuente: number }
export const rotarBits = (b: number, g: number) => { let r = b; for (let k = 0; k < ((g % 4) + 4) % 4; k++) r = ((r << 1) | (r >> 3)) & 15; return r; };
export function nivelCorriente(n: number): Corriente {
  const tam = n <= 5 ? 4 : n <= 15 ? 5 : n <= 30 ? 6 : 7, az = semilla(n * 3571 + 4);
  // Árbol que recorre todas las casillas (crecimiento aleatorio desde la fuente)
  const piezas = Array(tam * tam).fill(0), fuente = Math.floor(tam / 2) * tam + Math.floor(tam / 2);
  const dentro = new Set([fuente]), frontera: [number, number, number][] = [];
  const anadir = (i: number) => { const x = i % tam, y = Math.floor(i / tam); [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]].forEach(([dx, dy, b]) => { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < tam && ny < tam) frontera.push([i, ny * tam + nx, b]); }); };
  anadir(fuente);
  while (dentro.size < tam * tam) {
    const k = Math.floor(az() * frontera.length), [de, a, b] = frontera.splice(k, 1)[0];
    if (dentro.has(a)) continue;
    // Que ninguna casilla tenga 4 conexiones (sería una cruz que no se puede girar)
    const contar = (v: number) => [1, 2, 4, 8].filter((q) => v & q).length;
    if (contar(piezas[de]) >= 3) continue;
    piezas[de] |= b; piezas[a] |= rotarBits(b, 2); dentro.add(a); anadir(a);
  }
  const giros = piezas.map(() => Math.floor(az() * 4));
  return { tam, piezas, giros, fuente };
}
/** Casillas con corriente: desde la fuente, solo por conexiones que encajan por los dos lados. */
export function conCorriente(c: Corriente): Set<number> {
  const tam = c.tam, ver = (i: number) => rotarBits(c.piezas[i], c.giros[i]);
  const vistos = new Set([c.fuente]), cola = [c.fuente];
  while (cola.length) {
    const i = cola.pop()!, b = ver(i), x = i % tam, y = Math.floor(i / tam);
    for (const [dx, dy, bit, op] of [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]) {
      const nx = x + dx, ny = y + dy, j = ny * tam + nx;
      if (!(b & bit) || nx < 0 || ny < 0 || nx >= tam || ny >= tam || vistos.has(j) || !(ver(j) & op)) continue;
      vistos.add(j); cola.push(j);
    }
  }
  return vistos;
}
export const corrienteCompleta = (c: Corriente) => conCorriente(c).size === c.tam * c.tam;
/** ¿Esta casilla ya está en una posición buena? (las rectas valen también giradas media vuelta) */
export const casillaBien = (c: Corriente, i: number) => rotarBits(c.piezas[i], c.giros[i]) === c.piezas[i];

// =============================================================== INUNDA DE COLOR
export interface Inunda { tam: number; colores: number; celdas: number[]; maxMovs: number }
export function zonaInundada(tam: number, celdas: number[]): Set<number> {
  const c0 = celdas[0], vistos = new Set([0]), cola = [0];
  while (cola.length) { const i = cola.pop()!, x = i % tam, y = Math.floor(i / tam); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = ny * tam + nx; if (nx >= 0 && ny >= 0 && nx < tam && ny < tam && !vistos.has(j) && celdas[j] === c0) { vistos.add(j); cola.push(j); } } }
  return vistos;
}
export function inundar(tam: number, celdas: number[], color: number): number {
  const z = zonaInundada(tam, celdas);
  for (const i of z) celdas[i] = color;
  return zonaInundada(tam, celdas).size;
}
export function nivelInunda(n: number): Inunda {
  const tam = n <= 6 ? 8 : n <= 20 ? 10 : n <= 40 ? 12 : 14, colores = n <= 10 ? 5 : 6, az = semilla(n * 2081 + 6);
  const celdas = Array.from({ length: tam * tam }, () => Math.floor(az() * colores));
  // Movimientos permitidos: los de una estrategia codiciosa más un margen que se acorta con el nivel
  const copia = [...celdas];
  let movs = 0;
  while (zonaInundada(tam, copia).size < tam * tam && movs < 100) {
    let mejor = 0, mejorT = -1;
    for (let col = 0; col < colores; col++) { if (col === copia[0]) continue; const t = inundar(tam, [...copia], col); if (t > mejorT) { mejorT = t; mejor = col; } }
    inundar(tam, copia, mejor); movs++;
  }
  return { tam, colores, celdas, maxMovs: movs + Math.max(1, 5 - Math.floor(n / 8)) };
}

// =============================================================== PESCA DE TESOROS
export interface Cosa { x: number; y: number; tipo: "pez" | "cofre" | "bota" | "perla"; r: number; valor: number; peso: number; vx: number; cogida: boolean }
export interface Pesca { cosas: Cosa[]; objetivo: number; tiempo: number }
export const BARCO = { x: 180, y: 150 };
export function nivelPesca(n: number): Pesca {
  const az = semilla(n * 4801 + 8), cosas: Cosa[] = [];
  const pon = (tipo: Cosa["tipo"], cuantos: number) => {
    for (let k = 0; k < cuantos; k++) for (let t = 0; t < 40; t++) {
      const x = 30 + az() * 300, y = 260 + az() * 340, r = tipo === "cofre" ? 26 : tipo === "pez" ? 20 : tipo === "bota" ? 18 : 14;
      if (cosas.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 8)) continue;
      const valor = { pez: 20, cofre: 100 + Math.round(y / 6), bota: 2, perla: 60 }[tipo], peso = { pez: 1.2, cofre: 3.2, bota: 1.6, perla: 0.8 }[tipo];
      cosas.push({ x, y, tipo, r, valor, peso, vx: tipo === "pez" ? (az() < 0.5 ? -1 : 1) * (30 + az() * 40 + n * 2) : 0, cogida: false });
      break;
    }
  };
  pon("cofre", 2 + Math.floor(n / 8)); pon("pez", 5); pon("perla", 2 + Math.floor(n / 10)); pon("bota", 2 + Math.floor(n / 6));
  const total = cosas.filter((c) => c.tipo !== "bota").reduce((s, c) => s + c.valor, 0);
  return { cosas, objetivo: Math.round(total * Math.min(0.62, 0.35 + n * 0.008)), tiempo: 45 };
}
/** Punto de la punta del anzuelo para un ángulo (0 = recto abajo) y una longitud de sedal. */
export const puntaAnzuelo = (ang: number, largo: number): [number, number] => [BARCO.x + Math.sin(ang) * largo, BARCO.y + Math.cos(ang) * largo];
export function tocaCosa(p: Pesca, x: number, y: number): Cosa | null { return p.cosas.find((c) => !c.cogida && Math.hypot(c.x - x, c.y - y) < c.r + 6) ?? null; }
export function moverPeces(p: Pesca, dt: number): void { for (const c of p.cosas) if (c.tipo === "pez" && !c.cogida) { c.x += c.vx * dt; if (c.x < 20 || c.x > 340) c.vx = -c.vx; } }

// =============================================================== SALTARÍN
export interface Nube { x: number; y: number; w: number; tipo: "normal" | "mueve" | "rompe" | "muelle"; rota: boolean; fase: number }
export interface Saltarin { nubes: Nube[]; meta: number; az: Azar; n: number; ultimaY: number }
export const SALTO_S = 880, GRAV_S = 1500; // altura de salto ≈ 258
export function nivelSaltarin(n: number): Saltarin {
  const s: Saltarin = { nubes: [{ x: 180, y: 600, w: 110, tipo: "normal", rota: false, fase: 0 }], meta: 2500 + Math.min(40, n) * 250, az: semilla(n * 1103 + 2), n, ultimaY: 600 };
  generarNubes(s, -400);
  return s;
}
/** Añade nubes hasta la altura y (hacia arriba son y negativas). Nunca más separadas de lo que se puede saltar. */
export function generarNubes(s: Saltarin, hasta: number): void {
  while (s.ultimaY > hasta) {
    const az = s.az, subida = -s.ultimaY;
    const hueco = Math.min(200, 70 + subida / 60 + az() * 50);
    s.ultimaY -= hueco;
    const r = az(), dif = Math.min(0.5, s.n * 0.012 + subida / 40000);
    const tipo: Nube["tipo"] = r < dif * 0.5 ? "rompe" : r < dif ? "mueve" : r > 0.94 ? "muelle" : "normal";
    // Una nube que se rompe nunca va sola: al lado hay otra buena a la misma altura
    s.nubes.push({ x: 50 + az() * 260, y: s.ultimaY, w: tipo === "muelle" ? 90 : 80 + az() * 30, tipo, rota: false, fase: az() * 6 });
    if (tipo === "rompe") s.nubes.push({ x: 50 + az() * 260, y: s.ultimaY - 20, w: 90, tipo: "normal", rota: false, fase: 0 });
  }
}
