// Lógica pura del lote 15: Torre Espiral, Bolas de Nieve, Chapas, Espejos y Atasco.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== TORRE ESPIRAL (la torre «desenrollada» en una tira)
/** Cada piso tiene 12 tramos: 0 hueco, 1 suelo, 2 peligro. */
export interface Piso { y: number; tramos: number[]; roto: boolean }
export const TRAMOS = 12, ANCHO_TRAMO = 60, SEP_PISO = 130;
export function nivelEspiral(n: number): Piso[] {
  const az = semilla(n * 5527 + 3), pisos: Piso[] = [], cuantos = 12 + Math.min(28, n * 2);
  for (let k = 0; k < cuantos; k++) {
    const tramos = Array(TRAMOS).fill(1), hueco = Math.floor(az() * TRAMOS), anchoHueco = k === 0 ? 3 : 2 - (az() < Math.min(0.6, n * 0.03) ? 1 : 0) + 1;
    for (let q = 0; q < anchoHueco; q++) tramos[(hueco + q) % TRAMOS] = 0;
    // Peligros lejos del hueco (nunca pegados a él), más con el nivel
    const peligros = k === 0 ? 0 : Math.min(5, Math.floor(az() * (1 + n / 5)));
    for (let q = 0; q < peligros; q++) { const i = (hueco + anchoHueco + 1 + Math.floor(az() * (TRAMOS - anchoHueco - 2))) % TRAMOS; tramos[i] = 2; }
    pisos.push({ y: 260 + k * SEP_PISO, tramos, roto: false });
  }
  return pisos;
}
/** Tramo bajo la bola (x fija en 180) según cuánto se ha girado la torre. */
export function tramoEn(p: Piso, giro: number, x = 180): number {
  const total = TRAMOS * ANCHO_TRAMO, d = (((x - giro) % total) + total) % total;
  return p.tramos[Math.floor(d / ANCHO_TRAMO)];
}

// =============================================================== BOLAS DE NIEVE
export interface Duelo { suelo: number[]; viento: number; yo: { x: number }; rival: { x: number } }
export const ANCHO_D = 360, GRAV_N = 380, POT_MAX = 440;
export function nivelNieve(n: number): Duelo {
  const az = semilla(n * 1907 + 5), suelo: number[] = [];
  const a1 = 30 + az() * 40, a2 = 20 + az() * 30, f1 = 0.01 + az() * 0.01, f2 = 0.025 + az() * 0.02, ph = az() * 6;
  for (let x = 0; x <= ANCHO_D; x++) suelo.push(470 - a1 * Math.sin(x * f1 + ph) - a2 * Math.sin(x * f2) - (x > 120 && x < 240 ? Math.min(60, n * 4) * Math.sin(((x - 120) / 120) * Math.PI) : 0));
  return { suelo, viento: (az() - 0.5) * Math.min(90, 10 + n * 6), yo: { x: 40 }, rival: { x: 320 } };
}
export const alturaSuelo = (d: Duelo, x: number) => d.suelo[Math.max(0, Math.min(ANCHO_D, Math.round(x)))];
/** Simula un tiro: devuelve dónde cae y si da al objetivo (círculo de radio 18 alrededor del muñeco). */
export function simularTiro(d: Duelo, x0: number, ang: number, pot: number, objetivo: number): { x: number; y: number; acierta: boolean; ruta: { x: number; y: number }[] } {
  let x = x0, y = alturaSuelo(d, x0) - 40, vx = Math.cos(ang) * pot, vy = -Math.sin(ang) * pot; const ruta = [{ x, y }];
  for (let k = 0; k < 600; k++) {
    vx += d.viento * 0.016; vy += GRAV_N * 0.016; x += vx * 0.016; y += vy * 0.016; ruta.push({ x, y });
    if (Math.hypot(x - objetivo, y - (alturaSuelo(d, objetivo) - 24)) < 22) return { x, y, acierta: true, ruta };
    if (x < -40 || x > ANCHO_D + 40 || y > alturaSuelo(d, x)) return { x, y, acierta: false, ruta };
  }
  return { x, y, acierta: false, ruta };
}
/** La máquina busca un buen tiro y luego falla un poco a propósito (menos cuanto más alto el nivel). */
export function iaNieve(d: Duelo, nivel: number, az: Azar = Math.random): { ang: number; pot: number } {
  let mejor = { ang: 2.3, pot: 250 }, md = Infinity;
  for (let a = 1.75; a <= 2.8; a += 0.05) for (let p = 120; p <= 440; p += 8) {
    const r = simularTiro(d, d.rival.x, a, p, d.yo.x), dist = r.acierta ? 0 : Math.abs(r.x - d.yo.x);
    if (dist < md) { md = dist; mejor = { ang: a, pot: p }; }
  }
  const error = Math.max(0.02, 0.18 - nivel * 0.012);
  return { ang: mejor.ang + (az() - 0.5) * error, pot: mejor.pot * (1 + (az() - 0.5) * error) };
}

