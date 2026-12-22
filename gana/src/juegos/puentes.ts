// Puentes con el estilo común de los años 30: islas (RunPod) en el mar visto desde arriba; arrastra de una isla a
// otra para tender un puente (otra vez para doble, otra para quitarlo). Cada isla dice cuántos puentes necesita;
// los puentes no se cruzan y todas las islas deben quedar unidas. Tablas de madera, olas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { COLS_P, FILAS_P, cruzaPuente, nivelPuentes, puentesDe, resueltoPuentes, vecinaIsla, type Isla, type Puente } from "./lote14-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPuentes(): void { precargar(["puentes/pu_fondo", "puentes/pu_mapa", "puentes/pu_isla"]); }
const datos = progreso("pp-puentes");

export const juegoPuentes: DefJuego = {
  id: "pp-puentes", titulo: "Puentes", descripcion: "Arrastra de una isla a otra para tender puentes. Cada isla pide su número de puentes, no se pueden cruzar y todo debe quedar unido.",
  imagen: "arte/puentes/pu_isla.webp", color: TEAL,
  crear(lienzo, base) {
    precargarPuentes();
    return arrancar(lienzo, "pp-puentes", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "puentes/pu_mapa", titulo: "Puentes" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, islas: Isla[] = [], sol: Puente[] = [], ps: Puente[] = [], desde = -1, dedo: { x: number; y: number } | null = null, toques = 0, tFin = 0, ganado = false, ayuda: Puente | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 }, crece = new Map<string, number>();

      const empezar = (m: number) => { n = m; const nv = nivelPuentes(m); islas = nv.islas; sol = nv.solucion; ps = []; desde = -1; toques = 0; ganado = false; ayuda = null; crece.clear(); fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (toques <= sol.reduce((s, p) => s + p.n, 0) + 2 ? 3 : toques <= sol.length * 3 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (islas[i].x + 0.5) * tab.l, y: tab.y + (islas[i].y + 0.5) * tab.l });
      const islaEn = (x: number, y: number) => islas.findIndex((_, i) => { const p = centro(i); return Math.hypot(p.x - x, p.y - y) < tab.l * 0.55; });
      const clave = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

      const tender = (a: number, b: number) => {
        let p = ps.find((q) => clave(q.a, q.b) === clave(a, b));
        if (!p) { if (cruzaPuente(islas, ps, a, b)) { ctx.sonar("error"); temblor.sacudir(3, 0.12); return; } p = { a, b, n: 0 }; ps.push(p); }
        p.n = (p.n + 1) % 3; toques++; ayuda = null;
        crece.set(clave(a, b), 0);
        ctx.sonar(p.n ? "toque" : "cartas"); ctx.vibrar("suave");
        for (const i of [a, b]) if (puentesDe(ps, i) === islas[i].num) { const c = centro(i); fx.estallido(c.x, c.y, MOSTAZA, 6, 0.5); }
        if (resueltoPuentes(islas, ps)) {
          ganado = true; ctx.sonar("combo");
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          islas.forEach((_, i) => setTimeout(() => { const c = centro(i); fx.estallido(c.x, c.y, MOSTAZA, 8, 0.8); ctx.sonar("cristal"); }, i * 70));
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 600 + islas.length * 70);
        }
      };

      const tablones = (c: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, off: number, k: number) => {
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy * off, ny = ux * off;
        const ini = tab.l * 0.34, fin = L - tab.l * 0.34;
        c.lineCap = "butt"; c.lineWidth = 9; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(a.x + ux * ini + nx, a.y + uy * ini + ny); c.lineTo(a.x + ux * (ini + (fin - ini) * k) + nx, a.y + uy * (ini + (fin - ini) * k) + ny); c.stroke();
        c.lineWidth = 6; c.strokeStyle = "#b07a45"; c.stroke();
        for (let s = ini + 6; s < ini + (fin - ini) * k; s += 9) { c.strokeStyle = "rgba(29,20,16,0.45)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(a.x + ux * s + nx - uy * 4, a.y + uy * s + ny + ux * 4); c.lineTo(a.x + ux * s + nx + uy * 4, a.y + uy * s + ny - ux * 4); c.stroke(); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "puentes/pu_fondo", 0.1);
        const sacudido = temblor.aplicar(c, dt);
        const hechas = islas.filter((o, i) => puentesDe(ps, i) === o.num).length;
        cabecera(c, ancho, `Nivel ${n}`, `${islas.length} islas`, `${hechas}/${islas.length}`, "listas", { txt: `${toques} toques`, color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 16) / COLS_P, (alto - 96 - 120) / FILAS_P));
        tab = { x: (ancho - l * COLS_P) / 2, y: 104 + (alto - 96 - 120 - l * FILAS_P) / 2, l };
        // Agua tranquila bajo la rejilla para que se lean bien los puentes
        c.fillStyle = "rgba(170,215,225,0.78)"; c.beginPath(); c.roundRect(tab.x - 8, tab.y - 8, l * COLS_P + 16, l * FILAS_P + 16, 18); c.fill();
        c.lineWidth = 3; c.strokeStyle = "rgba(29,20,16,0.35)"; c.stroke();
        // Olas suaves
        for (let k = 0; k < 14; k++) { const x = (k * 71 + reloj * 12) % (ancho + 40) - 20, y = tab.y + ((k * 137) % (l * FILAS_P)); c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 8, 0.2, Math.PI - 0.2); c.stroke(); }
        for (const p of ps) {
          if (!p.n) continue;
          const k0 = crece.get(clave(p.a, p.b)) ?? 1, k = Math.min(1, k0 + dt * 5); crece.set(clave(p.a, p.b), k);
          const a = centro(p.a), b = centro(p.b);
          if (p.n === 1) tablones(c, a, b, 0, k); else { tablones(c, a, b, -6, 1); tablones(c, a, b, 6, k); }
        }
        if (ayuda) { const a = centro(ayuda.a), b = centro(ayuda.b); c.setLineDash([10, 6]); c.strokeStyle = `rgba(201,62,42,${0.6 + Math.sin(reloj * 8) * 0.4})`; c.lineWidth = 7; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]); }
        if (desde >= 0 && dedo) { const a = centro(desde); c.setLineDash([4, 6]); c.strokeStyle = "rgba(242,227,194,0.9)"; c.lineWidth = 4; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(dedo.x, dedo.y); c.stroke(); c.setLineDash([]); }
        islas.forEach((o, i) => {
          const p = centro(i), tiene = puentesDe(ps, i), lista = tiene === o.num, pasa = tiene > o.num;
          sprite(c, "puentes/pu_isla", p.x, p.y, l * 1.05 * (i === desde ? 1.08 : 1));
          c.beginPath(); c.arc(p.x, p.y, l * 0.26, 0, Math.PI * 2); c.fillStyle = lista ? "#7a9a3a" : pasa ? ROJO : PAPEL; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
          letras(c, String(o.num), p.x, p.y + 1, l * 0.32, lista || pasa ? PAPEL : TINTA);
        });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "borrar", txt: "Empezar", activo: ps.some((p) => p.n) }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        if (!toques) letras(c, "Arrastra de isla a isla", ancho / 2, tab.y - 10, 15, TINTA);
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
          if (dentro(x, y, zonas.borrar)) { ps = []; ctx.sonar("cartas"); return; }
          if (dentro(x, y, zonas.pista)) {
            // Un puente de la solución que aún no esté como debe
            const falta = sol.find((s) => (ps.find((p) => clave(p.a, p.b) === clave(s.a, s.b))?.n ?? 0) !== s.n);
            if (g.pistas <= 0 || !falta) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); ayuda = falta; ctx.sonar("subir"); return;
          }
          desde = islaEn(x, y); dedo = { x, y };
          if (desde >= 0) ctx.sonar("toque");
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (desde >= 0) dedo = { x, y }; },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (desde < 0) return;
          const a = desde; desde = -1; dedo = null;
          const p = centro(a), dx = x - p.x, dy = y - p.y;
          if (Math.hypot(dx, dy) < tab.l * 0.5) return;
          // La isla vecina en la dirección del arrastre
          const b = Math.abs(dx) > Math.abs(dy) ? vecinaIsla(islas, a, Math.sign(dx), 0) : vecinaIsla(islas, a, 0, Math.sign(dy));
          if (b < 0) { ctx.sonar("error"); return; }
          tender(a, b);
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${islas.length} islas unidas en ${toques} toques`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
