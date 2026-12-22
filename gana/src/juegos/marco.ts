// Marco común de los juegos propios de PlayPaga: lienzo nítido, toques (que también cuentan para pagar los
// minutos), récord, pantalla de fin y dibujo de cosas que se repiten (fichas redondeadas, gemas, texto).

import { musica, sonar, vibrar } from "../efectos";
import { MOSTAZA, PAPEL, PAPEL_OSCURO, TINTA, letras, pelicula, tarjetaFin } from "./estilo";

export interface Partida { parar(): void }

export interface Ctx {
  c: CanvasRenderingContext2D;
  ancho: number;
  alto: number;
  /** Avisa de actividad real (cuenta para el latido de los minutos que pagan). */
  toque(): void;
  sonar: typeof sonar;
  /** Avisa de que se ha superado el nivel n (la app lo cobra en el servidor si toca). */
  nivel: (n: number) => void;
  vibrar: typeof vibrar;
  mejor(): number;
  guardarMejor(p: number): boolean;
}

export interface DefJuego {
  id: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  color: string;
  crear(lienzo: HTMLCanvasElement, ctx: Ctx): Partida;
}

/** Prepara el lienzo (con su tamaño real) y llama a `dibujar` en cada fotograma. */
// Gancho que pone la app para cobrar los niveles superados (premios fijos, el servidor comprueba el tiempo jugado).
let alNivel: ((juego: string, n: number) => void) | null = null;
export function alSuperarNivel(f: ((juego: string, n: number) => void) | null): void { alNivel = f; }

// Música de cada juego (jazz de los años 30 generado en RunPod).
const MUSICA_JUEGO: Record<string, string | null> = { "pp-horda": "horda", "pp-gemas": "gemas", "pp-carrera": "carrera", "pp-burbujas": "gemas", "pp-bolas": "calma", "pp-mahjong": "calma", "pp-fusion": "puzle", "pp-monedas": "menu", "pp-tripeaks": "calma", "pp-piramide": "calma", "pp-golf": "calma", "pp-spider": "calma", "pp-freecell": "calma", "pp-trios": "gemas", "pp-solitario": "calma", "pp-bloques": "puzle", "pp-2048": "puzle", "pp-sudoku": "calma", "pp-minas": "puzle", "pp-nonograma": "calma", "pp-desliza": "puzle", "pp-palabra": "calma", "pp-ladrillos": "carrera", "pp-serpiente": "gemas", "pp-torre": "puzle", "pp-pajaro": "gemas", "pp-cuchillos": "horda", "pp-sopa": "calma", "pp-unir": "calma", "pp-dardos": "puzle", "pp-minigolf": "puzle", "pp-corredor": "carrera", "pp-parejas": "calma", "pp-topos": "horda", "pp-frutas": "gemas", "pp-conecta": "puzle", "pp-flota": "puzle", "pp-ahorcado": "calma", "pp-simon": "puzle", "pp-pinball": "carrera", "pp-bolos": "gemas", "pp-billar": "calma", "pp-hockey": "carrera", "pp-pingpong": "gemas", "pp-baloncesto": "gemas", "pp-penaltis": "carrera", "pp-tiro": "horda", "pp-kakuro": "calma", "pp-hanoi": "calma", "pp-piezas": "calma", "pp-luces": "puzle", "pp-mastermind": "puzle", "pp-cajas": "puzle", "pp-corriente": "puzle", "pp-inunda": "puzle", "pp-pesca": "calma", "pp-saltarin": "carrera", "pp-otelo": "puzle", "pp-damas": "puzle", "pp-cruza": "carrera", "pp-invasores": "horda", "pp-laberinto": "gemas", "pp-castillo": "horda", "pp-cafeteria": "calma", "pp-asteroides": "horda", "pp-anagramas": "puzle", "pp-latas": "calma", "pp-cinco": "puzle", "pp-puntos": "puzle", "pp-dulce": "calma", "pp-piano": null, "pp-suma": "gemas", "pp-uneparejas": "calma", "pp-canicas": "calma", "pp-cambiacolor": "carrera", "pp-hielo": "puzle", "pp-puentes": "calma", "pp-espiral": "carrera", "pp-nieve": "horda", "pp-chapas": "carrera", "pp-espejos": "calma", "pp-atasco": "puzle", "pp-cuesta": "carrera", "pp-regata": "carrera", "pp-untrazo": "calma", "pp-vasos": "puzle", "pp-capitales": "calma", "pp-hamburguesas": "calma", "pp-balanza": "puzle", "pp-paracaidas": "carrera", "pp-jaulas": "calma", "pp-calculo": "gemas", "pp-memoria": "calma", "pp-cuenta": "gemas", "pp-globos": "carrera", "pp-golfcampo": "calma", "pp-caballo": "puzle", "pp-cadena": "gemas", "pp-colorea": "calma", "pp-bombas": "horda", "pp-torreburger": "carrera" };

