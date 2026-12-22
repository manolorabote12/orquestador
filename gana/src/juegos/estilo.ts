// Estilo común de TODOS los juegos de PlayPaga: dibujos animados de los años 30 (tinta negra, acuarela, papel
// crema y un poco de grano de película). Cada juego usa estas piezas para que todos se vean de la misma familia:
// paleta, arte cargado desde /arte, paneles y botones con contorno de tinta, letras de cartel, partículas,
// números que saltan y el filtro de película por encima.

export const TINTA = "#1d1410";
export const PAPEL = "#f3e3c3";
export const PAPEL_OSCURO = "#e2c99a";
export const ROJO = "#d9412b";
export const MOSTAZA = "#e8b33a";
export const TEAL = "#2f8f83";
export const SEPIA = "#8a5a33";
export const LETRA = "'Luckiest Guy', Fredoka, sans-serif";

// ------------------------------------------------------------------ arte

const cache = new Map<string, HTMLImageElement>();
/** Imagen de /arte/<ruta>.webp, o null mientras carga (el juego dibuja algo sencillo mientras tanto). */
export function arte(ruta: string): HTMLImageElement | null {
  let i = cache.get(ruta);
  if (!i) { i = new Image(); i.src = `arte/${ruta}.webp`; cache.set(ruta, i); }
  return i.complete && i.naturalWidth > 0 ? i : null;
}
export function precargar(rutas: string[]): void { for (const r of rutas) arte(r); }

/** Dibuja un sprite centrado en (x, y) con su lado mayor = tam. Devuelve false si aún no ha cargado. */
export function sprite(c: CanvasRenderingContext2D, ruta: string, x: number, y: number, tam: number,
  o: { giro?: number; espejo?: boolean; estirar?: number; alfa?: number; blanco?: boolean } = {}): boolean {
  const i = arte(ruta);
  if (!i) return false;
  const k = tam / Math.max(i.naturalWidth, i.naturalHeight);
  const w = i.naturalWidth * k, h = i.naturalHeight * k;
  c.save();
  c.translate(x, y);
  if (o.giro) c.rotate(o.giro);
  const e = o.estirar ?? 1; // estirar >1 alarga hacia arriba (rebote de goma)
  c.scale((o.espejo ? -1 : 1) / Math.sqrt(e), e);
  if (o.alfa !== undefined) c.globalAlpha = o.alfa;
  c.drawImage(i, -w / 2, -h / 2, w, h);
  if (o.blanco) { c.globalCompositeOperation = "source-atop"; c.globalAlpha = 0.75; c.fillStyle = "#fff"; c.fillRect(-w / 2, -h / 2, w, h); }
  c.restore();
  return true;
}

/** Rebote de goma de los dibujos antiguos: todos los personajes «respiran» al mismo compás. */
export const goma = (t: number, fase = 0, fuerza = 0.06) => 1 + Math.sin(t * 9 + fase) * fuerza;

// ------------------------------------------------------------------ paneles, botones y letras

export function caja(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** Panel de papel con contorno de tinta y sombra dura desplazada (como un cartel antiguo). */
export function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = PAPEL, r = 14): void {
  caja(c, x + 4, y + 5, w, h, r); c.fillStyle = TINTA; c.fill();
  caja(c, x, y, w, h, r); c.fillStyle = color; c.fill();
  c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
  caja(c, x + 5, y + 5, w - 10, h - 10, Math.max(2, r - 5)); c.lineWidth = 1; c.strokeStyle = "rgba(29,20,16,0.25)"; c.stroke();
}

export type Zona = { x: number; y: number; w: number; h: number };
export const dentro = (x: number, y: number, z?: Zona | null) => !!z && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;

/** Botón de cartel: color, contorno de tinta, letras grandes. */
export function boton(c: CanvasRenderingContext2D, z: Zona, txt: string, color = MOSTAZA, tam = 22): Zona {
  panel(c, z.x, z.y, z.w, z.h, color, 16);
  letras(c, txt, z.x + z.w / 2, z.y + z.h / 2 + 2, tam, color === TINTA ? PAPEL : TINTA, "center", false);
  return z;
}

/** Letras de cartel con contorno de tinta (y opcionalmente sombra dura). */
export function letras(c: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, color = PAPEL,
  alin: CanvasTextAlign = "center", contorno = true): void {
  c.font = `${tam}px ${LETRA}`;
  c.textAlign = alin; c.textBaseline = "middle";
  // Letras oscuras: sin contorno de tinta (si no, se convierten en una mancha).
  if (contorno && oscuro(color)) contorno = false;
  if (contorno) {
    c.lineJoin = "round";
    c.fillStyle = TINTA; c.fillText(t, x + tam * 0.06, y + tam * 0.08);
    c.lineWidth = Math.max(3, tam / 5); c.strokeStyle = TINTA; c.strokeText(t, x, y);
  }
  c.fillStyle = color; c.fillText(t, x, y);
}

