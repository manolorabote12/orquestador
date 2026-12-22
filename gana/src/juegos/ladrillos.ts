// Ladrillos (rompe-bloques) con el estilo común de los años 30: escenario de vodevil, ladrillos de cartel,
// bola de acero con estela, pala de madera que se estira, premios que caen, combos y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ALTO, ANCHO, estrellasArcade, lanzar, ladrillosRotos, multiplicarBolas, nivelLadrillos, pasoLadrillos, type Ladrillos } from "./arcade-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarLadrillos(): void { precargar(["ladrillos/la_fondo", "ladrillos/la_mapa", "ladrillos/la_pala"]); }
const datos = progreso("pp-ladrillos");
const COLORES = [ROJO, MOSTAZA, TEAL, "#4f6fa8", "#7a9a3a", "#8e5bb5"];
const PREMIO: Record<string, { txt: string; color: string }> = { ancha: { txt: "↔", color: TEAL }, multi: { txt: "×3", color: ROJO }, lenta: { txt: "◷", color: "#4f6fa8" } };

export const juegoLadrillos: DefJuego = {
  id: "pp-ladrillos", titulo: "Ladrillos", descripcion: "Rompe todos los ladrillos con la bola sin dejarla caer. Premios que caen, combos y niveles con formas.",
  imagen: "arte/ladrillos/la_fondo.webp", color: ROJO,
  crear(lienzo, base) {
    precargarLadrillos();
    return arrancar(lienzo, "pp-ladrillos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "ladrillos/la_mapa", titulo: "Ladrillos" });
      const mundo = new Mundo(ANCHO, ALTO);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, e: Ladrillos = nivelLadrillos(1), tFin = 0, ganado = false, combo = 0, estira = 0;
      let caen: { x: number; y: number; tipo: string }[] = [], efectos: { tipo: string; t: number }[] = [];
      let estela: { x: number; y: number }[][] = [], golpeados: Map<number, number> = new Map();
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, dedoX: number | null = null;

      const empezar = (k: number) => {
        n = k; e = nivelLadrillos(k); ganado = false; combo = 0; caen = []; efectos = []; estela = []; golpeados = new Map();
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };

      const activar = (tipo: string) => {
        ctx.sonar("cofre"); ctx.vibrar("suave");
        if (tipo === "multi") multiplicarBolas(e);
        else efectos = efectos.filter((x) => x.tipo !== tipo).concat({ tipo, t: 12 });
        fx.numero(e.pala.x, e.pala.y - 30, tipo === "ancha" ? "¡Pala grande!" : tipo === "multi" ? "¡Triple bola!" : "¡Más despacio!", MOSTAZA, 18);
      };

      const actualizar = (dt: number) => {
        // Efectos de los premios: pala grande y bola lenta (duran 12 s)
        for (const x of efectos) x.t -= dt;
        efectos = efectos.filter((x) => x.t > 0);
        e.pala.w += ((efectos.some((x) => x.tipo === "ancha") ? 118 : 76) - e.pala.w) * Math.min(1, dt * 8);
        const lenta = efectos.some((x) => x.tipo === "lenta") ? 0.7 : 1;
        if (dedoX !== null) e.pala.x += (Math.max(e.pala.w / 2, Math.min(ANCHO - e.pala.w / 2, dedoX)) - e.pala.x) * Math.min(1, dt * 25);
        const ev = pasoLadrillos(e, dt * lenta);
        for (const v of ev) {
          if (v.tipo === "rebote") ctx.sonar("toque");
          else if (v.tipo === "pala") { estira = 1; combo = 0; ctx.sonar("golpe"); ctx.vibrar("suave"); }
          else if (v.tipo === "golpe") { ctx.sonar("golpe"); fx.estallido(v.x, v.y, PAPEL, 4, 0.4); temblor.sacudir(2, 0.08); }
          else if (v.tipo === "romper") {
            combo++;
            fx.estallido(v.x, v.y, COLORES[v.color ?? 0], 12, 0.9); fx.humo(v.x, v.y, 2);
            ctx.sonar(combo >= 4 ? "combo" : "cristal");
            if (combo >= 3) fx.numero(v.x, v.y - 10, `Combo ×${combo}`, MOSTAZA, 14 + Math.min(10, combo));
            temblor.sacudir(3 + Math.min(6, combo), 0.12);
          } else if (v.tipo === "premio") caen.push({ x: v.x, y: v.y, tipo: v.premio! });
          else if (v.tipo === "perder") {
            temblor.sacudir(12, 0.4); ctx.sonar("error"); ctx.vibrar("error"); combo = 0; efectos = [];
            fx.numero(ANCHO / 2, ALTO / 2, e.vidas > 0 ? `¡Ay! Quedan ${e.vidas}` : "¡Se acabó!", ROJO, 26);
            if (e.vidas <= 0) setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900);
          }
        }
        for (const p of caen) p.y += 150 * dt;
        caen = caen.filter((p) => {
          if (p.y > e.pala.y - 12 && p.y < e.pala.y + 12 && Math.abs(p.x - e.pala.x) < e.pala.w / 2 + 14) { activar(p.tipo); return false; }
          return p.y < ALTO + 30;
        });
        if (!ganado && ladrillosRotos(e)) {
          ganado = true;
          const est = estrellasArcade(e.vidas, [2, 3]);
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ANCHO / 2, ALTO * 0.35, COLORES[k % 6], 1, 2.2); }, 700);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !ganado && e.vidas > 0) actualizar(dt);
        fondoPintado(c, ancho, alto, "ladrillos/la_fondo", 0.45);
        mundo.ajustar(ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Ladrillos de cartel: brillo arriba, grietas según la vida que les queda
        for (const [i, l] of e.ladrillos.entries()) {
          if (l.vida <= 0) continue;
          const tg = golpeados.get(i) ?? 0;
          const color = l.duro ? "#7d7468" : COLORES[l.color];
          panel(c, l.x, l.y, l.w, l.h, color, 5);
          c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(l.x + 4, l.y + 3, l.w - 8, 3);
          if (l.duro) { c.fillStyle = "rgba(29,20,16,0.4)"; for (const k of [0.25, 0.75]) { c.beginPath(); c.arc(l.x + l.w * k, l.y + l.h / 2, 2, 0, Math.PI * 2); c.fill(); } }
          if (l.vida >= 2) { c.strokeStyle = "rgba(29,20,16,0.5)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(l.x + l.w * 0.3, l.y + 2); c.lineTo(l.x + l.w * 0.4, l.y + l.h * 0.6); c.lineTo(l.x + l.w * 0.33, l.y + l.h - 2); c.stroke(); }
          if (l.vida >= 3) { c.beginPath(); c.moveTo(l.x + l.w * 0.7, l.y + 2); c.lineTo(l.x + l.w * 0.62, l.y + l.h - 2); c.stroke(); }
          if (l.premio) letras(c, "?", l.x + l.w / 2, l.y + l.h / 2 + 1, 12, PAPEL);
          if (tg > 0) golpeados.set(i, tg - dt);
        }
        // Premios cayendo
        for (const p of caen) {
          const d = PREMIO[p.tipo];
          c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(reloj * 6) * 0.2);
          panel(c, -16, -11, 32, 22, d.color, 10); letras(c, d.txt, 0, 1, 14, PAPEL); c.restore();
        }
        // Bolas con estela
        e.bolas.forEach((b, i) => {
          const est = (estela[i] ??= []);
          est.unshift({ x: b.x, y: b.y }); if (est.length > 8) est.pop();
          est.forEach((q, k) => { c.globalAlpha = 0.25 * (1 - k / 8); c.beginPath(); c.arc(q.x, q.y, b.r * (1 - k / 10), 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); });
          c.globalAlpha = 1;
          // Bola de acero: degradado con brillo y contorno de tinta
          const gr = c.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, 1, b.x, b.y, b.r);
          gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, "#d9d4c8"); gr.addColorStop(1, "#6d665c");
          c.beginPath(); c.arc(b.x + 1.5, b.y + 2, b.r, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
          c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.fillStyle = gr; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        });
        estela.length = e.bolas.length;
        // Pala de madera que se estira al golpear (goma de los dibujos antiguos)
        estira = Math.max(0, estira - dt * 5);
        const pw = e.pala.w * (1 + estira * 0.15), ph = 14 * (1 - estira * 0.3);
        const imPala = arte("ladrillos/la_pala");
        if (imPala) { const hh = Math.max(ph * 1.6, (pw * imPala.naturalHeight) / imPala.naturalWidth); c.drawImage(imPala, e.pala.x - pw / 2, e.pala.y - hh / 2, pw, hh); }
        else { panel(c, e.pala.x - pw / 2, e.pala.y - ph / 2, pw, ph, "#a8743f", 8); }
        if (e.bolas.some((b) => b.pegada) && e.vidas > 0 && !ganado) letras(c, "Toca para lanzar", ANCHO / 2, ALTO * 0.75, 18, PAPEL);
        fx.dibujar(c, dt);
        c.restore();
        // Cabecera (en la pantalla, encima del mundo)
        const quedan = e.ladrillos.filter((l) => !l.duro && l.vida > 0).length;
        cabecera(c, ancho, `‹ Nivel ${n}`, `${quedan} ladrillos`, String(e.puntos), "puntos", { txt: "♥".repeat(Math.max(0, e.vidas)) + "♡".repeat(3 - Math.max(0, e.vidas)), color: ROJO });
        for (const [k, x] of efectos.entries()) { const d = PREMIO[x.tipo]; panel(c, 14 + k * 64, 90, 58, 24, d.color, 8); letras(c, `${d.txt} ${Math.ceil(x.t)}`, 43 + k * 64, 103, 13, PAPEL); }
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
          if (y < 84 && x < 120) { modo = "mapa"; g = datos.leer(); return; }
          dedoX = mundo.x(x);
          if (e.bolas.some((b) => b.pegada)) { lanzar(e); ctx.sonar("golpe"); }
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } dedoX = mundo.x(x); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; } dedoX = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasArcade(e.vidas, [2, 3]), lineas: [`${e.puntos} puntos`, e.vidas === 3 ? "Sin perder ni una bola" : `Te quedaban ${e.vidas} ${e.vidas === 1 ? "vida" : "vidas"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se acabó!", lineas: ["Sin bolas: vuelve a intentarlo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
