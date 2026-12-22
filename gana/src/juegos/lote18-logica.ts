// Lógica pura del lote 18: Memoria Visual, Cuenta Rápido, Revienta Globos, Golf de Campo y Salto del Caballo.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== MEMORIA VISUAL
export function patronMemoria(n: number, ronda: number, az: Azar): { tam: number; celdas: number[] } {
  const tam = n <= 4 ? 3 : n <= 12 ? 4 : n <= 25 ? 5 : 6, cuantas = Math.min(tam * tam - 2, 3 + Math.floor(n / 3) + ronda);
  const todas = [...Array(tam * tam).keys()];
  for (let i = todas.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [todas[i], todas[j]] = [todas[j], todas[i]]; }
  return { tam, celdas: todas.slice(0, cuantas) };
}

// =============================================================== CUENTA RÁPIDO
export const ANIMALES = ["oveja", "vaca", "pato"] as const;
export type Animal = (typeof ANIMALES)[number];
export interface Desfile { bichos: { tipo: Animal; sale: number; carril: number; v: number }[]; pregunta: Animal; respuesta: number; opciones: number[]; buena: number }
export function desfileCuenta(n: number, ronda: number, az: Azar): Desfile {
  const tipos = n <= 3 ? 2 : 3, total = 6 + Math.min(14, n + ronda * 2), dur = Math.max(3.5, 7 - n * 0.1), bichos: Desfile["bichos"] = [];
  for (let k = 0; k < total; k++) bichos.push({ tipo: ANIMALES[Math.floor(az() * tipos)], sale: az() * dur, carril: Math.floor(az() * 3), v: 150 + az() * (60 + n * 6) });
  const pregunta = bichos[Math.floor(az() * bichos.length)].tipo, respuesta = bichos.filter((b) => b.tipo === pregunta).length;
  const op = new Set([respuesta]); while (op.size < 4) { const d = [1, -1, 2, -2, 3][Math.floor(az() * 5)]; if (respuesta + d >= 0) op.add(respuesta + d); }
  const opciones = [...op].sort((a, b) => a - b);
  return { bichos, pregunta, respuesta, opciones, buena: opciones.indexOf(respuesta) };
}

// =============================================================== REVIENTA GLOBOS
export interface Globo { x: number; y: number; r: number; color: number; vivo: boolean; vx: number; base: number }
export const ORIGEN_D = { x: 50, y: 560 }, GRAV_G = 520;
export function nivelGlobos(n: number): { globos: Globo[]; dardos: number } {
  const az = semilla(n * 5813 + 4), globos: Globo[] = [], forma = (n - 1) % 4, cuantos = Math.min(18, 6 + n);
  for (let k = 0; k < cuantos; k++) {
    let x = 0, y = 0;
    if (forma === 0) { x = 150 + (k % 5) * 40; y = 160 + Math.floor(k / 5) * 46; }
    else if (forma === 1) { const a = (k / cuantos) * Math.PI * 2; x = 240 + Math.cos(a) * 80; y = 280 + Math.sin(a) * 110; }
    else if (forma === 2) { x = 130 + k * (200 / cuantos); y = 140 + Math.abs(Math.sin(k * 0.7)) * 220; }
    else { x = 140 + az() * 190; y = 120 + az() * 300; }
    globos.push({ x, y, r: 17, color: k % 4, vivo: true, vx: n > 6 && az() < 0.3 ? (az() - 0.5) * 60 : 0, base: x });
  }
  return { globos, dardos: Math.max(3, Math.ceil(cuantos / 3) + (n <= 4 ? 2 : 1)) };
}
/** Trayectoria del dardo (pasos de 1/60 s) hasta salir de la pantalla. */
export function vueloDardo(ang: number, pot: number): { x: number; y: number }[] {
  let x = ORIGEN_D.x, y = ORIGEN_D.y, vx = Math.cos(ang) * pot, vy = -Math.sin(ang) * pot; const r = [{ x, y }];
  for (let k = 0; k < 400 && x < 400 && y < 700 && y > -200; k++) { vy += GRAV_G / 60; x += vx / 60; y += vy / 60; r.push({ x, y }); }
  return r;
}

