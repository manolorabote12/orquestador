// Corta Frutas con el estilo común de los años 30: cocina rústica, frutas del Mahjong que saltan, trazo con
// estela, cada fruta se parte en dos mitades con zumo, combos al cortar varias de un tajo, bombas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { cortaCirculo, estrellasFrutas, nivelFrutas, posFruta, type NivelFrutas } from "./lote6-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

const ZUMO: Record<string, string> = { manzana: ROJO, pera: "#a8c64a", limon: MOSTAZA, sandia: "#e0505a", fresa: ROJO, uva: "#8e5bb5", cereza: "#c0303a" };
export function precargarFrutas(): void { precargar(["frutas/cf_fondo", "frutas/cf_mapa", "minas/mi_mina", ...Object.keys(ZUMO).map((f) => `mahjong/mj_${f}`)]); }
const datos = progreso("pp-frutas");

export const juegoFrutas: DefJuego = {
  id: "pp-frutas", titulo: "Corta Frutas", descripcion: "Desliza el dedo para cortar la fruta que salta. Corta varias de un tajo para hacer combo y ¡no toques las bombas!",
  imagen: "arte/mahjong/mj_sandia.webp", color: ROJO,
  crear(lienzo, base) {
    precargarFrutas();
    return arrancar(lienzo, "pp-frutas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "frutas/cf_mapa", titulo: "Corta Frutas" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, nv: NivelFrutas = nivelFrutas(1), t = 0, cortadas = 0, vidas = 3, tFin = 0, ganado = false, acabado = false, empezado = false;
      let estado: ("vuela" | "cortada" | "perdida")[] = [], mitades: { x: number; y: number; vx: number; vy: number; g: number; vg: number; tipo: string; lado: number; t: number }[] = [];
      let trazo: { x: number; y: number; t: number }[] = [], tajo: { t: number; n: number } = { t: -1, n: 0 }, manchas: { x: number; y: number; color: string; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; nv = nivelFrutas(k); t = 0; cortadas = 0; vidas = 3; ganado = false; acabado = false; empezado = false;
        estado = nv.lanzadas.map(() => "vuela"); mitades = []; trazo = []; manchas = []; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const terminar = () => {
        if (acabado) return;
        acabado = true;
        if (vidas > 0 && cortadas >= nv.objetivo) {
          ganado = true;
          superado(g, n, estrellasFrutas(cortadas, nv.objetivo, vidas)); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 500);
        } else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 600);
      };
      const perderVida = () => { vidas--; temblor.sacudir(8, 0.25); ctx.vibrar("error"); if (vidas <= 0) terminar(); };

      const cortar = (ax: number, ay: number, bx: number, by: number) => {
        nv.lanzadas.forEach((l, i) => {
          if (estado[i] !== "vuela" || t < l.t) return;
          const [x, y] = posFruta(l, t);
          if (!cortaCirculo(ax, ay, bx, by, x, y, l.r)) return;
          estado[i] = "cortada";
          if (l.bomba) {
            fx.estallido(x, y, ROJO, 30, 1.8); fx.humo(x, y, 12); temblor.sacudir(16, 0.5); ctx.sonar("explosion");
            fx.numero(x, y - 30, "¡Bum!", ROJO, 28); perderVida(); return;
          }
          cortadas++;
          const ang = Math.atan2(by - ay, bx - ax);
          for (const lado of [-1, 1]) mitades.push({ x, y, vx: Math.cos(ang + (lado * Math.PI) / 2) * 90 + l.vx * 0.2, vy: Math.sin(ang + (lado * Math.PI) / 2) * 90 - 60, g: ang, vg: lado * 4, tipo: l.tipo, lado, t: 0 });
          fx.estallido(x, y, ZUMO[l.tipo], 14, 1); manchas.push({ x, y, color: ZUMO[l.tipo], t: 0 });
          ctx.sonar("tajo");
          // Combo: varias frutas en el mismo tajo (menos de 0,25 s)
          if (reloj - tajo.t < 0.25) tajo.n++; else tajo = { t: reloj, n: 1 };
          tajo.t = reloj;
          if (tajo.n >= 3) { cortadas++; fx.numero(x, y - 40, `¡Combo ×${tajo.n}! +1`, MOSTAZA, 22 + tajo.n * 2); ctx.sonar("combo"); }
        });
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && empezado && !acabado) {
          t += dt;
          nv.lanzadas.forEach((l, i) => {
            if (estado[i] !== "vuela" || t < l.t) return;
            const [, y] = posFruta(l, t);
            if (y > 700 && t > l.t + 0.5) { estado[i] = "perdida"; if (!l.bomba) { perderVida(); fx.numero(180, 600, "¡Se cayó!", ROJO, 18); } }
          });
          if (t > nv.duracion + 2.5) terminar();
        }
        fondoPintado(c, ancho, alto, "frutas/cf_fondo", 0.3);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Manchas de zumo que se secan
        for (const m of manchas) { m.t += dt; c.globalAlpha = Math.max(0, 0.35 - m.t * 0.15); c.beginPath(); c.arc(m.x, m.y, 30 + m.t * 6, 0, Math.PI * 2); c.fillStyle = m.color; c.fill(); }
        manchas = manchas.filter((m) => m.t < 2.4); c.globalAlpha = 1;
        // Frutas y bombas en el aire (giran)
        nv.lanzadas.forEach((l, i) => {
          if (estado[i] !== "vuela" || t < l.t) return;
          const [x, y] = posFruta(l, t), giro = (t - l.t) * (l.vx > 0 ? 2 : -2);
          if (l.bomba) {
            if (!sprite(c, "minas/mi_mina", x, y, l.r * 2.4, { giro })) { c.beginPath(); c.arc(x, y, l.r, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill(); }
            if (Math.floor(reloj * 14) % 2) { c.beginPath(); c.arc(x + l.r * 0.6, y - l.r * 0.9, 4, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); }
          } else sprite(c, `mahjong/mj_${l.tipo}`, x, y, l.r * 2.3, { giro });
        });
        // Mitades que caen
        for (const h of mitades) {
          h.t += dt; h.vy += 900 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.g += h.vg * dt;
          const im = arte(`mahjong/mj_${h.tipo}`);
          if (!im) continue;
          const tam = 60, w = im.naturalWidth, hh = im.naturalHeight, k = tam / Math.max(w, hh);
          c.save(); c.translate(h.x, h.y); c.rotate(h.g);
          c.beginPath(); c.rect(h.lado < 0 ? -tam : 0, -tam, tam, tam * 2); c.clip();
          c.drawImage(im, (-w * k) / 2, (-hh * k) / 2, w * k, hh * k);
          c.restore();
        }
        mitades = mitades.filter((h) => h.y < 760);
        // Estela del dedo: se afila y se desvanece
        trazo = trazo.filter((p) => reloj - p.t < 0.15);
        if (trazo.length > 1) {
          c.lineCap = "round";
          for (let k = 1; k < trazo.length; k++) {
            const a = trazo[k - 1], b = trazo[k], f = k / trazo.length;
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = 2 + f * 10; c.strokeStyle = `rgba(255,255,255,${0.3 + f * 0.6})`; c.stroke();
          }
          c.lineCap = "butt";
        }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Corta ${nv.objetivo} frutas`, String(cortadas), "cortadas", { txt: "✕".repeat(3 - Math.max(0, vidas)) + "○".repeat(Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, cortadas / nv.objetivo), cortadas >= nv.objetivo ? "#7a9a3a" : MOSTAZA);
        if (!empezado) letras(c, "Toca para empezar · desliza para cortar", ancho / 2, alto * 0.55, 18, PAPEL);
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
          if (!empezado) { empezado = true; ctx.sonar("subir"); return; }
          trazo = [{ x: mundo.x(x), y: mundo.y(y), t: reloj }];
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!empezado || acabado || !trazo.length) return;
          const p = { x: mundo.x(x), y: mundo.y(y), t: reloj }, u = trazo[trazo.length - 1];
          if (Math.hypot(p.x - u.x, p.y - u.y) > 4) { cortar(u.x, u.y, p.x, p.y); trazo.push(p); }
        },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; } trazo = []; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasFrutas(cortadas, nv.objetivo, vidas), lineas: [`${cortadas} frutas cortadas (pedía ${nv.objetivo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: vidas <= 0 ? "¡Sin vidas!" : "¡Casi!", lineas: [`${cortadas} de ${nv.objetivo} frutas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
