// Lógica pura del lote arcade (Ladrillos, Serpiente, Torre, Pájaro saltarín y Lanzacuchillos).
// Todo en un «mundo» fijo de 360 × 640 que la pantalla escala: así se puede probar sin dibujar nada.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}
export const ANCHO = 360, ALTO = 640;

// =============================================================== LADRILLOS
export interface Ladrillo { x: number; y: number; w: number; h: number; vida: number; duro: boolean; color: number; premio: "" | "ancha" | "multi" | "lenta" }
export interface Bola { x: number; y: number; vx: number; vy: number; r: number; pegada: boolean }
export interface Ladrillos { ladrillos: Ladrillo[]; bolas: Bola[]; pala: { x: number; w: number; y: number }; velocidad: number; vidas: number; puntos: number }

export function nivelLadrillos(n: number): Ladrillos {
  const az = semilla(n * 911 + 3), cols = 8, filas = Math.min(10, 5 + Math.floor(n / 4)), w = (ANCHO - 24) / cols, h = 18;
  const ladrillos: Ladrillo[] = [];
  const forma = n % 4; // 0 lleno, 1 pirámide, 2 tablero de ajedrez, 3 rombo
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols / 2; c++) {
    const cc = cols - 1 - c;
    let hay = true;
    if (forma === 1) hay = c >= Math.floor((filas - 1 - f) / 2);
    if (forma === 2) hay = (f + c) % 2 === 0 || f < 2;
    if (forma === 3) hay = Math.abs(f - filas / 2) + (cols / 2 - 1 - c) < filas / 2 + 1;
    if (!hay || az() < 0.08) continue;
    const vida = 1 + (az() < Math.min(0.5, n * 0.03) ? 1 : 0) + (n > 15 && az() < 0.15 ? 1 : 0);
    const duro = n >= 8 && f === filas - 1 && c % 3 === 1;
    const premio = !duro && az() < 0.1 ? (["ancha", "multi", "lenta"] as const)[Math.floor(az() * 3)] : "";
    for (const k of c === cc ? [c] : [c, cc]) ladrillos.push({ x: 12 + k * w, y: 90 + f * (h + 4), w: w - 4, h, vida, duro, color: f % 6, premio });
  }
  const velocidad = Math.min(560, 330 + n * 8);
  return { ladrillos, bolas: [{ x: ANCHO / 2, y: 560, vx: 0, vy: 0, r: 8, pegada: true }], pala: { x: ANCHO / 2, w: 76, y: 580 }, velocidad, vidas: 3, puntos: 0 };
}

export function lanzar(e: Ladrillos): void {
  for (const b of e.bolas) if (b.pegada) { b.pegada = false; const a = -Math.PI / 2 + 0.35; b.vx = Math.cos(a) * e.velocidad; b.vy = Math.sin(a) * e.velocidad; }
}

export type EventoLadrillo = { tipo: "rebote" | "pala" | "romper" | "golpe" | "perder" | "premio"; x: number; y: number; color?: number; premio?: string };

