// Lógica pura del lote 16: Cuesta Arriba, Regata, Un Trazo, Los Vasos y Capitales.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== CUESTA ARRIBA
export interface Terreno { paso: number; alturas: number[]; bidones: number[]; meta: number }
export function nivelCuesta(n: number): Terreno {
  const az = semilla(n * 2203 + 5), paso = 10, largo = 3000 + Math.min(40, n) * 160, alturas: number[] = [];
  const f = [0.004 + az() * 0.002, 0.011 + az() * 0.004, 0.023 + az() * 0.006], amp = [50 + n * 3, 18 + n * 1.2, 6 + Math.min(14, n * 0.6)], fase = [az() * 6, az() * 6, az() * 6];
  for (let x = 0; x <= largo + 400; x += paso) {
    const crece = Math.min(1, x / 900);
    alturas.push(460 - crece * (amp[0] * Math.sin(x * f[0] + fase[0]) + amp[1] * Math.sin(x * f[1] + fase[1]) + amp[2] * Math.sin(x * f[2] + fase[2])) - x * 0.02 * Math.min(1, n / 10));
  }
  const bidones: number[] = []; for (let x = 700; x < largo; x += 650 + az() * 300) bidones.push(Math.round(x));
  return { paso, alturas, bidones, meta: largo };
}
export function alturaCuesta(t: Terreno, x: number): number {
  const i = Math.max(0, Math.min(t.alturas.length - 2, Math.floor(x / t.paso))), f = x / t.paso - i;
  return t.alturas[i] + (t.alturas[i + 1] - t.alturas[i]) * Math.max(0, Math.min(1, f));
}
export interface Rueda { x: number; y: number; vx: number; vy: number; suelo: boolean; giro: number }
export interface Coche { a: Rueda; b: Rueda; combustible: number }
export const BATALLA = 58, R_RUEDA = 14;
export function cocheNuevo(t: Terreno): Coche {
  const r = (x: number): Rueda => ({ x, y: alturaCuesta(t, x) - R_RUEDA, vx: 0, vy: 0, suelo: true, giro: 0 });
  return { a: r(60), b: r(60 + BATALLA), combustible: 1 };
}
/** Un paso: gravedad, suelo con su pendiente, motor en las ruedas que tocan suelo y la barra rígida entre ruedas. */
export function pasoCoche(c: Coche, t: Terreno, gas: number, dt: number): void {
  const fuerza = c.combustible > 0 ? gas : 0;
  for (const w of [c.a, c.b]) {
    w.vy += 900 * dt;
    if (w.suelo) {
      const h1 = alturaCuesta(t, w.x - 4), h2 = alturaCuesta(t, w.x + 4), tx = 8, ty = h2 - h1, L = Math.hypot(tx, ty), ux = tx / L, uy = ty / L;
      w.vx += ux * fuerza * 520 * dt; w.vy += uy * fuerza * 520 * dt;
      w.vx *= 1 - dt * 0.35;
    }
    w.x += w.vx * dt; w.y += w.vy * dt;
    const suelo = alturaCuesta(t, w.x) - R_RUEDA;
    w.suelo = w.y >= suelo - 1;
    if (w.y > suelo) {
      // Se quita la velocidad hacia dentro del suelo (con un pequeño rebote)
      const h1 = alturaCuesta(t, w.x - 4), h2 = alturaCuesta(t, w.x + 4), nx = h2 - h1, ny = 8, L = Math.hypot(nx, ny), ux = nx / L, uy = -ny / L; // normal hacia fuera del suelo
      const vn = w.vx * ux + w.vy * uy; if (vn < 0) { w.vx -= vn * ux * 1.2; w.vy -= vn * uy * 1.2; }
      w.y = suelo;
    }
    w.giro += w.vx * dt / R_RUEDA;
  }
  // Barra rígida entre las dos ruedas
  for (let k = 0; k < 3; k++) {
    const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, d = Math.hypot(dx, dy), e = (d - BATALLA) / d / 2;
    c.a.x += dx * e; c.a.y += dy * e; c.b.x -= dx * e; c.b.y -= dy * e;
  }
  const vm = { x: (c.a.vx + c.b.vx) / 2, y: (c.a.vy + c.b.vy) / 2 }; // velocidades parecidas para que no se separen
  for (const w of [c.a, c.b]) { w.vx += (vm.x - w.vx) * 0.2; w.vy += (vm.y - w.vy) * 0.2; }
  if (gas > 0) c.combustible = Math.max(0, c.combustible - dt * 0.045 * gas);
}
export const anguloCoche = (c: Coche) => Math.atan2(c.b.y - c.a.y, c.b.x - c.a.x);
/** Volcado: muy inclinado y la cabina tocando el suelo. */
export function volcado(c: Coche, t: Terreno): boolean {
  const a = anguloCoche(c); if (Math.abs(a) < 1.6) return false;
  const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2, cx = mx + Math.sin(a) * 26, cy = my - Math.cos(a) * 26;
  return cy >= alturaCuesta(t, cx) - 4;
}

