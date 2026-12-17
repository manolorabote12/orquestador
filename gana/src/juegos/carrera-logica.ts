// Lógica de Carrera Loca (carretera en falso 3D, como los arcade de carreras clásicos), sin pantalla para probarla con Node.
// La carretera es una lista de segmentos con curva y altura; el coche acelera solo, tú giras y usas el nitro.
// Rivales con su propia velocidad, monedas, latas de nitro, manchas de aceite y cosas en la cuneta que te frenan.
// Al llegar a la meta: puesto (1º-5º) → estrellas y monedas para el taller (motor, agarre, nitro, aceleración).

export const SEG = 200;            // largo de un segmento
export const ANCHO = 2000;         // medio ancho de la carretera en unidades del mundo
export const RIVALES = 4;
export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

export type Tema = "campo" | "desierto" | "noche";
export type TipoCosa = "arbol" | "pino" | "cartel" | "casa" | "molino" | "roca" | "cactus" | "farola";
export interface Cosa { tipo: TipoCosa; x: number }          // x en anchos de carretera (|x| > 1.2 = cuneta)
export interface Recogible { tipo: "moneda" | "nitro" | "mancha"; x: number; cogido?: boolean }
export interface Segmento { i: number; curva: number; y1: number; y2: number; cosas: Cosa[]; recogibles: Recogible[] }
export interface Circuito { n: number; tema: Tema; segmentos: Segmento[]; largo: number; vueltas: 1 }

const COSAS: Record<Tema, TipoCosa[]> = {
  campo: ["arbol", "arbol", "pino", "casa", "molino", "cartel", "roca"],
  desierto: ["cactus", "cactus", "roca", "roca", "cartel", "casa"],
  noche: ["farola", "farola", "cartel", "casa", "arbol", "pino"],
};
export const temaDe = (n: number): Tema => (["campo", "desierto", "noche"] as Tema[])[Math.floor((n - 1) / 4) % 3];

const suave = (a: number, b: number, k: number) => a + (b - a) * ((-Math.cos(k * Math.PI) / 2) + 0.5);

/** Circuito del nivel n: siempre el mismo para el mismo n; más largo y con más curvas al subir. */
export function circuito(n: number): Circuito {
  const az = semilla(n * 131 + 7);
  const tema = temaDe(n);
  const seg: Segmento[] = [];
  let y = 0;
  const tramo = (entra: number, dura: number, sale: number, curva: number, alto: number) => {
    const y0 = y, y1 = y + alto * SEG, total = entra + dura + sale;
    for (let k = 0; k < total; k++) {
      const c = k < entra ? suave(0, curva, k / entra) : k < entra + dura ? curva : suave(curva, 0, (k - entra - dura) / sale);
      const ya = suave(y0, y1, k / total), yb = suave(y0, y1, (k + 1) / total);
      seg.push({ i: seg.length, curva: c, y1: ya, y2: yb, cosas: [], recogibles: [] });
    }
    y = y1;
  };
  tramo(10, 40, 10, 0, 0); // salida recta
  const largo = 3000 + Math.min(n, 20) * 100;
  const fuerza = 2 + Math.min(4, n * 0.25);
  while (seg.length < largo) {
    const r = az();
    const dura = 25 + Math.floor(az() * 50);
    const curva = r < 0.3 ? 0 : (az() < 0.5 ? -1 : 1) * (1 + az() * fuerza);
    const alto = az() < 0.45 ? (az() - 0.5) * (40 + n * 2) : 0;
    tramo(15 + Math.floor(az() * 15), dura, 15 + Math.floor(az() * 15), curva, alto);
  }
  tramo(10, 60, 10, 0, -y / SEG * 0.3); // recta final hacia la meta
  // Cosas en la cuneta (más juntas en las curvas para que dé sensación de velocidad)
  const tipos = COSAS[tema];
  for (const s of seg) {
    if (s.i < 8) continue;
    if (s.i % 3 === 0 && az() < 0.55) s.cosas.push({ tipo: tipos[Math.floor(az() * tipos.length)], x: -(1.5 + az() * 2.5) });
    if (s.i % 3 === 1 && az() < 0.55) s.cosas.push({ tipo: tipos[Math.floor(az() * tipos.length)], x: 1.5 + az() * 2.5 });
    if (tema === "noche" && s.i % 20 === 0) { s.cosas.push({ tipo: "farola", x: -1.3 }, { tipo: "farola", x: 1.3 }); }
  }
  // Filas de monedas, latas de nitro y manchas de aceite
  for (let i = 60; i < seg.length - 80; i += 30 + Math.floor(az() * 40)) {
    const x = (az() - 0.5) * 1.4, r = az();
    if (r < 0.65) for (let k = 0; k < 6; k++) seg[i + k * 3].recogibles.push({ tipo: "moneda", x });
    else if (r < 0.85) seg[i].recogibles.push({ tipo: "nitro", x });
    else if (n >= 3) seg[i].recogibles.push({ tipo: "mancha", x });
  }
  return { n, tema, segmentos: seg, largo: seg.length * SEG, vueltas: 1 };
}

