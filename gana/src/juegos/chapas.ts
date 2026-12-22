// Chapas con el estilo común de los años 30: fútbol de chapas por turnos sobre un campo visto desde arriba; arrastra
// hacia atrás desde una de tus chapas rojas para lanzarla (flecha de fuerza), choques con física, porterías con
// red, goles con celebración, máquina más precisa nivel a nivel y mapa de niveles. Chapas y balón de RunPod.

import { arrancar, type DefJuego } from "./marco";
import { CAMPO, PORTERIA, iaChapas, inicioChapas, pasoChapas, quietas, type Ficha } from "./lote15-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarChapas(): void { precargar(["chapas/chp_fondo", "chapas/chp_mapa", "chapas/chp_roja", "chapas/chp_azul", "chapas/chp_balon"]); }
const datos = progreso("pp-chapas");
const MAX_TIROS = 14;

export const juegoChapas: DefJuego = {
  id: "pp-chapas", titulo: "Chapas", descripcion: "Arrastra hacia atrás desde una chapa roja y suelta para lanzarla. Mete el balón en la portería de arriba antes que la máquina en la tuya.",
  imagen: "arte/chapas/chp_roja.webp", color: "#5f8a2a",
  crear(lienzo, base) {
    precargarChapas();
    return arrancar(lienzo, "pp-chapas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "chapas/chp_mapa", titulo: "Chapas" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, fs: Ficha[] = inicioChapas(), turno: 1 | 2 = 1, moviendo = false, goles = [0, 0, 0], tiros = 0, meta = 2, pensando = 0, celebra = 0, textoGol = "";
      let elegida = -1, tiron: { x: number; y: number } | null = null, tFin = 0, ganado = false, acabado = false, giros: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; fs = inicioChapas(); turno = 1; moviendo = false; goles = [0, 0, 0]; tiros = 0; meta = m < 5 ? 2 : 3; pensando = 0; celebra = 0; elegida = -1; tiron = null; ganado = false; acabado = false; giros = fs.map(() => Math.random() * 6); fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (goles[2] === 0 ? 3 : goles[1] - goles[2] >= 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };
      const lanzar = (i: number, vx: number, vy: number) => { fs[i].vx = vx; fs[i].vy = vy; moviendo = true; ctx.sonar("golpe"); if (turno === 1) tiros++; };
      const tirada = 900;

      const actualizar = (dt: number) => {
        if (acabado) return;
        if (celebra > 0) { celebra -= dt; if (celebra <= 0) { fs = inicioChapas(); moviendo = false; if (turno === 2) pensando = 0.8; } return; }
        if (moviendo) {
          for (let k = 0; k < 2; k++) {
            const antes = fs.map((f) => Math.hypot(f.vx, f.vy));
            const gol = pasoChapas(fs, dt / 2);
            fs.forEach((f, i) => { giros[i] += Math.hypot(f.vx, f.vy) * dt * 0.02; if (antes[i] < 30 && Math.hypot(f.vx, f.vy) > 80) { ctx.sonar("toque"); fx.estallido(f.x, f.y, PAPEL, 3, 0.3); } });
            if (gol) {
              const quien = gol === "gol1" ? 1 : 2; goles[quien]++;
              textoGol = quien === 1 ? "¡GOOOL!" : "Gol de la máquina"; celebra = 1.6; moviendo = false;
              temblor.sacudir(8, 0.4); ctx.sonar(quien === 1 ? "combo" : "error"); ctx.vibrar(quien === 1 ? "exito" : "error");
              for (let q = 0; q < 30; q++) fx.estallido(180, quien === 1 ? CAMPO.y0 : CAMPO.y1, quien === 1 ? MOSTAZA : TEAL, 1, 1.4);
              // Saca el que ha recibido el gol
              turno = quien === 1 ? 2 : 1;
              if (goles[1] >= meta) acabar(true); else if (goles[2] >= meta) acabar(false);
              return;
            }
          }
          if (quietas(fs)) {
            moviendo = false; turno = turno === 1 ? 2 : 1;
            if (tiros >= MAX_TIROS && turno === 1) { acabar(goles[1] > goles[2]); return; }
            if (turno === 2) pensando = 0.8;
          }
        } else if (turno === 2) { pensando -= dt; if (pensando <= 0) { const t = iaChapas(fs, n); lanzar(t.i, t.vx, t.vy); } }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#4e7a2a"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "chapas/chp_fondo", 180, 360, 720);
        // Rayas del campo encima (para que siempre cuadren con la física)
        c.fillStyle = "rgba(78,122,42,0.55)"; c.fillRect(CAMPO.x0, CAMPO.y0, CAMPO.x1 - CAMPO.x0, CAMPO.y1 - CAMPO.y0);
        for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)"; c.fillRect(CAMPO.x0, CAMPO.y0 + k * 62.5, CAMPO.x1 - CAMPO.x0, 62.5); }
        c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = 3; c.strokeRect(CAMPO.x0, CAMPO.y0, CAMPO.x1 - CAMPO.x0, CAMPO.y1 - CAMPO.y0);
        c.beginPath(); c.moveTo(CAMPO.x0, 360); c.lineTo(CAMPO.x1, 360); c.stroke(); c.beginPath(); c.arc(180, 360, 46, 0, Math.PI * 2); c.stroke();
        for (const y of [CAMPO.y0, CAMPO.y1]) { const s = y === CAMPO.y0 ? 1 : -1; c.strokeRect(180 - 80, s > 0 ? y : y - 70, 160, 70); }
        // Porterías con red
        for (const [y, s] of [[CAMPO.y0, -1], [CAMPO.y1, 1]] as [number, number][]) {
          c.fillStyle = "rgba(242,227,194,0.5)"; c.fillRect(180 - PORTERIA / 2, s < 0 ? y - 26 : y, PORTERIA, 26);
          c.strokeStyle = "rgba(29,20,16,0.35)"; c.lineWidth = 1; for (let x = 180 - PORTERIA / 2; x <= 180 + PORTERIA / 2; x += 10) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + s * 26); c.stroke(); }
          c.strokeStyle = PAPEL; c.lineWidth = 5; c.beginPath(); c.moveTo(180 - PORTERIA / 2, y); c.lineTo(180 - PORTERIA / 2, y + s * 26); c.lineTo(180 + PORTERIA / 2, y + s * 26); c.lineTo(180 + PORTERIA / 2, y); c.stroke();
        }
        const puedo = turno === 1 && !moviendo && celebra <= 0 && !acabado;
        fs.forEach((f, i) => {
          c.beginPath(); c.ellipse(f.x + 3, f.y + 4, f.r, f.r * 0.85, 0, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.3)"; c.fill();
          if (f.equipo === 0) sprite(c, "chapas/chp_balon", f.x, f.y, f.r * 2.3, { giro: giros[i] });
          else {
            if (puedo && f.equipo === 1) { c.beginPath(); c.arc(f.x, f.y, f.r + 5 + Math.sin(reloj * 5) * 1.5, 0, Math.PI * 2); c.strokeStyle = i === elegida ? MOSTAZA : "rgba(232,179,58,0.5)"; c.lineWidth = 3; c.stroke(); }
            sprite(c, f.equipo === 1 ? "chapas/chp_roja" : "chapas/chp_azul", f.x, f.y, f.r * 2.2, { giro: giros[i] * 0.2 });
          }
        });
        if (elegida >= 0 && tiron) {
          const f = fs[elegida], dx = f.x - tiron.x, dy = f.y - tiron.y, L = Math.min(150, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
          c.strokeStyle = `rgba(232,179,58,0.9)`; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + Math.cos(a) * L * 1.2, f.y + Math.sin(a) * L * 1.2); c.stroke();
          c.fillStyle = MOSTAZA; c.beginPath(); c.moveTo(f.x + Math.cos(a) * (L * 1.2 + 12), f.y + Math.sin(a) * (L * 1.2 + 12)); c.lineTo(f.x + Math.cos(a + 2.6) * 12 + Math.cos(a) * L * 1.2, f.y + Math.sin(a + 2.6) * 12 + Math.sin(a) * L * 1.2); c.lineTo(f.x + Math.cos(a - 2.6) * 12 + Math.cos(a) * L * 1.2, f.y + Math.sin(a - 2.6) * 12 + Math.sin(a) * L * 1.2); c.fill();
        }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, celebra > 0 ? textoGol : turno === 1 ? (moviendo ? "…" : "Te toca: lanza una chapa roja") : "Juega la máquina…", `${goles[1]} - ${goles[2]}`, `gana con ${meta}`, { txt: `${Math.max(0, MAX_TIROS - tiros)} tiros`, color: MOSTAZA });
        if (celebra > 0) { panel(c, ancho / 2 - 130, alto / 2 - 36, 260, 72, PAPEL, 16); letras(c, textoGol, ancho / 2, alto / 2, 30, textoGol.startsWith("¡") ? ROJO : TINTA); }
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
          if (turno !== 1 || moviendo || celebra > 0 || acabado) return;
          const wx = mundo.x(x), wy = mundo.y(y);
          elegida = fs.findIndex((f) => f.equipo === 1 && Math.hypot(f.x - wx, f.y - wy) < f.r + 16);
          if (elegida >= 0) { tiron = { x: wx, y: wy }; ctx.sonar("toque"); }
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (elegida >= 0) tiron = { x: mundo.x(x), y: mundo.y(y) }; },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (elegida >= 0 && tiron) {
            const f = fs[elegida], dx = f.x - tiron.x, dy = f.y - tiron.y, L = Math.min(150, Math.hypot(dx, dy));
            if (L > 12) lanzar(elegida, (dx / Math.hypot(dx, dy)) * (L / 150) * tirada, (dy / Math.hypot(dx, dy)) * (L / 150) * tirada);
          }
          elegida = -1; tiron = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Ganaste ${goles[1]} a ${goles[2]}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: goles[1] === goles[2] ? "¡Empate!" : "Ganó la máquina", lineas: [`${goles[1]} a ${goles[2]}`, "Tapa tu portería con una chapa"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
