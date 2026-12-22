// Lógica pura del lote 8 (deportes): Hockey de Aire, Ping-Pong, Baloncesto, Penaltis y Tiro al Blanco.
// Mundo de 360 × 640, igual que los demás arcade.

import type { Bola } from "./lote7-logica";
export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

// =============================================================== HOCKEY DE AIRE
export const PISTA_H = { x0: 34, x1: 326, y0: 96, y1: 604, porteria: 110 };
export interface Hockey { disco: Bola; yo: Bola; cpu: Bola; goles: [number, number]; meta: number; velCpu: number; saque: number }
export function nivelHockey(n: number): Hockey {
  return {
    disco: { x: 180, y: 350, vx: 0, vy: 0, r: 14, m: 1, id: 0 },
    yo: { x: 180, y: 540, vx: 0, vy: 0, r: 24, m: 6, id: 1 }, cpu: { x: 180, y: 160, vx: 0, vy: 0, r: 24, m: 6, id: 2 },
    goles: [0, 0], meta: n <= 5 ? 3 : n <= 15 ? 5 : 7, velCpu: Math.min(520, 190 + n * 14), saque: 0.8,
  };
}
/** Mueve un mazo hacia un punto con velocidad máxima (y guarda su velocidad para empujar el disco). */
function moverMazo(m: Bola, tx: number, ty: number, vmax: number, dt: number, mitadArriba: boolean): void {
  const cy = mitadArriba ? Math.min(ty, 350 - m.r) : Math.max(ty, 350 + m.r);
  const x = Math.max(PISTA_H.x0 + m.r, Math.min(PISTA_H.x1 - m.r, tx)), y = Math.max(PISTA_H.y0 + m.r, Math.min(PISTA_H.y1 - m.r, cy));
  const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy), paso = Math.min(d, vmax * dt);
  const nx = d ? m.x + (dx / d) * paso : m.x, ny = d ? m.y + (dy / d) * paso : m.y;
  m.vx = (nx - m.x) / dt; m.vy = (ny - m.y) / dt; m.x = nx; m.y = ny;
}
export type EventoHockey = "" | "golpe" | "banda" | "gol_yo" | "gol_cpu";
export function pasoHockey(h: Hockey, dt: number, dedo: { x: number; y: number } | null, az: Azar): EventoHockey[] {
  const ev: EventoHockey[] = [];
  if (h.saque > 0) { h.saque -= dt; if (dedo) moverMazo(h.yo, dedo.x, dedo.y, 3000, dt, false); return ev; }
  const pasos = Math.ceil(dt / 0.004);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos, k = h.disco;
    if (dedo) moverMazo(h.yo, dedo.x, dedo.y, 3000, d, false); else { h.yo.vx = 0; h.yo.vy = 0; }
    // La máquina: si el disco está en su campo y por delante, va a por él; si no, vuelve a tapar la portería
    const ataca = k.y < 350 && k.y > h.cpu.y - 10;
    const tx = ataca ? k.x + (az() - 0.5) * 6 : 180 + (k.x - 180) * 0.4, ty = ataca ? k.y - 8 : 150;
    moverMazo(h.cpu, tx, ty, h.velCpu, d, true);
    k.x += k.vx * d; k.y += k.vy * d;
    const v = Math.hypot(k.vx, k.vy); if (v > 0) { const nv = Math.max(0, v - 30 * d); k.vx *= nv / v; k.vy *= nv / v; }
    if (v > 1300) { k.vx *= 1300 / v; k.vy *= 1300 / v; }
    for (const m of [h.yo, h.cpu]) {
      // El mazo empuja: choque con el mazo como si fuera muy pesado y se moviera
      const dx = k.x - m.x, dy = k.y - m.y, dd = Math.hypot(dx, dy);
      if (dd < k.r + m.r && dd > 0) {
        const nx = dx / dd, ny = dy / dd; k.x = m.x + nx * (k.r + m.r); k.y = m.y + ny * (k.r + m.r);
        const rv = (k.vx - m.vx) * nx + (k.vy - m.vy) * ny;
        if (rv < 0) { k.vx -= 1.9 * rv * nx; k.vy -= 1.9 * rv * ny; ev.push("golpe"); }
      }
    }
    const enHueco = Math.abs(k.x - 180) < PISTA_H.porteria / 2;
    if (k.x < PISTA_H.x0 + k.r) { k.x = PISTA_H.x0 + k.r; k.vx = Math.abs(k.vx) * 0.9; ev.push("banda"); }
    if (k.x > PISTA_H.x1 - k.r) { k.x = PISTA_H.x1 - k.r; k.vx = -Math.abs(k.vx) * 0.9; ev.push("banda"); }
    if (k.y < PISTA_H.y0 + k.r && !enHueco) { k.y = PISTA_H.y0 + k.r; k.vy = Math.abs(k.vy) * 0.9; ev.push("banda"); }
    if (k.y > PISTA_H.y1 - k.r && !enHueco) { k.y = PISTA_H.y1 - k.r; k.vy = -Math.abs(k.vy) * 0.9; ev.push("banda"); }
    if (k.y < PISTA_H.y0 - 10) { h.goles[0]++; ev.push("gol_yo"); sacar(h, false); break; }
    if (k.y > PISTA_H.y1 + 10) { h.goles[1]++; ev.push("gol_cpu"); sacar(h, true); break; }
  }
  return ev;
}
/** Tras un gol, el disco vuelve al centro del campo de quien lo recibió. */
function sacar(h: Hockey, paraMi: boolean): void {
  h.disco.x = 180; h.disco.y = paraMi ? 420 : 280; h.disco.vx = 0; h.disco.vy = 0; h.saque = 0.9;
  h.cpu.x = 180; h.cpu.y = 150;
}

