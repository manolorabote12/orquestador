// Lógica de Fusión (tipo Suika), sin pantalla para probarla con Node.
// Sueltas frutas en un tarro; caen con física de bolas; dos iguales que se tocan se funden en la siguiente más
// grande. Si algo se queda por encima de la línea más de 2 segundos, se acaba la partida.

export const ANCHO = 360;          // unidades del tarro (la pantalla escala)
export const ALTO = 520;
export const LINEA = 90;           // por encima de esta altura (y menor) es peligro
export const CADENA = ["cereza", "fresa", "uva", "bellota", "limon", "manzana", "pera", "seta", "sandia", "luna", "sol"];
export const RADIO = [13, 18, 24, 29, 35, 42, 50, 58, 67, 77, 88];
export const COLOR = ["#d9412b", "#e05a5a", "#8e5bb5", "#a8743f", "#e8b33a", "#c8362a", "#9bbf4a", "#e9d8c4", "#4f8a3a", "#f3e3c3", "#f2b632"];

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export interface Fruta { id: number; x: number; y: number; vx: number; vy: number; n: number; arriba: number; nueva: number }
export interface Estado { frutas: Fruta[]; puntos: number; sig: number; actual: number; proxima: number; fin: boolean; enfriar: number; maxima: number }

export const puntosDe = (n: number) => ((n + 1) * (n + 2)) / 2;
/** Solo salen las 5 primeras al soltar. */
export const aleatoria = (az: Azar) => Math.floor(az() * 5);

export function nuevo(az: Azar): Estado {
  return { frutas: [], puntos: 0, sig: 1, actual: aleatoria(az), proxima: aleatoria(az), fin: false, enfriar: 0, maxima: 0 };
}

export function soltar(e: Estado, x: number, az: Azar): boolean {
  if (e.fin || e.enfriar > 0) return false;
  const r = RADIO[e.actual];
  e.frutas.push({ id: e.sig++, x: Math.max(r, Math.min(ANCHO - r, x)), y: r + 4, vx: 0, vy: 0, n: e.actual, arriba: 0, nueva: 0 });
  e.actual = e.proxima; e.proxima = aleatoria(az); e.enfriar = 0.45;
  return true;
}

export interface Fusion { x: number; y: number; n: number }

/** Avanza la física. Devuelve las fusiones que han pasado (para efectos y sonidos). */
export function avanzar(e: Estado, dt: number): Fusion[] {
  const out: Fusion[] = [];
  if (e.fin) return out;
  e.enfriar = Math.max(0, e.enfriar - dt);
  const pasos = 4, h = Math.min(dt, 1 / 30) / pasos;
  for (let p = 0; p < pasos; p++) {
    for (const f of e.frutas) { f.vy += 1100 * h; f.x += f.vx * h; f.y += f.vy * h; f.vx *= 0.995; f.nueva = Math.max(0, f.nueva - h); }
    // Choques entre frutas (y fusiones)
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < e.frutas.length; i++) for (let j = i + 1; j < e.frutas.length; j++) {
        const a = e.frutas[i], b = e.frutas[j];
        if (a.n < 0 || b.n < 0) continue; // ya fundida en este paso
        let dx = b.x - a.x;
        const dy = b.y - a.y, min = RADIO[a.n] + RADIO[b.n];
        if (dx === 0 && dy === 0) dx = 0.01;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2);
        if (a.n === b.n && a.n < CADENA.length - 1) {
          // ¡Se funden! La nueva aparece entre las dos
          const n = a.n + 1;
          a.x = (a.x + b.x) / 2; a.y = (a.y + b.y) / 2; a.vx = (a.vx + b.vx) / 2; a.vy = Math.min(a.vy, b.vy) * 0.5; a.n = n; a.nueva = 0.25;
          b.n = -1;
          e.puntos += puntosDe(n);
          e.maxima = Math.max(e.maxima, n);
          out.push({ x: a.x, y: a.y, n });
          continue;
        }
        const nx = dx / d, ny = dy / d, solape = (min - d);
        const ma = RADIO[a.n] ** 2, mb = RADIO[b.n] ** 2, tot = ma + mb;
        a.x -= nx * solape * (mb / tot); a.y -= ny * solape * (mb / tot);
        b.x += nx * solape * (ma / tot); b.y += ny * solape * (ma / tot);
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -(1.15) * rel / (1 / ma + 1 / mb);
          a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny; b.vx += (imp / mb) * nx; b.vy += (imp / mb) * ny;
        }
      }
      e.frutas = e.frutas.filter((f) => f.n >= 0);
      // Paredes y suelo del tarro
      for (const f of e.frutas) {
        const r = RADIO[f.n];
        if (f.x < r) { f.x = r; f.vx = Math.abs(f.vx) * 0.3; }
        if (f.x > ANCHO - r) { f.x = ANCHO - r; f.vx = -Math.abs(f.vx) * 0.3; }
        if (f.y > ALTO - r) { f.y = ALTO - r; f.vy = -Math.abs(f.vy) * 0.2; f.vx *= 0.92; }
      }
    }
  }
  // Peligro: algo quieto por encima de la línea durante 2 segundos
  for (const f of e.frutas) {
    const quieta = Math.abs(f.vy) < 60 && f.id < e.sig - 1;
    if (f.y - RADIO[f.n] < LINEA && quieta) { f.arriba += dt; if (f.arriba > 2) e.fin = true; }
    else f.arriba = 0;
  }
  return out;
}

export const peligro = (e: Estado) => Math.max(0, ...e.frutas.map((f) => f.arriba)) / 2;

/** Potenciador: sacudir el tarro (todas las frutas saltan un poco). */
export function sacudir(e: Estado, az: Azar): void { for (const f of e.frutas) { f.vy -= 300 + az() * 200; f.vx += (az() - 0.5) * 300; } }
/** Potenciador: quitar las más pequeñas (las 2 primeras de la cadena). */
export function limpiarPequenas(e: Estado): number { const antes = e.frutas.length; e.frutas = e.frutas.filter((f) => f.n > 1); return antes - e.frutas.length; }
