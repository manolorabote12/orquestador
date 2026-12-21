// Mapa de niveles común (Gemas, Burbujas y los que vengan): camino que sube, nodos con estrellas, candados,
// cabecera con el total de estrellas y botón «Jugar nivel N». Se arrastra para subir y bajar.

import { MOSTAZA, PAPEL, ROJO, TINTA, arte, boton, dentro, letras, panel, sprite, type Zona } from "./estilo";

/** Premio por nivel que se enseña en el mapa (la app lo sube durante los eventos: x2 en Navidad). */
export const premiosMapa = { nivel: 3, diez: 33 };

export interface Progreso { hasta: number; estrellas: Record<number, number> }

export class MapaNiveles {
  private scroll = 0;
  private arrastre: { y: number; s: number; movido: boolean } | null = null;
  private zonas: Record<string, Zona> = {};
  constructor(private o: { fondo: string; titulo: string; madera?: string; candado?: string }) {}

  dibujar(c: CanvasRenderingContext2D, ancho: number, alto: number, p: Progreso): void {
    const mi = arte(this.o.fondo);
    if (mi) { // la imagen se repite hacia arriba según lo que hayas subido
      const h = (mi.naturalHeight * ancho) / mi.naturalWidth;
      const off = ((this.scroll % h) + h) % h;
      for (let y = alto - h + off; y > -h; y -= h) c.drawImage(mi, 0, y, ancho, h);
      for (let y = alto - h + off + h; y < alto; y += h) c.drawImage(mi, 0, y, ancho, h);
    } else { c.fillStyle = "#c49a5a"; c.fillRect(0, 0, ancho, alto); }
    const sep = 96, base = alto - 120;
    const pos = (n: number): [number, number] => [ancho / 2 + Math.sin(n * 0.85) * ancho * 0.27, base - (n - 1) * sep + this.scroll];
    const ultimo = p.hasta + 6;
    c.save(); c.lineWidth = 14; c.lineCap = "round"; c.strokeStyle = "rgba(29,20,16,0.6)"; c.setLineDash([2, 22]);
    c.beginPath();
    for (let n = 1; n <= ultimo; n++) { const [x, y] = pos(n); if (n === 1) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke(); c.restore();
    this.zonas = {};
    for (let n = 1; n <= ultimo; n++) {
      const [x, y] = pos(n);
      if (y < -60 || y > alto + 60) continue;
      const abierto = n <= p.hasta, actual = n === p.hasta;
      const r = actual ? 34 + Math.sin(performance.now() / 250) * 2 : 28;
      if (actual) { c.beginPath(); c.arc(x, y, r + 10, 0, Math.PI * 2); c.fillStyle = "rgba(232,179,58,0.4)"; c.fill(); }
      c.beginPath(); c.arc(x + 3, y + 4, r, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = abierto ? (actual ? MOSTAZA : ROJO) : "#9a8466"; c.fill();
      c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
      if (abierto) letras(c, String(n), x, y + 1, 22, actual ? TINTA : PAPEL);
      else if (!sprite(c, this.o.candado ?? "gemas/candado", x, y, r * 1.2)) letras(c, String(n), x, y + 1, 20, PAPEL);
      const est = p.estrellas[n] ?? 0;
      for (let i = 0; i < 3; i++) {
        const sx = x + (i - 1) * 20, sy = y - r - 8 - (i === 1 ? 5 : 0);
        c.globalAlpha = i < est ? 1 : 0.3;
        if (!sprite(c, "comun/estrella", sx, sy, 20)) letras(c, "★", sx, sy, 18, MOSTAZA);
        c.globalAlpha = 1;
      }
      // Premio de nivel (se cobra en monedas reales): cada 10 niveles, el gordo
      if (n % 10 === 0 && n >= p.hasta) {
        const bx = x + r * 0.95, by = y - r * 0.55 + Math.sin(performance.now() / 300 + n) * 2;
        c.beginPath(); c.roundRect(bx - 4, by - 13, 58, 26, 13); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        sprite(c, "moneda", bx + 8, by, 20);
        letras(c, `+${premiosMapa.diez}`, bx + 20, by + 1, 14, TINTA, "left", false);
      }
      if (abierto) this.zonas["n" + n] = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
    }
    panel(c, 12, 12, ancho - 24, 56, this.o.madera ?? "#6b4428", 18);
    letras(c, this.o.titulo, 30, 34, 22, PAPEL, "left");
    letras(c, `Cada nivel +${premiosMapa.nivel} monedas · cada 10, +${premiosMapa.diez}`, 30, 56, 11, MOSTAZA, "left", false);
    const total = Object.values(p.estrellas).reduce((s, v) => s + v, 0);
    sprite(c, "comun/estrella", ancho - 112, 40, 26);
    letras(c, String(total), ancho - 94, 41, 20, MOSTAZA, "left");
    this.zonas.jugar = boton(c, { x: ancho / 2 - 120, y: alto - 78, w: 240, h: 58 }, `Jugar nivel ${p.hasta}`, MOSTAZA, 22);
  }

  tocar(_x: number, y: number): void { this.arrastre = { y, s: this.scroll, movido: false }; }
  mover(_x: number, y: number, p: Progreso): void {
    if (!this.arrastre) return;
    const d = y - this.arrastre.y;
    if (Math.abs(d) > 8) this.arrastre.movido = true;
    this.scroll = Math.max(0, Math.min((p.hasta + 4) * 96, this.arrastre.s + d));
  }
  /** Devuelve el nivel elegido (o null si solo se ha arrastrado). */
  soltar(x: number, y: number, p: Progreso): number | null {
    const a = this.arrastre; this.arrastre = null;
    if (!a || a.movido) return null;
    if (dentro(x, y, this.zonas.jugar)) return p.hasta;
    for (const [k, z] of Object.entries(this.zonas)) if (k.startsWith("n") && dentro(x, y, z)) return Number(k.slice(1));
    return null;
  }
}
