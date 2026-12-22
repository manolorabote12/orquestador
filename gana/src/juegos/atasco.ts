// Atasco con el estilo común de los años 30: patio de aparcamiento visto desde arriba, coches y camiones (RunPod)
// que sólo se deslizan por su carril; arrastra para moverlos y saca el coche rojo por la salida. Niveles con
// solución comprobada y mínimo de movimientos, deshacer, pistas de la solución óptima y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { FILA_SALIDA, TAM_A, destinos, libreRojo, nivelAtasco, pistaAtasco, type Coche } from "./lote15-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarAtasco(): void { precargar(["atasco/at_fondo", "atasco/at_mapa", "atasco/at_coche", "atasco/at_rojo"]); }
const datos = progreso("pp-atasco");
const TINTES = ["none", "hue-rotate(0deg)", "hue-rotate(60deg)", "hue-rotate(110deg)", "hue-rotate(250deg) saturate(1.4)", "hue-rotate(300deg)"];

export const juegoAtasco: DefJuego = {
  id: "pp-atasco", titulo: "Atasco", descripcion: "Arrastra los coches por su carril para abrir paso y saca el coche rojo por la salida de la derecha.",
  imagen: "arte/atasco/at_coche.webp", color: ROJO,
  crear(lienzo, base) {
    precargarAtasco();
    return arrancar(lienzo, "pp-atasco", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "atasco/at_mapa", titulo: "Atasco" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, cs: Coche[] = [], minimo = 0, movs = 0, historia: Coche[][] = [], arrastre: { i: number; x0: number; y0: number; base: number; opciones: number[] } | null = null;
      let dib: { x: number; y: number }[] = [], tFin = 0, ganado = false, saliendo = 0, ayuda: { i: number; p: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; const a = nivelAtasco(m); cs = a.coches; minimo = a.minimo; movs = 0; historia = []; arrastre = null; dib = cs.map((c) => ({ x: c.x, y: c.y })); ganado = false; saliendo = 0; ayuda = null; fx = new Efectos(); modo = "juego"; ctx.sonar("motor"); };
      const estrellas = () => (movs <= minimo ? 3 : movs <= minimo + 4 ? 2 : 1);

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "atasco/at_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Se puede en ${minimo}`, String(movs), "movimientos", { txt: "★★★ en " + minimo, color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 70) / TAM_A, (alto - 96 - 140) / TAM_A));
        tab = { x: (ancho - l * TAM_A) / 2 - 10, y: 110 + (alto - 96 - 140 - l * TAM_A) / 2, l };
        panel(c, tab.x - 12, tab.y - 12, l * TAM_A + 24, l * TAM_A + 24, "#5b5450", 14);
        c.fillStyle = "#8a8378"; c.fillRect(tab.x, tab.y, l * TAM_A, l * TAM_A);
        for (let i = 0; i < TAM_A * TAM_A; i++) { const x = tab.x + (i % TAM_A) * l, y = tab.y + Math.floor(i / TAM_A) * l; c.strokeStyle = "rgba(242,227,194,0.25)"; c.setLineDash([6, 6]); c.lineWidth = 1.5; c.strokeRect(x + 2, y + 2, l - 4, l - 4); c.setLineDash([]); }
        // Salida con flechas
        const ys = tab.y + FILA_SALIDA * l;
        c.fillStyle = "#8a8378"; c.fillRect(tab.x + l * TAM_A, ys, 26, l);
        for (let k = 0; k < 3; k++) { const ax = tab.x + l * TAM_A + 4 + ((reloj * 30 + k * 10) % 30); c.fillStyle = `rgba(232,179,58,${0.9 - k * 0.25})`; c.beginPath(); c.moveTo(ax, ys + l / 2 - 8); c.lineTo(ax + 10, ys + l / 2); c.lineTo(ax, ys + l / 2 + 8); c.fill(); }
        letras(c, "SALIDA", tab.x + l * TAM_A + 14, ys - 10, 11, MOSTAZA);
        if (ayuda) { const h = cs[ayuda.i]; c.strokeStyle = `rgba(232,179,58,${0.6 + Math.sin(reloj * 8) * 0.4})`; c.lineWidth = 4; c.setLineDash([8, 5]); const px = h.horiz ? ayuda.p : h.x, py = h.horiz ? h.y : ayuda.p; c.strokeRect(tab.x + px * l + 3, tab.y + py * l + 3, (h.horiz ? h.largo : 1) * l - 6, (h.horiz ? 1 : h.largo) * l - 6); c.setLineDash([]); }
        cs.forEach((h, i) => {
          const d = dib[i], ar = arrastre?.i === i;
          if (!ar) { d.x += (h.x - d.x) * Math.min(1, dt * 18); d.y += (h.y - d.y) * Math.min(1, dt * 18); }
          let x = tab.x + d.x * l, y = tab.y + d.y * l;
          if (i === 0 && saliendo > 0) x += saliendo * saliendo * 600;
          const w = (h.horiz ? h.largo : 1) * l, hh = (h.horiz ? 1 : h.largo) * l, cx = x + w / 2, cy = y + hh / 2;
          c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.roundRect(x + 6, y + 8, w - 8, hh - 8, 10); c.fill();
          c.save(); c.translate(cx, cy); if (!h.horiz) c.rotate(Math.PI / 2);
          // Un mismo coche de RunPod: el rojo es una variante de color hecha a partir de él; los demás llevan filtro de color y los de tres casillas van alargados
          if (i > 0) c.filter = TINTES[i % TINTES.length];
          const e = h.largo === 3 ? 0.737 : 0.9;
          sprite(c, i === 0 ? "atasco/at_rojo" : "atasco/at_coche", 0, 0, h.largo * l * 0.94 * Math.sqrt(e) * (ar ? 1.04 : 1), { estirar: e });
          c.restore();
        });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "deshacer", txt: "Deshacer", activo: historia.length > 0 }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        if (!movs) letras(c, "Arrastra los coches por su carril", ancho / 2, tab.y + l * TAM_A + 30, 15, PAPEL);
        if (saliendo > 0) saliendo += dt;
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      const cocheEn = (x: number, y: number) => {
        const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l);
        return cs.findIndex((h) => (h.horiz ? cy === h.y && cx >= h.x && cx < h.x + h.largo : cx === h.x && cy >= h.y && cy < h.y + h.largo));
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
          if (dentro(x, y, zonas.deshacer)) { const h = historia.pop(); if (h) { cs = h; movs++; ayuda = null; ctx.sonar("cartas"); } return; }
          if (dentro(x, y, zonas.pista)) { const p = pistaAtasco(cs); if (g.pistas <= 0 || !p) { ctx.sonar("error"); return; } g.pistas--; datos.guardar(g); ayuda = p; ctx.sonar("subir"); return; }
          const i = cocheEn(x, y);
          if (i < 0) return;
          const h = cs[i];
          arrastre = { i, x0: x, y0: y, base: h.horiz ? h.x : h.y, opciones: [h.horiz ? h.x : h.y, ...destinos(cs, i)] };
          ctx.sonar("toque");
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!arrastre) return;
          const h = cs[arrastre.i], d = ((h.horiz ? x - arrastre.x0 : y - arrastre.y0) / tab.l), min = Math.min(...arrastre.opciones), max = Math.max(...arrastre.opciones);
          const pos = Math.max(min, Math.min(max, arrastre.base + d));
          // Se dibuja siguiendo al dedo pero sin atravesar otros coches
          if (h.horiz) dib[arrastre.i].x = pos; else dib[arrastre.i].y = pos;
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (!arrastre) return;
          const i = arrastre.i, h = cs[i], actual = h.horiz ? dib[i].x : dib[i].y;
          const destino = arrastre.opciones.reduce((m, p) => (Math.abs(p - actual) < Math.abs(m - actual) ? p : m), arrastre.opciones[0]);
          if (destino !== (h.horiz ? h.x : h.y)) {
            historia.push(cs.map((c) => ({ ...c }))); if (h.horiz) h.x = destino; else h.y = destino; movs++; ayuda = null;
            ctx.sonar("motor"); ctx.vibrar("suave");
            if (libreRojo(cs)) {
              ganado = true; saliendo = 0.01; ctx.sonar("combo"); temblor.sacudir(3, 0.2);
              superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
              setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 900);
            }
          } else ctx.sonar("golpe");
          arrastre = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${movs} movimientos (mínimo ${minimo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
