// Gemas de PlayPaga: mapa de niveles con objetivos (puntos, recoger colores, romper hielo), 1–3 estrellas,
// gemas especiales (rayada, bomba, arcoíris), potenciadores (martillo y barajar) y efectos de partículas.
// La lógica está en gemas-logica.ts (se prueba con Node); aquí solo el dibujo, las animaciones y los toques.

import { arrancar, dentro, ficha, gema, redondo, texto, type Ctx, type DefJuego } from "./marco";
import {
  N, ARCOIRIS, BOMBA, RAYA_H, RAYA_V, barajar, caer, celdasArcoiris, crear, esJugadaValida, estrellasDe, explotar, grupos,
  hayJugada, hieloQueda, intercambiar, nivel, objetivosCumplidos, type Nivel, type Progreso, type Tablero,
} from "./gemas-logica";

const COLOR_GEMA = ["#ff3b5c", "#3b8bff", "#2ecc71", "#ffc93c", "#a05cff", "#ff8a3d"];
const imgs = new Map<string, HTMLImageElement>();
function img(nombre: string): HTMLImageElement | null {
  let i = imgs.get(nombre);
  if (!i) { i = new Image(); i.src = `arte/gemas/${nombre}.webp`; imgs.set(nombre, i); }
  return i.complete && i.naturalWidth > 0 ? i : null;
}
function dibujarImg(c: CanvasRenderingContext2D, nombre: string, cx: number, cy: number, tam: number): boolean {
  const i = img(nombre);
  if (!i) return false;
  const k = tam / Math.max(i.naturalWidth, i.naturalHeight);
  c.drawImage(i, cx - (i.naturalWidth * k) / 2, cy - (i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k);
  return true;
}
/** Imagen que cubre toda la zona (como background-size: cover). */
function cubrir(c: CanvasRenderingContext2D, nombre: string, x: number, y: number, w: number, h: number): boolean {
  const i = img(nombre);
  if (!i) return false;
  const k = Math.max(w / i.naturalWidth, h / i.naturalHeight);
  c.drawImage(i, x + (w - i.naturalWidth * k) / 2, y + (h - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k);
  return true;
}

// ------------------------------------------------------------------ progreso guardado

interface Guardado { hasta: number; estrellas: Record<number, number>; martillo: number; barajar: number }
const CLAVE = "pp-gemas-prog";
function leer(): Guardado {
  try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g && g.hasta) return g; } catch { /* nada */ }
  return { hasta: 1, estrellas: {}, martillo: 3, barajar: 3 };
}
function guardar(g: Guardado): void { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } }

// ------------------------------------------------------------------ efectos

interface Particula { x: number; y: number; vx: number; vy: number; t: number; vida: number; color: string; tam: number; estrella?: boolean }
interface Flotante { x: number; y: number; t: number; txt: string; color: string }
interface Rayo { x: number; y: number; dir: "h" | "v" | "o"; t: number }

type Fase = "quieto" | "cambio" | "explota" | "cae" | "final";

