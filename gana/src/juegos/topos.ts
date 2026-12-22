// Topos con el estilo común de los años 30: huerto, topo de goma original que asoma, topo dorado (vale 3),
// topo con casco (¡no le des!), mazo que golpea con estrellitas, contrarreloj y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { estrellasTopos, nivelTopos, type NivelTopos } from "./lote6-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarTopos(): void { precargar(["topos/tp_fondo", "topos/tp_mapa", "topos/tp_topo", "topos/tp_mazo"]); }
const datos = progreso("pp-topos");

export const juegoTopos: DefJuego = {
  id: "pp-topos", titulo: "Topos", descripcion: "Golpea a los topos que asoman antes de que se escondan. El dorado vale triple; al del casco, ¡ni tocarlo!",
  imagen: "arte/topos/tp_topo.webp", color: "#8a5a33",
  crear(lienzo, base) {
    precargarTopos();
    return arrancar(lienzo, "pp-topos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "topos/tp_mapa", titulo: "Topos" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, nv: NivelTopos = nivelTopos(1), t = 0, aciertos = 0, cascos = 0, vidas = 3, tFin = 0, ganado = false, acabado = false, empezado = false;
      let golpeados = new Set<number>(), aplastado: Record<number, number> = {}, mazo: { x: number; y: number; t: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; nv = nivelTopos(k); t = 0; aciertos = 0; cascos = 0; vidas = 3; ganado = false; acabado = false; empezado = false;
        golpeados = new Set(); aplastado = {}; mazo = null; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const filas = () => nv.hoyos / nv.cols;
      const hoyoPos = (h: number) => ({ x: 70 + (h % nv.cols) * 110, y: 200 + Math.floor(h / nv.cols) * (filas() === 3 ? 140 : 110) });
      /** Altura a la que asoma (0 escondido, 1 fuera del todo). */
      const altura = (a: { t: number; dur: number }, i: number) => {
        if (aplastado[i] !== undefined) return Math.max(0, 1 - (t - aplastado[i]) * 5);
        const d = t - a.t; if (d < 0 || d > a.dur) return 0;
        return Math.min(1, d / 0.12, (a.dur - d) / 0.12);
      };

      const terminar = () => {
        if (acabado) return;
        acabado = true;
        if (vidas > 0 && aciertos >= nv.objetivo) {
          ganado = true;
          superado(g, n, estrellasTopos(aciertos, nv.objetivo, cascos)); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 500);
        } else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 500);
      };

      const golpear = (x: number, y: number) => {
        mazo = { x, y, t: 0 };
        for (const [i, a] of nv.asomos.entries()) {
          if (golpeados.has(i) || altura(a, i) < 0.35) continue;
          const p = hoyoPos(a.hoyo);
          if (Math.abs(x - p.x) > 48 || y < p.y - 95 || y > p.y + 20) continue;
          golpeados.add(i); aplastado[i] = t;
          if (a.tipo === "casco") {
            cascos++; vidas--; temblor.sacudir(12, 0.35); ctx.sonar("choque"); ctx.vibrar("error");
            fx.estallido(p.x, p.y - 50, PAPEL, 10, 0.8); fx.numero(p.x, p.y - 90, "¡Clonc! ¡Con casco no!", ROJO, 18);
            if (vidas <= 0) terminar();
          } else {
            const v = a.tipo === "oro" ? 3 : 1;
            aciertos += v; temblor.sacudir(3, 0.08);
            ctx.sonar(a.tipo === "oro" ? "cofre" : "golpe"); ctx.vibrar("suave");
            fx.estallido(p.x, p.y - 45, a.tipo === "oro" ? MOSTAZA : PAPEL, a.tipo === "oro" ? 20 : 8, 1);
            fx.numero(p.x, p.y - 95, a.tipo === "oro" ? "¡+3!" : "¡Pum!", MOSTAZA, a.tipo === "oro" ? 26 : 20);
          }
          return;
        }
        ctx.sonar("toque");
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && empezado && !acabado) { t += dt; if (t >= nv.duracion) terminar(); }
        fondoPintado(c, ancho, alto, "topos/tp_fondo", 0.15);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        for (let h = 0; h < nv.hoyos; h++) {
          const p = hoyoPos(h);
          // Agujero (detrás) y montón de tierra (delante del topo)
          c.beginPath(); c.ellipse(p.x, p.y, 46, 16, 0, 0, Math.PI * 2); c.fillStyle = "#2b1d14"; c.fill();
          const a = nv.asomos.findIndex((x, i) => x.hoyo === h && altura(x, i) > 0);
          if (a >= 0) {
            const as = nv.asomos[a], hh = altura(as, a), y = p.y - hh * 62 + 8;
            c.save(); c.beginPath(); c.rect(p.x - 60, p.y - 140, 120, 140); c.clip();
            const aplast = aplastado[a] !== undefined ? 0.75 : 1;
            sprite(c, "topos/tp_topo", p.x, y, 92, { estirar: aplast });
            if (as.tipo === "oro") { c.beginPath(); c.arc(p.x, y - 10, 46, 0, Math.PI * 2); c.fillStyle = `rgba(232,179,58,${0.35 + Math.sin(reloj * 10) * 0.1})`; c.fill(); letras(c, "★", p.x + 30, y - 40, 18, MOSTAZA); }
            if (as.tipo === "casco") {
              c.beginPath(); c.ellipse(p.x, y - 30, 40, 22, 0, Math.PI, 0); c.closePath(); c.fillStyle = "#8a8f96"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
              c.fillStyle = ROJO; c.fillRect(p.x - 6, y - 52, 12, 10); c.strokeRect(p.x - 6, y - 52, 12, 10);
            }
            c.restore();
          }
          c.beginPath(); c.ellipse(p.x, p.y + 6, 52, 14, 0, 0, Math.PI); c.fillStyle = "#8a5a33"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          c.beginPath(); c.ellipse(p.x, p.y, 46, 16, 0, 0, Math.PI * 2); c.lineWidth = 3; c.stroke();
        }
        // Mazo: baja de golpe y vuelve
        if (mazo) {
          mazo.t += dt * 6; const k = mazo.t < 0.5 ? mazo.t * 2 : Math.max(0, 2 - mazo.t * 2);
          // Mazo de RunPod: gira desde el mango y golpea
          c.save(); c.translate(mazo.x + 34, mazo.y + 30); c.rotate(-0.7 + k * 0.9);
          if (!sprite(c, "topos/tp_mazo", -20, -34, 96)) { c.fillStyle = ROJO; c.fillRect(-26, -60, 52, 28); }
          c.restore();
          if (k > 0.9 && mazo.t < 0.6) { c.strokeStyle = MOSTAZA; c.lineWidth = 3; for (let a = 0; a < 6; a++) { const an = (a / 6) * Math.PI * 2; c.beginPath(); c.moveTo(mazo.x + Math.cos(an) * 20, mazo.y + Math.sin(an) * 12); c.lineTo(mazo.x + Math.cos(an) * 34, mazo.y + Math.sin(an) * 20); c.stroke(); } }
          if (mazo.t > 1) mazo = null;
        }
        fx.dibujar(c, dt);
        c.restore();
        const queda = Math.max(0, nv.duracion - t);
        cabecera(c, ancho, `Nivel ${n}`, `Consigue ${nv.objetivo} golpes`, `${aciertos}`, "golpes", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, queda / nv.duracion, queda < 10 ? ROJO : TEAL);
        letras(c, `${Math.ceil(queda)} s`, ancho - 30, 108, 14, PAPEL, "right");
        if (!empezado) letras(c, "Toca para empezar", ancho / 2, alto - 40, 22, PAPEL);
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
          if (acabado) return;
          if (!empezado) { empezado = true; ctx.sonar("subir"); return; }
          golpear(mundo.x(x), mundo.y(y));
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasTopos(aciertos, nv.objetivo, cascos), lineas: [`${aciertos} golpes (pedía ${nv.objetivo})`, cascos ? `${cascos} ${cascos === 1 ? "casco" : "cascos"}` : "Ni un casco"], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: vidas <= 0 ? "¡Clonc!" : "¡Tiempo!", lineas: [`${aciertos} de ${nv.objetivo} golpes`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
