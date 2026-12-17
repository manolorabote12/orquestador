// Lógica de Burbujas (tipo Bubble Shooter), sin pantalla para probarla con Node.
// Rejilla hexagonal: las filas alternan desplazadas media burbuja. Radio de burbuja = 1 unidad; ancho = COLS*2.
// Disparas con rebote en las paredes; 3 o más del mismo color explotan y lo que queda colgando cae.
// Especiales: bomba (explota alrededor), arcoíris (vale por cualquier color), piedra (solo cae), pájaro (objetivo: liberarlo).

export const COLS = 10;
export const ALTO_FILA = Math.sqrt(3);
export const FILAS_MAX = 13;               // si una burbuja llega a esta fila, se pierde
export const ANCHO = COLS * 2;

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export type Tipo = "color" | "bomba" | "arcoiris" | "piedra" | "pajaro";
export interface Bola { tipo: Tipo; color: number }        // color -1 para piedra/bomba/pájaro
export interface Fila { desplazada: boolean; celdas: (Bola | null)[] }
export interface Tablero { filas: Fila[] }

export const ancho = (f: Fila) => (f.desplazada ? COLS - 1 : COLS);
export const centro = (t: Tablero, r: number, c: number): [number, number] => [1 + c * 2 + (t.filas[r]?.desplazada ? 1 : 0), 1 + r * ALTO_FILA];

// ------------------------------------------------------------------ niveles

export type Objetivo = { tipo: "pajaros"; cant: number } | { tipo: "despejar" } | { tipo: "puntos"; meta: number };
export interface Nivel { n: number; colores: number; disparos: number; objetivo: Objetivo; filas: number; estrellas: [number, number, number]; bajaCada: number }

export function nivel(n: number): Nivel {
  const colores = n <= 3 ? 3 : n <= 10 ? 4 : n <= 25 ? 5 : 6;
  const filas = Math.min(9, 4 + Math.floor(n / 3));
  const tipo = n <= 2 ? "despejar" : (["pajaros", "despejar", "pajaros", "puntos"] as const)[n % 4];
  const celdas = filas * (COLS - 0.5);
  const facil = n <= 5 ? 4 : 0;
  const aprieta = Math.max(0.62, 1 - n * 0.014); // cada nivel un poco más justo
  const disparos = facil + Math.round(aprieta * (tipo === "despejar" ? Math.round(celdas / 1.9) + 10 : tipo === "pajaros" ? Math.round(celdas / 3.2) + 4 : Math.round(celdas / 2.1) + 6));
  const objetivo: Objetivo = tipo === "pajaros" ? { tipo, cant: Math.min(6, 2 + Math.floor(n / 5)) }
    : tipo === "puntos" ? { tipo, meta: Math.round(celdas * 24 / 100) * 100 } : { tipo: "despejar" };
  const base = Math.round(celdas * 25 / 100) * 100;
  return { n, colores, disparos, objetivo, filas, estrellas: [base, Math.round(base * 1.5 / 100) * 100, Math.round(base * 2.1 / 100) * 100], bajaCada: n < 6 ? 0 : Math.max(5, 9 - Math.floor(n / 10)) };
}

export function crear(niv: Nivel, az: Azar): Tablero {
  const t: Tablero = { filas: [] };
  for (let r = 0; r < niv.filas; r++) {
    const f: Fila = { desplazada: r % 2 === 1, celdas: [] };
    for (let c = 0; c < ancho(f); c++) {
      // Grupitos: con frecuencia repite el color del vecino de la izquierda o de arriba
      const izq = f.celdas[c - 1], arriba = r > 0 ? t.filas[r - 1].celdas[Math.min(c, ancho(t.filas[r - 1]) - 1)] : null;
      let color = Math.floor(az() * niv.colores);
      const p = az();
      if (p < 0.35 && izq?.tipo === "color") color = izq.color;
      else if (p < 0.55 && arriba?.tipo === "color") color = arriba.color;
      f.celdas.push({ tipo: "color", color });
    }
    t.filas.push(f);
  }
  // Piedras desde el nivel 8 y alguna bomba
  const todas = () => t.filas.flatMap((f, r) => f.celdas.map((b, c) => ({ r, c, b })));
  if (niv.n >= 8) for (let i = 0; i < Math.min(5, Math.floor(niv.n / 8)); i++) {
    const r = 1 + Math.floor(az() * (niv.filas - 1)), f = t.filas[r];
    f.celdas[Math.floor(az() * ancho(f))] = { tipo: "piedra", color: -1 };
  }
  if (niv.n >= 4) for (let i = 0; i < 1 + Math.floor(niv.n / 12); i++) {
    const cs = todas().filter((x) => x.b?.tipo === "color" && x.r >= 1);
    const x = cs[Math.floor(az() * cs.length)]; if (x) t.filas[x.r].celdas[x.c] = { tipo: "bomba", color: -1 };
  }
  if (niv.objetivo.tipo === "pajaros") {
    for (let i = 0; i < niv.objetivo.cant; i++) {
      const cs = todas().filter((x) => x.b?.tipo === "color" && x.r <= Math.max(1, niv.filas - 3 + Math.min(2, Math.floor(niv.n / 10))));
      const x = cs[Math.floor(az() * cs.length)]; if (x) t.filas[x.r].celdas[x.c] = { tipo: "pajaro", color: -1 };
    }
  }
  return t;
}

