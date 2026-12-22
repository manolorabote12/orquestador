// Asteroides con el estilo común de los años 30: un cohete retro (RunPod) entre meteoritos que se parten en
// trozos; mantén el dedo para girar hacia él y acelerar, dispara solo, el espacio da la vuelta por los bordes,
// llama del motor, explosiones y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { TAM_ROCA, envolver, nivelAsteroides, partir, puntosRoca, type Roca } from "./lote12-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarAsteroides(): void { precargar(["asteroides/as_fondo", "asteroides/as_mapa", "asteroides/as_cohete", "asteroides/as_roca"]); }
const datos = progreso("pp-asteroides");

export const juegoAsteroides: DefJuego = {
  id: "pp-asteroides", titulo: "Asteroides", descripcion: "Mantén el dedo donde quieras ir: el cohete gira y acelera hacia allí y dispara solo. Parte todos los meteoritos.",
  imagen: "arte/asteroides/as_cohete.webp", color: "#3f5f97",
  crear(lienzo, base) {
    precargarAsteroides();
    return arrancar(lienzo, "pp-asteroides", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "asteroides/as_mapa", titulo: "Asteroides" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, rocas: Roca[] = [], balas: { x: number; y: number; vx: number; vy: number; vida: number }[] = [];
      let sx = 180, sy = 400, svx = 0, svy = 0, ang = -Math.PI / 2, dedo: { x: number; y: number } | null = null, cad = 0, vidas = 3, puntos = 0, invencible = 0, tiempo = 0;
      let tFin = 0, ganado = false, acabado = false, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      const estrellasCielo = Array.from({ length: 50 }, (_, i) => ({ x: (i * 97) % 360, y: 90 + ((i * 173) % 550), r: (i % 3) + 1 }));

      const empezar = (m: number) => {
        n = m; rocas = nivelAsteroides(m); balas = []; sx = 180; sy = 400; svx = 0; svy = 0; ang = -Math.PI / 2; dedo = null; vidas = 3; puntos = 0; invencible = 1.5; tiempo = 0;
        ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("motor");
      };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 800);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo += dt; invencible = Math.max(0, invencible - dt);
        if (dedo) {
          const objetivo = Math.atan2(dedo.y - sy, dedo.x - sx);
          let d = objetivo - ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          ang += Math.max(-6 * dt, Math.min(6 * dt, d));
          if (Math.hypot(dedo.x - sx, dedo.y - sy) > 30) { svx += Math.cos(ang) * 320 * dt; svy += Math.sin(ang) * 320 * dt; if (Math.random() < 0.6) fx.estallido(sx - Math.cos(ang) * 22, sy - Math.sin(ang) * 22, Math.random() < 0.5 ? MOSTAZA : ROJO, 1, 0.3); }
        }
        const v = Math.hypot(svx, svy); if (v > 260) { svx *= 260 / v; svy *= 260 / v; }
        svx *= 1 - dt * 0.6; svy *= 1 - dt * 0.6;
        sx += svx * dt; sy += svy * dt;
        const nave = { x: sx, y: sy }; envolver(nave); sx = nave.x; sy = nave.y;
        cad -= dt;
        if (cad <= 0) { cad = 0.26; balas.push({ x: sx + Math.cos(ang) * 24, y: sy + Math.sin(ang) * 24, vx: Math.cos(ang) * 480 + svx, vy: Math.sin(ang) * 480 + svy, vida: 0.9 }); ctx.sonar("tajo"); }
        for (const b of balas) { b.x += b.vx * dt; b.y += b.vy * dt; b.vida -= dt; envolver(b); }
        for (const r of rocas) { r.x += r.vx * dt; r.y += r.vy * dt; r.ang += r.giro * dt; envolver(r); }
        const nuevas: Roca[] = [];
        for (const b of balas) {
          if (b.vida <= 0) continue;
          for (const r of rocas) {
            if (r.r <= 0 || Math.hypot(b.x - r.x, b.y - r.y) > TAM_ROCA[r.r]) continue;
            b.vida = 0; puntos += puntosRoca(r.r);
            fx.estallido(r.x, r.y, "#a89a88", 6 + r.r * 4, 0.6 + r.r * 0.2); fx.humo(r.x, r.y, r.r * 2);
            if (r.r >= 2) temblor.sacudir(r.r, 0.12);
            ctx.sonar(r.r === 3 ? "explosion" : "golpe");
            fx.numero(r.x, r.y - 10, `+${puntosRoca(r.r)}`, MOSTAZA, 16);
            nuevas.push(...partir(r)); r.r = 0; break;
          }
        }
        rocas = rocas.filter((r) => r.r > 0).concat(nuevas);
        balas = balas.filter((b) => b.vida > 0);
        if (invencible <= 0) for (const r of rocas) if (Math.hypot(r.x - sx, r.y - sy) < TAM_ROCA[r.r] + 12) {
          vidas--; invencible = 2; temblor.sacudir(9, 0.4); ctx.vibrar("error"); ctx.sonar("explosion"); fx.estallido(sx, sy, MOSTAZA, 24, 1.3); fx.humo(sx, sy, 8);
          sx = 180; sy = 400; svx = 0; svy = 0;
          if (vidas <= 0) acabar(false);
          break;
        }
        if (!rocas.length) acabar(true);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#14203a"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "asteroides/as_fondo", 180, 320, 700, { alfa: 0.85 });
        for (const e of estrellasCielo) { c.globalAlpha = 0.4 + Math.sin(reloj * 2 + e.x) * 0.3; c.fillStyle = PAPEL; c.fillRect(e.x, e.y, e.r, e.r); }
        c.globalAlpha = 1;
        for (const r of rocas) { c.save(); c.translate(r.x, r.y); c.rotate(r.ang); sprite(c, "asteroides/as_roca", 0, 0, TAM_ROCA[r.r] * 2.3); c.restore(); }
        for (const b of balas) { c.beginPath(); c.arc(b.x, b.y, 3.5, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke(); }
        if (!acabado || ganado) {
          const parpadeo = invencible > 0 && Math.floor(reloj * 12) % 2 === 0;
          if (dedo && Math.hypot(dedo.x - sx, dedo.y - sy) > 30) { c.save(); c.translate(sx, sy); c.rotate(ang); c.beginPath(); c.moveTo(-18, -6); c.lineTo(-30 - Math.random() * 12, 0); c.lineTo(-18, 6); c.fillStyle = MOSTAZA; c.fill(); c.restore(); }
          if (!parpadeo) sprite(c, "asteroides/as_cohete", sx, sy, 46, { giro: ang + Math.PI / 2 });
        }
        if (dedo) { c.beginPath(); c.arc(dedo.x, dedo.y, 14 + Math.sin(reloj * 8) * 2, 0, Math.PI * 2); c.strokeStyle = "rgba(242,227,194,0.5)"; c.lineWidth = 2; c.stroke(); }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Quedan ${rocas.length} meteoritos`, String(puntos), "puntos", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        if (tiempo < 3.5) letras(c, "Mantén el dedo donde quieras ir", ancho / 2, alto - 30, 15, PAPEL);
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
          dedo = { x: mundo.x(x), y: mundo.y(y) };
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (dedo) dedo = { x: mundo.x(x), y: mundo.y(y) }; },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${puntos} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Cohete perdido!", lineas: ["Frena soltando el dedo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