export function arrancar(lienzo: HTMLCanvasElement, id: string, alTocar: () => void,
  montar: (ctx: Ctx) => { fotograma(dt: number): void; tocar?(x: number, y: number, dedo?: number): void; mover?(x: number, y: number, dedo?: number): void;
    soltar?(x: number, y: number, dedo?: number): void; redimensionar?(): void; parar?(): void }): Partida {
  const c = lienzo.getContext("2d")!;
  const ctx: Ctx = {
    c, ancho: 0, alto: 0, toque: alTocar, sonar, vibrar, nivel: (n) => alNivel?.(id, n),
    mejor: () => { try { return Number(localStorage.getItem("pp-mejor-" + id) ?? 0); } catch { return 0; } },
    guardarMejor: (p) => {
      if (p <= ctx.mejor()) return false;
      try { localStorage.setItem("pp-mejor-" + id, String(p)); } catch { /* nada */ }
      return true;
    },
  };
  const ajustar = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.ancho = lienzo.clientWidth; ctx.alto = lienzo.clientHeight;
    lienzo.width = Math.round(ctx.ancho * dpr); lienzo.height = Math.round(ctx.alto * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    juego.redimensionar?.();
  };
  ctx.ancho = lienzo.clientWidth; ctx.alto = lienzo.clientHeight;
  const juego = montar(ctx);
  ajustar();
  const pos = (ev: PointerEvent): [number, number] => { const r = lienzo.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  const abajo = (ev: PointerEvent) => { ev.preventDefault(); lienzo.setPointerCapture?.(ev.pointerId); alTocar(); juego.tocar?.(...pos(ev), ev.pointerId); };
  const mueve = (ev: PointerEvent) => { if (ev.buttons || ev.pointerType === "touch") juego.mover?.(...pos(ev), ev.pointerId); };
  const arriba = (ev: PointerEvent) => { juego.soltar?.(...pos(ev), ev.pointerId); };
  lienzo.addEventListener("pointerdown", abajo);
  lienzo.addEventListener("pointermove", mueve);
  lienzo.addEventListener("pointerup", arriba);
  lienzo.addEventListener("pointercancel", arriba);
  window.addEventListener("resize", ajustar);
  let antes = performance.now(), anim = 0;
  const bucle = (t: number) => {
    const dt = Math.min(0.05, (t - antes) / 1000);
    antes = t;
    juego.fotograma(dt);
    pelicula(c, ctx.ancho, ctx.alto, t / 1000); // todos los juegos con el mismo aire de película antigua
    anim = requestAnimationFrame(bucle);
  };
  anim = requestAnimationFrame(bucle);
  // null = sin música de fondo (el Piano pone sus propias notas)
  musica(id in MUSICA_JUEGO ? MUSICA_JUEGO[id] : "puzle");
  return {
    parar() {
      musica(null);
      cancelAnimationFrame(anim);
      window.removeEventListener("resize", ajustar);
      lienzo.removeEventListener("pointerdown", abajo);
      lienzo.removeEventListener("pointermove", mueve);
      lienzo.removeEventListener("pointerup", arriba);
      lienzo.removeEventListener("pointercancel", arriba);
      juego.parar?.();
    },
  };
}

// ------------------------------------------------------------------ dibujo

// Paleta común de fichas (años 30): rojo tomate, verde azulado, mostaza, azul tinta, oliva y calabaza.
export const COLORES = ["#d9412b", "#2f8f83", "#e8b33a", "#4f6fa8", "#7a9a3a", "#c8742c"];

/** Fondo común: papel con rayos de sol que giran despacio (como los carteles de los dibujos antiguos). */
export function fondo(ctx: Ctx, _a?: string, _b?: string): void {
  const { c, ancho, alto } = ctx;
  c.fillStyle = PAPEL; c.fillRect(0, 0, ancho, alto);
  const cx = ancho / 2, cy = alto * 0.42, r = Math.hypot(ancho, alto), n = 24, giro = performance.now() / 9000;
  c.fillStyle = PAPEL_OSCURO;
  for (let i = 0; i < n; i += 2) {
    const a = giro + (i * Math.PI * 2) / n, b = giro + ((i + 1) * Math.PI * 2) / n;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.lineTo(cx + Math.cos(b) * r, cy + Math.sin(b) * r); c.closePath(); c.fill();
  }
}

export function redondo(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** Ficha con contorno de tinta, sombra dura y brillo (todas las fichas y botones de los juegos). */
export function ficha(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, _canto = "", r = 10): void {
  redondo(c, x + 2, y + 3, w, h, r); c.fillStyle = TINTA; c.fill();
  redondo(c, x, y, w, h, r); c.fillStyle = color; c.fill();
  c.lineWidth = Math.max(1.5, Math.min(3, w / 22)); c.strokeStyle = TINTA; c.stroke();
  redondo(c, x + w * 0.14, y + h * 0.1, w * 0.5, Math.max(2, h * 0.12), r); c.fillStyle = "rgba(255,250,235,0.45)"; c.fill();
}

/** Gema facetada de un color (para Gemas y otros). */
export function gema(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, tipo: number): void {
  const color = COLORES[tipo % COLORES.length];
  const lados = [6, 4, 8, 5, 3, 7][tipo % 6];
  c.save(); c.translate(cx, cy);
  c.beginPath();
  for (let i = 0; i < lados; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / lados;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.25, color); g.addColorStop(1, sombra(color));
  c.fillStyle = g; c.fill();
  c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = TINTA; c.stroke();
  c.beginPath(); c.ellipse(-r * 0.28, -r * 0.35, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.7)"; c.fill();
  c.restore();
}

export function sombra(hex: string, k = 0.55): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

export function texto(c: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, color = PAPEL, alin: CanvasTextAlign = "center", _peso = 700): void {
  letras(c, t, x, y, tam, color === "#fff" || color === "#ffffff" ? PAPEL : color, alin);
}

/** Marcador de arriba: puntos a la izquierda, récord y extra a la derecha. */
export function marcador(ctx: Ctx, puntos: number, extra?: string): void {
  letras(ctx.c, String(puntos), 16, 40, 30, PAPEL, "left");
  letras(ctx.c, `Récord ${Math.max(ctx.mejor(), puntos)}`, 16, 68, 14, MOSTAZA, "left");
  if (extra) letras(ctx.c, extra, ctx.ancho - 16, 40, 22, PAPEL, "right");
}

/** Capa de fin de partida (la tarjeta común). Devuelve la zona del botón «otra». */
const fin = new WeakMap<Ctx, { inicio: number; ultimo: number }>();
export function pantallaFin(ctx: Ctx, titulo: string, puntos: number, record: boolean): { x: number; y: number; w: number; h: number } {
  const ahora = performance.now();
  let f = fin.get(ctx);
  if (!f || ahora - f.ultimo > 300) { f = { inicio: ahora, ultimo: ahora }; fin.set(ctx, f); } // nueva partida terminada: entra animada
  f.ultimo = ahora;
  return tarjetaFin(ctx.c, ctx.ancho, ctx.alto, (ahora - f.inicio) / 1000, { titulo, lineas: [`${puntos} puntos`], record, boton: "Jugar otra" }).otra;
}

export const dentro = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
