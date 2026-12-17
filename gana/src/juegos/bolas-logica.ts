// Lógica de Ordenar Bolas, sin pantalla para probarla con Node.
// Tubos de 4 bolas; se mueve la bola de arriba (y las del mismo color que tenga debajo) a un tubo vacío o con el
// mismo color arriba y sitio libre. Gana quien deja cada tubo lleno de un solo color.
// Un solucionador comprueba que cada nivel tiene solución, da pistas y fija las estrellas por movimientos.

export const CAP = 4;
export type Tubo = number[];          // de abajo a arriba; color 0..8
export interface Nivel { n: number; colores: number; vacios: number; misterio: boolean }

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export function nivel(n: number): Nivel {
  const colores = Math.min(9, 3 + Math.floor((n - 1) / 3));
  // Bolas ocultas: desde el 15 uno de cada 3 niveles; desde el 24, uno de cada 2.
  const misterio = n >= 24 ? n % 2 === 0 : n >= 15 && n % 3 === 0;
  return { n, colores, vacios: 2, misterio };
}

const tope = (t: Tubo) => (t.length ? t[t.length - 1] : -1);
/** Cuántas bolas iguales hay arriba del todo. */
export function racha(t: Tubo): number { let k = 0; for (let i = t.length - 1; i >= 0 && t[i] === t[t.length - 1]; i--) k++; return k; }
export const completo = (t: Tubo) => t.length === CAP && t.every((b) => b === t[0]);

export function puede(ts: Tubo[], a: number, b: number): boolean {
  if (a === b || !ts[a].length || ts[b].length >= CAP) return false;
  return !ts[b].length || tope(ts[b]) === tope(ts[a]);
}

/** Mueve todas las bolas iguales de arriba que quepan. Devuelve cuántas se movieron. */
export function mover(ts: Tubo[], a: number, b: number): number {
  if (!puede(ts, a, b)) return 0;
  const n = Math.min(racha(ts[a]), CAP - ts[b].length);
  for (let i = 0; i < n; i++) ts[b].push(ts[a].pop()!);
  return n;
}

export const resuelto = (ts: Tubo[]) => ts.every((t) => !t.length || completo(t));

const clave = (ts: Tubo[]) => ts.map((t) => t.join("")).sort().join("|");

/** Busca una solución (no necesariamente la más corta). null si no hay o si se pasa del límite. */
export function resolver(inicio: Tubo[], limite = 60000): [number, number][] | null {
  const vistos = new Set<string>();
  const camino: [number, number][] = [];
  let pasos = 0;
  const dfs = (ts: Tubo[]): boolean => {
    if (resuelto(ts)) return true;
    if (++pasos > limite) return false;
    const k = clave(ts);
    if (vistos.has(k)) return false;
    vistos.add(k);
    // Primero los movimientos que juntan colores (mejor orden = solución más corta)
    const jugadas: [number, number, number][] = [];
    for (let a = 0; a < ts.length; a++) {
      if (!ts[a].length || completo(ts[a])) continue;
      const r = racha(ts[a]);
      for (let b = 0; b < ts.length; b++) {
        if (!puede(ts, a, b)) continue;
        if (!ts[b].length && r === ts[a].length) continue;          // mover un tubo de un color a uno vacío no sirve
        const valor = ts[b].length ? 10 + racha(ts[b]) : 0;
        jugadas.push([a, b, valor]);
      }
    }
    jugadas.sort((x, y) => y[2] - x[2]);
    let vacioProbado = false;
    for (const [a, b] of jugadas) {
      if (!ts[b].length) { if (vacioProbado) continue; vacioProbado = true; } // todos los vacíos son iguales
      const copia = ts.map((t) => [...t]);
      mover(copia, a, b);
      camino.push([a, b]);
      if (dfs(copia)) return true;
      camino.pop();
    }
    return false;
  };
  return dfs(inicio.map((t) => [...t])) ? [...camino] : null;
}

export interface Partida { tubos: Tubo[]; solucion: number; }

/** Reparte las bolas al azar hasta que salga un nivel con solución y sin tubos ya hechos. */
export function crear(niv: Nivel, az: Azar): Partida {
  for (let intento = 0; intento < 200; intento++) {
    const bolas: number[] = [];
    for (let c = 0; c < niv.colores; c++) for (let k = 0; k < CAP; k++) bolas.push(c);
    for (let i = bolas.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [bolas[i], bolas[j]] = [bolas[j], bolas[i]]; }
    const tubos: Tubo[] = [];
    for (let c = 0; c < niv.colores; c++) tubos.push(bolas.slice(c * CAP, (c + 1) * CAP));
    for (let v = 0; v < niv.vacios; v++) tubos.push([]);
    if (tubos.some((t) => t.length && (completo(t) || racha(t) >= 3))) continue;
    const sol = resolver(tubos);
    if (sol) return { tubos, solucion: sol.length };
  }
  throw new Error("sin nivel");
}

/** Pista: el primer movimiento de una solución desde aquí (o null si ya no tiene solución). */
export function pista(ts: Tubo[]): [number, number] | null {
  const s = resolver(ts, 30000);
  return s && s.length ? s[0] : null;
}

/** Estrellas por movimientos comparados con la solución del solucionador. */
export function estrellasDe(movs: number, solucion: number): number {
  return movs <= Math.ceil(solucion * 1.1) ? 3 : movs <= Math.ceil(solucion * 1.5) ? 2 : 1;
}

/** Bolas ocultas (modo misterio): todas menos la de arriba de cada tubo empiezan tapadas. */
export function ocultas(ts: Tubo[]): boolean[][] { return ts.map((t) => t.map((_, i) => i < t.length - 1)); }
