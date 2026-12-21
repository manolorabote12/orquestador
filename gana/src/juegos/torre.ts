// Torre con el estilo común de los años 30: pisos de cartel que van y vienen, toca para soltarlos, lo que sobra
// se cae girando, «¡Perfecto!» con onda y racha, la cámara sube con la torre y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ALTO_PISO, ANCHO, moverTorre, nivelTorre, soltarTorre, type Piso, type Torre } from "./arcade-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarTorre(): void { precargar(["torre/to_fondo", "torre/to_mapa"]); }
const datos = progreso("pp-torre");
const COLORES = [ROJO, MOSTAZA, TEAL, "#4f6fa8", "#7a9a3a", "#8e5bb5", "#e07a2c"];
const BASE_Y = 560;

export const juegoTorre: DefJuego = {
  id: "pp-torre", titulo: "Torre", descripcion: "Toca para soltar cada piso justo encima del anterior. Lo que sobresale se cae: ¡apunta al perfecto!",
  imagen: "arte/torre/to_fondo.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarTorre();
    return arrancar(lienzo, "pp-torre", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "torre/to_mapa", titulo: "Torre" });
      const mundo = new Mundo(ANCHO, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: Torre = nivelTorre(1), tFin = 0, ganado = false, caido = false, perfectos = 0, racha = 0, camara = 0;
      let cayendo: { p: Piso; y: number; vy: number; giro: number; vg: number; color: string }[] = [];
      let ondas: { y: number; w: number; x: number; t: number }[] = [], aplasta = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; t = nivelTorre(k); ganado = false; caido = false; perfectos = 0; racha = 0; camara = 0; cayendo = []; ondas = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const yPiso = (i: number) => BASE_Y - i * ALTO_PISO;
      const color = (i: number) => COLORES[i % COLORES.length];

      const soltar = () => {
        if (ganado || caido) return;
        const i = t.pisos.length, movil = { ...t.movil }, r = soltarTorre(t);
        if (r.cae) {
          caido = true;
          cayendo.push({ p: movil, y: yPiso(i), vy: 0, giro: 0, vg: (Math.random() - 0.5) * 4, color: color(i) });
          temblor.sacudir(10, 0.4); ctx.sonar("choque"); ctx.vibrar("error");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 1100);
          return;
        }
        aplasta = 1;
        const nuevo = t.pisos[t.pisos.length - 1], y = yPiso(i);
        if (r.perfecto) {
          perfectos++; racha++;
          ondas.push({ x: nuevo.x, w: nuevo.w, y, t: 0 });
          fx.numero(nuevo.x + nuevo.w / 2, y - 30, racha >= 3 ? `¡Perfecto ×${racha}!` : "¡Perfecto!", MOSTAZA, 18 + Math.min(8, racha * 2));
          fx.estallido(nuevo.x + nuevo.w / 2, y, MOSTAZA, 10 + racha * 2, 0.9);
          ctx.sonar(racha >= 3 ? "combo" : "cristal"); ctx.vibrar("suave");
        } else {
          racha = 0; ctx.sonar("golpe"); temblor.sacudir(3, 0.1);
          if (r.recorte) cayendo.push({ p: r.recorte, y, vy: -40, giro: 0, vg: (r.recorte.x < nuevo.x ? -1 : 1) * (2 + Math.random() * 2), color: color(i) });
        }
        if (t.pisos.length - 1 >= t.objetivo) {
          ganado = true;
          const est = perfectos >= t.objetivo * 0.5 ? 3 : perfectos >= t.objetivo * 0.2 ? 2 : 1;
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ANCHO / 2, 200, COLORES[k % 7], 1, 2.2); }, 800);
        }
      };

      const dibujarPiso = (c: CanvasRenderingContext2D, p: Piso, y: number, col: string, esc = 1) => {
        const h = ALTO_PISO * esc;
        panel(c, p.x, y - h, p.w, h - 2, col, 6);
        c.fillStyle = "rgba(255,255,255,0.28)"; c.fillRect(p.x + 5, y - h + 4, Math.max(0, p.w - 10), 4);
        // Ventanitas de edificio
        c.fillStyle = "rgba(29,20,16,0.35)";
        for (let x = p.x + 12; x < p.x + p.w - 14; x += 22) c.fillRect(x, y - h + 11, 9, 10);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !ganado && !caido) moverTorre(t, dt);
        // La cámara sube suave con la torre
        const meta = Math.max(0, (t.pisos.length - 9) * ALTO_PISO);
        camara += (meta - camara) * Math.min(1, dt * 4);
        fondoPintado(c, ancho, alto, "torre/to_fondo", 0.1);
        mundo.ajustar(ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        c.translate(0, camara);
        // Suelo
        c.fillStyle = "#6b4428"; c.fillRect(-200, BASE_Y, ANCHO + 400, 400);
        c.fillStyle = TINTA; c.fillRect(-200, BASE_Y, ANCHO + 400, 4);
        // Línea de la meta
        const ym = yPiso(t.objetivo + 1);
        c.setLineDash([10, 8]); c.strokeStyle = MOSTAZA; c.lineWidth = 3; c.beginPath(); c.moveTo(0, ym); c.lineTo(ANCHO, ym); c.stroke(); c.setLineDash([]);
        letras(c, "META", ANCHO - 34, ym - 14, 16, MOSTAZA);
        aplasta = Math.max(0, aplasta - dt * 6);
        t.pisos.forEach((p, i) => dibujarPiso(c, p, yPiso(i) + (i === t.pisos.length - 1 ? 0 : 0), i === 0 ? "#7d7468" : color(i), i === t.pisos.length - 1 && i > 0 ? 1 - aplasta * 0.18 : 1));
        if (!ganado && !caido) dibujarPiso(c, t.movil, yPiso(t.pisos.length) + Math.sin(reloj * 5) * 1.5, color(t.pisos.length));
        for (const o of ondas) { o.t += dt; const k = o.t * 2; c.globalAlpha = Math.max(0, 1 - k); c.lineWidth = 4; c.strokeStyle = PAPEL; c.beginPath(); c.roundRect(o.x - k * 30, o.y - ALTO_PISO - k * 20, o.w + k * 60, ALTO_PISO + k * 40, 10); c.stroke(); c.globalAlpha = 1; }
        ondas = ondas.filter((o) => o.t < 0.5);
        for (const q of cayendo) {
          q.vy += 900 * dt; q.y += q.vy * dt; q.giro += q.vg * dt;
          c.save(); c.translate(q.p.x + q.p.w / 2, q.y - ALTO_PISO / 2); c.rotate(q.giro); dibujarPiso(c, { x: -q.p.w / 2, w: q.p.w }, ALTO_PISO / 2, q.color); c.restore();
        }
        cayendo = cayendo.filter((q) => q.y < BASE_Y + 600);
        fx.dibujar(c, dt);
        c.restore();
        const hechos = t.pisos.length - 1;
        cabecera(c, ancho, `‹ Nivel ${n}`, `Sube ${t.objetivo} pisos`, `${hechos}/${t.objetivo}`, "pisos", racha >= 2 ? { txt: `Racha ×${racha}`, color: MOSTAZA } : undefined);
        barra(c, 26, 88, ancho - 52, 10, hechos / t.objetivo, MOSTAZA);
        if (hechos === 0 && !caido) letras(c, "Toca para soltar el piso", ancho / 2, alto - 60, 20, PAPEL);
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
          if (y < 84 && x < 120) { modo = "mapa"; g = datos.leer(); return; }
          soltar();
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
            const est = perfectos >= t.objetivo * 0.5 ? 3 : perfectos >= t.objetivo * 0.2 ? 2 : 1;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: est, lineas: [`${perfectos} ${perfectos === 1 ? "perfecto" : "perfectos"} de ${t.objetivo}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se cayó!", lineas: [`${t.pisos.length - 1} de ${t.objetivo} pisos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
