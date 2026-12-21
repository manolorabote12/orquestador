// Une los Puntos con el estilo común de los años 30: centralita de teléfonos, clavijas de latón por parejas y
// cables de colores que se tiran arrastrando. Hay que unir cada pareja y llenar todo el tablero sin cruzar cables.

import { arrancar, type DefJuego } from "./marco";
import { adyacentes, nivelUnir, unirResuelto, type Unir } from "./lote5-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarUnir(): void { precargar(["unir/un_fondo", "unir/un_mapa"]); }
const datos = progreso("pp-unir");
const CABLES = [ROJO, TEAL, MOSTAZA, "#4f6fa8", "#7a9a3a", "#8e5bb5", "#e07a2c", "#e98fae", "#6b4428"];

export const juegoUnir: DefJuego = {
  id: "pp-unir", titulo: "Une los Puntos", descripcion: "Conecta cada pareja de clavijas con su cable sin cruzarlos y llena toda la centralita.",
  imagen: "arte/unir/un_fondo.webp", color: "#4f6fa8",
  crear(lienzo, base) {
    precargarUnir();
    return arrancar(lienzo, "pp-unir", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "unir/un_mapa", titulo: "Une los Puntos" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, u: Unir = nivelUnir(1), caminos: number[][] = [], tirando = -1, movs = 0, tFin = 0, ganado = false, tLuz = -1, pistasUsadas = 0;
      let unidosAntes = 0, avisoLleno = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        n = k; u = nivelUnir(k); caminos = u.pares.map(() => []); tirando = -1; movs = 0; ganado = false; tLuz = -1; pistasUsadas = 0; unidosAntes = 0; avisoLleno = 0;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const centro = (i: number) => ({ x: tab.x + (i % u.tam) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / u.tam) * tab.l + tab.l / 2 });
      const celda = (x: number, y: number) => { const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l); return ci >= 0 && ci < u.tam && f >= 0 && f < u.tam ? f * u.tam + ci : -1; };
      const colorDe = (i: number) => u.pares.findIndex(([a, b]) => a === i || b === i);
      const completo = (k: number) => { const c = caminos[k], [a, b] = u.pares[k]; return c.length > 1 && ((c[0] === a && c[c.length - 1] === b) || (c[0] === b && c[c.length - 1] === a)); };
      const estrellas = () => (pistasUsadas === 0 && movs <= u.pares.length ? 3 : pistasUsadas <= 1 && movs <= u.pares.length * 2 ? 2 : 1);

      const comprobar = () => {
        const r = unirResuelto(u, caminos);
        if (r.unidos > unidosAntes) { ctx.sonar("moneda"); ctx.vibrar("suave"); }
        unidosAntes = r.unidos;
        if (r.unidos === u.pares.length && !r.lleno) { avisoLleno = 2; return; }
        if (r.unidos === u.pares.length && r.lleno && !ganado) {
          ganado = true; tLuz = 0;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, CABLES[k % 9], 1, 2.2); }, 1100);
        }
      };

      /** Lleva el cable `k` hasta la casilla i: si pisa otro cable, lo corta; si vuelve sobre sí mismo, recoge. */
      const extender = (k: number, i: number) => {
        const c = caminos[k];
        const fin = c[c.length - 1];
        if (i === fin) return;
        const j = c.indexOf(i);
        if (j >= 0) { c.length = j + 1; ctx.sonar("toque"); return; }
        if (!adyacentes(u.tam, fin, i)) return;
        if (completo(k)) return; // ya llegó a su pareja
        const otra = colorDe(i);
        if (otra >= 0 && otra !== k) return; // clavija de otro color: no se puede pisar
        for (const [m, cm] of caminos.entries()) if (m !== k) { const p = cm.indexOf(i); if (p >= 0) { cm.length = p; ctx.sonar("tajo"); } } // corta el cable ajeno
        c.push(i); ctx.sonar("toque");
        if (completo(k)) { const q = centro(i); fx.estallido(q.x, q.y, CABLES[k], 14, 0.9); fx.estallido(q.x, q.y, MOSTAZA, 6, 0.6); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "unir/un_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        const r = unirResuelto(u, caminos);
        const llenas = new Set(caminos.flat()).size;
        cabecera(c, ancho, `Nivel ${n}`, `Centralita ${u.tam}×${u.tam}`, `${Math.round((llenas / (u.tam * u.tam)) * 100)} %`, "lleno", { txt: `${r.unidos}/${u.pares.length} unidos`, color: MOSTAZA });
        const zonaAlto = alto - 96 - 96;
        const l = Math.floor(Math.min((ancho - 28) / u.tam, zonaAlto / u.tam));
        tab = { x: (ancho - l * u.tam) / 2, y: 96 + (zonaAlto - l * u.tam) / 2, l };
        // Tablero de madera con agujeros
        panel(c, tab.x - 10, tab.y - 10, l * u.tam + 20, l * u.tam + 20, "#5a3a22", 14);
        for (let i = 0; i < u.tam * u.tam; i++) {
          const q = centro(i), k = caminos.findIndex((cm) => cm.includes(i));
          c.fillStyle = k >= 0 ? CABLES[k] + "33" : "rgba(0,0,0,0.12)"; c.fillRect(q.x - l / 2 + 2, q.y - l / 2 + 2, l - 4, l - 4);
          c.beginPath(); c.arc(q.x, q.y, l * 0.07, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.35)"; c.fill();
        }
        // Cables
        c.lineCap = "round"; c.lineJoin = "round";
        caminos.forEach((cm, k) => {
          if (cm.length < 2) return;
          const luz = tLuz >= 0 ? Math.max(0, Math.sin(Math.min(Math.PI, tLuz * 4 - k * 0.3))) : 0;
          c.beginPath(); cm.forEach((i, j) => { const q = centro(i); if (j) c.lineTo(q.x, q.y + 2); else c.moveTo(q.x, q.y + 2); }); c.lineWidth = l * 0.36; c.strokeStyle = TINTA; c.stroke();
          c.beginPath(); cm.forEach((i, j) => { const q = centro(i); if (j) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); }); c.lineWidth = l * 0.3; c.strokeStyle = CABLES[k]; c.stroke();
          c.beginPath(); cm.forEach((i, j) => { const q = centro(i); if (j) c.lineTo(q.x - l * 0.05, q.y - l * 0.06); else c.moveTo(q.x - l * 0.05, q.y - l * 0.06); }); c.lineWidth = l * 0.07; c.strokeStyle = `rgba(255,255,255,${0.35 + luz * 0.6})`; c.stroke();
        });
        c.lineCap = "butt"; c.lineJoin = "miter";
        // Clavijas de latón con el anillo del color
        u.pares.forEach(([a, b], k) => {
          for (const i of [a, b]) {
            const q = centro(i), ok = completo(k), lat = ok ? 1 + Math.sin(reloj * 6 + k) * 0.04 : 1;
            c.beginPath(); c.arc(q.x + 2, q.y + 3, l * 0.36 * lat, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
            c.beginPath(); c.arc(q.x, q.y, l * 0.36 * lat, 0, Math.PI * 2); c.fillStyle = CABLES[k]; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
            c.beginPath(); c.arc(q.x, q.y, l * 0.17, 0, Math.PI * 2); c.fillStyle = "#d9b45a"; c.fill(); c.lineWidth = 2; c.stroke();
            c.beginPath(); c.arc(q.x - l * 0.05, q.y - l * 0.05, l * 0.05, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.7)"; c.fill();
          }
        });
        if (tLuz >= 0) tLuz += dt;
        if (avisoLleno > 0) { avisoLleno -= dt; c.globalAlpha = Math.min(1, avisoLleno * 2); panel(c, ancho / 2 - 150, tab.y + l * u.tam + 14, 300, 40, TINTA, 12); letras(c, "¡Llena también los huecos!", ancho / 2, tab.y + l * u.tam + 35, 16, PAPEL, "center", false); c.globalAlpha = 1; }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "borrar", txt: "Empezar", activo: caminos.some((x) => x.length) }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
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
          if (dentro(x, y, zonas.borrar)) { caminos = u.pares.map(() => []); unidosAntes = 0; ctx.sonar("cartas"); return; }
          if (dentro(x, y, zonas.pista)) {
            // Pista: tiende bien el cable de una pareja que aún no está bien (el de la solución)
            const k = u.pares.findIndex((_, m) => caminos[m].join() !== u.solucion[m].join() && caminos[m].join() !== [...u.solucion[m]].reverse().join());
            if (g.pistas <= 0 || k < 0) { ctx.sonar("error"); return; }
            g.pistas--; pistasUsadas++; datos.guardar(g);
            for (const [m, cm] of caminos.entries()) if (m !== k) { const p = cm.findIndex((i) => u.solucion[k].includes(i)); if (p >= 0) cm.length = p; }
            caminos[k] = [...u.solucion[k]];
            u.solucion[k].forEach((i, j) => setTimeout(() => { const q = centro(i); fx.estallido(q.x, q.y, CABLES[k], 3, 0.4); }, j * 30));
            ctx.sonar("subir"); comprobar();
            return;
          }
          const i = celda(x, y);
          if (i < 0) return;
          const k = colorDe(i);
          if (k >= 0) { caminos[k] = [i]; tirando = k; ctx.sonar("toque"); return; } // desde una clavija: empieza de nuevo
          const m = caminos.findIndex((cm) => cm.includes(i));
          if (m >= 0) { caminos[m].length = caminos[m].indexOf(i) + 1; tirando = m; ctx.sonar("toque"); } // desde un cable: sigue desde ahí
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (tirando < 0) return;
          const i = celda(x, y);
          if (i < 0) return;
          // Si el dedo salta varias casillas, se recorre el camino en línea recta casilla a casilla
          const c = caminos[tirando], fin = c[c.length - 1];
          const fx0 = fin % u.tam, fy0 = Math.floor(fin / u.tam), fx1 = i % u.tam, fy1 = Math.floor(i / u.tam);
          if (c.includes(i)) { extender(tirando, i); return; } // volver atrás recoge cable
          if (fx0 !== fx1 && fy0 !== fy1) return;
          const pasos = Math.max(Math.abs(fx1 - fx0), Math.abs(fy1 - fy0));
          for (let p = 1; p <= pasos; p++) extender(tirando, (fy0 + Math.sign(fy1 - fy0) * p) * u.tam + fx0 + Math.sign(fx1 - fx0) * p);
        },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          if (tirando >= 0) { movs++; tirando = -1; comprobar(); }
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${u.pares.length} cables en ${movs} ${movs === 1 ? "trazo" : "trazos"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