function oscuro(color: string): boolean {
  if (color.startsWith("rgba")) { const [r, g, b] = color.slice(5).split(",").map(Number); return r * 0.3 + g * 0.59 + b * 0.11 < 90; }
  if (!color.startsWith("#") || color.length !== 7) return false;
  const n = parseInt(color.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 90;
}

/** Barra con contorno (vida, experiencia, progreso). */
export function barra(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, color: string, fondo = "rgba(29,20,16,0.55)"): void {
  caja(c, x, y, w, h, h / 2); c.fillStyle = fondo; c.fill();
  if (k > 0) { caja(c, x, y, Math.max(h, w * Math.min(1, k)), h, h / 2); c.fillStyle = color; c.fill(); }
  caja(c, x, y, w, h, h / 2); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
}

// ------------------------------------------------------------------ película

let grano: HTMLCanvasElement | null = null;
/** Viñeta y grano de película por encima de todo (lo que da el aire de dibujo animado antiguo). */
export function pelicula(c: CanvasRenderingContext2D, ancho: number, alto: number, t: number): void {
  const v = c.createRadialGradient(ancho / 2, alto / 2, Math.min(ancho, alto) * 0.35, ancho / 2, alto / 2, Math.max(ancho, alto) * 0.75);
  v.addColorStop(0, "rgba(60,35,10,0)"); v.addColorStop(1, "rgba(60,35,10,0.45)");
  c.fillStyle = v; c.fillRect(0, 0, ancho, alto);
  if (!grano) {
    grano = document.createElement("canvas"); grano.width = grano.height = 128;
    const g = grano.getContext("2d")!, d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) { const n = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = n; d.data[i + 3] = 22; }
    g.putImageData(d, 0, 0);
  }
  const ox = Math.floor((t * 977) % 128), oy = Math.floor((t * 613) % 128);
  c.save(); c.globalCompositeOperation = "overlay";
  c.fillStyle = c.createPattern(grano, "repeat")!;
  c.translate(-ox, -oy); c.fillRect(ox, oy, ancho, alto);
  c.restore();
  // Algún arañazo vertical de vez en cuando
  if (Math.sin(t * 13.7) > 0.97) { c.fillStyle = "rgba(255,245,220,0.35)"; c.fillRect((Math.sin(t * 91) * 0.5 + 0.5) * ancho, 0, 1.5, alto); }
}

// ------------------------------------------------------------------ partículas y números

interface Particula { x: number; y: number; vx: number; vy: number; t: number; vida: number; color: string; tam: number; forma: 0 | 1 | 2 }
interface Numero { x: number; y: number; t: number; txt: string; color: string; tam: number }

/** Sistema de efectos compartido: manchas de tinta, estrellitas, humo y números que saltan. */
export class Efectos {
  private p: Particula[] = [];
  private n: Numero[] = [];
  /** Estallido de tinta y estrellitas (al romper, matar o recoger). */
  estallido(x: number, y: number, color: string, cuantas = 8, fuerza = 1): void {
    for (let i = 0; i < cuantas; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 200) * fuerza;
      this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, vida: 0.45 + Math.random() * 0.35, color, tam: 3 + Math.random() * 4, forma: (Math.random() < 0.3 ? 1 : 0) as 0 | 1 });
    }
  }
  /** Bocanada de humo (al aparecer o morir algo grande). */
  humo(x: number, y: number, cuantas = 6): void {
    for (let i = 0; i < cuantas; i++) {
      const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 60;
      this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0, vida: 0.6 + Math.random() * 0.4, color: PAPEL, tam: 8 + Math.random() * 10, forma: 2 });
    }
  }
  numero(x: number, y: number, txt: string, color = PAPEL, tam = 18): void { this.n.push({ x, y, t: 0, txt, color, tam }); }
  get cuantas(): number { return this.p.length; }
  /** Dibuja y avanza. `ox, oy` = desplazamiento de cámara (para juegos con mundo grande). */
  dibujar(c: CanvasRenderingContext2D, dt: number, ox = 0, oy = 0): void {
    for (const p of this.p) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.forma !== 2) p.vy += 480 * dt; else { p.vx *= 0.95; p.vy *= 0.95; }
      const k = 1 - p.t / p.vida;
      c.globalAlpha = Math.max(0, k);
      const x = p.x - ox, y = p.y - oy;
      if (p.forma === 1) {
        c.save(); c.translate(x, y); c.rotate(p.t * 8); c.beginPath();
        for (let i = 0; i < 8; i++) { const r = i % 2 ? p.tam * 0.45 : p.tam * 1.3, a = (i * Math.PI) / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.closePath(); c.fillStyle = p.color; c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke(); c.restore();
      } else if (p.forma === 2) {
        c.beginPath(); c.arc(x, y, p.tam * (1.4 - k * 0.6), 0, Math.PI * 2); c.fillStyle = p.color; c.fill();
        c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
      } else {
        c.beginPath(); c.arc(x, y, p.tam * (0.5 + k * 0.5), 0, Math.PI * 2); c.fillStyle = p.color; c.fill();
      }
    }
    c.globalAlpha = 1;
    this.p = this.p.filter((p) => p.t < p.vida);
    for (const n of this.n) {
      n.t += dt;
      c.globalAlpha = Math.max(0, 1 - Math.max(0, n.t - 0.4) / 0.4);
      const salto = Math.min(1, n.t * 8);
      letras(c, n.txt, n.x - ox, n.y - oy - n.t * 50, n.tam * (0.6 + salto * 0.4));
    }
    c.globalAlpha = 1;
    this.n = this.n.filter((n) => n.t < 0.8);
  }
}

