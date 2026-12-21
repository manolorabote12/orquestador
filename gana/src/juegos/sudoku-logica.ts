// Sudoku: generador con solución única (se quitan números mientras siga habiendo una sola solución),
// resolvedor con máscaras de bits y dificultad por nivel (cada vez menos números de partida).

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

const fila = (i: number) => Math.floor(i / 9), col = (i: number) => i % 9, caja = (i: number) => Math.floor(fila(i) / 3) * 3 + Math.floor(col(i) / 3);
/** Las 20 casillas que «ven» a cada casilla (misma fila, columna o caja). */
export const VECINAS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const v: number[] = [];
  for (let j = 0; j < 81; j++) if (j !== i && (fila(j) === fila(i) || col(j) === col(i) || caja(j) === caja(i))) v.push(j);
  return v;
});
const bits = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

/** Números posibles en una casilla (máscara: bit 1..9). */
export function posibles(r: number[], i: number): number {
  let usado = 0;
  for (const j of VECINAS[i]) if (r[j]) usado |= 1 << r[j];
  return 0b1111111110 & ~usado;
}

/** Cuenta soluciones (para en `limite`). Si `salida` se pasa, deja ahí la primera solución. */
export function contar(r0: number[], limite = 2, salida?: number[], az?: Azar): number {
  const r = [...r0];
  let n = 0;
  const paso = (): boolean => {
    let mejor = -1, mejorM = 0, mejorN = 10;
    for (let i = 0; i < 81; i++) {
      if (r[i]) continue;
      const m = posibles(r, i), b = bits(m);
      if (b === 0) return false;
      if (b < mejorN) { mejor = i; mejorM = m; mejorN = b; if (b === 1) break; }
    }
    if (mejor < 0) { n++; if (salida && n === 1) salida.splice(0, 81, ...r); return n >= limite; }
    const ds: number[] = [];
    for (let d = 1; d <= 9; d++) if (mejorM & (1 << d)) ds.push(d);
    if (az) for (let k = ds.length - 1; k > 0; k--) { const j = Math.floor(az() * (k + 1)); [ds[k], ds[j]] = [ds[j], ds[k]]; }
    for (const d of ds) { r[mejor] = d; if (paso()) return true; }
    r[mejor] = 0;
    return false;
  };
  paso();
  return n;
}

/** Números que se dan de partida según el nivel: 44 en el 1 y bajando hasta 25. */
export function pistasDe(n: number): number { return Math.max(25, 44 - Math.floor((n - 1) / 3)); }

export interface Sudoku { inicial: number[]; solucion: number[] }

export function crear(n: number): Sudoku {
  const az = semilla(n * 7907 + 3);
  const solucion: number[] = [];
  contar(Array(81).fill(0), 1, solucion, az);
  const inicial = [...solucion];
  const orden = [...Array(81).keys()];
  for (let k = 80; k > 0; k--) { const j = Math.floor(az() * (k + 1)); [orden[k], orden[j]] = [orden[j], orden[k]]; }
  let quedan = 81;
  const objetivo = pistasDe(n);
  for (const i of orden) {
    if (quedan <= objetivo) break;
    const v = inicial[i];
    inicial[i] = 0;
    if (contar(inicial, 2) !== 1) inicial[i] = v; else quedan--;
  }
  return { inicial, solucion };
}

/** Casillas que chocan con poner `v` en `i` (mismo número en fila, columna o caja). */
export function choques(r: number[], i: number, v: number): number[] { return VECINAS[i].filter((j) => r[j] === v); }

export const completo = (r: number[], s: number[]) => r.every((v, i) => v === s[i]);

/** ¿Está completa la fila, columna o caja de la casilla? (para el destello) */
export function grupos(r: number[], s: number[], i: number): ("fila" | "col" | "caja")[] {
  const g: ("fila" | "col" | "caja")[] = [];
  const ok = (f: (j: number) => boolean) => [...Array(81).keys()].filter(f).every((j) => r[j] === s[j]);
  if (ok((j) => fila(j) === fila(i))) g.push("fila");
  if (ok((j) => col(j) === col(i))) g.push("col");
  if (ok((j) => caja(j) === caja(i))) g.push("caja");
  return g;
}

/** Siguiente casilla que se puede deducir (la que tiene un solo número posible), para la pista. */
export function pista(r: number[], s: number[]): number {
  let mejor = -1, mejorN = 10;
  for (let i = 0; i < 81; i++) {
    if (r[i] === s[i]) continue;
    const b = r[i] ? 0 : bits(posibles(r, i));
    if (r[i]) return i; // primero, los errores
    if (b < mejorN) { mejor = i; mejorN = b; }
  }
  return mejor;
}

export function estrellasDe(errores: number, pistas: number): number { return errores + pistas === 0 ? 3 : errores + pistas <= 2 ? 2 : 1; }
export { fila, col, caja };
