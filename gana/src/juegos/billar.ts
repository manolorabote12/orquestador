// Billar con el estilo común de los años 30: sala de billar, mesa y taco dibujados en RunPod, arrastra hacia
// atrás para apuntar (línea de puntería con la bola fantasma donde golpeará), mete todas en los tiros del nivel.

import { arrancar, type DefJuego } from "./marco";
import { MESA, R_BILLAR, TRONERAS, estrellasBillar, nivelBillar, pasoBillar, quietas, type Billar } from "./lote7-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarBillar(): void { precargar(["billar/bi_fondo", "billar/bi_mapa", "billar/bi_mesa", "billar/bi_taco"]); }
const datos = progreso("pp-billar");
const COLORES = ["#fbf6ea", MOSTAZA, "#3f5f97", ROJO, "#8e5bb5", "#e07a2c", "#3f7f4a", "#7a2a2a", TINTA, "#d9b45a", "#4fa8c8"];
const MAX = 1100;
/** Dónde cae el paño dentro del dibujo de la mesa (fracciones), para que la física coincida con el dibujo. */
export const PANO = { x0: 0.086, y0: 0.04, x1: 0.916, y1: 0.797 }; // medido sobre bi_mesa

export const juegoBillar: DefJuego = {
  id: "pp-billar", titulo: "Billar", descripcion: "Arrastra hacia atrás desde la bola blanca y suelta. Mete todas las bolas en las troneras con los tiros que tienes.",
  imagen: "arte/billar/bi_taco.webp", color: "#3f7f4a",
  crear(lienzo, base) {
    precargarBillar();
    return arrancar(lienzo, "pp-billar", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "billar/bi_mapa", titulo: "Billar" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, b: Billar = nivelBillar(1), tiros = 0, metidas = 0, tFin = 0, ganado = false, perdido = false, moviendo = false, golpe = 0;
      let apunta: { sx: number; sy: number; x: number; y: number } | null = null, cayendo: { x: number; y: number; t: number; id: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; b = nivelBillar(k); tiros = 0; metidas = 0; ganado = false; perdido = false; moviendo = false; apunta = null; cayendo = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const blanca = () => b.bolas[0];
      const tiro = (): [number, number] | null => {
        if (!apunta) return null;
        const dx = apunta.sx - apunta.x, dy = apunta.sy - apunta.y, d = Math.hypot(dx, dy);
        if (d < 10) return null;
        const f = Math.min(1, d / 160) * MAX;
        return [(dx / d) * f, (dy / d) * f];
      };
      /** Primera bola que toca la blanca en línea recta (para la bola fantasma). */
      const fantasma = (dx: number, dy: number) => {
        const w = blanca(), l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
        let mejor: { t: number; id: number } | null = null;
        for (const o of b.bolas) {
          if (o.id === 0 || o.fuera) continue;
          const ox = o.x - w.x, oy = o.y - w.y, proy = ox * ux + oy * uy, perp = Math.abs(ox * uy - oy * ux);
          if (proy <= 0 || perp > 2 * R_BILLAR) continue;
          const t = proy - Math.sqrt(4 * R_BILLAR * R_BILLAR - perp * perp);
          if (!mejor || t < mejor.t) mejor = { t, id: o.id };
        }
        return mejor ? { x: w.x + ux * mejor.t, y: w.y + uy * mejor.t, id: mejor.id } : null;
      };

      const actualizar = (dt: number) => {
        if (!moviendo) return;
        const r = pasoBillar(b, dt);
        if (r.choques) { ctx.sonar("cristal"); temblor.sacudir(2, 0.06); }
        if (r.bandas) ctx.sonar("toque");
        for (const id of r.metidas) {
          const bo = b.bolas.find((x) => x.id === id)!;
          const [tx, ty] = TRONERAS.reduce((m, q) => (Math.hypot(q[0] - bo.x, q[1] - bo.y) < Math.hypot(m[0] - bo.x, m[1] - bo.y) ? q : m));
          cayendo.push({ x: tx, y: ty, t: 0, id });
          if (id === 0) { ctx.sonar("error"); fx.numero(180, 300, "¡La blanca no!", ROJO, 22); temblor.sacudir(6, 0.2); }
          else { metidas++; ctx.sonar("moneda"); ctx.vibrar("suave"); fx.estallido(tx, ty, MOSTAZA, 14, 1); fx.numero(tx, ty, `¡Dentro! ${metidas}/${b.objetivo}`, MOSTAZA, 18); }
        }
        if (quietas(b)) {
          moviendo = false;
          const w = blanca();
          if (w.fuera) { w.fuera = false; w.x = 180; w.y = 480; w.vx = w.vy = 0; } // la blanca vuelve a su sitio
          if (metidas >= b.objetivo && !ganado) {
            ganado = true;
            superado(g, n, estrellasBillar(b.tiros - tiros)); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
            ctx.sonar("combo");
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 600);
          } else if (tiros >= b.tiros && !ganado) { perdido = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 500); }
        }
      };

      const bola = (c: CanvasRenderingContext2D, x: number, y: number, id: number, esc = 1) => {
        const r = R_BILLAR * esc, col = COLORES[id % COLORES.length];
        c.beginPath(); c.arc(x + 1.5, y + 2.5, r, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.45)"; c.fill();
        const gr = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.25, col); gr.addColorStop(1, id === 0 ? "#b8ad98" : TINTA);
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = gr; c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke();
        if (id) { c.beginPath(); c.arc(x, y, r * 0.45, 0, Math.PI * 2); c.fillStyle = "#fbf6ea"; c.fill(); letras(c, String(id), x, y + 1, r * 0.7, TINTA, "center", false); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "billar/bi_fondo", 0.45);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Mesa de RunPod colocada para que su paño coincida con la zona de juego
        const im = arte("billar/bi_mesa");
        if (im) {
          const w = MESA.w / (PANO.x1 - PANO.x0), h = MESA.h / (PANO.y1 - PANO.y0);
          c.drawImage(im, MESA.x - PANO.x0 * w, MESA.y - PANO.y0 * h, w, h);
        } else { c.fillStyle = "#6b4428"; c.fillRect(MESA.x - 20, MESA.y - 20, MESA.w + 40, MESA.h + 40); c.fillStyle = "#3f7f4a"; c.fillRect(MESA.x, MESA.y, MESA.w, MESA.h); for (const [x, y] of TRONERAS) { c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill(); } }
        // Bolas que caen en la tronera (se encogen)
        for (const k of cayendo) { k.t += dt * 3; if (k.t < 1) bola(c, k.x, k.y, k.id, 1 - k.t); }
        cayendo = cayendo.filter((k) => k.t < 1);
        for (const o of b.bolas) if (!o.fuera) bola(c, o.x, o.y, o.id);
        // Puntería: línea, bola fantasma y dirección en que saldrá la bola golpeada; taco que se echa atrás
        const tr = tiro(), w = blanca();
        if (!moviendo && !ganado && !perdido) {
          if (tr) {
            const f = Math.hypot(tr[0], tr[1]) / MAX, fg = fantasma(tr[0], tr[1]), ux = tr[0] / (f * MAX), uy = tr[1] / (f * MAX);
            const fin = fg ?? { x: w.x + ux * 400, y: w.y + uy * 400 };
            c.setLineDash([5, 6]); c.strokeStyle = "rgba(251,246,234,0.8)"; c.lineWidth = 2; c.beginPath(); c.moveTo(w.x, w.y); c.lineTo(fin.x, fin.y); c.stroke(); c.setLineDash([]);
            if (fg) {
              c.beginPath(); c.arc(fg.x, fg.y, R_BILLAR, 0, Math.PI * 2); c.strokeStyle = "rgba(251,246,234,0.9)"; c.lineWidth = 2; c.stroke();
              const o = b.bolas.find((x) => x.id === fg.id)!, ox = o.x - fg.x, oy = o.y - fg.y, ol = Math.hypot(ox, oy);
              c.strokeStyle = MOSTAZA; c.lineWidth = 3; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + (ox / ol) * 60, o.y + (oy / ol) * 60); c.stroke();
            }
            const atras = 20 + f * 50, ang = Math.atan2(uy, ux);
            c.save(); c.translate(w.x - ux * atras, w.y - uy * atras); c.rotate(ang + Math.PI / 2);
            if (!sprite(c, "billar/bi_taco", 0, 140, 280)) { c.fillStyle = "#a8743f"; c.fillRect(-3, 0, 6, 260); }
            c.restore();
            c.beginPath(); c.arc(w.x, w.y, 24, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); c.lineWidth = 4; c.strokeStyle = f < 0.5 ? "#7a9a3a" : f < 0.8 ? MOSTAZA : ROJO; c.stroke();
          } else { c.beginPath(); c.arc(w.x, w.y, R_BILLAR + 6 + Math.sin(reloj * 5) * 2, 0, Math.PI * 2); c.strokeStyle = "rgba(251,246,234,0.6)"; c.lineWidth = 2; c.stroke(); }
        }
        if (golpe > 0) golpe -= dt;
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Mete ${b.objetivo} bolas`, String(b.tiros - tiros), "tiros", { txt: `${metidas}/${b.objetivo}`, color: MOSTAZA });
        if (tiros === 0 && !apunta) letras(c, "Arrastra hacia atrás desde la blanca y suelta", ancho / 2, alto - 20, 13, PAPEL);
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
          if (!moviendo && !ganado && !perdido) apunta = { sx: mundo.x(x), sy: mundo.y(y), x: mundo.x(x), y: mundo.y(y) };
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (apunta) { apunta.x = mundo.x(x); apunta.y = mundo.y(y); } },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          const tr = tiro(); apunta = null;
          if (!tr || moviendo || ganado || perdido) return;
          const w = blanca(); w.vx = tr[0]; w.vy = tr[1]; tiros++; moviendo = true; golpe = 0.2;
          ctx.sonar("golpe"); ctx.vibrar("suave"); fx.estallido(w.x, w.y, PAPEL, 6, 0.4);
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasBillar(b.tiros - tiros), lineas: [`${b.objetivo} bolas en ${tiros} tiros`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Sin tiros", lineas: [`Metiste ${metidas} de ${b.objetivo}`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