// =============================================================== PING-PONG
export interface PingPong { x: number; y: number; vx: number; vy: number; yo: number; cpu: number; puntos: [number, number]; meta: number; velCpu: number; golpes: number; saque: number; errorCpu: number }
export const PALA_W = 64, MESA_P = { x0: 50, x1: 310, y0: 110, y1: 590 };
export function nivelPingPong(n: number): PingPong {
  return { x: 180, y: 350, vx: 0, vy: 0, yo: 180, cpu: 180, puntos: [0, 0], meta: n <= 6 ? 5 : 7, velCpu: Math.min(420, 170 + n * 10), golpes: 0, saque: 0.8, errorCpu: 0 };
}
export function sacarPP(p: PingPong, haciaYo: boolean, az: Azar): void {
  p.x = 180; p.y = 350; p.vx = (az() - 0.5) * 160; p.vy = haciaYo ? 260 : -260; p.golpes = 0; p.saque = 0.7; p.errorCpu = (az() - 0.5) * 40;
}
export type EventoPP = "" | "pala" | "mesa" | "punto_yo" | "punto_cpu";
export function pasoPingPong(p: PingPong, dt: number, dedoX: number | null, az: Azar): EventoPP[] {
  const ev: EventoPP[] = [];
  if (dedoX !== null) p.yo += (Math.max(MESA_P.x0, Math.min(MESA_P.x1, dedoX)) - p.yo) * Math.min(1, dt * 30);
  if (p.saque > 0) { p.saque -= dt; return ev; }
  // La máquina sigue la bola con un error que cambia en cada golpe
  const meta = p.vy < 0 ? p.x + p.errorCpu : 180, d = meta - p.cpu;
  p.cpu += Math.sign(d) * Math.min(Math.abs(d), p.velCpu * dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (p.x < MESA_P.x0 - 30 || p.x > MESA_P.x1 + 30) p.vx = -p.vx; // fuera de la mesa por los lados rebota en la valla
  const golpe = (palaX: number, haciaArriba: boolean) => {
    const k = Math.max(-1, Math.min(1, (p.x - palaX) / (PALA_W / 2)));
    const vel = Math.min(760, Math.hypot(p.vx, p.vy) * 1.06 + 12);
    const ang = k * 0.9;
    p.vx = Math.sin(ang) * vel; p.vy = (haciaArriba ? -1 : 1) * Math.cos(ang) * vel; p.golpes++;
  };
  if (p.vy > 0 && p.y > MESA_P.y1 - 10 && p.y < MESA_P.y1 + 14 && Math.abs(p.x - p.yo) < PALA_W / 2 + 8) { golpe(p.yo, true); ev.push("pala"); }
  if (p.vy < 0 && p.y < MESA_P.y0 + 10 && p.y > MESA_P.y0 - 14 && Math.abs(p.x - p.cpu) < PALA_W / 2 + 8) { golpe(p.cpu, false); p.errorCpu = (az() - 0.5) * (80 - Math.min(60, p.velCpu / 8)); ev.push("pala"); }
  if (p.y > MESA_P.y1 + 50) { p.puntos[1]++; ev.push("punto_cpu"); sacarPP(p, false, az); }
  if (p.y < MESA_P.y0 - 50) { p.puntos[0]++; ev.push("punto_yo"); sacarPP(p, true, az); }
  return ev;
}

// =============================================================== BALONCESTO
export const ARO = { r: 28, y: 230 }, GRAV_B = 1500, BALON_R = 16;
export interface Baloncesto { x: number; y: number; vx: number; vy: number; enJuego: boolean; aroX: number; tiros: number; canastas: number; objetivo: number; mueve: number; tocoAro: boolean; arriba: boolean; t: number }
export function nivelBaloncesto(n: number): Baloncesto {
  return { x: 180, y: 560, vx: 0, vy: 0, enJuego: false, aroX: 180, tiros: Math.max(6, 10 - Math.floor(n / 5)), canastas: 0, objetivo: Math.min(8, 4 + Math.floor(n / 4)), mueve: n >= 5 ? Math.min(110, (n - 4) * 8) : 0, tocoAro: false, arriba: false, t: 0 };
}
export function tirarBalon(b: Baloncesto, vx: number, vy: number): void { b.enJuego = true; b.vx = vx; b.vy = vy; b.tocoAro = false; b.arriba = false; b.tiros--; }
/** Devuelve "canasta" (limpia o tocando aro), "fallo" cuando el balón se va, o "aro" al tocarlo. */
export function pasoBaloncesto(b: Baloncesto, dt: number): ("" | "canasta" | "limpia" | "fallo" | "aro" | "tablero")[] {
  b.t += dt;
  b.aroX = 180 + Math.sin(b.t * 1.2) * b.mueve;
  const ev: ("" | "canasta" | "limpia" | "fallo" | "aro" | "tablero")[] = [];
  if (!b.enJuego) return ev;
  const pasos = Math.ceil(dt / 0.004);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos, yAntes = b.y;
    b.vy += GRAV_B * d; b.x += b.vx * d; b.y += b.vy * d;
    if (b.y < ARO.y - 20) b.arriba = true;
    // Los dos extremos del aro son bolitas duras; el tablero, una pared detrás (por encima del aro)
    for (const lado of [-1, 1]) {
      const px = b.aroX + lado * ARO.r, dx = b.x - px, dy = b.y - ARO.y, dd = Math.hypot(dx, dy);
      if (dd < BALON_R + 4 && dd > 0) { const nx = dx / dd, ny = dy / dd, dot = b.vx * nx + b.vy * ny; if (dot < 0) { b.vx -= 1.6 * dot * nx; b.vy -= 1.6 * dot * ny; } b.x = px + nx * (BALON_R + 4); b.y = ARO.y + ny * (BALON_R + 4); b.tocoAro = true; ev.push("aro"); }
    }
    if (b.y < ARO.y && b.y > ARO.y - 110 && Math.abs(b.x - (b.aroX)) < 50 && b.vy < 0 && b.y < ARO.y - 90) { b.vy = Math.abs(b.vy) * 0.5; ev.push("tablero"); }
    // Canasta: cruza la línea del aro hacia abajo, entre los dos extremos, viniendo de arriba
    if (b.arriba && yAntes < ARO.y && b.y >= ARO.y && Math.abs(b.x - b.aroX) < ARO.r - BALON_R * 0.4 && b.vy > 0) { b.canastas++; ev.push(b.tocoAro ? "canasta" : "limpia"); }
    if (b.y > 700 || b.x < -40 || b.x > 400) { b.enJuego = false; b.x = 180; b.y = 560; b.vx = b.vy = 0; ev.push("fallo"); break; }
  }
  return ev;
}

