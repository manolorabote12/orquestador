// Lógica pura del lote 7: Ahorcado (globo), Simón, Pinball, Bolos y Billar. Mundo de 360 × 640.

import { TEMAS } from "./lote5-logica";
export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

// =============================================================== AHORCADO (el globo que baja)
export interface Ahorcado { palabra: string; tema: string; fallosMax: number }
export function nivelAhorcado(n: number, reintento = 0): Ahorcado {
  const az = semilla(n * 8117 + reintento * 131 + 5), tema = TEMAS[(n + reintento) % TEMAS.length];
  const min = n <= 5 ? 3 : n <= 15 ? 5 : 6, max = n <= 5 ? 5 : n <= 15 ? 7 : 12;
  const vale = tema.palabras.filter((p) => p.length >= min && p.length <= max);
  const lista = vale.length ? vale : tema.palabras;
  return { palabra: lista[Math.floor(az() * lista.length)], tema: tema.nombre, fallosMax: n <= 10 ? 7 : 6 };
}
export const ABC = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
export const adivinada = (p: string, dichas: Set<string>) => [...p].every((l) => dichas.has(l));
export const fallos = (p: string, dichas: Set<string>) => [...dichas].filter((l) => !p.includes(l)).length;
export const estrellasAhorcado = (f: number) => (f <= 1 ? 3 : f <= 3 ? 2 : 1);

// =============================================================== SIMÓN
export function nivelSimon(n: number): { secuencia: number[]; meta: number; velocidad: number } {
  const az = semilla(n * 4409 + 2), meta = Math.min(20, 3 + n), secuencia: number[] = [];
  for (let k = 0; k < meta; k++) secuencia.push(Math.floor(az() * 4));
  return { secuencia, meta, velocidad: Math.max(0.28, 0.62 - n * 0.012) };
}

// =============================================================== FÍSICA COMÚN DE BOLAS
export interface Bola { x: number; y: number; vx: number; vy: number; r: number; m: number; fuera?: boolean; id: number }
/** Choque elástico entre dos bolas (con un poco de pérdida). Devuelve la fuerza del golpe. */
export function choqueBolas(a: Bola, b: Bola, rest = 0.95): number {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
  if (d >= min || d === 0) return 0;
  const nx = dx / d, ny = dy / d, solape = min - d, tot = a.m + b.m;
  a.x -= nx * solape * (b.m / tot); a.y -= ny * solape * (b.m / tot); b.x += nx * solape * (a.m / tot); b.y += ny * solape * (a.m / tot);
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rv > 0) return 0;
  const j = (-(1 + rest) * rv) / (1 / a.m + 1 / b.m);
  a.vx -= (j / a.m) * nx; a.vy -= (j / a.m) * ny; b.vx += (j / b.m) * nx; b.vy += (j / b.m) * ny;
  return -rv;
}
/** Rebote contra un segmento (muro). Devuelve la velocidad con que pegó (0 si no tocó). */
export function choqueMuro(b: Bola, x1: number, y1: number, x2: number, y2: number, rest = 0.8, vmx = 0, vmy = 0): number {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / l));
  const px = x1 + t * dx, py = y1 + t * dy, ex = b.x - px, ey = b.y - py, d = Math.hypot(ex, ey);
  if (d >= b.r || d === 0) return 0;
  const nx = ex / d, ny = ey / d;
  b.x = px + nx * b.r; b.y = py + ny * b.r;
  const rvx = b.vx - vmx, rvy = b.vy - vmy, dot = rvx * nx + rvy * ny;
  if (dot >= 0) return 0;
  b.vx -= (1 + rest) * dot * nx; b.vy -= (1 + rest) * dot * ny;
  return -dot;
}

