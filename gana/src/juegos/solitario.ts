// Solitario (Klondike, de una en una) de PlayPaga. Se juega tocando: la carta tocada va sola al mejor sitio
// (primero a las pilas de palo, si no a una columna). Lógica pura (se prueba con Node) + dibujo.

import { arrancar, dentro, fondo, marcador, pantallaFin, redondo, texto, type DefJuego } from "./marco";

export interface Carta { palo: number; valor: number; abierta: boolean } // palo 0♠ 1♥ 2♦ 3♣; valor 1..13
export interface Estado { mazo: Carta[]; descarte: Carta[]; fundaciones: Carta[][]; columnas: Carta[][]; puntos: number }
export type Origen = { tipo: "descarte" } | { tipo: "fundacion"; i: number } | { tipo: "columna"; i: number; k: number };

export const roja = (c: Carta) => c.palo === 1 || c.palo === 2;

export function repartir(azar = Math.random): Estado {
  const baraja: Carta[] = [];
  for (let p = 0; p < 4; p++) for (let v = 1; v <= 13; v++) baraja.push({ palo: p, valor: v, abierta: false });
  for (let i = baraja.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [baraja[i], baraja[j]] = [baraja[j], baraja[i]]; }
  const columnas: Carta[][] = [];
  for (let i = 0; i < 7; i++) {
    const col = baraja.splice(0, i + 1);
    col[col.length - 1].abierta = true;
    columnas.push(col);
  }
  return { mazo: baraja, descarte: [], fundaciones: [[], [], [], []], columnas, puntos: 0 };
}

export function vaAFundacion(e: Estado, c: Carta): number {
  if (c.valor === 1) return e.fundaciones.findIndex((f) => !f.length);
  return e.fundaciones.findIndex((f) => f.length > 0 && f[f.length - 1].palo === c.palo && f[f.length - 1].valor === c.valor - 1);
}

export function vaAColumna(e: Estado, c: Carta, excepto = -1): number {
  for (let i = 0; i < 7; i++) {
    if (i === excepto) continue;
    const col = e.columnas[i];
    const top = col[col.length - 1];
    if (!top ? c.valor === 13 : top.abierta && roja(top) !== roja(c) && top.valor === c.valor + 1) return i;
  }
  return -1;
}

const copia = (e: Estado): Estado => ({ mazo: [...e.mazo], descarte: [...e.descarte], fundaciones: e.fundaciones.map((f) => [...f]),
  columnas: e.columnas.map((c) => c.map((x) => ({ ...x }))), puntos: e.puntos });

function destapar(e: Estado, i: number): void {
  const col = e.columnas[i];
  if (col.length && !col[col.length - 1].abierta) { col[col.length - 1].abierta = true; e.puntos += 5; }
}

/** Tocar el mazo: saca una al descarte; si está vacío, vuelve el descarte al mazo. */
export function robar(e: Estado): Estado {
  const r = copia(e);
  if (r.mazo.length) { const c = r.mazo.pop()!; c.abierta = true; r.descarte.push(c); }
  else { r.mazo = r.descarte.reverse().map((c) => ({ ...c, abierta: false })); r.descarte = []; }
  return r;
}

/** Tocar una carta: la mueve sola al mejor sitio. null si no tiene a dónde ir. */
export function tocarCarta(e: Estado, o: Origen): Estado | null {
  const r = copia(e);
  if (o.tipo === "descarte") {
    const c = r.descarte[r.descarte.length - 1];
    if (!c) return null;
    const f = vaAFundacion(r, c);
    if (f >= 0) { r.fundaciones[f].push(r.descarte.pop()!); r.puntos += 10; return r; }
    const k = vaAColumna(r, c);
    if (k >= 0) { r.columnas[k].push(r.descarte.pop()!); r.puntos += 5; return r; }
    return null;
  }
  if (o.tipo === "fundacion") {
    const f = r.fundaciones[o.i];
    const c = f[f.length - 1];
    if (!c) return null;
    const k = vaAColumna(r, c);
    if (k >= 0) { r.columnas[k].push(f.pop()!); r.puntos = Math.max(0, r.puntos - 10); return r; }
    return null;
  }
  const col = r.columnas[o.i];
  const c = col[o.k];
  if (!c || !c.abierta) return null;
  if (o.k === col.length - 1) {
    const f = vaAFundacion(r, c);
    if (f >= 0) { r.fundaciones[f].push(col.pop()!); r.puntos += 10; destapar(r, o.i); return r; }
  }
  const k = vaAColumna(r, c, o.i);
  // No mover un rey que ya está en la base de una columna (no sirve de nada).
  if (k >= 0 && !(c.valor === 13 && o.k === 0)) {
    r.columnas[k].push(...col.splice(o.k));
    destapar(r, o.i);
    return r;
  }
  return null;
}

