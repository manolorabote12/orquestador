// Cinco en Línea contra la máquina con el estilo común de los años 30: pabellón del jardín, tablero de madera
// 11×11, piedras de RunPod que caen con rebote, marca de la última jugada, línea ganadora iluminada, máquina más
// atenta nivel a nivel, pistas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { TAM_G, iaCinco, lineaCinco } from "./lote13-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCinco(): void { precargar(["cinco/cl_fondo", "cinco/cl_mapa", "cinco/cl_negra", "cinco/cl_blanca"]); }
const datos = progreso("pp-cinco");

export const juegoCinco: DefJuego = {
  id: "pp-cinco", titulo: "Cinco en Línea", descripcion: "Pon piedras por turnos. Gana quien junte cinco seguidas en raya, columna o diagonal. ¡Tapa a la máquina a tiempo!",
  imagen: "arte/cinco/cl_negra.webp", color: TINTA,
  crear(lienzo, base) {
    precargarCinco();
    return arrancar(lienzo, "pp-cinco", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cinco/cl_mapa", titulo: "Cinco en Línea" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: number[] = [], turno = 1, pensando = 0, ultima = -1, caida: number[] = [], linea: number[] = [], jugadas = 0, tFin = 0, ganado = false, ayuda = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; t = Array(TAM_G * TAM_G).fill(0); caida = Array(TAM_G * TAM_G).fill(1); turno = 1; pensando = 0; ultima = -1; linea = []; jugadas = 0; ganado = false; ayuda = -1; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas"); };
      const centro = (i: number) => ({ x: tab.x + (i % TAM_G) * tab.l, y: tab.y + Math.floor(i / TAM_G) * tab.l });
      const estrellas = () => (jugadas <= 12 ? 3 : jugadas <= 22 ? 2 : 1);
      const poner = (i: number, quien: number) => {
        t[i] = quien; ultima = i; caida[i] = 0; ayuda = -1; if (quien === 1) jugadas++;
        ctx.sonar("toque"); ctx.vibrar("suave");
        const l = lineaCinco(t, i);
        if (l) {
          linea = l; turno = 0; ganado = quien === 1;
          l.forEach((j, k) => setTimeout(() => { const p = centro(j); fx.estallido(p.x, p.y, quien === 1 ? MOSTAZA : ROJO, 8, 0.7); ctx.sonar("cristal"); }, k * 110));
          if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); } else temblor.sacudir(6, 0.3);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(ganado ? "victoria" : "derrota"); if (ganado) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 1200);
          return;
        }
        if (!t.includes(0)) { turno = 0; ganado = false; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 600); return; }
        turno = 3 - quien; if (turno === 2) pensando = 0.55;
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "cinco/cl_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        if (pensando > 0) { pensando -= dt; if (pensando <= 0 && turno === 2) poner(iaCinco(t, n), 2); }
        cabecera(c, ancho, `Nivel ${n}`, turno === 1 ? "Te toca (negras)" : turno === 2 ? "Piensa la máquina…" : "Fin", String(jugadas), "jugadas", { txt: "★★★ en 12", color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 40) / (TAM_G - 1 + 1), (alto - 96 - 120) / (TAM_G - 1 + 1)));
        tab = { x: (ancho - l * (TAM_G - 1)) / 2, y: 104 + (alto - 96 - 120 - l * (TAM_G - 1)) / 2, l };
        panel(c, tab.x - l * 0.7, tab.y - l * 0.7, l * (TAM_G - 1) + l * 1.4, l * (TAM_G - 1) + l * 1.4, "#c99a62", 10);
        c.strokeStyle = "rgba(29,20,16,0.7)"; c.lineWidth = 1.3;
        for (let k = 0; k < TAM_G; k++) { c.beginPath(); c.moveTo(tab.x + k * l, tab.y); c.lineTo(tab.x + k * l, tab.y + (TAM_G - 1) * l); c.moveTo(tab.x, tab.y + k * l); c.lineTo(tab.x + (TAM_G - 1) * l, tab.y + k * l); c.stroke(); }
        for (const [px, py] of [[2, 2], [8, 2], [5, 5], [2, 8], [8, 8]]) { c.beginPath(); c.arc(tab.x + px * l, tab.y + py * l, 3.5, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill(); }
        for (let i = 0; i < t.length; i++) {
          const p = centro(i);
          if (!t[i]) { if (i === ayuda) { c.beginPath(); c.arc(p.x, p.y, l * 0.35, 0, Math.PI * 2); c.fillStyle = `rgba(232,179,58,${0.5 + Math.sin(reloj * 8) * 0.3})`; c.fill(); } continue; }
          caida[i] = Math.min(1, caida[i] + dt * 5);
          const k = caida[i], esc = 1 + (1 - k) * 0.6 + Math.sin(k * Math.PI) * 0.1;
          c.beginPath(); c.ellipse(p.x + 2, p.y + 3, l * 0.42, l * 0.38, 0, 0, Math.PI * 2); c.fillStyle = `rgba(0,0,0,${0.3 * k})`; c.fill();
          if (!sprite(c, t[i] === 1 ? "cinco/cl_negra" : "cinco/cl_blanca", p.x, p.y - (1 - k) * 20, l * 0.92 * esc, { alfa: k })) { c.beginPath(); c.arc(p.x, p.y, l * 0.42, 0, Math.PI * 2); c.fillStyle = t[i] === 1 ? TINTA : PAPEL; c.fill(); }
          if (i === ultima && !linea.length) { c.beginPath(); c.arc(p.x, p.y, l * 0.1, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); }
        }
        if (linea.length) {
          const a = centro(Math.min(...linea)), b = centro(Math.max(...linea));
          c.lineCap = "round"; c.lineWidth = 7; c.strokeStyle = `rgba(232,179,58,${0.7 + Math.sin(reloj * 10) * 0.3})`; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && turno === 1 }], 120));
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
          if (turno !== 1) return;
          if (dentro(x, y, zonas.pista)) {
            if (g.pistas <= 0) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g);
            // La máquina piensa como si fuera tú (con los colores cambiados)
            ayuda = iaCinco(t.map((v) => (v ? 3 - v : 0)), 30); ctx.sonar("subir"); return;
          }
          const cx = Math.round((x - tab.x) / tab.l), cy = Math.round((y - tab.y) / tab.l);
          if (cx < 0 || cy < 0 || cx >= TAM_G || cy >= TAM_G) return;
          const i = cy * TAM_G + cx;
          if (t[i]) { ctx.sonar("error"); return; }
          poner(i, 1);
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Cinco en raya en ${jugadas} jugadas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Ganó la máquina", lineas: ["Tapa sus tres abiertos antes de que sean cuatro"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
