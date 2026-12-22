// Espejos con el estilo común de los años 30: desván de inventor, un farol (RunPod) lanza un rayo de luz; toca los
// espejos para girarlos y guiar el rayo hasta encender todos los cristales. Espejos fijos con tornillos, muros,
// rayo que brilla y vibra, cristales que se iluminan, pistas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { cristalesEspejos, nivelEspejos, trazarRayo, type Espejos } from "./lote15-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarEspejos(): void { precargar(["espejos/es_fondo", "espejos/es_mapa", "espejos/es_espejo", "espejos/es_farol", "espejos/es_cristal"]); }
const datos = progreso("pp-espejos");

export const juegoEspejos: DefJuego = {
  id: "pp-espejos", titulo: "Espejos", descripcion: "Toca los espejos para girarlos y lleva el rayo de luz del farol hasta todos los cristales.",
  imagen: "arte/espejos/es_cristal.webp", color: "#3f5f97",
  crear(lienzo, base) {
    precargarEspejos();
    return arrancar(lienzo, "pp-espejos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "espejos/es_mapa", titulo: "Espejos" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, e: Espejos = nivelEspejos(1), toques = 0, total = 0, encendidos = new Set<number>(), giro: number[] = [], tFin = 0, ganado = false, ayuda = -1, solucion: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => {
        n = m; e = nivelEspejos(m); toques = 0; total = cristalesEspejos(e); encendidos = trazarRayo(e).encendidos; giro = e.t.map((v) => (v === 1 ? 1 : 0)); ganado = false; ayuda = -1; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
        // Solución para las pistas: probar combinaciones de los espejos móviles (pocos)
        const movibles = e.t.map((v, i) => ((v === 1 || v === 2) && !e.fijo[i] ? i : -1)).filter((i) => i >= 0);
        solucion = [];
        if (movibles.length <= 16) for (let mm = 0; mm < 1 << movibles.length; mm++) { const c = { ...e, t: [...e.t] }; movibles.forEach((i, k) => (c.t[i] = mm & (1 << k) ? 1 : 2)); if (trazarRayo(c).encendidos.size === total) { solucion = [...c.t]; break; } }
      };
      const estrellas = () => (toques <= 6 ? 3 : toques <= 12 ? 2 : 1);
      const centro = (x: number, y: number) => ({ x: tab.x + (x + 0.5) * tab.l, y: tab.y + (y + 0.5) * tab.l });

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "espejos/es_fondo", 0.55);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${total} ${total === 1 ? "cristal" : "cristales"}`, `${encendidos.size}/${total}`, "encendidos", { txt: `${toques} toques`, color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 60) / e.cols, (alto - 96 - 130) / e.filas));
        tab = { x: (ancho - l * e.cols) / 2 + 12, y: 108 + (alto - 96 - 130 - l * e.filas) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * e.cols + 16, l * e.filas + 16, "rgba(40,30,24,0.85)", 12);
        for (let i = 0; i < e.t.length; i++) { const x = tab.x + (i % e.cols) * l, y = tab.y + Math.floor(i / e.cols) * l; c.strokeStyle = "rgba(242,227,194,0.08)"; c.lineWidth = 1; c.strokeRect(x, y, l, l); if (i === ayuda) { c.fillStyle = `rgba(232,179,58,${0.35 + Math.sin(reloj * 8) * 0.2})`; c.fillRect(x, y, l, l); } }
        // Rayo
        const { camino } = trazarRayo(e), pts = camino.map((p) => centro(p.x, p.y));
        c.lineCap = "round"; c.lineJoin = "round";
        for (const [w, col] of [[14, "rgba(255,220,120,0.18)"], [7, "rgba(255,210,90,0.55)"], [2.5, "#fffbe6"]] as [number, string][]) { c.lineWidth = w + Math.sin(reloj * 20) * (w > 10 ? 2 : 0); c.strokeStyle = col; c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }
        if (Math.random() < 0.4 && pts.length > 1) { const k = 1 + Math.floor(Math.random() * (pts.length - 1)), f = Math.random(); fx.estallido(pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f, pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f, "#fff3c4", 1, 0.25); }
        // Farol
        { const p = centro(e.farol.x, e.farol.y); sprite(c, "espejos/es_farol", p.x + 4, p.y, l * 0.9, { estirar: 1 + Math.sin(reloj * 4) * 0.03 }); }
        for (let i = 0; i < e.t.length; i++) {
          const v = e.t[i], x = i % e.cols, y = Math.floor(i / e.cols), p = centro(x, y);
          if (v === 3) { c.fillStyle = "#6e6458"; c.fillRect(p.x - l / 2 + 2, p.y - l / 2 + 2, l - 4, l - 4); c.strokeStyle = TINTA; c.lineWidth = 2; c.strokeRect(p.x - l / 2 + 2, p.y - l / 2 + 2, l - 4, l - 4); c.strokeStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.moveTo(p.x - l / 2 + 2, p.y); c.lineTo(p.x + l / 2 - 2, p.y); c.moveTo(p.x, p.y - l / 2 + 2); c.lineTo(p.x, p.y); c.stroke(); }
          if (v === 4) { const on = encendidos.has(i); if (on) { const gr = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, l * 0.7); gr.addColorStop(0, "rgba(140,200,255,0.7)"); gr.addColorStop(1, "rgba(140,200,255,0)"); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, l * 0.7, 0, Math.PI * 2); c.fill(); } sprite(c, "espejos/es_cristal", p.x, p.y, l * 0.78 * (on ? 1 + Math.sin(reloj * 6) * 0.06 : 0.9), { alfa: on ? 1 : 0.55 }); }
          if (v === 1 || v === 2) {
            // El giro dibujado persigue al real (cuarto de vuelta animado)
            const objetivo = v === 1 ? 1 : 0; giro[i] += (objetivo - giro[i]) * Math.min(1, dt * 14);
            const a = -Math.PI / 4 + giro[i] * Math.PI / 2 - Math.PI / 2 + Math.PI / 2;
            sprite(c, "espejos/es_espejo", p.x, p.y, l * 0.86);
            c.save(); c.translate(p.x, p.y); c.rotate(a + Math.PI / 2);
            c.lineCap = "round"; c.lineWidth = 7; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(-l * 0.38, 0); c.lineTo(l * 0.38, 0); c.stroke();
            c.lineWidth = 4; c.strokeStyle = "#dff3ff"; c.stroke();
            c.restore();
            if (e.fijo[i]) for (const [dx, dy] of [[-1, -1], [1, 1]]) { c.beginPath(); c.arc(p.x + dx * l * 0.3, p.y + dy * l * 0.3 * (v === 1 ? -1 : 1), 3.5, 0, Math.PI * 2); c.fillStyle = "#b8a37a"; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 1.2; c.stroke(); }
          }
        }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && solucion.length > 0 }], 120));
        if (!toques) letras(c, "Toca un espejo para girarlo", ancho / 2, tab.y + l * e.filas + 24, 15, PAPEL);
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
            const mal = e.t.findIndex((v, i) => (v === 1 || v === 2) && !e.fijo[i] && solucion[i] !== v);
            if (g.pistas <= 0 || mal < 0) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); ayuda = mal; ctx.sonar("subir"); return;
          }
          const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l);
          if (cx < 0 || cy < 0 || cx >= e.cols || cy >= e.filas) return;
          const i = cy * e.cols + cx, v = e.t[i];
          if (v !== 1 && v !== 2) return;
          if (e.fijo[i]) { ctx.sonar("error"); temblor.sacudir(2, 0.1); return; }
          e.t[i] = 3 - v; toques++; if (ayuda === i) ayuda = -1; ctx.sonar("toque"); ctx.vibrar("suave");
          const antes = encendidos.size; encendidos = trazarRayo(e).encendidos;
          if (encendidos.size > antes) { ctx.sonar("cristal"); for (const q of encendidos) { const p = centro(q % e.cols, Math.floor(q / e.cols)); fx.estallido(p.x, p.y, "#8fc6ff", 8, 0.6); } }
          if (encendidos.size === total) {
            ganado = true; ctx.sonar("combo"); superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 900);
          }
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
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${total} ${total === 1 ? "cristal encendido" : "cristales encendidos"} en ${toques} toques`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
