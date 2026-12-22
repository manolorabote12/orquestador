// Piano Veloz con el estilo común de los años 30: escenario de club de jazz, teclas negras lacadas que bajan por
// cuatro carriles; cada tecla que tocas suena con la nota de la melodía (de dominio público), destellos y notas
// musicales (RunPod) que salen volando, tres vidas, velocidad que sube y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { cancionPiano, type Cancion } from "./lote13-logica";
import { nota } from "../efectos";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPiano(): void { precargar(["piano/pv_fondo", "piano/pv_mapa", "piano/pv_nota", "piano/pv_piano"]); }
const datos = progreso("pp-piano");
const ALTO_T = 150;

export const juegoPiano: DefJuego = {
  id: "pp-piano", titulo: "Piano Veloz", descripcion: "Toca las teclas negras según bajan, sin dejarte ninguna ni tocar las blancas. ¡Cada tecla es una nota de la canción!",
  imagen: "arte/piano/pv_nota.webp", color: TINTA,
  crear(lienzo, base) {
    precargarPiano();
    return arrancar(lienzo, "pp-piano", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "piano/pv_mapa", titulo: "Piano Veloz" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, can: Cancion = cancionPiano(1), sig = 0, desp = 0, vel = 0, vidas = 3, empezado = false, tFin = 0, ganado = false, acabado = false;
      let tocadas: number[] = [], aciertos = 0, fallo: { col: number; y: number; t: number } | null = null, combo = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, volando: { x: number; y: number; vx: number; vy: number; t: number }[] = [];

      const empezar = (m: number) => { n = m; can = cancionPiano(m); sig = 0; desp = 0; vel = can.vel; vidas = 3; empezado = false; ganado = false; acabado = false; tocadas = []; aciertos = 0; fallo = null; combo = 0; volando = []; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };
      /** Posición en pantalla (borde de abajo) de la tecla k. */
      const yTecla = (k: number) => ctx.alto - 60 - (k - sig) * ALTO_T + desp;
      const perder = (col: number, y: number) => {
        vidas--; combo = 0; fallo = { col, y, t: 0.6 }; temblor.sacudir(6, 0.25); ctx.sonar("error"); ctx.vibrar("error");
        if (vidas <= 0) acabar(false);
      };

      const actualizar = (dt: number) => {
        if (acabado || !empezado) return;
        vel = can.vel * (1 + (sig / can.teclas.length) * 0.35);
        desp += vel * dt;
        // Una tecla que pasa por abajo sin tocar cuesta una vida y se da por tocada
        if (sig < can.teclas.length && yTecla(sig) - ALTO_T > ctx.alto - 40) { perder(can.teclas[sig].col, ctx.alto - 100); tocadas.push(sig); sig++; desp -= ALTO_T; }
        for (const v of volando) { v.x += v.vx * dt; v.y += v.vy * dt; v.vy += 200 * dt; v.t -= dt; }
        volando = volando.filter((v) => v.t > 0);
        if (fallo) { fallo.t -= dt; if (fallo.t <= 0) fallo = null; }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        fondoPintado(c, ancho, alto, "piano/pv_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        const w = (ancho - 20) / 4, x0 = 10;
        // Carriles de marfil
        for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? "rgba(242,227,194,0.82)" : "rgba(232,216,180,0.82)"; c.fillRect(x0 + k * w, 96, w, alto - 96); c.strokeStyle = "rgba(29,20,16,0.4)"; c.lineWidth = 1.5; c.strokeRect(x0 + k * w, 96, w, alto - 96); }
        // Línea de toque
        c.fillStyle = "rgba(201,62,42,0.15)"; c.fillRect(x0, alto - 60 - ALTO_T, w * 4, ALTO_T);
        for (let k = Math.max(0, sig - 2); k < Math.min(can.teclas.length, sig + 8); k++) {
          const t = can.teclas[k], yb = yTecla(k), y = yb - ALTO_T;
          if (yb < 96 || y > alto) continue;
          const x = x0 + t.col * w, hecha = tocadas.includes(k);
          c.fillStyle = hecha ? "rgba(29,20,16,0.18)" : TINTA; c.beginPath(); c.roundRect(x + 4, y + 4, w - 8, ALTO_T - 8, 10); c.fill();
          if (!hecha) {
            c.fillStyle = "rgba(255,255,255,0.12)"; c.beginPath(); c.roundRect(x + 10, y + 10, w - 20, 18, 6); c.fill();
            c.strokeStyle = MOSTAZA; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 4, y + 4, w - 8, ALTO_T - 8, 10); c.stroke();
            if (k === 0 && !empezado) letras(c, "¡Toca!", x + w / 2, y + ALTO_T / 2, 20, PAPEL);
          }
        }
        if (fallo) { c.fillStyle = `rgba(201,62,42,${fallo.t})`; c.fillRect(x0 + fallo.col * w, 96, w, alto - 96); }
        for (const v of volando) sprite(c, "piano/pv_nota", v.x, v.y, 34, { alfa: Math.min(1, v.t * 2), giro: v.vx * 0.003 });
        sprite(c, "piano/pv_piano", ancho / 2, alto - 24, 120, { alfa: 0.9 });
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, can.nombre, String(aciertos), "notas", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 8, sig / can.teclas.length, MOSTAZA);
        if (combo >= 10 && combo % 10 === 0) letras(c, `¡${combo} seguidas!`, ancho / 2, 140, 22, MOSTAZA);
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
          if (acabado || sig >= can.teclas.length) return;
          const w = (ctx.ancho - 20) / 4, col = Math.floor((x - 10) / w);
          if (col < 0 || col > 3 || y < 96) return;
          const t = can.teclas[sig], yb = yTecla(sig);
          // Vale tocar la siguiente tecla en su carril si está a la vista (con margen generoso)
          if (col === t.col && y > yb - ALTO_T - 40 && y < yb + 60) {
            empezado = true; nota(t.nota); tocadas.push(sig); aciertos++; sig++; desp -= ALTO_T; combo++;
            const cx = 10 + col * w + w / 2;
            fx.estallido(cx, y, MOSTAZA, 6, 0.5);
            volando.push({ x: cx, y, vx: (Math.random() - 0.5) * 120, vy: -200 - Math.random() * 80, t: 1 });
            if (combo % 10 === 0) { ctx.sonar("combo"); ctx.vibrar("suave"); }
            if (sig >= can.teclas.length) acabar(true);
          } else if (empezado) perder(col, y);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${can.nombre} · ${can.teclas.length} notas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Desafinaste!", lineas: [`${sig} de ${can.teclas.length} notas`, "Mira una tecla por delante"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
