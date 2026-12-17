// Lógica de Mahjong (solitario de parejas), sin pantalla para probarla con Node.
// Cada ficha ocupa 2x2 medias casillas; capas (z) unas encima de otras. Una ficha está libre si no tiene nada
// encima y tiene libre su lado izquierdo o el derecho. Se quitan parejas de la misma cara.
// Reparto con solución garantizada: se «juega al revés» quitando parejas libres y dándoles la misma cara.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export const CARAS = ["manzana", "pera", "cereza", "uva", "limon", "fresa", "sandia", "zanahoria", "seta", "flor", "hoja", "sol", "luna", "trebol",
  "ancla", "llave", "campana", "sombrero", "taza", "reloj", "pez", "bellota", "pluma", "dado", "herradura", "cohete", "barco", "globo"];

export interface Ficha { id: number; x: number; y: number; z: number; cara: number; fuera?: boolean }
export interface Nivel { n: number; forma: string; caras: number; par: number }

// ------------------------------------------------------------------ formas

type Pos = [number, number, number];
function rect(x0: number, y0: number, w: number, h: number, z: number): Pos[] {
  const out: Pos[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([x0 + i * 2, y0 + j * 2, z]);
  return out;
}
const FORMAS: Record<string, () => Pos[]> = {
  // 6x4 + 4x2 + 2x1 = 34
  escalon: () => [...rect(0, 0, 6, 4, 0), ...rect(2, 2, 4, 2, 1), ...rect(4, 3, 2, 1, 2)],
  // pirámide 7x5 + 5x3 + 3x1 + 1 = 35+15+3+1 = 54
  piramide: () => [...rect(0, 0, 7, 5, 0), ...rect(2, 2, 5, 3, 1), ...rect(4, 4, 3, 1, 2), [6, 4, 3]],
  // cruz con torre
  cruz: () => [...rect(4, 0, 3, 7, 0), ...rect(0, 4, 3, 3, 0), ...rect(10, 4, 3, 3, 0), ...rect(4, 2, 3, 5, 1), ...rect(6, 4, 1, 3, 2), [6, 6, 3]],
  // mariposa: dos alas y cuerpo
  mariposa: () => [...rect(0, 0, 3, 3, 0), ...rect(0, 8, 3, 3, 0), ...rect(10, 0, 3, 3, 0), ...rect(10, 8, 3, 3, 0), ...rect(6, 2, 1, 7, 0),
    ...rect(2, 2, 1, 1, 1), ...rect(2, 10, 1, 1, 1), ...rect(12, 2, 1, 1, 1), ...rect(12, 10, 1, 1, 1), ...rect(6, 4, 1, 4, 1), [6, 7, 2]],
  // puente: arco de capas
  puente: () => [...rect(0, 0, 8, 2, 0), ...rect(0, 6, 8, 2, 0), ...rect(0, 2, 2, 2, 0), ...rect(12, 2, 2, 2, 0),
    ...rect(1, 1, 7, 1, 1), ...rect(1, 7, 7, 1, 1), ...rect(3, 1, 5, 1, 2), ...rect(3, 7, 5, 1, 2)],
  // tortuga (la clásica, más pequeña): 8x6 + 6x4 + 4x2 + 2x1 + cabeza y cola
  tortuga: () => [...rect(2, 0, 8, 6, 0), ...rect(4, 2, 6, 4, 1), ...rect(6, 4, 4, 2, 2), ...rect(8, 5, 2, 1, 3), [0, 5, 0], [18, 5, 0], [9, 5, 4]],
};
export const ORDEN_FORMAS = ["escalon", "piramide", "puente", "cruz", "mariposa", "tortuga"];

export function nivel(n: number): Nivel {
  const forma = ORDEN_FORMAS[Math.min(ORDEN_FORMAS.length - 1, Math.floor((n - 1) / 2)) - (n > 12 ? Math.floor(((n - 13) % 6) / 1) % 3 : 0)] ?? "tortuga";
  const fichas = FORMAS[forma]().length;
  const caras = Math.min(CARAS.length, Math.max(8, Math.round(fichas / (n <= 4 ? 4 : 3))));
  return { n, forma, caras, par: Math.round(fichas * (n <= 4 ? 3.2 : 2.6)) };
}

// ------------------------------------------------------------------ reglas

const pisa = (a: Ficha, b: Ficha) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
export function libre(fs: Ficha[], f: Ficha): boolean {
  if (f.fuera) return false;
  let izq = false, der = false;
  for (const o of fs) {
    if (o.fuera || o === f) continue;
    if (o.z === f.z + 1 && pisa(o, f)) return false;
    if (o.z === f.z && Math.abs(o.y - f.y) < 2) { if (o.x === f.x - 2) izq = true; if (o.x === f.x + 2) der = true; }
  }
  return !izq || !der;
}
export const libres = (fs: Ficha[]) => fs.filter((f) => libre(fs, f));
export const quedan = (fs: Ficha[]) => fs.filter((f) => !f.fuera).length;

/** Parejas que se pueden quitar ahora mismo. */
export function parejas(fs: Ficha[]): [Ficha, Ficha][] {
  const l = libres(fs), out: [Ficha, Ficha][] = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].cara === l[j].cara) out.push([l[i], l[j]]);
  return out;
}