// =============================================================== PINBALL
export interface Flipper { px: number; py: number; largo: number; reposo: number; arriba: number; ang: number; vang: number; izq: boolean; pulsado: boolean }
export interface Tope { x: number; y: number; r: number; puntos: number; golpe: number }
export interface Pinball { bola: Bola; flippers: Flipper[]; topes: Tope[]; muros: number[][]; puntos: number; bolas: number; objetivo: number; lanzando: boolean; dianas: { x: number; y: number; w: number; caida: boolean }[]; multiplicador: number }
export const GRAV_P = 820;
export function nivelPinball(n: number): Pinball {
  const muros = [
    [20, 640, 20, 120], [20, 120, 80, 50], [80, 50, 280, 50], [280, 50, 340, 120], [340, 120, 340, 640], // caja
    [20, 470, 112, 548], [340, 470, 248, 548], // embudo hacia los flippers
    [70, 380, 70, 440], [70, 440, 120, 480], [290, 380, 290, 440], [290, 440, 240, 480], // tirachinas
  ];
  const topes: Tope[] = [{ x: 130, y: 170, r: 22, puntos: 100, golpe: 0 }, { x: 230, y: 170, r: 22, puntos: 100, golpe: 0 }, { x: 180, y: 250, r: 24, puntos: 150, golpe: 0 }];
  if (n >= 5) topes.push({ x: 100, y: 290, r: 16, puntos: 200, golpe: 0 });
  if (n >= 9) topes.push({ x: 260, y: 290, r: 16, puntos: 200, golpe: 0 });
  const dianas = [0, 1, 2, 3].map((k) => ({ x: 115 + k * 40, y: 92, w: 30, caida: false }));
  const fl = (izq: boolean): Flipper => ({ px: izq ? 112 : 248, py: 548, largo: 58, reposo: izq ? 0.5 : Math.PI - 0.5, arriba: izq ? -0.45 : Math.PI + 0.45, ang: izq ? 0.5 : Math.PI - 0.5, vang: 0, izq, pulsado: false });
  return { bola: { x: 180, y: 520, vx: 0, vy: 0, r: 9, m: 1, id: 0 }, flippers: [fl(true), fl(false)], topes, muros, puntos: 0, bolas: 3, objetivo: 2500 + n * 900, lanzando: true, dianas, multiplicador: 1 };
}
export function lanzarPinball(p: Pinball, az: Azar): void {
  p.lanzando = false; p.bola.x = 180; p.bola.y = 330; p.bola.vx = (az() - 0.5) * 260; p.bola.vy = -620;
}
export type EventoPinball = { tipo: "tope" | "muro" | "flipper" | "diana" | "todas" | "perdida"; x: number; y: number; puntos?: number };
export function pasoPinball(p: Pinball, dt: number): EventoPinball[] {
  const ev: EventoPinball[] = [];
  const pasos = Math.ceil(dt / 0.003);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos, b = p.bola;
    // Flippers: giran rápido hacia arriba al pulsar y vuelven solos
    for (const f of p.flippers) {
      const meta = f.pulsado ? f.arriba : f.reposo, antes = f.ang, vel = 28;
      const dir = Math.sign(meta - f.ang);
      f.ang += dir * Math.min(Math.abs(meta - f.ang), vel * d);
      f.vang = (f.ang - antes) / d;
    }
    if (p.lanzando) continue;
    b.vy += GRAV_P * d; b.x += b.vx * d; b.y += b.vy * d;
    const v = Math.hypot(b.vx, b.vy); if (v > 1400) { b.vx *= 1400 / v; b.vy *= 1400 / v; }
    for (const m of p.muros) if (choqueMuro(b, m[0], m[1], m[2], m[3], m[1] > 370 && m[1] < 450 ? 1.25 : 0.6) > 120) ev.push({ tipo: "muro", x: b.x, y: b.y });
    for (const t of p.topes) {
      const dx = b.x - t.x, dy = b.y - t.y, dd = Math.hypot(dx, dy);
      if (dd < t.r + b.r && dd > 0) {
        const nx = dx / dd, ny = dy / dd; b.x = t.x + nx * (t.r + b.r); b.y = t.y + ny * (t.r + b.r);
        const dot = b.vx * nx + b.vy * ny; b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
        b.vx += nx * 280; b.vy += ny * 280; // el tope empuja
        t.golpe = 1; const pts = t.puntos * p.multiplicador; p.puntos += pts; ev.push({ tipo: "tope", x: t.x, y: t.y, puntos: pts });
      }
    }
    for (const di of p.dianas) {
      if (di.caida) continue;
      if (Math.abs(b.x - di.x - di.w / 2) < di.w / 2 + b.r && Math.abs(b.y - di.y) < b.r + 6) {
        di.caida = true; b.vy = Math.abs(b.vy) + 50; p.puntos += 250 * p.multiplicador; ev.push({ tipo: "diana", x: b.x, y: b.y, puntos: 250 * p.multiplicador });
        if (p.dianas.every((x) => x.caida)) { p.multiplicador++; p.dianas.forEach((x) => (x.caida = false)); ev.push({ tipo: "todas", x: 180, y: 120 }); }
      }
    }
    for (const f of p.flippers) {
      const ex = f.px + Math.cos(f.ang) * f.largo, ey = f.py + Math.sin(f.ang) * f.largo;
      // Velocidad de la superficie del flipper en el punto de contacto
      const t = Math.max(0, Math.min(1, ((b.x - f.px) * (ex - f.px) + (b.y - f.py) * (ey - f.py)) / (f.largo * f.largo))), r = t * f.largo;
      const vmx = -Math.sin(f.ang) * f.vang * r, vmy = Math.cos(f.ang) * f.vang * r;
      if (choqueMuro({ ...b, r: b.r + 5 } as Bola, f.px, f.py, ex, ey) > 0) {
        const bb = { ...b, r: b.r + 5 };
        const g = choqueMuro(bb as Bola, f.px, f.py, ex, ey, 0.4, vmx, vmy);
        b.x = bb.x; b.y = bb.y; b.vx = bb.vx; b.vy = bb.vy;
        if (g > 200 || Math.abs(f.vang) > 1) ev.push({ tipo: "flipper", x: b.x, y: b.y });
      }
    }
    if (b.y > 660) {
      p.bolas--; ev.push({ tipo: "perdida", x: b.x, y: 640 });
      p.lanzando = true; b.vx = 0; b.vy = 0; b.x = 180; b.y = 520; p.multiplicador = 1;
      break;
    }
  }
  for (const t of p.topes) t.golpe = Math.max(0, t.golpe - dt * 5);
  return ev;
}

