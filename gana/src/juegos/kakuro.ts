// Kakuro con el estilo común de los años 30: despacho de matemático, tablero de papel, casillas de pista partidas
// en diagonal, la tira seleccionada se resalta, las tiras correctas se iluminan y las que fallan se ponen rojas.

import { arrancar, type DefJuego } from "./marco";
import { nivelKakuro, revisarKakuro, type Kakuro } from "./lote9-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

export function precargarKakuro(): void { precargar(["kakuro/ka_fondo", "kakuro/ka_mapa"]); }
const datos = progreso("pp-kakuro");

export const juegoKakuro: DefJuego = {
  id: "pp-kakuro", titulo: "Kakuro", descripcion: "Crucigrama de números: rellena con 1-9 sin repetir para que cada tira sume su pista.",
  imagen: "arte/kakuro/ka_fondo.webp", color: TEAL,
  crear(lienzo, base) {
    precargarKakuro();
    return arrancar(lienzo, "pp-kakuro", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "kakuro/ka_mapa", titulo: "Kakuro" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, k: Kakuro = nivelKakuro(1), v: number[] = [], sel = -1, tiempo = 0, tFin = 0, ganado = false, pistasUsadas = 0;
      let pop: Record<number, number> = {}, brillo: number[] = [], antesBien: boolean[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => {
        n = m; k = nivelKakuro(m); v = Array(k.tam * k.tam).fill(0); sel = v.findIndex((_, i) => !k.negras[i]); tiempo = 0; ganado = false; pistasUsadas = 0;
        pop = {}; brillo = k.tiras.map(() => 0); antesBien = k.tiras.map(() => false); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (pistasUsadas === 0 ? 3 : pistasUsadas <= 2 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % k.tam) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / k.tam) * tab.l + tab.l / 2 });

      const poner = (d: number) => {
        if (sel < 0 || ganado) return;
        v[sel] = d; pop[sel] = 0; ctx.sonar("toque"); ctx.vibrar("suave");
        const r = revisarKakuro(k, v);
        r.bien.forEach((b, t) => {
          if (b && !antesBien[t]) { brillo[t] = 1; ctx.sonar("moneda"); const p = centro(k.tiras[t].celdas[Math.floor(k.tiras[t].celdas.length / 2)]); fx.estallido(p.x, p.y, MOSTAZA, 8, 0.7); }
        });
        if (r.mal.some((m, t) => m && k.tiras[t].celdas.includes(sel))) { temblor.sacudir(3, 0.1); ctx.sonar("error"); }
        antesBien = r.bien;
        if (r.resuelto) {
          ganado = true;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 800);
        } else {
          // Salta a la siguiente casilla vacía de la misma tira horizontal
          const t = k.tiras.find((x) => x.horizontal && x.celdas.includes(sel));
          const sig = t?.celdas.find((c) => !v[c] && c > sel);
          if (d && sig !== undefined) sel = sig;
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!ganado && modo === "juego") tiempo += dt;
        fondoPintado(c, ancho, alto, "kakuro/ka_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
        const r = revisarKakuro(k, v);
        cabecera(c, ancho, `Nivel ${n}`, `${k.tam - 1}×${k.tam - 1} · ${r.bien.filter(Boolean).length}/${k.tiras.length} sumas`, `${mm}:${String(ss).padStart(2, "0")}`, "tiempo");
        const zonaAlto = alto - 96 - 84 - 70;
        const l = Math.floor(Math.min((ancho - 24) / k.tam, zonaAlto / k.tam));
        tab = { x: (ancho - l * k.tam) / 2, y: 96 + (zonaAlto - l * k.tam) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * k.tam + 16, l * k.tam + 16, PAPEL, 12);
        const tirasSel = k.tiras.map((t, i) => (t.celdas.includes(sel) ? i : -1)).filter((i) => i >= 0);
        for (let i = 0; i < k.tam * k.tam; i++) {
          const x = tab.x + (i % k.tam) * l, y = tab.y + Math.floor(i / k.tam) * l;
          if (k.negras[i]) {
            c.fillStyle = "#3a2516"; c.fillRect(x, y, l, l);
            const h = k.tiras.find((t) => t.horizontal && t.pista === i), vt = k.tiras.find((t) => !t.horizontal && t.pista === i);
            if (h || vt) { c.strokeStyle = PAPEL_OSCURO; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 2, y + 2); c.lineTo(x + l - 2, y + l - 2); c.stroke(); }
            if (h) letras(c, String(h.suma), x + l * 0.72, y + l * 0.3, l * 0.3, k.tiras.indexOf(h) >= 0 && r.bien[k.tiras.indexOf(h)] ? "#a8c64a" : PAPEL, "center", false);
            if (vt) letras(c, String(vt.suma), x + l * 0.3, y + l * 0.74, l * 0.3, r.bien[k.tiras.indexOf(vt)] ? "#a8c64a" : PAPEL, "center", false);
            continue;
          }
          let fondo = "#f7ecd4";
          if (tirasSel.some((t) => k.tiras[t].celdas.includes(i))) fondo = "#ecd9a8";
          k.tiras.forEach((t, ti) => { if (r.mal[ti] && t.celdas.includes(i)) fondo = "#f1b9a8"; });
          if (i === sel) fondo = MOSTAZA;
          c.fillStyle = fondo; c.fillRect(x, y, l, l);
          k.tiras.forEach((t, ti) => { if (brillo[ti] > 0 && t.celdas.includes(i)) { c.fillStyle = `rgba(255,255,255,${brillo[ti] * 0.7})`; c.fillRect(x, y, l, l); } });
          if (v[i]) { const t = pop[i] ?? 1; if (t < 1) pop[i] = t + dt * 3; letras(c, String(v[i]), x + l / 2, y + l / 2 + 2, l * 0.6 * rebote(t), TEAL, "center", false); }
        }
        brillo = brillo.map((b) => Math.max(0, b - dt * 1.5));
        c.strokeStyle = TINTA; c.lineWidth = 1.5;
        for (let q = 0; q <= k.tam; q++) { c.beginPath(); c.moveTo(tab.x + q * l, tab.y); c.lineTo(tab.x + q * l, tab.y + k.tam * l); c.moveTo(tab.x, tab.y + q * l); c.lineTo(tab.x + k.tam * l, tab.y + q * l); c.stroke(); }
        // Teclado 1-9 y borrar; con la tira seleccionada, lo que suma y lo que falta
        const ty = tab.y + k.tam * l + 14, tw = (ancho - 20) / 10;
        for (let d = 1; d <= 10; d++) {
          const z = { x: 10 + (d - 1) * tw + 2, y: ty, w: tw - 4, h: 52 };
          zonas["n" + d] = z;
          panel(c, z.x, z.y, z.w, z.h, d === 10 ? PAPEL_OSCURO : PAPEL, 10);
          letras(c, d === 10 ? "⌫" : String(d), z.x + z.w / 2, z.y + z.h / 2 + 2, d === 10 ? 20 : 22, TINTA, "center", false);
        }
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
            const falta = v.findIndex((d, i) => !k.negras[i] && d !== k.solucion[i]);
            if (g.pistas <= 0 || falta < 0) { ctx.sonar("error"); return; }
            g.pistas--; pistasUsadas++; datos.guardar(g); sel = falta; ctx.sonar("subir");
            const p = centro(falta); fx.estallido(p.x, p.y, MOSTAZA, 12, 1); poner(k.solucion[falta]); return;
          }
          for (let d = 1; d <= 10; d++) if (dentro(x, y, zonas["n" + d])) { poner(d === 10 ? 0 : d); return; }
          const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
          if (ci >= 0 && ci < k.tam && f >= 0 && f < k.tam && !k.negras[f * k.tam + ci]) { sel = f * k.tam + ci; ctx.sonar("toque"); }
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
            const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Tiempo ${mm}:${String(ss).padStart(2, "0")}`, pistasUsadas ? `${pistasUsadas} ${pistasUsadas === 1 ? "pista" : "pistas"}` : "Sin pistas"], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
