// Lluvia de Monedas con el estilo común de los años 30: mueve el cofre, coge monedas y estrellas, esquiva las bombas.
// Racha de cogidas seguidas = multiplicador; 3 vidas; cada vez llueve más rápido.

import { arrancar, fondo, type DefJuego } from "./marco";
import { Efectos, MOSTAZA, PAPEL, ROJO, TINTA, letras, sprite, tarjetaFin, type Zona } from "./estilo";

interface Cosa { x: number; y: number; v: number; tipo: "moneda" | "estrella" | "bomba"; giro: number }

export const juegoLluvia: DefJuego = {
  id: "pp-monedas", titulo: "Lluvia de Monedas", descripcion: "Mueve el cofre, coge monedas y estrellas y esquiva las bombas.",
  imagen: "arte/cofre/celebrando.webp", color: MOSTAZA,
  crear(lienzo, base) {
    return arrancar(lienzo, "pp-monedas", base.toque, (ctx) => {
      let cx = ctx.ancho / 2, objetivo = cx, cosas: Cosa[] = [], fx = new Efectos();
      let puntos = 0, vidas = 3, t = 0, siguiente = 0, fin = false, tFin = 0, racha = 0, record = false, golpe = 0;
      let zonaOtra: Zona | null = null;
      const reiniciar = () => { puntos = 0; vidas = 3; cosas = []; t = 0; fin = false; tFin = 0; racha = 0; fx = new Efectos(); ctx.sonar("toque"); };
      const mult = () => 1 + Math.min(4, Math.floor(racha / 10));

      const bomba = (c: CanvasRenderingContext2D, x: number, y: number, giro: number) => {
        c.save(); c.translate(x, y); c.rotate(Math.sin(giro) * 0.3);
        c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
        c.beginPath(); c.arc(-6, -6, 5, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.5)"; c.fill();
        c.fillStyle = "#6b4428"; c.fillRect(-3, -25, 6, 9);
        c.fillStyle = Math.floor(giro * 6) % 2 ? MOSTAZA : ROJO; c.beginPath(); c.arc(0, -28, 5, 0, Math.PI * 2); c.fill();
        c.restore();
      };

      return {
        tocar(x, y) {
          if (fin) { if (tFin > 0.6 && (!zonaOtra || (x >= zonaOtra.x && x <= zonaOtra.x + zonaOtra.w && y >= zonaOtra.y && y <= zonaOtra.y + zonaOtra.h))) reiniciar(); return; }
          objetivo = x;
        },
        mover(x) { objetivo = x; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          t += dt;
          const velocidad = 1 + Math.min(2.2, t / 40);
          fondo(ctx);
          if (!fin) {
            siguiente -= dt;
            if (siguiente <= 0) {
              const r = Math.random();
              const tipo: Cosa["tipo"] = r < 0.18 + Math.min(0.12, t / 300) ? "bomba" : r < 0.3 ? "estrella" : "moneda";
              cosas.push({ x: 24 + Math.random() * (ancho - 48), y: -30, v: (150 + Math.random() * 90) * velocidad, tipo, giro: Math.random() * 6 });
              siguiente = Math.max(0.28, 0.85 / velocidad);
            }
          }
          cx += (objetivo - cx) * Math.min(1, dt * 14);
          const tc = Math.min(110, ancho * 0.26), cy = alto - tc * 1.05;
          golpe = Math.max(0, golpe - dt);
          for (const k of cosas) {
            k.y += k.v * dt; k.giro += dt * 4;
            const cerca = Math.abs(k.x - cx) < tc * 0.48 && k.y > cy + tc * 0.1 && k.y < cy + tc * 0.6;
            if (!cerca || fin) continue;
            k.y = alto + 100;
            if (k.tipo === "bomba") {
              vidas--; racha = 0; golpe = 0.4; ctx.sonar("explosion"); ctx.vibrar("error"); fx.humo(k.x, cy + 20, 8); fx.estallido(k.x, cy + 20, TINTA, 14);
              if (vidas <= 0) { fin = true; record = ctx.guardarMejor(puntos); ctx.sonar(record ? "victoria" : "derrota"); }
            } else {
              racha++;
              const p = (k.tipo === "estrella" ? 5 : 1) * mult();
              puntos += p;
              ctx.sonar(k.tipo === "estrella" ? "combo" : "moneda"); ctx.vibrar("suave");
              fx.estallido(k.x, cy + 10, k.tipo === "estrella" ? PAPEL : MOSTAZA, k.tipo === "estrella" ? 12 : 6);
              fx.numero(k.x, cy - 10, `+${p}`, MOSTAZA, 18);
              if (racha % 10 === 0) fx.numero(ancho / 2, alto * 0.35, `¡Racha x${mult()}!`, MOSTAZA, 30);
            }
          }
          cosas = cosas.filter((k) => k.y < alto + 40);
          for (const k of cosas) {
            if (k.tipo === "bomba") bomba(c, k.x, k.y, k.giro);
            else if (k.tipo === "estrella") { if (!sprite(c, "comun/estrella", k.x, k.y, 40, { giro: k.giro })) letras(c, "★", k.x, k.y, 30, MOSTAZA); }
            else { c.save(); c.translate(k.x, k.y); c.scale(Math.abs(Math.cos(k.giro)) * 0.7 + 0.3, 1); if (!sprite(c, "moneda", 0, 0, 36)) letras(c, "$", 0, 0, 24, MOSTAZA); c.restore(); }
          }
          const sacude = golpe > 0 ? Math.sin(t * 60) * 6 : 0;
          if (!sprite(c, golpe > 0 ? "cofre/triste" : racha >= 10 ? "cofre/celebrando" : "cofre/hola", cx + sacude, cy + tc / 2, tc, { estirar: 1 + Math.sin(t * 9) * 0.03 })) {
            c.fillStyle = "#a8743f"; c.fillRect(cx - tc / 2, cy, tc, tc * 0.7);
          }
          fx.dibujar(c, dt);
          // Marcador común
          letras(c, String(puntos), 16, 40, 32, PAPEL, "left");
          letras(c, `Récord ${Math.max(ctx.mejor(), puntos)}`, 16, 70, 14, MOSTAZA, "left");
          letras(c, "♥".repeat(Math.max(0, vidas)) + "♡".repeat(Math.max(0, 3 - vidas)), ancho - 16, 42, 26, ROJO, "right");
          if (mult() > 1) letras(c, `x${mult()}`, ancho - 16, 72, 18, MOSTAZA, "right");
          if (t < 3 && !fin) letras(c, "Arrastra para mover el cofre", ancho / 2, alto * 0.45, 20, PAPEL);
          if (fin) {
            tFin += dt;
            zonaOtra = tarjetaFin(c, ancho, alto, tFin, { titulo: record ? "¡Récord!" : "¡Bum!", record, boton: "Jugar otra", lineas: [`${puntos} puntos`] }).otra;
          }
        },
      };
    });
  },
};
