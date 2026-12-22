// Revienta Globos con el estilo común de los años 30: feria al aire libre; arrastra hacia atrás para apuntar y
// lanzar dardos (RunPod) que siguen una parábola y revientan todos los globos (RunPod) que atraviesan. Globos de
// colores con trozos de goma al reventar, combos por varios de un tiro, dardos contados y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ORIGEN_D, nivelGlobos, vueloDardo, type Globo } from "./lote18-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarGlobos(): void { precargar(["globos/gl_fondo", "globos/gl_mapa", "globos/gl_globo", "globos/gl_dardo"]); }
const datos = progreso("pp-globos");
const TINTES = ["none", "hue-rotate(45deg) saturate(1.4)", "hue-rotate(160deg)", "hue-rotate(250deg)"], COL = [ROJO, MOSTAZA, TEAL, "#8e5bb5"];

export const juegoGlobos: DefJuego = {
  id: "pp-globos", titulo: "Revienta Globos", descripcion: "Arrastra hacia atrás para apuntar y suelta para lanzar el dardo. Atraviesa varios globos de un tiro. ¡Revienta todos!",
  imagen: "arte/globos/gl_globo.webp", color: ROJO,
  crear(lienzo, base) {
    precargarGlobos();
    return arrancar(lienzo, "pp-globos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "globos/gl_mapa", titulo: "Revienta Globos" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, globos: Globo[] = [], dardos = 0, usados = 0, apunta: { ang: number; pot: number } | null = null, dedo: { x: number; y: number } | null = null;
      let vuelo: { ruta: { x: number; y: number }[]; k: number; rotos: number } | null = null, tFin = 0, ganado = false, acabado = false, trozos: { x: number; y: number; vx: number; vy: number; c: string; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; const nv = nivelGlobos(m); globos = nv.globos; dardos = nv.dardos; usados = 0; apunta = null; vuelo = null; trozos = []; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const vivos = () => globos.filter((q) => q.vivo).length;
      const estrellas = () => (dardos - usados >= 2 ? 3 : dardos - usados >= 1 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 600);
      };

      const actualizar = (dt: number) => {
        for (const q of globos) if (q.vivo && q.vx) { q.x += q.vx * dt; if (Math.abs(q.x - q.base) > 50) q.vx = -q.vx; }
        for (const p of trozos) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.t -= dt; }
        trozos = trozos.filter((p) => p.t > 0);
        if (!vuelo) return;
        vuelo.k += dt * 60 * 1.5;
        const i = Math.min(vuelo.ruta.length - 1, Math.floor(vuelo.k)), p = vuelo.ruta[i];
        for (const q of globos) if (q.vivo && Math.hypot(p.x - q.x, p.y - q.y) < q.r + 4) {
          q.vivo = false; vuelo.rotos++; ctx.sonar("explosion"); ctx.vibrar("suave");
          for (let k = 0; k < 8; k++) trozos.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 200, c: COL[q.color], t: 0.8 });
          if (vuelo.rotos >= 2) { fx.numero(q.x, q.y - 20, `¡x${vuelo.rotos}!`, MOSTAZA, 20 + vuelo.rotos * 3); ctx.sonar("combo"); }
        }
        if (vuelo.k >= vuelo.ruta.length - 1) {
          if (vuelo.rotos >= 3) temblor.sacudir(4, 0.2);
          vuelo = null;
          if (!vivos()) acabar(true); else if (usados >= dardos) acabar(false);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#cfe6ec"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "globos/gl_fondo", 180, 320, 700);
        for (const q of globos) if (q.vivo) {
          const bote = Math.sin(reloj * 2 + q.base) * 3;
          c.strokeStyle = "rgba(29,20,16,0.5)"; c.lineWidth = 1; c.beginPath(); c.moveTo(q.x, q.y + q.r + bote); c.quadraticCurveTo(q.x + 6, q.y + q.r + 20, q.x, q.y + q.r + 34); c.stroke();
          c.save(); c.filter = TINTES[q.color]; sprite(c, "globos/gl_globo", q.x, q.y + bote, q.r * 2.6); c.restore();
        }
        for (const p of trozos) { c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.t * 10); c.fillRect(-4, -2, 8, 4); c.restore(); }
        // Puntería: el principio de la parábola
        if (apunta && !vuelo) { const r = vueloDardo(apunta.ang, apunta.pot); for (let k = 3; k < Math.min(r.length, 36); k += 3) { c.beginPath(); c.arc(r[k].x, r[k].y, 4 - k * 0.07, 0, Math.PI * 2); c.fillStyle = `rgba(201,62,42,${0.9 - k / 50})`; c.fill(); } }
        if (vuelo) { const i = Math.min(vuelo.ruta.length - 1, Math.floor(vuelo.k)), p = vuelo.ruta[i], q = vuelo.ruta[Math.max(0, i - 1)]; sprite(c, "globos/gl_dardo", p.x, p.y, 42, { giro: Math.atan2(p.y - q.y, p.x - q.x) }); }
        else if (!acabado && usados < dardos) sprite(c, "globos/gl_dardo", ORIGEN_D.x, ORIGEN_D.y, 42, { giro: apunta ? -apunta.ang : -0.6 });
        for (let k = 0; k < dardos - usados - (vuelo || acabado ? 0 : 1); k++) sprite(c, "globos/gl_dardo", 30 + k * 14, 615, 30, { giro: -Math.PI / 2 });
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Quedan ${vivos()} globos`, String(globos.length - vivos()), "reventados", { txt: `➶ ${dardos - usados}`, color: MOSTAZA });
        if (!usados && !apunta) letras(c, "Arrastra hacia atrás y suelta", ancho / 2, alto - 30, 15, TINTA);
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
          if (!vuelo && !acabado && usados < dardos) dedo = { x: mundo.x(x), y: mundo.y(y) };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          const dx = dedo.x - mundo.x(x), dy = dedo.y - mundo.y(y), L = Math.hypot(dx, dy);
          apunta = L < 10 ? null : { ang: Math.max(0.02, Math.min(1.5, Math.atan2(-dy, Math.max(1, dx)))), pot: Math.min(760, 260 + L * 3.2) };
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (dedo && apunta && !vuelo) { vuelo = { ruta: vueloDardo(apunta.ang, apunta.pot), k: 0, rotos: 0 }; usados++; ctx.sonar("tajo"); }
          dedo = null; apunta = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${globos.length} globos con ${usados} dardos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Sin dardos!", lineas: [`Quedaron ${vivos()} globos`, "Busca filas de globos en la curva"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void PAPEL;
