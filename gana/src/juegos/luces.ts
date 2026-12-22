// Enciende las Luces (mecánica de Lights Out) con el estilo común de los años 30: taller de electricista,
// bombillas de RunPod en un cuadro de madera; cada bombilla cambia ella y sus cuatro vecinas. Hay que encenderlas
// todas. Chispazo y brillo al cambiar, pista que marca una bombilla de la solución y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { lucesApagadas, nivelLuces, pulsarLuz, vecinasLuz, type Luces } from "./lote9-logica";
import { Efectos, MOSTAZA, ROJO, TEAL, dentro, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarLuces(): void { precargar(["luces/lo_fondo", "luces/lo_mapa", "luces/lo_on", "luces/lo_off"]); }
const datos = progreso("pp-luces");

export const juegoLuces: DefJuego = {
  id: "pp-luces", titulo: "Enciende las Luces", descripcion: "Cada bombilla cambia ella y sus cuatro vecinas. Enciéndelas todas con los menos toques posibles.",
  imagen: "arte/luces/lo_on.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarLuces();
    return arrancar(lienzo, "pp-luces", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "luces/lo_mapa", titulo: "Enciende las Luces" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      // En la lógica «luces[i] = true» es apagada: aquí el objetivo es tenerlas todas encendidas
      let n = 1, l: Luces = nivelLuces(1), toques = 0, minimo = 0, tFin = 0, ganado = false, ayuda = -1, tGana = -1;
      let cambio: number[] = [], historia: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, lado: 0 };

      const empezar = (m: number) => {
        n = m; l = nivelLuces(m); toques = 0; minimo = l.solucion.size; ganado = false; ayuda = -1; tGana = -1; historia = [];
        cambio = Array(l.tam * l.tam).fill(0); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (toques <= minimo ? 3 : toques <= minimo * 1.6 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % l.tam) * tab.lado + tab.lado / 2, y: tab.y + Math.floor(i / l.tam) * tab.lado + tab.lado / 2 });

      const pulsar = (i: number, deshacer = false) => {
        pulsarLuz(l, i);
        if (!deshacer) { toques++; historia.push(i); }
        for (const j of vecinasLuz(l.tam, i)) { cambio[j] = 1; if (!l.luces[j]) { const p = centro(j); fx.estallido(p.x, p.y - tab.lado * 0.1, MOSTAZA, 4, 0.5); } }
        ctx.sonar("cristal"); ctx.vibrar("suave");
        if (ayuda === i || !l.solucion.has(ayuda)) ayuda = -1;
        if (lucesApagadas(l)) {
          ganado = true; tGana = 0;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 1100);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "luces/lo_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        const encendidas = l.luces.filter((x) => !x).length;
        cabecera(c, ancho, `Nivel ${n}`, `Se puede en ${minimo} toques`, String(toques), "toques", { txt: `${encendidas}/${l.luces.length}`, color: MOSTAZA });
        const zonaAlto = alto - 96 - 92;
        const lado = Math.floor(Math.min((ancho - 40) / l.tam, zonaAlto / l.tam));
        tab = { x: (ancho - lado * l.tam) / 2, y: 96 + (zonaAlto - lado * l.tam) / 2, lado };
        panel(c, tab.x - 12, tab.y - 12, lado * l.tam + 24, lado * l.tam + 24, "#5a3a22", 16);
        // Cables entre bombillas
        c.strokeStyle = "#2b1d14"; c.lineWidth = 3;
        for (let i = 0; i < l.tam * l.tam; i++) { const p = centro(i); if (i % l.tam < l.tam - 1) { c.beginPath(); c.moveTo(p.x, p.y + lado * 0.3); c.lineTo(p.x + lado, p.y + lado * 0.3); c.stroke(); } }
        for (let i = 0; i < l.tam * l.tam; i++) {
          const p = centro(i), on = !l.luces[i], k = cambio[i];
          cambio[i] = Math.max(0, k - dt * 4);
          if (on || tGana >= 0) {
            const brillo = tGana >= 0 ? 0.5 + Math.sin(reloj * 10 + i) * 0.2 : 0.45;
            const gr = c.createRadialGradient(p.x, p.y - lado * 0.1, lado * 0.1, p.x, p.y - lado * 0.1, lado * 0.75);
            gr.addColorStop(0, `rgba(255,230,140,${brillo})`); gr.addColorStop(1, "rgba(255,230,140,0)");
            c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y - lado * 0.1, lado * 0.75, 0, Math.PI * 2); c.fill();
          }
          const esc = 1 + k * 0.18;
          // Parpadeo al cambiar: un instante con la otra imagen
          const verOn = k > 0.6 ? !on : on;
          if (!sprite(c, verOn ? "luces/lo_on" : "luces/lo_off", p.x, p.y, lado * 0.92 * esc)) { c.beginPath(); c.arc(p.x, p.y, lado * 0.35, 0, Math.PI * 2); c.fillStyle = verOn ? MOSTAZA : "#555"; c.fill(); }
          if (ayuda === i) { c.beginPath(); c.arc(p.x, p.y, lado * 0.46, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = `rgba(217,65,43,${0.6 + Math.sin(reloj * 8) * 0.4})`; c.stroke(); }
        }
        if (tGana >= 0) tGana += dt;
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "deshacer", txt: "Deshacer", activo: historia.length > 0 }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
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
          if (dentro(x, y, zonas.deshacer)) { const i = historia.pop(); if (i !== undefined) { pulsar(i, true); toques++; } else ctx.sonar("error"); return; }
          if (dentro(x, y, zonas.pista)) {
            const i = [...l.solucion][0];
            if (g.pistas <= 0 || i === undefined) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); ayuda = i; ctx.sonar("subir"); return;
          }
          const ci = Math.floor((x - tab.x) / tab.lado), f = Math.floor((y - tab.y) / tab.lado);
          if (ci >= 0 && ci < l.tam && f >= 0 && f < l.tam) pulsar(f * l.tam + ci);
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
