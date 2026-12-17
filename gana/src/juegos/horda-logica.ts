// Lógica de Horda (tipo Vampire Survivors), sin pantalla para poder probarla con Node.
// El héroe se mueve; las armas disparan solas; los monstruos llegan en oleadas cada vez más grandes; las gemas
// de experiencia suben de nivel y en cada nivel se elige una mejora entre tres. Se gana aguantando DURACION segundos.

export const DURACION = 300; // 5 minutos: partidas rápidas
export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

// ------------------------------------------------------------------ catálogo

export type TipoMonstruo = "slime" | "murcielago" | "esqueleto" | "fantasma" | "ogro";
export const MONSTRUOS: Record<TipoMonstruo, { vida: number; vel: number; dano: number; xp: number; radio: number }> = {
  slime: { vida: 10, vel: 42, dano: 6, xp: 1, radio: 15 },
  murcielago: { vida: 7, vel: 78, dano: 5, xp: 1, radio: 13 },
  esqueleto: { vida: 26, vel: 48, dano: 9, xp: 2, radio: 16 },
  fantasma: { vida: 18, vel: 60, dano: 8, xp: 2, radio: 15 },
  ogro: { vida: 700, vel: 36, dano: 22, xp: 40, radio: 34 },
};

export type IdArma = "espada" | "daga" | "fuego" | "aura" | "rayo" | "hacha";
export type IdPasiva = "bota" | "iman" | "escudo" | "corazon";
export type IdMejora = IdArma | IdPasiva;
export const MAX_NIVEL = 5;
export const MAX_ARMAS = 4;

export const MEJORAS: Record<IdMejora, { nombre: string; texto: (n: number) => string; arma: boolean }> = {
  espada: { nombre: "Espada", arma: true, texto: (n) => n === 1 ? "Tajo delante de ti" : n % 2 ? "Más daño" : "Tajo también detrás" },
  daga: { nombre: "Dagas", arma: true, texto: (n) => n === 1 ? "Lanza dagas al más cercano" : "Una daga más y más rápidas" },
  fuego: { nombre: "Bolas de fuego", arma: true, texto: (n) => n === 1 ? "Bolas que giran a tu alrededor" : "Una bola más" },
  aura: { nombre: "Aura sagrada", arma: true, texto: (n) => n === 1 ? "Quema a los que se acercan" : "Aura más grande y fuerte" },
  rayo: { nombre: "Rayo", arma: true, texto: (n) => n === 1 ? "Cae un rayo sobre un monstruo" : "Un rayo más" },
  hacha: { nombre: "Hacha", arma: true, texto: (n) => n === 1 ? "Hachas que suben y caen" : "Más hachas y más daño" },
  bota: { nombre: "Botas aladas", arma: false, texto: () => "Te mueves un 12 % más rápido" },
  iman: { nombre: "Imán", arma: false, texto: () => "Atraes la experiencia desde más lejos" },
  escudo: { nombre: "Escudo", arma: false, texto: () => "Recibes 2 de daño menos por golpe" },
  corazon: { nombre: "Corazón", arma: false, texto: () => "+25 de vida máxima y te cura" },
};

// ------------------------------------------------------------------ estado

export interface Monstruo { id: number; tipo: TipoMonstruo; x: number; y: number; vida: number; max: number; golpe: number; empuje: [number, number] }
export interface Proyectil { tipo: "daga" | "hacha"; x: number; y: number; vx: number; vy: number; dano: number; vida: number; atraviesa: number; tocados: Set<number> }
export interface Gema { x: number; y: number; xp: number; corazon?: boolean; viene?: boolean }
export interface Golpe { x: number; y: number; dano: number; muerto: boolean; tipo: TipoMonstruo }
export interface Efecto { tipo: "tajo" | "rayo" | "aura"; x: number; y: number; ang?: number; radio?: number }

