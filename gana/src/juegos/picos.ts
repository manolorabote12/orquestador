// TriPeaks, Golf y Pirámide: tres solitarios de montón con la misma pantalla (tapete, cartas de los años 30, mapa de
// niveles, rachas, pista, deshacer y comodín). Cada reparto tiene salida (lo comprueba picos-logica).

import { arrancar, type DefJuego } from "./marco";
import { Vuelos, botonMesa, dibujarCarta, mesa, precargarCartas } from "./cartas";
import { atascada, cima, comodin, crear, estrellasDe, ganada, jugadas, jugar, libre, parejaPiramide, quedan, robar, type Mesa, type Modo } from "./picos-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, TEAL, dentro, letras, panel, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";

interface Guardado { hasta: number; estrellas: Record<number, number>; comodines: number; pistas: number }

function crearJuego(modo: Modo, id: string, titulo: string, descripcion: string, color: string): DefJuego {
  const CLAVE = `pp-${modo}-prog`;
  const leer = (): Guardado => { try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g?.hasta) return g; } catch { /* nada */ } return { hasta: 1, estrellas: {}, comodines: 2, pistas: 3 }; };
  const guardar = (g: Guardado) => { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } };
  return {
    id, titulo, descripcion, color, imagen: "arte/cartas/ca_rey.webp",
    crear(lienzo, base) {
      precargarCartas();
      return arrancar(lienzo, id, base.toque, (ctx) => {
        let g = leer();
        const mapa = new MapaNiveles({ fondo: "cartas/ca_mapa", titulo });
        let modoP: "mapa" | "juego" | "fin" = "mapa", nivel = 1, m: Mesa = crear(modo, 1), historia: string[] = [];
        let sel: number | null = null, pista: [number, number | null] | null = null, ganado = false, tFin = 0, estrellas = 0;
        let fx = new Efectos(), vuelos = new Vuelos(), zonas: Record<string, Zona> = {};
        let geo = { w: 40, h: 56, x0: 0, y0: 0, paso: 30 };
        let posMonton = { x: 0, y: 0 }, posMazo = { x: 0, y: 0 };

        const empezar = (n: number) => { nivel = n; m = crear(modo, n); historia = []; sel = null; pista = null; ganado = false; fx = new Efectos(); vuelos = new Vuelos(); modoP = "juego"; ctx.sonar("cartas"); };
        const guardarPaso = () => { historia.push(JSON.stringify(m)); if (historia.length > 30) historia.shift(); };
        const pos = (i: number) => { const p = m.cartas[i].pos; return { x: geo.x0 + p.x * geo.w / 2, y: geo.y0 + p.y * geo.paso }; };

        const comprobar = () => {
          if (ganada(m)) {
            ganado = true; estrellas = estrellasDe(m);
            g.estrellas[nivel] = Math.max(g.estrellas[nivel] ?? 0, estrellas);
            if (g.hasta === nivel) { g.hasta++; if (nivel % 3 === 0) g.comodines++; if (nivel % 2 === 0) g.pistas++; ctx.nivel(nivel); }
            guardar(g); ctx.guardarMejor(m.puntos);
            setTimeout(() => { modoP = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let i = 0; i < 50; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [MOSTAZA, TEAL, "#d9412b"][i % 3], 1, 2); }, 500);
          } else if (atascada(m)) setTimeout(() => { if (atascada(m)) { modoP = "fin"; tFin = 0; ctx.sonar("derrota"); } }, 600);
        };

        const alMonton = (i: number) => {
          const p = pos(i), c = m.cartas[i];
          guardarPaso();
          if (!jugar(m, i)) { historia.pop(); ctx.sonar("error"); return; }
          vuelos.lanzar({ palo: c.palo, valor: c.valor }, p.x, p.y, posMonton.x, posMonton.y, 0.22);
          ctx.sonar(m.racha >= 5 ? "combo" : "cartas"); ctx.vibrar("suave");
          if (m.racha >= 3) fx.numero(posMonton.x + geo.w / 2, posMonton.y - 14, `Racha x${m.racha}`, MOSTAZA, 16 + Math.min(10, m.racha));
          pista = null; comprobar();
        };

        const tocarPiramide = (i: number) => {   // i = índice o -1 (montón)
          const carta = i === -1 ? cima(m) : m.cartas[i];
          if (!carta) return;
          if (carta.valor === 13) { guardarPaso(); if (parejaPiramide(m, i, null)) { quitar([i]); return; } historia.pop(); }
          if (sel === null) { sel = i; ctx.sonar("toque"); return; }
          if (sel === i) { sel = null; return; }
          guardarPaso();
          if (parejaPiramide(m, sel, i)) quitar([sel, i]);
          else { historia.pop(); sel = i; ctx.sonar("error"); }
        };
        const quitar = (ids: number[]) => {
          for (const k of ids) {
            const p = k === -1 ? posMonton : pos(k);
            fx.estallido(p.x + geo.w / 2, p.y + geo.h / 2, PAPEL, 8);
          }
          fx.numero(ctx.ancho / 2, ctx.alto * 0.45, `+${10 * m.racha}`, MOSTAZA, 20);
          ctx.sonar(m.racha >= 4 ? "combo" : "moneda"); ctx.vibrar("suave");
          sel = null; pista = null; comprobar();
        };

        const dibujarJuego = (dt: number) => {
          const { c, ancho, alto } = ctx;
          mesa(c, ancho, alto);
          // Medidas del tablero según el modo
          const columnas = modo === "picos" ? 10 : 7;
          const w = Math.min((ancho - 16) / columnas - 2, 62), h = w * 1.4;
          const paso = modo === "golf" ? h * 0.36 : modo === "picos" ? h * 0.55 : h * 0.52;
          geo = { w, h, paso, x0: (ancho - (modo === "piramide" ? 14 : modo === "golf" ? 14 : 20) * w / 2) / 2, y0: 110 };
          // Cartas de la mesa (de arriba abajo para que las de delante tapen)
          const orden = m.cartas.map((_, i) => i).filter((i) => !m.cartas[i].fuera).sort((a, b) => m.cartas[a].pos.fila - m.cartas[b].pos.fila);
          for (const i of orden) {
            const p = pos(i), l = libre(m, i);
            const boca = modo !== "picos" || l || m.cartas[i].pos.fila === 3;
            const esPista = pista && (pista[0] === i || pista[1] === i);
            dibujarCarta(c, boca ? m.cartas[i] : null, p.x, p.y, w, h, { apagada: boca && !l, elegida: sel === i, pista: !!esPista });
          }
          // Mazo y montón
          const yb = alto - 96 - h - 20;
          posMazo = { x: ancho / 2 - w - 16, y: yb }; posMonton = { x: ancho / 2 + 16, y: yb };
          if (m.mazo.length) {
            for (let k = Math.min(4, m.mazo.length) - 1; k >= 0; k--) dibujarCarta(c, null, posMazo.x - k * 2, posMazo.y - k * 2, w, h);
            letras(c, String(m.mazo.length), posMazo.x + w / 2, posMazo.y + h + 14, 14, PAPEL);
          } else {
            c.save(); c.setLineDash([4, 4]); c.strokeStyle = "rgba(243,227,195,0.6)"; c.lineWidth = 2; c.beginPath(); c.roundRect(posMazo.x, posMazo.y, w, h, 6); c.stroke(); c.restore();
            if (modo === "piramide" && m.vueltas < 2 && m.monton.length) letras(c, "↺", posMazo.x + w / 2, posMazo.y + h / 2, 26, PAPEL);
          }
          const t = cima(m);
          if (t && !vuelos.activos) dibujarCarta(c, t, posMonton.x, posMonton.y, w, h, { elegida: sel === -1, pista: !!(pista && (pista[0] === -1 || pista[1] === -1)) });
          else if (m.monton.length > 1) dibujarCarta(c, m.monton[m.monton.length - 2], posMonton.x, posMonton.y, w, h);
          vuelos.dibujar(c, dt, w, h);
          zonas.mazo = { x: posMazo.x - 8, y: posMazo.y - 8, w: w + 16, h: h + 16 };
          zonas.monton = { x: posMonton.x, y: posMonton.y, w, h };
          // Cabecera
          panel(c, 10, 10, ancho - 20, 78, "#6b4428", 18);
          letras(c, `${titulo} · ${nivel}`, 26, 36, 18, PAPEL, "left");
          letras(c, `${quedan(m)} cartas · ${m.puntos} puntos`, 26, 62, 13, PAPEL_OSCURO, "left");
          letras(c, `★★★ con 8+ en el mazo`, ancho - 26, 49, 12, m.mazo.length >= 8 ? MOSTAZA : PAPEL_OSCURO, "right");
          // Botones
          const yb2 = alto - 76, sep = (ancho - 4 * 84) / 5;
          zonas.mapa = botonMesa(c, sep, yb2, 84, 58, "Mapa");
          zonas.deshacer = botonMesa(c, sep * 2 + 84, yb2, 84, 58, "Deshacer", historia.length > 0);
          zonas.pista = botonMesa(c, sep * 3 + 168, yb2, 84, 58, `Pista ${g.pistas}`, g.pistas > 0);
          zonas.comodin = modo === "piramide" ? { x: -1, y: -1, w: 0, h: 0 } : botonMesa(c, sep * 4 + 252, yb2, 84, 58, `Comodín ${g.comodines}`, g.comodines > 0);
          if (modo === "piramide") botonMesa(c, sep * 4 + 252, yb2, 84, 58, `Vueltas ${2 - m.vueltas}`, false);
          fx.dibujar(c, dt);
        };

        const cartaEn = (x: number, y: number): number | null => {
          let mejor: number | null = null;
          m.cartas.forEach((ca, i) => {
            if (ca.fuera) return;
            const p = pos(i);
            if (x >= p.x && x <= p.x + geo.w && y >= p.y && y <= p.y + geo.h && (mejor === null || ca.pos.fila > m.cartas[mejor].pos.fila)) mejor = i;
          });
          return mejor;
        };

        return {
          tocar(x, y) {
            if (modoP === "mapa") { mapa.tocar(x, y); return; }
            if (modoP === "fin") {
              if (tFin < 0.5) return;
              if (dentro(x, y, zonas.otra)) empezar(ganado ? nivel + 1 : nivel);
              else if (dentro(x, y, zonas.salir)) { modoP = "mapa"; g = leer(); }
              return;
            }
            if (ganado || vuelos.activos) return;
            if (dentro(x, y, zonas.mapa)) { modoP = "mapa"; g = leer(); return; }
            if (dentro(x, y, zonas.deshacer)) { const h = historia.pop(); if (h) { m = JSON.parse(h); sel = null; ctx.sonar("cartas"); } return; }
            if (dentro(x, y, zonas.pista)) { const j = jugadas(m); if (g.pistas > 0 && j.length) { pista = j[0]; g.pistas--; guardar(g); ctx.sonar("subir"); } else if (!j.length) { pista = null; fx.numero(ctx.ancho / 2, ctx.alto / 2, "Roba del mazo", PAPEL, 22); } return; }
            if (dentro(x, y, zonas.comodin)) {
              const t = cima(m);
              if (g.comodines > 0 && t) { guardarPaso(); comodin(m, t.valor === 13 ? 1 : t.valor + 1); g.comodines--; guardar(g); ctx.sonar("cofre"); fx.numero(posMonton.x + geo.w / 2, posMonton.y - 10, "¡Comodín!", MOSTAZA, 18); comprobar(); }
              else ctx.sonar("error");
              return;
            }
            if (dentro(x, y, zonas.mazo)) {
              guardarPaso();
              if (robar(m)) { vuelos.lanzar(null, posMazo.x, posMazo.y, posMonton.x, posMonton.y, 0.18); ctx.sonar("cartas"); sel = null; pista = null; comprobar(); }
              else historia.pop();
              return;
            }
            if (modo === "piramide" && dentro(x, y, zonas.monton)) { tocarPiramide(-1); return; }
            const i = cartaEn(x, y);
            if (i === null) { sel = null; return; }
            if (!libre(m, i)) { ctx.sonar("error"); return; }
            if (modo === "piramide") tocarPiramide(i); else alMonton(i);
          },
          mover(x, y) { if (modoP === "mapa") mapa.mover(x, y, g); },
          soltar(x, y) { if (modoP === "mapa") { const n = mapa.soltar(x, y, g); if (n) empezar(n); } },
          fotograma(dt) {
            const { c, ancho, alto } = ctx;
            if (modoP === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
            dibujarJuego(dt);
            if (modoP === "fin") {
              tFin += dt;
              const z = tarjetaFin(c, ancho, alto, tFin, ganado
                ? { titulo: `¡Nivel ${nivel}!`, estrellas, lineas: [`${m.puntos} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" }
                : { titulo: "¡Sin jugadas!", lineas: [`Te quedaron ${quedan(m)} cartas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
              zonas.otra = z.otra; zonas.salir = z.salir!;
            }
          },
        };
      });
    },
  };
}

export const juegoTriPeaks = crearJuego("picos", "pp-tripeaks", "TriPeaks", "Tres picos de cartas: juega una más o una menos que la del montón y encadena rachas.", "#2f8f83");
export const juegoGolf = crearJuego("golf", "pp-golf", "Golf", "Siete columnas: limpia la mesa jugando cartas una más o una menos que la del montón.", "#7a9a3a");
export const juegoPiramide = crearJuego("piramide", "pp-piramide", "Pirámide", "Quita parejas que sumen 13 (la K sola) y desmonta la pirámide.", "#e8b33a");
