// Lógica de Tríos (tipo Tile Match), sin pantalla para probarla con Node.
// Fichas en capas; se puede coger cualquier ficha que no tenga otra encima. Las cogidas van a una bandeja de 7
// huecos; tres iguales en la bandeja desaparecen. Si la bandeja se llena, se pierde.
// Reparto con solución garantizada: se asignan las caras «jugando al revés» de tres en tres fichas destapadas.

export const BANDEJA = 7;
export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export interface Ficha { id: number; x: number; y: number; z: number; cara: number; fuera?: boolean; grupo?: number }
export interface Nivel { n: number; trios: number; caras: number; capas: number }

export function nivel(n: number): Nivel {
  const trios = Math.min(30, 8 + Math.floor(n * 1.1));
  const caras = Math.min(20, 4 + Math.floor(n / 2));
  const capas = Math.min(5, 2 + Math.floor(n / 5));
  return { n, trios, caras, capas };
}

/** Ficha a tapa a b si está en una capa más alta y se solapan. */
const tapa = (a: Ficha, b: Ficha) => a.z > b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
export const libre = (fs: Ficha[], f: Ficha) => !f.fuera && !fs.some((o) => !o.fuera && tapa(o, f));
export const libres = (fs: Ficha[]) => fs.filter((f) => libre(fs, f));
export const quedan = (fs: Ficha[]) => fs.filter((f) => !f.fuera).length;

/** Posiciones: rejilla de 6x7 fichas; cada capa se desplaza media ficha y ocupa un hueco más pequeño. */
function posiciones(niv: Nivel, az: Azar): { x: number; y: number; z: number }[] {
  const total = niv.trios * 3, out: { x: number; y: number; z: number }[] = [];
  for (let z = 0; out.length < total; z = (z + 1) % niv.capas) {
    const desp = z % 2, margen = Math.floor(z / 2);
    const libresCapa: [number, number][] = [];
    for (let j = margen; j < 7 - margen - desp; j++) for (let i = margen; i < 6 - margen - desp; i++) {
      const x = i * 2 + desp, y = j * 2 + desp;
      if (!out.some((p) => p.z === z && p.x === x && p.y === y)) libresCapa.push([x, y]);
    }
    if (!libresCapa.length) { if (z === niv.capas - 1 && out.length < total) niv = { ...niv, capas: niv.capas + 1 }; continue; }
    // Formas bonitas: más fichas en el centro
    libresCapa.sort((a, b) => (Math.abs(a[0] - 5) + Math.abs(a[1] - 6)) - (Math.abs(b[0] - 5) + Math.abs(b[1] - 6)) + (az() - 0.5) * 6);
    const cuantas = Math.min(libresCapa.length, Math.ceil(total / niv.capas) + 1, total - out.length);
    for (let k = 0; k < cuantas; k++) out.push({ x: libresCapa[k][0], y: libresCapa[k][1], z });
  }
  return out.slice(0, total);
}

export function crear(niv: Nivel, az: Azar): Ficha[] {
  for (let intento = 0; intento < 100; intento++) {
    const fs: Ficha[] = posiciones(niv, az).map((p, id) => ({ id, ...p, cara: -1 }));
    const caras: number[] = [];
    for (let k = 0; k < niv.trios; k++) caras.push(k % niv.caras);
    for (let i = caras.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [caras[i], caras[j]] = [caras[j], caras[i]]; }
    let ok = true;
    for (const [g, cara] of caras.entries()) {
      const l = libres(fs);
      if (l.length < 3) { ok = false; break; }
      l.sort((a, b) => b.z - a.z + (az() - 0.5) * 2.5);
      for (const f of l.slice(0, 3)) { f.cara = cara; f.fuera = true; f.grupo = g; } // grupo = orden en que se pueden quitar
    }
    if (!ok) continue;
    for (const f of fs) f.fuera = false;
    return fs;
  }
  throw new Error("sin reparto");
}

export interface Bandeja { caras: number[]; ids: number[] }

/** Mete una ficha en la bandeja (junto a sus iguales). Devuelve la cara si hace trío. */
export function coger(fs: Ficha[], b: Bandeja, f: Ficha): number | null {
  if (!libre(fs, f) || b.caras.length >= BANDEJA) return null;
  f.fuera = true;
  let i = b.caras.lastIndexOf(f.cara);
  i = i < 0 ? b.caras.length : i + 1;
  b.caras.splice(i, 0, f.cara); b.ids.splice(i, 0, f.id);
  if (b.caras.filter((c) => c === f.cara).length >= 3) {
    for (let k = 0; k < 3; k++) { const j = b.caras.indexOf(f.cara); b.caras.splice(j, 1); b.ids.splice(j, 1); }
    return f.cara;
  }
  return null;
}
export const llena = (b: Bandeja) => b.caras.length >= BANDEJA;

/** Potenciador deshacer: la última ficha cogida vuelve a su sitio. */
export function deshacer(fs: Ficha[], b: Bandeja, ultima: number): boolean {
  const i = b.ids.lastIndexOf(ultima);
  if (i < 0) return false;
  b.caras.splice(i, 1); b.ids.splice(i, 1); fs[ultima].fuera = false;
  return true;
}
/** Potenciador sacar: las 3 primeras de la bandeja vuelven al tablero en una capa nueva por encima. */
export function sacar(fs: Ficha[], b: Bandeja): number {
  const n = Math.min(3, b.caras.length);
  const zTop = Math.max(...fs.map((f) => f.z)) + 1;
  for (let k = 0; k < n; k++) {
    const id = b.ids.shift()!; b.caras.shift();
    const f = fs[id]; f.fuera = false; f.z = zTop; f.x = 2 + k * 3; f.y = 14;
  }
  return n;
}
/** Potenciador barajar: mezcla las caras de las fichas que quedan en el tablero. */
export function barajar(fs: Ficha[], az: Azar): void {
  const vivas = fs.filter((f) => !f.fuera), caras = vivas.map((f) => f.cara);
  for (let i = caras.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [caras[i], caras[j]] = [caras[j], caras[i]]; }
  vivas.forEach((f, i) => { f.cara = caras[i]; });
}
export const estrellasDe = (segundos: number, fichas: number) => (segundos <= fichas * 1.4 ? 3 : segundos <= fichas * 2.2 ? 2 : 1);
