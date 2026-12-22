// Torres de Hanói con el estilo común de los años 30: patio de templo, discos de madera (RunPod) teñidos de
// colores que se levantan y vuelan a su poste, el disco ilegal tiembla, contador frente al mínimo y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { estrellasHanoi, hanoiResuelto, moverHanoi, nivelHanoi, pistaHanoi, type Hanoi } from "./lote9-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarHanoi(): void { precargar(["hanoi/hn_fondo", "hanoi/hn_mapa", "hanoi/hn_disco"]); }
const datos = progreso("pp-hanoi");
const COLORES = ["#d9412b", "#e07a2c", "#e8b33a", "#7a9a3a", "#2f8f83", "#3f5f97", "#8e5bb5", "#b5536f"];

export const juegoHanoi: DefJuego = {
  id: "pp-hanoi", titulo: "Torres de Hanói", descripcion: "Lleva todos los discos al poste marcado, de uno en uno y sin poner nunca uno grande sobre uno pequeño.",
  imagen: "arte/hanoi/hn_fondo.webp", color: "#b5536f",
  crear(lienzo, base) {
    precargarHanoi();
    return arrancar(lienzo, "pp-hanoi", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "hanoi/hn_mapa", titulo: "Torres de Hanói" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, h: Hanoi = nivelHanoi(1), elegido = -1, movs = 0, tFin = 0, ganado = false, pistasUsadas = 0;
      let vuelo: { disco: number; de: number; a: number; t: number } | null = null, mal = { torre: -1, t: 0 }, ayuda: [number, number] | null = null;
      let tinte: Map<number, HTMLCanvasElement> = new Map();
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let geo = { y0: 0, ancho: 0, alto: 0, base: 0, xs: [0, 0, 0] };

      const empezar = (m: number) => {
        n = m; h = nivelHanoi(m); elegido = -1; movs = 0; ganado = false; pistasUsadas = 0; vuelo = null; ayuda = null;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
          /** Disco visto de lado con la veta de la madera de RunPod (una franja del aro), teñido de su color. */
      const discoTenido = (d: number): HTMLCanvasElement | null => {
        const im = arte("hanoi/hn_disco");
        if (!im) return null;
        if (tinte.has(d)) return tinte.get(d)!;
        const cv = document.createElement("canvas"); cv.width = 240; cv.height = 40;
        const x = cv.getContext("2d")!;
        x.beginPath(); x.roundRect(2, 2, 236, 34, 17); x.save(); x.clip();
        x.drawImage(im, im.naturalWidth * 0.15, im.naturalHeight * 0.06, im.naturalWidth * 0.7, im.naturalHeight * 0.16, 0, 0, 240, 40);
        x.globalCompositeOperation = "multiply"; x.fillStyle = COLORES[(d - 1) % COLORES.length]; x.fillRect(0, 0, 240, 40);
        x.globalCompositeOperation = "source-over"; x.fillStyle = "rgba(255,255,255,0.28)"; x.fillRect(10, 5, 220, 5);
        x.restore(); x.lineWidth = 3; x.strokeStyle = "#2b1d14"; x.stroke();
        tinte.set(d, cv); return cv;
      };
      const dibujarDisco = (c: CanvasRenderingContext2D, d: number, cx: number, y: number) => {
        const w = 40 + (d / h.discos) * (geo.ancho - 50), alto = geo.alto;
        const cv = discoTenido(d);
        if (cv) c.drawImage(cv, cx - w / 2, y - alto, w, alto);
        else panel(c, cx - w / 2, y - alto, w, alto - 2, COLORES[(d - 1) % COLORES.length], alto / 2);
      };

      const tocarTorre = (t: number) => {
        if (vuelo || ganado) return;
        if (elegido < 0) {
          if (!h.torres[t].length) { ctx.sonar("error"); return; }
          elegido = t; ctx.sonar("toque"); return;
        }
        if (t === elegido) { elegido = -1; ctx.sonar("toque"); return; }
        const de = elegido, disco = h.torres[de][h.torres[de].length - 1];
        if (!moverHanoi(h, de, t)) { mal = { torre: t, t: 0.4 }; temblor.sacudir(4, 0.15); ctx.sonar("error"); ctx.vibrar("error"); return; }
        h.torres[t].pop(); // se pone al aterrizar
        vuelo = { disco, de, a: t, t: 0 }; elegido = -1; movs++; ayuda = null; ctx.sonar("cartas");
      };

      const aterrizar = () => {
        const v = vuelo!; vuelo = null; h.torres[v.a].push(v.disco);
        ctx.sonar("golpe"); ctx.vibrar("suave");
        const y = geo.base - (h.torres[v.a].length - 1) * geo.alto * 0.82;
        fx.estallido(geo.xs[v.a], y, PAPEL, 5, 0.5);
        if (hanoiResuelto(h)) {
          ganado = true;
          const est = Math.max(1, estrellasHanoi(movs, h.optimo) - (pistasUsadas > 2 ? 1 : 0));
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 700);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "hanoi/hn_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${h.discos} discos · mínimo ${h.optimo}`, String(movs), "movimientos", { txt: movs <= h.optimo ? "★★★ posible" : "", color: MOSTAZA });
        const zonaAlto = alto - 96 - 92;
        geo.ancho = Math.min(130, (ancho - 40) / 3); geo.alto = Math.min(46, (zonaAlto * 0.62) / (h.discos + 1));
        geo.base = 96 + zonaAlto * 0.85; geo.xs = [0, 1, 2].map((k) => ancho / 2 + (k - 1) * (geo.ancho + 10));
        // Postes y base de madera; el poste destino lleva una banderita
        panel(c, 14, geo.base, ancho - 28, 22, "#6b4428", 8);
        geo.xs.forEach((x, t) => {
          const altoPoste = (h.discos + 1.5) * geo.alto * 0.82;
          if (elegido === t || ayuda?.[0] === t) { c.fillStyle = `rgba(232,179,58,${0.25 + Math.sin(reloj * 6) * 0.1})`; c.fillRect(x - geo.ancho / 2 - 4, geo.base - altoPoste - 10, geo.ancho + 8, altoPoste + 10); }
          if (ayuda?.[1] === t) { c.strokeStyle = MOSTAZA; c.lineWidth = 4; c.setLineDash([8, 6]); c.strokeRect(x - geo.ancho / 2 - 4, geo.base - altoPoste - 10, geo.ancho + 8, altoPoste + 10); c.setLineDash([]); }
          panel(c, x - 6, geo.base - altoPoste, 12, altoPoste, "#a8743f", 6);
          if (t === h.destino) { c.fillStyle = TINTA; c.fillRect(x - 1, geo.base - altoPoste - 34, 3, 34); c.fillStyle = ROJO; c.beginPath(); c.moveTo(x + 2, geo.base - altoPoste - 34); c.lineTo(x + 28, geo.base - altoPoste - 27 + Math.sin(reloj * 5) * 2); c.lineTo(x + 2, geo.base - altoPoste - 20); c.closePath(); c.fill(); c.stroke(); }
          let dx = 0; if (mal.torre === t && mal.t > 0) dx = Math.sin(mal.t * 60) * 6;
          h.torres[t].forEach((d, k) => {
            const arriba = elegido === t && k === h.torres[t].length - 1 ? -30 - Math.sin(reloj * 6) * 4 : 0;
            dibujarDisco(c, d, x + dx, geo.base - k * geo.alto * 0.82 + arriba);
          });
          zonas["t" + t] = { x: x - geo.ancho / 2 - 5, y: 96, w: geo.ancho + 10, h: geo.base + 22 - 96 };
        });
        if (mal.t > 0) mal.t -= dt;
        // Disco en vuelo: sube, cruza y baja
        if (vuelo) {
          vuelo.t += dt * 2.6;
          const k = Math.min(1, vuelo.t), alturaMax = geo.base - (h.discos + 2.5) * geo.alto * 0.82;
          const yIni = geo.base - h.torres[vuelo.de].length * geo.alto * 0.82 - 30, yFin = geo.base - h.torres[vuelo.a].length * geo.alto * 0.82;
          const x = k < 0.3 ? geo.xs[vuelo.de] : k < 0.7 ? geo.xs[vuelo.de] + (geo.xs[vuelo.a] - geo.xs[vuelo.de]) * ((k - 0.3) / 0.4) : geo.xs[vuelo.a];
          const y = k < 0.3 ? yIni + (alturaMax - yIni) * (k / 0.3) : k < 0.7 ? alturaMax : alturaMax + (yFin - alturaMax) * ((k - 0.7) / 0.3);
          dibujarDisco(c, vuelo.disco, x, y);
          if (k >= 1) aterrizar();
        }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "reiniciar", txt: "Empezar", activo: movs > 0 }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(n + 1);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (ganado) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.reiniciar)) { const m = movs; empezar(n); if (m) ctx.sonar("cartas"); return; }
          if (dentro(x, y, zonas.pista)) {
            const p = pistaHanoi(h);
            if (g.pistas <= 0 || !p) { ctx.sonar("error"); return; }
            g.pistas--; pistasUsadas++; datos.guardar(g); ayuda = p; elegido = -1; ctx.sonar("subir"); return;
          }
          for (let t = 0; t < 3; t++) if (dentro(x, y, zonas["t" + t])) { tocarTorre(t); return; }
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
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: Math.max(1, estrellasHanoi(movs, h.optimo) - (pistasUsadas > 2 ? 1 : 0)), lineas: [`${movs} movimientos (mínimo ${h.optimo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
