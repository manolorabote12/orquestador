// Spider y FreeCell con la base común de cartas: tapete, cartas de los años 30, mapa de niveles (Spider sube de 1 a 2 y
// 4 palos; FreeCell = partida número N), toca para mover, pista, deshacer y estrellas por movimientos.

import { arrancar, type DefJuego } from "./marco";
import { Vuelos, botonMesa, dibujarCarta, mesa, precargarCartas } from "./cartas";
import { autoSubir, estrellasDe, ganada, hayJugada, mejorDestino, mover, nuevoFreeCell, nuevoSpider, repartir, type FreeCell, type Juego, type Movimiento } from "./columnas-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, TEAL, dentro, letras, panel, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";

interface Guardado { hasta: number; estrellas: Record<number, number>; pistas: number }

function crearJuego(tipo: "spider" | "freecell", id: string, titulo: string, descripcion: string, color: string): DefJuego {
  const CLAVE = `pp-${tipo}-prog`;
  const leer = (): Guardado => { try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g?.hasta) return g; } catch { /* nada */ } return { hasta: 1, estrellas: {}, pistas: 3 }; };
  const guardar = (g: Guardado) => { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } };
  return {
    id, titulo, descripcion, color, imagen: tipo === "spider" ? "arte/cartas/ca_jota.webp" : "arte/cartas/ca_reina.webp",
    crear(lienzo, base) {
      precargarCartas();
      return arrancar(lienzo, id, base.toque, (ctx) => {
        let g = leer();
        const mapa = new MapaNiveles({ fondo: "cartas/ca_mapa", titulo });
        let modo: "mapa" | "juego" | "fin" = "mapa", nivel = 1;
        let j: Juego = tipo === "spider" ? nuevoSpider(1) : nuevoFreeCell(1), historia: string[] = [];
        let pista: Movimiento | null = null, ganado = false, tFin = 0, estrellas = 0;
        let fx = new Efectos(), vuelos = new Vuelos(), zonas: Record<string, Zona> = {};
        let geo = { w: 36, h: 50, x0: 8, y0: 120, sep: 38, pasos: [] as number[][] };

        const nuevo = (n: number) => (tipo === "spider" ? nuevoSpider(n) : nuevoFreeCell(n));
        const empezar = (n: number) => { nivel = n; j = nuevo(n); historia = []; pista = null; ganado = false; fx = new Efectos(); vuelos = new Vuelos(); modo = "juego"; ctx.sonar("cartas"); };
        const posCarta = (c: number, k: number) => ({ x: geo.x0 + c * geo.sep, y: geo.y0 + (geo.pasos[c]?.[k] ?? 0) });
        const posArriba = (i: number) => ({ x: geo.x0 + i * geo.sep, y: 108 });   // FreeCell: huecos 0-3, pilas 4-7

        const aplicar = (m: Movimiento) => {
          historia.push(JSON.stringify(j)); if (historia.length > 40) historia.shift();
          const desde = m.de === "hueco" ? posArriba(m.i) : posCarta(m.i, m.k);
          const carta = m.de === "hueco" ? (j as FreeCell).huecos[m.i] : j.columnas[m.i][m.k];
          const hechas = mover(j, m);
          const hasta = m.a === "col" ? posCarta(m.j, Math.max(0, j.columnas[m.j].length - 1)) : posArriba(m.a === "hueco" ? m.j : 4 + m.j);
          if (carta && m.a !== "col") vuelos.lanzar(carta, desde.x, desde.y, hasta.x, hasta.y, 0.18);
          ctx.sonar("cartas"); ctx.vibrar("suave"); pista = null;
          if (hechas) { ctx.sonar("combo"); fx.numero(ctx.ancho / 2, ctx.alto * 0.4, "¡Escalera completa!", MOSTAZA, 26); fx.estallido(hasta.x + geo.w / 2, hasta.y, MOSTAZA, 24, 1.3); }
          if (j.tipo === "freecell") { const n = autoSubir(j); if (n) ctx.sonar("moneda"); }
          comprobar();
        };
        const comprobar = () => {
          if (!ganada(j)) return;
          ganado = true; estrellas = estrellasDe(j);
          g.estrellas[nivel] = Math.max(g.estrellas[nivel] ?? 0, estrellas);
          if (g.hasta === nivel) { g.hasta++; if (nivel % 2 === 0) g.pistas++; }
          guardar(g); ctx.guardarMejor(nivel); ctx.nivel(nivel);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let i = 0; i < 50; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [MOSTAZA, TEAL, "#d9412b"][i % 3], 1, 2); }, 500);
        };

        const dibujarJuego = (dt: number) => {
          const { c, ancho, alto } = ctx;
          mesa(c, ancho, alto);
          const cols = j.columnas.length;
          const sep = (ancho - 16) / cols, w = Math.min(sep - 3, 60), h = w * 1.4;
          const y0 = tipo === "freecell" ? 108 + h + 16 : 112, bajo = alto - 92 - (tipo === "spider" ? 0 : 0);
          // Separación vertical de cada columna: se aprieta si la columna es larga
          const pasos = j.columnas.map((col) => {
            const cerradas = col.filter((x) => !x.abierta).length, abiertas = col.length - cerradas;
            const libre = bajo - y0 - h;
            const pa = Math.min(h * 0.32, abiertas > 1 ? (libre - cerradas * h * 0.14) / (abiertas - 1) : h * 0.32), pc = Math.min(h * 0.14, pa);
            let y = 0; return col.map((x) => { const r = y; y += x.abierta ? pa : pc; return r; });
          });
          geo = { w, h, sep, x0: 8 + (sep - w) / 2, y0, pasos };
          // FreeCell: huecos y pilas arriba
          if (j.tipo === "freecell") {
            for (let i = 0; i < 8; i++) {
              const p = posArriba(i);
              c.save(); c.setLineDash([4, 4]); c.strokeStyle = i < 4 ? "rgba(243,227,195,0.6)" : "rgba(232,179,58,0.8)"; c.lineWidth = 2; c.beginPath(); c.roundRect(p.x, p.y, w, h, 6); c.stroke(); c.restore();
              const carta = i < 4 ? j.huecos[i] : j.pilas[i - 4][j.pilas[i - 4].length - 1];
              if (carta) dibujarCarta(c, carta, p.x, p.y, w, h, { pista: !!(pista && pista.de === "hueco" && i < 4 && pista.i === i) });
              else if (i >= 4) letras(c, "A", p.x + w / 2, p.y + h / 2, w * 0.4, "rgba(232,179,58,0.8)", "center", false);
            }
          }
          j.columnas.forEach((col, ci) => {
            if (!col.length) { const p = posCarta(ci, 0); c.save(); c.setLineDash([4, 4]); c.strokeStyle = "rgba(243,227,195,0.45)"; c.lineWidth = 2; c.beginPath(); c.roundRect(p.x, p.y, w, h, 6); c.stroke(); c.restore(); }
            col.forEach((carta, k) => {
              const p = posCarta(ci, k);
              const esPista = pista && pista.de === "col" && pista.i === ci && k >= pista.k;
              dibujarCarta(c, carta.abierta ? carta : null, p.x, p.y, w, h, { pista: !!esPista });
            });
          });
          vuelos.dibujar(c, dt, w, h);
          // Mazo de Spider
          if (j.tipo === "spider" && j.mazo.length) {
            const x = ancho - w - 14, y = alto - 92 - h * 0.6;
            for (let k = 0; k < j.mazo.length / 10; k++) dibujarCarta(c, null, x - k * 8, y, w, h);
            zonas.mazo = { x: x - 40, y, w: w + 40, h };
          } else zonas.mazo = { x: -1, y: -1, w: 0, h: 0 };
          // Cabecera
          panel(c, 10, 10, ancho - 20, 80, "#6b4428", 18);
          const sub = j.tipo === "spider" ? `${j.palos} ${j.palos === 1 ? "palo" : "palos"} · ${j.hechas}/8 escaleras` : `Partida nº ${nivel}`;
          letras(c, `${titulo} · ${nivel}`, 26, 36, 18, PAPEL, "left");
          letras(c, sub, 26, 64, 13, PAPEL_OSCURO, "left");
          letras(c, `${j.movs} movs`, ancho - 26, 42, 18, PAPEL, "right");
          letras(c, "★".repeat(estrellasDe(j)), ancho - 26, 66, 13, MOSTAZA, "right");
          const yb = alto - 70, sepB = (ancho - 3 * 96) / 4;
          zonas.mapa = botonMesa(c, sepB, yb, 96, 54, "Mapa");
          zonas.deshacer = botonMesa(c, sepB * 2 + 96, yb, 96, 54, "Deshacer", historia.length > 0);
          zonas.pista = botonMesa(c, sepB * 3 + 192, yb, 96, 54, `Pista ${g.pistas}`, g.pistas > 0);
          fx.dibujar(c, dt);
        };

        const tocarMesa = (x: number, y: number) => {
          if (j.tipo === "freecell" && y < geo.y0 - 6) {
            const i = Math.floor((x - geo.x0 + (geo.sep - geo.w) / 2) / geo.sep);
            if (i >= 0 && i < 4 && j.huecos[i]) { const m = mejorDestino(j, "hueco", i); if (m) aplicar(m); else ctx.sonar("error"); }
            return;
          }
          const ci = Math.floor((x - 8) / geo.sep);
          const col = j.columnas[ci];
          if (!col || !col.length) return;
          let k = -1;
          for (let q = col.length - 1; q >= 0; q--) { const p = posCarta(ci, q); if (y >= p.y && y <= p.y + (q === col.length - 1 ? geo.h : Math.max(14, (geo.pasos[ci][q + 1] - geo.pasos[ci][q]) + 2))) { k = q; break; } }
          if (k < 0) return;
          const m = mejorDestino(j, "col", ci, k);
          if (m) aplicar(m); else { ctx.sonar("error"); ctx.vibrar("error"); }
        };

        return {
          tocar(x, y) {
            if (modo === "mapa") { mapa.tocar(x, y); return; }
            if (modo === "fin") {
              if (tFin < 0.5) return;
              if (dentro(x, y, zonas.otra)) empezar(nivel + 1);
              else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = leer(); }
              return;
            }
            if (ganado) return;
            if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = leer(); return; }
            if (dentro(x, y, zonas.deshacer)) { const h = historia.pop(); if (h) { j = JSON.parse(h); pista = null; ctx.sonar("cartas"); } return; }
            if (dentro(x, y, zonas.pista)) {
              const m = hayJugada(j);
              if (g.pistas > 0 && m) { pista = m; g.pistas--; guardar(g); ctx.sonar("subir"); }
              else if (!m) fx.numero(ctx.ancho / 2, ctx.alto / 2, j.tipo === "spider" && j.mazo.length ? "Reparte del mazo" : "Deshaz algún movimiento", PAPEL, 20);
              return;
            }
            if (dentro(x, y, zonas.mazo) && j.tipo === "spider") {
              historia.push(JSON.stringify(j));
              if (repartir(j)) { ctx.sonar("cartas"); pista = null; comprobar(); } else historia.pop();
              return;
            }
            tocarMesa(x, y);
          },
          mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
          soltar(x, y) { if (modo === "mapa") { const n = mapa.soltar(x, y, g); if (n) empezar(n); } },
          fotograma(dt) {
            const { c, ancho, alto } = ctx;
            if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
            dibujarJuego(dt);
            if (modo === "fin") {
              tFin += dt;
              const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${nivel}!`, estrellas, lineas: [`${j.movs} movimientos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
              zonas.otra = z.otra; zonas.salir = z.salir!;
            }
          },
        };
      });
    },
  };
}

export const juegoSpider = crearJuego("spider", "pp-spider", "Spider", "Ordena escaleras del mismo palo de la K al As. Empieza con un palo y sube a dos y cuatro.", "#d9412b");
export const juegoFreeCell = crearJuego("freecell", "pp-freecell", "FreeCell", "Todas las cartas a la vista y cuatro huecos libres: casi todas las partidas tienen solución.", "#4f6fa8");
