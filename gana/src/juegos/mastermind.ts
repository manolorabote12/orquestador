// Mastermind (Descifra el Código) con el estilo común de los años 30: despacho de detective, canicas de cristal de
// RunPod, filas de intentos con pistas (tinta = color y sitio, papel = color en otro sitio), código tapado que se
// destapa al final, pista que revela un hueco y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { estrellasMM, evaluarMM, nivelMastermind, type Mastermind } from "./lote9-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

const CANICAS = ["mastermind/mm_rojo", "mastermind/mm_azul", "mastermind/mm_verde", "mastermind/mm_amarillo", "mastermind/mm_morado", "mastermind/mm_naranja"];
const RESPALDO = [ROJO, "#3f5f97", "#7a9a3a", MOSTAZA, "#8e5bb5", "#e07a2c"];
export function precargarMastermind(): void { precargar(["mastermind/mm_fondo", "mastermind/mm_mapa", ...CANICAS]); }
const datos = progreso("pp-mastermind");

export const juegoMastermind: DefJuego = {
  id: "pp-mastermind", titulo: "Descifra el Código", descripcion: "Adivina la combinación secreta de canicas. Tras cada intento: tinta = color y sitio bien, papel = color bien en otro sitio.",
  imagen: "arte/mastermind/mm_rojo.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarMastermind();
    return arrancar(lienzo, "pp-mastermind", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "mastermind/mm_mapa", titulo: "Descifra el Código" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let reintento = 0, n = 1, mm: Mastermind = nivelMastermind(1), filas: number[][] = [], notas: { negras: number; blancas: number }[] = [], actual: (number | null)[] = [];
      let tFin = 0, ganado = false, perdido = false, tapa = 0, sabidos: Record<number, number> = {}, pops: Record<string, number> = {};
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let geo = { x: 0, y: 0, r: 0, alto: 0 };

      const empezar = (m: number) => {
        reintento = m === n && perdido ? reintento + 1 : 0; // al reintentar, otro código (el anterior ya lo has visto)
        n = m; mm = nivelMastermind(m, reintento); filas = []; notas = []; actual = Array(mm.huecos).fill(null); ganado = false; perdido = false; tapa = 0; sabidos = {}; pops = {};
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const canica = (c: CanvasRenderingContext2D, col: number, x: number, y: number, r: number) => {
        if (!sprite(c, CANICAS[col], x, y, r * 2.3)) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = RESPALDO[col]; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
      };

      const comprobar = () => {
        if (actual.some((x) => x === null)) { temblor.sacudir(4, 0.15); ctx.sonar("error"); return; }
        const intento = actual as number[], r = evaluarMM(intento, mm.codigo);
        filas.push(intento); notas.push(r); actual = Array(mm.huecos).fill(null);
        Object.entries(sabidos).forEach(([i, col]) => (actual[Number(i)] = col));
        pops[`n${filas.length - 1}`] = 0;
        ctx.sonar(r.negras ? "moneda" : "cartas"); ctx.vibrar("suave");
        if (r.negras === mm.huecos) {
          ganado = true;
          superado(g, n, estrellasMM(filas.length, mm.intentos)); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.3, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 1300);
        } else if (filas.length >= mm.intentos) { perdido = true; ctx.sonar("derrota"); setTimeout(() => { modo = "fin"; tFin = 0; }, 1600); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "mastermind/mm_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${mm.huecos} canicas · ${mm.colores} colores${mm.repetidos ? " · pueden repetirse" : ""}`, `${filas.length}/${mm.intentos}`, "intentos");
        const paletaAlto = 64, abajo = 84;
        const zonaAlto = alto - 96 - paletaAlto - abajo - 70;
        geo.alto = Math.min(52, zonaAlto / (mm.intentos + 1));
        geo.r = Math.min(geo.alto * 0.36, (ancho - 140) / (mm.huecos * 2.6));
        geo.x = 40; geo.y = 100;
        const ancho2 = ancho - 30;
        panel(c, 15, geo.y - 6, ancho2, geo.alto * (mm.intentos + 1) + 12, "#6b4428", 14);
        // Código secreto arriba, tapado por una tapa de madera que se levanta al final
        const yc = geo.y + geo.alto / 2;
        for (let k = 0; k < mm.huecos; k++) { const x = geo.x + 20 + k * geo.r * 2.6; canica(c, mm.codigo[k], x, yc, geo.r); }
        if (ganado || perdido) tapa = Math.min(1, tapa + dt * 2);
        if (tapa < 1) {
          const w = mm.huecos * geo.r * 2.6 + 20;
          c.save(); c.translate(geo.x + 10 - geo.r, yc - geo.r - 4); c.rotate(-tapa * 0.6);
          panel(c, 0, 0, w, geo.r * 2 + 8, "#8a5a33", 8); letras(c, "?".repeat(mm.huecos).split("").join("  "), w / 2, geo.r + 6, geo.r * 1.1, PAPEL);
          c.restore();
        }
        // Intentos
        for (let f = 0; f < mm.intentos; f++) {
          const y = geo.y + (f + 1.5) * geo.alto, fila = f < filas.length ? filas[f] : f === filas.length ? actual : null;
          c.fillStyle = f === filas.length && !ganado && !perdido ? "rgba(232,179,58,0.25)" : "rgba(0,0,0,0.12)";
          c.fillRect(22, y - geo.alto / 2 + 2, ancho2 - 14, geo.alto - 4);
          for (let k = 0; k < mm.huecos; k++) {
            const x = geo.x + 20 + k * geo.r * 2.6, col = fila?.[k];
            c.beginPath(); c.arc(x, y, geo.r * 0.55, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.35)"; c.fill();
            if (col !== null && col !== undefined) { const key = `${f}-${k}`; let t = pops[key] ?? 1; if (t < 1) { t += dt * 5; pops[key] = t; } canica(c, col, x, y, geo.r * rebote(t)); }
            if (f === filas.length) zonas["h" + k] = { x: x - geo.r, y: y - geo.r, w: geo.r * 2, h: geo.r * 2 };
          }
          // Pistas: tinta (bien) y papel (otro sitio), en cuadrícula pequeña
          if (f < notas.length) {
            const nt = notas[f], px = ancho2 - 30, t = Math.min(1, (pops[`n${f}`] ?? 1)); if (t < 1) pops[`n${f}`] = t + dt * 3;
            const pts = [...Array(nt.negras).fill(TINTA), ...Array(nt.blancas).fill(PAPEL), ...Array(mm.huecos - nt.negras - nt.blancas).fill(null)];
            pts.forEach((col, q) => { const x = px + (q % 3) * 11 - 11, yy = y - 6 + Math.floor(q / 3) * 11; c.beginPath(); c.arc(x, yy, col ? 4.5 * rebote(t) : 3, 0, Math.PI * 2); c.fillStyle = col ?? "rgba(0,0,0,0.3)"; c.fill(); if (col) { c.lineWidth = 1.2; c.strokeStyle = TINTA; c.stroke(); } });
          }
        }
        // Paleta de canicas y botón comprobar
        const py = alto - abajo - paletaAlto + 4, pw = (ancho - 20 - 110) / mm.colores;
        for (let col = 0; col < mm.colores; col++) { const x = 10 + col * pw + pw / 2; zonas["c" + col] = { x: x - pw / 2, y: py, w: pw, h: paletaAlto - 8 }; canica(c, col, x, py + (paletaAlto - 8) / 2, Math.min(22, pw * 0.38)); }
        const listo = actual.every((x) => x !== null);
        zonas.comprobar = { x: ancho - 112, y: py + 4, w: 102, h: paletaAlto - 16 };
        panel(c, zonas.comprobar.x, zonas.comprobar.y, zonas.comprobar.w, zonas.comprobar.h, listo ? MOSTAZA : PAPEL_OSCURO, 12);
        letras(c, "Comprobar", zonas.comprobar.x + 51, zonas.comprobar.y + zonas.comprobar.h / 2 + 2, 15, TINTA, "center", false);
        // Mapa y pista
        const by = alto - 72;
        zonas.mapa = { x: 20, y: by, w: 110, h: 54 }; panel(c, 20, by, 110, 54, PAPEL, 12); letras(c, "Mapa", 75, by + 29, 16, TINTA, "center", false);
        zonas.pista = { x: ancho - 130, y: by, w: 110, h: 54 }; panel(c, ancho - 130, by, 110, 54, g.pistas > 0 ? PAPEL : PAPEL_OSCURO, 12);
        letras(c, `Pista (${g.pistas})`, ancho - 75, by + 29, 15, TINTA, "center", false);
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
          if (ganado || perdido) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.comprobar)) { comprobar(); return; }
          if (dentro(x, y, zonas.pista)) {
            const libres = [...Array(mm.huecos).keys()].filter((i) => sabidos[i] === undefined);
            if (g.pistas <= 0 || !libres.length) { ctx.sonar("error"); return; }
            const i = libres[0]; g.pistas--; datos.guardar(g); sabidos[i] = mm.codigo[i]; actual[i] = mm.codigo[i]; pops[`${filas.length}-${i}`] = 0;
            ctx.sonar("subir"); const z = zonas["h" + i]; if (z) fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 12, 1); return;
          }
          for (let col = 0; col < mm.colores; col++) if (dentro(x, y, zonas["c" + col])) {
            const i = actual.findIndex((v) => v === null);
            if (i < 0) { ctx.sonar("error"); return; }
            actual[i] = col; pops[`${filas.length}-${i}`] = 0; ctx.sonar("toque"); ctx.vibrar("suave"); return;
          }
          for (let k = 0; k < mm.huecos; k++) if (dentro(x, y, zonas["h" + k]) && actual[k] !== null && sabidos[k] === undefined) { actual[k] = null; ctx.sonar("toque"); return; }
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasMM(filas.length, mm.intentos), lineas: [`Descifrado en ${filas.length} ${filas.length === 1 ? "intento" : "intentos"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Código a salvo", lineas: ["Mira el código arriba y prueba otra vez"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
