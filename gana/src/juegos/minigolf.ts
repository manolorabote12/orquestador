// Minigolf con el estilo común de los años 30: feria, campos con formas, muros de madera, topes que rebotan,
// banderita que ondea, tiro de tirachinas (arrastra hacia atrás y suelta), par por hoyo y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { RADIO_GOLF, estrellasGolf, nivelGolf, pasoGolf, type BolaGolf, type Hoyo } from "./lote5-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarMinigolf(): void { precargar(["minigolf/mg_fondo", "minigolf/mg_mapa"]); }
const datos = progreso("pp-minigolf");
const MAX_TIRO = 950;

export const juegoMinigolf: DefJuego = {
  id: "pp-minigolf", titulo: "Minigolf", descripcion: "Arrastra hacia atrás para apuntar y suelta para golpear. Mete la bola en el hoyo con los menos golpes posibles.",
  imagen: "arte/minigolf/mg_fondo.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarMinigolf();
    return arrancar(lienzo, "pp-minigolf", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "minigolf/mg_mapa", titulo: "Minigolf" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, h: Hoyo = nivelGolf(1), b: BolaGolf = { x: 0, y: 0, vx: 0, vy: 0 }, golpes = 0, tFin = 0, ganado = false, perdido = false, cayendo = -1;
      let apunta: { sx: number; sy: number; x: number; y: number } | null = null, rastro: { x: number; y: number }[] = [], tope: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; h = nivelGolf(k); b = { x: h.salida[0], y: h.salida[1], vx: 0, vy: 0 }; golpes = 0; ganado = false; perdido = false; cayendo = -1; apunta = null; rastro = [];
        tope = h.topes.map(() => 0); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const quieta = () => Math.hypot(b.vx, b.vy) < 4;
      const tiro = (): [number, number] | null => {
        if (!apunta) return null;
        const dx = apunta.sx - apunta.x, dy = apunta.sy - apunta.y, d = Math.hypot(dx, dy); // tirachinas: al revés de lo que arrastras
        if (d < 12) return null;
        const f = Math.min(1, d / 170) * MAX_TIRO;
        return [(dx / d) * f, (dy / d) * f];
      };

      const actualizar = (dt: number) => {
        if (cayendo >= 0) { cayendo += dt; return; }
        if (quieta()) return;
        const antes = h.topes.map(([x, y, r]) => Math.hypot(b.x - x, b.y - y) < r + RADIO_GOLF + 2);
        const r = pasoGolf(h, b, dt);
        h.topes.forEach(([x, y, rr], i) => { if (!antes[i] && Math.hypot(b.x - x, b.y - y) < rr + RADIO_GOLF + 2) { tope[i] = 1; ctx.sonar("golpe"); fx.estallido(b.x, b.y, ROJO, 6, 0.6); } });
        if (r.rebotes) { ctx.sonar("toque"); temblor.sacudir(2, 0.06); }
        rastro.unshift({ x: b.x, y: b.y }); if (rastro.length > 10) rastro.pop();
        if (r.dentro) {
          cayendo = 0; b.vx = 0; b.vy = 0; b.x = h.hoyo[0]; b.y = h.hoyo[1];
          ganado = true; ctx.sonar("combo"); ctx.vibrar("exito");
          fx.estallido(h.hoyo[0], h.hoyo[1], MOSTAZA, 24, 1.3);
          const txt = golpes === 1 ? "¡Hoyo en uno!" : golpes <= h.par - 1 ? "¡Birdie!" : golpes === h.par ? "¡Par!" : "¡Dentro!";
          fx.numero(h.hoyo[0], h.hoyo[1] - 40, txt, MOSTAZA, golpes === 1 ? 30 : 24);
          superado(g, n, estrellasGolf(golpes, h.par)); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1200);
        } else if (r.parada && golpes >= h.par + 4 && !perdido) {
          perdido = true; ctx.sonar("derrota");
          setTimeout(() => { modo = "fin"; tFin = 0; }, 700);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "minigolf/mg_fondo", 0.2);
        mundo.ajustar(ancho, alto, 80);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Césped con franjas dentro del campo
        c.save(); c.beginPath(); h.poligono.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
        c.fillStyle = "#7fae4a"; c.fill(); c.clip();
        for (let y = 60; y < 620; y += 40) { c.fillStyle = "rgba(255,255,255,0.07)"; c.fillRect(0, y, 360, 20); }
        c.restore();
        // Hoyo con bandera que ondea
        const [hx, hy] = h.hoyo;
        c.beginPath(); c.ellipse(hx, hy, 13, 11, 0, 0, Math.PI * 2); c.fillStyle = "#2b1d14"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        c.strokeStyle = TINTA; c.lineWidth = 3; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy - 52); c.stroke();
        c.beginPath(); c.moveTo(hx, hy - 52);
        for (let k = 0; k <= 10; k++) c.lineTo(hx + k * 3, hy - 52 + k * 0.8 + Math.sin(reloj * 6 + k * 0.6) * 2);
        for (let k = 10; k >= 0; k--) c.lineTo(hx + k * 3, hy - 36 + Math.sin(reloj * 6 + k * 0.6) * 2);
        c.closePath(); c.fillStyle = ROJO; c.fill(); c.lineWidth = 2; c.stroke();
        // Muros de madera
        c.lineCap = "round";
        for (const m of h.muros) { c.beginPath(); c.moveTo(m.x1 + 2, m.y1 + 3); c.lineTo(m.x2 + 2, m.y2 + 3); c.lineWidth = 12; c.strokeStyle = TINTA; c.stroke(); }
        for (const m of h.muros) { c.beginPath(); c.moveTo(m.x1, m.y1); c.lineTo(m.x2, m.y2); c.lineWidth = 9; c.strokeStyle = "#a8743f"; c.stroke(); }
        for (const m of h.muros) { c.beginPath(); c.moveTo(m.x1, m.y1 - 2); c.lineTo(m.x2, m.y2 - 2); c.lineWidth = 2; c.strokeStyle = "rgba(255,255,255,0.3)"; c.stroke(); }
        c.lineCap = "butt";
        // Topes: setas rojas y blancas que se aplastan al golpear
        h.topes.forEach(([x, y, r], i) => {
          tope[i] = Math.max(0, tope[i] - dt * 5); const k = 1 + tope[i] * 0.25;
          c.beginPath(); c.arc(x + 2, y + 3, r * k, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
          c.beginPath(); c.arc(x, y, r * k, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
          for (const a of [0, 2.1, 4.2]) { c.beginPath(); c.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.22, 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); }
        });
        // Rastro y bola
        rastro.forEach((q, k) => { c.globalAlpha = 0.3 * (1 - k / 10); c.beginPath(); c.arc(q.x, q.y, RADIO_GOLF * (1 - k / 14), 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); });
        c.globalAlpha = 1;
        const esc = cayendo >= 0 ? Math.max(0, 1 - cayendo * 3) : 1;
        if (esc > 0) {
          c.beginPath(); c.arc(b.x + 2, b.y + 3, RADIO_GOLF * esc, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.4)"; c.fill();
          c.beginPath(); c.arc(b.x, b.y, RADIO_GOLF * esc, 0, Math.PI * 2); c.fillStyle = "#fbf6ea"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        }
        // Puntería: flecha que crece con la fuerza y puntitos de la dirección
        const tr = tiro();
        if (tr && quieta() && !ganado) {
          const f = Math.hypot(tr[0], tr[1]) / MAX_TIRO, dx = tr[0] / (f * MAX_TIRO), dy = tr[1] / (f * MAX_TIRO);
          for (let k = 1; k <= 8; k++) { c.beginPath(); c.arc(b.x + dx * k * 18 * (0.5 + f), b.y + dy * k * 18 * (0.5 + f), 3, 0, Math.PI * 2); c.fillStyle = `rgba(243,227,195,${1 - k / 9})`; c.fill(); }
          const col = f < 0.5 ? "#7a9a3a" : f < 0.8 ? MOSTAZA : ROJO;
          c.beginPath(); c.arc(b.x, b.y, 22, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); c.lineWidth = 5; c.strokeStyle = col; c.stroke();
        }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Hoyo ${n}`, `Par ${h.par}`, String(golpes), "golpes", golpes > h.par ? { txt: `+${golpes - h.par}`, color: ROJO } : undefined);
        if (golpes === 0 && !apunta) letras(c, "Arrastra hacia atrás y suelta", ancho / 2, alto - 24, 15, PAPEL);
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
          if (quieta() && !ganado && !perdido) apunta = { sx: mundo.x(x), sy: mundo.y(y), x: mundo.x(x), y: mundo.y(y) };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (apunta) { apunta.x = mundo.x(x); apunta.y = mundo.y(y); }
        },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          const tr = tiro();
          apunta = null;
          if (!tr || !quieta() || ganado || perdido) return;
          b.vx = tr[0]; b.vy = tr[1]; golpes++; rastro = [];
          ctx.sonar("golpe"); ctx.vibrar("suave"); fx.estallido(b.x, b.y, PAPEL, 6, 0.5);
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: golpes === 1 ? "¡Hoyo en uno!" : `¡Hoyo ${n}!`, estrellas: estrellasGolf(golpes, h.par), lineas: [`${golpes} ${golpes === 1 ? "golpe" : "golpes"} (par ${h.par})`], record: false, boton: "Siguiente hoyo", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Demasiados golpes", lineas: [`El par era ${h.par}: prueba otra vez`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
