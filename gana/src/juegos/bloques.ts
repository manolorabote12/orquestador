// Bloques de PlayPaga (estilo 1010): arrastra piezas al tablero de 8x8; las filas y columnas llenas se borran.
// La partida acaba cuando ninguna de las piezas que quedan cabe. Lógica pura (se prueba con Node) + dibujo.

import { arrancar, COLORES, dentro, ficha, fondo, marcador, pantallaFin, redondo, texto, type DefJuego } from "./marco";

export const T = 8;
export type Pieza = { celdas: [number, number][]; color: number };
export type Tab = number[][]; // -1 vacío, si no, color

export const FORMAS: [number, number][][] = [
  [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
];

export const vacio = (): Tab => Array.from({ length: T }, () => Array(T).fill(-1));

export function cabe(t: Tab, p: Pieza, x: number, y: number): boolean {
  return p.celdas.every(([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < T && b < T && t[b][a] < 0; });
}

export function cabeEnAlgunSitio(t: Tab, p: Pieza): boolean {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (cabe(t, p, x, y)) return true;
  return false;
}

/** Coloca y borra lo lleno. Devuelve el tablero, líneas borradas y celdas borradas (para animar). */
export function colocar(t: Tab, p: Pieza, x: number, y: number): { tab: Tab; lineas: number; borradas: [number, number][] } {
  const r = t.map((f) => [...f]);
  for (const [dx, dy] of p.celdas) r[y + dy][x + dx] = p.color;
  const filas = [...Array(T).keys()].filter((j) => r[j].every((v) => v >= 0));
  const cols = [...Array(T).keys()].filter((i) => r.every((f) => f[i] >= 0));
  const borradas: [number, number][] = [];
  for (const j of filas) for (let i = 0; i < T; i++) borradas.push([i, j]);
  for (const i of cols) for (let j = 0; j < T; j++) borradas.push([i, j]);
  for (const [i, j] of borradas) r[j][i] = -1;
  return { tab: r, lineas: filas.length + cols.length, borradas };
}

export function tanda(azar = Math.random): Pieza[] {
  return [0, 1, 2].map(() => ({ celdas: FORMAS[Math.floor(azar() * FORMAS.length)], color: Math.floor(azar() * COLORES.length) }));
}

export const juegoBloques: DefJuego = {
  id: "pp-bloques", titulo: "Bloques", descripcion: "Encaja piezas y llena filas y columnas.", imagen: "arte/cofre/sorprendido.webp", color: "#2f8f83",
  crear(lienzo, base) {
    return arrancar(lienzo, "pp-bloques", base.toque, (ctx) => {
      let tab = vacio(), piezas: (Pieza | null)[] = tanda(), puntos = 0, combo = 0, fin = false, record = false, boton = { x: 0, y: 0, w: 0, h: 0 };
      let arrastre: { i: number; x: number; y: number } | null = null;
      let flashes: { x: number; y: number; t: number; c: number }[] = [];
      let geo = { x0: 0, y0: 0, celda: 0, bandejaY: 0 };
      const ranura = (i: number) => ({ x: (ctx.ancho / 3) * i, y: geo.bandejaY, w: ctx.ancho / 3, h: geo.celda * 3.2 });
      const reiniciar = () => { tab = vacio(); piezas = tanda(); puntos = 0; combo = 0; fin = false; };
      const comprobarFin = () => {
        if (piezas.every((p) => !p)) piezas = tanda();
        if (!piezas.some((p) => p && cabeEnAlgunSitio(tab, p))) { fin = true; record = ctx.guardarMejor(puntos); ctx.sonar("error"); }
      };
      /** Celda donde caería la pieza arrastrada (se dibuja algo por encima del dedo). */
      const destino = (p: Pieza, x: number, y: number): [number, number] => {
        const w = Math.max(...p.celdas.map((c) => c[0])) + 1, h = Math.max(...p.celdas.map((c) => c[1])) + 1;
        const px = x - (w * geo.celda) / 2, py = y - h * geo.celda - geo.celda * 1.2;
        return [Math.round((px - geo.x0) / geo.celda), Math.round((py - geo.y0) / geo.celda)];
      };
      const dibujarPieza = (p: Pieza, x: number, y: number, celda: number, alfa = 1) => {
        ctx.c.globalAlpha = alfa;
        for (const [dx, dy] of p.celdas) ficha(ctx.c, x + dx * celda + 1.5, y + dy * celda + 1.5, celda - 3, celda - 3, COLORES[p.color], "rgba(0,0,0,0.25)", 6);
        ctx.c.globalAlpha = 1;
      };
      return {
        tocar(x, y) {
          if (fin) { if (dentro(x, y, boton)) reiniciar(); return; }
          for (let i = 0; i < 3; i++) if (piezas[i] && dentro(x, y, ranura(i))) { arrastre = { i, x, y }; ctx.sonar("toque"); }
        },
        mover(x, y) { if (arrastre) { arrastre.x = x; arrastre.y = y; } },
        soltar() {
          if (!arrastre) return;
          const p = piezas[arrastre.i]!;
          const [cx, cy] = destino(p, arrastre.x, arrastre.y);
          if (cabe(tab, p, cx, cy)) {
            const r = colocar(tab, p, cx, cy);
            tab = r.tab;
            piezas[arrastre.i] = null;
            puntos += p.celdas.length;
            if (r.lineas) {
              combo++;
              puntos += r.lineas * 10 * r.lineas * combo;
              for (const [i, j] of r.borradas) flashes.push({ x: i, y: j, t: 0, c: p.color });
              ctx.sonar(r.lineas > 1 || combo > 1 ? "fanfarria" : "moneda");
              ctx.vibrar("exito");
            } else { combo = 0; ctx.sonar("toque"); }
            comprobarFin();
          } else ctx.vibrar("error");
          arrastre = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          fondo(ctx, "#22c3c3", "#7b5cff");
          marcador(ctx, puntos, combo > 1 ? `Combo x${combo}` : undefined);
          const lado = Math.min(ancho - 32, alto * 0.55, 440);
          geo = { x0: (ancho - lado) / 2, y0: 92, celda: lado / T, bandejaY: 92 + lado + 24 };
          redondo(c, geo.x0 - 6, geo.y0 - 6, lado + 12, lado + 12, 16); c.fillStyle = "#6b4428"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#1d1410"; c.stroke();
          for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
            const v = tab[y][x];
            if (v >= 0) ficha(c, geo.x0 + x * geo.celda + 1.5, geo.y0 + y * geo.celda + 1.5, geo.celda - 3, geo.celda - 3, COLORES[v], "rgba(0,0,0,0.25)", 6);
            else { redondo(c, geo.x0 + x * geo.celda + 2, geo.y0 + y * geo.celda + 2, geo.celda - 4, geo.celda - 4, 6); c.fillStyle = "rgba(255,240,210,0.13)"; c.fill(); }
          }
          // Sombra de dónde caería
          if (arrastre) {
            const p = piezas[arrastre.i]!;
            const [cx, cy] = destino(p, arrastre.x, arrastre.y);
            if (cabe(tab, p, cx, cy)) dibujarPieza(p, geo.x0 + cx * geo.celda, geo.y0 + cy * geo.celda, geo.celda, 0.35);
          }
          for (const f of flashes) {
            f.t += dt;
            c.globalAlpha = Math.max(0, 1 - f.t * 2.5);
            const s = geo.celda * (1 + f.t * 2);
            ficha(c, geo.x0 + (f.x + 0.5) * geo.celda - s / 2, geo.y0 + (f.y + 0.5) * geo.celda - s / 2, s, s, "#ffffff", "transparent", 6);
            c.globalAlpha = 1;
          }
          flashes = flashes.filter((f) => f.t < 0.4);
          const mini = Math.min(geo.celda * 0.6, 26);
          for (let i = 0; i < 3; i++) {
            const p = piezas[i];
            if (!p || (arrastre && arrastre.i === i)) continue;
            const w = Math.max(...p.celdas.map((q) => q[0])) + 1, h = Math.max(...p.celdas.map((q) => q[1])) + 1;
            const r = ranura(i);
            const cabeAlgo = cabeEnAlgunSitio(tab, p);
            dibujarPieza(p, r.x + (r.w - w * mini) / 2, r.y + (r.h - h * mini) / 2, mini, cabeAlgo ? 1 : 0.35);
          }
          if (arrastre) {
            const p = piezas[arrastre.i]!;
            const w = Math.max(...p.celdas.map((q) => q[0])) + 1, h = Math.max(...p.celdas.map((q) => q[1])) + 1;
            dibujarPieza(p, arrastre.x - (w * geo.celda) / 2, arrastre.y - h * geo.celda - geo.celda * 1.2, geo.celda);
          }
          if (!fin && puntos === 0) texto(c, "Arrastra las piezas al tablero", ancho / 2, Math.min(alto - 24, geo.bandejaY + geo.celda * 3.6), 15, "#fff", "center", 600);
          if (fin) boton = pantallaFin(ctx, "¡No caben más!", puntos, record);
        },
      };
    });
  },
};