// ------------------------------------------------------------------ rejilla

export function vecinos(t: Tablero, r: number, c: number): [number, number][] {
  const out: [number, number][] = [[r, c - 1], [r, c + 1]];
  const d = t.filas[r]?.desplazada ?? (r % 2 === 1);
  for (const rr of [r - 1, r + 1]) {
    if (d) out.push([rr, c], [rr, c + 1]); else out.push([rr, c - 1], [rr, c]);
  }
  return out.filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < (t.filas[rr] ? ancho(t.filas[rr]) : (d === (rr % 2 === 1) ? COLS : COLS - 1)));
}
export const en = (t: Tablero, r: number, c: number): Bola | null => t.filas[r]?.celdas[c] ?? null;
export function poner(t: Tablero, r: number, c: number, b: Bola | null): void {
  while (t.filas.length <= r) {
    const anterior = t.filas[t.filas.length - 1];
    const f: Fila = { desplazada: anterior ? !anterior.desplazada : false, celdas: [] };
    f.celdas = Array(ancho(f)).fill(null);
    t.filas.push(f);
  }
  t.filas[r].celdas[c] = b;
}
export const cuantas = (t: Tablero, f: (b: Bola) => boolean = () => true) => t.filas.reduce((s, fi) => s + fi.celdas.filter((b) => b && f(b)).length, 0);
export function coloresEnJuego(t: Tablero): number[] {
  const s = new Set<number>(); for (const f of t.filas) for (const b of f.celdas) if (b?.tipo === "color") s.add(b.color);
  return [...s].sort();
}
export function filaMasBaja(t: Tablero): number {
  for (let r = t.filas.length - 1; r >= 0; r--) if (t.filas[r].celdas.some(Boolean)) return r;
  return -1;
}

// ------------------------------------------------------------------ disparo

export interface Trayectoria { puntos: [number, number][]; celda: [number, number] | null }
/** Recorre el disparo desde (x0, y0) con ángulo `ang` (0 = arriba, negativo izquierda), rebotando en las paredes. */
export function trayectoria(t: Tablero, x0: number, y0: number, ang: number): Trayectoria {
  let x = x0, y = y0, dx = Math.sin(ang), dy = -Math.cos(ang);
  const puntos: [number, number][] = [[x, y]];
  const paso = 0.12;
  for (let i = 0; i < 4000; i++) {
    x += dx * paso; y += dy * paso;
    if (x < 1) { x = 1 + (1 - x); dx = -dx; puntos.push([x, y]); }
    if (x > ANCHO - 1) { x = ANCHO - 1 - (x - (ANCHO - 1)); dx = -dx; puntos.push([x, y]); }
    let choca = y <= 1;
    if (!choca) {
      const r0 = Math.max(0, Math.floor((y - 1) / ALTO_FILA) - 1);
      for (let r = r0; r <= r0 + 2 && !choca; r++) {
        const f = t.filas[r]; if (!f) continue;
        for (let c = 0; c < f.celdas.length; c++) {
          if (!f.celdas[c]) continue;
          const [cx, cy] = centro(t, r, c);
          if ((cx - x) ** 2 + (cy - y) ** 2 < 1.75 * 1.75) { choca = true; break; }
        }
      }
    }
    if (choca) { puntos.push([x, y]); return { puntos, celda: encajar(t, x, y) }; }
  }
  return { puntos, celda: null };
}

