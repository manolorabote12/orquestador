// Nonogramas (Picross): dibujos que salen con las pistas de filas y columnas. Se generan formas con «manchas»
// suaves y solo se aceptan las que un resolvedor línea a línea resuelve entero (solución única, sin adivinar).

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export function tamDe(n: number): number { return n <= 8 ? 5 : n <= 20 ? 6 : n <= 35 ? 8 : 10; }

/** Pistas de una línea: tamaños de los bloques seguidos (una línea vacía es [0]). */
export function pistas(linea: boolean[]): number[] {
  const p: number[] = [];
  let n = 0;
  for (const v of linea) { if (v) n++; else if (n) { p.push(n); n = 0; } }
  if (n) p.push(n);
  return p.length ? p : [0];
}

/** -1 desconocido, 0 vacío, 1 lleno. Rellena lo que se puede deducir de una línea. null si es imposible. */
export function deducirLinea(p: number[], linea: number[]): number[] | null {
  const L = linea.length, bloques = p[0] === 0 ? [] : p;
  const siempre1 = Array(L).fill(true), siempre0 = Array(L).fill(true);
  let alguna = false;
  const act = Array(L).fill(0);
  const poner = (b: number, desde: number): void => {
    if (b === bloques.length) {
      for (let i = desde; i < L; i++) if (linea[i] === 1) return;
      for (let i = 0; i < L; i++) { const v = i < desde ? act[i] : 0; if (v) siempre0[i] = false; else siempre1[i] = false; }
      alguna = true;
      return;
    }
    const len = bloques[b];
    let resto = 0;
    for (let k = b + 1; k < bloques.length; k++) resto += bloques[k] + 1;
    for (let s = desde; s + len + resto <= L; s++) {
      if (linea[s - 1] === 1 && s > desde) break; // no se puede dejar un lleno atrás
      let cabe = true;
      for (let i = desde; i < s; i++) if (linea[i] === 1) { cabe = false; break; }
      if (!cabe) break;
      for (let i = s; i < s + len; i++) if (linea[i] === 0) { cabe = false; break; }
      if (!cabe || linea[s + len] === 1) continue;
      for (let i = desde; i < s; i++) act[i] = 0;
      for (let i = s; i < s + len; i++) act[i] = 1;
      if (s + len < L) act[s + len] = 0;
      poner(b + 1, Math.min(L, s + len + 1));
    }
  };
  poner(0, 0);
  if (!alguna) return null;
  return linea.map((v, i) => (v !== -1 ? v : siempre1[i] ? 1 : siempre0[i] ? 0 : -1));
}

/** Resuelve solo con lógica de líneas. Devuelve la rejilla (con -1 si no llega). */
export function resolver(filasP: number[][], colsP: number[][]): number[][] | null {
  const n = filasP.length, m = colsP.length;
  const r = Array.from({ length: n }, () => Array(m).fill(-1));
  for (let vuelta = 0; vuelta < 100; vuelta++) {
    let cambio = false;
    for (let f = 0; f < n; f++) {
      const d = deducirLinea(filasP[f], r[f]);
      if (!d) return null;
      d.forEach((v, c) => { if (v !== r[f][c]) { r[f][c] = v; cambio = true; } });
    }
    for (let c = 0; c < m; c++) {
      const d = deducirLinea(colsP[c], r.map((x) => x[c]));
      if (!d) return null;
      d.forEach((v, f) => { if (v !== r[f][c]) { r[f][c] = v; cambio = true; } });
    }
    if (!cambio) break;
  }
  return r;
}

export interface Nonograma { tam: number; sol: boolean[][]; filas: number[][]; cols: number[][]; color: number }

export function crear(n: number): Nonograma {
  const tam = tamDe(n);
  for (let intento = 0; intento < 400; intento++) {
    const az = semilla(n * 4241 + intento * 131 + 7);
    // Manchas: ruido suavizado con simetría en la mitad de los niveles (parecen dibujos)
    let g = Array.from({ length: tam }, () => Array.from({ length: tam }, () => az() < 0.55));
    for (let k = 0; k < 2; k++) {
      g = g.map((fila, f) => fila.map((v, c) => {
        let s = 0;
        for (let df = -1; df <= 1; df++) for (let dc = -1; dc <= 1; dc++) s += g[f + df]?.[c + dc] ? 1 : 0;
        return s >= 5 || (s === 4 && v);
      }));
    }
    if (n % 2 === 0) g = g.map((fila) => fila.map((v, c) => (c < tam / 2 ? v : fila[tam - 1 - c])));
    const llenas = g.flat().filter(Boolean).length;
    if (llenas < tam * tam * 0.35 || llenas > tam * tam * 0.75) continue;
    const filas = g.map(pistas), cols = g[0].map((_, c) => pistas(g.map((x) => x[c])));
    const r = resolver(filas, cols);
    if (r && r.every((fila, f) => fila.every((v, c) => v === (g[f][c] ? 1 : 0)))) return { tam, sol: g, filas, cols, color: n % 6 };
  }
  // Muy raro: un marco simple siempre resoluble
  const sol = Array.from({ length: tam }, (_, f) => Array.from({ length: tam }, (_, c) => f === 0 || c === 0 || f === tam - 1 || c === tam - 1));
  return { tam, sol, filas: sol.map(pistas), cols: sol[0].map((_, c) => pistas(sol.map((x) => x[c]))), color: n % 6 };
}

/** 0 vacía, 1 rellena, 2 cruz. Ganas cuando las rellenas son justo las del dibujo. */
export const resuelto = (marcas: number[][], s: Nonograma) => marcas.every((fila, f) => fila.every((v, c) => (v === 1) === s.sol[f][c]));
/** ¿Esa fila/columna ya cumple sus pistas? (para tacharlas) */
export const lineaHecha = (p: number[], linea: number[]) => pistas(linea.map((v) => v === 1)).join() === p.join();
export function estrellasDe(errores: number): number { return errores === 0 ? 3 : errores <= 2 ? 2 : 1; }
