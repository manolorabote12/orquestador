// Lógica pura del lote 12: Defiende el Castillo, Cafetería, Asteroides, Anagramas y Tira Latas.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== DEFIENDE EL CASTILLO
export type Punto = { x: number; y: number };
/** Caminos (mundo 360×640): entran por arriba y llegan al castillo abajo. */
const CAMINOS: Punto[][] = [
  [{ x: 60, y: -20 }, { x: 60, y: 180 }, { x: 290, y: 180 }, { x: 290, y: 360 }, { x: 80, y: 360 }, { x: 80, y: 520 }, { x: 180, y: 520 }, { x: 180, y: 600 }],
  [{ x: 300, y: -20 }, { x: 300, y: 140 }, { x: 70, y: 140 }, { x: 70, y: 300 }, { x: 290, y: 300 }, { x: 290, y: 460 }, { x: 180, y: 460 }, { x: 180, y: 600 }],
  [{ x: 180, y: -20 }, { x: 180, y: 110 }, { x: 60, y: 110 }, { x: 60, y: 250 }, { x: 300, y: 250 }, { x: 300, y: 400 }, { x: 60, y: 400 }, { x: 60, y: 530 }, { x: 180, y: 530 }, { x: 180, y: 600 }],
];
export const caminoCastillo = (n: number) => CAMINOS[(n - 1) % CAMINOS.length];
export function largoCamino(c: Punto[]): number { let l = 0; for (let i = 1; i < c.length; i++) l += Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y); return l; }
export function puntoCamino(c: Punto[], d: number): Punto {
  for (let i = 1; i < c.length; i++) {
    const t = Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y);
    if (d <= t) return { x: c[i - 1].x + ((c[i].x - c[i - 1].x) * d) / t, y: c[i - 1].y + ((c[i].y - c[i - 1].y) * d) / t };
    d -= t;
  }
  return c[c.length - 1];
}
function distSegmento(p: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
export const distCamino = (c: Punto[], p: Punto) => Math.min(...c.slice(1).map((b, i) => distSegmento(p, c[i], b)));
/** Huecos para torres: casillas de una rejilla cerca del camino pero sin tocarlo. */
export function huecosTorres(c: Punto[]): Punto[] {
  const res: Punto[] = [];
  for (let y = 70; y <= 560; y += 56) for (let x = 40; x <= 320; x += 56) {
    const d = distCamino(c, { x, y });
    if (d > 34 && d < 80 && !(y > 540 && Math.abs(x - 180) < 70)) res.push({ x, y });
  }
  return res;
}
export interface Enemigo { tipo: "bicho" | "ogro"; vida: number; vel: number; premio: number; sale: number }
export const TORRES = {
  arquero: { precio: 50, alcance: 92, cadencia: 0.55, dano: 2, area: 0 },
  canon: { precio: 80, alcance: 80, cadencia: 1.5, dano: 4, area: 40 },
};
export function oleadasCastillo(n: number): Enemigo[][] {
  const az = semilla(n * 3313 + 9), olas: Enemigo[][] = [], num = 3 + Math.min(4, Math.floor(n / 5));
  for (let o = 0; o < num; o++) {
    const cuantos = 6 + o * 2 + Math.floor(n / 3), ola: Enemigo[] = [];
    for (let k = 0; k < cuantos; k++) {
      const ogro = o > 0 && az() < 0.12 + n * 0.008;
      const vida = (ogro ? 14 : 4) * (1 + n * 0.12 + o * 0.15);
      ola.push({ tipo: ogro ? "ogro" : "bicho", vida: Math.round(vida), vel: ogro ? 26 : 40 + Math.min(20, n), premio: ogro ? 15 : 5, sale: k * (ogro ? 1.4 : 0.8) });
    }
    olas.push(ola);
  }
  return olas;
}
export const oroInicial = (n: number) => 140 + Math.min(60, n * 4);

// =============================================================== CAFETERÍA
export const PRODUCTOS = ["cafe", "tarta", "bocata", "zumo"] as const;
export type Producto = (typeof PRODUCTOS)[number];
export interface NivelCafe { clientes: number; paciencia: number; productos: Producto[]; maxPedido: number; objetivo: number; cada: number }
export function nivelCafe(n: number): NivelCafe {
  const productos = PRODUCTOS.slice(0, Math.min(4, 2 + Math.floor(n / 3))) as Producto[];
  const clientes = 6 + Math.min(14, n);
  return { clientes, paciencia: Math.max(9, 20 - n * 0.3), productos, maxPedido: Math.min(3, 1 + Math.floor(n / 4)), objetivo: Math.ceil(clientes * Math.min(0.85, 0.6 + n * 0.01)), cada: Math.max(2.2, 5 - n * 0.08) };
}
export function pedido(nv: NivelCafe, az: Azar): Producto[] {
  const k = 1 + Math.floor(az() * nv.maxPedido);
  return Array.from({ length: k }, () => nv.productos[Math.floor(az() * nv.productos.length)]);
}
/** Entregar un producto: lo quita del pedido si lo lleva. Devuelve si encajaba. */
export function servir(p: Producto[], que: Producto): boolean { const i = p.indexOf(que); if (i < 0) return false; p.splice(i, 1); return true; }
export const propina = (pacienciaQueda: number) => (pacienciaQueda > 0.66 ? 3 : pacienciaQueda > 0.33 ? 2 : 1);

// =============================================================== ASTEROIDES
export interface Roca { x: number; y: number; vx: number; vy: number; r: number; giro: number; ang: number }
export const TAM_ROCA = [0, 14, 24, 38];
export function nivelAsteroides(n: number): Roca[] {
  const az = semilla(n * 2477 + 1), rocas: Roca[] = [], cuantas = Math.min(8, 2 + Math.floor(n / 3));
  for (let k = 0; k < cuantas; k++) {
    let x = 0, y = 0;
    do { x = az() * 360; y = 100 + az() * 500; } while (Math.hypot(x - 180, y - 400) < 140);
    const a = az() * Math.PI * 2, v = 30 + az() * (20 + n * 2);
    rocas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3, giro: (az() - 0.5) * 2, ang: 0 });
  }
  return rocas;
}
/** Una roca alcanzada: las grandes se parten en dos más pequeñas que salen hacia lados opuestos. */
export function partir(r: Roca, az: Azar = Math.random): Roca[] {
  if (r.r <= 1) return [];
  const a = Math.atan2(r.vy, r.vx) + Math.PI / 2, v = Math.hypot(r.vx, r.vy) * 1.3 + 15;
  return [1, -1].map((s) => ({ x: r.x, y: r.y, vx: Math.cos(a) * v * s + r.vx * 0.3, vy: Math.sin(a) * v * s + r.vy * 0.3, r: r.r - 1, giro: (az() - 0.5) * 3, ang: 0 }));
}
export const puntosRoca = (r: number) => [0, 20, 10, 5][r];
/** Envuelve una posición en el campo (lo que sale por un lado entra por el otro). */
export function envolver(o: { x: number; y: number }, ancho = 360, alto = 640, arriba = 90): void {
  if (o.x < -20) o.x += ancho + 40; if (o.x > ancho + 20) o.x -= ancho + 40;
  if (o.y < arriba - 20) o.y += alto - arriba + 40; if (o.y > alto + 20) o.y -= alto - arriba + 40;
}

