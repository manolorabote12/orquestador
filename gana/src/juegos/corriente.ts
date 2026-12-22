// Conecta la Corriente con el estilo común de los años 30: sala de la central eléctrica, casillas de madera con
// cables de cobre que se giran con un toque, la corriente avanza desde la dinamo y enciende las bombillas (RunPod)
// de los extremos; chispas por los cables con corriente y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { casillaBien, conCorriente, corrienteCompleta, nivelCorriente, rotarBits, type Corriente } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCorriente(): void { precargar(["corriente/cc_fondo", "corriente/cc_mapa", "luces/lo_on", "luces/lo_off"]); }
const datos = progreso("pp-corriente");

export const juegoCorriente: DefJuego = {
  id: "pp-corriente", titulo: "Conecta la Corriente", descripcion: "Gira las casillas para que la corriente de la dinamo llegue a todos los cables y se enciendan todas las bombillas.",
  imagen: "arte/luces/lo_on.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarCorriente();
    return arrancar(lienzo, "pp-corriente", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "corriente/cc_mapa", titulo: "Conecta la Corriente" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, cc: Corriente = nivelCorriente(1), giroVisto: number[] = [], toques = 0, minimo = 0, tFin = 0, ganado = false, tGana = -1;
      let encendidas = new Set<number>(), ayuda = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => {
        n = m; cc = nivelCorriente(m); toques = 0; ganado = false; tGana = -1; ayuda = -1;
        giroVisto = cc.giros.map((x) => x);
        // Mínimo de toques: por casilla, los que faltan hasta una posición buena (las rectas tienen dos)
        minimo = cc.piezas.reduce((s, p, i) => s + Math.min(...[0, 1, 2, 3].filter((k) => rotarBits(p, cc.giros[i] + k) === p)), 0);
        encendidas = conCorriente(cc); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (toques <= minimo + 2 ? 3 : toques <= minimo * 1.6 + 4 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % cc.tam) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / cc.tam) * tab.l + tab.l / 2 });
      const extremos = (i: number) => [1, 2, 4, 8].filter((q) => cc.piezas[i] & q).length === 1 && i !== cc.fuente;

      const girar = (i: number) => {
        if (ganado) return;
        cc.giros[i] = (cc.giros[i] + 1) % 4; toques++; ctx.sonar("toque"); ctx.vibrar("suave");
        if (ayuda === i && casillaBien(cc, i)) ayuda = -1;
        const ahora = conCorriente(cc);
        const nuevas = [...ahora].filter((x) => !encendidas.has(x));
        nuevas.forEach((j, q) => { if (extremos(j)) setTimeout(() => { const p = centro(j); fx.estallido(p.x, p.y, MOSTAZA, 8, 0.6); ctx.sonar("cristal"); }, q * 40); });
        if (nuevas.length > 2) ctx.sonar("rayo");
        encendidas = ahora;
        if (corrienteCompleta(cc)) {
          ganado = true; tGana = 0;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 1200);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "corriente/cc_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        const bombillas = cc.piezas.map((_, i) => i).filter(extremos), lucen = bombillas.filter((i) => encendidas.has(i)).length;
        cabecera(c, ancho, `Nivel ${n}`, `${cc.tam}×${cc.tam} · se puede en ${minimo}`, String(toques), "toques", { txt: `💡 ${lucen}/${bombillas.length}`, color: MOSTAZA });
        const zonaAlto = alto - 96 - 92;
        const l = Math.floor(Math.min((ancho - 30) / cc.tam, zonaAlto / cc.tam));
        tab = { x: (ancho - l * cc.tam) / 2, y: 96 + (zonaAlto - l * cc.tam) / 2, l };
        panel(c, tab.x - 10, tab.y - 10, l * cc.tam + 20, l * cc.tam + 20, "#4a3020", 14);
        for (let i = 0; i < cc.tam * cc.tam; i++) {
          const p = centro(i), on = encendidas.has(i);
          // El giro dibujado persigue al real (animación de cuarto de vuelta)
          let d = cc.giros[i] - giroVisto[i]; if (d < -2) d += 4; if (d > 2) d -= 4;
          giroVisto[i] += d * Math.min(1, dt * 14);
          c.fillStyle = (i % cc.tam + Math.floor(i / cc.tam)) % 2 ? "#8a5a33" : "#94623a"; c.fillRect(p.x - l / 2 + 1, p.y - l / 2 + 1, l - 2, l - 2);
          if (ayuda === i) { c.strokeStyle = `rgba(232,179,58,${0.6 + Math.sin(reloj * 8) * 0.4})`; c.lineWidth = 4; c.strokeRect(p.x - l / 2 + 3, p.y - l / 2 + 3, l - 6, l - 6); }
          c.save(); c.translate(p.x, p.y); c.rotate((giroVisto[i] * Math.PI) / 2);
          // Cable: sombra de tinta, cobre (o luz si hay corriente) y brillo
          const tramos = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter((_, q) => cc.piezas[i] & (1 << q));
          for (const [ancho2, color] of [[l * 0.22, TINTA], [l * 0.15, on ? "#ffd45a" : "#b87333"], [l * 0.05, on ? "#fff6c8" : "rgba(255,255,255,0.35)"]] as [number, string][]) {
            c.lineCap = "round"; c.lineWidth = ancho2; c.strokeStyle = color;
            for (const [dx, dy] of tramos) { c.beginPath(); c.moveTo(0, 0); c.lineTo((dx * l) / 2, (dy * l) / 2); c.stroke(); }
          }
          c.restore();
          if (on && tramos.length && Math.random() < dt * 3) fx.estallido(p.x + (Math.random() - 0.5) * l * 0.5, p.y + (Math.random() - 0.5) * l * 0.5, "#fff6c8", 1, 0.3);
          if (i === cc.fuente) {
            // Dinamo: rueda dentada que gira
            c.save(); c.translate(p.x, p.y); c.rotate(reloj * 3);
            c.beginPath(); for (let q = 0; q < 16; q++) { const r = q % 2 ? l * 0.26 : l * 0.32, a = (q / 16) * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
            c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
            c.beginPath(); c.arc(0, 0, l * 0.1, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); c.stroke();
            c.restore();
          } else if (extremos(i)) {
            const brillo = on ? 0.4 + Math.sin(reloj * 6 + i) * 0.1 + (tGana >= 0 ? 0.2 : 0) : 0;
            if (brillo) { const gr = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, l * 0.6); gr.addColorStop(0, `rgba(255,230,140,${brillo})`); gr.addColorStop(1, "rgba(255,230,140,0)"); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, l * 0.6, 0, Math.PI * 2); c.fill(); }
            sprite(c, on ? "luces/lo_on" : "luces/lo_off", p.x, p.y, l * 0.62);
          }
        }
        if (tGana >= 0) tGana += dt;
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
            // Marca una casilla mal girada que esté pegada a la zona con corriente
            const malas = cc.piezas.map((_, i) => i).filter((i) => !casillaBien(cc, i));
            const junto = malas.filter((i) => [i - 1, i + 1, i - cc.tam, i + cc.tam].some((j) => encendidas.has(j)));
            const i = (junto.length ? junto : malas)[0];
            if (g.pistas <= 0 || i === undefined) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); ayuda = i; ctx.sonar("subir"); return;
          }
          const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
          if (ci >= 0 && ci < cc.tam && f >= 0 && f < cc.tam) girar(f * cc.tam + ci);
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
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${toques} toques (se podía en ${minimo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void PAPEL;
