// Memoria Visual con el estilo común de los años 30: sala de museo; unas baldosas se encienden un momento y hay que
// tocar las mismas de memoria. Tres rondas por nivel (cada una con una más), dos vidas, baldosas que se dan la
// vuelta, destellos y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { patronMemoria } from "./lote18-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarMemoria(): void { precargar(["memoria/mv_fondo", "memoria/mv_mapa"]); }
const datos = progreso("pp-memoria");
const RONDAS = 3, VERDE = "#5f8a2a";

export const juegoMemoria: DefJuego = {
  id: "pp-memoria", titulo: "Memoria Visual", descripcion: "Fíjate en las baldosas que se encienden y tócalas todas cuando se apaguen. ¡Cada ronda hay una más!",
  imagen: "arte/dulce/dz_estrella.webp", color: "#3f5f97",
  crear(lienzo, base) {
    precargarMemoria();
    return arrancar(lienzo, "pp-memoria", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "memoria/mv_mapa", titulo: "Memoria Visual" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, ronda = 0, tam = 3, celdas: number[] = [], tocadas = new Set<number>(), fallos = new Set<number>(), fase: "ver" | "tocar" | "fin" = "ver", t = 0, vidas = 2, tFin = 0, ganado = false, acabado = false, giro: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const nueva = () => { const p = patronMemoria(n, ronda, semilla(n * 97 + ronda * 13 + Math.floor(Math.random() * 999))); tam = p.tam; celdas = p.celdas; tocadas = new Set(); fallos = new Set(); fase = "ver"; t = 0; giro = Array(tam * tam).fill(0); ctx.sonar("cartas"); };
      const empezar = (m: number) => { n = m; ronda = 0; vidas = 2; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; nueva(); };
      const estrellas = () => (vidas === 2 ? 3 : 2);
      const tiempoVer = () => Math.max(1, 1.2 + celdas.length * 0.25 - n * 0.02);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) {
          t += dt;
          if (fase === "ver" && t > 0.4 + tiempoVer()) { fase = "tocar"; t = 0; ctx.sonar("toque"); }
          if (fase === "fin" && t > 1.2) { ronda++; if (ronda >= RONDAS) acabar(true); else nueva(); }
        }
        fondoPintado(c, ancho, alto, "memoria/mv_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, fase === "ver" ? "¡Mira bien!" : fase === "tocar" ? `Toca las ${celdas.length}` : "…", `${Math.min(ronda + 1, RONDAS)}/${RONDAS}`, "ronda", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(2 - Math.max(0, vidas)), color: ROJO });
        const l = Math.floor(Math.min((ancho - 40) / tam, (alto - 96 - 120) / tam));
        tab = { x: (ancho - l * tam) / 2, y: 110 + (alto - 96 - 120 - l * tam) / 2, l };
        panel(c, tab.x - 12, tab.y - 12, l * tam + 24, l * tam + 24, "#5b5450", 16);
        for (let i = 0; i < tam * tam; i++) {
          const x = tab.x + (i % tam) * l, y = tab.y + Math.floor(i / tam) * l;
          const encendida = (fase === "ver" && t > 0.4 && celdas.includes(i)) || tocadas.has(i) || (fase === "fin" && celdas.includes(i));
          giro[i] += ((encendida || fallos.has(i) ? 1 : 0) - giro[i]) * Math.min(1, dt * 12);
          const k = Math.abs(Math.cos(giro[i] * Math.PI)), cara = giro[i] > 0.5;
          c.save(); c.translate(x + l / 2, y + l / 2); c.scale(Math.max(0.05, k), 1);
          c.fillStyle = TINTA; c.beginPath(); c.roundRect(-l / 2 + 4, -l / 2 + 7, l - 8, l - 8, 10); c.fill();
          c.fillStyle = !cara ? "#e6dcc6" : fallos.has(i) ? ROJO : tocadas.has(i) ? VERDE : MOSTAZA; c.beginPath(); c.roundRect(-l / 2 + 4, -l / 2 + 4, l - 8, l - 8, 10); c.fill();
          if (cara && !fallos.has(i)) { c.fillStyle = "rgba(255,255,255,0.35)"; c.beginPath(); c.arc(0, 0, l * 0.18, 0, Math.PI * 2); c.fill(); }
          if (fase === "fin" && celdas.includes(i) && !tocadas.has(i)) { c.strokeStyle = PAPEL; c.lineWidth = 3; c.strokeRect(-l / 2 + 10, -l / 2 + 10, l - 20, l - 20); }
          c.restore();
          zonas["c" + i] = { x, y, w: l, h: l };
        }
        if (fase === "ver") { const f = Math.max(0, 1 - Math.max(0, t - 0.4) / tiempoVer()); c.fillStyle = MOSTAZA; c.fillRect(tab.x, tab.y + l * tam + 18, l * tam * f, 8); }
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
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          if (fase !== "tocar" || acabado) return;
          for (let i = 0; i < tam * tam; i++) if (dentro(x, y, zonas["c" + i])) {
            if (tocadas.has(i) || fallos.has(i)) return;
            const z = zonas["c" + i];
            if (celdas.includes(i)) {
              tocadas.add(i); ctx.sonar("toque"); ctx.vibrar("suave"); fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 6, 0.5);
              if (tocadas.size === celdas.length) { fase = "fin"; t = 0; ctx.sonar("combo"); }
            } else {
              fallos.add(i); vidas--; ctx.sonar("error"); temblor.sacudir(5, 0.2); ctx.vibrar("error");
              if (vidas <= 0) { fase = "fin"; t = -99; acabar(false); } else { fase = "fin"; t = 0; }
            }
            return;
          }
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${RONDAS} rondas de memoria`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se te olvidó!", lineas: ["Imagina una forma con las baldosas"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void letras;