// =============================================================== CHAPAS
export interface Ficha { x: number; y: number; vx: number; vy: number; r: number; equipo: 0 | 1 | 2 }
export const CAMPO = { x0: 20, y0: 110, x1: 340, y1: 610 }, PORTERIA = 110;
export function inicioChapas(): Ficha[] {
  const c = (x: number, y: number, e: 0 | 1 | 2, r = 20): Ficha => ({ x, y, vx: 0, vy: 0, r, equipo: e });
  return [c(180, 360, 0, 11), c(110, 520, 1), c(250, 520, 1), c(180, 450, 1), c(110, 200, 2), c(250, 200, 2), c(180, 270, 2)];
}
/** Un paso de física: rozamiento, rebote en las bandas (salvo la boca de gol) y choques entre fichas. Devuelve "gol1"/"gol2" si entra. */
export function pasoChapas(fs: Ficha[], dt: number): "" | "gol1" | "gol2" {
  for (const f of fs) {
    f.x += f.vx * dt; f.y += f.vy * dt;
    const roce = f.equipo === 0 ? 1.1 : 1.6; f.vx *= Math.max(0, 1 - roce * dt); f.vy *= Math.max(0, 1 - roce * dt);
    if (Math.hypot(f.vx, f.vy) < 4) { f.vx = 0; f.vy = 0; }
    if (f.x < CAMPO.x0 + f.r) { f.x = CAMPO.x0 + f.r; f.vx = Math.abs(f.vx) * 0.7; }
    if (f.x > CAMPO.x1 - f.r) { f.x = CAMPO.x1 - f.r; f.vx = -Math.abs(f.vx) * 0.7; }
    const enBoca = Math.abs(f.x - 180) < PORTERIA / 2 - f.r * 0.3;
    if (f.equipo === 0 && enBoca) { if (f.y < CAMPO.y0) return "gol1"; if (f.y > CAMPO.y1) return "gol2"; }
    if (f.y < CAMPO.y0 + f.r && !(f.equipo === 0 && enBoca)) { f.y = CAMPO.y0 + f.r; f.vy = Math.abs(f.vy) * 0.7; }
    if (f.y > CAMPO.y1 - f.r && !(f.equipo === 0 && enBoca)) { f.y = CAMPO.y1 - f.r; f.vy = -Math.abs(f.vy) * 0.7; }
  }
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d >= min || d === 0) continue;
    const nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel > 0) { const imp = (2 * rel) / (ma + mb) * 0.92; a.vx -= imp * mb * nx; a.vy -= imp * mb * ny; b.vx += imp * ma * nx; b.vy += imp * ma * ny; }
    const emp = (min - d) / 2; a.x -= nx * emp; a.y -= ny * emp; b.x += nx * emp; b.y += ny * emp;
  }
  return "";
}
export const quietas = (fs: Ficha[]) => fs.every((f) => !f.vx && !f.vy);
/** Tiro de la máquina (equipo 2, ataca hacia abajo): elige la chapa que mejor empuja el balón hacia la portería de abajo. */
export function iaChapas(fs: Ficha[], nivel: number, az: Azar = Math.random): { i: number; vx: number; vy: number } {
  const balon = fs[0], meta = { x: 180, y: CAMPO.y1 + 30 };
  let mejor = { i: 4, vx: 0, vy: 300 }, mv = -Infinity;
  fs.forEach((f, i) => {
    if (f.equipo !== 2) return;
    // Punto de golpeo detrás del balón en la línea hacia la portería
    const dx = meta.x - balon.x, dy = meta.y - balon.y, d = Math.hypot(dx, dy), px = balon.x - (dx / d) * (balon.r + f.r - 2), py = balon.y - (dy / d) * (balon.r + f.r - 2);
    const ax = px - f.x, ay = py - f.y, da = Math.hypot(ax, ay);
    const alineado = (ax * dx + ay * dy) / (da * d); // 1 = golpe de frente hacia la portería
    const v = alineado * 2 - da / 300;
    if (v > mv) { mv = v; const fuerza = Math.min(900, 380 + da * 1.6); mejor = { i, vx: (ax / da) * fuerza, vy: (ay / da) * fuerza }; }
  });
  const error = Math.max(0.03, 0.3 - nivel * 0.02), a = Math.atan2(mejor.vy, mejor.vx) + (az() - 0.5) * error, m = Math.hypot(mejor.vx, mejor.vy);
  return { i: mejor.i, vx: Math.cos(a) * m, vy: Math.sin(a) * m };
}

