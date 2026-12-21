// Dardos con el estilo común de los años 30: taberna, diana de verdad (anillos exactos), mira que tiembla,
// mantén pulsado para aguantar la respiración y suelta para lanzar, viento desde el nivel 11 y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { estrellasDardos, mira, nivelDardos, puntuar, SECTORES, type NivelDardos } from "./lote5-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarDardos(): void { precargar(["dardos/da_fondo", "dardos/da_mapa", "dardos/da_dardo"]); }
const datos = progreso("pp-dardos");
const CX = 180, CY = 290, R = 130;

export const juegoDardos: DefJuego = {
  id: "pp-dardos", titulo: "Dardos", descripcion: "Mantén pulsado para aguantar el pulso y suelta para lanzar. Suma los puntos del nivel con 6 dardos.",
  imagen: "arte/dardos/da_dardo.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarDardos();
    return arrancar(lienzo, "pp-dardos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "dardos/da_mapa", titulo: "Dardos" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, nv: NivelDardos = nivelDardos(1), puntos = 0, quedan = 6, tFin = 0, ganado = false, t = 0, viento = 0;
      let clavados: { x: number; y: number; g: number }[] = [], vuelo: { x: number; y: number; t: number } | null = null;
      let pulso: number | null = null, golpe = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; nv = nivelDardos(k); puntos = 0; quedan = nv.dardos; ganado = false; clavados = []; vuelo = null; pulso = null;
        viento = nv.viento ? (k % 2 ? 1 : -1) * nv.viento : 0;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      /** Amplitud del temblor: baja al aguantar (hasta 0,8 s), aguanta bien 1,2 s y luego tiembla más. */
      const amplitud = () => {
        if (pulso === null) return nv.temblor;
        const h = reloj - pulso;
        const k = h < 0.8 ? 1 - (h / 0.8) * 0.7 : h < 2 ? 0.3 : 0.3 + (h - 2) * 0.9;
        return nv.temblor * Math.min(1.6, k);
      };
      const punto = (): [number, number] => { const [mx, my] = mira(t, amplitud()); return [CX + (mx + viento) * R, CY + my * R]; };

      const lanzar = () => {
        if (vuelo || quedan <= 0 || ganado) return;
        const [x, y] = punto();
        vuelo = { x, y, t: 0 }; quedan--; pulso = null; ctx.sonar("tajo");
      };

      const clavar = (x: number, y: number) => {
        vuelo = null;
        const r = puntuar(x - CX, y - CY, R);
        puntos += r.puntos; golpe = 1;
        clavados.push({ x, y, g: (Math.random() - 0.5) * 0.3 });
        if (r.puntos === 0) { ctx.sonar("error"); fx.numero(x, y - 20, "Fuera", PAPEL, 20); }
        else {
          ctx.sonar(r.puntos >= 40 ? "combo" : "golpe"); ctx.vibrar(r.puntos >= 40 ? "exito" : "suave");
          fx.estallido(x, y, r.puntos >= 40 ? MOSTAZA : PAPEL, r.puntos >= 40 ? 18 : 6, r.puntos >= 40 ? 1.2 : 0.5);
          fx.numero(x, y - 24, r.txt === String(r.puntos) ? `+${r.puntos}` : `${r.txt} +${r.puntos}`, r.puntos >= 40 ? MOSTAZA : PAPEL, r.puntos >= 40 ? 24 : 18);
          temblor.sacudir(r.puntos >= 50 ? 8 : 2, 0.12);
        }
        // Se acaba al gastar los dardos, o antes si ya vas sobrado (3 estrellas aseguradas)
        if (!ganado && (quedan === 0 || puntos >= nv.objetivo * 1.4)) terminar();
      };

      const terminar = () => {
        if (puntos >= nv.objetivo) {
          ganado = true;
          superado(g, n, estrellasDardos(puntos, nv.objetivo)); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 800);
        } else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 800);
      };

      /** Diana dibujada con sus anillos exactos (los mismos que puntúan). */
      const diana = (c: CanvasRenderingContext2D) => {
        c.save(); c.translate(CX, CY + golpe * 3);
        c.beginPath(); c.arc(4, 6, R * 1.18, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
        c.beginPath(); c.arc(0, 0, R * 1.18, 0, Math.PI * 2); c.fillStyle = "#2b1d14"; c.fill();
        for (let i = 0; i < 20; i++) {
          const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180, a1 = a0 + (18 * Math.PI) / 180, par = i % 2 === 0;
          const sector = (r0: number, r1: number, col: string) => { c.beginPath(); c.arc(0, 0, R * r1, a0, a1); c.arc(0, 0, R * r0, a1, a0, true); c.closePath(); c.fillStyle = col; c.fill(); };
          sector(0.094, 0.582, par ? "#2b1d14" : PAPEL); sector(0.582, 0.629, par ? ROJO : TEAL); sector(0.629, 0.953, par ? "#2b1d14" : PAPEL); sector(0.953, 1, par ? ROJO : TEAL);
          const am = (a0 + a1) / 2;
          letras(c, String(SECTORES[i]), Math.cos(am) * R * 1.09, Math.sin(am) * R * 1.09 + 1, 13, PAPEL, "center", false);
        }
        c.strokeStyle = "#c9b27a"; c.lineWidth = 1.2;
        for (const k of [0.094, 0.582, 0.629, 0.953, 1]) { c.beginPath(); c.arc(0, 0, R * k, 0, Math.PI * 2); c.stroke(); }
        c.beginPath(); c.arc(0, 0, R * 0.094, 0, Math.PI * 2); c.fillStyle = TEAL; c.fill(); c.stroke();
        c.beginPath(); c.arc(0, 0, R * 0.037, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); c.stroke();
        c.beginPath(); c.arc(0, 0, R * 1.18, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
        c.restore();
      };
      const dardo = (c: CanvasRenderingContext2D, x: number, y: number, tam: number, giro = 0) => {
        if (!sprite(c, "dardos/da_dardo", x, y - tam * 0.42, tam, { giro })) { c.fillStyle = MOSTAZA; c.fillRect(x - 2, y - tam * 0.8, 4, tam * 0.8); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        t += dt; golpe = Math.max(0, golpe - dt * 6);
        fondoPintado(c, ancho, alto, "dardos/da_fondo", 0.35);
        mundo.ajustar(ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        diana(c);
        for (const d of clavados) dardo(c, d.x, d.y + golpe * 3, 54, d.g);
        if (vuelo) {
          vuelo.t += dt / 0.3;
          const k = Math.min(1, vuelo.t), y0 = 640, x = 180 + (vuelo.x - 180) * k, y = y0 + (vuelo.y - y0) * k - Math.sin(k * Math.PI) * 60;
          dardo(c, x, y, 120 - 66 * k);
          if (k >= 1) clavar(vuelo.x, vuelo.y);
        } else if (quedan > 0 && !ganado && modo === "juego") {
          // Mira: círculo que tiembla; se cierra al aguantar el pulso
          const [x, y] = punto(), a = amplitud() / nv.temblor;
          c.beginPath(); c.arc(x, y, 14 + a * 8, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = pulso !== null ? MOSTAZA : PAPEL; c.stroke();
          c.beginPath(); c.moveTo(x - 22, y); c.lineTo(x - 8, y); c.moveTo(x + 8, y); c.lineTo(x + 22, y); c.moveTo(x, y - 22); c.lineTo(x, y - 8); c.moveTo(x, y + 8); c.lineTo(x, y + 22); c.stroke();
          dardo(c, 180, 600, 120);
        }
        if (viento) { letras(c, viento > 0 ? "Viento →" : "← Viento", 180, 470, 16, PAPEL); }
        // Dardos que quedan
        for (let k = 0; k < nv.dardos; k++) { c.globalAlpha = k < quedan ? 1 : 0.25; dardo(c, 30 + k * 18, 630, 40); }
        c.globalAlpha = 1;
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Consigue ${nv.objetivo} puntos`, String(puntos), "puntos", { txt: `${quedan} dardos`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, puntos / nv.objetivo), puntos >= nv.objetivo ? "#7a9a3a" : MOSTAZA);
        if (!clavados.length && !vuelo && pulso === null) letras(c, "Mantén pulsado para apuntar · suelta para lanzar", ancho / 2, alto - 24, 13, PAPEL);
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
          if (!vuelo && quedan > 0 && !ganado) { pulso = reloj; ctx.sonar("toque"); }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          if (pulso !== null) lanzar();
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasDardos(puntos, nv.objetivo), lineas: [`${puntos} puntos (pedía ${nv.objetivo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Casi!", lineas: [`${puntos} de ${nv.objetivo} puntos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
