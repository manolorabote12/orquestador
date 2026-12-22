// Inunda de Color (Flood-It) con el estilo común de los años 30: taller de pintor, la pintura se extiende desde la
// esquina en ola casilla a casilla, botes de pintura para elegir color, movimientos contados y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { inundar, nivelInunda, zonaInundada, type Inunda } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarInunda(): void { precargar(["inunda/in_fondo", "inunda/in_mapa"]); }
const datos = progreso("pp-inunda");
const PINTURAS = ["#d9412b", "#e8b33a", "#2f8f83", "#3f5f97", "#8e5bb5", "#7a9a3a"];

export const juegoInunda: DefJuego = {
  id: "pp-inunda", titulo: "Inunda de Color", descripcion: "Elige colores para que la pintura de la esquina se extienda y llene todo el lienzo antes de quedarte sin botes.",
  imagen: "arte/inunda/in_fondo.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarInunda();
    return arrancar(lienzo, "pp-inunda", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "inunda/in_mapa", titulo: "Inunda de Color" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, v: Inunda = nivelInunda(1), celdas: number[] = [], movs = 0, tFin = 0, ganado = false, perdido = false;
      let llegada: number[] = [], t = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => {
        n = m; v = nivelInunda(m); celdas = [...v.celdas]; movs = 0; ganado = false; perdido = false; t = 0;
        llegada = Array(v.tam * v.tam).fill(-1); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (v.maxMovs - movs >= 3 ? 3 : v.maxMovs - movs >= 1 ? 2 : 1);

      const elegir = (col: number) => {
        if (ganado || perdido || col === celdas[0]) return;
        const antes = zonaInundada(v.tam, celdas);
        const tam = inundar(v.tam, celdas, col); movs++;
        // La ola: cada casilla nueva se pinta un poco después según su distancia a la esquina
        const ahora = zonaInundada(v.tam, celdas);
        for (const i of ahora) llegada[i] = antes.has(i) ? t : t + ((i % v.tam) + Math.floor(i / v.tam)) * 0.025;
        const ganadas = ahora.size - antes.size;
        ctx.sonar(ganadas > 8 ? "combo" : ganadas > 0 ? "moneda" : "toque"); ctx.vibrar("suave");
        if (ganadas > 12) fx.numero(ctx.ancho / 2, tab.y - 10, `¡+${ganadas}!`, MOSTAZA, 22);
        if (tam === v.tam * v.tam) {
          ganado = true;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, PINTURAS[q % v.colores], 1, 2.2); }, 1000);
        } else if (movs >= v.maxMovs) { perdido = true; temblor.sacudir(6, 0.3); setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        t += dt;
        fondoPintado(c, ancho, alto, "inunda/in_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        const zona = zonaInundada(v.tam, celdas).size;
        cabecera(c, ancho, `Nivel ${n}`, `Llena el lienzo de ${v.tam}×${v.tam}`, `${v.maxMovs - movs}`, "botes", { txt: `${Math.round((zona / (v.tam * v.tam)) * 100)} %`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, zona / (v.tam * v.tam), PINTURAS[celdas[0]]);
        const zonaAlto = alto - 96 - 120;
        const l = Math.floor(Math.min((ancho - 30) / v.tam, zonaAlto / v.tam));
        tab = { x: (ancho - l * v.tam) / 2, y: 104 + (zonaAlto - l * v.tam) / 2, l };
        panel(c, tab.x - 10, tab.y - 10, l * v.tam + 20, l * v.tam + 20, PAPEL, 12);
        for (let i = 0; i < v.tam * v.tam; i++) {
          const x = tab.x + (i % v.tam) * l, y = tab.y + Math.floor(i / v.tam) * l;
          const k = llegada[i] >= 0 ? Math.max(0, Math.min(1, (t - llegada[i]) * 6)) : 1;
          c.fillStyle = PINTURAS[celdas[i]]; c.fillRect(x, y, l, l);
          if (k < 1) { c.fillStyle = `rgba(255,255,255,${(1 - k) * 0.7})`; c.fillRect(x, y, l, l); } // destello al llegar la pintura
          c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(x + 1, y + 1, l - 2, l * 0.25);
        }
        // Borde de la zona ya pintada
        c.strokeStyle = TINTA; c.lineWidth = 2; c.strokeRect(tab.x, tab.y, l * v.tam, l * v.tam);
        // Botes de pintura
        const by = alto - 104, bw = (ancho - 40) / v.colores;
        for (let col = 0; col < v.colores; col++) {
          const x = 20 + col * bw + bw / 2, actual = col === celdas[0], y = by + (actual ? 6 : 0) + Math.sin(reloj * 3 + col) * 2;
          zonas["p" + col] = { x: x - bw / 2, y: by - 10, w: bw, h: 80 };
          c.fillStyle = TINTA; c.beginPath(); c.roundRect(x - 22 + 3, y + 4, 44, 50, 8); c.fill();
          c.fillStyle = "#c9c2b0"; c.beginPath(); c.roundRect(x - 22, y, 44, 50, 8); c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
          c.fillStyle = PINTURAS[col]; c.beginPath(); c.ellipse(x, y + 4, 20, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = PINTURAS[col]; c.fillRect(x - 16, y + 18, 32, 20); c.strokeRect(x - 16, y + 18, 32, 20);
          if (actual) letras(c, "✓", x, y + 30, 16, PAPEL);
        }
        zonas.mapa = { x: 0, y: 10, w: 130, h: 74 };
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
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          for (let col = 0; col < v.colores; col++) if (dentro(x, y, zonas["p" + col])) { elegir(col); return; }
          // Tocar una casilla del lienzo también elige su color
          const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
          if (ci >= 0 && ci < v.tam && f >= 0 && f < v.tam) elegir(celdas[f * v.tam + ci]);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Lleno en ${movs} botes (tenías ${v.maxMovs})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Sin pintura", lineas: ["Elige el color que más casillas gane"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void ROJO; void TEAL;