export const juegoGemas: DefJuego = {
  id: "pp-gemas", titulo: "Gemas", descripcion: "Cientos de niveles: une gemas, crea bombas y arcoíris y consigue 3 estrellas.",
  imagen: "arte/gemas/gema_arcoiris.webp", color: "#7b5cff",
  crear(lienzo, base) {
    return arrancar(lienzo, "pp-gemas", base.toque, (ctx) => {
      let g = leer();
      let modo: "mapa" | "juego" | "fin" = "mapa";
      // Mapa
      let scroll = 0, arrastre: { y: number; s: number; movido: boolean } | null = null;
      // Partida
      let niv: Nivel = nivel(1), t: Tablero = crear(niv, Math.random), prog: Progreso = { puntos: 0, recogidas: [] };
      let movs = 0, fase: Fase = "quieto", reloj = 0, cadena = 0, caida: number[][] = [], ganado = false, estrellas = 0;
      let sel: [number, number] | null = null, desde: [number, number, number, number] | null = null;
      let cambio: { a: [number, number]; b: [number, number]; vuelta: boolean } | null = null;
      let pendiente: { forzar: [number, number][]; mov: [number, number][] } = { forzar: [], mov: [] };
      let herramienta: "martillo" | null = null, temblor = 0;
      let parts: Particula[] = [], flot: Flotante[] = [], rayos: Rayo[] = [];
      let geo = { x0: 0, y0: 0, celda: 0 };
      let botones: Record<string, { x: number; y: number; w: number; h: number }> = {};

      const centro = (x: number, y: number): [number, number] => [geo.x0 + (x + 0.5) * geo.celda, geo.y0 + (y + 0.5) * geo.celda];
      const celdaEn = (x: number, y: number): [number, number] | null => {
        const cx = Math.floor((x - geo.x0) / geo.celda), cy = Math.floor((y - geo.y0) / geo.celda);
        return cx >= 0 && cy >= 0 && cx < N && cy < N ? [cx, cy] : null;
      };
      const chispas = (px: number, py: number, color: string, n: number, fuerza = 1) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 220) * fuerza;
          parts.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t: 0, vida: 0.5 + Math.random() * 0.4, color, tam: 3 + Math.random() * 4, estrella: Math.random() < 0.25 });
        }
      };

      const empezar = (n: number) => {
        niv = nivel(n);
        t = crear(niv, Math.random);
        prog = { puntos: 0, recogidas: Array(6).fill(0) };
        movs = niv.movs; fase = "quieto"; cadena = 0; sel = null; herramienta = null; ganado = false;
        parts = []; flot = []; rayos = [];
        modo = "juego";
        ctx.sonar("toque");
      };

      // ---------------------------------------------------------------- resolución con animaciones
      const paso = () => {
        const { forzar, mov } = pendiente;
        pendiente = { forzar: [], mov: [] };
        if (!forzar.length && !grupos(t).length) return asentar();
        cadena++;
        const p = explotar(t, cadena, mov, forzar);
        prog.puntos += p.puntos;
        for (const [x, y, col] of p.quitadas) {
          if (col >= 0 && col < 6) prog.recogidas[col] = (prog.recogidas[col] ?? 0) + 1;
          const [px, py] = centro(x, y);
          chispas(px, py, COLOR_GEMA[col] ?? "#fff", 5);
        }
        for (const [x, y] of p.hielo) { const [px, py] = centro(x, y); chispas(px, py, "#cfefff", 8, 0.8); }
        for (const [x, y, e] of p.explosiones) {
          const [px, py] = centro(x, y);
          rayos.push({ x: px, y: py, dir: e === RAYA_H ? "h" : e === RAYA_V ? "v" : "o", t: 0 });
          if (e === BOMBA || e === ARCOIRIS) temblor = 0.3;
        }
        for (const [x, y] of p.creadas) { const [px, py] = centro(x, y); chispas(px, py, "#ffffff", 14, 1.3); }
        if (p.puntos) {
          const [px, py] = p.quitadas.length ? centro(p.quitadas[0][0], p.quitadas[0][1]) : [ctx.ancho / 2, geo.y0];
          flot.push({ x: px, y: py, t: 0, txt: `+${p.puntos}`, color: cadena > 1 ? "#ffc93c" : "#ffffff" });
        }
        if (p.explosiones.length) { ctx.sonar("cofre"); ctx.vibrar("exito"); }
        else { ctx.sonar(cadena > 1 ? "fanfarria" : "moneda"); ctx.vibrar(cadena > 1 ? "exito" : "suave"); }
        fase = "explota"; reloj = 0.16;
      };
      const asentar = () => {
        cadena = 0; fase = "quieto";
        if (objetivosCumplidos(niv, t, prog)) { fase = "final"; reloj = 0.5; ctx.sonar("fanfarria"); return; }
        if (movs <= 0) return terminar(false);
        if (!hayJugada(t)) { barajar(t, Math.random); flot.push({ x: ctx.ancho / 2, y: geo.y0 + geo.celda * 4, t: 0, txt: "¡Barajando!", color: "#ffffff" }); }
      };
      const terminar = (gano: boolean) => {
        ganado = gano; modo = "fin"; reloj = 0;
        if (gano) {
          estrellas = estrellasDe(niv, prog.puntos);
          g.estrellas[niv.n] = Math.max(g.estrellas[niv.n] ?? 0, estrellas);
          if (g.hasta === niv.n) { g.hasta++; if (niv.n % 3 === 0) g.martillo++; if (niv.n % 4 === 0) g.barajar++; }
          guardar(g);
          ctx.guardarMejor(prog.puntos);
          ctx.sonar("fanfarria"); ctx.vibrar("exito");
          for (let i = 0; i < 60; i++) chispas(ctx.ancho / 2, ctx.alto * 0.35, COLOR_GEMA[i % 6], 1, 2);
        } else { ctx.sonar("error"); ctx.vibrar("error"); }
      };
      const jugar = (a: [number, number], b: [number, number]) => {
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
        sel = null;
        cambio = { a, b, vuelta: !esJugadaValida(t, a, b) };
        fase = "cambio"; reloj = 0.16;
      };
      const finCambio = () => {
        const { a, b, vuelta } = cambio!;
        if (vuelta) { cambio = null; fase = "quieto"; ctx.sonar("error"); ctx.vibrar("error"); return; }
        const arcA = t.esp[a[1]][a[0]] === ARCOIRIS, arcB = t.esp[b[1]][b[0]] === ARCOIRIS;
        const dosEsp = t.esp[a[1]][a[0]] && t.esp[b[1]][b[0]];
        const r = intercambiar(t, a, b);
        t.tipo = r.tipo; t.esp = r.esp;
        cambio = null; movs--;
        pendiente = { forzar: arcA || arcB ? celdasArcoiris(t, b, a) : dosEsp ? [a, b] : [], mov: [a, b] };
        paso();
      };
      const usarMartillo = (c: [number, number]) => {
        g.martillo--; guardar(g); herramienta = null;
        const [px, py] = centro(c[0], c[1]);
        rayos.push({ x: px, y: py, dir: "o", t: 0 }); temblor = 0.2;
        pendiente = { forzar: [c], mov: [] };
        paso();
      };

      // ---------------------------------------------------------------- dibujo
      const dibujarGema = (c: CanvasRenderingContext2D, x: number, y: number, px: number, py: number, tam: number) => {
        const v = t.tipo[y][x], e = t.esp[y][x];
        if (v < 0) return;
        const ahora = performance.now() / 1000;
        if (e === ARCOIRIS) {
          c.save(); c.translate(px, py); c.rotate(ahora * 1.5);
          if (!dibujarImg(c, "gema_arcoiris", 0, 0, tam * 1.05)) {
            const gr = c.createConicGradient(0, 0, 0);
            COLOR_GEMA.forEach((col, i) => gr.addColorStop(i / 6, col)); gr.addColorStop(1, COLOR_GEMA[0]);
            c.beginPath(); c.arc(0, 0, tam * 0.42, 0, Math.PI * 2); c.fillStyle = gr; c.fill();
          }
          c.restore();
          return;
        }
        if (e === BOMBA) {
          c.save(); c.globalAlpha = 0.55 + Math.sin(ahora * 6) * 0.25;
          const gr = c.createRadialGradient(px, py, tam * 0.2, px, py, tam * 0.62);
          gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = gr; c.fillRect(px - tam, py - tam, tam * 2, tam * 2); c.restore();
        }
        if (!dibujarImg(c, `gema_${v}`, px, py, tam * 0.92)) gema(c, px, py, tam * 0.4, v);
        if (e === RAYA_H || e === RAYA_V) {
          c.save(); c.translate(px, py); if (e === RAYA_V) c.rotate(Math.PI / 2);
          c.globalAlpha = 0.75 + Math.sin(ahora * 8) * 0.2;
          c.fillStyle = "#fff"; c.shadowColor = "#fff"; c.shadowBlur = 8;
          for (const dy of [-0.16, 0, 0.16]) { redondo(c, -tam * 0.36, dy * tam - tam * 0.035, tam * 0.72, tam * 0.07, 4); c.fill(); }
          c.restore();
        }
        if (e === BOMBA) {
          c.save(); c.translate(px, py); c.rotate(ahora * 3);
          c.strokeStyle = "#fff"; c.lineWidth = 3; c.shadowColor = "#fff"; c.shadowBlur = 10;
          c.beginPath(); c.arc(0, 0, tam * 0.44, 0, Math.PI * 1.2); c.stroke();
          c.restore();
        }
      };

      const dibujarMapa = (ctx: Ctx) => {
        const { c, ancho, alto } = ctx;
        // Fondo del mapa: la imagen se repite hacia arriba según el desplazamiento.
        const mi = img("mapa_gemas");
        if (mi) {
          const h = (mi.naturalHeight * ancho) / mi.naturalWidth;
          const off = ((scroll % h) + h) % h;
          for (let y = alto - h + off; y > -h; y -= h) c.drawImage(mi, 0, y, ancho, h);
          for (let y = alto - h + off + h; y < alto; y += h) c.drawImage(mi, 0, y, ancho, h);
        } else {
          const gr = c.createLinearGradient(0, 0, 0, alto); gr.addColorStop(0, "#4a2fb8"); gr.addColorStop(1, "#22c3c3");
          c.fillStyle = gr; c.fillRect(0, 0, ancho, alto);
        }
        const sep = 96, base = alto - 110;
        const pos = (n: number): [number, number] => [ancho / 2 + Math.sin(n * 0.85) * ancho * 0.27, base - (n - 1) * sep + scroll];
        const ultimo = g.hasta + 6;
        // Camino
        c.save(); c.lineWidth = 14; c.lineCap = "round"; c.strokeStyle = "rgba(255,255,255,0.55)"; c.setLineDash([2, 22]);
        c.beginPath();
        for (let n = 1; n <= ultimo; n++) { const [x, y] = pos(n); n === 1 ? c.moveTo(x, y) : c.lineTo(x, y); }
        c.stroke(); c.restore();
        botones = {};
        for (let n = 1; n <= ultimo; n++) {
          const [x, y] = pos(n);
          if (y < -60 || y > alto + 60) continue;
          const abierto = n <= g.hasta, actual = n === g.hasta;
          const r = actual ? 34 + Math.sin(performance.now() / 250) * 2 : 28;
          if (actual) { c.beginPath(); c.arc(x, y, r + 10, 0, Math.PI * 2); c.fillStyle = "rgba(255,201,60,0.35)"; c.fill(); }
          c.beginPath(); c.arc(x, y + 4, r, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.25)"; c.fill();
          c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
          c.fillStyle = abierto ? (actual ? "#ffc93c" : "#7b5cff") : "#8d86a8"; c.fill();
          c.lineWidth = 4; c.strokeStyle = "#fff"; c.stroke();
          if (abierto) texto(c, String(n), x, y + 1, 22, actual ? "#4a2d00" : "#fff");
          else if (!dibujarImg(c, "candado", x, y, r * 1.2)) texto(c, String(n), x, y + 1, 20, "#e6e2f2");
          const est = g.estrellas[n] ?? 0;
          for (let i = 0; i < 3; i++) {
            const sx = x + (i - 1) * 20, sy = y - r - 8 - (i === 1 ? 5 : 0);
            c.globalAlpha = i < est ? 1 : 0.3;
            if (!dibujarImg(c, "estrella", sx, sy, 20)) texto(c, "★", sx, sy, 18, "#ffc93c");
            c.globalAlpha = 1;
          }
          if (abierto) botones["n" + n] = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
        }
        // Cabecera
        ficha(c, 12, 12, ancho - 24, 56, "rgba(43,35,80,0.75)", "rgba(0,0,0,0.25)", 18);
        texto(c, "Gemas", 30, 40, 24, "#fff", "left");
        const total = Object.values(g.estrellas).reduce((s, v) => s + v, 0);
        dibujarImg(c, "estrella", ancho - 112, 40, 26);
        texto(c, String(total), ancho - 94, 40, 20, "#ffc93c", "left");
        texto(c, `Nivel ${g.hasta}`, ancho / 2 + 10, 40, 16, "#fff");
        // Botón jugar
        const b = { x: ancho / 2 - 110, y: alto - 74, w: 220, h: 56 };
        ficha(c, b.x, b.y, b.w, b.h, "#ffc93c", "#e09a12", 20);
        texto(c, `Jugar nivel ${g.hasta}`, ancho / 2, b.y + b.h / 2, 22, "#4a2d00");
        botones.jugar = b;
      };

      const dibujarObjetivos = (c: CanvasRenderingContext2D, x: number, y: number) => {
        let ox = x;
        for (const o of niv.objetivos) {
          if (o.tipo === "puntos") {
            dibujarImg(c, "estrella", ox + 14, y, 26);
            texto(c, `${Math.max(0, o.meta - prog.puntos)}`, ox + 32, y, 16, prog.puntos >= o.meta ? "#3ccf7a" : "#fff", "left");
            ox += 100;
          } else if (o.tipo === "recoger") {
            if (!dibujarImg(c, `gema_${o.color}`, ox + 14, y, 30)) gema(c, ox + 14, y, 12, o.color);
            const falta = Math.max(0, o.cant - (prog.recogidas[o.color] ?? 0));
            texto(c, falta ? String(falta) : "✓", ox + 34, y, 18, falta ? "#fff" : "#3ccf7a", "left");
            ox += 76;
          } else {
            if (!dibujarImg(c, "hielo", ox + 14, y, 30)) { c.fillStyle = "#cfefff"; c.fillRect(ox, y - 12, 26, 24); }
            const q = hieloQueda(t);
            texto(c, q ? String(q) : "✓", ox + 34, y, 18, q ? "#fff" : "#3ccf7a", "left");
            ox += 76;
          }
        }
      };

      const dibujarJuego = (ctx: Ctx, dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!cubrir(c, "fondo_gemas", 0, 0, ancho, alto)) {
          const gr = c.createLinearGradient(0, 0, 0, alto); gr.addColorStop(0, "#3b1f8f"); gr.addColorStop(1, "#1aa3b3");
          c.fillStyle = gr; c.fillRect(0, 0, ancho, alto);
        }
        // Cabecera: movimientos, nivel, objetivos y barra de estrellas
        ficha(c, 10, 10, ancho - 20, 104, "rgba(43,35,80,0.78)", "rgba(0,0,0,0.3)", 20);
        ficha(c, 20, 20, 74, 84, "#7b5cff", "#4b2fb0", 16);
        texto(c, String(movs), 57, 54, 32, movs <= 5 ? "#ffc93c" : "#fff");
        texto(c, "movs", 57, 86, 12, "#e6e2f2", "center", 600);
        texto(c, `Nivel ${niv.n}`, 108, 34, 15, "#e6e2f2", "left", 600);
        dibujarObjetivos(c, 106, 64);
        const bx = 108, bw = ancho - 140, by = 92;
        redondo(c, bx, by, bw, 10, 5); c.fillStyle = "rgba(255,255,255,0.18)"; c.fill();
        const lleno = Math.min(1, prog.puntos / niv.estrellas[2]);
        redondo(c, bx, by, Math.max(10, bw * lleno), 10, 5); c.fillStyle = "#ffc93c"; c.fill();
        niv.estrellas.forEach((e, i) => {
          const sx = bx + (bw * e) / niv.estrellas[2];
          c.globalAlpha = prog.puntos >= e ? 1 : 0.45;
          if (!dibujarImg(c, "estrella", Math.min(sx, bx + bw - 8), by + 5, 22)) texto(c, "★", sx, by + 5, 16, "#ffc93c");
          c.globalAlpha = 1;
          if (i === 2) texto(c, String(prog.puntos), bx + bw, 34, 18, "#fff", "right");
        });
        // Tablero
        const lado = Math.min(ancho - 20, alto - 230, 500);
        let tx = 0, ty = 0;
        if (temblor > 0) { temblor -= dt; tx = (Math.random() - 0.5) * 10 * temblor / 0.3; ty = (Math.random() - 0.5) * 10 * temblor / 0.3; }
        geo = { x0: (ancho - lado) / 2 + tx, y0: 128 + Math.max(0, (alto - 230 - lado) / 2) + ty, celda: lado / N };
        redondo(c, geo.x0 - 8, geo.y0 - 8, lado + 16, lado + 16, 20); c.fillStyle = "rgba(25,15,70,0.55)"; c.fill();
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          c.fillStyle = (x + y) % 2 ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.13)";
          redondo(c, geo.x0 + x * geo.celda + 1, geo.y0 + y * geo.celda + 1, geo.celda - 2, geo.celda - 2, 8); c.fill();
          if (t.hielo[y][x] > 0) { c.fillStyle = "rgba(160,220,255,0.35)"; redondo(c, geo.x0 + x * geo.celda + 1, geo.y0 + y * geo.celda + 1, geo.celda - 2, geo.celda - 2, 8); c.fill(); }
        }
        // Gemas (con caída o intercambio animados)
        const kCae = fase === "cae" ? Math.pow(reloj / 0.3, 2) : 0;
        c.save(); c.beginPath(); c.rect(geo.x0 - 8, geo.y0 - 8, lado + 16, lado + 16); c.clip();
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          let [px, py] = centro(x, y);
          if (fase === "cae") py -= (caida[y]?.[x] ?? 0) * geo.celda * kCae;
          if (cambio) {
            const k = 1 - reloj / 0.16, ida = cambio.vuelta ? Math.sin(k * Math.PI) : k;
            const otra = x === cambio.a[0] && y === cambio.a[1] ? cambio.b : x === cambio.b[0] && y === cambio.b[1] ? cambio.a : null;
            if (otra) { const [ox, oy] = centro(otra[0], otra[1]); px += (ox - px) * ida; py += (oy - py) * ida; }
          }
          const elegida = sel && sel[0] === x && sel[1] === y;
          const tam = geo.celda * (elegida ? 1.08 + Math.sin(performance.now() / 120) * 0.05 : 1);
          if (elegida) { c.beginPath(); c.arc(px, py, geo.celda * 0.48, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.25)"; c.fill(); }
          dibujarGema(c, x, y, px, py, tam);
          if (t.hielo[y][x] > 0) {
            // El hielo va encima de la gema (se ve atrapada); con dos capas, más opaco.
            const [hx, hy] = centro(x, y);
            c.globalAlpha = t.hielo[y][x] > 1 ? 0.78 : 0.5;
            if (!dibujarImg(c, "hielo", hx, hy, geo.celda * 1.04)) { c.fillStyle = "#cfefff"; c.fillRect(hx - geo.celda / 2, hy - geo.celda / 2, geo.celda, geo.celda); }
            c.globalAlpha = 1;
          }
        }
        c.restore();
        // Rayos de las especiales
        for (const r of rayos) {
          r.t += dt;
          const a = Math.max(0, 1 - r.t / 0.35);
          c.save(); c.globalAlpha = a; c.fillStyle = "#fff"; c.shadowColor = "#fff"; c.shadowBlur = 20;
          if (r.dir === "h") c.fillRect(geo.x0, r.y - geo.celda * 0.18 * a, lado, geo.celda * 0.36 * a);
          else if (r.dir === "v") c.fillRect(r.x - geo.celda * 0.18 * a, geo.y0, geo.celda * 0.36 * a, lado);
          else { c.beginPath(); c.arc(r.x, r.y, geo.celda * (0.5 + r.t * 6), 0, Math.PI * 2); c.lineWidth = 8 * a; c.strokeStyle = "#fff"; c.stroke(); }
          c.restore();
        }
        rayos = rayos.filter((r) => r.t < 0.35);
        // Potenciadores
        const pb = alto - 82;
        botones = {};
        const boton = (id: string, x: number, nombre: string, cuantos: number, activo: boolean) => {
          const b = { x, y: pb, w: 72, h: 66 };
          ficha(c, b.x, b.y, b.w, b.h, activo ? "#ffc93c" : "rgba(43,35,80,0.8)", "rgba(0,0,0,0.3)", 18);
          if (!dibujarImg(c, nombre, b.x + 36, b.y + 30, 46)) texto(c, nombre === "martillo" ? "🔨" : "🔀", b.x + 36, b.y + 30, 26);
          c.beginPath(); c.arc(b.x + 62, b.y + 8, 13, 0, Math.PI * 2); c.fillStyle = cuantos ? "#ff5fa2" : "#8d86a8"; c.fill();
          texto(c, String(cuantos), b.x + 62, b.y + 9, 13, "#fff");
          botones[id] = b;
        };
        boton("martillo", ancho / 2 - 84, "martillo", g.martillo, herramienta === "martillo");
        boton("barajar", ancho / 2 + 12, "barajar", g.barajar, false);
        const bm = { x: 16, y: pb + 8, w: 60, h: 50 };
        ficha(c, bm.x, bm.y, bm.w, bm.h, "rgba(43,35,80,0.8)", "rgba(0,0,0,0.3)", 16);
        texto(c, "Mapa", bm.x + 30, bm.y + 25, 14, "#fff");
        botones.mapa = bm;
        if (herramienta === "martillo") texto(c, "Toca una gema para romperla", ancho / 2, geo.y0 + lado + 22, 15, "#ffc93c");
        if (cadena > 1 && (fase === "explota" || fase === "cae")) texto(c, `¡Cadena x${cadena}!`, ancho / 2, geo.y0 - 2, 22 + cadena * 2, "#ffc93c");
      };

      const dibujarEfectos = (ctx: Ctx, dt: number) => {
        const { c } = ctx;
        for (const p of parts) {
          p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
          c.globalAlpha = Math.max(0, 1 - p.t / p.vida);
          c.fillStyle = p.color;
          if (p.estrella) {
            c.save(); c.translate(p.x, p.y); c.rotate(p.t * 8); c.beginPath();
            for (let i = 0; i < 8; i++) { const r = i % 2 ? p.tam * 0.45 : p.tam * 1.3, a = (i * Math.PI) / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
            c.closePath(); c.fill(); c.restore();
          } else { c.beginPath(); c.arc(p.x, p.y, p.tam * (1 - p.t / p.vida * 0.5), 0, Math.PI * 2); c.fill(); }
        }
        c.globalAlpha = 1;
        parts = parts.filter((p) => p.t < p.vida);
        for (const f of flot) {
          f.t += dt;
          c.globalAlpha = Math.max(0, 1 - f.t / 0.9);
          texto(c, f.txt, f.x, f.y - f.t * 60, 22 + Math.min(1, f.t * 6) * 4, f.color);
        }
        c.globalAlpha = 1;
        flot = flot.filter((f) => f.t < 0.9);
      };

      const dibujarFin = (ctx: Ctx, dt: number) => {
        const { c, ancho, alto } = ctx;
        reloj += dt;
        c.fillStyle = "rgba(25,15,70,0.65)"; c.fillRect(0, 0, ancho, alto);
        const w = Math.min(320, ancho - 32), h = 330, x = (ancho - w) / 2, y = (alto - h) / 2;
        const sube = Math.min(1, reloj * 4), yy = y + (1 - sube) * 60;
        c.globalAlpha = sube;
        ficha(c, x, yy, w, h, "#ffffff", "#dcd3f2", 28);
        if (ganado) {
          texto(c, `¡Nivel ${niv.n} superado!`, ancho / 2, yy + 44, 24, "#7b5cff");
          for (let i = 0; i < 3; i++) {
            const aparece = Math.max(0, Math.min(1, (reloj - 0.3 - i * 0.3) * 4));
            const tam = (i === 1 ? 78 : 62) * (i < estrellas ? 0.6 + aparece * 0.4 + Math.sin(Math.min(1, aparece) * Math.PI) * 0.3 : 1);
            const sx = ancho / 2 + (i - 1) * 76, sy = yy + 112 - (i === 1 ? 12 : 0);
            c.globalAlpha = sube * (i < estrellas ? Math.max(0.15, aparece) : 0.22);
            if (!dibujarImg(c, "estrella", sx, sy, tam)) texto(c, "★", sx, sy, tam * 0.7, "#ffc93c");
            if (i < estrellas && aparece > 0 && aparece < 0.3 && Math.random() < 0.5) chispas(sx, sy, "#ffc93c", 3, 0.8);
          }
          c.globalAlpha = sube;
          texto(c, `${prog.puntos} puntos`, ancho / 2, yy + 176, 22, "#2b2350");
        } else {
          texto(c, "¡Casi lo tienes!", ancho / 2, yy + 44, 26, "#ff5fa2");
          texto(c, "Te quedaste sin movimientos", ancho / 2, yy + 84, 15, "#5a4f86", "center", 600);
          c.fillStyle = "#2b2350"; redondo(c, x + 24, yy + 108, w - 48, 52, 16); c.fill();
          dibujarObjetivos(c, x + 40, yy + 134);
          texto(c, `${prog.puntos} puntos`, ancho / 2, yy + 186, 18, "#2b2350");
        }
        const b1 = { x: x + 24, y: yy + 214, w: w - 48, h: 52 }, b2 = { x: x + 24, y: yy + 274, w: w - 48, h: 40 };
        ficha(c, b1.x, b1.y, b1.w, b1.h, "#ffc93c", "#e09a12", 16);
        texto(c, ganado ? "Siguiente nivel" : "Reintentar", ancho / 2, b1.y + b1.h / 2, 20, "#4a2d00");
        texto(c, "Volver al mapa", ancho / 2, b2.y + b2.h / 2, 16, "#7b5cff");
        c.globalAlpha = 1;
        botones = { otra: b1, mapa: b2 };
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") {
            arrastre = { y, s: scroll, movido: false };
            return;
          }
          if (modo === "fin") {
            if (reloj < 0.4) return;
            if (dentro(x, y, botones.otra)) empezar(ganado ? niv.n + 1 : niv.n);
            else if (dentro(x, y, botones.mapa)) { modo = "mapa"; g = leer(); }
            return;
          }
          if (dentro(x, y, botones.mapa ?? { x: -1, y: -1, w: 0, h: 0 })) { modo = "mapa"; return; }
          if (fase !== "quieto") return;
          if (botones.martillo && dentro(x, y, botones.martillo)) {
            if (g.martillo > 0) { herramienta = herramienta ? null : "martillo"; ctx.sonar("toque"); } else ctx.sonar("error");
            return;
          }
          if (botones.barajar && dentro(x, y, botones.barajar)) {
            if (g.barajar > 0) { g.barajar--; guardar(g); barajar(t, Math.random); ctx.sonar("cofre"); for (let i = 0; i < 30; i++) chispas(geo.x0 + Math.random() * geo.celda * N, geo.y0 + Math.random() * geo.celda * N, "#fff", 1); }
            else ctx.sonar("error");
            return;
          }
          const c = celdaEn(x, y);
          if (!c) return;
          if (herramienta === "martillo") { usarMartillo(c); return; }
          desde = [x, y, c[0], c[1]];
          if (sel && (sel[0] !== c[0] || sel[1] !== c[1])) {
            if (Math.abs(sel[0] - c[0]) + Math.abs(sel[1] - c[1]) === 1) { jugar(sel, c); desde = null; return; }
          }
          sel = c; ctx.sonar("toque");
        },
        mover(x, y) {
          if (modo === "mapa" && arrastre) {
            const d = y - arrastre.y;
            if (Math.abs(d) > 8) arrastre.movido = true;
            scroll = Math.max(0, Math.min((g.hasta + 4) * 96, arrastre.s + d));
            return;
          }
          if (modo !== "juego" || !desde || fase !== "quieto") return;
          const dx = x - desde[0], dy = y - desde[1];
          if (Math.max(Math.abs(dx), Math.abs(dy)) < geo.celda * 0.4) return;
          const a: [number, number] = [desde[2], desde[3]];
          const b: [number, number] = Math.abs(dx) > Math.abs(dy) ? [a[0] + Math.sign(dx), a[1]] : [a[0], a[1] + Math.sign(dy)];
          desde = null;
          if (b[0] >= 0 && b[1] >= 0 && b[0] < N && b[1] < N) jugar(a, b);
        },
        soltar(x, y) {
          desde = null;
          if (modo === "mapa" && arrastre && !arrastre.movido) {
            if (dentro(x, y, botones.jugar)) empezar(g.hasta);
            else for (const [k, b] of Object.entries(botones)) if (k.startsWith("n") && dentro(x, y, b)) { empezar(Number(k.slice(1))); break; }
          }
          arrastre = null;
        },
        fotograma(dt) {
          if (modo === "mapa") { dibujarMapa(ctx); dibujarEfectos(ctx, dt); return; }
          if (fase === "cambio") { reloj -= dt; if (reloj <= 0) finCambio(); }
          else if (fase === "explota") { reloj -= dt; if (reloj <= 0) { caida = caer(t, niv.colores, Math.random); fase = "cae"; reloj = 0.3; } }
          else if (fase === "cae") { reloj -= dt; if (reloj <= 0) paso(); }
          else if (fase === "final") {
            // Los movimientos que sobran se convierten en puntos, uno a uno, con chispas.
            reloj -= dt;
            if (reloj <= 0) {
              if (movs > 0) {
                movs--; prog.puntos += 250; reloj = 0.09;
                const x = Math.floor(Math.random() * N), y = Math.floor(Math.random() * N);
                const [px, py] = centro(x, y);
                chispas(px, py, COLOR_GEMA[Math.floor(Math.random() * 6)], 10, 1.2);
                flot.push({ x: px, y: py, t: 0, txt: "+250", color: "#ffc93c" });
                ctx.sonar("moneda");
              } else terminar(true);
            }
          }
          dibujarJuego(ctx, dt);
          if (modo === "fin") dibujarFin(ctx, dt);
          dibujarEfectos(ctx, dt);
        },
      };
    });
  },
};

// Precarga del arte (se llama al abrir la pantalla de juegos).
export function precargarGemas(): void {
  for (const n of ["gema_0", "gema_1", "gema_2", "gema_3", "gema_4", "gema_5", "gema_arcoiris", "hielo", "estrella", "martillo", "barajar", "candado", "fondo_gemas", "mapa_gemas"]) img(n);
}
