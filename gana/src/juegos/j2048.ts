// 2048 de PlayPaga: desliza y une fichas iguales. Lógica pura (se prueba con Node) + dibujo con animación.

import { arrancar, ficha, fondo, marcador, pantallaFin, dentro, redondo, texto, type DefJuego } from "./marco";

export type Rejilla = number[][];
export type Dir = "izq" | "der" | "arriba" | "abajo";

/** Desliza una fila hacia la izquierda uniendo iguales (cada ficha se une una vez). */
export function deslizarFila(fila: number[]): { fila: number[]; puntos: number } {
  const v = fila.filter((x) => x);
  const out: number[] = [];
  let puntos = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i] === v[i + 1]) { out.push(v[i] * 2); puntos += v[i] * 2; i++; } else out.push(v[i]);
  }
  while (out.length < fila.length) out.push(0);
  return { fila: out, puntos };
}

const girar = (g: Rejilla): Rejilla => g[0].map((_, i) => g.map((f) => f[i]).reverse());

export function mover(g: Rejilla, dir: Dir): { rejilla: Rejilla; puntos: number; movido: boolean } {
  const vueltas = { izq: 0, abajo: 1, der: 2, arriba: 3 }[dir];
  let r = g.map((f) => [...f]);
  for (let i = 0; i < vueltas; i++) r = girar(r);
  let puntos = 0;
  r = r.map((f) => { const d = deslizarFila(f); puntos += d.puntos; return d.fila; });
  for (let i = 0; i < (4 - vueltas) % 4; i++) r = girar(r);
  const movido = r.some((f, y) => f.some((v, x) => v !== g[y][x]));
  return { rejilla: r, puntos, movido };
}

export function vacias(g: Rejilla): [number, number][] {
  const out: [number, number][] = [];
  g.forEach((f, y) => f.forEach((v, x) => { if (!v) out.push([x, y]); }));
  return out;
}

export function puedeMover(g: Rejilla): boolean {
  return (["izq", "der", "arriba", "abajo"] as Dir[]).some((d) => mover(g, d).movido);
}

export function ponerFicha(g: Rejilla, azar = Math.random): Rejilla {
  const v = vacias(g);
  if (!v.length) return g;
  const [x, y] = v[Math.floor(azar() * v.length)];
  const r = g.map((f) => [...f]);
  r[y][x] = azar() < 0.9 ? 2 : 4;
  return r;
}

const COLOR: Record<number, string> = { 2: "#fff3d6", 4: "#ffe3a8", 8: "#ffc93c", 16: "#ff8a3d", 32: "#ff5fa2", 64: "#e5418a",
  128: "#7b5cff", 256: "#5a3ed6", 512: "#22c3c3", 1024: "#3ccf7a", 2048: "#ffd700" };

export const juego2048: DefJuego = {
  id: "pp-2048", titulo: "Monedas 2048", descripcion: "Desliza y une monedas iguales hasta llegar a 2048.",
  imagen: "arte/moneda.webp", color: "#ffc93c",
  crear(lienzo, base) {
    return arrancar(lienzo, "pp-2048", base.toque, (ctx) => {
      let g: Rejilla = ponerFicha(ponerFicha([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]));
      let puntos = 0, fin = false, record = false, boton = { x: 0, y: 0, w: 0, h: 0 };
      let nuevas = new Map<string, number>();
      let inicio: [number, number] | null = null;
      const reiniciar = () => { g = ponerFicha(ponerFicha([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])); puntos = 0; fin = false; nuevas.clear(); };
      const jugar = (d: Dir) => {
        const r = mover(g, d);
        if (!r.movido) { ctx.vibrar(); return; }
        const antes = g;
        g = ponerFicha(r.rejilla);
        puntos += r.puntos;
        g.forEach((f, y) => f.forEach((v, x) => { if (v && v !== antes[y][x]) nuevas.set(`${x},${y}`, 0); }));
        ctx.sonar(r.puntos ? "moneda" : "toque");
        if (r.puntos >= 128) ctx.vibrar("exito");
        if (!puedeMover(g)) { fin = true; record = ctx.guardarMejor(puntos); ctx.sonar("error"); }
      };
      const teclas = (ev: KeyboardEvent) => {
        const d = ({ ArrowLeft: "izq", ArrowRight: "der", ArrowUp: "arriba", ArrowDown: "abajo" } as Record<string, Dir>)[ev.key];
        if (d && !fin) { ev.preventDefault(); ctx.toque(); jugar(d); }
      };
      window.addEventListener("keydown", teclas);
      return {
        tocar(x, y) { if (fin && dentro(x, y, boton)) reiniciar(); else inicio = [x, y]; },
        soltar(x, y) {
          if (!inicio || fin) return;
          const dx = x - inicio[0], dy = y - inicio[1];
          inicio = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          jugar(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "der" : "izq") : (dy > 0 ? "abajo" : "arriba"));
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          fondo(ctx, "#ffb347", "#ff5fa2");
          marcador(ctx, puntos);
          const lado = Math.min(ancho - 32, alto - 160, 460), x0 = (ancho - lado) / 2, y0 = Math.max(100, (alto - lado) / 2 + 20);
          const hueco = lado * 0.03, celda = (lado - hueco * 5) / 4;
          ficha(c, x0, y0, lado, lado, "rgba(43,35,80,0.28)", "rgba(43,35,80,0.25)", 20);
          for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
            const px = x0 + hueco + x * (celda + hueco), py = y0 + hueco + y * (celda + hueco);
            redondo(c, px, py, celda, celda, 12); c.fillStyle = "rgba(255,255,255,0.18)"; c.fill();
            const v = g[y][x];
            if (!v) continue;
            const k = nuevas.get(`${x},${y}`);
            const esc = k === undefined ? 1 : Math.min(1, 0.5 + k * 4);
            if (k !== undefined) { nuevas.set(`${x},${y}`, k + dt); if (k > 0.2) nuevas.delete(`${x},${y}`); }
            const s = celda * esc, ox = px + (celda - s) / 2, oy = py + (celda - s) / 2;
            ficha(c, ox, oy, s, s, COLOR[v] ?? "#2b2350", "rgba(0,0,0,0.25)", 12);
            texto(c, String(v), ox + s / 2, oy + s / 2, s * (v >= 1024 ? 0.3 : v >= 128 ? 0.36 : 0.44), v <= 4 ? "#7a4a00" : "#fff");
          }
          texto(c, "Desliza para unir monedas", ancho / 2, Math.min(alto - 30, y0 + lado + 30), 15, "#fff", "center", 600);
          if (fin) boton = pantallaFin(ctx, "Sin movimientos", puntos, record);
        },
        parar() { window.removeEventListener("keydown", teclas); },
      };
    });
  },
};