// =============================================================== BOLOS
export const PISTA = { x: 110, w: 140, y0: 40, y1: 600 };
export function bolosIniciales(): Bola[] {
  const r = 9, sep = 26, bolos: Bola[] = [];
  let id = 1;
  for (let fila = 0; fila < 4; fila++) for (let k = 0; k <= fila; k++) bolos.push({ x: 180 + (k - fila / 2) * sep, y: 150 - fila * sep * 0.87, vx: 0, vy: 0, r, m: 0.6, id: id++ });
  return bolos;
}
export interface Tirada { bola: Bola; efecto: number; bolos: Bola[]; caidos: Set<number>; t: number }
export function tirar(bolos: Bola[], x: number, vx: number, vy: number, efecto: number): Tirada {
  return { bola: { x, y: 560, vx, vy, r: 14, m: 3, id: 0 }, efecto, bolos, caidos: new Set(), t: 0 };
}
/** Avanza la tirada; un bolo que se mueve deprisa o sale de su sitio cuenta como caído. Devuelve true al terminar. */
export function pasoBolos(tr: Tirada, dt: number): { fin: boolean; golpes: number } {
  let golpes = 0;
  const pasos = Math.ceil(dt / 0.004);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos;
    tr.t += d;
    const b = tr.bola;
    if (!b.fuera) {
      b.vx += tr.efecto * d * 60; // efecto: la bola se curva
      b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < PISTA.x + b.r || b.x > PISTA.x + PISTA.w - b.r) { b.fuera = true; } // al canal
    } else b.y += b.vy * d;
    for (const p of tr.bolos) {
      if (p.fuera) continue;
      p.x += p.vx * d; p.y += p.vy * d; p.vx *= 1 - 1.2 * d; p.vy *= 1 - 1.2 * d;
      if (!b.fuera && choqueBolas(b, p, 0.6) > 0) golpes++;
      if (Math.hypot(p.vx, p.vy) > 35 || p.x < PISTA.x - 4 || p.x > PISTA.x + PISTA.w + 4 || p.y < PISTA.y0) tr.caidos.add(p.id);
      if (p.x < PISTA.x - 20 || p.x > PISTA.x + PISTA.w + 20 || p.y < PISTA.y0 - 30) p.fuera = true;
    }
    for (let i = 0; i < tr.bolos.length; i++) for (let j = i + 1; j < tr.bolos.length; j++) if (!tr.bolos[i].fuera && !tr.bolos[j].fuera && choqueBolas(tr.bolos[i], tr.bolos[j], 0.7) > 0) golpes++;
  }
  const quietos = tr.bolos.every((p) => p.fuera || Math.hypot(p.vx, p.vy) < 6);
  return { fin: (tr.bola.y < PISTA.y0 - 40 || tr.t > 6) && quietos, golpes };
}
export interface NivelBolos { tiradas: number; objetivo: number }
/** Cada nivel son 3 cuadros (6 tiradas, más si haces pleno); hay que sumar el objetivo. */
export const nivelBolos = (n: number): NivelBolos => ({ tiradas: 3, objetivo: Math.min(50, 12 + n * 3) }); // 50 se puede sin plenos en todos
export function puntuarCuadros(tiros: number[][]): number {
  // Puntuación clásica: pleno (10 en la 1.ª) suma las 2 siguientes; semipleno, la siguiente
  const todas = tiros.flat();
  let total = 0, i = 0;
  for (const cuadro of tiros) {
    const a = cuadro[0] ?? 0, b = cuadro[1] ?? 0;
    if (a === 10) total += 10 + (todas[i + 1] ?? 0) + (todas[i + 2] ?? 0);
    else if (a + b === 10) total += 10 + (todas[i + 2] ?? 0);
    else total += a + b;
    i += cuadro.length;
  }
  return total;
}

