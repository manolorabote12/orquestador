// Pista de Hielo con el estilo común de los años 30: lago helado visto desde arriba, un pingüino (RunPod) que
// resbala hasta chocar con una roca o el borde; desliza para empujarlo, peces que recoger por el camino, iglú de
// meta, mínimo de movimientos calculado, deshacer, pistas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { deslizar, minimoHielo, nivelHielo, type Hielo } from "./lote14-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarHielo(): void { precargar(["hielo/ph_fondo", "hielo/ph_mapa", "hielo/ph_pinguino", "hielo/ph_roca", "hielo/ph_iglu", "hielo/ph_pez"]); }
const datos = progreso("pp-hielo");

export const juegoHielo: DefJuego = {
  id: "pp-hielo", titulo: "Pista de Hielo", descripcion: "Desliza para empujar al pingüino: resbala hasta chocar con algo. Llévalo al iglú con los menos movimientos posibles.",
  imagen: "arte/hielo/ph_pinguino.webp", color: "#8fc6d8",
  crear(lienzo, base) {
    precargarHielo();
    return arrancar(lienzo, "pp-hielo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "hielo/ph_mapa", titulo: "Pista de Hielo" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, h: Hielo = nivelHielo(1), pos = 0, movs = 0, peces = new Set<number>(), historia: { pos: number; peces: number[] }[] = [];
      let anim: { de: number; a: number; k: number; ruta: number[] } | null = null, dedo: { x: number; y: number } | null = null, mira = 1, ayuda = -1;
      let tFin = 0, ganado = false, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; h = nivelHielo(m); pos = h.inicio; movs = 0; peces = new Set(h.peces); historia = []; anim = null; ganado = false; ayuda = -1; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (movs <= h.minimo ? 3 : movs <= h.minimo + 2 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % h.cols + 0.5) * tab.l, y: tab.y + (Math.floor(i / h.cols) + 0.5) * tab.l });
      const empujar = (d: number) => {
        if (anim || ganado) return;
        const r = deslizar(h, pos, d);
        if (r.fin === pos) { ctx.sonar("golpe"); temblor.sacudir(2, 0.1); return; }
        historia.push({ pos, peces: [...peces] }); movs++; ayuda = -1;
        if (d === 1) mira = 1; if (d === 3) mira = -1;
        anim = { de: pos, a: r.fin, k: 0, ruta: r.ruta }; ctx.sonar("motor");
      };
      const llegar = () => {
        const a = anim!; anim = null; pos = a.a;
        const p = centro(pos);
        if (pos !== h.iglu) { ctx.sonar("golpe"); temblor.sacudir(3, 0.12); fx.estallido(p.x, p.y, "#e6f4f8", 8, 0.6); }
        else {
          ganado = true; ctx.sonar("combo"); fx.estallido(p.x, p.y, MOSTAZA, 20, 1.2);
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 700);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "hielo/ph_fondo", 0.15);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Se puede en ${h.minimo}`, String(movs), "movimientos", { txt: `🐟 ${h.peces.length - peces.size}/${h.peces.length}`, color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 24) / h.cols, (alto - 96 - 130) / h.filas));
        tab = { x: (ancho - l * h.cols) / 2, y: 106 + (alto - 96 - 130 - l * h.filas) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * h.cols + 16, l * h.filas + 16, "#f4fbfd", 14);
        for (let i = 0; i < h.cols * h.filas; i++) {
          const x = tab.x + (i % h.cols) * l, y = tab.y + Math.floor(i / h.cols) * l;
          c.fillStyle = (i % h.cols + Math.floor(i / h.cols)) % 2 ? "#cfe9f1" : "#c2e2ec"; c.fillRect(x, y, l, l);
          c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x + l * 0.2, y + l * 0.7); c.lineTo(x + l * 0.5, y + l * 0.4); c.stroke();
          if (i === ayuda) { c.fillStyle = `rgba(232,179,58,${0.4 + Math.sin(reloj * 8) * 0.25})`; c.fillRect(x, y, l, l); }
        }
        for (const i of h.rocas) { const p = centro(i); sprite(c, "hielo/ph_roca", p.x, p.y, l * 0.95); }
        { const p = centro(h.iglu); sprite(c, "hielo/ph_iglu", p.x, p.y - 2, l * 1.05); }
        for (const i of peces) { const p = centro(i); sprite(c, "hielo/ph_pez", p.x, p.y + Math.sin(reloj * 4 + i) * 2, l * 0.6, { giro: Math.sin(reloj * 3 + i) * 0.2 }); }
        // Pingüino (resbala con un poco de aceleración y se inclina)
        let pp = centro(pos), inclina = 0;
        if (anim) {
          anim.k = Math.min(1, anim.k + dt * (7 / Math.max(1, anim.ruta.length)) * 1.6);
          const e = anim.k * anim.k * (3 - 2 * anim.k), a = centro(anim.de), b = centro(anim.a);
          pp = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }; inclina = (b.x - a.x) ? Math.sign(b.x - a.x) * 0.25 : 0;
          for (const q of anim.ruta) if (peces.has(q)) { const z = centro(q); if (Math.hypot(z.x - pp.x, z.y - pp.y) < l * 0.5) { peces.delete(q); fx.estallido(z.x, z.y, "#c0d8e0", 10, 0.7); fx.numero(z.x, z.y - 16, "🐟", MOSTAZA, 20); ctx.sonar("moneda"); } }
          if (Math.random() < 0.5) fx.estallido(pp.x, pp.y + l * 0.3, "#ffffff", 1, 0.3);
          if (anim.k >= 1) llegar();
        }
        if (!(ganado && !anim)) sprite(c, "hielo/ph_pinguino", pp.x, pp.y - 4, l * 0.95, { espejo: mira < 0, giro: inclina });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "deshacer", txt: "Deshacer", activo: historia.length > 0 }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        if (!movs) letras(c, "Desliza para empujar", ancho / 2, tab.y + l * h.filas + 22, 15, TINTA);
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };
      /** Pista: la primera dirección de un camino más corto (busca desde la posición actual). */
      const pista = () => {
        const prev = new Map<number, [number, number]>([[pos, [-1, -1]]]), cola = [pos];
        while (cola.length) { const i = cola.shift()!; if (i === h.iglu) break; for (let d = 0; d < 4; d++) { const { fin } = deslizar(h, i, d); if (!prev.has(fin)) { prev.set(fin, [i, d]); cola.push(fin); } } }
        let i = h.iglu; if (!prev.has(i)) return -1;
        while (prev.get(i)![0] !== pos) i = prev.get(i)![0];
        return i;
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
          if (dentro(x, y, zonas.deshacer)) { const s = historia.pop(); if (s && !anim) { pos = s.pos; peces = new Set(s.peces); movs++; ctx.sonar("cartas"); } return; }
          if (dentro(x, y, zonas.pista)) { if (g.pistas <= 0 || anim) { ctx.sonar("error"); return; } g.pistas--; datos.guardar(g); ayuda = pista(); ctx.sonar("subir"); return; }
          dedo = { x, y };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          const dx = x - dedo.x, dy = y - dedo.y;
          if (Math.hypot(dx, dy) > 24) { empujar(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); dedo = null; }
        },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${movs} movimientos (mínimo ${h.minimo})`, `${h.peces.length - peces.size} de ${h.peces.length} peces`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void PAPEL; void minimoHielo;