/** La celda libre más cercana al punto donde se paró la burbuja (pegada a algo o al techo). */
export function encajar(t: Tablero, x: number, y: number): [number, number] | null {
  let mejor: [number, number] | null = null, d = Infinity;
  const rc = Math.round((y - 1) / ALTO_FILA);
  for (let r = Math.max(0, rc - 1); r <= rc + 1; r++) {
    const desplazada = t.filas[r]?.desplazada ?? (t.filas[0] ? (t.filas[0].desplazada ? r % 2 === 0 : r % 2 === 1) : r % 2 === 1);
    const n = desplazada ? COLS - 1 : COLS;
    for (let c = 0; c < n; c++) {
      if (en(t, r, c)) continue;
      const cx = 1 + c * 2 + (desplazada ? 1 : 0), cy = 1 + r * ALTO_FILA;
      // Tiene que estar pegada a algo (o en el techo)
      const pegada = r === 0 || vecinosDe(t, r, c, desplazada).some(([rr, cc]) => en(t, rr, cc));
      if (!pegada) continue;
      const dd = (cx - x) ** 2 + (cy - y) ** 2;
      if (dd < d) { d = dd; mejor = [r, c]; }
    }
  }
  return mejor;
}
function vecinosDe(t: Tablero, r: number, c: number, desplazada: boolean): [number, number][] {
  const out: [number, number][] = [[r, c - 1], [r, c + 1]];
  for (const rr of [r - 1, r + 1]) { if (desplazada) out.push([rr, c], [rr, c + 1]); else out.push([rr, c - 1], [rr, c]); }
  return out.filter(([rr, cc]) => rr >= 0 && cc >= 0);
}

// ------------------------------------------------------------------ resolver

export interface Resultado {
  explotan: [number, number, Bola][];     // explotan (grupo, bomba)
  caen: [number, number, Bola][];         // se quedan colgando y caen
  pajaros: number; puntos: number; bomba: [number, number] | null;
}

/** Coloca la bola disparada en (r, c) y resuelve grupos, bombas y lo que cae. */
export function colocar(t: Tablero, r: number, c: number, bola: Bola): Resultado {
  poner(t, r, c, bola);
  const res: Resultado = { explotan: [], caen: [], pajaros: 0, puntos: 0, bomba: null };
  const quitar = new Set<string>();
  const k = (rr: number, cc: number) => `${rr},${cc}`;
  // Bomba disparada: explota al llegar
  if (bola.tipo === "bomba") { res.bomba = [r, c]; for (const [rr, cc] of alrededor(t, r, c, 2)) quitar.add(k(rr, cc)); }
  else {
    // Arcoíris: toma el color del vecino que forme el grupo más grande
    let color = bola.color;
    if (bola.tipo === "arcoiris") {
      let mejor = -1, tam = 0;
      for (const [rr, cc] of vecinos(t, r, c)) {
        const v = en(t, rr, cc); if (v?.tipo !== "color") continue;
        const g = grupo(t, rr, cc, v.color).length;
        if (g > tam) { tam = g; mejor = v.color; }
      }
      color = mejor;
    }
    if (color >= 0) {
      const g = grupo(t, r, c, color, bola.tipo === "arcoiris");
      if (g.length >= 3) for (const [rr, cc] of g) quitar.add(k(rr, cc));
    }
  }
  // Las bombas de la rejilla que toque la explosión también estallan (en cadena)
  const cola = [...quitar];
  while (cola.length) {
    const [rr, cc] = cola.shift()!.split(",").map(Number);
    for (const [vr, vc] of vecinos(t, rr, cc)) {
      const v = en(t, vr, vc);
      if (v?.tipo === "bomba" && !quitar.has(k(vr, vc))) {
        res.bomba ??= [vr, vc];
        quitar.add(k(vr, vc));
        for (const [ar, ac] of alrededor(t, vr, vc, 1)) if (!quitar.has(k(ar, ac))) { quitar.add(k(ar, ac)); cola.push(k(ar, ac)); }
      }
    }
  }
  for (const s of quitar) {
    const [rr, cc] = s.split(",").map(Number);
    const b = en(t, rr, cc);
    if (!b || (b.tipo === "piedra" && bola.tipo !== "bomba" && !res.bomba)) continue; // la piedra solo se rompe con bombas
    res.explotan.push([rr, cc, b]);
    t.filas[rr].celdas[cc] = null;
  }
  // Lo que no está unido al techo cae
  const unido = new Set<string>();
  const pila: [number, number][] = [];
  t.filas[0]?.celdas.forEach((b, cc) => { if (b) { unido.add(k(0, cc)); pila.push([0, cc]); } });
  while (pila.length) {
    const [rr, cc] = pila.pop()!;
    for (const [vr, vc] of vecinos(t, rr, cc)) if (en(t, vr, vc) && !unido.has(k(vr, vc))) { unido.add(k(vr, vc)); pila.push([vr, vc]); }
  }
  t.filas.forEach((f, rr) => f.celdas.forEach((b, cc) => {
    if (b && !unido.has(k(rr, cc))) { res.caen.push([rr, cc, b]); f.celdas[cc] = null; }
  }));
  res.pajaros = [...res.explotan, ...res.caen].filter(([, , b]) => b.tipo === "pajaro").length;
  // Los pájaros también se liberan si explota una burbuja pegada a ellos
  if (res.explotan.length) {
    t.filas.forEach((f, rr) => f.celdas.forEach((b, cc) => {
      if (b?.tipo !== "pajaro") return;
      if (vecinos(t, rr, cc).some(([vr, vc]) => res.explotan.some(([er, ec]) => er === vr && ec === vc))) {
        res.explotan.push([rr, cc, b]); f.celdas[cc] = null; res.pajaros++;
      }
    }));
  }
  const n = res.explotan.length;
  res.puntos = n * 10 + (n > 3 ? (n - 3) * 15 : 0) + res.caen.length * 25 + res.pajaros * 150;
  while (t.filas.length && !t.filas[t.filas.length - 1].celdas.some(Boolean)) t.filas.pop();
  return res;
}