// =============================================================== GOLF DE CAMPO
export interface Hoyo { suelo: number[]; hoyo: number; agua: [number, number][]; arena: [number, number][]; par: number }
export const ANCHO_G = 360, R_BOLA = 5;
export function nivelGolf(n: number): Hoyo {
  const az = semilla(n * 4441 + 6), suelo: number[] = [];
  const a = 30 + az() * 40, f = 0.012 + az() * 0.01, ph = az() * 6, b = 10 + az() * 20;
  for (let x = 0; x <= ANCHO_G; x++) suelo.push(500 - a * Math.sin(x * f + ph) - b * Math.sin(x * 0.04 + ph * 2) + (x < 60 ? 0 : 0));
  // Tee plano al principio y green plano alrededor del hoyo
  const hoyo = 250 + Math.floor(az() * 80);
  for (let x = 0; x <= 40; x++) suelo[x] = suelo[40];
  for (let x = hoyo - 30; x <= Math.min(ANCHO_G, hoyo + 30); x++) suelo[x] = suelo[hoyo];
  const agua: [number, number][] = [], arena: [number, number][] = [];
  if (n >= 4 && az() < 0.6) { const x0 = 110 + Math.floor(az() * 60); agua.push([x0, x0 + 35]); }
  if (n >= 2 && az() < 0.7) { const x0 = hoyo - 70 - Math.floor(az() * 30); arena.push([x0, x0 + 30]); }
  return { suelo, hoyo, agua, arena, par: 2 + (agua.length ? 1 : 0) + (n > 10 ? 1 : 0) };
}
export const sueloGolf = (h: Hoyo, x: number) => h.suelo[Math.max(0, Math.min(ANCHO_G, Math.round(x)))];
export const enTramo = (tramos: [number, number][], x: number) => tramos.some(([a, b]) => x >= a && x <= b);
export interface Bola { x: number; y: number; vx: number; vy: number; quieta: boolean }
/** Paso de la bola: gravedad, bote amortiguado, rodadura con rozamiento (más en la arena), agua y hoyo. */
export function pasoGolf(h: Hoyo, b: Bola, dt: number): "" | "agua" | "hoyo" | "fuera" {
  if (b.quieta) return "";
  b.vy += 600 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < 0 || b.x > ANCHO_G) return "fuera";
  const s = sueloGolf(h, b.x) - R_BOLA;
  if (b.y >= s) {
    if (enTramo(h.agua, b.x)) return "agua";
    if (Math.abs(b.x - h.hoyo) < 7 && Math.hypot(b.vx, b.vy) < 260) return "hoyo";
    const h1 = sueloGolf(h, b.x - 3), h2 = sueloGolf(h, b.x + 3), nx = h2 - h1, ny = -6, L = Math.hypot(nx, ny), ux = nx / L, uy = ny / L;
    const vn = b.vx * ux + b.vy * uy;
    if (vn < 0) { b.vx -= 1.45 * vn * ux; b.vy -= 1.45 * vn * uy; } // la normal apunta hacia fuera: vn < 0 es ir contra el suelo
    b.y = s;
    const roce = enTramo(h.arena, b.x) ? 7 : 2.4;
    b.vx *= Math.max(0, 1 - roce * dt); b.vx += ux * 120 * dt; // la pendiente empuja cuesta abajo
    if (Math.hypot(b.vx, b.vy) < 16 && Math.abs(h2 - h1) < 4) { b.quieta = true; b.vx = 0; b.vy = 0; } // rozamiento estático
  }
  return "";
}

// =============================================================== SALTO DEL CABALLO
export interface Caballo { tam: number; marcadas: Set<number>; inicio: number; solucion: number[] }
const SALTOS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
export const saltosDesde = (tam: number, i: number) => SALTOS.map(([dx, dy]) => [i % tam + dx, Math.floor(i / tam) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < tam && y < tam).map(([x, y]) => y * tam + x);
export const esSalto = (tam: number, a: number, b: number) => saltosDesde(tam, a).includes(b);
export function nivelCaballo(n: number): Caballo {
  const tam = n <= 6 ? 5 : n <= 18 ? 6 : 7, largo = Math.min(tam * tam - 3, 6 + n);
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 2909 + intento * 7), inicio = Math.floor(az() * tam * tam), camino = [inicio], dentro = new Set([inicio]);
    while (camino.length < largo) {
      const op = saltosDesde(tam, camino[camino.length - 1]).filter((j) => !dentro.has(j));
      if (!op.length) break;
      op.sort((a, b) => saltosDesde(tam, a).filter((j) => !dentro.has(j)).length - saltosDesde(tam, b).filter((j) => !dentro.has(j)).length + (az() - 0.5) * 1.5);
      camino.push(op[0]); dentro.add(op[0]);
    }
    if (camino.length === largo) return { tam, marcadas: dentro, inicio, solucion: camino };
  }
}