export const ganada = (e: Estado) => e.fundaciones.every((f) => f.length === 13);
export const todoAbierto = (e: Estado) => !e.mazo.length && !e.descarte.length && e.columnas.every((c) => c.every((x) => x.abierta));

/** Siguiente carta que puede subir a las fundaciones (para terminar sola). */
export function pasoFinal(e: Estado): Estado | null {
  for (let i = 0; i < 7; i++) {
    const col = e.columnas[i];
    if (col.length) { const r = tocarCarta(e, { tipo: "columna", i, k: col.length - 1 }); if (r && r.fundaciones.flat().length > e.fundaciones.flat().length) return r; }
  }
  return null;
}

const PALOS = ["♠", "♥", "♦", "♣"];
const VALORES = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export const juegoSolitario: DefJuego = {
  id: "pp-solitario", titulo: "Solitario", descripcion: "El clásico. Toca una carta y va sola a su sitio.", imagen: "arte/tarjeta.webp", color: "#3ccf7a",
  crear(lienzo, base) {
    return arrancar(lienzo, "pp-solitario", base.toque, (ctx) => {
      let e = repartir(), fin = false, record = false, boton = { x: 0, y: 0, w: 0, h: 0 }, auto = 0, tiempo = 0;
      let zonas: { r: { x: number; y: number; w: number; h: number }; o: Origen | "mazo" }[] = [];
      let sacudir: { o: string; t: number } | null = null;
      const dibujarCarta = (x: number, y: number, w: number, h: number, c: Carta | null, hueco = false) => {
        const k = ctx.c;
        if (hueco || !c) { redondo(k, x, y, w, h, 6); k.setLineDash([5, 4]); k.strokeStyle = "rgba(29,20,16,0.45)"; k.lineWidth = 2; k.stroke(); k.setLineDash([]); return; }
        redondo(k, x, y + 2, w, h, 6); k.fillStyle = "rgba(0,0,0,0.25)"; k.fill();
        redondo(k, x, y, w, h, 6);
        if (!c.abierta) {
          const g = k.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, "#d9412b"); g.addColorStop(1, "#9e2a1a");
          k.fillStyle = g; k.fill(); k.strokeStyle = "#1d1410"; k.lineWidth = 2; k.stroke();
          // Dorso de naipe antiguo: rombos de color papel
          k.save(); redondo(k, x + 4, y + 4, w - 8, h - 8, 4); k.clip(); k.strokeStyle = "rgba(243,227,195,0.55)"; k.lineWidth = 1.2;
          for (let d = -h; d < w + h; d += 8) { k.beginPath(); k.moveTo(x + d, y); k.lineTo(x + d + h, y + h); k.moveTo(x + d + h, y); k.lineTo(x + d, y + h); k.stroke(); }
          k.restore();
          texto(k, "$", x + w / 2, y + h / 2, w * 0.45, "#ffc93c");
          return;
        }
        k.fillStyle = "#fbf3df"; k.fill(); k.strokeStyle = "#1d1410"; k.lineWidth = 1.5; k.stroke();
        const color = roja(c) ? "#c0392b" : "#1d1410";
        k.font = `700 ${w * 0.36}px Fredoka, sans-serif`; k.textAlign = "left"; k.textBaseline = "top"; k.fillStyle = color;
        k.fillText(VALORES[c.valor], x + w * 0.08, y + w * 0.06);
        k.font = `${w * 0.3}px sans-serif`; k.fillText(PALOS[c.palo], x + w * 0.1, y + w * 0.42);
        k.textAlign = "center"; k.textBaseline = "middle"; k.font = `${w * 0.55}px sans-serif`;
        k.fillText(PALOS[c.palo], x + w / 2, y + h * 0.66);
      };
      const nueva = () => { e = repartir(); fin = false; tiempo = 0; };
      return {
        tocar(x, y) {
          if (fin) { if (dentro(x, y, boton)) nueva(); return; }
          for (let i = zonas.length - 1; i >= 0; i--) {
            const z = zonas[i];
            if (!dentro(x, y, z.r)) continue;
            if (z.o === "mazo") { e = robar(e); ctx.sonar("cartas"); return; }
            const r = tocarCarta(e, z.o);
            if (r) {
              const subio = r.fundaciones.flat().length > e.fundaciones.flat().length;
              e = r; ctx.sonar(subio ? "moneda" : "toque"); if (subio) ctx.vibrar();
              if (ganada(e)) { fin = true; e.puntos += Math.max(0, 600 - Math.floor(tiempo)); record = ctx.guardarMejor(e.puntos); ctx.sonar("fanfarria"); ctx.vibrar("exito"); }
            } else { sacudir = { o: JSON.stringify(z.o), t: 0.3 }; ctx.vibrar("error"); }
            return;
          }
        },
        fotograma(dt) {
          const { ancho, alto } = ctx;
          if (!fin) tiempo += dt;
          fondo(ctx, "#1f9e6a", "#22c3c3");
          marcador(ctx, e.puntos, `${Math.floor(tiempo / 60)}:${String(Math.floor(tiempo % 60)).padStart(2, "0")}`);
          // Terminar solo cuando ya está todo a la vista.
          if (!fin && todoAbierto(e)) {
            auto -= dt;
            if (auto <= 0) { const r = pasoFinal(e); if (r) { e = r; ctx.sonar("moneda"); auto = 0.08; if (ganada(e)) { fin = true; e.puntos += Math.max(0, 600 - Math.floor(tiempo)); record = ctx.guardarMejor(e.puntos); ctx.sonar("fanfarria"); } } }
          }
          const m = 6, w = Math.min((ancho - m * 8) / 7, 76), h = w * 1.42, x0 = (ancho - (w * 7 + m * 6)) / 2, y0 = 92;
          zonas = [];
          const px = (i: number) => x0 + i * (w + m);
          // Mazo y descarte
          dibujarCarta(px(0), y0, w, h, e.mazo.length ? { palo: 0, valor: 1, abierta: false } : null, !e.mazo.length);
          if (!e.mazo.length) texto(ctx.c, "↻", px(0) + w / 2, y0 + h / 2, w * 0.5, "#e2c99a");
          zonas.push({ r: { x: px(0), y: y0, w, h }, o: "mazo" });
          const d = e.descarte[e.descarte.length - 1];
          dibujarCarta(px(1), y0, w, h, d ?? null, !d);
          if (d) zonas.push({ r: { x: px(1), y: y0, w, h }, o: { tipo: "descarte" } });
          for (let i = 0; i < 4; i++) {
            const f = e.fundaciones[i];
            dibujarCarta(px(3 + i), y0, w, h, f[f.length - 1] ?? null, !f.length);
            if (!f.length) texto(ctx.c, "A", px(3 + i) + w / 2, y0 + h / 2, w * 0.4, "#e2c99a");
            else zonas.push({ r: { x: px(3 + i), y: y0, w, h }, o: { tipo: "fundacion", i } });
          }
          // Columnas (se aprietan si no caben)
          const yc = y0 + h + 16, disponible = alto - yc - 20;
          for (let i = 0; i < 7; i++) {
            const col = e.columnas[i];
            if (!col.length) dibujarCarta(px(i), yc, w, h, null, true);
            const cerradas = col.filter((c) => !c.abierta).length, abiertas = col.length - cerradas;
            let pasoC = h * 0.14, pasoA = h * 0.3;
            const total = cerradas * pasoC + Math.max(0, abiertas - 1) * pasoA + h;
            if (total > disponible) { const k = (disponible - h) / Math.max(1, cerradas * pasoC + Math.max(0, abiertas - 1) * pasoA); pasoC *= k; pasoA *= k; }
            let y = yc;
            col.forEach((c, k) => {
              let dx = 0;
              if (sacudir && sacudir.o === JSON.stringify({ tipo: "columna", i, k })) dx = Math.sin(sacudir.t * 60) * 4;
              dibujarCarta(px(i) + dx, y, w, h, c);
              const alto2 = k === col.length - 1 ? h : (c.abierta ? pasoA : pasoC);
              if (c.abierta) zonas.push({ r: { x: px(i), y, w, h: alto2 }, o: { tipo: "columna", i, k } });
              y += c.abierta ? pasoA : pasoC;
            });
          }
          if (sacudir) { sacudir.t -= dt; if (sacudir.t <= 0) sacudir = null; }
          if (fin) boton = pantallaFin(ctx, "¡Ganaste!", e.puntos, record);
        },
      };
    });
  },
};
