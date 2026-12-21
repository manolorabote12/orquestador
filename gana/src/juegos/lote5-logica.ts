// Lógica pura del lote 5: Sopa de Letras, Une los Puntos, Dardos, Minigolf y Corredor.

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}
const barajar = <T>(a: T[], az: Azar) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// =============================================================== SOPA DE LETRAS
export const TEMAS: { nombre: string; palabras: string[] }[] = [
  { nombre: "Animales", palabras: ["PERRO", "GATO", "CABALLO", "OVEJA", "CONEJO", "TIGRE", "LEON", "ZORRO", "BURRO", "CERDO", "PATO", "OSO", "LOBO", "JIRAFA", "CEBRA"] },
  { nombre: "Frutas", palabras: ["MANZANA", "PERA", "UVA", "FRESA", "MELON", "SANDIA", "PLATANO", "NARANJA", "LIMON", "CEREZA", "KIWI", "PIÑA", "MANGO", "CIRUELA", "HIGO"] },
  { nombre: "Cocina", palabras: ["OLLA", "SARTEN", "PLATO", "VASO", "TENEDOR", "CUCHARA", "HORNO", "MESA", "TAZA", "JARRA", "CAZO", "RECETA", "SAL", "ACEITE", "HARINA"] },
  { nombre: "Colores", palabras: ["ROJO", "AZUL", "VERDE", "AMARILLO", "NEGRO", "BLANCO", "GRIS", "ROSA", "MORADO", "NARANJA", "MARRON", "DORADO", "PLATA", "CELESTE", "OCRE"] },
  { nombre: "El mar", palabras: ["OLA", "PLAYA", "ARENA", "BARCO", "FARO", "ISLA", "PEZ", "BALLENA", "DELFIN", "CONCHA", "ANCLA", "VELA", "PUERTO", "MAREA", "CORAL"] },
  { nombre: "Deportes", palabras: ["FUTBOL", "TENIS", "GOLF", "BOXEO", "RUGBY", "CICLISMO", "NATACION", "PADEL", "JUDO", "REMO", "ESQUI", "SURF", "VOLEY", "KARATE", "HOCKEY"] },
  { nombre: "La casa", palabras: ["PUERTA", "VENTANA", "TECHO", "PARED", "SUELO", "SALON", "BAÑO", "COCINA", "PATIO", "JARDIN", "ESCALERA", "SOFA", "CAMA", "ARMARIO", "LAMPARA"] },
  { nombre: "Oficios", palabras: ["MEDICO", "PANADERO", "PINTOR", "BOMBERO", "CARTERO", "MAESTRO", "PILOTO", "COCINERO", "JUEZ", "SASTRE", "MINERO", "GRANJERO", "ELECTRICISTA", "FONTANERO", "CARPINTERO"] },
  { nombre: "Música", palabras: ["PIANO", "GUITARRA", "VIOLIN", "TAMBOR", "FLAUTA", "ARPA", "TROMPETA", "CORO", "NOTA", "RITMO", "BANDA", "CANCION", "BAILE", "OPERA", "JAZZ"] },
  { nombre: "El tiempo", palabras: ["SOL", "LLUVIA", "NIEVE", "VIENTO", "NUBE", "RAYO", "TRUENO", "NIEBLA", "CALOR", "FRIO", "ARCOIRIS", "GRANIZO", "TORMENTA", "BRISA", "HIELO"] },
  { nombre: "Ciudad", palabras: ["CALLE", "PLAZA", "PARQUE", "MUSEO", "TEATRO", "HOTEL", "BANCO", "TIENDA", "PUENTE", "TORRE", "METRO", "AVENIDA", "MERCADO", "IGLESIA", "ESTACION"] },
  { nombre: "Circo", palabras: ["PAYASO", "MAGO", "CARPA", "PISTA", "ACROBATA", "MALABAR", "TRAPECIO", "ELEFANTE", "LEON", "FUNAMBULO", "GLOBO", "TAMBOR", "FOCO", "RISA", "NARIZ"] },
];