// =============================================================== REGATA
export interface Remero { y: number; v: number; lado: 0 | 1 | -1; ritmo: number }
export function rivalesRegata(n: number, az: Azar): number[] {
  return [0, 1, 2].map((k) => 70 + Math.min(70, n * 4) + k * 8 + az() * 10);
}
export const LARGO_REGATA = (n: number) => 1600 + Math.min(30, n) * 60;
/** Palada del jugador: alternar lados impulsa; repetir el mismo lado frena un poco. */
export function palada(r: Remero, lado: 0 | 1): number {
  if (r.lado === lado) { r.v = Math.max(0, r.v - 25); return -1; }
  r.lado = lado; r.v = Math.min(320, r.v + 38); return 1;
}

// =============================================================== UN TRAZO
export interface Trazo { cols: number; filas: number; huecos: Set<number>; inicio: number; solucion: number[] }
export function nivelTrazo(n: number): Trazo {
  const cols = n <= 5 ? 4 : n <= 15 ? 5 : 6, filas = n <= 5 ? 5 : n <= 15 ? 6 : 7;
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 8269 + intento * 11), total = cols * filas, objetivo = total - Math.min(4, Math.floor(az() * 3) + (n > 8 ? 1 : 0));
    const inicio = Math.floor(az() * total), camino = [inicio], dentro = new Set([inicio]);
    const vecinos = (i: number) => { const x = i % cols, y = Math.floor(i / cols); return [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cols && y + dy < filas).map(([dx, dy]) => i + dy * cols + dx); };
    // Paseo con la regla de Warnsdorff (ir a la casilla con menos salidas) y algo de azar
    while (camino.length < objetivo) {
      const ult = camino[camino.length - 1], op = vecinos(ult).filter((j) => !dentro.has(j));
      if (!op.length) break;
      op.sort((a, b) => vecinos(a).filter((j) => !dentro.has(j)).length - vecinos(b).filter((j) => !dentro.has(j)).length + (az() - 0.5) * 0.9);
      camino.push(op[0]); dentro.add(op[0]);
    }
    if (camino.length < objetivo) continue;
    const huecos = new Set([...Array(total).keys()].filter((i) => !dentro.has(i)));
    return { cols, filas, huecos, inicio, solucion: camino };
  }
}
export const vecinasTrazo = (t: Trazo, a: number, b: number) => { const ax = a % t.cols, ay = Math.floor(a / t.cols), bx = b % t.cols, by = Math.floor(b / t.cols); return Math.abs(ax - bx) + Math.abs(ay - by) === 1; };
export const casillasTrazo = (t: Trazo) => t.cols * t.filas - t.huecos.size;

// =============================================================== LOS VASOS
export function mezclasVasos(n: number, ronda: number, az: Azar): { vasos: number; cambios: [number, number][]; vel: number } {
  const vasos = n <= 6 ? 3 : n <= 18 ? 4 : 5, cuantos = 4 + Math.min(14, Math.floor(n / 2)) + ronda * 2, cambios: [number, number][] = [];
  for (let k = 0; k < cuantos; k++) { const a = Math.floor(az() * vasos); let b = Math.floor(az() * (vasos - 1)); if (b >= a) b++; cambios.push([a, b]); }
  return { vasos, cambios, vel: Math.min(5.5, 1.6 + n * 0.12 + ronda * 0.3) };
}