// =============================================================== ANAGRAMAS
export interface BaseAnagrama { base: string; palabras: string[] }
export function puedeFormar(base: string, p: string): boolean {
  const cuenta: Record<string, number> = {};
  for (const ch of base) cuenta[ch] = (cuenta[ch] ?? 0) + 1;
  for (const ch of p) { if (!cuenta[ch]) return false; cuenta[ch]--; }
  return true;
}
export function baseDe(n: number, lista: BaseAnagrama[]): BaseAnagrama {
  // Niveles en orden de longitud; después de recorrer la lista se baraja con el número de nivel
  if (n <= lista.length) return lista[n - 1];
  return lista[Math.floor(semilla(n * 911)() * lista.length)];
}
/** Palabras que hay que encontrar: más con el nivel, nunca más de las que existen. */
export const objetivoAnagrama = (n: number, total: number) => Math.min(total, 4 + Math.floor(n / 4), 12);
export function barajar(letras: string, az: Azar): string[] {
  const a = [...letras];
  for (let k = 0; k < 20; k++) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (a.join("") !== letras) break; }
  return a;
}

// =============================================================== TIRA LATAS
export interface Lata { x: number; y: number; vx: number; vy: number; ang: number; va: number; despierta: boolean; caida: boolean; soporte: number[] }
export const LATA = { w: 34, h: 46 }, ESTANTE = { x0: 60, x1: 300, y: 430 };
/** Pirámides y torres sobre el estante; cada lata sabe en qué latas se apoya. */
export function nivelLatas(n: number): { latas: Lata[]; tiros: number } {
  const forma = [[3, 2, 1], [4, 3, 2, 1], [2, 2, 2], [3, 3, 2, 1], [5, 4, 3], [1, 1, 1, 1], [4, 4, 3, 2, 1]][(n - 1) % 7];
  const latas: Lata[] = [];
  let anterior: number[] = [];
  forma.forEach((cuantas, fila) => {
    const y = ESTANTE.y - LATA.h / 2 - fila * LATA.h, x0 = 180 - ((cuantas - 1) * (LATA.w + 2)) / 2, esta: number[] = [];
    for (let k = 0; k < cuantas; k++) {
      const x = x0 + k * (LATA.w + 2);
      const soporte = anterior.filter((j) => Math.abs(latas[j].x - x) < LATA.w);
      esta.push(latas.length);
      latas.push({ x, y, vx: 0, vy: 0, ang: 0, va: 0, despierta: false, caida: false, soporte });
    }
    anterior = esta;
  });
  const tiros = Math.max(2, Math.ceil(latas.length / 3) + (n <= 5 ? 1 : 0));
  return { latas, tiros };
}
export const GRAV_L = 1400;
/** Un paso de física: las latas dormidas no se mueven hasta que pierden su apoyo o algo las golpea. */
export function pasoLatas(latas: Lata[], dt: number): void {
  for (const l of latas) if (!l.despierta && l.soporte.some((j) => latas[j].despierta)) { l.despierta = true; l.va = (Math.random() - 0.5) * 3; }
  for (const l of latas) {
    if (!l.despierta) continue;
    l.vy += GRAV_L * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.ang += l.va * dt;
    const sobreEstante = l.x > ESTANTE.x0 && l.x < ESTANTE.x1;
    if (sobreEstante && l.y > ESTANTE.y - LATA.h / 2 && l.y < ESTANTE.y + 10 && l.vy > 0) { l.y = ESTANTE.y - LATA.h / 2; l.vy *= -0.25; l.vx *= 0.8; l.va *= 0.7; }
    if (!sobreEstante || l.y > ESTANTE.y + 10) l.caida = true;
  }
  // Choques entre latas despiertas y dormidas (como círculos): despiertan y se empujan
  for (let i = 0; i < latas.length; i++) for (let j = i + 1; j < latas.length; j++) {
    const a = latas[i], b = latas[j];
    if (!a.despierta && !b.despierta) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = LATA.w * 0.95;
    if (d >= min || d === 0) continue;
    const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel > 0) { b.vx += rel * nx * 0.8; b.vy += rel * ny * 0.8; a.vx -= rel * nx * 0.5; a.vy -= rel * ny * 0.5; }
    const emp = (min - d) / 2; a.x -= nx * emp; a.y -= ny * emp; b.x += nx * emp; b.y += ny * emp;
    a.despierta = b.despierta = true;
  }
}
/** La bola golpea una lata: la despierta y le pasa su impulso. Devuelve si golpeó. */
export function golpeBola(latas: Lata[], bx: number, by: number, vx: number, vy: number, r = 12): boolean {
  let tocada = false;
  for (const l of latas) {
    if (l.caida) continue;
    if (Math.abs(bx - l.x) < LATA.w / 2 + r && Math.abs(by - l.y) < LATA.h / 2 + r) {
      l.despierta = true; l.vx += vx * 0.6; l.vy += vy * 0.4 - 120; l.va += (bx < l.x ? 1 : -1) * 6 + vx * 0.01; tocada = true;
    }
  }
  return tocada;
}
/** Cuenta como derribada toda lata que se ha movido de su sitio. */
export const latasEnPie = (latas: Lata[]) => latas.filter((l) => !l.despierta).length;
