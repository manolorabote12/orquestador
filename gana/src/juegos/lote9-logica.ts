// Lógica pura del lote 9: Kakuro, Torres de Hanói, Puzle de Piezas, Lights Out y Mastermind.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}
const barajar = <T>(a: T[], az: Azar) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// =============================================================== KAKURO
/** Una tira de casillas blancas seguidas (fila o columna) con la suma que deben dar. */
export interface Tira { celdas: number[]; suma: number; horizontal: boolean; pista: number }
export interface Kakuro { tam: number; negras: boolean[]; solucion: number[]; tiras: Tira[] }

function tiras(tam: number, negras: boolean[]): { celdas: number[]; horizontal: boolean; pista: number }[] {
  const r: { celdas: number[]; horizontal: boolean; pista: number }[] = [];
  for (const horizontal of [true, false]) for (let a = 0; a < tam; a++) {
    let actual: number[] = [], pista = -1;
    for (let b = 0; b <= tam; b++) {
      const i = horizontal ? a * tam + b : b * tam + a;
      if (b === tam || negras[i]) { if (actual.length) r.push({ celdas: actual, horizontal, pista }); actual = []; pista = i; }
      else actual.push(i);
    }
  }
  return r;
}

export function nivelKakuro(n: number): Kakuro {
  const tam = n <= 6 ? 5 : n <= 18 ? 6 : n <= 35 ? 7 : 8;
  for (let intento = 0; intento < 500; intento++) {
    const az = semilla(n * 7717 + intento * 31 + 3);
    // La fila 0 y la columna 0 son de pistas; dentro, unas cuantas negras en simetría
    const negras = Array.from({ length: tam * tam }, (_, i) => i < tam || i % tam === 0);
    for (let r = 1; r < tam; r++) for (let c = 1; c < tam; c++) {
      if (az() >= 0.16) continue;
      negras[r * tam + c] = true; negras[(tam - r) * tam + (tam - c)] = true; // simétrica respecto al centro de la zona blanca
    }
    // Arregla tiras de 1 casilla (no tienen gracia): se vuelven negras
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      let cambio = false;
      for (const t of tiras(tam, negras)) if (t.celdas.length === 1) { negras[t.celdas[0]] = true; cambio = true; }
      if (!cambio) break;
    }
    const ts = tiras(tam, negras);
    const blancas = negras.filter((x) => !x).length;
    if (blancas < (tam - 1) * (tam - 1) * 0.6 || ts.some((t) => t.celdas.length < 2 || t.celdas.length > 9)) continue;
    // Rellena con 1-9 sin repetir en cada tira (vuelta atrás)
    const sol = Array(tam * tam).fill(0), deCelda: number[][] = Array.from({ length: tam * tam }, () => []);
    ts.forEach((t, k) => t.celdas.forEach((c) => deCelda[c].push(k)));
    const orden = [...Array(tam * tam).keys()].filter((i) => !negras[i]);
    let pasos = 0;
    const rellenar = (k: number): boolean => {
      if (k === orden.length) return true;
      if (++pasos > 20000) return false;
      const c = orden[k];
      for (const d of barajar([1, 2, 3, 4, 5, 6, 7, 8, 9], az)) {
        if (deCelda[c].some((t) => ts[t].celdas.some((o) => sol[o] === d))) continue;
        sol[c] = d;
        if (rellenar(k + 1)) return true;
        sol[c] = 0;
      }
      return false;
    };
    if (!rellenar(0)) continue;
    return { tam, negras, solucion: sol, tiras: ts.map((t) => ({ ...t, suma: t.celdas.reduce((s, c) => s + sol[c], 0) })) };
  }
  throw new Error("kakuro");
}
/** Estado de cada tira: llena y bien, con error (repetido o se pasa) o incompleta. */
export function revisarKakuro(k: Kakuro, v: number[]): { bien: boolean[]; mal: boolean[]; resuelto: boolean } {
  const bien: boolean[] = [], mal: boolean[] = [];
  for (const t of k.tiras) {
    const vals = t.celdas.map((c) => v[c]).filter(Boolean), suma = vals.reduce((a, b) => a + b, 0);
    const repe = new Set(vals).size !== vals.length, llena = vals.length === t.celdas.length;
    mal.push(repe || suma > t.suma || (llena && suma !== t.suma));
    bien.push(llena && !repe && suma === t.suma);
  }
  return { bien, mal, resuelto: bien.every(Boolean) };
}

// =============================================================== TORRES DE HANÓI
export interface Hanoi { torres: number[][]; discos: number; destino: number; optimo: number }
export function nivelHanoi(n: number): Hanoi {
  const discos = Math.min(8, 3 + Math.floor((n - 1) / 4));
  const destino = n % 2 ? 2 : 1;
  return { torres: [[...Array(discos).keys()].map((k) => discos - k), [], []], discos, destino, optimo: 2 ** discos - 1 };
}
export function moverHanoi(h: Hanoi, de: number, a: number): boolean {
  const t = h.torres[de], u = h.torres[a];
  if (!t.length || de === a || (u.length && u[u.length - 1] < t[t.length - 1])) return false;
  u.push(t.pop()!);
  return true;
}
export const hanoiResuelto = (h: Hanoi) => h.torres[h.destino].length === h.discos;
/** Siguiente movimiento óptimo desde cualquier posición (para la pista). */
export function pistaHanoi(h: Hanoi): [number, number] | null {
  const donde = (d: number) => h.torres.findIndex((t) => t.includes(d));
  const plan = (d: number, a: number): [number, number] | null => {
    if (d === 0) return null;
    const p = donde(d);
    if (p === a) return plan(d - 1, a);
    const otra = 3 - p - a;
    // Para mover el disco d de p a a, primero todos los menores a la otra
    const antes = plan(d - 1, otra);
    return antes ?? [p, a];
  };
  return plan(h.discos, h.destino);
}
export const estrellasHanoi = (movs: number, optimo: number) => (movs <= optimo ? 3 : movs <= optimo * 1.5 ? 2 : 1);

