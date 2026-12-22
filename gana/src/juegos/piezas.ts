// Puzle de Piezas con el estilo común de los años 30: los cuadros y paisajes pintados en RunPod cortados en
// piezas con encajes de verdad, arrastrar y soltar (encajan solas si están cerca), girar con un toque en niveles
// altos, ver el cuadro de pista y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { nivelPuzlePiezas, puzleCompleto, semilla, type Pieza, type PuzlePiezas } from "./lote9-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, arte, dentro, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

/** Cuadros para el puzle: los del deslizante y los paisajes de los mapas (todos de RunPod). */
const CUADROS = ["desliza/de_cuadro_0", "desliza/de_cuadro_1", "desliza/de_cuadro_2", "desliza/de_cuadro_3", "pajaro/pj_mapa", "serpiente/se_mapa",
  "cuchillos/lc_mapa", "frutas/cf_mapa", "minigolf/mg_mapa", "corredor/co_mapa", "parejas/me_mapa", "flota/hf_mapa", "bolos/bo_mapa", "tiro/tb_mapa"];
export function precargarPiezas(): void { precargar(["desliza/de_fondo", "kakuro/ka_mapa", ...CUADROS]); }
const datos = progreso("pp-piezas");

export const juegoPiezas: DefJuego = {
  id: "pp-piezas", titulo: "Puzle de Piezas", descripcion: "Arrastra las piezas de un cuadro pintado a su sitio: encajan solas cuando aciertas. Cada vez más piezas.",
  imagen: "arte/desliza/de_cuadro_1.webp", color: TEAL,
  crear(lienzo, base) {
    precargarPiezas();
    return arrancar(lienzo, "pp-piezas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "kakuro/ka_mapa", titulo: "Puzle de Piezas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: PuzlePiezas = nivelPuzlePiezas(1, CUADROS.length), tiempo = 0, tFin = 0, ganado = false, verCuadro = 0, vistas = 0;
      let orden: number[] = [], arrastre: { i: number; dx: number; dy: number; x0: number; y0: number; movido: boolean } | null = null;
      let imgs = new Map<number, HTMLCanvasElement>(), pops = new Map<number, number>(), tCompleto = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let geo = { x: 0, y: 0, l: 0, bandeja: { x: 0, y: 0, w: 0, h: 0 } };

      const empezar = (m: number) => {
        n = m; p = nivelPuzlePiezas(m, CUADROS.length); tiempo = 0; ganado = false; verCuadro = 1.6; vistas = 0; tCompleto = -1;
        orden = p.piezas.map((_, i) => i); imgs = new Map(); pops = new Map(); arrastre = null; repartido = false;
        fx = new Efectos(); modo = "juego"; ctx.sonar("cartas");
      };
      let repartido = false;
      const estrellas = () => { const par = p.piezas.length * 7; return tiempo <= par && vistas === 0 ? 3 : tiempo <= par * 1.8 ? 2 : 1; };

      /** Recorre el contorno de una pieza con sus encajes (empieza arriba a la izquierda, sentido horario). */
      const contorno = (c: CanvasRenderingContext2D, pz: Pieza, x: number, y: number, l: number) => {
        const esq = [[x, y], [x + l, y], [x + l, y + l], [x, y + l]];
        c.beginPath(); c.moveTo(x, y);
        for (let s = 0; s < 4; s++) {
          const [x0, y0] = esq[s], [x1, y1] = esq[(s + 1) % 4], t = pz.lados[s];
          if (!t) { c.lineTo(x1, y1); continue; }
          const dx = x1 - x0, dy = y1 - y0, nx = dy / l, ny = -dx / l, k = t * l * 0.22; // normal hacia fuera
          const P = (a: number, b: number) => [x0 + dx * a + nx * k * b, y0 + dy * a + ny * k * b] as const;
          c.lineTo(...P(0.36, 0));
          c.bezierCurveTo(...P(0.42, 0.1), ...P(0.3, 0.95), ...P(0.5, 1));
          c.bezierCurveTo(...P(0.7, 0.95), ...P(0.58, 0.1), ...P(0.64, 0));
          c.lineTo(x1, y1);
        }
        c.closePath();
      };
      /** Cada pieza se pinta una vez en su propio lienzo (con margen para los encajes). */
      const imagenPieza = (i: number): HTMLCanvasElement | null => {
        if (imgs.has(i)) return imgs.get(i)!;
        const im = arte(CUADROS[p.cuadro]);
        if (!im) return null;
        const l = geo.l, m = l * 0.3, pz = p.piezas[i], cv = document.createElement("canvas");
        cv.width = Math.ceil(l + 2 * m); cv.height = Math.ceil(l + 2 * m);
        const x = cv.getContext("2d")!;
        // Recorte cuadrado del centro del cuadro, escalado al tablero entero
        const lado = Math.min(im.naturalWidth, im.naturalHeight), sx = (im.naturalWidth - lado) / 2, sy = (im.naturalHeight - lado) / 2;
        const W = l * p.cols, H = l * p.filas, k = lado / Math.max(W, H);
        contorno(x, pz, m, m, l);
        x.save(); x.clip();
        x.drawImage(im, sx + (pz.c * l - m) * k, sy + (pz.f * l - m) * k, (l + 2 * m) * k, (l + 2 * m) * k, 0, 0, l + 2 * m, l + 2 * m);
        x.fillStyle = "rgba(255,255,255,0.12)"; x.fillRect(0, 0, cv.width, m + l * 0.12);
        x.restore();
        contorno(x, pz, m, m, l); x.lineWidth = 2; x.strokeStyle = "rgba(29,20,16,0.85)"; x.stroke();
        imgs.set(i, cv); return cv;
      };

      const repartir = () => {
        const az = semilla(n * 97 + 5), b = geo.bandeja;
        for (const pz of p.piezas) { pz.x = b.x + geo.l * 0.35 + az() * (b.w - geo.l * 1.1); pz.y = b.y + geo.l * 0.35 + az() * (b.h - geo.l * 1.1); pz.giro = p.giran ? Math.floor(az() * 4) : 0; pz.puesta = false; }
        orden = [...orden].sort(() => az() - 0.5);
        repartido = true;
      };

      const soltarPieza = (i: number) => {
        const pz = p.piezas[i], tx = geo.x + pz.c * geo.l, ty = geo.y + pz.f * geo.l;
        if (pz.giro === 0 && Math.hypot(pz.x - tx, pz.y - ty) < geo.l * 0.32) {
          pz.x = tx; pz.y = ty; pz.puesta = true; pops.set(i, 0);
          orden = [i, ...orden.filter((k) => k !== i)]; // las puestas van al fondo
          ctx.sonar("golpe"); ctx.vibrar("suave"); fx.estallido(tx + geo.l / 2, ty + geo.l / 2, MOSTAZA, 6, 0.6);
          if (puzleCompleto(p)) {
            ganado = true; tCompleto = 0;
            superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.3, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 1300);
          }
        } else ctx.sonar("toque");
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!ganado && modo === "juego") tiempo += dt;
        fondoPintado(c, ancho, alto, "desliza/de_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        const puestas = p.piezas.filter((x) => x.puesta).length, mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
        cabecera(c, ancho, `Nivel ${n}`, `${p.piezas.length} piezas${p.giran ? " · toca para girar" : ""}`, `${puestas}/${p.piezas.length}`, "piezas", { txt: `${mm}:${String(ss).padStart(2, "0")}`, color: PAPEL });
        // Tablero arriba y bandeja abajo
        const zonaAlto = alto - 96 - 84;
        const l = Math.floor(Math.min((ancho - 40) / p.cols, (zonaAlto * 0.56) / p.filas));
        if (l !== geo.l) { imgs = new Map(); repartido = false; }
        geo.l = l; geo.x = (ancho - l * p.cols) / 2; geo.y = 100;
        geo.bandeja = { x: 10, y: geo.y + l * p.filas + 14, w: ancho - 20, h: alto - 84 - (geo.y + l * p.filas + 14) - 6 };
        if (!repartido) repartir();
        panel(c, geo.x - 8, geo.y - 8, l * p.cols + 16, l * p.filas + 16, "#6b4428", 10);
        c.fillStyle = "#3a2516"; c.fillRect(geo.x, geo.y, l * p.cols, l * p.filas);
        // Fantasma del cuadro (al empezar y con la pista)
        const im = arte(CUADROS[p.cuadro]);
        if (im) {
          const lado = Math.min(im.naturalWidth, im.naturalHeight), W = l * p.cols, H = l * p.filas, k = lado / Math.max(W, H);
          c.globalAlpha = verCuadro > 0 ? Math.min(1, verCuadro) * 0.85 : 0.13;
          c.drawImage(im, (im.naturalWidth - lado) / 2, (im.naturalHeight - lado) / 2, W * k, H * k, geo.x, geo.y, W, H);
          c.globalAlpha = 1;
        }
        if (verCuadro > 0) verCuadro -= dt;
        c.strokeStyle = "rgba(243,227,195,0.15)"; c.lineWidth = 1;
        for (let f = 1; f < p.filas; f++) { c.beginPath(); c.moveTo(geo.x, geo.y + f * l); c.lineTo(geo.x + l * p.cols, geo.y + f * l); c.stroke(); }
        for (let q = 1; q < p.cols; q++) { c.beginPath(); c.moveTo(geo.x + q * l, geo.y); c.lineTo(geo.x + q * l, geo.y + l * p.filas); c.stroke(); }
        panel(c, geo.bandeja.x, geo.bandeja.y, geo.bandeja.w, geo.bandeja.h, "rgba(107,68,40,0.55)", 14);
        // Piezas (las puestas primero); la arrastrada, más grande y con sombra
        const m = l * 0.3;
        for (const i of orden) {
          const pz = p.piezas[i], cv = imagenPieza(i);
          if (!cv) continue;
          const arr = arrastre?.i === i, esc = arr ? 1.08 : 1;
          let pop = pops.get(i) ?? 1; if (pop < 1) { pop += dt * 4; pops.set(i, pop); }
          const brilla = pop < 1 ? Math.sin(pop * Math.PI) : 0;
          c.save(); c.translate(pz.x + l / 2, pz.y + l / 2); c.rotate((pz.giro * Math.PI) / 2); c.scale(esc, esc);
          if (arr || !pz.puesta) { c.shadowColor = "rgba(29,20,16,0.45)"; c.shadowOffsetY = arr ? 8 : 3; c.shadowBlur = arr ? 10 : 3; }
          c.drawImage(cv, -l / 2 - m, -l / 2 - m);
          c.restore();
          if (brilla) { c.fillStyle = `rgba(255,255,255,${brilla * 0.5})`; c.fillRect(pz.x, pz.y, l, l); }
        }
        if (tCompleto >= 0) { tCompleto += dt; const k = Math.min(1, tCompleto * 1.5); c.strokeStyle = `rgba(232,179,58,${k})`; c.lineWidth = 6; c.strokeRect(geo.x - 3, geo.y - 3, l * p.cols + 6, l * p.filas + 6); }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "ver", txt: "Ver cuadro", num: g.pistas, activo: g.pistas > 0 && verCuadro <= 0 }], 130));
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
          if (dentro(x, y, zonas.ver)) { if (g.pistas <= 0 || verCuadro > 0) { ctx.sonar("error"); return; } g.pistas--; vistas++; datos.guardar(g); verCuadro = 2; ctx.sonar("subir"); return; }
          // La de más arriba que esté bajo el dedo (las puestas no se mueven)
          for (let k = orden.length - 1; k >= 0; k--) {
            const i = orden[k], pz = p.piezas[i];
            if (pz.puesta || x < pz.x - 4 || x > pz.x + geo.l + 4 || y < pz.y - 4 || y > pz.y + geo.l + 4) continue;
            arrastre = { i, dx: x - pz.x, dy: y - pz.y, x0: x, y0: y, movido: false };
            orden = [...orden.filter((q) => q !== i), i];
            ctx.sonar("toque"); return;
          }
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!arrastre) return;
          if (Math.hypot(x - arrastre.x0, y - arrastre.y0) > 8) arrastre.movido = true;
          const pz = p.piezas[arrastre.i]; pz.x = x - arrastre.dx; pz.y = y - arrastre.dy;
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (!arrastre) return;
          const a = arrastre; arrastre = null;
          if (!a.movido && p.giran) { const pz = p.piezas[a.i]; pz.giro = (pz.giro + 1) % 4; ctx.sonar("cartas"); }
          soltarPieza(a.i);
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${p.piezas.length} piezas en ${mm}:${String(ss).padStart(2, "0")}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
