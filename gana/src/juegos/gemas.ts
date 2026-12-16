// Gemas (unir 3) de PlayPaga: intercambia dos gemas vecinas para hacer filas de 3 o más. 30 movimientos por
// partida; las cadenas multiplican. Lógica pura arriba (se prueba con Node), dibujo y animaciones abajo.

import { arrancar, dentro, fondo, gema, marcador, pantallaFin, redondo, texto, type DefJuego } from "./marco";

export const N = 8, TIPOS = 6;
export type Tablero = number[][]; // -1 = vacío

export function grupos(t: Tablero): Set<string> {
  const s = new Set<string>();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = t[y][x];
    if (v < 0) continue;
    if (x <= N - 3 && t[y][x + 1] === v && t[y][x + 2] === v) {
      let k = x; while (k < N && t[y][k] === v) { s.add(`${k},${y}`); k++; }
    }
    if (y <= N - 3 && t[y + 1][x] === v && t[y + 2][x] === v) {
      let k = y; while (k < N && t[k][x] === v) { s.add(`${x},${k}`); k++; }
    }
  }
  return s;
}

export function nuevo(azar = Math.random): Tablero {
  const t: Tablero = Array.from({ length: N }, () => Array(N).fill(0));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v: number;
    do { v = Math.floor(azar() * TIPOS); } while ((x >= 2 && t[y][x - 1] === v && t[y][x - 2] === v) || (y >= 2 && t[y - 1][x] === v && t[y - 2][x] === v));
    t[y][x] = v;
  }
  return hayJugada(t) ? t : nuevo(azar);
}

export function intercambiar(t: Tablero, a: [number, number], b: [number, number]): Tablero {
  const r = t.map((f) => [...f]);
  [r[a[1]][a[0]], r[b[1]][b[0]]] = [r[b[1]][b[0]], r[a[1]][a[0]]];
  return r;
}

export function hayJugada(t: Tablero): boolean {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (x < N - 1 && grupos(intercambiar(t, [x, y], [x + 1, y])).size) return true;
    if (y < N - 1 && grupos(intercambiar(t, [x, y], [x, y + 1])).size) return true;
  }
  return false;
}

/** Quita los grupos, hace caer y rellena. Devuelve las celdas quitadas y cuánto cayó cada nueva (para animar). */
export function resolver(t: Tablero, azar = Math.random): { tablero: Tablero; quitadas: number; caida: number[][] } {
  const s = grupos(t);
  const r = t.map((f) => [...f]);
  for (const k of s) { const [x, y] = k.split(",").map(Number); r[y][x] = -1; }
  const caida = Array.from({ length: N }, () => Array(N).fill(0));
  for (let x = 0; x < N; x++) {
    // Las que quedan bajan (de abajo arriba) y cada una recuerda cuánto bajó; las nuevas entran desde arriba.
    const quedan: { y: number; v: number }[] = [];
    for (let y = N - 1; y >= 0; y--) if (r[y][x] >= 0) quedan.push({ y, v: r[y][x] });
    const faltan = N - quedan.length;
    for (let i = 0; i < N; i++) {
      const y = N - 1 - i;
      if (i < quedan.length) { r[y][x] = quedan[i].v; caida[y][x] = y - quedan[i].y; }
      else { r[y][x] = Math.floor(azar() * TIPOS); caida[y][x] = faltan; }
    }
  }
  return { tablero: r, quitadas: s.size, caida };
}

