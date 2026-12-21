// Buscaminas sin adivinar: el primer toque siempre abre una zona y el tablero se puede resolver solo con lógica
// (se reparten minas hasta que el resolvedor llega al final sin tener que jugársela).

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export interface Nivel { n: number; filas: number; cols: number; minas: number }
export function nivel(n: number): Nivel {
  const filas = Math.min(14, 8 + Math.floor((n - 1) / 6)), cols = Math.min(10, 7 + Math.floor((n - 1) / 10));
  const densidad = Math.min(0.2, 0.11 + (n - 1) * 0.0025);
  return { n, filas, cols, minas: Math.round(filas * cols * densidad) };
}

export function vecinas(nv: { filas: number; cols: number }, i: number): number[] {
  const f = Math.floor(i / nv.cols), c = i % nv.cols, v: number[] = [];
  for (let df = -1; df <= 1; df++) for (let dc = -1; dc <= 1; dc++) {
    if (!df && !dc) continue;
    const ff = f + df, cc = c + dc;
    if (ff >= 0 && ff < nv.filas && cc >= 0 && cc < nv.cols) v.push(ff * nv.cols + cc);
  }
  return v;
}

export interface Tablero { minas: boolean[]; numeros: number[] }

function numerar(nv: Nivel, minas: boolean[]): number[] { return minas.map((_, i) => vecinas(nv, i).filter((j) => minas[j]).length); }

/** Abre la casilla y, si es un 0, todo lo que la rodea (en cascada). Devuelve las casillas abiertas en orden. */
export function abrir(nv: Nivel, t: Tablero, abiertas: boolean[], i: number, marcas?: boolean[]): number[] {
  const hechas: number[] = [], cola = [i];
  while (cola.length) {
    const k = cola.shift()!;
    if (abiertas[k] || marcas?.[k]) continue;
    abiertas[k] = true; hechas.push(k);
    if (!t.minas[k] && t.numeros[k] === 0) for (const j of vecinas(nv, k)) if (!abiertas[j]) cola.push(j);
  }
  return hechas;
}

/** Resolvedor lógico (reglas simples + subconjuntos). true si abre todo sin adivinar. */
export function sinAdivinar(nv: Nivel, t: Tablero, inicio: number): boolean {
  const total = nv.filas * nv.cols, abiertas = Array(total).fill(false), minas = Array(total).fill(false);
  abrir(nv, t, abiertas, inicio);
  for (let vuelta = 0; vuelta < 400; vuelta++) {
    let cambio = false;
    const restr: { celdas: number[]; minas: number }[] = [];
    for (let i = 0; i < total; i++) {
      if (!abiertas[i] || t.numeros[i] === 0) continue;
      const vs = vecinas(nv, i), cerr = vs.filter((j) => !abiertas[j] && !minas[j]), marc = vs.filter((j) => minas[j]).length;
      if (!cerr.length) continue;
      const faltan = t.numeros[i] - marc;
      if (faltan === 0) { for (const j of cerr) abrir(nv, t, abiertas, j, minas); cambio = true; }
      else if (faltan === cerr.length) { for (const j of cerr) minas[j] = true; cambio = true; }
      else restr.push({ celdas: cerr, minas: faltan });
    }
    if (!cambio) { // subconjuntos: si A ⊂ B, lo que sobra de B lleva B.minas - A.minas
      for (const a of restr) for (const b of restr) {
        if (a === b || a.celdas.length >= b.celdas.length || !a.celdas.every((x) => b.celdas.includes(x))) continue;
        const resto = b.celdas.filter((x) => !a.celdas.includes(x)), m = b.minas - a.minas;
        if (m === 0) { for (const j of resto) if (!abiertas[j]) { abrir(nv, t, abiertas, j, minas); cambio = true; } }
        else if (m === resto.length) { for (const j of resto) if (!minas[j]) { minas[j] = true; cambio = true; } }
      }
    }
    if (!cambio) break;
  }
  for (let i = 0; i < total; i++) if (!t.minas[i] && !abiertas[i]) return false;
  return true;
}

/** Reparte las minas lejos del primer toque, buscando un tablero que se resuelva sin adivinar. */
export function crear(nv: Nivel, az: Azar, primera: number): Tablero {
  const total = nv.filas * nv.cols, libres = new Set([primera, ...vecinas(nv, primera)]);
  let ultimo: Tablero | null = null;
  for (let intento = 0; intento < 300; intento++) {
    const minas = Array(total).fill(false);
    let puestas = 0;
    while (puestas < nv.minas) { const k = Math.floor(az() * total); if (!minas[k] && !libres.has(k)) { minas[k] = true; puestas++; } }
    const t = { minas, numeros: numerar(nv, minas) };
    ultimo = t;
    if (sinAdivinar(nv, t, primera)) return t;
  }
  return ultimo!;
}

export const ganada = (t: Tablero, abiertas: boolean[]) => abiertas.every((a, i) => a || t.minas[i]);
export function estrellasDe(segundos: number, nv: Nivel, vidasUsadas: number): number {
  const par = nv.filas * nv.cols * 0.9;
  return vidasUsadas > 0 ? 1 : segundos <= par ? 3 : segundos <= par * 2 ? 2 : 1;
}