function grupo(t: Tablero, r: number, c: number, color: number, desdeComodin = false): [number, number][] {
  const vistos = new Set<string>([`${r},${c}`]), out: [number, number][] = [[r, c]], pila: [number, number][] = [[r, c]];
  while (pila.length) {
    const [rr, cc] = pila.pop()!;
    for (const [vr, vc] of vecinos(t, rr, cc)) {
      const v = en(t, vr, vc), kk = `${vr},${vc}`;
      if (!v || vistos.has(kk)) continue;
      if ((v.tipo === "color" && v.color === color) || v.tipo === "arcoiris") { vistos.add(kk); out.push([vr, vc]); pila.push([vr, vc]); }
    }
  }
  void desdeComodin;
  return out;
}

function alrededor(t: Tablero, r: number, c: number, radio: number): [number, number][] {
  const [x, y] = centro(t, r, c), out: [number, number][] = [];
  t.filas.forEach((f, rr) => f.celdas.forEach((b, cc) => {
    if (!b) return;
    const [bx, by] = centro(t, rr, cc);
    if ((bx - x) ** 2 + (by - y) ** 2 <= (radio * 2 + 0.2) ** 2) out.push([rr, cc]);
  }));
  return out;
}

/** Baja el techo: mete una fila nueva arriba (todo baja una fila). */
export function bajarTecho(t: Tablero, colores: number, az: Azar): void {
  const desplazada = !(t.filas[0]?.desplazada ?? true);
  const f: Fila = { desplazada, celdas: [] };
  const vivos = coloresEnJuego(t);
  const paleta = vivos.length ? vivos : Array.from({ length: colores }, (_, i) => i);
  for (let c = 0; c < ancho(f); c++) f.celdas.push({ tipo: "color", color: paleta[Math.floor(az() * paleta.length)] });
  t.filas.unshift(f);
}

/** Siguiente bola: siempre de un color que aún quede en el tablero (si no, sería imposible). */
export function siguiente(t: Tablero, colores: number, az: Azar): Bola {
  const vivos = coloresEnJuego(t);
  const paleta = vivos.length ? vivos : Array.from({ length: colores }, (_, i) => i);
  return { tipo: "color", color: paleta[Math.floor(az() * paleta.length)] };
}

export function cumplido(niv: Nivel, t: Tablero, pajarosLibres: number, puntos: number): boolean {
  if (niv.objetivo.tipo === "pajaros") return pajarosLibres >= niv.objetivo.cant;
  if (niv.objetivo.tipo === "puntos") return puntos >= niv.objetivo.meta;
  return cuantas(t, (b) => b.tipo !== "piedra") <= 3; // las 3 últimas caen solas («¡Limpieza!»)
}
export const perdido = (t: Tablero) => filaMasBaja(t) >= FILAS_MAX;
export const estrellasDe = (niv: Nivel, puntos: number) => (puntos >= niv.estrellas[2] ? 3 : puntos >= niv.estrellas[1] ? 2 : 1);
