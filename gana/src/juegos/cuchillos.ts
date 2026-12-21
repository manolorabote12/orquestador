// Lanzacuchillos con el estilo común de los años 30: carpa de circo, diana de madera que gira con distintos
// ritmos, cuchillos que se clavan con astillas, manzanas en el borde, jefe cada 5 niveles y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ANCHO, estrellasArcade, lanzarCuchillo, moverDiana, nivelCuchillos, type Diana } from "./arcade-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCuchillos(): void { precargar(["cuchillos/lc_fondo", "cuchillos/lc_mapa", "cuchillos/lc_cuchillo", "cuchillos/lc_diana", "serpiente/se_manzana"]); }
const datos = progreso("pp-cuchillos");
const CX = ANCHO / 2, CY = 250, LARGO = 70;

export const juegoCuchillos: DefJuego = {
  id: "pp-cuchillos", titulo: "Lanzacuchillos", descripcion: "Toca para lanzar y clava todos los cuchillos en la diana sin dar a los que ya están. ¡Cuidado con los jefes!",
  imagen: "arte/cuchillos/lc_diana.webp", color: ROJO,
  crear(lienzo, base) {
    precargarCuchillos();
    return arrancar(lienzo, "pp-cuchillos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cuchillos/lc_mapa", titulo: "Lanzacuchillos" });
      const mundo = new Mundo(ANCHO, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, d: Diana = nivelCuchillos(1), tFin = 0, ganado = false, perdido = false, vidas = 3, total = 0, manzanas = 0;
      let vuelo: number | null = null, rebote: { x: number; y: number; vx: number; vy: number; g: number; vg: number } | null = null;
      let golpe = 0, rota: { x: number; y: number; vx: number; vy: number; g: number; vg: number; k: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const radio = () => (d.jefe ? 105 : 90);
      const empezar = (k: number) => {
        n = k; d = nivelCuchillos(k); total = d.quedan; ganado = false; perdido = false; vidas = 3; manzanas = 0; vuelo = null; rebote = null; rota = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
        if (d.jefe) fx.numero(CX, CY + 150, "¡JEFE!", ROJO, 34);
      };

      const lanzar = () => {
        if (vuelo !== null || ganado || perdido || rebote) return;
        vuelo = 560; ctx.sonar("tajo");
      };

      const impacto = () => {
        vuelo = null;
        const r = lanzarCuchillo(d);
        if (r.choca) {
          vidas--; temblor.sacudir(10, 0.35); ctx.sonar("choque"); ctx.vibrar("error");
          rebote = { x: CX, y: CY + radio() + 10, vx: (Math.random() - 0.5) * 300, vy: 380, g: 0, vg: (Math.random() < 0.5 ? -1 : 1) * 12 };
          fx.estallido(CX, CY + radio(), PAPEL, 10, 0.8);
          fx.numero(CX, CY + radio() + 60, vidas > 0 ? `¡Clinc! Quedan ${vidas}` : "¡Clinc!", ROJO, 22);
          if (vidas <= 0) { perdido = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 1000); }
          return;
        }
        golpe = 1; ctx.sonar("golpe"); ctx.vibrar("suave"); temblor.sacudir(3, 0.1);
        fx.estallido(CX, CY + radio(), "#a8743f", 8, 0.6);
        if (r.manzana) { manzanas++; ctx.sonar("moneda"); fx.estallido(CX, CY + radio(), ROJO, 16, 1); fx.numero(CX + 40, CY + radio() - 10, "¡Manzana!", MOSTAZA, 18); }
        if (d.quedan <= 0) {
          ganado = true;
          // La diana estalla en trozos con los cuchillos dentro
          for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; rota.push({ x: CX, y: CY, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260 - 200, g: d.angulo, vg: (Math.random() - 0.5) * 10, k }); }
          fx.humo(CX, CY, 12); temblor.sacudir(14, 0.4); ctx.sonar("explosion");
          superado(g, n, estrellasArcade(vidas, [2, 3])); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ANCHO / 2, 220, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1100);
        }
      };

      const cuchillo = (c: CanvasRenderingContext2D, x: number, y: number, ang: number) => {
        c.save(); c.translate(x, y); c.rotate(ang);
        if (!sprite(c, "cuchillos/lc_cuchillo", 0, 0, LARGO)) {
          c.fillStyle = "#ccc"; c.fillRect(-4, -LARGO / 2, 8, LARGO * 0.6); c.fillStyle = ROJO; c.fillRect(-5, LARGO * 0.1, 10, LARGO * 0.4);
        }
        c.restore();
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !ganado) moverDiana(d, dt);
        if (vuelo !== null) { vuelo -= dt * 2600; if (vuelo <= CY + radio() + LARGO / 2 - 6) impacto(); }
        fondoPintado(c, ancho, alto, "cuchillos/lc_fondo", 0.3);
        mundo.ajustar(ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        golpe = Math.max(0, golpe - dt * 6);
        const R = radio(), oy = -golpe * 8;
        if (!ganado) {
          // Cuchillos clavados (por detrás de la diana) y manzanas en el borde
          for (const a of d.clavados) { const ang = a + d.angulo; cuchillo(c, CX + Math.cos(ang) * (R + LARGO * 0.32), CY + oy + Math.sin(ang) * (R + LARGO * 0.32), ang - Math.PI / 2); }
          for (const a of d.manzanas) { const ang = a + d.angulo; sprite(c, "serpiente/se_manzana", CX + Math.cos(ang) * (R + 16), CY + oy + Math.sin(ang) * (R + 16), 36, { giro: ang + Math.PI / 2 }); }
          c.save(); c.translate(CX, CY + oy); c.rotate(d.angulo);
          if (!sprite(c, "cuchillos/lc_diana", 0, 0, R * 2.15)) { c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fillStyle = "#c49a5a"; c.fill(); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke(); }
          if (d.jefe) { c.globalCompositeOperation = "multiply"; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fillStyle = "rgba(217,65,43,0.45)"; c.fill(); c.globalCompositeOperation = "source-over"; }
          if (golpe > 0) { c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${golpe * 0.35})`; c.fill(); }
          c.restore();
          if (d.jefe) { letras(c, "JEFE", CX, CY - R - 26, 20, ROJO); }
        } else {
          for (const q of rota) {
            q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.g += q.vg * dt;
            c.save(); c.translate(q.x, q.y); c.rotate(q.g); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 0.9, (q.k / 8) * Math.PI * 2, ((q.k + 1) / 8) * Math.PI * 2); c.closePath();
            c.fillStyle = "#c49a5a"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke(); c.restore();
          }
        }
        // Cuchillo en la mano o en vuelo
        if (vuelo !== null) cuchillo(c, CX, vuelo, 0);
        else if (!ganado && !perdido && !rebote) cuchillo(c, CX, 560 + Math.sin(reloj * 4) * 3, 0);
        if (rebote) {
          rebote.vy += 1400 * dt; rebote.x += rebote.vx * dt; rebote.y += rebote.vy * dt; rebote.g += rebote.vg * dt;
          cuchillo(c, rebote.x, rebote.y, rebote.g);
          if (rebote.y > 700) rebote = null;
        }
        // Cuchillos que quedan (abajo a la izquierda)
        for (let k = 0; k < total; k++) {
          const usado = k >= d.quedan;
          c.globalAlpha = usado ? 0.25 : 1;
          c.save(); c.translate(26, 600 - k * 22); c.rotate(Math.PI / 4); c.fillStyle = usado ? TINTA : PAPEL; c.fillRect(-3, -9, 6, 18); c.strokeStyle = TINTA; c.lineWidth = 1.5; c.strokeRect(-3, -9, 6, 18); c.restore();
        }
        c.globalAlpha = 1;
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, d.jefe ? "¡Diana jefe!" : `Clava ${total} cuchillos`, String(d.quedan), "quedan", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        if (d.quedan === total && vuelo === null) letras(c, "Toca para lanzar", ancho / 2, alto - 40, 20, PAPEL);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          lanzar();
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasArcade(vidas, [2, 3]), lineas: [manzanas ? `${manzanas} ${manzanas === 1 ? "manzana" : "manzanas"} cortadas` : vidas === 3 ? "Sin un fallo" : `Te quedaban ${vidas} ${vidas === 1 ? "vida" : "vidas"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Clinc!", lineas: [`Te faltaron ${d.quedan} cuchillos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
