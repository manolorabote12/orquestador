// Mahjong con el estilo común de los años 30: salón de té, fichas de marfil con dibujitos propios, capas en 3D,
// mapa de niveles, combos, pista, barajar y deshacer. Toca dos fichas libres iguales para quitarlas.

import { arrancar, type DefJuego } from "./marco";
import { CARAS, barajar, crear, estrellasDe, libre, medidas, nivel, parejas, quedan, semilla, type Ficha, type Nivel } from "./mahjong-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, TEAL, TINTA, arte, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";

const MADERA = "#6b4428";
export function precargarMahjong(): void { precargar([...CARAS.map((c) => `mahjong/mj_${c}`), "mahjong/mj_fondo", "mahjong/mj_mapa"]); }

interface Guardado { hasta: number; estrellas: Record<number, number>; pistas: number; barajas: number }
const CLAVE = "pp-mahjong";
function leer(): Guardado {
  try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g && g.hasta) return g; } catch { /* nada */ }
  return { hasta: 1, estrellas: {}, pistas: 3, barajas: 2 };
}
function guardar(g: Guardado): void { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } }

export const juegoMahjong: DefJuego = {
  id: "pp-mahjong", titulo: "Mahjong", descripcion: "Encuentra parejas de fichas libres y vacía el tablero. Formas nuevas en cada nivel.",
  imagen: "arte/mahjong/mj_taza.webp", color: TEAL,
  crear(lienzo, base) {
    precargarMahjong();
    return arrancar(lienzo, "pp-mahjong", base.toque, (ctx) => {
      let g = leer();
      const mapa = new MapaNiveles({ fondo: "mahjong/mj_mapa", titulo: "Mahjong" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let niv: Nivel = nivel(1), fs: Ficha[] = [], total = 0, sel: Ficha | null = null;
      let tiempo = 0, puntos = 0, combo = 0, ultimoPar = -10, deshacer = 3, estrellas = 0, tFin = 0, ganado = false;
      let historia: [number, number][] = [], ayuda: [Ficha, Ficha] | null = null, temblor: { f: Ficha; t: number } | null = null;
      let vuelan: { a: Ficha; b: Ficha; t: number; ax: number; ay: number; bx: number; by: number }[] = [];
      let fx = new Efectos(), zonas: Record<string, Zona> = {}, aviso = { txt: "", t: 0 };
      let geo = { u: 10, v: 12, x0: 0, y0: 0, d: 3 };

      const mostrar = (txt: string) => { aviso = { txt, t: 1.5 }; };
      const empezar = (n: number) => {
        niv = nivel(n); fs = crear(niv, semilla(n * 4111 + 5)); total = fs.length;
        sel = null; tiempo = 0; puntos = 0; combo = 0; ultimoPar = -10; deshacer = 3; historia = []; ayuda = null; vuelan = []; ganado = false;
        fx = new Efectos(); modo = "juego"; ctx.sonar("cartas");
      };
      const pos = (f: Ficha): [number, number] => [geo.x0 + f.x * geo.u - f.z * geo.d, geo.y0 + f.y * geo.v - f.z * geo.d];

      const quitar = (a: Ficha, b: Ficha) => {
        const [ax, ay] = pos(a), [bx, by] = pos(b);
        a.fuera = true; b.fuera = true; historia.push([a.id, b.id]); sel = null; ayuda = null;
        vuelan.push({ a, b, t: 0, ax, ay, bx, by });
        combo = tiempo - ultimoPar < 4 ? combo + 1 : 1; ultimoPar = tiempo;
        const p = 10 * combo; puntos += p;
        const mx = (ax + bx) / 2 + geo.u, my = (ay + by) / 2 + geo.v;
        if (combo > 1) fx.numero(mx, my - 30, `¡Combo x${combo}!`, MOSTAZA, 20);
        ctx.sonar(combo > 2 ? "combo" : "moneda"); ctx.vibrar("suave");
        if (!quedan(fs)) {
          ganado = true;
          estrellas = estrellasDe(niv, tiempo);
          g.estrellas[niv.n] = Math.max(g.estrellas[niv.n] ?? 0, estrellas);
          if (g.hasta === niv.n) { g.hasta++; if (niv.n % 2 === 0) g.pistas++; if (niv.n % 4 === 0) g.barajas++; }
          guardar(g); ctx.guardarMejor(puntos); ctx.nivel(niv.n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let i = 0; i < 50; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [MOSTAZA, TEAL, "#d9412b"][i % 3], 1, 2); }, 500);
        } else if (!parejas(fs).length) {
          // Atascado: se baraja gratis (en estos juegos no se pierde)
          setTimeout(() => { barajar(fs, Math.random); mostrar("¡Sin parejas! Barajando…"); ctx.sonar("cartas"); }, 600);
        }
      };

      const dibujarFicha = (c: CanvasRenderingContext2D, f: Ficha, x: number, y: number, esLibre: boolean, elegida: boolean, alfa = 1) => {
        const w = geo.u * 2, h = geo.v * 2, d = geo.d;
        c.globalAlpha = alfa;
        // Sombra en la capa de abajo y canto (abajo y derecha) para dar volumen
        if (f.z > 0) { c.fillStyle = "rgba(29,20,16,0.25)"; c.beginPath(); c.roundRect(x + d * 1.6, y + d * 2, w, h, 6); c.fill(); }
        c.fillStyle = "#b88f52"; c.beginPath(); c.roundRect(x + d * 0.6, y + d, w, h, 6); c.fill();
        c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke();
        c.fillStyle = elegida ? "#fff4c9" : "#f6ecd2"; c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill();
        c.lineWidth = elegida ? 3.5 : 2; c.strokeStyle = elegida ? MOSTAZA : TINTA; c.stroke();
        if (!sprite(c, `mahjong/mj_${CARAS[f.cara]}`, x + w / 2, y + h / 2, Math.min(w, h) * 0.82)) letras(c, CARAS[f.cara].slice(0, 2), x + w / 2, y + h / 2, w * 0.3, TINTA, "center", false);
        if (!esLibre) { c.fillStyle = "rgba(60,40,20,0.28)"; c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill(); }
        c.globalAlpha = 1;
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const fo = arte("mahjong/mj_fondo");
        if (fo) { const k = Math.max(ancho / fo.naturalWidth, alto / fo.naturalHeight); c.drawImage(fo, (ancho - fo.naturalWidth * k) / 2, (alto - fo.naturalHeight * k) / 2, fo.naturalWidth * k, fo.naturalHeight * k); }
        else { c.fillStyle = "#5b3a24"; c.fillRect(0, 0, ancho, alto); }
        c.fillStyle = "rgba(29,20,16,0.3)"; c.fillRect(0, 0, ancho, alto);
        const m = medidas(fs), zonaAlto = alto - 110 - 100;
        const u = Math.min((ancho - 24) / (m.w + 0.6), zonaAlto / ((m.h + 0.6) * 1.28));
        geo = { u, v: u * 1.28, d: u * 0.42, x0: (ancho - m.w * u) / 2 + u * 0.3, y0: 104 + (zonaAlto - m.h * u * 1.28) / 2 + u * 0.4 };
        const orden = fs.filter((f) => !f.fuera).sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y);
        for (const f of orden) {
          let [x, y] = pos(f);
          if (temblor?.f === f) x += Math.sin(temblor.t * 60) * 4 * (temblor.t / 0.3);
          const elegida = sel === f, esLibre = libre(fs, f);
          if (elegida) y -= 4;
          dibujarFicha(c, f, x, y, esLibre, elegida);
        }
        if (ayuda) for (const f of ayuda) {
          if (f.fuera) continue;
          const [x, y] = pos(f);
          c.beginPath(); c.roundRect(x - 4, y - 4, geo.u * 2 + 8, geo.v * 2 + 8, 9); c.lineWidth = 5; c.strokeStyle = `rgba(47,143,131,${0.6 + Math.sin(tiempo * 8) * 0.4})`; c.stroke();
        }
        if (temblor) { temblor.t -= dt; if (temblor.t <= 0) temblor = null; }
        // Parejas que se van: se juntan en el centro y hacen ¡puf!
        for (const v of vuelan) {
          v.t += dt * 3;
          const k = Math.min(1, v.t), mx = (v.ax + v.bx) / 2, my = (v.ay + v.by) / 2 - 20;
          const e = k * k;
          dibujarFicha(c, v.a, v.ax + (mx - geo.u * 1.05 - v.ax) * e, v.ay + (my - v.ay) * e, true, false, 1 - Math.max(0, k - 0.8) * 5);
          dibujarFicha(c, v.b, v.bx + (mx + geo.u * 1.05 - v.bx) * e, v.by + (my - v.by) * e, true, false, 1 - Math.max(0, k - 0.8) * 5);
          if (v.t >= 1 && v.t - dt * 3 < 1) { fx.estallido(mx + geo.u, my + geo.v, MOSTAZA, 12); fx.humo(mx + geo.u, my + geo.v, 4); }
        }
        vuelan = vuelan.filter((v) => v.t < 1.1);
        // Cabecera
        panel(c, 10, 10, ancho - 20, 78, MADERA, 18);
        letras(c, `Nivel ${niv.n}`, 26, 34, 18, PAPEL, "left");
        letras(c, `${quedan(fs)} / ${total} fichas`, 26, 62, 13, PAPEL_OSCURO, "left");
        const m2 = Math.floor(tiempo / 60), s2 = String(Math.floor(tiempo % 60)).padStart(2, "0");
        letras(c, `${m2}:${s2}`, ancho / 2 + 20, 40, 26, tiempo <= niv.par ? PAPEL : PAPEL_OSCURO);
        letras(c, tiempo <= niv.par ? "★★★" : tiempo <= niv.par * 1.6 ? "★★" : "★", ancho / 2 + 20, 66, 13, MOSTAZA);
        letras(c, String(puntos), ancho - 28, 44, 22, MOSTAZA, "right");
        // Botones
        const yb = alto - 78, sep = (ancho - 4 * 84) / 5;
        const boton = (id: string, i: number, txt: string, num: number | null, activo: boolean) => {
          const z = { x: sep + i * (84 + sep), y: yb, w: 84, h: 60 };
          panel(c, z.x, z.y, z.w, z.h, activo ? PAPEL : PAPEL_OSCURO, 14);
          letras(c, txt, z.x + 42, z.y + 24, 14, TINTA, "center", false);
          if (num !== null) letras(c, String(num), z.x + 42, z.y + 44, 13, activo ? TEAL : "#8a7a60", "center", false);
          zonas[id] = z;
        };
        boton("mapa", 0, "Mapa", null, true);
        boton("deshacer", 1, "Deshacer", deshacer, deshacer > 0 && historia.length > 0);
        boton("pista", 2, "Pista", g.pistas, g.pistas > 0);
        boton("barajar", 3, "Barajar", g.barajas, g.barajas > 0);
        fx.dibujar(c, dt);
        if (aviso.t > 0) { aviso.t -= dt; c.globalAlpha = Math.min(1, aviso.t * 2); letras(c, aviso.txt, ancho / 2, alto * 0.45, 26, MOSTAZA); c.globalAlpha = 1; }
      };

      const fichaEn = (x: number, y: number): Ficha | null => {
        // La de más arriba que esté bajo el dedo
        let mejor: Ficha | null = null;
        for (const f of fs) {
          if (f.fuera) continue;
          const [fx0, fy0] = pos(f);
          if (x >= fx0 && x <= fx0 + geo.u * 2 && y >= fy0 && y <= fy0 + geo.v * 2 && (!mejor || f.z > mejor.z)) mejor = f;
        }
        return mejor;
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(niv.n + 1);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = leer(); }
            return;
          }
          if (ganado) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = leer(); return; }
          if (dentro(x, y, zonas.deshacer)) {
            const h = historia.pop();
            if (h && deshacer > 0) { for (const id of h) fs[id].fuera = false; deshacer--; sel = null; puntos = Math.max(0, puntos - 10); ctx.sonar("cartas"); } else ctx.sonar("error");
            return;
          }
          if (dentro(x, y, zonas.pista)) {
            const p = parejas(fs);
            if (g.pistas > 0 && p.length) { ayuda = p[0]; g.pistas--; guardar(g); ctx.sonar("subir"); } else ctx.sonar("error");
            return;
          }
          if (dentro(x, y, zonas.barajar)) {
            if (g.barajas > 0) { g.barajas--; guardar(g); barajar(fs, Math.random); sel = null; ayuda = null; ctx.sonar("cartas"); mostrar("¡Barajado!"); } else ctx.sonar("error");
            return;
          }
          const f = fichaEn(x, y);
          if (!f) { sel = null; return; }
          if (!libre(fs, f)) { temblor = { f, t: 0.3 }; ctx.sonar("error"); return; }
          if (!sel || sel === f) { sel = sel === f ? null : f; ctx.sonar("toque"); return; }
          if (sel.cara === f.cara) quitar(sel, f);
          else { sel = f; ctx.sonar("toque"); }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const n = mapa.soltar(x, y, g); if (n) empezar(n); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          if (modo === "juego" && !ganado) tiempo += dt;
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const m2 = Math.floor(tiempo / 60), s2 = String(Math.floor(tiempo % 60)).padStart(2, "0");
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${niv.n}!`, estrellas, lineas: [`Tiempo ${m2}:${s2}`, `${puntos} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