// =============================================================== CAPITALES
export const PAISES: [string, string, string][] = [
  ["España", "Madrid", "eu"], ["Francia", "París", "eu"], ["Italia", "Roma", "eu"], ["Alemania", "Berlín", "eu"], ["Portugal", "Lisboa", "eu"], ["Reino Unido", "Londres", "eu"],
  ["Irlanda", "Dublín", "eu"], ["Países Bajos", "Ámsterdam", "eu"], ["Bélgica", "Bruselas", "eu"], ["Suiza", "Berna", "eu"], ["Austria", "Viena", "eu"], ["Polonia", "Varsovia", "eu"],
  ["Chequia", "Praga", "eu"], ["Hungría", "Budapest", "eu"], ["Grecia", "Atenas", "eu"], ["Suecia", "Estocolmo", "eu"], ["Noruega", "Oslo", "eu"], ["Finlandia", "Helsinki", "eu"],
  ["Dinamarca", "Copenhague", "eu"], ["Rumanía", "Bucarest", "eu"], ["Bulgaria", "Sofía", "eu"], ["Croacia", "Zagreb", "eu"], ["Serbia", "Belgrado", "eu"], ["Ucrania", "Kiev", "eu"],
  ["Rusia", "Moscú", "eu"], ["Islandia", "Reikiavik", "eu"], ["Eslovaquia", "Bratislava", "eu"], ["Eslovenia", "Liubliana", "eu"], ["Lituania", "Vilna", "eu"], ["Letonia", "Riga", "eu"],
  ["Estonia", "Tallin", "eu"], ["Andorra", "Andorra la Vieja", "eu"], ["Malta", "La Valeta", "eu"], ["Albania", "Tirana", "eu"],
  ["México", "Ciudad de México", "am"], ["Argentina", "Buenos Aires", "am"], ["Chile", "Santiago", "am"], ["Perú", "Lima", "am"], ["Colombia", "Bogotá", "am"], ["Venezuela", "Caracas", "am"],
  ["Ecuador", "Quito", "am"], ["Uruguay", "Montevideo", "am"], ["Paraguay", "Asunción", "am"], ["Brasil", "Brasilia", "am"], ["Canadá", "Ottawa", "am"], ["Estados Unidos", "Washington D. C.", "am"],
  ["Cuba", "La Habana", "am"], ["Costa Rica", "San José", "am"], ["Honduras", "Tegucigalpa", "am"], ["Nicaragua", "Managua", "am"], ["El Salvador", "San Salvador", "am"], ["Guatemala", "Ciudad de Guatemala", "am"],
  ["República Dominicana", "Santo Domingo", "am"], ["Jamaica", "Kingston", "am"], ["Haití", "Puerto Príncipe", "am"],
  ["Japón", "Tokio", "as"], ["China", "Pekín", "as"], ["India", "Nueva Delhi", "as"], ["Corea del Sur", "Seúl", "as"], ["Tailandia", "Bangkok", "as"], ["Vietnam", "Hanói", "as"],
  ["Filipinas", "Manila", "as"], ["Turquía", "Ankara", "as"], ["Irán", "Teherán", "as"], ["Irak", "Bagdad", "as"], ["Arabia Saudí", "Riad", "as"], ["Pakistán", "Islamabad", "as"],
  ["Afganistán", "Kabul", "as"], ["Nepal", "Katmandú", "as"], ["Mongolia", "Ulán Bator", "as"], ["Malasia", "Kuala Lumpur", "as"], ["Catar", "Doha", "as"], ["Jordania", "Amán", "as"],
  ["Siria", "Damasco", "as"], ["Líbano", "Beirut", "as"], ["Kazajistán", "Astaná", "as"],
  ["Egipto", "El Cairo", "af"], ["Marruecos", "Rabat", "af"], ["Argelia", "Argel", "af"], ["Nigeria", "Abuja", "af"], ["Kenia", "Nairobi", "af"], ["Etiopía", "Adís Abeba", "af"],
  ["Ghana", "Acra", "af"], ["Senegal", "Dakar", "af"], ["Angola", "Luanda", "af"], ["Tanzania", "Dodoma", "af"], ["Uganda", "Kampala", "af"], ["Mali", "Bamako", "af"],
  ["Camerún", "Yaundé", "af"], ["Zimbabue", "Harare", "af"], ["Madagascar", "Antananarivo", "af"], ["Libia", "Trípoli", "af"], ["Mozambique", "Maputo", "af"], ["Namibia", "Windhoek", "af"],
  ["Australia", "Canberra", "oc"], ["Nueva Zelanda", "Wellington", "oc"], ["Fiyi", "Suva", "oc"], ["Papúa Nueva Guinea", "Port Moresby", "oc"],
];
export interface Pregunta { texto: string; opciones: string[]; buena: number }
/** Diez preguntas; las opciones falsas salen del mismo continente. Desde el nivel 6 algunas son al revés (capital → país). */
export function preguntasCapitales(n: number): Pregunta[] {
  const az = semilla(n * 6661 + 9), facil = n <= 3 ? new Set(["eu", "am"]) : null, res: Pregunta[] = [], usados = new Set<number>();
  while (res.length < 10) {
    const i = Math.floor(az() * PAISES.length); if (usados.has(i) || (facil && !facil.has(PAISES[i][2]))) continue; usados.add(i);
    const [pais, capital, cont] = PAISES[i], alReves = n >= 6 && az() < 0.4;
    const mismos = PAISES.map((_, j) => j).filter((j) => j !== i && PAISES[j][2] === cont);
    const falsas: number[] = []; while (falsas.length < 3) { const j = mismos[Math.floor(az() * mismos.length)]; if (!falsas.includes(j)) falsas.push(j); }
    const ops = [i, ...falsas]; for (let k = ops.length - 1; k > 0; k--) { const j = Math.floor(az() * (k + 1)); [ops[k], ops[j]] = [ops[j], ops[k]]; }
    res.push({ texto: alReves ? `${capital} es la capital de…` : `¿Cuál es la capital de ${pais}?`, opciones: ops.map((j) => (alReves ? PAISES[j][0] : PAISES[j][1])), buena: ops.indexOf(i) });
  }
  return res;
}
export const aciertosParaPasar = (n: number) => Math.min(9, 6 + Math.floor(n / 8));