// =============================================================== PENALTIS
export interface Penalti { tiros: number; goles: number; objetivo: number; nivel: number }
export const nivelPenaltis = (n: number): Penalti => ({ tiros: 5, goles: 0, objetivo: Math.min(4, 2 + Math.floor(n / 6)), nivel: n });
/** Resuelve un tiro: (x, y) en la portería de -1 a 1 (x izquierda/derecha, y abajo/arriba); fuera si |x|>1 o y>1. */
export function resolverPenalti(p: Penalti, x: number, y: number, fuerza: number, az: Azar): { res: "gol" | "parada" | "poste" | "fuera"; salto: number; alto: number } {
  // El portero elige lado: en niveles bajos adivina poco; luego lee el tiro (y se tira antes si tiras flojo)
  const lee = Math.min(0.75, 0.25 + p.nivel * 0.02) + (fuerza < 0.6 ? 0.15 : 0);
  // Aunque adivine el lado, a las esquinas no llega del todo (se queda corto)
  const adivina = az() < lee;
  const salto = adivina ? Math.max(-1, Math.min(1, x * (0.7 + az() * 0.25))) : (az() - 0.5) * 2;
  const alto = adivina ? y * (0.65 + az() * 0.25) : az() * 0.8;
  if (Math.abs(x) > 1.02 || y > 1.02 || y < -0.1) return { res: "fuera", salto, alto };
  if (Math.abs(x) > 0.94 || y > 0.94) return { res: az() < 0.5 ? "poste" : "gol", salto, alto };
  // Alcance del portero: más corto hacia arriba en las esquinas; un tiro fuerte le deja menos tiempo
  const alcance = Math.max(0.24, 0.5 - fuerza * 0.12 + p.nivel * 0.006) * (1 - 0.3 * Math.max(0, y) * Math.abs(x));
  const dist = Math.hypot(x - salto, (y - alto) * 0.8);
  return { res: dist < alcance ? "parada" : "gol", salto, alto };
}