// =============================================================== PUZLE DE PIEZAS
/** Encaje de cada lado: 1 sale, -1 entra, 0 borde recto. lados = [arriba, derecha, abajo, izquierda]. */
export interface Pieza { f: number; c: number; lados: [number, number, number, number]; x: number; y: number; puesta: boolean; giro: number }
export interface PuzlePiezas { filas: number; cols: number; piezas: Pieza[]; cuadro: number; giran: boolean }
export function nivelPuzlePiezas(n: number, cuadros: number): PuzlePiezas {
  const az = semilla(n * 5003 + 9);
  const [filas, cols] = n <= 3 ? [3, 3] : n <= 10 ? [4, 3] : n <= 22 ? [4, 4] : n <= 40 ? [5, 4] : [6, 5];
  const h: number[][] = Array.from({ length: filas }, () => Array.from({ length: cols }, () => (az() < 0.5 ? 1 : -1)));
  const v: number[][] = Array.from({ length: filas }, () => Array.from({ length: cols }, () => (az() < 0.5 ? 1 : -1)));
  const piezas: Pieza[] = [];
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
    const arriba = f === 0 ? 0 : -v[f - 1][c], abajo = f === filas - 1 ? 0 : v[f][c];
    const izq = c === 0 ? 0 : -h[f][c - 1], der = c === cols - 1 ? 0 : h[f][c];
    piezas.push({ f, c, lados: [arriba, der, abajo, izq], x: 0, y: 0, puesta: false, giro: 0 });
  }
  return { filas, cols, piezas, cuadro: (n - 1) % cuadros, giran: n > 25 };
}
export const puzleCompleto = (p: PuzlePiezas) => p.piezas.every((x) => x.puesta);

// =============================================================== LIGHTS OUT
export interface Luces { tam: number; luces: boolean[]; solucion: Set<number> }
export function vecinasLuz(tam: number, i: number): number[] {
  const x = i % tam, y = Math.floor(i / tam), v = [i];
  if (x > 0) v.push(i - 1); if (x < tam - 1) v.push(i + 1); if (y > 0) v.push(i - tam); if (y < tam - 1) v.push(i + tam);
  return v;
}
export function nivelLuces(n: number): Luces {
  const tam = n <= 5 ? 3 : n <= 15 ? 4 : n <= 35 ? 5 : 6, az = semilla(n * 2399 + 1);
  const pulsar = Math.min(tam * tam - 2, 2 + Math.floor(n / 3));
  const luces = Array(tam * tam).fill(false), solucion = new Set<number>();
  while (solucion.size < pulsar) solucion.add(Math.floor(az() * tam * tam));
  for (const i of solucion) for (const j of vecinasLuz(tam, i)) luces[j] = !luces[j];
  return { tam, luces, solucion };
}
/** Pulsar una casilla cambia ella y sus 4 vecinas; la solución que falta se actualiza (pulsar dos veces se anula). */
export function pulsarLuz(l: Luces, i: number): void {
  for (const j of vecinasLuz(l.tam, i)) l.luces[j] = !l.luces[j];
  if (l.solucion.has(i)) l.solucion.delete(i); else l.solucion.add(i);
}
export const lucesApagadas = (l: Luces) => l.luces.every((x) => !x);

// =============================================================== MASTERMIND
export interface Mastermind { codigo: number[]; colores: number; huecos: number; intentos: number; repetidos: boolean }
export function nivelMastermind(n: number, reintento = 0): Mastermind {
  const az = semilla(n * 6151 + 2 + reintento * 7919), huecos = n <= 15 ? 4 : 5, colores = n <= 5 ? 4 : n <= 20 ? 5 : 6, repetidos = n > 10;
  const codigo: number[] = [];
  while (codigo.length < huecos) { const c = Math.floor(az() * colores); if (repetidos || !codigo.includes(c)) codigo.push(c); }
  return { codigo, colores, huecos, intentos: n <= 10 ? 10 : n <= 25 ? 9 : 8, repetidos };
}
/** Negras: color y sitio correctos. Blancas: color correcto en otro sitio (sin contar dos veces). */
export function evaluarMM(intento: number[], codigo: number[]): { negras: number; blancas: number } {
  let negras = 0;
  const restoI: number[] = [], restoC: number[] = [];
  intento.forEach((c, i) => { if (c === codigo[i]) negras++; else { restoI.push(c); restoC.push(codigo[i]); } });
  let blancas = 0;
  for (const c of restoI) { const k = restoC.indexOf(c); if (k >= 0) { blancas++; restoC.splice(k, 1); } }
  return { negras, blancas };
}
export const estrellasMM = (usados: number, max: number) => (usados <= Math.ceil(max * 0.5) ? 3 : usados <= Math.ceil(max * 0.75) ? 2 : 1);