export const juegoGemas: DefJuego = {
  id: "pp-gemas", titulo: "Gemas", descripcion: "Une 3 o más gemas iguales. 30 movimientos.", imagen: "arte/cofre/brillo.webp", color: "#7b5cff",
  crear(lienzo, base) {
    return arrancar(lienzo, "pp-gemas", base.toque, (ctx) => {
      let t = nuevo(), puntos = 0, movs = 30, fin = false, record = false, boton = { x: 0, y: 0, w: 0, h: 0 };
      let sel: [number, number] | null = null, desde: [number, number, number, number] | null = null;
      let animando = 0, cadena = 0, desp = Array.from({ length: N }, () => Array(N).fill(0)), destellos: { x: number; y: number; t: number; v: number }[] = [];
      let geo = { x0: 0, y0: 0, celda: 0 };
      const celdaEn = (x: number, y: number): [number, number] | null => {
        const cx = Math.floor((x - geo.x0) / geo.celda), cy = Math.floor((y - geo.y0) / geo.celda);
        return cx >= 0 && cy >= 0 && cx < N && cy < N ? [cx, cy] : null;
      };
      const cascada = () => {
        const s = grupos(t);
        if (!s.size) {
          cadena = 0;
          if (movs <= 0) { fin = true; record = ctx.guardarMejor(puntos); ctx.sonar("fanfarria"); }
          else if (!hayJugada(t)) { t = nuevo(); }
          return;
        }
        cadena++;
        for (const k of s) { const [x, y] = k.split(",").map(Number); destellos.push({ x, y, t: 0, v: t[y][x] }); }
        puntos += s.size * 10 * cadena;
        ctx.sonar(cadena > 1 ? "fanfarria" : "moneda");
        ctx.vibrar(cadena > 1 ? "exito" : "suave");
        const r = resolver(t);
        t = r.tablero;
        desp = r.caida.map((f) => f.map((v) => v));
        animando = 0.28;
      };
      const probar = (a: [number, number], b: [number, number]) => {
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
        const r = intercambiar(t, a, b);
        if (!grupos(r).size) { ctx.sonar("error"); ctx.vibrar("error"); return; }
        t = r; movs--; sel = null; cascada();
      };
      return {
        tocar(x, y) {
          if (fin) { if (dentro(x, y, boton)) { t = nuevo(); puntos = 0; movs = 30; fin = false; } return; }
          if (animando > 0) return;
          const c = celdaEn(x, y);
          if (!c) return;
          desde = [x, y, c[0], c[1]];
          if (sel && (sel[0] !== c[0] || sel[1] !== c[1])) { probar(sel, c); return; }
          sel = c; ctx.sonar("toque");
        },
        mover(x, y) {
          if (!desde || animando > 0 || fin) return;
          const dx = x - desde[0], dy = y - desde[1];
          if (Math.max(Math.abs(dx), Math.abs(dy)) < geo.celda * 0.45) return;
          const a: [number, number] = [desde[2], desde[3]];
          const b: [number, number] = Math.abs(dx) > Math.abs(dy) ? [a[0] + Math.sign(dx), a[1]] : [a[0], a[1] + Math.sign(dy)];
          desde = null;
          if (b[0] >= 0 && b[1] >= 0 && b[0] < N && b[1] < N) probar(a, b);
        },
        soltar() { desde = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          fondo(ctx, "#5a3ed6", "#22c3c3");
          marcador(ctx, puntos, `${movs} movs`);
          const lado = Math.min(ancho - 24, alto - 150, 480);
          geo = { x0: (ancho - lado) / 2, y0: Math.max(96, (alto - lado) / 2 + 24), celda: lado / N };
          redondo(c, geo.x0 - 6, geo.y0 - 6, lado + 12, lado + 12, 18); c.fillStyle = "rgba(43,35,80,0.35)"; c.fill();
          if (animando > 0) { animando -= dt; if (animando <= 0) cascada(); }
          const k = animando > 0 ? animando / 0.28 : 0;
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            if ((x + y) % 2 === 0) { c.fillStyle = "rgba(255,255,255,0.07)"; c.fillRect(geo.x0 + x * geo.celda, geo.y0 + y * geo.celda, geo.celda, geo.celda); }
            const v = t[y][x];
            if (v < 0) continue;
            const caeY = desp[y][x] * geo.celda * k;
            const elegida = sel && sel[0] === x && sel[1] === y;
            const r = geo.celda * (elegida ? 0.44 + Math.sin(performance.now() / 120) * 0.03 : 0.4);
            gema(c, geo.x0 + (x + 0.5) * geo.celda, geo.y0 + (y + 0.5) * geo.celda - caeY, r, v);
          }
          for (const d of destellos) {
            d.t += dt;
            c.globalAlpha = Math.max(0, 1 - d.t * 3);
            gema(c, geo.x0 + (d.x + 0.5) * geo.celda, geo.y0 + (d.y + 0.5) * geo.celda, geo.celda * (0.4 + d.t * 1.5), d.v);
            c.globalAlpha = 1;
          }
          destellos = destellos.filter((d) => d.t < 0.35);
          if (cadena > 1 && animando > 0) texto(c, `¡Cadena x${cadena}!`, ancho / 2, geo.y0 - 24, 22, "#ffc93c");
          if (fin) boton = pantallaFin(ctx, "¡Sin movimientos!", puntos, record);
        },
      };
    });
  },
};