export type Dir8 = [number, number];
export interface Sopa { tam: number; letras: string[]; palabras: { p: string; celdas: number[] }[]; tema: string }

export function nivelSopa(n: number): Sopa {
  const tam = n <= 10 ? 8 : n <= 30 ? 10 : 11, az = semilla(n * 6143 + 1);
  const tema = TEMAS[(n - 1) % TEMAS.length];
  const dirs: Dir8[] = [[1, 0], [0, 1]];
  if (n > 5) dirs.push([1, 1], [1, -1]);
  if (n > 20) dirs.push([-1, 0], [0, -1], [-1, -1], [-1, 1]);
  const cuantas = Math.min(10, 5 + Math.floor(n / 4));
  for (let intento = 0; intento < 50; intento++) {
    const rej: string[] = Array(tam * tam).fill("");
    const elegidas = barajar(tema.palabras.filter((p) => p.length <= tam), az);
    const puestas: { p: string; celdas: number[] }[] = [];
    for (const p of elegidas) {
      if (puestas.length >= cuantas) break;
      for (let k = 0; k < 120; k++) {
        const [dx, dy] = dirs[Math.floor(az() * dirs.length)], x0 = Math.floor(az() * tam), y0 = Math.floor(az() * tam);
        const xf = x0 + dx * (p.length - 1), yf = y0 + dy * (p.length - 1);
        if (xf < 0 || xf >= tam || yf < 0 || yf >= tam) continue;
        const celdas = [...p].map((_, i) => (y0 + dy * i) * tam + x0 + dx * i);
        if (celdas.every((c, i) => !rej[c] || rej[c] === p[i])) { celdas.forEach((c, i) => (rej[c] = p[i])); puestas.push({ p, celdas }); break; }
      }
    }
    if (puestas.length < cuantas) continue;
    const relleno = "AAAAEEEEIIOOOUUSSRRNNLLDDCCTTMMPPBGVYQHFZJÑX";
    return { tam, letras: rej.map((l) => l || relleno[Math.floor(az() * relleno.length)]), palabras: puestas, tema: tema.nombre };
  }
  throw new Error("sopa");
}
/** Casillas entre a y b si están en línea (horizontal, vertical o diagonal); si no, null. */
export function linea(tam: number, a: number, b: number): number[] | null {
  const ax = a % tam, ay = Math.floor(a / tam), bx = b % tam, by = Math.floor(b / tam), dx = bx - ax, dy = by - ay;
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return null;
  const n = Math.max(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy);
  return [...Array(n + 1)].map((_, i) => (ay + sy * i) * tam + ax + sx * i);
}
/** La palabra que forma la selección (en cualquier sentido), o null. */
export function buscar(s: Sopa, celdas: number[], hechas: Set<string>): string | null {
  for (const w of s.palabras) {
    if (hechas.has(w.p) || w.celdas.length !== celdas.length) continue;
    if (w.celdas.every((c, i) => c === celdas[i]) || w.celdas.every((c, i) => c === celdas[celdas.length - 1 - i])) return w.p;
  }
  return null;
}

// =============================================================== UNE LOS PUNTOS
export interface Unir { tam: number; pares: [number, number][]; solucion: number[][] }
const vecinos4 = (tam: number, i: number) => { const x = i % tam, y = Math.floor(i / tam), v: number[] = []; if (x > 0) v.push(i - 1); if (x < tam - 1) v.push(i + 1); if (y > 0) v.push(i - tam); if (y < tam - 1) v.push(i + tam); return v; };
export const adyacentes = (tam: number, a: number, b: number) => vecinos4(tam, a).includes(b);