// ------------------------------------------------------------------ pantalla de fin común

/** Tarjeta de fin de partida de todos los juegos. Devuelve las zonas de «otra» y «salir». */
export function tarjetaFin(c: CanvasRenderingContext2D, ancho: number, alto: number, t: number,
  o: { titulo: string; lineas: string[]; record: boolean; boton: string; estrellas?: number; salir?: string }): { otra: Zona; salir: Zona | null } {
  c.fillStyle = "rgba(29,20,16,0.6)"; c.fillRect(0, 0, ancho, alto);
  const w = Math.min(320, ancho - 32), h = (o.salir ? 250 : 196) + o.lineas.length * 26 + (o.estrellas !== undefined ? 70 : 0);
  const x = (ancho - w) / 2, sube = Math.min(1, t * 4), y = (alto - h) / 2 + (1 - sube) * 50;
  c.globalAlpha = sube;
  panel(c, x, y, w, h, PAPEL, 22);
  letras(c, o.titulo, ancho / 2, y + 44, 30, o.record ? MOSTAZA : ROJO);
  let yy = y + 88;
  if (o.estrellas !== undefined) {
    for (let i = 0; i < 3; i++) {
      const ok = i < o.estrellas, ap = Math.max(0, Math.min(1, (t - 0.3 - i * 0.3) * 4));
      const sx = ancho / 2 + (i - 1) * 64, sy = yy + 22 - (i === 1 ? 8 : 0), tam = (i === 1 ? 62 : 50) * (ok ? 0.7 + ap * 0.3 : 1);
      c.globalAlpha = sube * (ok ? Math.max(0.2, ap) : 0.25);
      if (!sprite(c, "comun/estrella", sx, sy, tam)) letras(c, "★", sx, sy, tam * 0.7, MOSTAZA);
    }
    c.globalAlpha = sube; yy += 70;
  }
  if (o.record) { letras(c, "¡Nuevo récord!", ancho / 2, yy, 20, MOSTAZA); yy += 30; }
  for (const l of o.lineas) { letras(c, l, ancho / 2, yy, 18, TINTA, "center", false); yy += 26; }
  const otra = boton(c, { x: x + 24, y: y + h - (o.salir ? 128 : 76), w: w - 48, h: 56 }, o.boton, MOSTAZA, 22);
  const salir = o.salir ? boton(c, { x: x + 60, y: y + h - 62, w: w - 120, h: 42 }, o.salir, PAPEL_OSCURO, 18) : null;
  c.globalAlpha = 1;
  return { otra, salir };
}

/** Espera a que termine de bajar el arte pedido hasta ahora (con tope de tiempo: si la red va lenta, el juego empieza igual). */
export function esperarArte(tope = 3500): Promise<void> {
  const pend = [...cache.values()].filter((i) => !i.complete);
  if (!pend.length) return Promise.resolve();
  return Promise.race([
    Promise.all(pend.map((i) => new Promise<void>((ok) => { i.addEventListener("load", () => ok(), { once: true }); i.addEventListener("error", () => ok(), { once: true }); }))).then(() => {}),
    new Promise<void>((ok) => setTimeout(ok, tope)),
  ]);
}
