// Sopa de Letras con el estilo común de los años 30: biblioteca, tablero de papel, temas, selección arrastrando
// con cápsula de color, palabras tachadas, pista y mapa de niveles (más grande y con diagonales y del revés).

import { arrancar, type DefJuego } from "./marco";
import { buscar, linea, nivelSopa, type Sopa } from "./lote5-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarSopa(): void { precargar(["sopa/so_fondo", "sopa/so_mapa"]); }
const datos = progreso("pp-sopa");
const TINTAS = ["rgba(217,65,43,0.45)", "rgba(47,143,131,0.45)", "rgba(232,179,58,0.55)", "rgba(79,111,168,0.45)", "rgba(122,154,58,0.5)", "rgba(142,91,181,0.45)"];

export const juegoSopa: DefJuego = {
  id: "pp-sopa", titulo: "Sopa de Letras", descripcion: "Encuentra las palabras escondidas del tema arrastrando el dedo. Cada vez más grandes, en diagonal y del revés.",
  imagen: "arte/sopa/so_fondo.webp", color: TEAL,
  crear(lienzo, base) {
    precargarSopa();
    return arrancar(lienzo, "pp-sopa", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "sopa/so_mapa", titulo: "Sopa de Letras" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, s: Sopa = nivelSopa(1), hechas = new Set<string>(), encontradas: { celdas: number[]; color: string; t: number }[] = [];
      let sel: { a: number; b: number } | null = null, tiempo = 0, tFin = 0, ganado = false, pistaCelda = -1, tPista = 0, pistasUsadas = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        n = k; s = nivelSopa(k); hechas = new Set(); encontradas = []; sel = null; tiempo = 0; ganado = false; pistaCelda = -1; pistasUsadas = 0;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const par = () => s.palabras.length * 18;
      const estrellas = () => (tiempo <= par() && !pistasUsadas ? 3 : tiempo <= par() * 1.6 ? 2 : 1);
      const celda = (x: number, y: number) => {
        const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
        return ci >= 0 && ci < s.tam && f >= 0 && f < s.tam ? f * s.tam + ci : -1;
      };
      const centro = (i: number) => ({ x: tab.x + (i % s.tam) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / s.tam) * tab.l + tab.l / 2 });

      const capsula = (c: CanvasRenderingContext2D, cs: number[], color: string, borde = false) => {
        const a = centro(cs[0]), b = centro(cs[cs.length - 1]);
        c.lineCap = "round"; c.lineWidth = tab.l * 0.78; c.strokeStyle = color;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        if (borde) { c.lineWidth = 2; c.strokeStyle = TINTA; const ang = Math.atan2(b.y - a.y, b.x - a.x), r = tab.l * 0.39; c.beginPath(); c.arc(a.x, a.y, r, ang + Math.PI / 2, ang + Math.PI * 1.5); c.arc(b.x, b.y, r, ang - Math.PI / 2, ang + Math.PI / 2); c.closePath(); c.stroke(); }
        c.lineCap = "butt";
      };

      const terminar = () => {
        if (!sel) return;
        const cs = linea(s.tam, sel.a, sel.b);
        sel = null;
        if (!cs || cs.length < 2) return;
        const p = buscar(s, cs, hechas);
        if (!p) { temblor.sacudir(4, 0.15); ctx.sonar("error"); return; }
        hechas.add(p);
        encontradas.push({ celdas: cs, color: TINTAS[encontradas.length % TINTAS.length], t: 0 });
        const m = centro(cs[Math.floor(cs.length / 2)]);
        cs.forEach((c, i) => setTimeout(() => { const q = centro(c); fx.estallido(q.x, q.y, MOSTAZA, 3, 0.5); }, i * 40));
        fx.numero(m.x, m.y - 20, p, MOSTAZA, 20);
        ctx.sonar(hechas.size === s.palabras.length ? "combo" : "moneda"); ctx.vibrar("suave");
        if (pistaCelda >= 0 && cs.includes(pistaCelda)) pistaCelda = -1;
        if (hechas.size === s.palabras.length) {
          ganado = true;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 800);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!ganado && modo === "juego") tiempo += dt;
        fondoPintado(c, ancho, alto, "sopa/so_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
        cabecera(c, ancho, `Nivel ${n}`, `Tema: ${s.tema}`, `${mm}:${String(ss).padStart(2, "0")}`, "tiempo", { txt: `${hechas.size}/${s.palabras.length}`, color: MOSTAZA });
        // Lista de palabras (abajo del tablero) y tablero lo más grande posible
        const filasLista = Math.ceil(s.palabras.length / 3), listaAlto = filasLista * 26 + 16;
        const zonaAlto = alto - 96 - 92 - listaAlto - 10;
        const l = Math.floor(Math.min((ancho - 28) / s.tam, zonaAlto / s.tam));
        tab = { x: (ancho - l * s.tam) / 2, y: 96 + (zonaAlto - l * s.tam) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * s.tam + 16, l * s.tam + 16, PAPEL, 12);
        for (const e of encontradas) { e.t = Math.min(1, e.t + dt * 4); c.globalAlpha = e.t; capsula(c, e.celdas, e.color); c.globalAlpha = 1; }
        if (sel) { const cs = linea(s.tam, sel.a, sel.b); capsula(c, cs ?? [sel.a], cs ? "rgba(232,179,58,0.6)" : "rgba(29,20,16,0.15)", true); }
        if (pistaCelda >= 0) { tPista += dt; const q = centro(pistaCelda); c.beginPath(); c.arc(q.x, q.y, l * (0.45 + Math.sin(tPista * 8) * 0.06), 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = ROJO; c.stroke(); }
        for (let i = 0; i < s.tam * s.tam; i++) { const q = centro(i); letras(c, s.letras[i], q.x, q.y + 2, l * 0.55, TINTA, "center", false); }
        // Lista: tachadas las encontradas
        const ly = tab.y + l * s.tam + 18, cw = (ancho - 20) / 3;
        panel(c, 10, ly - 6, ancho - 20, listaAlto, PAPEL_OSCURO, 12);
        s.palabras.forEach((w, i) => {
          const x = 10 + (i % 3) * cw + cw / 2, y = ly + 12 + Math.floor(i / 3) * 26, ok = hechas.has(w.p);
          letras(c, w.p, x, y, 14, ok ? "#a8977a" : TINTA, "center", false);
          if (ok) { c.font = `14px 'Luckiest Guy', sans-serif`; const ww = c.measureText(w.p).width; c.strokeStyle = ROJO; c.lineWidth = 2; c.beginPath(); c.moveTo(x - ww / 2 - 2, y); c.lineTo(x + ww / 2 + 2, y); c.stroke(); }
        });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 120));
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
          if (dentro(x, y, zonas.pista)) {
            const falta = s.palabras.find((w) => !hechas.has(w.p));
            if (g.pistas <= 0 || !falta) { ctx.sonar("error"); return; }
            g.pistas--; pistasUsadas++; datos.guardar(g); pistaCelda = falta.celdas[0]; tPista = 0; ctx.sonar("subir");
            return;
          }
          const i = celda(x, y);
          if (i >= 0) { sel = { a: i, b: i }; ctx.sonar("toque"); }
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!sel) return;
          const i = celda(x, y);
          if (i >= 0 && i !== sel.b) { sel.b = i; ctx.vibrar("suave"); }
        },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          terminar();
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${s.palabras.length} palabras de «${s.tema}»`, `Tiempo ${mm}:${String(ss).padStart(2, "0")}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
