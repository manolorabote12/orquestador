// Puntos y Cajas contra la máquina con el estilo común de los años 30: pizarra de la escuela, toca entre dos
// puntos para trazar una raya; quien cierra una caja la sella (sellos de RunPod) y repite turno; máquina más lista
// nivel a nivel (no regala cajas), rayas que se dibujan con tiza y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { iaCajas, ladosCaja, nivelCajas, ponerLinea, type Cajas } from "./lote13-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPuntos(): void { precargar(["puntos/pc_fondo", "puntos/pc_mapa", "puntos/pc_sello_rojo", "puntos/pc_sello_azul"]); }
const datos = progreso("pp-puntos");
const AZUL = "#3f5f97";

export const juegoPuntos: DefJuego = {
  id: "pp-puntos", titulo: "Puntos y Cajas", descripcion: "Toca entre dos puntos para trazar una raya. Si cierras una caja es tuya y vuelves a tirar. ¡No dejes cajas a medio cerrar!",
  imagen: "arte/puntos/pc_sello_rojo.webp", color: ROJO,
  crear(lienzo, base) {
    precargarPuntos();
    return arrancar(lienzo, "pp-puntos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "puntos/pc_mapa", titulo: "Puntos y Cajas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, cj: Cajas = nivelCajas(1), turno = 1, pensando = 0, trazo: number[] = [], sello: number[] = [], ultima = -1, tFin = 0, ganado = false, aviso = "", tAviso = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; cj = nivelCajas(m); turno = 1; pensando = 0; trazo = Array(cj.lineas.length).fill(1); sello = Array(cj.cajas.length).fill(1); ultima = -1; ganado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas"); };
      const cuenta = (q: number) => cj.cajas.filter((v) => v === q).length;
      const estrellas = () => { const d = cuenta(1) - cuenta(2); return d >= cj.cajas.length / 3 ? 3 : d >= 2 ? 2 : 1; };
      const H = () => (cj.filas + 1) * cj.cols;
      /** Extremos de una línea en pantalla. */
      const extremos = (l: number) => {
        if (l < H()) { const x = l % cj.cols, y = Math.floor(l / cj.cols); return [tab.x + x * tab.l, tab.y + y * tab.l, tab.x + (x + 1) * tab.l, tab.y + y * tab.l]; }
        const v = l - H(), x = v % (cj.cols + 1), y = Math.floor(v / (cj.cols + 1)); return [tab.x + x * tab.l, tab.y + y * tab.l, tab.x + x * tab.l, tab.y + (y + 1) * tab.l];
      };
      const jugar = (l: number, quien: number) => {
        const cerradas = ponerLinea(cj, l, quien); trazo[l] = 0; ultima = l;
        ctx.sonar("toque");
        if (cerradas.length) {
          for (const k of cerradas) { sello[k] = 0; const x = tab.x + (k % cj.cols + 0.5) * tab.l, y = tab.y + (Math.floor(k / cj.cols) + 0.5) * tab.l; fx.estallido(x, y, quien === 1 ? ROJO : AZUL, 10, 0.8); }
          ctx.sonar(quien === 1 ? (cerradas.length > 1 ? "combo" : "moneda") : "golpe"); if (quien === 1) ctx.vibrar("suave"); else temblor.sacudir(2, 0.1);
          if (quien === 1) { aviso = cerradas.length > 1 ? "¡Doble! Otra vez" : "¡Caja! Otra vez"; tAviso = 1; }
        }
        if (!cj.lineas.includes(0)) {
          turno = 0; ganado = cuenta(1) > cuenta(2);
          if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(ganado ? "victoria" : "derrota"); if (ganado) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
          return;
        }
        turno = cerradas.length ? quien : 3 - quien;
        if (turno === 2) pensando = 0.5;
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "puntos/pc_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        if (pensando > 0) { pensando -= dt; if (pensando <= 0 && turno === 2) jugar(iaCajas(cj, n), 2); }
        cabecera(c, ancho, `Nivel ${n}`, turno === 1 ? "Te toca" : turno === 2 ? "Piensa la máquina…" : "Fin", String(cuenta(1)), "tuyas", { txt: `${cuenta(2)} suyas`, color: "#8fb0e0" });
        const l = Math.floor(Math.min((ancho - 60) / cj.cols, (alto - 96 - 140) / cj.filas));
        tab = { x: (ancho - l * cj.cols) / 2, y: 110 + (alto - 96 - 140 - l * cj.filas) / 2, l };
        panel(c, tab.x - 26, tab.y - 26, l * cj.cols + 52, l * cj.filas + 52, "#2f4a3a", 12);
        // Cajas selladas
        cj.cajas.forEach((v, k) => {
          if (!v) return;
          sello[k] = Math.min(1, sello[k] + dt * 4);
          const x = tab.x + (k % cj.cols + 0.5) * l, y = tab.y + (Math.floor(k / cj.cols) + 0.5) * l, e = 1 + (1 - sello[k]) * 0.8;
          c.fillStyle = v === 1 ? "rgba(201,62,42,0.2)" : "rgba(63,95,151,0.25)"; c.fillRect(x - l / 2 + 3, y - l / 2 + 3, l - 6, l - 6);
          sprite(c, v === 1 ? "puntos/pc_sello_rojo" : "puntos/pc_sello_azul", x, y, l * 0.7 * e, { alfa: sello[k], giro: (k % 3 - 1) * 0.15 });
        });
        // Rayas: las puestas con tiza de color que se dibuja; las libres como guía punteada
        for (let i = 0; i < cj.lineas.length; i++) {
          const [x0, y0, x1, y1] = extremos(i);
          if (!cj.lineas[i]) { c.setLineDash([3, 7]); c.strokeStyle = "rgba(242,227,194,0.18)"; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); continue; }
          trazo[i] = Math.min(1, trazo[i] + dt * 6);
          c.lineCap = "round"; c.lineWidth = i === ultima ? 7 : 5; c.strokeStyle = cj.lineas[i] === 1 ? "#f08a6a" : "#9fc0f0";
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (x1 - x0) * trazo[i], y0 + (y1 - y0) * trazo[i]); c.stroke();
        }
        for (let y = 0; y <= cj.filas; y++) for (let x = 0; x <= cj.cols; x++) { c.beginPath(); c.arc(tab.x + x * l, tab.y + y * l, 6, 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); }
        if (tAviso > 0) { tAviso -= dt; letras(c, aviso, ancho / 2, tab.y - 44, 20, MOSTAZA); }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }], 140));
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
          // La raya libre más cercana al toque (al centro de la raya)
          let mejor = -1, md = tab.l * 0.45;
          for (let i = 0; i < cj.lineas.length; i++) { if (cj.lineas[i]) continue; const [x0, y0, x1, y1] = extremos(i), d = Math.hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2); if (d < md) { md = d; mejor = i; } }
          if (mejor < 0) return;
          jugar(mejor, 1);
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${cuenta(1)} cajas contra ${cuenta(2)}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: cuenta(1) === cuenta(2) ? "¡Empate!" : "Ganó la máquina", lineas: [`${cuenta(1)} cajas contra ${cuenta(2)}`, "La tercera raya de una caja se la regala"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void ladosCaja; void TINTA;
