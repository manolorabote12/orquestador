// Fusión (tipo Suika) con el estilo común de los años 30: tarro de cristal en una cocina antigua, frutas con los
// dibujitos propios, fusiones con estallido, línea de peligro, sacudir y quitar las pequeñas. Partida sin fin: récord.

import { arrancar, type DefJuego } from "./marco";
import { ALTO, ANCHO, CADENA, COLOR, LINEA, RADIO, avanzar, limpiarPequenas, nuevo, peligro, puntosDe, sacudir, soltar, type Estado } from "./fusion-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, TINTA, arte, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";

const MADERA = "#6b4428";
export function precargarFusion(): void { precargar([...CADENA.map((c) => `mahjong/mj_${c}`), "fusion/fu_fondo"]); }

export const juegoFusion: DefJuego = {
  id: "pp-fusion", titulo: "Fusión de Frutas", descripcion: "Suelta frutas: dos iguales se juntan en una más grande. ¿Llegarás al sol?",
  imagen: "arte/mahjong/mj_sandia.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarFusion();
    return arrancar(lienzo, "pp-fusion", base.toque, (ctx) => {
      let e: Estado = nuevo(Math.random);
      let xDedo = ANCHO / 2, dedo = false, fx = new Efectos(), tFin = 0, record = false, temblor = 0;
      let sacudidas = 1, limpiezas = 1, geo = { x0: 0, y0: 0, s: 1 }, zonas: Record<string, Zona> = {}, reloj = 0;
      const anillos: { x: number; y: number; r: number; t: number; color: string }[] = [];

      const P = (x: number, y: number): [number, number] => [geo.x0 + x * geo.s, geo.y0 + y * geo.s];
      const reiniciar = () => { e = nuevo(Math.random); fx = new Efectos(); tFin = 0; sacudidas = 1; limpiezas = 1; anillos.length = 0; ctx.sonar("toque"); };

      const fruta = (c: CanvasRenderingContext2D, n: number, x: number, y: number, r: number, alfa = 1) => {
        c.globalAlpha = alfa;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
        const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        g.addColorStop(0, "#fffaf0"); g.addColorStop(1, COLOR[n]);
        c.fillStyle = g; c.fill();
        c.lineWidth = Math.max(2, r * 0.07); c.strokeStyle = TINTA; c.stroke();
        if (!sprite(c, `mahjong/mj_${CADENA[n]}`, x, y + r * 0.04, r * 1.55)) letras(c, String(n + 1), x, y, r * 0.8, TINTA, "center", false);
        c.globalAlpha = 1;
      };

      const dibujar = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const fo = arte("fusion/fu_fondo");
        if (fo) { const k = Math.max(ancho / fo.naturalWidth, alto / fo.naturalHeight); c.drawImage(fo, (ancho - fo.naturalWidth * k) / 2, (alto - fo.naturalHeight * k) / 2, fo.naturalWidth * k, fo.naturalHeight * k); }
        else { c.fillStyle = "#c49a5a"; c.fillRect(0, 0, ancho, alto); }
        const s = Math.min((ancho - 36) / ANCHO, (alto - 250) / ALTO);
        let tx = 0;
        if (temblor > 0) { temblor -= dt; tx = (Math.random() - 0.5) * 12 * temblor; }
        geo = { s, x0: (ancho - ANCHO * s) / 2 + tx, y0: 150 };
        // Tarro de cristal
        const [jx, jy] = P(0, 0), jw = ANCHO * s, jh = ALTO * s;
        c.fillStyle = "rgba(230,240,245,0.32)"; c.beginPath(); c.roundRect(jx - 8, jy - 10, jw + 16, jh + 18, [8, 8, 26, 26]); c.fill();
        c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
        c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(jx + 6, jy + 20, 8, jh * 0.7);
        // Línea de peligro (parpadea si algo se queda arriba)
        const pel = peligro(e);
        const [, ly] = P(0, LINEA);
        c.save(); c.setLineDash([10, 8]); c.lineWidth = 3;
        c.strokeStyle = pel > 0 ? `rgba(217,65,43,${0.5 + Math.sin(reloj * 20) * 0.5})` : "rgba(217,65,43,0.5)";
        c.beginPath(); c.moveTo(jx, ly); c.lineTo(jx + jw, ly); c.stroke(); c.restore();
        // Guía y fruta que vas a soltar
        if (!e.fin) {
          const r = RADIO[e.actual], x = Math.max(r, Math.min(ANCHO - r, xDedo));
          const [gx, gy] = P(x, r + 4);
          c.save(); c.setLineDash([4, 8]); c.strokeStyle = "rgba(243,227,195,0.7)"; c.lineWidth = 2;
          c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, jy + jh); c.stroke(); c.restore();
          if (e.enfriar <= 0) fruta(c, e.actual, gx, gy, r * s);
        }
        // Frutas
        for (const f of e.frutas) {
          const [x, y] = P(f.x, f.y);
          const crece = f.nueva > 0 ? 1 + Math.sin((0.25 - f.nueva) / 0.25 * Math.PI) * 0.18 : 1;
          fruta(c, f.n, x, y, RADIO[f.n] * s * crece);
          if (f.arriba > 0.3) { c.beginPath(); c.arc(x, y, RADIO[f.n] * s + 4, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = `rgba(217,65,43,${Math.sin(reloj * 16) * 0.5 + 0.5})`; c.stroke(); }
        }
        // Anillos de las fusiones
        for (const a of anillos) {
          a.t += dt; const k = a.t / 0.4;
          c.globalAlpha = Math.max(0, 1 - k); c.beginPath(); c.arc(a.x, a.y, a.r * (1 + k * 1.2), 0, Math.PI * 2); c.lineWidth = 5 * (1 - k) + 1; c.strokeStyle = a.color; c.stroke(); c.globalAlpha = 1;
        }
        for (let i = anillos.length - 1; i >= 0; i--) if (anillos[i].t > 0.4) anillos.splice(i, 1);
        // Cabecera: puntos, récord, siguiente
        panel(c, 10, 10, ancho - 20, 92, MADERA, 18);
        letras(c, String(e.puntos), 26, 44, 34, PAPEL, "left");
        letras(c, `Récord ${Math.max(ctx.mejor(), e.puntos)}`, 26, 78, 14, MOSTAZA, "left");
        letras(c, "Siguiente", ancho - 74, 30, 13, PAPEL_OSCURO);
        c.beginPath(); c.arc(ancho - 74, 66, 26, 0, Math.PI * 2); c.fillStyle = "rgba(243,227,195,0.25)"; c.fill();
        fruta(c, e.proxima, ancho - 74, 66, Math.min(22, RADIO[e.proxima] * 0.9 + 6));
        // Cadena de frutas (para saber a dónde vas)
        const yc = jy + jh + 30, paso = Math.min(30, (ancho - 40) / CADENA.length);
        CADENA.forEach((_, n) => { fruta(c, n, 20 + paso / 2 + n * paso, yc, paso * 0.42, n <= e.maxima ? 1 : 0.35); });
        // Potenciadores
        const yb = alto - 64;
        const boton = (id: string, x: number, txt: string, num: number) => {
          const z = { x, y: yb, w: 120, h: 50 };
          panel(c, z.x, z.y, z.w, z.h, num > 0 ? PAPEL : PAPEL_OSCURO, 14);
          letras(c, `${txt} (${num})`, z.x + 60, z.y + 26, 14, TINTA, "center", false);
          zonas[id] = z;
        };
        boton("sacudir", ancho / 2 - 128, "Sacudir", sacudidas);
        boton("limpiar", ancho / 2 + 8, "Quitar chicas", limpiezas);
        fx.dibujar(c, dt);
      };

      return {
        tocar(x, y) {
          if (e.fin) { if (tFin > 0.5 && dentro(x, y, zonas.otra)) reiniciar(); return; }
          if (dentro(x, y, zonas.sacudir)) { if (sacudidas > 0) { sacudidas--; sacudir(e, Math.random); temblor = 0.5; ctx.sonar("golpe"); ctx.vibrar("exito"); } else ctx.sonar("error"); return; }
          if (dentro(x, y, zonas.limpiar)) { if (limpiezas > 0) { limpiezas--; const n = limpiarPequenas(e); fx.numero(ctx.ancho / 2, ctx.alto / 2, `−${n} frutas`, MOSTAZA, 24); ctx.sonar("cofre"); } else ctx.sonar("error"); return; }
          dedo = true; xDedo = (x - geo.x0) / geo.s;
        },
        mover(x) { if (dedo) xDedo = (x - geo.x0) / geo.s; },
        soltar(x) {
          if (!dedo) return;
          dedo = false; xDedo = (x - geo.x0) / geo.s;
          if (soltar(e, xDedo, Math.random)) ctx.sonar("toque");
        },
        fotograma(dt) {
          reloj += dt;
          const fus = avanzar(e, dt);
          for (const f of fus) {
            const [x, y] = P(f.x, f.y);
            fx.estallido(x, y, COLOR[f.n], 8 + f.n * 2, 0.8 + f.n * 0.1);
            fx.numero(x, y - 20, `+${puntosDe(f.n)}`, f.n >= 6 ? MOSTAZA : PAPEL, 16 + f.n * 2);
            anillos.push({ x, y, r: RADIO[f.n] * geo.s, t: 0, color: f.n >= 7 ? MOSTAZA : PAPEL });
            if (f.n >= 7) { temblor = 0.3; ctx.sonar("combo"); ctx.vibrar("exito"); fx.numero(ctx.ancho / 2, ctx.alto * 0.4, `¡${CADENA[f.n][0].toUpperCase()}${CADENA[f.n].slice(1)}!`, MOSTAZA, 34); }
            else { ctx.sonar("cristal"); ctx.vibrar("suave"); }
          }
          dibujar(dt);
          if (e.fin) {
            if (tFin === 0) { record = ctx.guardarMejor(e.puntos); ctx.sonar(record ? "victoria" : "derrota"); ctx.vibrar("error"); }
            tFin += dt;
            zonas.otra = tarjetaFin(ctx.c, ctx.ancho, ctx.alto, tFin, { titulo: record ? "¡Récord!" : "¡Tarro lleno!", record, boton: "Otra partida", lineas: [`${e.puntos} puntos`, `La más grande: ${CADENA[e.maxima]}`] }).otra;
          }
        },
      };
    });
  },
};

