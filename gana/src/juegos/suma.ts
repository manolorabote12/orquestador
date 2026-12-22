// Suma Diez con el estilo común de los años 30: puesto de fruta, manzanas (RunPod) con números; arrastra un
// rectángulo que sume exactamente 10 y las manzanas saltan a la cesta; suma en vivo mientras arrastras, combos
// por grupos grandes, reloj, pistas y tablero que se rellena si no quedan jugadas; mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { COLS_S, FILAS_S, jugadasSuma, nivelSuma, sumaRect, type Rect } from "./lote13-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarSuma(): void { precargar(["suma/sd_fondo", "suma/sd_mapa", "suma/sd_manzana"]); }
const datos = progreso("pp-suma");

export const juegoSuma: DefJuego = {
  id: "pp-suma", titulo: "Suma Diez", descripcion: "Arrastra un rectángulo sobre manzanas que sumen exactamente 10 para recogerlas. ¡Recoge las que pide el nivel antes de que acabe el tiempo!",
  imagen: "arte/suma/sd_manzana.webp", color: ROJO,
  crear(lienzo, base) {
    precargarSuma();
    return arrancar(lienzo, "pp-suma", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "suma/sd_mapa", titulo: "Suma Diez" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: number[] = [], objetivo = 0, tiempo = 0, cogidas = 0, sel: { a: number; b: number } | null = null, ayuda: Rect | null = null, tFin = 0, ganado = false, acabado = false;
      let saltan: { x: number; y: number; vx: number; vy: number; v: number; t: number }[] = [], aparece: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; const nv = nivelSuma(m); t = nv.t; objetivo = nv.objetivo; tiempo = nv.tiempo; cogidas = 0; sel = null; ayuda = null; ganado = false; acabado = false; saltan = []; aparece = t.map((_, i) => -i * 0.008); fx = new Efectos(); modo = "juego"; ctx.sonar("cartas"); };
      const estrellas = () => (tiempo >= 40 ? 3 : tiempo >= 15 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien; sel = null;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 600);
      };
      const celda = (x: number, y: number) => { const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l); return cx >= 0 && cy >= 0 && cx < COLS_S && cy < FILAS_S ? cy * COLS_S + cx : -1; };
      const rect = (): Rect | null => { if (!sel) return null; const ax = sel.a % COLS_S, ay = Math.floor(sel.a / COLS_S), bx = sel.b % COLS_S, by = Math.floor(sel.b / COLS_S); return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) }; };
      const rellenar = () => {
        // Sin jugadas: las manzanas que quedan se barajan y los huecos se llenan con parejas
        const vacias = [...t.keys()].filter((i) => !t[i]);
        for (let k = 0; k + 1 < vacias.length; k += 2) { const a = 1 + Math.floor(Math.random() * 9); t[vacias[k]] = a; t[vacias[k + 1]] = 10 - a; aparece[vacias[k]] = 0; aparece[vacias[k + 1]] = 0; }
        ctx.sonar("cartas"); fx.numero(ctx.ancho / 2, ctx.alto / 2, "¡Más manzanas!", MOSTAZA, 24);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) { tiempo -= dt; if (tiempo <= 0) { tiempo = 0; acabar(cogidas >= objetivo); } }
        fondoPintado(c, ancho, alto, "suma/sd_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `Recoge ${objetivo} manzanas`, String(cogidas), "manzanas", { txt: `⏱ ${Math.ceil(tiempo)}`, color: tiempo < 15 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, cogidas / objetivo), cogidas >= objetivo ? "#7a9a3a" : MOSTAZA);
        const l = Math.floor(Math.min((ancho - 24) / COLS_S, (alto - 110 - 110) / FILAS_S));
        tab = { x: (ancho - l * COLS_S) / 2, y: 110 + (alto - 110 - 110 - l * FILAS_S) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * COLS_S + 16, l * FILAS_S + 16, "rgba(107,66,38,0.85)", 12);
        const r = rect(), suma = r ? sumaRect(t, r) : 0;
        if (r) { c.fillStyle = suma === 10 ? "rgba(122,154,58,0.45)" : suma > 10 ? "rgba(201,62,42,0.35)" : "rgba(242,227,194,0.35)"; c.fillRect(tab.x + r.x0 * l, tab.y + r.y0 * l, (r.x1 - r.x0 + 1) * l, (r.y1 - r.y0 + 1) * l); }
        if (ayuda) { c.strokeStyle = `rgba(232,179,58,${0.6 + Math.sin(reloj * 8) * 0.4})`; c.lineWidth = 4; c.strokeRect(tab.x + ayuda.x0 * l, tab.y + ayuda.y0 * l, (ayuda.x1 - ayuda.x0 + 1) * l, (ayuda.y1 - ayuda.y0 + 1) * l); }
        for (let i = 0; i < t.length; i++) {
          if (!t[i]) continue;
          aparece[i] = Math.min(1, aparece[i] + dt * 4);
          if (aparece[i] <= 0) continue;
          const x = tab.x + (i % COLS_S + 0.5) * l, y = tab.y + (Math.floor(i / COLS_S) + 0.5) * l, k = aparece[i], e = 0.92 * (k < 1 ? 1 + Math.sin(k * Math.PI) * 0.2 : 1);
          const dentroSel = r && i % COLS_S >= r.x0 && i % COLS_S <= r.x1 && Math.floor(i / COLS_S) >= r.y0 && Math.floor(i / COLS_S) <= r.y1;
          sprite(c, "suma/sd_manzana", x, y + (dentroSel ? -3 : 0), l * e * (dentroSel ? 1.08 : 1));
          letras(c, String(t[i]), x, y + l * 0.1 + (dentroSel ? -3 : 0), l * 0.42, PAPEL);
        }
        for (const s of saltan) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt; s.t -= dt; sprite(c, "suma/sd_manzana", s.x, s.y, l * 0.9, { giro: s.t * 6, alfa: Math.min(1, s.t * 2) }); }
        saltan = saltan.filter((s) => s.t > 0);
        if (r) { const ultimo = { x: tab.x + (r.x1 + 1) * l, y: tab.y + r.y0 * l }; panel(c, Math.min(ancho - 60, ultimo.x - 10), ultimo.y - 40, 50, 34, suma === 10 ? "#7a9a3a" : suma > 10 ? ROJO : PAPEL, 10); letras(c, String(suma), Math.min(ancho - 60, ultimo.x - 10) + 25, ultimo.y - 23, 18, suma === 10 || suma > 10 ? PAPEL : TINTA); }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 120));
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
          if (acabado) return;
          if (y < 84 && x < 140 || dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.pista)) {
            const js = jugadasSuma(t, 1);
            if (g.pistas <= 0 || !js.length) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); ayuda = js[0]; ctx.sonar("subir"); return;
          }
          const i = celda(x, y); if (i >= 0) { sel = { a: i, b: i }; ctx.sonar("toque"); }
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!sel) return;
          const cx = Math.max(0, Math.min(COLS_S - 1, Math.floor((x - tab.x) / tab.l))), cy = Math.max(0, Math.min(FILAS_S - 1, Math.floor((y - tab.y) / tab.l)));
          const b = cy * COLS_S + cx; if (b !== sel.b) { sel.b = b; const r = rect()!; if (sumaRect(t, r) === 10) ctx.vibrar("suave"); }
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          const r = rect(); sel = null;
          if (!r || acabado) return;
          const s = sumaRect(t, r);
          if (s !== 10) { if (r.x1 > r.x0 || r.y1 > r.y0) { ctx.sonar("error"); temblor.sacudir(2, 0.1); } return; }
          let cuantas = 0;
          for (let yy = r.y0; yy <= r.y1; yy++) for (let xx = r.x0; xx <= r.x1; xx++) {
            const i = yy * COLS_S + xx; if (!t[i]) continue;
            cuantas++; t[i] = 0;
            const px = tab.x + (xx + 0.5) * tab.l, py = tab.y + (yy + 0.5) * tab.l;
            saltan.push({ x: px, y: py, vx: (Math.random() - 0.5) * 200, vy: -300 - Math.random() * 150, v: 0, t: 1 });
          }
          cogidas += cuantas; ayuda = null;
          const cx = tab.x + ((r.x0 + r.x1) / 2 + 0.5) * tab.l, cy = tab.y + ((r.y0 + r.y1) / 2 + 0.5) * tab.l;
          fx.estallido(cx, cy, cuantas >= 4 ? MOSTAZA : ROJO, 6 + cuantas * 3, 0.8);
          fx.numero(cx, cy - 20, cuantas >= 4 ? `¡+${cuantas} combo!` : `+${cuantas}`, MOSTAZA, cuantas >= 4 ? 26 : 20);
          ctx.sonar(cuantas >= 4 ? "combo" : "moneda"); ctx.vibrar("suave");
          if (cuantas >= 4) { tiempo += 3; temblor.sacudir(3, 0.15); }
          if (cogidas >= objetivo) acabar(true);
          else if (!jugadasSuma(t, 1).length) rellenar();
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${cogidas} manzanas · sobraron ${Math.ceil(tiempo)} s`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se acabó el tiempo!", lineas: [`${cogidas} de ${objetivo} manzanas`, "Los grupos de 4 o más dan +3 s"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