export interface Estado {
  t: number; x: number; y: number; vida: number; vidaMax: number; mira: [number, number];
  nivel: number; xp: number; muertes: number; puntos: number;
  armas: Partial<Record<IdArma, number>>; pasivas: Partial<Record<IdPasiva, number>>;
  enfriar: Partial<Record<IdArma, number>>;
  monstruos: Monstruo[]; proyectiles: Proyectil[]; gemas: Gema[];
  pendientes: number; // subidas de nivel esperando a que el jugador elija
  invulnerable: number; sigId: number; brote: number; jefes: number;
  fin: "" | "muerto" | "ganado";
}

export function nuevo(): Estado {
  return {
    t: 0, x: 0, y: 0, vida: 100, vidaMax: 100, mira: [1, 0], nivel: 1, xp: 0, muertes: 0, puntos: 0,
    armas: { espada: 1 }, pasivas: {}, enfriar: {}, monstruos: [], proyectiles: [], gemas: [],
    pendientes: 0, invulnerable: 0, sigId: 1, brote: 0, jefes: 0, fin: "",
  };
}

export const xpParaSubir = (nivel: number) => Math.round(5 + nivel * 4 + Math.pow(nivel, 1.6));
export const velocidad = (e: Estado) => 120 * (1 + 0.12 * (e.pasivas.bota ?? 0));
export const radioIman = (e: Estado) => 60 * (1 + 0.45 * (e.pasivas.iman ?? 0));
const armadura = (e: Estado) => 2 * (e.pasivas.escudo ?? 0);

// ------------------------------------------------------------------ mejoras

/** Tres opciones distintas para subir de nivel (armas nuevas solo si caben). */
export function opciones(e: Estado, az: Azar, n = 3): IdMejora[] {
  const nArmas = Object.keys(e.armas).length;
  const posibles = (Object.keys(MEJORAS) as IdMejora[]).filter((id) => {
    const actual = (MEJORAS[id].arma ? e.armas[id as IdArma] : e.pasivas[id as IdPasiva]) ?? 0;
    if (actual >= MAX_NIVEL) return false;
    if (MEJORAS[id].arma && !actual && nArmas >= MAX_ARMAS) return false;
    return true;
  });
  const out: IdMejora[] = [];
  while (out.length < n && posibles.length) out.push(posibles.splice(Math.floor(az() * posibles.length), 1)[0]);
  return out;
}

export function elegir(e: Estado, id: IdMejora): void {
  if (MEJORAS[id].arma) e.armas[id as IdArma] = (e.armas[id as IdArma] ?? 0) + 1;
  else {
    e.pasivas[id as IdPasiva] = (e.pasivas[id as IdPasiva] ?? 0) + 1;
    if (id === "corazon") { e.vidaMax += 25; e.vida = Math.min(e.vidaMax, e.vida + 40); }
  }
  e.pendientes = Math.max(0, e.pendientes - 1);
}

export function nivelDe(e: Estado, id: IdMejora): number {
  return (MEJORAS[id].arma ? e.armas[id as IdArma] : e.pasivas[id as IdPasiva]) ?? 0;
}

// ------------------------------------------------------------------ oleadas

/** Cuántos monstruos por segundo y de qué tipos según el minuto. */
export function oleada(t: number): { ritmo: number; tipos: TipoMonstruo[]; tope: number } {
  const m = t / 60;
  const tipos: TipoMonstruo[] = ["slime"];
  if (m >= 0.5) tipos.push("murcielago");
  if (m >= 1.5) tipos.push("esqueleto");
  if (m >= 2.5) tipos.push("fantasma");
  if (m >= 3.5) tipos.push("esqueleto", "fantasma");
  return { ritmo: 2 + m * 2.4 + m * m * 0.5, tipos, tope: Math.round(60 + m * 70) };
}

function aparecer(e: Estado, tipo: TipoMonstruo, az: Azar, distancia = 430): void {
  // La mitad salen por delante de hacia donde vas: huir sin parar no basta.
  const a = az() < 0.5 ? Math.atan2(e.mira[1], e.mira[0]) + (az() - 0.5) * 1.6 : az() * Math.PI * 2;
  const def = MONSTRUOS[tipo];
  const fuerza = 1 + (e.t / 60) * 0.18; // se hacen algo más duros con el tiempo
  const vida = Math.round(def.vida * (tipo === "ogro" ? 1 + e.jefes * 0.5 : fuerza));
  e.monstruos.push({ id: e.sigId++, tipo, x: e.x + Math.cos(a) * distancia, y: e.y + Math.sin(a) * distancia, vida, max: vida, golpe: 0, empuje: [0, 0] });
}

