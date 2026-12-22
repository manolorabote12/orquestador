// Otelo contra la máquina con el estilo común de los años 30: club de juegos, tablero de fieltro verde con marco
// de madera, fichas de RunPod que se dan la vuelta en cadena, marcas de jugadas posibles, la máquina piensa con
// calma y es más lista nivel a nivel; mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { cuentaOtelo, iaOtelo, inicioOtelo, jugadasOtelo, ponerOtelo, volteos, type TabOtelo } from "./lote11-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarOtelo(): void { precargar(["billar/bi_fondo", "otelo/ot_mapa", "otelo/ot_negra", "otelo/ot_blanca"]); }
const datos = progreso("pp-otelo");

export const juegoOtelo: DefJuego = {
  id: "pp-otelo", titulo: "Otelo", descripcion: "Encierra fichas blancas entre dos negras para darles la vuelta. Gana quien tenga más fichas al llenar el tablero.",
  imagen: "arte/otelo/ot_negra.webp", color: "#2f6b45",
  crear(lienzo, base) {
    precargarOtelo();
    return arrancar(lienzo, "pp-otelo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "otelo/ot_mapa", titulo: "Otelo" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: TabOtelo = inicioOtelo(), turno = 1, giro: number[] = [], ultima = -1, pensando = 0, tFin = 0, ganado = false, aviso = "", tAviso = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, ayuda = -1;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => {
        n = m; t = inicioOtelo(); turno = 1; giro = Array(64).fill(1); ultima = -1; pensando = 0; ganado = false; ayuda = -1; aviso = ""; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas");
      };
      const centro = (i: number) => ({ x: tab.x + (i % 8) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / 8) * tab.l + tab.l / 2 });
      const estrellas = () => { const d = cuentaOtelo(t, 1) - cuentaOtelo(t, 2); return d >= 20 ? 3 : d >= 8 ? 2 : 1; };
      const avisar = (txt: string) => { aviso = txt; tAviso = 1.6; };

      const fin = () => {
        const a = cuentaOtelo(t, 1), b = cuentaOtelo(t, 2);
        ganado = a > b;
        if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(ganado ? "victoria" : "derrota"); if (ganado) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };
      const poner = (i: number, quien: number) => {
        const v = volteos(t, i, quien);
        ponerOtelo(t, i, quien); ultima = i; ayuda = -1;
        giro[i] = 1;
        // Las fichas giran en cadena según su distancia a la que se ha puesto
        v.forEach((j) => { const d = Math.max(Math.abs((j % 8) - (i % 8)), Math.abs(Math.floor(j / 8) - Math.floor(i / 8))); giro[j] = -d * 0.6; });
        ctx.sonar("toque");
        v.forEach((j, q) => setTimeout(() => ctx.sonar("cartas"), 60 + q * 50));
        if (v.length >= 5) { const p = centro(i); fx.numero(p.x, p.y - 20, `¡${v.length}!`, MOSTAZA, 26); temblor.sacudir(3, 0.15); ctx.sonar("combo"); }
        if (quien === 1 && [0, 7, 56, 63].includes(i)) { const p = centro(i); fx.estallido(p.x, p.y, MOSTAZA, 14, 1); avisar("¡Esquina!"); }
      };
      const siguiente = () => {
        const otro = 3 - turno;
        if (jugadasOtelo(t, otro).length) turno = otro;
        else if (!jugadasOtelo(t, turno).length) { turno = 0; fin(); return; }
        else avisar(otro === 1 ? "No puedes mover: pasas" : "La máquina pasa");
        if (turno === 2) pensando = 0.7;
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "billar/bi_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        if (pensando > 0) { pensando -= dt; if (pensando <= 0 && turno === 2) { const i = iaOtelo(t, 2, n); if (i >= 0) poner(i, 2); siguiente(); } }
        cabecera(c, ancho, `Nivel ${n}`, turno === 1 ? "Te toca (negras)" : turno === 2 ? "Piensa la máquina…" : "Fin", String(cuentaOtelo(t, 1)), "tuyas", { txt: `⚪ ${cuentaOtelo(t, 2)}`, color: PAPEL });
        const l = Math.floor(Math.min((ancho - 36) / 8, (alto - 96 - 120) / 8));
        tab = { x: (ancho - l * 8) / 2, y: 104 + (alto - 96 - 120 - l * 8) / 2, l };
        panel(c, tab.x - 14, tab.y - 14, l * 8 + 28, l * 8 + 28, "#6b4226", 12);
        c.fillStyle = "#2f6b45"; c.fillRect(tab.x, tab.y, l * 8, l * 8);
        c.strokeStyle = "rgba(10,30,18,0.6)"; c.lineWidth = 1.5;
        for (let k = 0; k <= 8; k++) { c.beginPath(); c.moveTo(tab.x + k * l, tab.y); c.lineTo(tab.x + k * l, tab.y + 8 * l); c.moveTo(tab.x, tab.y + k * l); c.lineTo(tab.x + 8 * l, tab.y + k * l); c.stroke(); }
        for (const [px, py] of [[2, 2], [6, 2], [2, 6], [6, 6]]) { c.beginPath(); c.arc(tab.x + px * l, tab.y + py * l, 3.5, 0, Math.PI * 2); c.fillStyle = "rgba(10,30,18,0.7)"; c.fill(); }
        const posibles = turno === 1 ? jugadasOtelo(t, 1) : [];
        for (let i = 0; i < 64; i++) {
          const p = centro(i);
          if (!t[i]) {
            if (posibles.includes(i)) { c.beginPath(); c.arc(p.x, p.y, l * (0.12 + Math.sin(reloj * 4) * 0.02), 0, Math.PI * 2); c.fillStyle = i === ayuda ? MOSTAZA : "rgba(242,227,194,0.45)"; c.fill(); }
            continue;
          }
          // Giro: la ficha se estrecha, cambia de cara y se ensancha
          giro[i] = Math.min(1, giro[i] + dt * 3);
          const k = giro[i] < 0 ? 1 : Math.abs(Math.cos(giro[i] * Math.PI)), cara = giro[i] < 0.5 ? 3 - t[i] : t[i];
          c.beginPath(); c.ellipse(p.x + 2, p.y + 3, l * 0.4 * Math.max(0.1, k), l * 0.4, 0, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.3)"; c.fill();
          c.save(); c.translate(p.x, p.y); c.scale(Math.max(0.08, k), 1);
          if (!sprite(c, cara === 1 ? "otelo/ot_negra" : "otelo/ot_blanca", 0, 0, l * 0.88)) { c.beginPath(); c.arc(0, 0, l * 0.4, 0, Math.PI * 2); c.fillStyle = cara === 1 ? TINTA : PAPEL; c.fill(); }
          c.restore();
          if (i === ultima) { c.beginPath(); c.arc(p.x, p.y, l * 0.08, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); }
        }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && turno === 1 }], 120));
        if (tAviso > 0) { tAviso -= dt; panel(c, ancho / 2 - 120, tab.y + l * 4 - 26, 240, 52, PAPEL, 12); letras(c, aviso, ancho / 2, tab.y + l * 4, 20, TINTA); }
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
            g.pistas--; datos.guardar(g); ayuda = iaOtelo(t, 1, 30); ctx.sonar("subir"); return;
          }
          const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
          if (ci < 0 || f < 0 || ci > 7 || f > 7) return;
          const i = f * 8 + ci;
          if (!volteos(t, i, 1).length) { ctx.sonar("error"); temblor.sacudir(2, 0.1); return; }
          poner(i, 1); siguiente();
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
            const a = cuentaOtelo(t, 1), b = cuentaOtelo(t, 2);
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${a} a ${b}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: a === b ? "¡Empate!" : "Ganó la máquina", lineas: [`${a} a ${b}`, "Las esquinas no se pueden voltear"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
