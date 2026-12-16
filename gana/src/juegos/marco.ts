// Marco común de los juegos propios de PlayPaga: lienzo nítido, toques (que también cuentan para pagar los
// minutos), récord, pantalla de fin y dibujo de cosas que se repiten (fichas redondeadas, gemas, texto).

import { sonar, vibrar } from "../efectos";

export interface Partida { parar(): void }

export interface Ctx {
  c: CanvasRenderingContext2D;
  ancho: number;
  alto: number;
  /** Avisa de actividad real (cuenta para el latido de los minutos que pagan). */
  toque(): void;
  sonar: typeof sonar;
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
export function arrancar(lienzo: HTMLCanvasElement, id: string, alTocar: () => void,
  montar: (ctx: Ctx) => { fotograma(dt: number): void; tocar?(x: number, y: number): void; mover?(x: number, y: number): void;
    soltar?(x: number, y: number): void; redimensionar?(): void; parar?(): void }): Partida {
  const c = lienzo.getContext("2d")!;
  const ctx: Ctx = {
    c, ancho: 0, alto: 0, toque: alTocar, sonar, vibrar,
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
  const abajo = (ev: PointerEvent) => { ev.preventDefault(); lienzo.setPointerCapture?.(ev.pointerId); alTocar(); juego.tocar?.(...pos(ev)); };
  const mueve = (ev: PointerEvent) => { if (ev.buttons || ev.pointerType === "touch") juego.mover?.(...pos(ev)); };
  const arriba = (ev: PointerEvent) => { juego.soltar?.(...pos(ev)); };
  lienzo.addEventListener("pointerdown", abajo);
  lienzo.addEventListener("pointermove", mueve);
  lienzo.addEventListener("pointerup", arriba);
  window.addEventListener("resize", ajustar);
  let antes = performance.now(), anim = 0;
  const bucle = (t: number) => {
    const dt = Math.min(0.05, (t - antes) / 1000);
    antes = t;
    juego.fotograma(dt);
    anim = requestAnimationFrame(bucle);
  };
  anim = requestAnimationFrame(bucle);
  return {
    parar() {
      cancelAnimationFrame(anim);
      window.removeEventListener("resize", ajustar);
      lienzo.removeEventListener("pointerdown", abajo);
      lienzo.removeEventListener("pointermove", mueve);
      lienzo.removeEventListener("pointerup", arriba);
      juego.parar?.();
    },
  };
}

// ------------------------------------------------------------------ dibujo

export const COLORES = ["#ff5fa2", "#7b5cff", "#22c3c3", "#ffc93c", "#3ccf7a", "#ff8a3d"];

export function fondo(ctx: Ctx, a = "#7b5cff", b = "#ff86b8"): void {
  const g = ctx.c.createLinearGradient(0, 0, 0, ctx.alto);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.c.fillStyle = g;
  ctx.c.fillRect(0, 0, ctx.ancho, ctx.alto);
}

export function redondo(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

/** Ficha con canto (aspecto de botón cartoon). */
export function ficha(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, canto = "rgba(0,0,0,0.22)", r = 10): void {
  redondo(c, x, y + 3, w, h, r); c.fillStyle = canto; c.fill();
  redondo(c, x, y, w, h, r); c.fillStyle = color; c.fill();
  const g = c.createLinearGradient(x, y, x, y + h * 0.5);
  g.addColorStop(0, "rgba(255,255,255,0.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
  redondo(c, x + 2, y + 2, w - 4, h * 0.5, r - 2); c.fillStyle = g; c.fill();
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
  c.lineWidth = Math.max(1.5, r * 0.08); c.strokeStyle = "rgba(255,255,255,0.7)"; c.stroke();
  c.beginPath(); c.ellipse(-r * 0.28, -r * 0.35, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.7)"; c.fill();
  c.restore();
}

export function sombra(hex: string, k = 0.55): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

export function texto(c: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, color = "#fff", alin: CanvasTextAlign = "center", peso = 700): void {
  c.font = `${peso} ${tam}px Fredoka, Nunito, sans-serif`;
  c.textAlign = alin; c.textBaseline = "middle";
  c.lineWidth = Math.max(2, tam / 8); c.strokeStyle = "rgba(43,35,80,0.35)"; c.strokeText(t, x, y);
  c.fillStyle = color; c.fillText(t, x, y);
}

/** Marcador de arriba: puntos a la izquierda, récord y extra a la derecha. */
export function marcador(ctx: Ctx, puntos: number, extra?: string): void {
  texto(ctx.c, String(puntos), 16, 40, 30, "#fff", "left");
  texto(ctx.c, `Récord ${Math.max(ctx.mejor(), puntos)}`, 16, 66, 13, "#fff", "left", 600);
  if (extra) texto(ctx.c, extra, ctx.ancho - 16, 40, 20, "#fff", "right");
}

/** Capa de fin de partida. Devuelve la zona del botón «otra». */
export function pantallaFin(ctx: Ctx, titulo: string, puntos: number, record: boolean): { x: number; y: number; w: number; h: number } {
  const { c, ancho, alto } = ctx;
  c.fillStyle = "rgba(43,35,80,0.6)"; c.fillRect(0, 0, ancho, alto);
  const w = Math.min(300, ancho - 40), h = 210, x = (ancho - w) / 2, y = (alto - h) / 2;
  ficha(c, x, y, w, h, "#ffffff", "#dcd3f2", 24);
  texto(c, record ? "¡Nuevo récord!" : titulo, ancho / 2, y + 46, 28, record ? "#ffc93c" : "#7b5cff");
  texto(c, `${puntos} puntos`, ancho / 2, y + 92, 22, "#2b2350");
  const b = { x: x + 30, y: y + 130, w: w - 60, h: 52 };
  ficha(c, b.x, b.y, b.w, b.h, "#ffc93c", "#e09a12", 16);
  texto(c, "Jugar otra", ancho / 2, b.y + b.h / 2, 20, "#4a2d00");
  return b;
}

export const dentro = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