// =============================================================== BILLAR
export const MESA = { x: 30, y: 115, w: 300, h: 420 }, R_BILLAR = 9; // misma proporción que el paño del dibujo de la mesa
export const TRONERAS: [number, number][] = [[MESA.x, MESA.y], [MESA.x + MESA.w, MESA.y], [MESA.x, MESA.y + MESA.h / 2], [MESA.x + MESA.w, MESA.y + MESA.h / 2], [MESA.x, MESA.y + MESA.h], [MESA.x + MESA.w, MESA.y + MESA.h]];
export interface Billar { bolas: Bola[]; objetivo: number; tiros: number }
export function nivelBillar(n: number): Billar {
  const az = semilla(n * 7019 + 1), cuantas = Math.min(10, 2 + Math.floor(n / 2)), bolas: Bola[] = [{ x: 180, y: 480, vx: 0, vy: 0, r: R_BILLAR, m: 1, id: 0 }];
  // En triángulo en los niveles pares; repartidas por la mesa en los impares
  if (n % 2 === 0) {
    let id = 1;
    for (let f = 0; f < 5 && id <= cuantas; f++) for (let k = 0; k <= f && id <= cuantas; k++) bolas.push({ x: 180 + (k - f / 2) * (R_BILLAR * 2 + 1), y: 230 - f * R_BILLAR * 1.75, vx: 0, vy: 0, r: R_BILLAR, m: 1, id: id++ });
  } else {
    for (let id = 1; id <= cuantas; id++) {
      for (let k = 0; k < 200; k++) {
        const x = MESA.x + 40 + az() * (MESA.w - 80), y = MESA.y + 50 + az() * (MESA.h * 0.55);
        if (bolas.every((b) => Math.hypot(b.x - x, b.y - y) > 3 * R_BILLAR) && TRONERAS.every(([tx, ty]) => Math.hypot(tx - x, ty - y) > 40)) { bolas.push({ x, y, vx: 0, vy: 0, r: R_BILLAR, m: 1, id }); break; }
      }
    }
  }
  return { bolas, objetivo: bolas.length - 1, tiros: bolas.length - 1 + Math.max(2, 6 - Math.floor(n / 5)) };
}
export function pasoBillar(b: Billar, dt: number): { metidas: number[]; choques: number; bandas: number } {
  const metidas: number[] = [];
  let choques = 0, bandas = 0;
  const pasos = Math.ceil(dt / 0.003);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos;
    for (const x of b.bolas) {
      if (x.fuera) continue;
      const v = Math.hypot(x.vx, x.vy);
      if (v > 0) { const nv = Math.max(0, v - 140 * d); x.vx *= nv / v; x.vy *= nv / v; }
      x.x += x.vx * d; x.y += x.vy * d;
      // Troneras: si el centro entra en la boca, se mete
      if (TRONERAS.some(([tx, ty]) => Math.hypot(tx - x.x, ty - x.y) < 17)) { x.fuera = true; x.vx = x.vy = 0; metidas.push(x.id); continue; }
      if (x.x < MESA.x + x.r) { x.x = MESA.x + x.r; x.vx = Math.abs(x.vx) * 0.8; bandas++; }
      if (x.x > MESA.x + MESA.w - x.r) { x.x = MESA.x + MESA.w - x.r; x.vx = -Math.abs(x.vx) * 0.8; bandas++; }
      if (x.y < MESA.y + x.r) { x.y = MESA.y + x.r; x.vy = Math.abs(x.vy) * 0.8; bandas++; }
      if (x.y > MESA.y + MESA.h - x.r) { x.y = MESA.y + MESA.h - x.r; x.vy = -Math.abs(x.vy) * 0.8; bandas++; }
    }
    for (let i = 0; i < b.bolas.length; i++) for (let j = i + 1; j < b.bolas.length; j++) if (!b.bolas[i].fuera && !b.bolas[j].fuera && choqueBolas(b.bolas[i], b.bolas[j], 0.96) > 30) choques++;
  }
  return { metidas, choques, bandas };
}
export const quietas = (b: Billar) => b.bolas.every((x) => x.fuera || Math.hypot(x.vx, x.vy) < 3);
export const estrellasBillar = (sobran: number) => (sobran >= 3 ? 3 : sobran >= 1 ? 2 : 1);