/** Reparte caras (con solución) sobre las posiciones dadas, o sobre las fichas que quedan si se baraja. */
export function repartir(pos: { x: number; y: number; z: number }[], caras: number, az: Azar): number[] | null {
  for (let intento = 0; intento < 300; intento++) {
    const fs: Ficha[] = pos.map((p, id) => ({ id, ...p, cara: -1 }));
    const asignada = Array(fs.length).fill(-1);
    // Lista de caras por parejas, repartidas lo más parejo posible
    const bolsa: number[] = [];
    for (let k = 0; bolsa.length < fs.length / 2; k++) bolsa.push(k % caras);
    for (let i = bolsa.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]]; }
    let ok = true;
    for (const cara of bolsa) {
      const l = libres(fs);
      if (l.length < 2) { ok = false; break; }
      // Preferir fichas altas (así el tablero se vacía de forma natural)
      l.sort((a, b) => b.z - a.z + (az() - 0.5) * 1.5);
      const a = l[0], b = l[1 + Math.floor(az() * Math.min(3, l.length - 1))];
      asignada[a.id] = cara; asignada[b.id] = cara; a.fuera = true; b.fuera = true;
    }
    if (ok) return asignada;
  }
  return null;
}

export function crear(niv: Nivel, az: Azar): Ficha[] {
  let pos = FORMAS[niv.forma]().map(([x, y, z]) => ({ x, y, z }));
  if (pos.length % 2) pos = pos.slice(0, -1).length % 2 === 0 ? pos.filter((_, i) => i !== 0) : pos; // número par de fichas
  const caras = repartir(pos, niv.caras, az);
  if (!caras) throw new Error("sin reparto");
  return pos.map((p, id) => ({ id, ...p, cara: caras[id] }));
}

/** Baraja las que quedan conservando que tenga solución. */
export function barajar(fs: Ficha[], az: Azar): void {
  const vivas = fs.filter((f) => !f.fuera);
  const caras = [...new Set(vivas.map((f) => f.cara))];
  const nuevas = repartir(vivas.map((f) => ({ x: f.x, y: f.y, z: f.z })), caras.length, az);
  if (!nuevas) return;
  vivas.forEach((f, i) => { f.cara = caras[nuevas[i]]; });
}

export const estrellasDe = (niv: Nivel, segundos: number) => (segundos <= niv.par ? 3 : segundos <= niv.par * 1.6 ? 2 : 1);
export function medidas(fs: Ficha[]): { w: number; h: number } {
  let w = 0, h = 0;
  for (const f of fs) { w = Math.max(w, f.x + 2); h = Math.max(h, f.y + 2); }
  return { w, h };
}
