// Puzle deslizante con el estilo común de los años 30: taller de juguetes, cuadros pintados partidos en fichas,
// deslizamiento animado (varias fichas de golpe), ver el cuadro entero, números de ayuda, pista y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { crear, deslizar, estrellasDe, nivel, pista, resuelto, semilla, type Nivel, type Tablero } from "./desliza-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

const CUADROS = [0, 1, 2, 3].map((i) => `desliza/de_cuadro_${i}`);
export function precargarDesliza(): void { precargar(["desliza/de_fondo", "desliza/de_mapa", ...CUADROS]); }
const datos = progreso("pp-desliza");

export const juegoDesliza: DefJuego = {
  id: "pp-desliza", titulo: "Puzle Deslizante", descripcion: "Desliza las fichas por el hueco hasta recomponer el cuadro. Cada vez más piezas.",
  imagen: "arte/desliza/de_cuadro_0.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarDesliza();
    return arrancar(lienzo, "pp-desliza", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "desliza/de_mapa", titulo: "Puzle Deslizante" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let nv: Nivel = nivel(1), t: Tablero = [], movs = 0, tFin = 0, ganado = false, numeros = true, ver = false, tGana = -1;
      let pos: { x: number; y: number }[] = []; // posición dibujada de cada ficha (en casillas), se acerca a la real
      let ayuda = -1, tAyuda = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        nv = nivel(k); t = crear(nv, semilla(k * 3109 + 5)); movs = 0; ganado = false; numeros = nv.numeros; ver = false; tGana = -1; ayuda = -1;
        pos = []; t.forEach((v, i) => { pos[v] = { x: i % nv.tam, y: Math.floor(i / nv.tam) }; });
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };

      const tocarFicha = (i: number) => {
        const n = deslizar(t, nv.tam, i);
        if (!n) { temblor.sacudir(3, 0.15); ctx.sonar("error"); return; }
        movs++; ayuda = -1;
        ctx.sonar(n > 1 ? "cartas" : "toque"); ctx.vibrar("suave");
        if (resuelto(t)) {
          ganado = true; tGana = 0;
          const est = estrellasDe(movs, nv.tam);
          superado(g, nv.n, est); datos.guardar(g); ctx.guardarMejor(nv.n); ctx.nivel(nv.n);
          ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1500);
        }
      };

      // ---------------------------------------------------------------- dibujo
      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "desliza/de_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        const par = nv.tam === 3 ? 30 : nv.tam === 4 ? 110 : 260;
        cabecera(c, ancho, `Nivel ${nv.n}`, `${nv.tam}×${nv.tam} fichas`, String(movs), "movimientos", { txt: `★★★ en ${par}`, color: movs <= par ? MOSTAZA : PAPEL });
        const zonaAlto = alto - 96 - 96;
        const lado = Math.min(ancho - 36, zonaAlto - 10), l = lado / nv.tam;
        tab = { x: (ancho - lado) / 2, y: 96 + (zonaAlto - lado) / 2, l };
        panel(c, tab.x - 12, tab.y - 12, lado + 24, lado + 24, "#6b4428", 16);
        c.fillStyle = "#3a2516"; c.fillRect(tab.x, tab.y, lado, lado);
        const img = arte(CUADROS[nv.cuadro]);
        const total = nv.tam * nv.tam;
        // Las fichas se deslizan con suavidad hacia su sitio
        t.forEach((v, i) => { const p = pos[v], ox = i % nv.tam, oy = Math.floor(i / nv.tam); p.x += (ox - p.x) * Math.min(1, dt * 18); p.y += (oy - p.y) * Math.min(1, dt * 18); });
        for (let v = 0; v < total; v++) {
          if (v === total - 1 && tGana < 0.3) continue; // el hueco; al ganar aparece la última ficha
          const p = pos[v], x = tab.x + p.x * l, y = tab.y + p.y * l, m = 2;
          const enSitio = t[Math.round(p.y) * nv.tam + Math.round(p.x)] === v && Math.round(p.y) * nv.tam + Math.round(p.x) === v;
          c.save();
          c.beginPath(); c.roundRect(x + m, y + m, l - m * 2, l - m * 2, 8); c.clip();
          if (img) {
            const sw = img.naturalWidth / nv.tam, sh = img.naturalHeight / nv.tam;
            c.drawImage(img, (v % nv.tam) * sw, Math.floor(v / nv.tam) * sh, sw, sh, x + m, y + m, l - m * 2, l - m * 2);
          } else { c.fillStyle = ["#e9c46a", "#e76f51", "#2a9d8f", "#8ab17d"][v % 4]; c.fillRect(x, y, l, l); }
          if (tGana >= 0) { const k = Math.max(0, Math.min(1, tGana * 2.5 - (p.x + p.y) * 0.12)); c.fillStyle = `rgba(255,255,255,${Math.sin(k * Math.PI) * 0.7})`; c.fillRect(x, y, l, l); }
          c.restore();
          if (tGana < 0) {
            c.beginPath(); c.roundRect(x + m, y + m, l - m * 2, l - m * 2, 8); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
            c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(x + m + 4, y + m + 3, l - m * 2 - 8, 3);
            if (numeros) {
              c.beginPath(); c.arc(x + 16, y + 16, 12, 0, Math.PI * 2); c.fillStyle = enSitio ? TEAL : PAPEL; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
              letras(c, String(v + 1), x + 16, y + 17, 13, enSitio ? PAPEL : TINTA, "center", false);
            }
          }
          if (ayuda === v) { tAyuda += dt; c.beginPath(); c.roundRect(x - 2, y - 2, l + 4, l + 4, 10); c.lineWidth = 5; c.strokeStyle = `rgba(232,179,58,${0.6 + Math.sin(tAyuda * 8) * 0.4})`; c.stroke(); }
        }
        if (tGana >= 0) tGana += dt;
        // Ver el cuadro entero mientras se mantiene pulsado «Ver»
        if (ver && img) {
          c.fillStyle = "rgba(29,20,16,0.6)"; c.fillRect(0, 0, ancho, alto);
          panel(c, tab.x - 12, tab.y - 12, lado + 24, lado + 24, PAPEL, 16);
          c.drawImage(img, tab.x, tab.y, lado, lado);
          letras(c, "Así queda", ancho / 2, tab.y - 30, 22, MOSTAZA);
        }
        Object.assign(zonas, botonera(c, ancho, alto, [
          { id: "mapa", txt: "Mapa" },
          { id: "ver", txt: "Ver", marcado: ver },
          { id: "numeros", txt: "Números", marcado: numeros },
          { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 },
        ], 84));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(nv.n + 1);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (ganado) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.ver)) { ver = true; ctx.sonar("toque"); return; }
          if (dentro(x, y, zonas.numeros)) { numeros = !numeros; ctx.sonar("toque"); return; }
          if (dentro(x, y, zonas.pista)) {
            if (g.pistas <= 0) { ctx.sonar("error"); return; }
            const i = pista(t, nv.tam);
            if (i < 0) return;
            g.pistas--; datos.guardar(g); ayuda = t[i]; tAyuda = 0; ctx.sonar("subir");
            return;
          }
          const ci = Math.floor((x - tab.x) / tab.l), fi = Math.floor((y - tab.y) / tab.l);
          if (ci >= 0 && ci < nv.tam && fi >= 0 && fi < nv.tam) tocarFicha(fi * nv.tam + ci);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          ver = false;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${nv.n}!`, estrellas: estrellasDe(movs, nv.tam), lineas: [`${movs} movimientos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
