// Tira Latas con el estilo común de los años 30: caseta de feria, pirámides de latas (RunPod) en el estante,
// desliza hacia arriba para lanzar la bola (dirección y fuerza), la bola se aleja haciéndose pequeña, las latas
// saltan y se derrumban con física sencilla; tiros contados y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ESTANTE, LATA, golpeBola, latasEnPie, nivelLatas, pasoLatas, type Lata } from "./lote12-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarLatas(): void { precargar(["latas/tl_fondo", "latas/tl_mapa", "latas/tl_lata", "latas/tl_bola"]); }
const datos = progreso("pp-latas");

export const juegoLatas: DefJuego = {
  id: "pp-latas", titulo: "Tira Latas", descripcion: "Desliza hacia arriba para lanzar la bola. Apunta a la base de la pirámide y tira todas las latas con los tiros que tienes.",
  imagen: "arte/latas/tl_lata.webp", color: ROJO,
  crear(lienzo, base) {
    precargarLatas();
    return arrancar(lienzo, "pp-latas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "latas/tl_mapa", titulo: "Tira Latas" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, latas: Lata[] = [], tiros = 0, usados = 0, bola: { x0: number; y0: number; x1: number; y1: number; t: number; vx: number; fallo: boolean } | null = null;
      let dedo: { x: number; y: number; t: number } | null = null, espera = 0, tFin = 0, ganado = false, acabado = false, rachaPrevia = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, apunta: { x: number; y: number } | null = null;

      const empezar = (m: number) => {
        n = m; const nv = nivelLatas(m); latas = nv.latas; tiros = nv.tiros; usados = 0; bola = null; espera = 0; ganado = false; acabado = false; apunta = null;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (tiros - usados >= 2 ? 3 : tiros - usados >= 1 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 500);
      };
      const lanzar = (dx: number, dy: number) => {
        if (bola || acabado || usados >= tiros || dy > -40) return;
        const x1 = Math.max(30, Math.min(330, 180 + dx * 1.1)), y1 = Math.max(220, Math.min(ESTANTE.y + 10, 600 + dy * 1.25));
        bola = { x0: 180, y0: 590, x1, y1, t: 0, vx: dx * 2, fallo: false }; usados++; ctx.sonar("tajo"); rachaPrevia = latasEnPie(latas);
      };

      const actualizar = (dt: number) => {
        if (bola) {
          bola.t += dt * 2.2;
          if (bola.t >= 1 && !bola.fallo) {
            const toca = golpeBola(latas, bola.x1, bola.y1, bola.vx, -600, 12);
            if (toca) { temblor.sacudir(5, 0.2); ctx.sonar("choque"); ctx.vibrar("suave"); fx.estallido(bola.x1, bola.y1, PAPEL, 10, 0.7); bola = null; espera = 1.6; }
            else bola.fallo = true;
          }
          if (bola && bola.fallo && bola.t > 1.6) { bola = null; espera = 0.4; ctx.sonar("toque"); }
        }
        const antes = latas.filter((l) => l.despierta).length;
        pasoLatas(latas, dt);
        const ahora = latas.filter((l) => l.despierta).length;
        if (ahora > antes) { ctx.sonar("golpe"); for (const l of latas) if (l.despierta && Math.random() < 0.15) fx.estallido(l.x, l.y, ROJO, 2, 0.4); }
        if (espera > 0) {
          espera -= dt;
          if (espera <= 0) {
            const caidas = rachaPrevia - latasEnPie(latas);
            if (caidas >= 3) fx.numero(180, 240, caidas >= latas.length ? "¡PLENO!" : `¡${caidas} de golpe!`, MOSTAZA, 28);
            if (latasEnPie(latas) === 0) acabar(true);
            else if (usados >= tiros) acabar(false);
          }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#6b4226"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "latas/tl_fondo", 180, 320, 700);
        // Estante
        c.fillStyle = TINTA; c.fillRect(ESTANTE.x0 - 4, ESTANTE.y - 2, ESTANTE.x1 - ESTANTE.x0 + 8, 20);
        c.fillStyle = "#a8743f"; c.fillRect(ESTANTE.x0, ESTANTE.y, ESTANTE.x1 - ESTANTE.x0, 14);
        c.fillStyle = "rgba(255,255,255,0.15)"; c.fillRect(ESTANTE.x0, ESTANTE.y, ESTANTE.x1 - ESTANTE.x0, 3);
        for (const l of latas) {
          if (l.y > 700) continue;
          c.save(); c.translate(l.x, l.y); c.rotate(l.ang);
          if (!sprite(c, "latas/tl_lata", 0, 0, LATA.h * 1.05)) { c.fillStyle = ROJO; c.fillRect(-LATA.w / 2, -LATA.h / 2, LATA.w, LATA.h); }
          c.restore();
        }
        // Mira mientras se arrastra
        if (apunta && !bola) { c.setLineDash([6, 8]); c.beginPath(); c.moveTo(180, 580); c.quadraticCurveTo(180 + (apunta.x - 180) * 0.5, apunta.y - 80, apunta.x, apunta.y); c.strokeStyle = "rgba(242,227,194,0.7)"; c.lineWidth = 3; c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(apunta.x, apunta.y, 12, 0, Math.PI * 2); c.strokeStyle = MOSTAZA; c.stroke(); }
        if (bola) {
          const t = Math.min(bola.t, 1.6), k = Math.min(1, t), x = bola.x0 + (bola.x1 - bola.x0) * k + (t > 1 ? bola.vx * (t - 1) * 0.3 : 0);
          const y = bola.y0 + (bola.y1 - bola.y0) * k - Math.sin(k * Math.PI) * 90 + (t > 1 ? (t - 1) * (t - 1) * 900 : 0), tam = 40 - 18 * k;
          sprite(c, "latas/tl_bola", x, y, tam, { giro: bola.t * 12, alfa: t > 1 ? Math.max(0, 1.6 - t) * 1.6 : 1 });
        } else if (!acabado && usados < tiros) sprite(c, "latas/tl_bola", 180, 590 + Math.sin(reloj * 3) * 3, 40);
        // Bolas que quedan
        for (let k = 0; k < tiros - usados - (bola || acabado ? 0 : 1); k++) sprite(c, "latas/tl_bola", 30 + k * 26, 612, 22);
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${latas.length} latas · ${tiros} bolas`, String(latas.length - latasEnPie(latas)), "derribadas", { txt: `● ${tiros - usados}`, color: MOSTAZA });
        if (usados === 0 && !apunta) letras(c, "Desliza hacia arriba para lanzar", ancho / 2, alto - 30, 15, PAPEL);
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
          dedo = { x: mundo.x(x), y: mundo.y(y), t: reloj };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo || bola) return;
          const dx = mundo.x(x) - dedo.x, dy = mundo.y(y) - dedo.y;
          apunta = dy < -20 ? { x: Math.max(30, Math.min(330, 180 + dx * 1.1)), y: Math.max(220, Math.min(ESTANTE.y + 10, 600 + dy * 1.25)) } : null;
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (!dedo) return;
          lanzar(mundo.x(x) - dedo.x, mundo.y(y) - dedo.y); dedo = null; apunta = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Todas abajo con ${usados} bolas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Sin bolas!", lineas: [`Quedan ${latasEnPie(latas)} latas en pie`, "Apunta a la fila de abajo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