// =============================================================== ESPEJOS
/** Casillas: 0 vacía, 1 espejo «/», 2 espejo «\», 3 muro, 4 cristal. El farol está fuera del tablero y dispara hacia dentro. */
export interface Espejos { cols: number; filas: number; t: number[]; fijo: boolean[]; farol: { x: number; y: number; d: number } }
const DE = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const REBOTE: Record<number, number[]> = { 1: [1, 0, 3, 2], 2: [3, 2, 1, 0] }; // dirección de salida según la de entrada (0 arriba,1 der,2 abajo,3 izq)
export function trazarRayo(e: Espejos): { camino: { x: number; y: number }[]; encendidos: Set<number> } {
  let { x, y, d } = e.farol; const camino = [{ x, y }], encendidos = new Set<number>(), vistos = new Set<string>();
  for (let k = 0; k < 200; k++) {
    x += DE[d][0]; y += DE[d][1];
    if (x < 0 || y < 0 || x >= e.cols || y >= e.filas) { camino.push({ x, y }); break; }
    const i = y * e.cols + x, v = e.t[i];
    camino.push({ x, y });
    if (v === 3) break;
    if (v === 4) encendidos.add(i);
    if (v === 1 || v === 2) d = REBOTE[v][d];
    const k2 = `${i},${d}`; if (vistos.has(k2)) break; vistos.add(k2);
  }
  return { camino, encendidos };
}
export function nivelEspejos(n: number): Espejos {
  const cols = 6, filas = 8, cristales = Math.min(4, 1 + Math.floor(n / 4));
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 4409 + intento * 17), t = Array(cols * filas).fill(0);
    // El farol entra por la izquierda; el rayo hace un paseo aleatorio dejando espejos en cada giro
    const farol = { x: -1, y: Math.floor(az() * filas), d: 1 };
    let x = 0, y = farol.y, d = 1, giros = 0; const usados = new Set<number>([y * cols]);
    const pasos: number[] = [];
    for (let k = 0; k < 40; k++) {
      pasos.push(y * cols + x);
      const giraA = az() < 0.4 && k > 0 ? (d % 2 ? [0, 2] : [1, 3])[Math.floor(az() * 2)] : d;
      if (giraA !== d) { t[y * cols + x] = (d === 1 && giraA === 0) || (d === 3 && giraA === 2) || (d === 0 && giraA === 1) || (d === 2 && giraA === 3) ? 1 : 2; d = giraA; giros++; }
      const nx = x + DE[d][0], ny = y + DE[d][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= filas || usados.has(ny * cols + nx)) break;
      x = nx; y = ny; usados.add(y * cols + x);
    }
    const libres = pasos.filter((i) => t[i] === 0 && i !== farol.y * cols);
    if (giros < 2 + Math.min(4, Math.floor(n / 3)) || libres.length < cristales + 1) continue;
    for (let k = 0; k < cristales; k++) t[libres.splice(Math.floor(az() * libres.length), 1)[0]] = 4;
    // Algunos muros fuera del camino
    for (let k = 0; k < 3 + Math.floor(n / 5); k++) { const i = Math.floor(az() * cols * filas); if (!usados.has(i) && t[i] === 0) t[i] = 3; }
    const e: Espejos = { cols, filas, t, fijo: t.map(() => false), farol };
    if (trazarRayo(e).encendidos.size !== cristales) continue;
    // Se desordenan los espejos (algunos quedan fijos para guiar) y se añaden espejos señuelo
    const espejos = t.map((v, i) => (v === 1 || v === 2 ? i : -1)).filter((i) => i >= 0);
    for (const i of espejos) { if (az() < 0.2) e.fijo[i] = true; else if (az() < 0.75) t[i] = 3 - t[i]; }
    for (let k = 0; k < Math.floor(n / 4); k++) { const i = Math.floor(az() * cols * filas); if (t[i] === 0 && !usados.has(i)) t[i] = az() < 0.5 ? 1 : 2; }
    if (trazarRayo(e).encendidos.size === cristales) { const i = espejos.find((q) => !e.fijo[q]); if (i !== undefined) t[i] = 3 - t[i]; }
    return e;
  }
}
export const cristalesEspejos = (e: Espejos) => e.t.filter((v) => v === 4).length;