// ------------------------------------------------------------------ daño

function herir(e: Estado, m: Monstruo, dano: number, golpes: Golpe[], desde?: [number, number]): void {
  if (m.vida <= 0) return;
  m.vida -= dano; m.golpe = 0.12;
  if (desde && m.tipo !== "ogro") {
    const dx = m.x - desde[0], dy = m.y - desde[1], d = Math.hypot(dx, dy) || 1;
    m.empuje = [(dx / d) * 140, (dy / d) * 140];
  }
  const muerto = m.vida <= 0;
  golpes.push({ x: m.x, y: m.y, dano: Math.round(dano), muerto, tipo: m.tipo });
  if (muerto) {
    e.muertes++;
    e.puntos += MONSTRUOS[m.tipo].xp * 10;
    e.gemas.push({ x: m.x, y: m.y, xp: MONSTRUOS[m.tipo].xp });
  }
}

const cercanos = (e: Estado, x: number, y: number, r: number) => e.monstruos.filter((m) => m.vida > 0 && Math.hypot(m.x - x, m.y - y) < r + MONSTRUOS[m.tipo].radio);
function masCercano(e: Estado): Monstruo | null {
  let mejor: Monstruo | null = null, d = Infinity;
  for (const m of e.monstruos) { if (m.vida <= 0) continue; const dd = Math.hypot(m.x - e.x, m.y - e.y); if (dd < d) { d = dd; mejor = m; } }
  return mejor;
}

/** Ángulo de cada bola de fuego en el instante t (también lo usa el dibujo). */
export const angFuego = (t: number, i: number, n: number) => t * 3.2 + (i * Math.PI * 2) / n;
export const radioFuego = (nivel: number) => 70 + nivel * 6;
export const radioAura = (nivel: number) => 55 + nivel * 14;

// ------------------------------------------------------------------ paso

export interface Resultado { golpes: Golpe[]; efectos: Efecto[]; recogido: number; curado: boolean; herido: boolean; subio: boolean; jefe: boolean }

