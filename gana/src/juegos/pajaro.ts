// Pájaro saltarín con el estilo común de los años 30: gorrión de goma original, chimeneas de ladrillo como puertas,
// colinas con paralaje, plumas al aletear, 3 vidas (reapareces con escudo un momento) y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ANCHO, PAJARO_R, PAJARO_X, SUELO, aletear, centroPuerta, estrellasArcade, nivelPajaro, pasoPajaro, type Pajaro } from "./arcade-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarPajaro(): void { precargar(["pajaro/pj_fondo", "pajaro/pj_mapa", "pajaro/pj_pajaro"]); }
const datos = progreso("pp-pajaro");

export const juegoPajaro: DefJuego = {
  id: "pp-pajaro", titulo: "Pájaro Saltarín", descripcion: "Toca para aletear y cuela al gorrión entre las chimeneas. Cada nivel, más puertas y más rápido.",
  imagen: "arte/pajaro/pj_pajaro.webp", color: TEAL,
  crear(lienzo, base) {
    precargarPajaro();
    return arrancar(lienzo, "pp-pajaro", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "pajaro/pj_mapa", titulo: "Pájaro Saltarín" });
      const mundo = new Mundo(ANCHO, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Pajaro = nivelPajaro(1), tFin = 0, ganado = false, perdido = false, vidas = 3, escudo = 0, empezado = false, t = 0, cayendo = false;
      let plumas: { x: number; y: number; vx: number; vy: number; g: number; t: number }[] = [], aleteo = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; p = nivelPajaro(k); ganado = false; perdido = false; vidas = 3; escudo = 0; empezado = false; t = 0; cayendo = false; plumas = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };

      const chocar = () => {
        vidas--; temblor.sacudir(12, 0.4); ctx.sonar("choque"); ctx.vibrar("error");
        fx.estallido(PAJARO_X, p.y, PAPEL, 16, 1); for (let k = 0; k < 8; k++) pluma(PAJARO_X, p.y, 1.5);
        if (vidas <= 0) { perdido = true; cayendo = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 1100); return; }
        // Reaparece en el centro del hueco siguiente con escudo 2 s; la puerta del choque desaparece
        fx.numero(ANCHO / 2, 260, `¡Ay! Quedan ${vidas}`, ROJO, 24);
        const q = p.puertas.find((q) => q.x > PAJARO_X - 40);
        if (q) { q.pasada = true; q.x = -200; }
        const sig = p.puertas.find((q) => q.x > PAJARO_X);
        p.y = sig ? centroPuerta(sig, t) : 300; p.vy = 0; escudo = 2;
      };
      const pluma = (x: number, y: number, f = 1) => plumas.push({ x, y, vx: (-60 - Math.random() * 80) * f, vy: (Math.random() - 0.5) * 120 * f, g: Math.random() * 6, t: 0 });

      const actualizar = (dt: number) => {
        t += dt; escudo = Math.max(0, escudo - dt);
        if (cayendo) { p.vy += 1500 * dt; p.y = Math.min(SUELO - PAJARO_R, p.y + p.vy * dt); return; }
        const r = pasoPajaro(p, dt, t, escudo > 0);
        if (r === "chocar") chocar();
        if (r === "pasar") {
          ctx.sonar("moneda"); fx.numero(PAJARO_X + 30, p.y - 30, `${p.pasadas}/${p.objetivo}`, MOSTAZA, 18);
          if (p.pasadas >= p.objetivo && !ganado) {
            ganado = true;
            superado(g, n, estrellasArcade(vidas, [2, 3])); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
            ctx.sonar("combo");
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ANCHO / 2, 220, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 600);
          }
        }
      };

      /** Chimenea de ladrillo con sombrero de tinta: la de arriba boca abajo. */
      const chimenea = (c: CanvasRenderingContext2D, x: number, y0: number, y1: number, arriba: boolean) => {
        const w = 64, h = y1 - y0;
        if (h <= 0) return;
        c.fillStyle = TINTA; c.fillRect(x - w / 2 + 3, y0 + 4, w, h);
        c.fillStyle = "#b5543a"; c.fillRect(x - w / 2, y0, w, h);
        c.strokeStyle = "rgba(29,20,16,0.35)"; c.lineWidth = 1.5;
        for (let yy = y0, f = 0; yy < y1; yy += 14, f++) { c.beginPath(); c.moveTo(x - w / 2, yy); c.lineTo(x + w / 2, yy); c.stroke(); for (let xx = x - w / 2 + (f % 2 ? 12 : 24); xx < x + w / 2; xx += 24) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, Math.min(y1, yy + 14)); c.stroke(); } }
        c.fillStyle = "rgba(255,255,255,0.18)"; c.fillRect(x - w / 2 + 5, y0, 6, h);
        c.lineWidth = 3; c.strokeStyle = TINTA; c.strokeRect(x - w / 2, y0, w, h);
        const by = arriba ? y1 - 18 : y0; // remate
        c.fillStyle = TINTA; c.fillRect(x - w / 2 - 6 + 3, by + 3, w + 12, 18);
        c.fillStyle = "#8a3a28"; c.fillRect(x - w / 2 - 6, by, w + 12, 18); c.strokeRect(x - w / 2 - 6, by, w + 12, 18);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && empezado && !ganado && !(perdido && !cayendo)) actualizar(dt);
        else if (!empezado) p.y = 300 + Math.sin(reloj * 4) * 10;
        // Fondo con paralaje lento
        const f = arte("pajaro/pj_fondo");
        if (f) {
          const k = alto / f.naturalHeight, w = f.naturalWidth * k, off = (p.recorrido * 0.2) % w;
          for (let x = -off; x < ancho; x += w) c.drawImage(f, x, 0, w, alto);
        } else { c.fillStyle = "#9fd3d6"; c.fillRect(0, 0, ancho, alto); }
        mundo.ajustar(ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        for (const q of p.puertas) {
          const cy = centroPuerta(q, t);
          chimenea(c, q.x, -100, cy - q.alto / 2, true);
          chimenea(c, q.x, cy + q.alto / 2, SUELO, false);
        }
        // Suelo que corre
        c.fillStyle = "#7a9a3a"; c.fillRect(-100, SUELO, ANCHO + 200, 200);
        c.fillStyle = TINTA; c.fillRect(-100, SUELO, ANCHO + 200, 4);
        c.fillStyle = "#5f7e2a"; for (let x = -(p.recorrido % 30); x < ANCHO + 30; x += 30) c.fillRect(x, SUELO + 10, 14, 6);
        // Plumas
        for (const q of plumas) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 120 * dt; q.g += dt * 4; c.save(); c.translate(q.x, q.y); c.rotate(q.g); c.globalAlpha = Math.max(0, 1 - q.t); c.fillStyle = PAPEL; c.beginPath(); c.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = TINTA; c.lineWidth = 1; c.stroke(); c.restore(); }
        plumas = plumas.filter((q) => q.t < 1);
        // Gorrión: se inclina con la velocidad y se estira al aletear
        aleteo = Math.max(0, aleteo - dt * 5);
        const giro = Math.max(-0.5, Math.min(1.2, p.vy / 600));
        if (escudo > 0 && Math.floor(reloj * 12) % 2) c.globalAlpha = 0.4;
        if (escudo > 0) { c.beginPath(); c.arc(PAJARO_X, p.y, PAJARO_R + 10, 0, Math.PI * 2); c.strokeStyle = MOSTAZA; c.lineWidth = 3; c.stroke(); }
        if (!sprite(c, "pajaro/pj_pajaro", PAJARO_X, p.y, PAJARO_R * 3.4, { giro, estirar: 1 + aleteo * 0.15 })) { c.beginPath(); c.arc(PAJARO_X, p.y, PAJARO_R, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); }
        c.globalAlpha = 1;
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Pasa ${p.objetivo} chimeneas`, `${p.pasadas}/${p.objetivo}`, "pasadas", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, p.pasadas / p.objetivo, TEAL);
        if (!empezado) letras(c, "Toca para aletear", ancho / 2, alto * 0.62, 24, PAPEL);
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
          if (ganado || perdido) return;
          if (!empezado) { empezado = true; p.vy = 0; }
          aletear(p); aleteo = 1; ctx.sonar("toque"); pluma(PAJARO_X - 10, p.y + 6);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasArcade(vidas, [2, 3]), lineas: [vidas === 3 ? "Sin un rasguño" : `Te quedaban ${vidas} ${vidas === 1 ? "vida" : "vidas"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Plaf!", lineas: [`${p.pasadas} de ${p.objetivo} chimeneas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