export function segmentoEn(c: Circuito, z: number): Segmento {
  const l = c.segmentos.length;
  return c.segmentos[((Math.floor(z / SEG) % l) + l) % l];
}

// ------------------------------------------------------------------ taller

export type Mejora = "motor" | "aceleracion" | "agarre" | "nitro";
export const MEJORAS: Record<Mejora, { nombre: string; texto: string }> = {
  motor: { nombre: "Motor", texto: "Más velocidad punta" },
  aceleracion: { nombre: "Aceleración", texto: "Arranca y recupera antes" },
  agarre: { nombre: "Ruedas", texto: "Las curvas te sacan menos" },
  nitro: { nombre: "Nitro", texto: "Turbo más largo" },
};
export const MAX_MEJORA = 5;
export const precioMejora = (nivel: number) => [150, 300, 550, 900, 1400][nivel] ?? Infinity;
export interface Garaje { motor: number; aceleracion: number; agarre: number; nitro: number }
export const garajeNuevo = (): Garaje => ({ motor: 0, aceleracion: 0, agarre: 0, nitro: 0 });

// ------------------------------------------------------------------ carrera

export interface Coche { z: number; x: number; vel: number; max: number; nombre: number }
export interface Estado {
  c: Circuito; t: number; cuenta: number;          // cuenta atrás antes de salir
  z: number; x: number; vel: number; giro: number;
  nitro: number; nitroActivo: number; patina: number; golpe: number;
  monedas: number; rivales: Coche[]; fin: boolean; puesto: number; tiempoFinal: number;
  g: Garaje;
}

export const velMax = (g: Garaje) => 11000 * (1 + 0.06 * g.motor);
const acel = (g: Garaje) => 4200 * (1 + 0.15 * g.aceleracion);
const agarre = (g: Garaje) => 1 - 0.09 * g.agarre;
const duracionNitro = (g: Garaje) => 2.2 + 0.5 * g.nitro;

export function nueva(n: number, g: Garaje): Estado {
  const c = circuito(n);
  // Rivales: salen delante en parrilla; son más rápidos en niveles altos y el primero siempre es el «jefe».
  const dific = Math.min(1, (n - 1) / 18);
  const rivales: Coche[] = Array.from({ length: RIVALES }, (_, i) => ({
    z: SEG * (6 + i * 4), x: i % 2 ? 0.45 : -0.45, vel: 0,
    max: 11000 * (0.84 + dific * 0.2 + (RIVALES - i) * 0.025), nombre: i,
  }));
  return { c, t: 0, cuenta: 3, z: 0, x: 0, vel: 0, giro: 0, nitro: 1, nitroActivo: 0, patina: 0, golpe: 0, monedas: 0, rivales, fin: false, puesto: RIVALES + 1, tiempoFinal: 0, g };
}

export const puesto = (e: Estado) => 1 + e.rivales.filter((r) => r.z > e.z).length;

export interface Suceso { moneda: number; nitro: boolean; mancha: boolean; choque: boolean; adelanta: boolean; meta: boolean; cuneta: boolean }

