// Sudoku con el estilo común de los años 30: despacho de detective, tablero de papel, notas a lápiz, 3 vidas,
// pista, deshacer, destello al completar fila/columna/caja y mapa de niveles (cada vez menos números dados).

import { arrancar, type DefJuego } from "./marco";
import { caja as cajaDe, col, completo, crear, estrellasDe, fila, grupos, pista, VECINAS, type Sudoku } from "./sudoku-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

export function precargarSudoku(): void { precargar(["sudoku/su_fondo", "sudoku/su_mapa"]); }
const datos = progreso("pp-sudoku");

export const juegoSudoku: DefJuego = {
  id: "pp-sudoku", titulo: "Sudoku", descripcion: "El clásico de los números: del 1 al 9 sin repetir en fila, columna ni caja. Notas, pistas y cada vez más difícil.",
  imagen: "arte/sudoku/su_fondo.webp", color: TEAL,
  crear(lienzo, base) {
    precargarSudoku();
    return arrancar(lienzo, "pp-sudoku", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "sudoku/su_mapa", titulo: "Sudoku" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, s: Sudoku = { inicial: [], solucion: [] }, r: number[] = [], notas: number[] = [];
      let historia: { r: number[]; notas: number[] }[] = [];
      let sel = -1, lapiz = false, vidas = 3, errores = 0, pistasUsadas = 0, tiempo = 0, tFin = 0, ganado = false;
      let pop: Record<number, number> = {}, mal: Record<number, number> = {}, ola: { celdas: number[]; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, lado: 0 };

      const empezar = (k: number) => {
        n = k; s = crear(k); r = [...s.inicial]; notas = Array(81).fill(0); historia = [];
        sel = r.findIndex((v) => !v); lapiz = false; vidas = 3; errores = 0; pistasUsadas = 0; tiempo = 0; ganado = false;
        pop = {}; mal = {}; ola = []; fx = new Efectos(); modo = "juego";
        ctx.sonar("toque");
      };

      const centro = (i: number) => { const l = tab.lado / 9; return { x: tab.x + col(i) * l + l / 2, y: tab.y + fila(i) * l + l / 2 }; };

      const ganar = () => {
        ganado = true;
        const est = estrellasDe(errores, pistasUsadas);
        superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
        // Ola final: todas las casillas destellan en diagonal
        ola.push({ celdas: [...Array(81).keys()], t: -0.2 });
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let i = 0; i < 60; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][i % 3], 1, 2.2); }, 900);
      };

      const poner = (v: number) => {
        if (sel < 0 || s.inicial[sel] || ganado) return;
        if (lapiz) {
          if (r[sel]) return;
          historia.push({ r: [...r], notas: [...notas] });
          notas[sel] ^= 1 << v; ctx.sonar("toque"); return;
        }
        if (r[sel] === v) return;
        historia.push({ r: [...r], notas: [...notas] });
        r[sel] = v; notas[sel] = 0; pop[sel] = 0;
        const p = centro(sel);
        if (v !== s.solucion[sel]) {
          mal[sel] = 0.5; vidas--; errores++;
          temblor.sacudir(7); ctx.sonar("error"); ctx.vibrar("error");
          fx.numero(p.x, p.y - 20, "¡Ups!", ROJO, 18);
          if (vidas <= 0) setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 600);
          return;
        }
        // Bien: borra esa nota de las vecinas, salpicadura y, si cierra fila/columna/caja, destello en ola
        for (const j of VECINAS[sel]) notas[j] &= ~(1 << v);
        fx.estallido(p.x, p.y, TEAL, 6, 0.6);
        ctx.sonar("toque"); ctx.vibrar("suave");
        const gs = grupos(r, s.solucion, sel);
        for (const tipo of gs) {
          const celdas = [...Array(81).keys()].filter((j) => (tipo === "fila" ? fila(j) === fila(sel) : tipo === "col" ? col(j) === col(sel) : cajaDe(j) === cajaDe(sel)));
          celdas.sort((a, b) => Math.hypot(fila(a) - fila(sel), col(a) - col(sel)) - Math.hypot(fila(b) - fila(sel), col(b) - col(sel)));
          ola.push({ celdas, t: 0 });
        }
        if (gs.length) { ctx.sonar("combo"); fx.numero(p.x, p.y - 24, gs.length > 1 ? "¡Doble!" : "¡Bien!", MOSTAZA, 20); }
        if (completo(r, s.solucion)) ganar();
      };

      // ---------------------------------------------------------------- dibujo
      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!ganado && modo === "juego") tiempo += dt;
        fondoPintado(c, ancho, alto, "sudoku/su_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
        cabecera(c, ancho, `Nivel ${n}`, `${s.inicial.filter(Boolean).length} números dados`, `${mm}:${String(ss).padStart(2, "0")}`, "tiempo",
          { txt: "♥".repeat(vidas) + "♡".repeat(3 - vidas), color: ROJO });
        // Tablero: lo más grande que quepa entre la cabecera y el teclado
        const tecladoAlto = 64, abajo = 84;
        const lado = Math.min(ancho - 24, alto - 96 - tecladoAlto - abajo - 24);
        tab = { x: (ancho - lado) / 2, y: 96 + Math.max(0, (alto - 96 - tecladoAlto - abajo - 24 - lado) / 2), lado };
        const l = lado / 9;
        panel(c, tab.x - 8, tab.y - 8, lado + 16, lado + 16, PAPEL, 12);
        const vSel = sel >= 0 ? r[sel] : 0;
        for (let i = 0; i < 81; i++) {
          const x = tab.x + col(i) * l, y = tab.y + fila(i) * l;
          let fondo = (cajaDe(i) % 2 === 0) ? "#f7ecd4" : "#efdfbd";
          if (sel >= 0 && (fila(i) === fila(sel) || col(i) === col(sel) || cajaDe(i) === cajaDe(sel))) fondo = "#e8d5a8";
          if (vSel && r[i] === vSel) fondo = "#f2cf7a";
          if (i === sel) fondo = MOSTAZA;
          c.fillStyle = fondo; c.fillRect(x, y, l, l);
          // Ola de destello
          for (const o of ola) {
            const k = o.celdas.indexOf(i);
            if (k < 0) continue;
            const a = o.t * 3 - k * 0.06;
            if (a > 0 && a < 1) { c.fillStyle = `rgba(255,255,255,${Math.sin(a * Math.PI) * 0.8})`; c.fillRect(x, y, l, l); }
          }
          if (mal[i]) { c.fillStyle = `rgba(217,65,43,${mal[i]})`; c.fillRect(x, y, l, l); mal[i] = Math.max(0, mal[i] - dt * 0.6); }
          const v = r[i];
          if (v) {
            const t = pop[i] ?? 1; if (t < 1) pop[i] = t + dt * 3;
            const color = s.inicial[i] ? TINTA : v === s.solucion[i] ? TEAL : ROJO;
            letras(c, String(v), x + l / 2, y + l / 2 + 2, l * 0.62 * rebote(t), color, "center", false);
          } else if (notas[i]) {
            c.font = `${l * 0.26}px Fredoka, sans-serif`; c.fillStyle = "#6b5a40"; c.textAlign = "center"; c.textBaseline = "middle";
            for (let d = 1; d <= 9; d++) if (notas[i] & (1 << d)) c.fillText(String(d), x + ((d - 1) % 3 + 0.5) * l / 3, y + (Math.floor((d - 1) / 3) + 0.5) * l / 3 + 1);
          }
        }
        ola = ola.filter((o) => (o.t += dt) < 1.6);
        // Rejilla: finas y gruesas
        c.strokeStyle = "rgba(29,20,16,0.35)"; c.lineWidth = 1;
        for (let k = 1; k < 9; k++) { if (k % 3 === 0) continue; c.beginPath(); c.moveTo(tab.x + k * l, tab.y); c.lineTo(tab.x + k * l, tab.y + lado); c.moveTo(tab.x, tab.y + k * l); c.lineTo(tab.x + lado, tab.y + k * l); c.stroke(); }
        c.strokeStyle = TINTA; c.lineWidth = 3;
        for (let k = 0; k <= 9; k += 3) { c.beginPath(); c.moveTo(tab.x + k * l, tab.y); c.lineTo(tab.x + k * l, tab.y + lado); c.moveTo(tab.x, tab.y + k * l); c.lineTo(tab.x + lado, tab.y + k * l); c.stroke(); }
        // Teclado de números: cada tecla dice cuántos faltan
        const ty = tab.y + lado + 18, tw = (ancho - 20) / 9;
        for (let d = 1; d <= 9; d++) {
          const faltan = 9 - r.filter((v, i) => v === d && v === s.solucion[i]).length;
          const z = { x: 10 + (d - 1) * tw + 2, y: ty, w: tw - 4, h: tecladoAlto - 6 };
          zonas["n" + d] = z;
          panel(c, z.x, z.y, z.w, z.h, faltan === 0 ? PAPEL_OSCURO : lapiz ? "#f2e6c9" : PAPEL, 10);
          letras(c, String(d), z.x + z.w / 2, z.y + z.h / 2 - 5, z.w * 0.6, faltan === 0 ? "#a8977a" : lapiz ? "#6b5a40" : TINTA, "center", false);
          if (faltan) letras(c, String(faltan), z.x + z.w / 2, z.y + z.h - 11, 10, TEAL, "center", false);
        }
        Object.assign(zonas, botonera(c, ancho, alto, [
          { id: "mapa", txt: "Mapa" },
          { id: "deshacer", txt: "Deshacer", activo: historia.length > 0 },
          { id: "lapiz", txt: lapiz ? "Notas: sí" : "Notas", marcado: lapiz },
          { id: "borrar", txt: "Borrar", activo: sel >= 0 && !s.inicial[sel] && (!!r[sel] || !!notas[sel]) },
          { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 },
        ], 70));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (ganado || vidas <= 0) return;
          if (x >= tab.x && x < tab.x + tab.lado && y >= tab.y && y < tab.y + tab.lado) {
            const l = tab.lado / 9;
            sel = Math.floor((y - tab.y) / l) * 9 + Math.floor((x - tab.x) / l);
            ctx.sonar("toque"); return;
          }
          for (let d = 1; d <= 9; d++) if (dentro(x, y, zonas["n" + d])) { poner(d); return; }
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.lapiz)) { lapiz = !lapiz; ctx.sonar("toque"); return; }
          if (dentro(x, y, zonas.deshacer)) {
            const h = historia.pop();
            if (h) { r = h.r; notas = h.notas; ctx.sonar("cartas"); } else ctx.sonar("error");
            return;
          }
          if (dentro(x, y, zonas.borrar)) {
            if (sel >= 0 && !s.inicial[sel] && (r[sel] || notas[sel])) { historia.push({ r: [...r], notas: [...notas] }); r[sel] = 0; notas[sel] = 0; ctx.sonar("toque"); }
            return;
          }
          if (dentro(x, y, zonas.pista)) {
            if (g.pistas <= 0) { ctx.sonar("error"); fx.numero(ctx.ancho / 2, ctx.alto / 2, "Gana pistas cada 3 niveles", PAPEL, 16); return; }
            const i = pista(r, s.solucion);
            if (i < 0) return;
            g.pistas--; pistasUsadas++; datos.guardar(g);
            historia.push({ r: [...r], notas: [...notas] });
            sel = i; r[i] = s.solucion[i]; notas[i] = 0; pop[i] = 0;
            for (const j of VECINAS[i]) notas[j] &= ~(1 << r[i]);
            const p = centro(i); fx.estallido(p.x, p.y, MOSTAZA, 14, 1); ctx.sonar("subir");
            if (completo(r, s.solucion)) ganar();
          }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasDe(errores, pistasUsadas), lineas: [`Tiempo ${mm}:${String(ss).padStart(2, "0")}`, errores ? `${errores} ${errores === 1 ? "fallo" : "fallos"}` : "Sin fallos"], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Sin vidas", estrellas: 0, lineas: ["Tres fallos: vuelve a intentarlo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
