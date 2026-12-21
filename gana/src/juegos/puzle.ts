// Piezas comunes de los juegos de lógica (Sudoku, Buscaminas, Nonogramas, Deslizante, Palabra…):
// progreso guardado, fondo pintado, cabecera de madera, botonera de abajo y temblor de pantalla.

import { MOSTAZA, PAPEL, PAPEL_OSCURO, TEAL, TINTA, arte, letras, panel, type Zona } from "./estilo";

export interface Progreso { hasta: number; estrellas: Record<number, number>; pistas: number }

export function progreso(clave: string, pistas = 3): { leer(): Progreso; guardar(p: Progreso): void } {
  return {
    leer() {
      try { const g = JSON.parse(localStorage.getItem(clave) ?? ""); if (g && g.hasta) return { pistas, ...g }; } catch { /* nada */ }
      return { hasta: 1, estrellas: {}, pistas };
    },
    guardar(p) { try { localStorage.setItem(clave, JSON.stringify(p)); } catch { /* nada */ } },
  };
}

/** Apunta el nivel superado: estrellas, siguiente nivel y una pista de regalo cada 3 niveles. */
export function superado(p: Progreso, n: number, estrellas: number): void {
  p.estrellas[n] = Math.max(p.estrellas[n] ?? 0, estrellas);
  if (p.hasta === n) { p.hasta++; if (n % 3 === 0) p.pistas++; }
}

/** Fondo pintado que cubre la pantalla, oscurecido un poco para que el tablero destaque. */
export function fondoPintado(c: CanvasRenderingContext2D, ancho: number, alto: number, ruta: string, velo = 0.25, color = "#3a2516"): void {
  const f = arte(ruta);
  if (f) { const k = Math.max(ancho / f.naturalWidth, alto / f.naturalHeight); c.drawImage(f, (ancho - f.naturalWidth * k) / 2, (alto - f.naturalHeight * k) / 2, f.naturalWidth * k, f.naturalHeight * k); }
  else { c.fillStyle = color; c.fillRect(0, 0, ancho, alto); }
  if (velo) { c.fillStyle = `rgba(29,20,16,${velo})`; c.fillRect(0, 0, ancho, alto); }
}

export const MADERA = "#6b4428";

/** Cabecera de madera: título y subtítulo a la izquierda, cifra grande a la derecha. */
export function cabecera(c: CanvasRenderingContext2D, ancho: number, titulo: string, sub: string, cifra?: string, etiqueta?: string, centro?: { txt: string; color?: string }): void {
  panel(c, 10, 10, ancho - 20, 72, MADERA, 18);
  letras(c, titulo, 26, 34, 18, PAPEL, "left");
  letras(c, sub, 26, 60, 13, PAPEL_OSCURO, "left");
  if (cifra !== undefined) { letras(c, cifra, ancho - 30, 38, 26, PAPEL, "right"); if (etiqueta) letras(c, etiqueta, ancho - 30, 62, 12, PAPEL_OSCURO, "right"); }
  if (centro) letras(c, centro.txt, ancho / 2 + 14, 46, 14, centro.color ?? MOSTAZA);
}

export interface BotonPuzle { id: string; txt: string; num?: number | null; activo?: boolean; marcado?: boolean }

/** Botonera de abajo: botones de cartel iguales repartidos. Devuelve sus zonas por id. */
export function botonera(c: CanvasRenderingContext2D, ancho: number, alto: number, bs: BotonPuzle[], ancho1 = 84): Record<string, Zona> {
  const z: Record<string, Zona> = {}, yb = alto - 78, w = Math.min(ancho1, (ancho - 20) / bs.length - 8), sep = (ancho - bs.length * w) / (bs.length + 1);
  bs.forEach((b, i) => {
    const r = { x: sep + i * (w + sep), y: yb, w, h: 60 };
    const activo = b.activo ?? true;
    panel(c, r.x, r.y, r.w, r.h, b.marcado ? MOSTAZA : activo ? PAPEL : PAPEL_OSCURO, 14);
    letras(c, b.txt, r.x + r.w / 2, r.y + (b.num !== undefined && b.num !== null ? 24 : 31), 14, TINTA, "center", false);
    if (b.num !== undefined && b.num !== null) letras(c, String(b.num), r.x + r.w / 2, r.y + 44, 13, activo ? TEAL : "#8a7a60", "center", false);
    z[b.id] = r;
  });
  return z;
}

/** Temblor de pantalla que se apaga solo (golpes, errores, explosiones). */
export class Temblor {
  private t = 0; private f = 0;
  sacudir(fuerza = 8, tiempo = 0.3): void { this.f = Math.max(this.f, fuerza); this.t = Math.max(this.t, tiempo); }
  /** Llama al principio del fotograma: desplaza el lienzo. Devuelve true si hay que hacer c.restore() al final. */
  aplicar(c: CanvasRenderingContext2D, dt: number): boolean {
    if (this.t <= 0) return false;
    this.t -= dt;
    const k = Math.max(0, this.t) * this.f * 3;
    c.save(); c.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    return true;
  }
}

/** Rebote al aparecer: 0 → 1 con un pequeño pasado (para fichas que se colocan). */
export const rebote = (t: number) => (t >= 1 ? 1 : 1 + Math.sin(t * Math.PI) * 0.25 * (1 - t));

/** Mundo fijo de los arcade (360 × 640) escalado y centrado en la pantalla. */
export class Mundo {
  k = 1; ox = 0; oy = 0;
  constructor(public w = 360, public h = 640) {}
  ajustar(ancho: number, alto: number, arriba = 0): void {
    this.k = Math.min(ancho / this.w, (alto - arriba) / this.h);
    this.ox = (ancho - this.w * this.k) / 2; this.oy = arriba + (alto - arriba - this.h * this.k) / 2;
  }
  /** Dibuja en coordenadas del mundo hasta el restore. */
  entrar(c: CanvasRenderingContext2D): void { c.save(); c.translate(this.ox, this.oy); c.scale(this.k, this.k); }
  x(px: number): number { return (px - this.ox) / this.k; }
  y(py: number): number { return (py - this.oy) / this.k; }
}