/** Avanza dt segundos. `giro` de -1 (izquierda) a 1 (derecha); `turbo` = pulsa el nitro. */
export function avanzar(e: Estado, dt: number, giro: number, turbo: boolean): Suceso {
  const s: Suceso = { moneda: 0, nitro: false, mancha: false, choque: false, adelanta: false, meta: false, cuneta: false };
  if (e.fin) return s;
  if (e.cuenta > 0) { e.cuenta -= dt; return s; }
  e.t += dt;
  const antes = puesto(e);
  const max = velMax(e.g);
  e.giro = giro;
  // Nitro
  if (turbo && e.nitro >= 1 && e.nitroActivo <= 0) { e.nitro = 0; e.nitroActivo = duracionNitro(e.g); s.nitro = true; }
  e.nitroActivo = Math.max(0, e.nitroActivo - dt);
  const tope = e.nitroActivo > 0 ? max * 1.35 : max;
  // Velocidad: acelera solo; fuera de la carretera se frena mucho
  const fuera = Math.abs(e.x) > 1;
  if (fuera && e.vel > max * 0.35) { e.vel -= acel(e.g) * 2.2 * dt; s.cuneta = true; }
  else e.vel += (e.nitroActivo > 0 ? acel(e.g) * 2 : acel(e.g)) * (1 - e.vel / (tope * 1.05)) * dt * 1.6;
  e.vel = Math.max(0, Math.min(tope, e.vel));
  // Dirección y fuerza de las curvas
  const k = e.vel / max;
  const seg = segmentoEn(e.c, e.z + SEG);
  e.patina = Math.max(0, e.patina - dt);
  e.golpe = Math.max(0, e.golpe - dt);
  if (e.patina > 0) e.x += Math.sin(e.t * 14) * dt * 1.2;
  else e.x += giro * dt * 2.4 * Math.min(1, k * 1.6 + 0.2);
  e.x -= seg.curva * k * k * dt * 0.42 * agarre(e.g);
  e.x = Math.max(-2.6, Math.min(2.6, e.x));
  const zAntes = e.z;
  e.z += e.vel * dt;
  // Recogibles y cosas de la cuneta en los segmentos que acabamos de pasar
  for (let zz = Math.floor(zAntes / SEG) + 1; zz <= Math.floor(e.z / SEG); zz++) {
    const sg = e.c.segmentos[zz % e.c.segmentos.length];
    if (!sg || zz >= e.c.segmentos.length) break;
    for (const r of sg.recogibles) {
      if (r.cogido || Math.abs(r.x - e.x) > 0.28) continue;
      r.cogido = true;
      if (r.tipo === "moneda") { e.monedas++; s.moneda++; }
      else if (r.tipo === "nitro") e.nitro = 1;
      else { e.patina = 0.9; e.vel *= 0.7; s.mancha = true; }
    }
    for (const c of sg.cosas) {
      if (Math.abs(c.x - e.x) < (c.tipo === "casa" || c.tipo === "molino" ? 0.55 : 0.3)) { e.vel *= 0.25; e.golpe = 0.6; e.x *= 0.85; s.choque = true; }
    }
  }
  // Rivales: siguen la curva por su carril y se apartan un poco si los tienes encima
  for (const r of e.rivales) {
    const objetivo = r.max * (e.nitroActivo > 0 ? 1 : 1) * (0.97 + Math.sin(e.t * 0.3 + r.nombre) * 0.03);
    r.vel += (objetivo - r.vel) * Math.min(1, dt * 0.8);
    r.z += r.vel * dt;
    const d = r.z - e.z;
    if (d > 0 && d < SEG * 6 && Math.abs(r.x - e.x) < 0.5) r.x += Math.sign(r.x - e.x || 1) * dt * 0.6;
    r.x = Math.max(-0.8, Math.min(0.8, r.x));
    // Choque por detrás: rebotas y pierdes velocidad
    if (d > 0 && d < SEG * 0.9 && Math.abs(r.x - e.x) < 0.32 && e.vel > r.vel) {
      e.vel = r.vel * 0.85; e.golpe = 0.4; e.x += (e.x < r.x ? -0.25 : 0.25); s.choque = true;
    }
  }
  if (puesto(e) < antes) s.adelanta = true;
  if (e.z >= e.c.largo - SEG * 2) {
    e.fin = true; s.meta = true; e.puesto = puesto(e); e.tiempoFinal = e.t;
  }
  return s;
}

export const estrellasDe = (puestoFinal: number) => puestoFinal === 1 ? 3 : puestoFinal === 2 ? 2 : puestoFinal === 3 ? 1 : 0;
/** Monedas del taller al acabar: las recogidas + premio por puesto. */
export const premio = (e: Estado) => e.monedas * 2 + [0, 250, 150, 90, 40, 20][e.puesto];