export function nivelUnir(n: number): Unir {
  const tam = n <= 6 ? 5 : n <= 18 ? 6 : n <= 35 ? 7 : 8, az = semilla(n * 7331 + 2);
  // Camino que recorre toda la rejilla (zigzag) y se baraja con «mordiscos» (backbite); luego se corta en tramos
  let camino: number[] = [];
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) camino.push(y * tam + (y % 2 ? tam - 1 - x : x));
  for (let k = 0; k < tam * tam * 40; k++) {
    if (az() < 0.5) camino.reverse();
    const fin = camino[camino.length - 1], vs = vecinos4(tam, fin).filter((v) => v !== camino[camino.length - 2]);
    const v = vs[Math.floor(az() * vs.length)], i = camino.indexOf(v);
    camino = [...camino.slice(0, i + 1), ...camino.slice(i + 1).reverse()];
  }
  const colores = Math.min(9, tam + Math.floor(az() * 2));
  for (let intento = 0; intento < 200; intento++) {
    const cortes: number[] = [];
    const total = camino.length;
    // Reparte longitudes de 3 o más que sumen el total
    let resto = total;
    for (let c = colores; c > 1; c--) { const max = resto - 3 * (c - 1), min = 3; const l = Math.max(min, Math.min(max, Math.round(resto / c + (az() - 0.5) * resto / c))); cortes.push(l); resto -= l; }
    cortes.push(resto);
    if (cortes.some((l) => l < 3)) continue;
    const solucion: number[][] = [];
    let p = 0;
    for (const l of cortes) { solucion.push(camino.slice(p, p + l)); p += l; }
    // Un tramo cuyos extremos estén pegados sería trivial: se rechaza
    if (solucion.some((s) => adyacentes(tam, s[0], s[s.length - 1]))) continue;
    return { tam, pares: solucion.map((s) => [s[0], s[s.length - 1]] as [number, number]), solucion };
  }
  const solucion = [camino];
  return { tam, pares: [[camino[0], camino[camino.length - 1]]], solucion };
}
/** Comprueba que cada camino une su pareja y que entre todos llenan el tablero. */
export function unirResuelto(u: Unir, caminos: number[][]): { unidos: number; lleno: boolean } {
  let unidos = 0;
  const usadas = new Set<number>();
  caminos.forEach((c, k) => {
    c.forEach((x) => usadas.add(x));
    const [a, b] = u.pares[k];
    const ok = c.length >= 2 && ((c[0] === a && c[c.length - 1] === b) || (c[0] === b && c[c.length - 1] === a)) && c.every((x, i) => !i || adyacentes(u.tam, c[i - 1], x));
    if (ok) unidos++;
  });
  return { unidos, lleno: usadas.size === u.tam * u.tam };
}

// =============================================================== DARDOS
export const SECTORES = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Puntos de un dardo en (x, y) relativo al centro, con r = radio de la diana (zona que puntúa). */
export function puntuar(x: number, y: number, r: number): { puntos: number; txt: string } {
  const d = Math.hypot(x, y) / r;
  if (d > 1) return { puntos: 0, txt: "Fuera" };
  if (d < 0.037) return { puntos: 50, txt: "¡Diana!" };
  if (d < 0.094) return { puntos: 25, txt: "25" };
  const ang = (Math.atan2(y, x) * 180) / Math.PI + 90 + 9; // 0° arriba (el 20), sentido horario
  const s = SECTORES[Math.floor((((ang % 360) + 360) % 360) / 18)];
  if (d >= 0.582 && d < 0.629) return { puntos: s * 3, txt: `Triple ${s}` };
  if (d >= 0.953) return { puntos: s * 2, txt: `Doble ${s}` };
  return { puntos: s, txt: String(s) };
}
export interface NivelDardos { objetivo: number; dardos: number; temblor: number; viento: number }
export function nivelDardos(n: number): NivelDardos {
  return { objetivo: Math.round(90 + n * 9), dardos: 6, temblor: Math.min(0.5, 0.16 + n * 0.008), viento: n > 10 ? Math.min(0.12, (n - 10) * 0.006) : 0 };
}
/** Punto de mira que tiembla (figura de Lissajous); a = amplitud relativa al radio. */
export const mira = (t: number, a: number): [number, number] => [Math.sin(t * 1.9) * a + Math.sin(t * 4.3) * a * 0.25, Math.sin(t * 2.6 + 1) * a + Math.cos(t * 3.7) * a * 0.25];
export const estrellasDardos = (puntos: number, objetivo: number) => (puntos >= objetivo * 1.4 ? 3 : puntos >= objetivo * 1.15 ? 2 : 1);

