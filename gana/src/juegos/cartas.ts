// Base común de los juegos de cartas de PlayPaga (TriPeaks, Pirámide, Golf, Spider, FreeCell…): baraja, dibujo de
// las cartas con el estilo de los años 30 (figuras de RunPod, dorso propio), el tapete y cartas que vuelan.

import { MOSTAZA, PAPEL, ROJO, TINTA, arte, letras, precargar } from "./estilo";


export interface Carta { palo: number; valor: number }   // palo 0♠ 1♥ 2♦ 3♣; valor 1..13
export const PALOS = ["♠", "♥", "♦", "♣"];
export const VALOR = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const roja = (c: Carta) => c.palo === 1 || c.palo === 2;

export type Azar = () => number;
export function semilla(s: number): Azar {
  let v = (s * 2654435761) % 2147483647 || 1;
  return () => ((v = (v * 16807) % 2147483647) / 2147483647);
}

/** Baraja francesa mezclada (o varias, para Spider). `palos` limita los palos (Spider de 1 o 2 palos). */
export function baraja(az: Azar, mazos = 1, palos = [0, 1, 2, 3]): Carta[] {
  const b: Carta[] = [];
  for (let m = 0; m < mazos; m++) for (let k = 0; k < 4; k++) for (let v = 1; v <= 13; v++) b.push({ palo: palos[k % palos.length], valor: v });
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function precargarCartas(): void { precargar(["cartas/ca_rey", "cartas/ca_reina", "cartas/ca_jota", "cartas/ca_dorso", "cartas/ca_mesa", "cartas/ca_mapa"]); }

/** El tapete: fieltro verde con luz de lámpara, borde de madera y un poco de textura (dibujado, sin costuras). */
let fieltro: HTMLCanvasElement | null = null;
export function mesa(c: CanvasRenderingContext2D, ancho: number, alto: number): void {
  if (!fieltro) {
    fieltro = document.createElement("canvas"); fieltro.width = fieltro.height = 96;
    const f = fieltro.getContext("2d")!, d = f.createImageData(96, 96);
    for (let k = 0; k < d.data.length; k += 4) { const n = Math.random() * 18; d.data[k] = 0; d.data[k + 1] = 0; d.data[k + 2] = 0; d.data[k + 3] = n; }
    f.putImageData(d, 0, 0);
  }
  c.fillStyle = "#4a2d18"; c.fillRect(0, 0, ancho, alto);
  const g = c.createRadialGradient(ancho / 2, alto * 0.42, 40, ancho / 2, alto * 0.45, Math.max(ancho, alto) * 0.75);
  g.addColorStop(0, "#3f8a5c"); g.addColorStop(1, "#1f4d33");
  c.beginPath(); c.roundRect(8, 8, ancho - 16, alto - 16, 26); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.fillStyle = c.createPattern(fieltro, "repeat")!; c.fillRect(0, 0, ancho, alto); c.restore();
  c.lineWidth = 4; c.strokeStyle = "#1d1410"; c.stroke();
  c.beginPath(); c.roundRect(16, 16, ancho - 32, alto - 32, 20); c.lineWidth = 1.5; c.strokeStyle = "rgba(232,179,58,0.35)"; c.stroke();
}

function caja(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void { c.beginPath(); c.roundRect(x, y, w, h, Math.max(3, w * 0.1)); }

export interface OpcionesCarta { apagada?: boolean; elegida?: boolean; pista?: boolean; alfa?: number }

/** Dibuja una carta boca arriba (o el dorso si `carta` es null) con su esquina arriba a la izquierda en (x, y). */
export function dibujarCarta(c: CanvasRenderingContext2D, carta: Carta | null, x: number, y: number, w: number, h: number, o: OpcionesCarta = {}): void {
  c.save();
  if (o.alfa !== undefined) c.globalAlpha = o.alfa;
  const y2 = o.elegida ? y - h * 0.08 : y;
  caja(c, x + w * 0.04, y2 + w * 0.06, w, h); c.fillStyle = "rgba(29,20,16,0.35)"; c.fill();
  if (!carta) {
    const d = arte("cartas/ca_dorso");
    caja(c, x, y2, w, h); c.save(); c.clip();
    if (d) { const sx = d.naturalWidth * 0.14, sy = d.naturalHeight * 0.13; c.drawImage(d, sx, sy, d.naturalWidth - sx * 2, d.naturalHeight - sy * 2, x, y2, w, h); } // sin las esquinas
    else { c.fillStyle = ROJO; c.fillRect(x, y2, w, h); c.strokeStyle = "rgba(243,227,195,0.6)"; c.lineWidth = 1; for (let k = -h; k < w + h; k += 7) { c.beginPath(); c.moveTo(x + k, y2); c.lineTo(x + k + h, y2 + h); c.stroke(); } }
    c.restore();
    caja(c, x, y2, w, h); c.lineWidth = Math.max(1.5, w * 0.035); c.strokeStyle = TINTA; c.stroke();
    c.restore();
    return;
  }
  caja(c, x, y2, w, h); c.fillStyle = "#fbf3df"; c.fill();
  c.lineWidth = o.elegida || o.pista ? Math.max(3, w * 0.07) : Math.max(1.5, w * 0.035);
  c.strokeStyle = o.elegida ? MOSTAZA : o.pista ? "#2f8f83" : TINTA; c.stroke();
  const color = roja(carta) ? "#c0392b" : TINTA;
  const t = Math.max(9, w * 0.28);
  // Esquina
  c.font = `${t}px 'Luckiest Guy', Fredoka, sans-serif`; c.textAlign = "left"; c.textBaseline = "top"; c.fillStyle = color;
  c.fillText(VALOR[carta.valor], x + w * 0.08, y2 + h * 0.05);
  c.font = `700 ${t * 0.85}px sans-serif`; c.fillText(PALOS[carta.palo], x + w * 0.08, y2 + h * 0.05 + t * 0.95);
  // Centro: figura de RunPod o el palo grande
  const figura = carta.valor >= 11 ? arte(`cartas/ca_${["jota", "reina", "rey"][carta.valor - 11]}`) : null;
  if (figura) {
    const tam = Math.min(w * 0.78, h * 0.55), k = tam / Math.max(figura.naturalWidth, figura.naturalHeight);
    c.drawImage(figura, x + w / 2 - figura.naturalWidth * k / 2 + w * 0.08, y2 + h * 0.6 - figura.naturalHeight * k / 2, figura.naturalWidth * k, figura.naturalHeight * k);
  } else {
    c.font = `700 ${w * (carta.valor === 1 ? 0.7 : 0.55)}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(PALOS[carta.palo], x + w * 0.56, y2 + h * 0.6);
  }
  if (o.apagada) { caja(c, x, y2, w, h); c.fillStyle = "rgba(40,25,10,0.32)"; c.fill(); }
  c.restore();
}

/** Cartas en el aire: van de un sitio a otro en arco y, al llegar, avisan. */
export class Vuelos {
  private v: { carta: Carta | null; x0: number; y0: number; x1: number; y1: number; t: number; dur: number; fin?: () => void }[] = [];
  lanzar(carta: Carta | null, x0: number, y0: number, x1: number, y1: number, dur = 0.25, fin?: () => void): void { this.v.push({ carta, x0, y0, x1, y1, t: 0, dur, fin }); }
  get activos(): number { return this.v.length; }
  dibujar(c: CanvasRenderingContext2D, dt: number, w: number, h: number): void {
    for (const v of this.v) {
      v.t += dt / v.dur;
      const k = Math.min(1, v.t), e = 1 - (1 - k) * (1 - k);
      dibujarCarta(c, v.carta, v.x0 + (v.x1 - v.x0) * e, v.y0 + (v.y1 - v.y0) * e - Math.sin(k * Math.PI) * 40, w, h);
      if (v.t >= 1 && v.fin) { const f = v.fin; v.fin = undefined; f(); }
    }
    this.v = this.v.filter((v) => v.t < 1);
  }
}

/** Botón de mesa (madera con letras de cartel). */
export function botonMesa(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, txt: string, activo = true): { x: number; y: number; w: number; h: number } {
  caja(c, x + 3, y + 4, w, h); c.fillStyle = TINTA; c.fill();
  caja(c, x, y, w, h); c.fillStyle = activo ? "#f3e3c3" : "#bfae8a"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
  letras(c, txt, x + w / 2, y + h / 2 + 1, Math.min(16, h * 0.38), TINTA, "center", false);
  return { x, y, w, h };
}
export { PAPEL };