// =============================================================== TIRO AL BLANCO
export interface Blanco { fila: number; x: number; vel: number; tipo: "pato" | "diana" | "estrella"; vivo: boolean; caida: number; puntos: number }
export interface Tiro { blancos: Blanco[]; balas: number; puntos: number; objetivo: number; tiempo: number; az: Azar; n: number }
export const FILAS_T = [230, 330, 430];
export function nivelTiro(n: number): Tiro {
  const t: Tiro = { blancos: [], balas: 12 + Math.min(8, Math.floor(n / 3)), puntos: 0, objetivo: Math.min(300, 60 + n * 8), tiempo: 30, az: semilla(n * 3391 + 7), n };
  for (let f = 0; f < 3; f++) for (let k = 0; k < 4; k++) t.blancos.push(nuevoBlanco(t, f, k * 110));
  return t;
}
function nuevoBlanco(t: Tiro, fila: number, x: number): Blanco {
  const r = t.az(), tipo = r < 0.08 ? "estrella" : r < 0.35 && fila === 1 ? "diana" : "pato";
  const sentido = fila % 2 ? -1 : 1, vel = sentido * (60 + t.n * 3 + fila * 18) * (tipo === "estrella" ? 1.8 : 1);
  return { fila, x: sentido > 0 ? x - 60 : 420 - x, vel, tipo, vivo: true, caida: 0, puntos: tipo === "estrella" ? 50 : tipo === "diana" ? 20 : 10 };
}
export function pasoTiro(t: Tiro, dt: number): void {
  t.tiempo = Math.max(0, t.tiempo - dt);
  for (const b of t.blancos) {
    b.x += b.vel * dt;
    if (!b.vivo) b.caida = Math.min(1, b.caida + dt * 4);
    // Al salir por un lado vuelve a entrar por el otro (vivo otra vez, a veces cambiado)
    if (b.vel > 0 && b.x > 420) Object.assign(b, nuevoBlanco(t, b.fila, 0), { x: -60 });
    if (b.vel < 0 && b.x < -60) Object.assign(b, nuevoBlanco(t, b.fila, 0), { x: 420 });
  }
}
/** Dispara en (x, y): devuelve el blanco tocado (el de delante) o null. */
export function disparoTiro(t: Tiro, x: number, y: number): Blanco | null {
  if (t.balas <= 0) return null;
  t.balas--;
  const b = t.blancos.find((b) => b.vivo && Math.abs(b.x - x) < 30 && Math.abs(FILAS_T[b.fila] - 20 - y) < 34);
  if (!b) return null;
  b.vivo = false; t.puntos += b.puntos;
  if (b.tipo === "estrella") t.balas += 3; // la estrella da balas
  return b;
}