/** Avanza `dt` segundos. `dir` es la dirección del joystick (longitud 0..1). */
export function avanzar(e: Estado, dt: number, dir: [number, number], az: Azar): Resultado {
  const r: Resultado = { golpes: [], efectos: [], recogido: 0, curado: false, herido: false, subio: false, jefe: false };
  if (e.fin || e.pendientes > 0) return r;
  e.t += dt;
  // Movimiento del héroe
  const largo = Math.min(1, Math.hypot(dir[0], dir[1]));
  if (largo > 0.05) {
    const k = largo / Math.hypot(dir[0], dir[1]);
    e.x += dir[0] * k * velocidad(e) * dt; e.y += dir[1] * k * velocidad(e) * dt;
    e.mira = [dir[0] / Math.hypot(dir[0], dir[1]), dir[1] / Math.hypot(dir[0], dir[1])];
  }
  e.invulnerable = Math.max(0, e.invulnerable - dt);

  // Oleadas y jefes (minuto 2:30 y 4:30)
  const o = oleada(e.t);
  e.brote += o.ritmo * dt;
  while (e.brote >= 1) {
    e.brote--;
    if (e.monstruos.length < o.tope) aparecer(e, o.tipos[Math.floor(az() * o.tipos.length)], az);
  }
  if ((e.jefes === 0 && e.t >= 150) || (e.jefes === 1 && e.t >= 270)) { aparecer(e, "ogro", az, 380); e.jefes++; r.jefe = true; }
  // Cerco cada minuto: un anillo de murciélagos
  if (Math.floor(e.t / 60) !== Math.floor((e.t - dt) / 60) && e.t > 5) for (let i = 0; i < 16; i++) aparecer(e, "murcielago", () => i / 16, 420);

  // Monstruos: van hacia el héroe, se separan un poco entre sí y hacen daño al tocarlo
  for (const m of e.monstruos) {
    if (m.vida <= 0) continue;
    const def = MONSTRUOS[m.tipo];
    const dx = e.x - m.x, dy = e.y - m.y, d = Math.hypot(dx, dy) || 1;
    const vel = def.vel * (1 + (e.t / 60) * 0.07);
    let vx = (dx / d) * vel, vy = (dy / d) * vel;
    if (m.tipo === "murcielago") { const z = Math.sin(e.t * 6 + m.id) * 40; vx += (-dy / d) * z; vy += (dx / d) * z; }
    m.x += (vx + m.empuje[0]) * dt; m.y += (vy + m.empuje[1]) * dt;
    m.empuje = [m.empuje[0] * Math.pow(0.02, dt), m.empuje[1] * Math.pow(0.02, dt)];
    m.golpe = Math.max(0, m.golpe - dt);
    if (d < def.radio + 14 && e.invulnerable <= 0) {
      e.vida -= Math.max(1, def.dano - armadura(e));
      e.invulnerable = 0.5; r.herido = true;
      if (e.vida <= 0) { e.vida = 0; e.fin = "muerto"; return r; }
    }
  }
  // Separación barata: rejilla de 32 px
  const rejilla = new Map<string, Monstruo[]>();
  for (const m of e.monstruos) { if (m.vida <= 0) continue; const k = `${Math.floor(m.x / 32)},${Math.floor(m.y / 32)}`; (rejilla.get(k) ?? rejilla.set(k, []).get(k)!).push(m); }
  for (const grupo of rejilla.values()) for (let i = 0; i < grupo.length; i++) for (let j = i + 1; j < grupo.length; j++) {
    const a = grupo[i], b = grupo[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
    const min = (MONSTRUOS[a.tipo].radio + MONSTRUOS[b.tipo].radio) * 0.8;
    if (d < min) { const p = (min - d) / 2; a.x -= (dx / d) * p; a.y -= (dy / d) * p; b.x += (dx / d) * p; b.y += (dy / d) * p; }
  }

  // Armas
  const listo = (id: IdArma, cada: number) => {
    e.enfriar[id] = (e.enfriar[id] ?? 0) - dt;
    if ((e.enfriar[id] ?? 0) > 0) return false;
    e.enfriar[id] = cada; return true;
  };
  const n = (id: IdArma) => e.armas[id] ?? 0;
  if (n("espada") && listo("espada", 1.1 - n("espada") * 0.08)) {
    const lados = n("espada") >= 2 ? [1, -1] : [1];
    for (const s of lados) {
      const ang = Math.atan2(e.mira[1] * s, e.mira[0] * s);
      const cx = e.x + Math.cos(ang) * 50, cy = e.y + Math.sin(ang) * 50;
      r.efectos.push({ tipo: "tajo", x: cx, y: cy, ang });
      for (const m of cercanos(e, cx, cy, 48)) herir(e, m, 14 + n("espada") * 6, r.golpes, [e.x, e.y]);
    }
  }
  if (n("daga") && listo("daga", Math.max(0.35, 0.9 - n("daga") * 0.1))) {
    const obj = masCercano(e);
    const base = obj ? Math.atan2(obj.y - e.y, obj.x - e.x) : Math.atan2(e.mira[1], e.mira[0]);
    const cuantas = n("daga");
    for (let i = 0; i < cuantas; i++) {
      const a = base + (i - (cuantas - 1) / 2) * 0.14;
      e.proyectiles.push({ tipo: "daga", x: e.x, y: e.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, dano: 9 + n("daga") * 3, vida: 1.1, atraviesa: 1 + Math.floor(n("daga") / 3), tocados: new Set() });
    }
  }
  if (n("hacha") && listo("hacha", 1.6)) {
    for (let i = 0; i < Math.ceil(n("hacha") / 2) + (n("hacha") === MAX_NIVEL ? 1 : 0); i++) {
      const vx = (az() - 0.5) * 220;
      e.proyectiles.push({ tipo: "hacha", x: e.x, y: e.y, vx, vy: -430, dano: 20 + n("hacha") * 7, vida: 2, atraviesa: 99, tocados: new Set() });
    }
  }
  if (n("fuego")) {
    const cuantas = n("fuego") + 1, rad = radioFuego(n("fuego"));
    for (let i = 0; i < cuantas; i++) {
      const a = angFuego(e.t, i, cuantas), fx = e.x + Math.cos(a) * rad, fy = e.y + Math.sin(a) * rad;
      for (const m of cercanos(e, fx, fy, 16)) if (m.golpe <= 0) herir(e, m, 8 + n("fuego") * 3, r.golpes, [fx, fy]);
    }
  }
  if (n("aura") && listo("aura", 0.45)) {
    for (const m of cercanos(e, e.x, e.y, radioAura(n("aura")))) herir(e, m, 4 + n("aura") * 2.5, r.golpes);
  }
  if (n("rayo") && listo("rayo", Math.max(0.6, 1.8 - n("rayo") * 0.2))) {
    const vivos = e.monstruos.filter((m) => m.vida > 0 && Math.hypot(m.x - e.x, m.y - e.y) < 380);
    for (let i = 0; i < n("rayo") && vivos.length; i++) {
      const m = vivos.splice(Math.floor(az() * vivos.length), 1)[0];
      r.efectos.push({ tipo: "rayo", x: m.x, y: m.y });
      for (const v of cercanos(e, m.x, m.y, 30 + n("rayo") * 4)) herir(e, v, 22 + n("rayo") * 8, r.golpes);
    }
  }
  // Proyectiles
  for (const p of e.proyectiles) {
    p.vida -= dt;
    if (p.tipo === "hacha") p.vy += 700 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (const m of cercanos(e, p.x, p.y, p.tipo === "hacha" ? 18 : 8)) {
      if (p.atraviesa <= 0 || p.tocados.has(m.id)) continue;
      p.tocados.add(m.id); p.atraviesa--;
      herir(e, m, p.dano, r.golpes, [p.x, p.y]);
    }
    if (p.atraviesa <= 0) p.vida = 0;
  }
  e.proyectiles = e.proyectiles.filter((p) => p.vida > 0);
  // Los monstruos muertos se van; a los que se quedan muy lejos se les recoloca delante
  e.monstruos = e.monstruos.filter((m) => m.vida > 0);
  for (const m of e.monstruos) if (m.tipo !== "ogro" && Math.hypot(m.x - e.x, m.y - e.y) > 800) {
    m.x = e.x + (e.x - m.x) * 0.5; m.y = e.y + (e.y - m.y) * 0.5;
  }
  // Corazón de vez en cuando
  for (const g of r.golpes) if (g.muerto && az() < 0.012) e.gemas.push({ x: g.x + 6, y: g.y + 6, xp: 0, corazon: true });

  // Gemas: el imán las atrae y al tocarlas dan experiencia
  const iman = radioIman(e);
  for (const g of e.gemas) {
    const d = Math.hypot(g.x - e.x, g.y - e.y);
    if (d < iman) g.viene = true;
    if (g.viene) { const v = 380 * dt; g.x += ((e.x - g.x) / (d || 1)) * Math.min(d, v); g.y += ((e.y - g.y) / (d || 1)) * Math.min(d, v); }
    if (Math.hypot(g.x - e.x, g.y - e.y) < 16) {
      if (g.corazon) { e.vida = Math.min(e.vidaMax, e.vida + 30); r.curado = true; }
      else { e.xp += g.xp; r.recogido += g.xp; }
      g.xp = -1;
    }
  }
  e.gemas = e.gemas.filter((g) => g.xp >= 0);
  if (e.gemas.length > 400) { // demasiadas en el suelo: se juntan en la primera
    const sobra = e.gemas.splice(300);
    e.gemas[0].xp += sobra.reduce((s, g) => s + Math.max(0, g.xp), 0);
  }
  while (e.xp >= xpParaSubir(e.nivel)) { e.xp -= xpParaSubir(e.nivel); e.nivel++; e.pendientes++; r.subio = true; }

  e.puntos = e.muertes * 10 + Math.floor(e.t) * 2 + (e.nivel - 1) * 25;
  if (e.t >= DURACION) { e.fin = "ganado"; e.puntos += 1000; }
  return r;
}