// =============================================================== MINIGOLF
export interface Seg { x1: number; y1: number; x2: number; y2: number }
export interface Hoyo { muros: Seg[]; salida: [number, number]; hoyo: [number, number]; par: number; topes: [number, number, number][]; poligono: [number, number][] }
const rect = (x: number, y: number, w: number, h: number): Seg[] => [{ x1: x, y1: y, x2: x + w, y2: y }, { x1: x + w, y1: y, x2: x + w, y2: y + h }, { x1: x + w, y1: y + h, x2: x, y2: y + h }, { x1: x, y1: y + h, x2: x, y2: y }];
const contorno = (p: [number, number][]): Seg[] => p.map((a, i) => { const b = p[(i + 1) % p.length]; return { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }; });

export function nivelGolf(n: number): Hoyo {
  const az = semilla(n * 2711 + 4), forma = (n - 1) % 5, espejo = Math.floor((n - 1) / 5) % 2 === 1;
  let poligono: [number, number][], salida: [number, number], hoyo: [number, number], par = 2;
  const extra: Seg[] = [], topes: [number, number, number][] = [];
  if (forma === 0) { poligono = [[60, 90], [300, 90], [300, 580], [60, 580]]; salida = [180, 530]; hoyo = [180, 150]; }
  else if (forma === 1) { poligono = [[40, 90], [320, 90], [320, 230], [170, 230], [170, 580], [40, 580]]; salida = [105, 530]; hoyo = [270, 160]; }
  else if (forma === 2) { poligono = [[40, 90], [320, 90], [320, 580], [40, 580]]; salida = [100, 530]; hoyo = [260, 150]; extra.push(...rect(40, 300, 200, 26)); par = 3; }
  else if (forma === 3) { poligono = [[40, 90], [320, 90], [320, 580], [40, 580]]; salida = [270, 530]; hoyo = [90, 150]; extra.push(...rect(120, 220, 200, 24), ...rect(40, 400, 200, 24)); par = 3; }
  else { poligono = [[40, 90], [320, 90], [320, 580], [40, 580]]; salida = [180, 540]; hoyo = [180, 140]; extra.push(...rect(155, 300, 50, 50)); par = 2; }
  // Topes redondos que rebotan, más con el nivel (lejos de la salida y del hoyo)
  const cuantos = Math.min(4, Math.floor(n / 4));
  for (let k = 0; k < cuantos * 20 && topes.length < cuantos; k++) {
    const x = 70 + az() * 220, y = 130 + az() * 380;
    if (Math.hypot(x - salida[0], y - salida[1]) < 70 || Math.hypot(x - hoyo[0], y - hoyo[1]) < 70) continue;
    if (!dentroPoligono(poligono, x, y) || extra.some((s) => distSeg(s, x, y) < 40)) continue;
    topes.push([x, y, 16]);
  }
  if (topes.length >= 2) par++;
  const m = (p: [number, number]): [number, number] => (espejo ? [360 - p[0], p[1]] : p);
  const ms = (s: Seg): Seg => (espejo ? { x1: 360 - s.x1, y1: s.y1, x2: 360 - s.x2, y2: s.y2 } : s);
  poligono = poligono.map(m);
  return { muros: [...contorno(poligono), ...extra.map(ms)], salida: m(salida), hoyo: m(hoyo), par, topes: topes.map(([x, y, r]) => [...m([x, y]), r] as [number, number, number]), poligono };
}
export function dentroPoligono(p: [number, number][], x: number, y: number): boolean {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  return d;
}
function distSeg(s: Seg, x: number, y: number): number {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / l));
  return Math.hypot(x - (s.x1 + t * dx), y - (s.y1 + t * dy));
}
export interface BolaGolf { x: number; y: number; vx: number; vy: number }
export const RADIO_GOLF = 8;
/** Física en pasitos: rozamiento, rebote en muros y topes. Devuelve los golpes contra muros y si ha entrado. */
export function pasoGolf(h: Hoyo, b: BolaGolf, dt: number): { rebotes: number; dentro: boolean; parada: boolean } {
  let rebotes = 0;
  const pasos = Math.ceil(dt / 0.003);
  for (let s = 0; s < pasos; s++) {
    const d = dt / pasos;
    const v = Math.hypot(b.vx, b.vy);
    if (v > 0) { const nv = Math.max(0, v - 260 * d); b.vx *= nv / v; b.vy *= nv / v; }
    b.x += b.vx * d; b.y += b.vy * d;
    for (const m of h.muros) {
      const dx = m.x2 - m.x1, dy = m.y2 - m.y1, l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((b.x - m.x1) * dx + (b.y - m.y1) * dy) / l));
      const px = m.x1 + t * dx, py = m.y1 + t * dy, ex = b.x - px, ey = b.y - py, dist = Math.hypot(ex, ey);
      if (dist < RADIO_GOLF && dist > 0) {
        const nx = ex / dist, ny = ey / dist, dot = b.vx * nx + b.vy * ny;
        if (dot < 0) { b.vx -= 1.8 * dot * nx; b.vy -= 1.8 * dot * ny; rebotes++; }
        b.x = px + nx * RADIO_GOLF; b.y = py + ny * RADIO_GOLF;
      }
    }
    for (const [tx, ty, tr] of h.topes) {
      const ex = b.x - tx, ey = b.y - ty, dist = Math.hypot(ex, ey);
      if (dist < tr + RADIO_GOLF && dist > 0) {
        const nx = ex / dist, ny = ey / dist, dot = b.vx * nx + b.vy * ny;
        if (dot < 0) { b.vx -= 2.1 * dot * nx; b.vy -= 2.1 * dot * ny; rebotes++; } // los topes dan un empujón
        b.x = tx + nx * (tr + RADIO_GOLF); b.y = ty + ny * (tr + RADIO_GOLF);
      }
    }
    // El hoyo: si pasa cerca y despacio, cae; si pasa cerca rápido, se desvía un poco
    const hx = h.hoyo[0] - b.x, hy = h.hoyo[1] - b.y, hd = Math.hypot(hx, hy), vv = Math.hypot(b.vx, b.vy);
    if (hd < 11 && vv < 330) return { rebotes, dentro: true, parada: true };
    if (hd < 13) { b.vx += (hx / hd) * 600 * d; b.vy += (hy / hd) * 600 * d; }
  }
  return { rebotes, dentro: false, parada: Math.hypot(b.vx, b.vy) < 4 };
}
export const estrellasGolf = (golpes: number, par: number) => (golpes <= par - 1 ? 3 : golpes <= par ? 3 : golpes <= par + 1 ? 2 : 1);

