// Laberinto de Canicas con el estilo común de los años 30: tablero de madera visto desde arriba, una canica de
// cristal (RunPod) rueda según inclinas el tablero (arrastra el dedo, o inclina el móvil si lo permite); pozos que
// te devuelven a la salida, agujero de meta, rastro y golpes contra las paredes; mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { CELDA_C, celdaCanica, centroCelda, moverCanica, nivelCanicas, type Canicas } from "./lote14-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCanicas(): void { precargar(["canicas/lcn_fondo", "canicas/lcn_mapa", "canicas/lcn_canica"]); }
const datos = progreso("pp-canicas");

export const juegoCanicas: DefJuego = {
  id: "pp-canicas", titulo: "Laberinto de Canicas", descripcion: "Arrastra el dedo para inclinar el tablero y lleva la canica hasta el agujero dorado sin caer en los pozos.",
  imagen: "arte/canicas/lcn_canica.webp", color: "#a8743f",
  crear(lienzo, base) {
    precargarCanicas();
    return arrancar(lienzo, "pp-canicas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "canicas/lcn_mapa", titulo: "Laberinto de Canicas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, l: Canicas = nivelCanicas(1), b = { x: 0, y: 0, vx: 0, vy: 0 }, incl = { x: 0, y: 0 }, dedo: { x0: number; y0: number } | null = null;
      let caidas = 0, tiempo = 0, cayendo = 0, tFin = 0, ganado = false, acabado = false, giro = 0, rastro: { x: number; y: number }[] = [], sensor = false;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, escala = 1, org = { x: 0, y: 0 };

      // Inclinación del móvil si el navegador la da (si no, se usa el dedo)
      const orientacion = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null || dedo) return; sensor = true; incl = { x: Math.max(-1, Math.min(1, e.gamma / 25)), y: Math.max(-1, Math.min(1, (e.beta - 35) / 25)) }; };
      try { window.addEventListener("deviceorientation", orientacion); } catch { /* sin sensor */ }

      const salida = () => { const c = centroCelda(l, l.inicio); b = { x: c.x, y: c.y, vx: 0, vy: 0 }; rastro = []; };
      const empezar = (m: number) => { n = m; l = nivelCanicas(m); salida(); caidas = 0; tiempo = 0; cayendo = 0; ganado = false; acabado = false; incl = { x: 0, y: 0 }; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (caidas === 0 && tiempo < 40 ? 3 : caidas <= 1 ? 2 : 1);
      const pant = (p: { x: number; y: number }) => ({ x: org.x + p.x * escala, y: org.y + p.y * escala });
      const acabar = () => {
        if (acabado) return;
        acabado = true; ganado = true;
        superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 700);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo += dt;
        if (cayendo > 0) { cayendo -= dt; if (cayendo <= 0) salida(); return; }
        const vAntes = Math.hypot(b.vx, b.vy);
        moverCanica(l, b, incl.x * 700, incl.y * 700, dt);
        const vDespues = Math.hypot(b.vx, b.vy);
        if (vAntes - vDespues > 120) { ctx.sonar("golpe"); temblor.sacudir(Math.min(4, (vAntes - vDespues) / 80), 0.1); }
        giro += Math.hypot(b.vx, b.vy) * dt * 0.08;
        rastro.push({ x: b.x, y: b.y }); if (rastro.length > 14) rastro.shift();
        const i = celdaCanica(l, b), c = centroCelda(l, i);
        if (Math.hypot(b.x - c.x, b.y - c.y) < 12) {
          if (l.pozos.includes(i)) { caidas++; cayendo = 0.7; ctx.sonar("error"); ctx.vibrar("error"); temblor.sacudir(5, 0.25); const p = pant(c); fx.humo(p.x, p.y, 6); }
          else if (i === l.meta) { const p = pant(c); fx.estallido(p.x, p.y, MOSTAZA, 20, 1.2); ctx.sonar("combo"); acabar(); }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "canicas/lcn_fondo", 0.15);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `${l.pozos.length} pozos`, `${Math.floor(tiempo)}`, "segundos", { txt: caidas ? `✗ ${caidas}` : "sin caídas", color: caidas ? ROJO : MOSTAZA });
        const W = l.cols * CELDA_C, H = l.filas * CELDA_C;
        escala = Math.min((ancho - 30) / W, (alto - 96 - 60) / H);
        org = { x: (ancho - W * escala) / 2, y: 104 + (alto - 96 - 60 - H * escala) / 2 };
        // Inclinación visible: el tablero se desplaza un poco hacia donde cae
        const ox = incl.x * 4, oy = incl.y * 4;
        panel(c, org.x - 12 + ox, org.y - 12 + oy, W * escala + 24, H * escala + 24, "#6b4226", 14);
        c.save(); c.translate(org.x + ox, org.y + oy); c.scale(escala, escala);
        c.fillStyle = "#d6b07a"; c.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 26) { c.fillStyle = "rgba(107,66,38,0.08)"; c.fillRect(0, y, W, 2); }
        // Pozos y meta
        for (const i of l.pozos) { const p = centroCelda(l, i); const gr = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, 17); gr.addColorStop(0, "#000"); gr.addColorStop(1, "#3a2414"); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, 17, 0, Math.PI * 2); c.fill(); }
        { const p = centroCelda(l, l.meta); c.beginPath(); c.arc(p.x, p.y, 19 + Math.sin(reloj * 4) * 1.5, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke(); c.beginPath(); c.arc(p.x, p.y, 12, 0, Math.PI * 2); c.fillStyle = "#3a2414"; c.fill(); }
        // Paredes de madera con sombra
        c.lineCap = "round";
        for (const [w, col, d] of [[10, "rgba(0,0,0,0.25)", 3], [8, "#7a4e2d", 0], [3, "#a8743f", -1]] as [number, string, number][]) {
          c.lineWidth = w; c.strokeStyle = col; c.beginPath();
          for (let i = 0; i < l.cols * l.filas; i++) {
            const x = (i % l.cols) * CELDA_C + d, y = Math.floor(i / l.cols) * CELDA_C + d, m = l.muros[i];
            if (m & 1) { c.moveTo(x, y); c.lineTo(x + CELDA_C, y); }
            if (m & 8) { c.moveTo(x, y); c.lineTo(x, y + CELDA_C); }
            if (i % l.cols === l.cols - 1) { c.moveTo(x + CELDA_C, y); c.lineTo(x + CELDA_C, y + CELDA_C); }
            if (Math.floor(i / l.cols) === l.filas - 1) { c.moveTo(x, y + CELDA_C); c.lineTo(x + CELDA_C, y + CELDA_C); }
          }
          c.stroke();
        }
        // Rastro, sombra y canica (al caer en un pozo se encoge)
        rastro.forEach((q, k) => { c.beginPath(); c.arc(q.x, q.y, 3 + k * 0.4, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${k / rastro.length * 0.25})`; c.fill(); });
        const k = cayendo > 0 ? cayendo / 0.7 : 1;
        if (!(acabado && ganado)) {
          c.beginPath(); c.ellipse(b.x + 3, b.y + 4, 13 * k, 11 * k, 0, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.3)"; c.fill();
          sprite(c, "canicas/lcn_canica", b.x, b.y, 28 * k, { giro });
        }
        c.restore();
        if (dedo) { c.beginPath(); c.arc(dedo.x0, dedo.y0, 46, 0, Math.PI * 2); c.strokeStyle = "rgba(242,227,194,0.6)"; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(dedo.x0 + incl.x * 46, dedo.y0 + incl.y * 46, 14, 0, Math.PI * 2); c.fillStyle = "rgba(232,179,58,0.8)"; c.fill(); }
        if (tiempo < 4 && !sensor) letras(c, "Arrastra el dedo para inclinar", ancho / 2, alto - 28, 15, PAPEL);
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
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          dedo = { x0: x, y0: y };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          incl = { x: Math.max(-1, Math.min(1, (x - dedo.x0) / 46)), y: Math.max(-1, Math.min(1, (y - dedo.y0) / 46)) };
        },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedo = null; if (!sensor) incl = { x: incl.x * 0.3, y: incl.y * 0.3 }; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${Math.floor(tiempo)} s · ${caidas} ${caidas === 1 ? "caída" : "caídas"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
        parar() { try { window.removeEventListener("deviceorientation", orientacion); } catch { /* nada */ } },
      };
    });
  },
};