// =============================================================== ATASCO
export interface Coche { x: number; y: number; largo: number; horiz: boolean }
export const TAM_A = 6, FILA_SALIDA = 2;
const clave = (cs: Coche[]) => cs.map((c) => (c.horiz ? c.x : c.y)).join(",");
function ocupacion(cs: Coche[], salvo = -1): boolean[] {
  const o = Array(TAM_A * TAM_A).fill(false);
  cs.forEach((c, i) => { if (i === salvo) return; for (let k = 0; k < c.largo; k++) o[(c.y + (c.horiz ? 0 : k)) * TAM_A + c.x + (c.horiz ? k : 0)] = true; });
  return o;
}
/** Posiciones a las que puede ir un coche deslizándose por su carril. */
export function destinos(cs: Coche[], i: number): number[] {
  const c = cs[i], o = ocupacion(cs, i), res: number[] = [], base = c.horiz ? c.x : c.y;
  for (const s of [-1, 1]) for (let p = base + s; p >= 0 && p + c.largo <= TAM_A; p += s) {
    const libre = [...Array(c.largo).keys()].every((k) => !o[(c.horiz ? c.y : p + k) * TAM_A + (c.horiz ? p + k : c.x)]);
    if (!libre) break; res.push(p);
  }
  return res;
}
export const libreRojo = (cs: Coche[]) => cs[0].x + cs[0].largo === TAM_A;
/** Movimientos mínimos (cada deslizamiento de un coche cuenta 1). -1 si no tiene solución. */
export function minimoAtasco(cs: Coche[], tope = 60000): number {
  const dist = new Map([[clave(cs), 0]]), cola: Coche[][] = [cs];
  while (cola.length) {
    const s = cola.shift()!, d = dist.get(clave(s))!;
    if (libreRojo(s)) return d;
    if (dist.size > tope) return -1;
    for (let i = 0; i < s.length; i++) for (const p of destinos(s, i)) {
      const t = s.map((c) => ({ ...c })); if (t[i].horiz) t[i].x = p; else t[i].y = p;
      const k = clave(t); if (!dist.has(k)) { dist.set(k, d + 1); cola.push(t); }
    }
  }
  return -1;
}
export function nivelAtasco(n: number): { coches: Coche[]; minimo: number } {
  const objetivo = Math.min(20, 3 + Math.floor(n / 2));
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 3571 + intento * 7), cs: Coche[] = [{ x: Math.floor(az() * 2), y: FILA_SALIDA, largo: 2, horiz: true }];
    const cuantos = 6 + Math.min(7, Math.floor(n / 3)) + Math.floor(az() * 3);
    for (let k = 0; k < 200 && cs.length < cuantos; k++) {
      const horiz = az() < 0.5, largo = az() < 0.3 ? 3 : 2, x = Math.floor(az() * (TAM_A - (horiz ? largo - 1 : 0))), y = Math.floor(az() * (TAM_A - (horiz ? 0 : largo - 1)));
      if (horiz && y === FILA_SALIDA) continue; // en la fila de salida sólo el rojo va en horizontal
      const c = { x, y, largo, horiz }, o = ocupacion(cs);
      if ([...Array(largo).keys()].some((q) => o[(y + (horiz ? 0 : q)) * TAM_A + x + (horiz ? q : 0)])) continue;
      cs.push(c);
    }
    const m = minimoAtasco(cs);
    if (m >= Math.min(objetivo, 2 + Math.floor(intento / 40)) && m <= objetivo + 6) return { coches: cs, minimo: m };
  }
}
/** Primer movimiento de una solución óptima (para la pista): coche y posición a la que llevarlo. */
export function pistaAtasco(cs: Coche[], tope = 60000): { i: number; p: number } | null {
  const previo = new Map<string, { de: string; i: number; p: number } | null>([[clave(cs), null]]), cola: Coche[][] = [cs];
  while (cola.length) {
    const s = cola.shift()!, k0 = clave(s);
    if (libreRojo(s)) {
      let k = k0, paso = previo.get(k);
      if (!paso) return null;
      while (previo.get(paso.de)) { k = paso.de; paso = previo.get(k)!; }
      return { i: paso.i, p: paso.p };
    }
    if (previo.size > tope) return null;
    for (let i = 0; i < s.length; i++) for (const p of destinos(s, i)) {
      const t = s.map((c) => ({ ...c })); if (t[i].horiz) t[i].x = p; else t[i].y = p;
      const k = clave(t); if (!previo.has(k)) { previo.set(k, { de: k0, i, p }); cola.push(t); }
    }
  }
  return null;
}