// =============================================================== CORREDOR
export interface Obstaculo { x: number; tipo: "barril" | "caja2" | "hoyo" | "pajaro"; w: number; h: number; y: number; pasado: boolean }
export interface Moneda { x: number; y: number; cogida: boolean }
export interface Corredor { y: number; vy: number; saltos: number; distancia: number; meta: number; velocidad: number; obstaculos: Obstaculo[]; monedas: Moneda[]; az: Azar; n: number; ultimoX: number; agachado: boolean }
export const SUELO_C = 520, JUGADOR_X = 90, JUG_W = 40, JUG_H = 52, SALTO = -640, GRAV_C = 1900;
export function nivelCorredor(n: number): Corredor {
  const c: Corredor = { y: SUELO_C, vy: 0, saltos: 0, distancia: 0, meta: 2400 + Math.min(40, n) * 160, velocidad: Math.min(430, 260 + n * 5), obstaculos: [], monedas: [], az: semilla(n * 5009 + 3), n, ultimoX: 500, agachado: false };
  rellenar(c);
  return c;
}
function rellenar(c: Corredor): void {
  while (c.ultimoX < 900) {
    const az = c.az, nivel = c.n;
    const opciones: Obstaculo["tipo"][] = ["barril", "barril"];
    if (nivel >= 3) opciones.push("caja2");
    if (nivel >= 6) opciones.push("hoyo");
    if (nivel >= 10) opciones.push("pajaro");
    const tipo = opciones[Math.floor(az() * opciones.length)];
    const o: Obstaculo = tipo === "barril" ? { x: c.ultimoX, tipo, w: 34, h: 44, y: SUELO_C - 44, pasado: false }
      : tipo === "caja2" ? { x: c.ultimoX, tipo, w: 40, h: 80, y: SUELO_C - 80, pasado: false }
      : tipo === "hoyo" ? { x: c.ultimoX, tipo, w: 70 + Math.min(40, nivel * 2), h: 200, y: SUELO_C, pasado: false }
      : { x: c.ultimoX, tipo, w: 40, h: 30, y: SUELO_C - JUG_H - 34, pasado: false }; // pájaro: hay que agacharse o no saltar
    c.obstaculos.push(o);
    // Monedas en arco sobre los obstáculos (premio por saltar bien)
    if (tipo !== "pajaro") for (let k = 0; k < 5; k++) c.monedas.push({ x: o.x + o.w / 2 + (k - 2) * 30, y: SUELO_C - 110 - Math.sin((k / 4) * Math.PI) * 50 - (tipo === "caja2" ? 50 : 0), cogida: false });
    // Separación mínima: lo que dura un salto a esta velocidad, más un margen que se acorta con el nivel
    const aire = (2 * -SALTO) / GRAV_C, hueco = c.velocidad * aire * (1.25 + Math.max(0, 1.2 - nivel * 0.03)) + az() * 180;
    c.ultimoX += o.w + hueco;
  }
}
export function saltar(c: Corredor): boolean {
  if (c.saltos >= 2) return false;
  c.vy = c.saltos === 0 ? SALTO : SALTO * 0.85; c.saltos++;
  return true;
}
/** Avanza; devuelve los sucesos de este paso. */
export function pasoCorredor(c: Corredor, dt: number): { choque: boolean; monedas: number; aterriza: boolean } {
  const dx = c.velocidad * dt;
  c.distancia += dx; c.ultimoX -= dx;
  for (const o of c.obstaculos) o.x -= dx;
  for (const m of c.monedas) m.x -= dx;
  c.obstaculos = c.obstaculos.filter((o) => o.x + o.w > -50);
  c.monedas = c.monedas.filter((m) => m.x > -30);
  rellenar(c);
  c.vy += GRAV_C * dt; c.y += c.vy * dt;
  const sobreHoyo = c.obstaculos.some((o) => o.tipo === "hoyo" && JUGADOR_X - JUG_W / 2 + 8 > o.x && JUGADOR_X + JUG_W / 2 - 8 < o.x + o.w);
  let aterriza = false;
  if (!sobreHoyo && c.y >= SUELO_C && c.vy >= 0) { if (c.saltos) aterriza = true; c.y = SUELO_C; c.vy = 0; c.saltos = 0; }
  const alto = c.agachado && c.saltos === 0 ? JUG_H * 0.5 : JUG_H;
  const jx1 = JUGADOR_X - JUG_W / 2 + 6, jx2 = JUGADOR_X + JUG_W / 2 - 6, jy1 = c.y - alto + 4, jy2 = c.y - 2;
  let choque = c.y > SUELO_C + 60; // caer al hoyo
  for (const o of c.obstaculos) {
    if (o.tipo === "hoyo") continue;
    if (jx2 > o.x + 4 && jx1 < o.x + o.w - 4 && jy2 > o.y + 4 && jy1 < o.y + o.h - 2) choque = true;
  }
  let monedas = 0;
  for (const m of c.monedas) if (!m.cogida && Math.abs(m.x - JUGADOR_X) < 26 && m.y > jy1 - 14 && m.y < jy2 + 14) { m.cogida = true; monedas++; }
  return { choque, monedas, aterriza };
}
