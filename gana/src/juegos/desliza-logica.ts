// Puzle deslizante: un cuadro partido en fichas con un hueco. Se baraja con movimientos válidos (siempre tiene
// solución) y al tocar una ficha de la fila o columna del hueco se deslizan todas las de en medio.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export interface Nivel { n: number; tam: number; cuadro: number; numeros: boolean }
export function nivel(n: number): Nivel {
  const tam = n <= 6 ? 3 : n <= 25 ? 4 : 5;
  return { n, tam, cuadro: (n - 1) % 4, numeros: n <= 3 };
}

/** t[i] = número de la ficha en la posición i (0..tam²-2); el hueco es tam²-1. */
export type Tablero = number[];
export const hueco = (t: Tablero) => t.indexOf(t.length - 1);
export const resuelto = (t: Tablero) => t.every((v, i) => v === i);

/** Desliza hacia el hueco todas las fichas entre el hueco y la tocada (misma fila o columna). Devuelve cuántas movió. */
export function deslizar(t: Tablero, tam: number, i: number): number {
  const h = hueco(t), fh = Math.floor(h / tam), ch = h % tam, fi = Math.floor(i / tam), ci = i % tam;
  if (i === h || (fh !== fi && ch !== ci)) return 0;
  const paso = fh === fi ? (ci > ch ? 1 : -1) : (fi > fh ? tam : -tam);
  let pos = h, n = 0;
  while (pos !== i) { t[pos] = t[pos + paso]; pos += paso; n++; }
  t[i] = t.length - 1;
  return n;
}

export function crear(nv: Nivel, az: Azar): Tablero {
  const total = nv.tam * nv.tam;
  const t = [...Array(total).keys()];
  let previo = -1;
  for (let k = 0; k < total * 12 || resuelto(t); k++) {
    const h = hueco(t);
    const vs = [h - nv.tam, h + nv.tam, h % nv.tam ? h - 1 : -1, h % nv.tam < nv.tam - 1 ? h + 1 : -1].filter((v) => v >= 0 && v < total && v !== previo);
    const v = vs[Math.floor(az() * vs.length)];
    previo = h;
    deslizar(t, nv.tam, v);
  }
  return t;
}

/** Distancia Manhattan total (para la pista: busca el deslizamiento que más acerca). */
export function distancia(t: Tablero, tam: number): number {
  let d = 0;
  t.forEach((v, i) => { if (v !== t.length - 1) d += Math.abs(Math.floor(v / tam) - Math.floor(i / tam)) + Math.abs((v % tam) - (i % tam)); });
  return d;
}

/** Pista: el siguiente movimiento de una solución (búsqueda IDA* corta); si es muy largo, el que más acerca. */
export function pista(t: Tablero, tam: number): number {
  const h0 = hueco(t);
  const vecinos = (h: number) => [h - tam, h + tam, h % tam ? h - 1 : -1, h % tam < tam - 1 ? h + 1 : -1].filter((v) => v >= 0 && v < t.length);
  if (tam === 3) {
    let limite = distancia(t, tam), primero = -1, nodos = 0;
    const r = [...t];
    const buscar = (g: number, previo: number, h: number): number => {
      const f = g + distancia(r, tam);
      if (f > limite) return f;
      if (resuelto(r)) return -1;
      let min = Infinity;
      for (const v of vecinos(h)) {
        if (v === previo || ++nodos > 400000) continue;
        deslizar(r, tam, v);
        if (g === 0) primero = v;
        const x = buscar(g + 1, h, v);
        deslizar(r, tam, h);
        if (x === -1) return -1;
        min = Math.min(min, x);
      }
      return min;
    };
    for (let k = 0; k < 40; k++) { const x = buscar(0, -1, h0); if (x === -1) return primero; if (!isFinite(x)) break; limite = x; }
  }
  let mejor = -1, mejorD = Infinity;
  for (const v of vecinos(h0)) { const r = [...t]; deslizar(r, tam, v); const d = distancia(r, tam); if (d < mejorD) { mejorD = d; mejor = v; } }
  return mejor;
}

export function estrellasDe(movs: number, tam: number): number {
  const par = tam === 3 ? 30 : tam === 4 ? 110 : 260;
  return movs <= par ? 3 : movs <= par * 2 ? 2 : 1;
}
