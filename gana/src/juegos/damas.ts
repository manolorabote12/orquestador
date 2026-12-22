// Damas contra la máquina con el estilo común de los años 30: terraza de café, tablero de madera, fichas de RunPod,
// toca una ficha y luego dónde va (se marcan sus destinos), captura obligatoria con saltos en cadena animados,
// coronas al llegar al fondo y una máquina más lista nivel a nivel; mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { aplicarDamas, dueno, iaDamas, inicioDamas, movimientosDamas, type MovDamas, type TabDamas } from "./lote11-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarDamas(): void { precargar(["damas/da_fondo", "damas/da_mapa", "damas/da_roja", "damas/da_negra", "damas/da_corona"]); }
const datos = progreso("pp-damas");

export const juegoDamas: DefJuego = {
  id: "pp-damas", titulo: "Damas", descripcion: "Mueve en diagonal y salta sobre las fichas negras para comértelas. Si puedes comer, tienes que hacerlo. ¡Corona en el fondo!",
  imagen: "arte/damas/da_roja.webp", color: ROJO,
  crear(lienzo, base) {
    precargarDamas();
    return arrancar(lienzo, "pp-damas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "damas/da_mapa", titulo: "Damas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: TabDamas = inicioDamas(), turno = 1, elegida = -1, pensando = 0, tFin = 0, ganado = false, jugadas = 0;
      // Animación: la ficha recorre la ruta casilla a casilla
      let anim: { m: MovDamas; v: number; k: number; quien: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, ayuda: MovDamas | null = null;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; t = inicioDamas(); turno = 1; elegida = -1; pensando = 0; ganado = false; jugadas = 0; anim = null; ayuda = null; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas"); };
      const centro = (i: number) => ({ x: tab.x + (i % 8) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / 8) * tab.l + tab.l / 2 });
      const cuenta = (q: number) => t.filter((v) => dueno(v) === q).length;
      const estrellas = () => (cuenta(1) >= 8 ? 3 : cuenta(1) >= 4 ? 2 : 1);

      const fin = (gana: boolean) => {
        turno = 0; ganado = gana;
        if (gana) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(gana ? "victoria" : "derrota"); if (gana) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 800);
      };
      const lanzar = (m: MovDamas, quien: number) => { anim = { m, v: t[m.de], k: 0, quien }; t[m.de] = 0; elegida = -1; ayuda = null; ctx.sonar("toque"); };
      const terminarAnim = () => {
        const { m, v, quien } = anim!; anim = null;
        t[m.de] = v;
        const corona = aplicarDamas(t, m);
        for (const c of m.come) { const p = centro(c); fx.estallido(p.x, p.y, quien === 1 ? MOSTAZA : ROJO, 10, 0.8); }
        if (m.come.length) { ctx.sonar("golpe"); temblor.sacudir(2 + m.come.length * 2, 0.15); if (m.come.length >= 2) { const p = centro(m.a); fx.numero(p.x, p.y - 20, `¡x${m.come.length}!`, MOSTAZA, 26); ctx.sonar("combo"); } }
        if (corona) { const p = centro(m.a); fx.estallido(p.x, p.y, MOSTAZA, 18, 1.2); ctx.sonar("subir"); }
        jugadas++;
        const otro = 3 - quien;
        if (!movimientosDamas(t, otro).length) { fin(quien === 1); return; }
        if (jugadas > 160) { fin(cuenta(1) > cuenta(2)); return; }
        turno = otro; if (turno === 2) pensando = 0.6;
      };

      const pieza = (c: CanvasRenderingContext2D, v: number, x: number, y: number, l: number, alza = 0) => {
        c.beginPath(); c.ellipse(x + 2, y + 4, l * 0.38, l * 0.32, 0, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.35)"; c.fill();
        if (!sprite(c, dueno(v) === 1 ? "damas/da_roja" : "damas/da_negra", x, y - alza, l * 0.84)) { c.beginPath(); c.arc(x, y - alza, l * 0.38, 0, Math.PI * 2); c.fillStyle = dueno(v) === 1 ? ROJO : TINTA; c.fill(); }
        if (v >= 3) sprite(c, "damas/da_corona", x, y - alza - 2, l * 0.5);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "damas/da_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        if (pensando > 0 && !anim) { pensando -= dt; if (pensando <= 0 && turno === 2) { const m = iaDamas(t, n); if (m) lanzar(m, 2); else fin(true); } }
        cabecera(c, ancho, `Nivel ${n}`, turno === 1 ? (movimientosDamas(t, 1)[0]?.come.length ? "¡Tienes que comer!" : "Te toca (rojas)") : turno === 2 ? "Piensa la máquina…" : "Fin", String(cuenta(1)), "tuyas", { txt: `⚫ ${cuenta(2)}`, color: PAPEL });
        const l = Math.floor(Math.min((ancho - 36) / 8, (alto - 96 - 120) / 8));
        tab = { x: (ancho - l * 8) / 2, y: 104 + (alto - 96 - 120 - l * 8) / 2, l };
        panel(c, tab.x - 14, tab.y - 14, l * 8 + 28, l * 8 + 28, "#5a3a22", 12);
        const destinos = turno === 1 && elegida >= 0 ? movimientosDamas(t, 1).filter((m) => m.de === elegida) : [];
        const movibles = turno === 1 && !anim ? new Set(movimientosDamas(t, 1).map((m) => m.de)) : new Set<number>();
        for (let i = 0; i < 64; i++) {
          const x = tab.x + (i % 8) * l, y = tab.y + Math.floor(i / 8) * l, osc = ((i % 8) + Math.floor(i / 8)) % 2 === 1;
          c.fillStyle = osc ? "#7a4e2d" : "#e6cfa0"; c.fillRect(x, y, l, l);
          if (osc) { c.fillStyle = "rgba(255,255,255,0.05)"; c.fillRect(x, y, l, l * 0.3); }
          if (ayuda && (ayuda.de === i || ayuda.a === i)) { c.fillStyle = `rgba(232,179,58,${0.4 + Math.sin(reloj * 6) * 0.2})`; c.fillRect(x, y, l, l); }
          if (destinos.some((m) => m.a === i)) { const p = centro(i); c.beginPath(); c.arc(p.x, p.y, l * 0.16, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
        }
        for (let i = 0; i < 64; i++) {
          if (!t[i]) continue;
          const p = centro(i), sel = i === elegida;
          if (movibles.has(i) && !sel && elegida < 0) { c.beginPath(); c.arc(p.x, p.y, l * 0.46, 0, Math.PI * 2); c.strokeStyle = `rgba(232,179,58,${0.4 + Math.sin(reloj * 4) * 0.3})`; c.lineWidth = 3; c.stroke(); }
          pieza(c, t[i], p.x, p.y, l, sel ? 6 + Math.sin(reloj * 8) * 2 : 0);
        }
        if (anim) {
          anim.k += dt * 7;
          const ruta = [anim.m.de, ...anim.m.ruta], tramo = Math.min(ruta.length - 2, Math.floor(anim.k)), f = Math.min(1, anim.k - tramo);
          const a = centro(ruta[tramo]), b = centro(ruta[tramo + 1]);
          pieza(c, anim.v, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, l, Math.sin(f * Math.PI) * (anim.m.come.length ? 22 : 8));
          if (anim.k >= ruta.length - 1) terminarAnim();
        }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && turno === 1 }], 120));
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
          if (turno !== 1 || anim) return;
          if (dentro(x, y, zonas.pista)) {
            if (g.pistas <= 0) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g);
            // La pista es la jugada que haría una máquina lista con tus fichas (dando la vuelta al tablero)
            const espejo = t.map((_, i) => { const v = t[63 - i]; return v === 1 ? 2 : v === 2 ? 1 : v === 3 ? 4 : v === 4 ? 3 : 0; });
            const m = iaDamas(espejo, 30);
            if (m) ayuda = { de: 63 - m.de, a: 63 - m.a, come: m.come.map((q) => 63 - q), ruta: m.ruta.map((q) => 63 - q) };
            ctx.sonar("subir"); return;
          }
          const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
          if (ci < 0 || f < 0 || ci > 7 || f > 7) return;
          const i = f * 8 + ci, ms = movimientosDamas(t, 1);
          if (elegida >= 0) { const m = ms.find((q) => q.de === elegida && q.a === i); if (m) { lanzar(m, 1); return; } }
          if (ms.some((q) => q.de === i)) { elegida = i; ctx.sonar("toque"); }
          else { if (dueno(t[i]) === 1) { ctx.sonar("error"); temblor.sacudir(2, 0.1); } elegida = -1; }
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Te quedan ${cuenta(1)} fichas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Ganó la máquina", lineas: ["Cuida las fichas de los bordes"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void letras;
