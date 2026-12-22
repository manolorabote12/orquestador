// Salto del Caballo con el estilo común de los años 30: club de ajedrez, un caballo de madera (RunPod) tiene que
// pasar por todas las casillas marcadas saltando en L, sin repetir. Saltos marcados, arco del salto animado,
// deshacer, pistas de la solución y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { esSalto, nivelCaballo, saltosDesde, type Caballo } from "./lote18-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCaballo(): void { precargar(["billar/bi_fondo", "caballo/sc_mapa", "caballo/sc_caballo"]); }
const datos = progreso("pp-caballo");

export const juegoCaballo: DefJuego = {
  id: "pp-caballo", titulo: "Salto del Caballo", descripcion: "Mueve el caballo saltando en L y pasa por todas las casillas marcadas una sola vez. Toca la casilla a la que quieras saltar.",
  imagen: "arte/caballo/sc_caballo.webp", color: "#7a4e2d",
  crear(lienzo, base) {
    precargarCaballo();
    return arrancar(lienzo, "pp-caballo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "caballo/sc_mapa", titulo: "Salto del Caballo" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, cb: Caballo = nivelCaballo(1), camino: number[] = [], deshechos = 0, salto: { de: number; a: number; k: number } | null = null, tFin = 0, ganado = false, ayuda = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; cb = nivelCaballo(m); camino = [cb.inicio]; deshechos = 0; salto = null; ganado = false; ayuda = -1; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (deshechos === 0 ? 3 : deshechos <= 3 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % cb.tam + 0.5) * tab.l, y: tab.y + (Math.floor(i / cb.tam) + 0.5) * tab.l });
      const posibles = () => saltosDesde(cb.tam, camino[camino.length - 1]).filter((j) => cb.marcadas.has(j) && !camino.includes(j));

      const saltar = (i: number) => {
        const ult = camino[camino.length - 1];
        if (!esSalto(cb.tam, ult, i) || !cb.marcadas.has(i) || camino.includes(i)) { ctx.sonar("error"); temblor.sacudir(2, 0.1); return; }
        camino.push(i); salto = { de: ult, a: i, k: 0 }; ayuda = -1; ctx.sonar("toque"); ctx.vibrar("suave");
        if (camino.length === cb.marcadas.size) {
          ganado = true; ctx.sonar("combo"); superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 800);
        } else if (!posibles().length) { temblor.sacudir(4, 0.2); ctx.sonar("error"); fx.numero(ctx.ancho / 2, tab.y - 10, "Sin salida: deshaz", ROJO, 20); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "billar/bi_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${cb.marcadas.size} casillas marcadas`, `${camino.length}/${cb.marcadas.size}`, "pisadas", { txt: deshechos ? `${deshechos} deshechos` : "limpio", color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 30) / cb.tam, (alto - 96 - 130) / cb.tam));
        tab = { x: (ancho - l * cb.tam) / 2, y: 108 + (alto - 96 - 130 - l * cb.tam) / 2, l };
        panel(c, tab.x - 10, tab.y - 10, l * cb.tam + 20, l * cb.tam + 20, "#5a3a22", 10);
        const pos = posibles();
        for (let i = 0; i < cb.tam * cb.tam; i++) {
          const x = tab.x + (i % cb.tam) * l, y = tab.y + Math.floor(i / cb.tam) * l, osc = ((i % cb.tam) + Math.floor(i / cb.tam)) % 2 === 1;
          c.fillStyle = osc ? "#7a4e2d" : "#e6cfa0"; c.fillRect(x, y, l, l);
          if (!cb.marcadas.has(i)) { c.fillStyle = "rgba(29,20,16,0.55)"; c.fillRect(x, y, l, l); continue; }
          const k = camino.indexOf(i);
          if (k >= 0) { c.fillStyle = "rgba(122,154,58,0.6)"; c.fillRect(x + 3, y + 3, l - 6, l - 6); letras(c, String(k + 1), x + l * 0.22, y + l * 0.24, l * 0.22, PAPEL); }
          else { c.beginPath(); c.arc(x + l / 2, y + l / 2, l * 0.14, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
          if (pos.includes(i)) { c.strokeStyle = `rgba(232,179,58,${0.6 + Math.sin(reloj * 6) * 0.3})`; c.lineWidth = 4; c.strokeRect(x + 4, y + 4, l - 8, l - 8); }
          if (i === ayuda) { c.fillStyle = `rgba(232,179,58,${0.5 + Math.sin(reloj * 8) * 0.3})`; c.fillRect(x, y, l, l); }
        }
        // Recorrido hecho
        if (camino.length > 1) { c.strokeStyle = "rgba(242,227,194,0.6)"; c.lineWidth = 3; c.setLineDash([5, 5]); c.beginPath(); camino.forEach((q, k) => { const p = centro(q); if (k) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.stroke(); c.setLineDash([]); }
        // Caballo (salta en arco)
        let p = centro(camino[camino.length - 1]), alza = 0;
        if (salto) { salto.k = Math.min(1, salto.k + dt * 4); const a = centro(salto.de), b = centro(salto.a), e = salto.k; p = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }; alza = Math.sin(e * Math.PI) * l * 0.6; if (salto.k >= 1) { fx.estallido(b.x, b.y + l * 0.2, "#c9a066", 6, 0.5); salto = null; } }
        c.beginPath(); c.ellipse(p.x, p.y + l * 0.3, l * 0.25, l * 0.08, 0, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.3)"; c.fill();
        sprite(c, "caballo/sc_caballo", p.x, p.y - alza - l * 0.08, l * 0.92);
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "deshacer", txt: "Deshacer", activo: camino.length > 1 }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        if (camino.length === 1) letras(c, "Toca una casilla marcada en L", ancho / 2, tab.y + l * cb.tam + 26, 15, PAPEL);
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
          if (ganado || salto) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.deshacer)) { if (camino.length > 1) { camino.pop(); deshechos++; ctx.sonar("cartas"); } return; }
          if (dentro(x, y, zonas.pista)) {
            let k = 0; while (k < camino.length && camino[k] === cb.solucion[k]) k++;
            if (g.pistas <= 0) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); if (k < camino.length) { camino = camino.slice(0, k); deshechos++; }
            ayuda = cb.solucion[camino.length] ?? -1; ctx.sonar("subir"); return;
          }
          const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l);
          if (cx >= 0 && cy >= 0 && cx < cb.tam && cy < cb.tam) saltar(cy * cb.tam + cx);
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
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${cb.marcadas.size} casillas en L`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
