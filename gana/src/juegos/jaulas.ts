// Jaulas de Números con el estilo común de los años 30: pizarra de clase; rellena el cuadro sin repetir número en
// fila ni columna y haciendo que cada jaula dé su resultado con su operación. Toca una casilla y luego un número;
// repetidos en rojo, jaulas cumplidas en verde, pistas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { cumpleJaula, nivelJaulas, resueltoJaulas, type Jaulas } from "./lote17-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarJaulas(): void { precargar(["jaulas/jn_fondo", "jaulas/jn_mapa"]); }
const datos = progreso("pp-jaulas");
const VERDE = "#5f8a2a";

export const juegoJaulas: DefJuego = {
  id: "pp-jaulas", titulo: "Jaulas de Números", descripcion: "Sin repetir en fila ni columna, haz que cada jaula dé su número con su operación (+ − × ÷). Toca casilla y número.",
  imagen: "arte/dulce/dz_estrella.webp", color: "#2f4a3a",
  crear(lienzo, base) {
    precargarJaulas();
    return arrancar(lienzo, "pp-jaulas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "jaulas/jn_mapa", titulo: "Jaulas de Números" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, J: Jaulas = nivelJaulas(1), t: number[] = [], sel = 0, errores = 0, tFin = 0, ganado = false, pulso: number[] = [], tiempo = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; J = nivelJaulas(m); t = Array(J.tam * J.tam).fill(0); sel = 0; errores = 0; ganado = false; tiempo = 0; pulso = t.map(() => 0); fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (errores === 0 ? 3 : errores <= 3 ? 2 : 1);
      const jaulaDe = (i: number) => J.jaulas.find((j) => j.celdas.includes(i))!;
      const repetido = (i: number) => { const v = t[i]; if (!v) return false; const f = Math.floor(i / J.tam), c = i % J.tam; for (let k = 0; k < J.tam; k++) { if (k !== c && t[f * J.tam + k] === v) return true; if (k !== f && t[k * J.tam + c] === v) return true; } return false; };
      const poner = (v: number) => {
        if (ganado) return;
        t[sel] = v; pulso[sel] = 1; ctx.sonar(v ? "toque" : "cartas");
        if (v && repetido(sel)) { errores++; temblor.sacudir(2, 0.1); ctx.sonar("error"); }
        const j = jaulaDe(sel);
        if (v && cumpleJaula(j, j.celdas.map((q) => t[q]))) { ctx.sonar("moneda"); for (const q of j.celdas) { const p = { x: tab.x + (q % J.tam + 0.5) * tab.l, y: tab.y + (Math.floor(q / J.tam) + 0.5) * tab.l }; fx.estallido(p.x, p.y, VERDE, 4, 0.4); } }
        if (resueltoJaulas(J, t)) {
          ganado = true; ctx.sonar("combo"); superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 700);
        } else {
          // Salta sola a la siguiente casilla vacía de la misma jaula
          const libre = j.celdas.find((q) => !t[q]); if (v && libre !== undefined) sel = libre;
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!ganado) tiempo += dt;
        fondoPintado(c, ancho, alto, "jaulas/jn_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${J.tam}×${J.tam} · ${J.jaulas.length} jaulas`, `${Math.floor(tiempo)}`, "segundos", { txt: errores ? `${errores} fallos` : "sin fallos", color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 24) / J.tam, (alto - 96 - 220) / J.tam));
        tab = { x: (ancho - l * J.tam) / 2, y: 106 + (alto - 96 - 220 - l * J.tam) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * J.tam + 16, l * J.tam + 16, "#2f4a3a", 10);
        for (let i = 0; i < t.length; i++) {
          const x = tab.x + (i % J.tam) * l, y = tab.y + Math.floor(i / J.tam) * l, j = jaulaDe(i), ok = cumpleJaula(j, j.celdas.map((q) => t[q]));
          c.fillStyle = i === sel ? "rgba(232,179,58,0.45)" : ok ? "rgba(95,138,42,0.35)" : "rgba(242,227,194,0.08)"; c.fillRect(x, y, l, l);
          c.strokeStyle = "rgba(242,227,194,0.25)"; c.lineWidth = 1; c.strokeRect(x, y, l, l);
          pulso[i] = Math.max(0, pulso[i] - dt * 4);
          if (t[i]) letras(c, String(t[i]), x + l / 2, y + l * 0.58, l * 0.46 * (1 + pulso[i] * 0.3), repetido(i) ? "#ff8a7a" : PAPEL);
        }
        // Bordes gruesos de las jaulas y su pista en la esquina
        c.strokeStyle = PAPEL; c.lineWidth = 3.5; c.lineCap = "round";
        for (const j of J.jaulas) {
          for (const q of j.celdas) {
            const x = tab.x + (q % J.tam) * l, y = tab.y + Math.floor(q / J.tam) * l, en = (v: number, ok: boolean) => ok && j.celdas.includes(v);
            if (!en(q - J.tam, q >= J.tam)) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); }
            if (!en(q + J.tam, q + J.tam < t.length)) { c.beginPath(); c.moveTo(x, y + l); c.lineTo(x + l, y + l); c.stroke(); }
            if (!en(q - 1, q % J.tam > 0)) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); }
            if (!en(q + 1, q % J.tam < J.tam - 1)) { c.beginPath(); c.moveTo(x + l, y); c.lineTo(x + l, y + l); c.stroke(); }
          }
          const q = Math.min(...j.celdas), x = tab.x + (q % J.tam) * l, y = tab.y + Math.floor(q / J.tam) * l;
          c.font = `bold ${Math.round(l * 0.2)}px sans-serif`; c.textAlign = "left"; c.textBaseline = "top"; c.fillStyle = MOSTAZA; c.fillText(j.op === "=" ? String(j.valor) : `${j.valor}${j.op}`, x + 4, y + 3);
        }
        // Teclado de números
        const nk = J.tam + 1, kw = Math.min(64, (ancho - 20) / nk), ky = tab.y + l * J.tam + 22;
        for (let v = 0; v <= J.tam; v++) {
          const x = ancho / 2 + (v - (nk - 1) / 2) * kw - kw / 2 + 2;
          zonas["n" + v] = { x, y: ky, w: kw - 4, h: 56 };
          panel(c, x, ky, kw - 4, 56, v ? PAPEL : "#c9c2b0", 12); letras(c, v ? String(v) : "⌫", x + (kw - 4) / 2, ky + 28, 24, TINTA);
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
            const mal = t.map((v, i) => (v !== J.solucion[i] ? i : -1)).filter((i) => i >= 0);
            if (g.pistas <= 0 || !mal.length) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); const i = mal.includes(sel) ? sel : mal[0]; sel = i; ctx.sonar("subir"); poner(J.solucion[i]); return;
          }
          for (let v = 0; v <= J.tam; v++) if (dentro(x, y, zonas["n" + v])) { poner(v); return; }
          const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l);
          if (cx >= 0 && cy >= 0 && cx < J.tam && cy < J.tam) { sel = cy * J.tam + cx; ctx.sonar("toque"); }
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
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${J.tam}×${J.tam} en ${Math.floor(tiempo)} s · ${errores} fallos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