/** Avanza la física dt segundos (en pasitos para que la bola no atraviese ladrillos). */
export function pasoLadrillos(e: Ladrillos, dt: number): EventoLadrillo[] {
  const ev: EventoLadrillo[] = [];
  const pasos = Math.ceil(dt / 0.004);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos;
    for (const b of e.bolas) {
      if (b.pegada) { b.x = e.pala.x; b.y = e.pala.y - 12; continue; }
      b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); ev.push({ tipo: "rebote", x: b.x, y: b.y }); }
      if (b.x > ANCHO - b.r) { b.x = ANCHO - b.r; b.vx = -Math.abs(b.vx); ev.push({ tipo: "rebote", x: b.x, y: b.y }); }
      if (b.y < 60 + b.r) { b.y = 60 + b.r; b.vy = Math.abs(b.vy); ev.push({ tipo: "rebote", x: b.x, y: b.y }); }
      // Pala: el ángulo depende de dónde pega (control de verdad, como en el clásico)
      const p = e.pala;
      if (b.vy > 0 && b.y + b.r >= p.y - 7 && b.y < p.y + 6 && Math.abs(b.x - p.x) <= p.w / 2 + b.r) {
        const k = Math.max(-1, Math.min(1, (b.x - p.x) / (p.w / 2))), a = -Math.PI / 2 + k * 1.05, v = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.y = p.y - 7 - b.r;
        ev.push({ tipo: "pala", x: b.x, y: b.y });
      }
      for (const l of e.ladrillos) {
        if (l.vida <= 0) continue;
        const cx = Math.max(l.x, Math.min(b.x, l.x + l.w)), cy = Math.max(l.y, Math.min(b.y, l.y + l.h));
        if ((b.x - cx) ** 2 + (b.y - cy) ** 2 > b.r * b.r) continue;
        // Rebota por el lado con menos penetración
        const dx = Math.min(Math.abs(b.x + b.r - l.x), Math.abs(l.x + l.w - (b.x - b.r))), dy = Math.min(Math.abs(b.y + b.r - l.y), Math.abs(l.y + l.h - (b.y - b.r)));
        if (dx < dy) { b.vx = b.x < l.x + l.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); } else { b.vy = b.y < l.y + l.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); }
        if (l.duro) { ev.push({ tipo: "golpe", x: cx, y: cy }); break; }
        l.vida--;
        if (l.vida <= 0) { e.puntos += 10; ev.push({ tipo: "romper", x: l.x + l.w / 2, y: l.y + l.h / 2, color: l.color }); if (l.premio) ev.push({ tipo: "premio", x: l.x + l.w / 2, y: l.y + l.h / 2, premio: l.premio }); }
        else ev.push({ tipo: "golpe", x: cx, y: cy, color: l.color });
        break;
      }
      // Evita trayectorias casi horizontales que no acaban nunca
      if (Math.abs(b.vy) < 60) b.vy = b.vy < 0 ? -60 : 60;
    }
    const antes = e.bolas.length;
    e.bolas = e.bolas.filter((b) => b.y < ALTO + 20);
    if (e.bolas.length < antes && !e.bolas.length) {
      e.vidas--; ev.push({ tipo: "perder", x: e.pala.x, y: ALTO });
      if (e.vidas > 0) e.bolas = [{ x: e.pala.x, y: e.pala.y - 12, vx: 0, vy: 0, r: 8, pegada: true }];
      break;
    }
  }
  return ev;
}
export const ladrillosRotos = (e: Ladrillos) => e.ladrillos.every((l) => l.duro || l.vida <= 0);
export function multiplicarBolas(e: Ladrillos): void {
  const nuevas: Bola[] = [];
  for (const b of e.bolas) if (!b.pegada) for (const g of [-0.5, 0.5]) { const a = Math.atan2(b.vy, b.vx) + g, v = Math.hypot(b.vx, b.vy); nuevas.push({ ...b, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); }
  e.bolas.push(...nuevas.slice(0, Math.max(0, 6 - e.bolas.length)));
}

// =============================================================== SERPIENTE
export type Dir = "arriba" | "abajo" | "izq" | "der";
const DV: Record<Dir, [number, number]> = { arriba: [0, -1], abajo: [0, 1], izq: [-1, 0], der: [1, 0] };
export const OPUESTA: Record<Dir, Dir> = { arriba: "abajo", abajo: "arriba", izq: "der", der: "izq" };
export interface Serpiente { cols: number; filas: number; cuerpo: [number, number][]; dir: Dir; cola: Dir[]; muros: Set<number>; comida: [number, number]; comidas: number; objetivo: number; crecer: number; velocidad: number; az: Azar; dorada: [number, number] | null }

export function nivelSerpiente(n: number): Serpiente {
  const cols = 15, filas = 21, az = semilla(n * 577 + 9), muros = new Set<number>();
  const pon = (c: number, f: number) => muros.add(f * cols + c);
  const tipo = n <= 2 ? 0 : (n - 3) % 5 + 1; // muros: nada, marco con puertas, columnas, cruz, islas, laberinto
  if (tipo === 1) for (let c = 0; c < cols; c++) { if (Math.abs(c - 7) > 1) { pon(c, 0); pon(c, filas - 1); } }
  if (tipo === 2) for (const c of [4, 10]) for (let f = 4; f < filas - 4; f++) if (f !== 10) pon(c, f);
  if (tipo === 3) { for (let c = 3; c < 12; c++) if (c !== 7) pon(c, 6); for (let c = 3; c < 12; c++) if (c !== 7) pon(c, 14); }
  if (tipo === 4) for (let k = 0; k < 6; k++) { const c = 2 + Math.floor(az() * 11), f = 2 + Math.floor(az() * 17); if (Math.abs(f - 15) > 2) { pon(c, f); pon(c + 1, f); } }
  if (tipo === 5) { for (let f = 3; f < 9; f++) pon(3, f); for (let f = 12; f < 18; f++) pon(11, f); for (let c = 6; c < 12; c++) pon(c, 5); for (let c = 3; c < 9; c++) pon(c, 15); }
  const s: Serpiente = { cols, filas, cuerpo: [[7, 17], [7, 18], [7, 19]], dir: "arriba", cola: [], muros, comida: [0, 0], comidas: 0, objetivo: 8 + Math.min(17, n), crecer: 0, velocidad: Math.min(13, 6 + n * 0.25), az, dorada: null };
  for (const [c, f] of s.cuerpo) muros.delete(f * cols + c);
  s.comida = libre(s);
  return s;
}

function libre(s: Serpiente): [number, number] {
  for (let k = 0; k < 500; k++) {
    const c = Math.floor(s.az() * s.cols), f = Math.floor(s.az() * s.filas);
    if (!s.muros.has(f * s.cols + c) && !s.cuerpo.some(([x, y]) => x === c && y === f) && !(s.comida[0] === c && s.comida[1] === f)) return [c, f];
  }
  return [0, 0];
}

/** Guarda el giro (hasta 2 seguidos, para giros rápidos en U). No deja darse la vuelta sobre sí misma. */
export function girar(s: Serpiente, d: Dir): void {
  const ultima = s.cola[s.cola.length - 1] ?? s.dir;
  if (d !== ultima && d !== OPUESTA[ultima] && s.cola.length < 2) s.cola.push(d);
}

export type EventoSerpiente = "nada" | "comer" | "dorada" | "chocar" | "ganar";
/** Un paso de casilla. Atraviesa los bordes (sale por un lado y entra por el otro). */
export function pasoSerpiente(s: Serpiente): EventoSerpiente {
  if (s.cola.length) s.dir = s.cola.shift()!;
  const [dx, dy] = DV[s.dir], [hx, hy] = s.cuerpo[0];
  const nx = (hx + dx + s.cols) % s.cols, ny = (hy + dy + s.filas) % s.filas;
  const choca = s.muros.has(ny * s.cols + nx) || s.cuerpo.slice(0, s.crecer > 0 ? s.cuerpo.length : s.cuerpo.length - 1).some(([x, y]) => x === nx && y === ny);
  if (choca) return "chocar";
  s.cuerpo.unshift([nx, ny]);
  if (s.crecer > 0) s.crecer--; else s.cuerpo.pop();
  if (nx === s.comida[0] && ny === s.comida[1]) {
    s.comidas++; s.crecer += 2; s.comida = libre(s);
    if (s.comidas % 5 === 0 && !s.dorada) s.dorada = libre(s);
    return s.comidas >= s.objetivo ? "ganar" : "comer";
  }
  if (s.dorada && nx === s.dorada[0] && ny === s.dorada[1]) { s.dorada = null; return "dorada"; }
  return "nada";
}

// =============================================================== TORRE
export interface Piso { x: number; w: number }
export interface Torre { pisos: Piso[]; movil: Piso; dir: number; velocidad: number; objetivo: number; perfectos: number }
export const ALTO_PISO = 30;
export function nivelTorre(n: number): Torre {
  return { pisos: [{ x: ANCHO / 2 - 90, w: 180 }], movil: { x: 0, w: 180 }, dir: 1, velocidad: Math.min(420, 170 + n * 9), objetivo: 10 + Math.min(30, Math.floor(n * 1.5)), perfectos: 0 };
}
export function moverTorre(t: Torre, dt: number): void {
  t.movil.x += t.dir * t.velocidad * dt;
  if (t.movil.x + t.movil.w > ANCHO + 40) { t.movil.x = ANCHO + 40 - t.movil.w; t.dir = -1; }
  if (t.movil.x < -40) { t.movil.x = -40; t.dir = 1; }
}
/** Suelta el piso: se corta lo que sobresale. Perfecto (casi exacto) no corta y, con 3 seguidos, crece un poco. */
export function soltarTorre(t: Torre): { cae: boolean; perfecto: boolean; recorte: Piso | null } {
  const abajo = t.pisos[t.pisos.length - 1], m = t.movil;
  const ini = Math.max(abajo.x, m.x), fin = Math.min(abajo.x + abajo.w, m.x + m.w);
  if (fin - ini <= 0) return { cae: true, perfecto: false, recorte: { ...m } };
  let recorte: Piso | null = null, perfecto = false, nuevo: Piso;
  if (Math.abs(m.x - abajo.x) <= 5) {
    perfecto = true; t.perfectos++;
    nuevo = { x: abajo.x, w: abajo.w };
    if (t.perfectos >= 3) { const extra = Math.min(12, 180 - nuevo.w); nuevo = { x: nuevo.x - extra / 2, w: nuevo.w + extra }; }
  } else {
    t.perfectos = 0;
    nuevo = { x: ini, w: fin - ini };
    recorte = m.x < abajo.x ? { x: m.x, w: abajo.x - m.x } : { x: fin, w: m.x + m.w - fin };
  }
  t.pisos.push(nuevo);
  t.dir = t.pisos.length % 2 ? 1 : -1;
  t.movil = { x: t.dir > 0 ? -40 : ANCHO + 40 - nuevo.w, w: nuevo.w };
  return { cae: false, perfecto, recorte };
}

// =============================================================== PÁJARO SALTARÍN
export interface Puerta { x: number; hueco: number; alto: number; pasada: boolean; mueve: number; fase: number }
export interface Pajaro { y: number; vy: number; puertas: Puerta[]; velocidad: number; pasadas: number; objetivo: number; az: Azar; n: number; recorrido: number }
export const PAJARO_X = 100, PAJARO_R = 16, GRAVEDAD = 1350, ALETEO = -400, SUELO = 590;
export function nivelPajaro(n: number): Pajaro {
  const p: Pajaro = { y: 300, vy: 0, puertas: [], velocidad: Math.min(230, 140 + n * 4), pasadas: 0, objetivo: 8 + Math.min(22, n), az: semilla(n * 4447 + 1), n, recorrido: 0 };
  for (let k = 0; k < 4; k++) p.puertas.push(nuevaPuerta(p, ANCHO + 120 + k * 200));
  return p;
}
function nuevaPuerta(p: Pajaro, x: number): Puerta {
  const alto = Math.max(150, 205 - p.n * 2.5);
  let hueco = 130 + p.az() * (SUELO - 260 - alto) + alto / 2;
  const previa = p.puertas[p.puertas.length - 1];
  if (previa) hueco = Math.max(previa.hueco - 110, Math.min(previa.hueco + 110, hueco)); // saltos justos entre puertas seguidas
  return { x, hueco, alto, pasada: false, mueve: p.n >= 6 && p.az() < Math.min(0.6, p.n * 0.03) ? 40 : 0, fase: p.az() * 6 };
}
export function aletear(p: Pajaro): void { p.vy = ALETEO; }
/** Devuelve "pasar" al cruzar una puerta, "chocar" si toca algo, o "" si nada. */
export function pasoPajaro(p: Pajaro, dt: number, t: number, inmune = false): "" | "pasar" | "chocar" {
  p.vy = Math.min(700, p.vy + GRAVEDAD * dt); p.y += p.vy * dt; p.recorrido += p.velocidad * dt;
  if (p.y < PAJARO_R) { p.y = PAJARO_R; p.vy = Math.max(0, p.vy); } // el techo frena, no mata
  if (p.y > SUELO - PAJARO_R) { if (inmune) { p.y = SUELO - PAJARO_R; p.vy = -320; } else return "chocar"; }
  let r: "" | "pasar" | "chocar" = "";
  for (const q of p.puertas) {
    q.x -= p.velocidad * dt;
    const centro = q.hueco + Math.sin(t * 1.6 + q.fase) * q.mueve;
    if (!inmune && Math.abs(q.x - PAJARO_X) < 32 + PAJARO_R - 6 && Math.abs(p.y - centro) > q.alto / 2 - PAJARO_R + 4) return "chocar";
    if (!q.pasada && q.x < PAJARO_X - 32) { q.pasada = true; p.pasadas++; r = "pasar"; }
  }
  if (p.puertas[0].x < -60) { p.puertas.shift(); p.puertas.push(nuevaPuerta(p, p.puertas[p.puertas.length - 1].x + 200)); }
  return r;
}
export const centroPuerta = (q: Puerta, t: number) => q.hueco + Math.sin(t * 1.6 + q.fase) * q.mueve;

// =============================================================== LANZACUCHILLOS
export interface Diana { angulo: number; clavados: number[]; manzanas: number[]; quedan: number; jefe: boolean; patron: number; t: number }
export function nivelCuchillos(n: number): Diana {
  const az = semilla(n * 1201 + 5), jefe = n % 5 === 0;
  const previos = Math.min(3, Math.floor((n - 1) / 4)), clavados: number[] = [], manzanas: number[] = [];
  for (let k = 0; k < previos; k++) clavados.push((k / Math.max(1, previos)) * Math.PI * 2 + az() * 0.6);
  const nm = 1 + Math.floor(az() * 2);
  for (let k = 0; k < nm; k++) manzanas.push(az() * Math.PI * 2);
  return { angulo: 0, clavados, manzanas, quedan: Math.min(9, 5 + Math.floor(n / 4)) + (jefe ? 2 : 0), jefe, patron: jefe ? 3 : n <= 3 ? 0 : (n % 3), t: 0 };
}
/** Velocidad de giro (rad/s) según el patrón: constante, frenazos, vaivén o loca (jefe). */
export function giro(d: Diana): number {
  const t = d.t;
  if (d.patron === 0) return 1.8;
  if (d.patron === 1) return 1.4 + Math.max(0, Math.sin(t * 1.3)) * 3;
  if (d.patron === 2) return Math.sin(t * 0.9) * 3.4;
  return (Math.sin(t * 1.7) + Math.sin(t * 0.63) * 1.4) * 2.6;
}
export function moverDiana(d: Diana, dt: number): void { d.t += dt; d.angulo += giro(d) * dt; }
const norm = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
/** El cuchillo entra por abajo (ángulo π/2 en pantalla). En la diana queda en (π/2 - giro actual). */
export function lanzarCuchillo(d: Diana): { choca: boolean; manzana: boolean; donde: number } {
  const donde = norm(Math.PI / 2 - d.angulo);
  const choca = d.clavados.some((a) => { const x = Math.abs(norm(a - donde)); return Math.min(x, Math.PI * 2 - x) < 0.2; });
  if (choca) return { choca, manzana: false, donde };
  d.clavados.push(donde); d.quedan--;
  const i = d.manzanas.findIndex((a) => { const x = Math.abs(norm(a - donde)); return Math.min(x, Math.PI * 2 - x) < 0.22; });
  if (i >= 0) d.manzanas.splice(i, 1);
  return { choca, manzana: i >= 0, donde };
}

export function estrellasArcade(k: number, umbrales: [number, number]): number { return k >= umbrales[1] ? 3 : k >= umbrales[0] ? 2 : 1; }
