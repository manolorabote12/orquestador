// Tríos (tipo Tile Match) con el estilo común de los años 30: mercadillo, fichas de marfil en capas con las caras del
// Mahjong, bandeja de 7 huecos, tríos que desaparecen, mapa de niveles y potenciadores (deshacer, sacar 3, barajar).

import { arrancar, type DefJuego } from "./marco";
import { CARAS } from "./mahjong-logica";
import { BANDEJA, barajar, coger, crear, deshacer, estrellasDe, libre, llena, nivel, quedan, sacar, semilla, type Bandeja, type Ficha, type Nivel } from "./trios-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, arte, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";

const MADERA = "#6b4428";
export function precargarTrios(): void { precargar([...CARAS.map((c) => `mahjong/mj_${c}`), "trios/tr_fondo", "trios/tr_mapa"]); }

interface Guardado { hasta: number; estrellas: Record<number, number>; deshacer: number; sacar: number; barajar: number }
const CLAVE = "pp-trios";
function leer(): Guardado {
  try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g && g.hasta) return g; } catch { /* nada */ }
  return { hasta: 1, estrellas: {}, deshacer: 3, sacar: 2, barajar: 2 };
}
function guardar(g: Guardado): void { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } }

export const juegoTrios: DefJuego = {
  id: "pp-trios", titulo: "Tríos", descripcion: "Toca fichas y junta tres iguales en la bandeja. ¡Que no se te llene!",
  imagen: "arte/mahjong/mj_manzana.webp", color: ROJO,
  crear(lienzo, base) {
    precargarTrios();
    return arrancar(lienzo, "pp-trios", base.toque, (ctx) => {
      let g = leer();
      const mapa = new MapaNiveles({ fondo: "trios/tr_mapa", titulo: "Tríos" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let niv: Nivel = nivel(1), fs: Ficha[] = [], total = 0, b: Bandeja = { caras: [], ids: [] };
      let tiempo = 0, ultima = -1, ganado = false, estrellas = 0, tFin = 0, combo = 0, ultimoTrio = -10;
      let vuelan: { f: Ficha; x0: number; y0: number; t: number }[] = [], puf: { i: number; cara: number; t: number }[] = [];
      let fx = new Efectos(), zonas: Record<string, Zona> = {}, aviso = { txt: "", t: 0 };
      let geo = { u: 10, v: 12, x0: 0, y0: 0, d: 3 }, ranura = { x0: 0, y: 0, w: 40 };

      const mostrar = (txt: string) => { aviso = { txt, t: 1.4 }; };
      const empezar = (n: number) => {
        niv = nivel(n); fs = crear(niv, semilla(n * 6007 + 1)); total = fs.length;
        b = { caras: [], ids: [] }; tiempo = 0; ultima = -1; ganado = false; vuelan = []; puf = []; combo = 0; ultimoTrio = -10;
        fx = new Efectos(); modo = "juego"; ctx.sonar("cartas");
      };
      const pos = (f: Ficha): [number, number] => [geo.x0 + f.x * geo.u - f.z * geo.d, geo.y0 + f.y * geo.v - f.z * geo.d];
      const posRanura = (i: number): [number, number] => [ranura.x0 + i * ranura.w + ranura.w * 0.08, ranura.y];

      const ficha = (c: CanvasRenderingContext2D, cara: number, x: number, y: number, w: number, h: number, apagada = false, alfa = 1) => {
        c.globalAlpha = alfa;
        const d = w * 0.12;
        c.fillStyle = "#b88f52"; c.beginPath(); c.roundRect(x + d * 0.6, y + d, w, h, 7); c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke();
        c.fillStyle = "#f6ecd2"; c.beginPath(); c.roundRect(x, y, w, h, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        if (!sprite(c, `mahjong/mj_${CARAS[cara]}`, x + w / 2, y + h / 2, Math.min(w, h) * 0.8)) letras(c, String(cara), x + w / 2, y + h / 2, w * 0.4, TINTA, "center", false);
        if (apagada) { c.fillStyle = "rgba(50,32,16,0.45)"; c.beginPath(); c.roundRect(x, y, w, h, 7); c.fill(); }
        c.globalAlpha = 1;
      };

      const terminar = (gano: boolean) => {
        ganado = gano; modo = "fin"; tFin = 0;
        if (gano) {
          estrellas = estrellasDe(tiempo, total);
          g.estrellas[niv.n] = Math.max(g.estrellas[niv.n] ?? 0, estrellas);
          if (g.hasta === niv.n) { g.hasta++; if (niv.n % 2 === 0) g.deshacer++; if (niv.n % 3 === 0) g.sacar++; if (niv.n % 4 === 0) g.barajar++; }
          guardar(g); ctx.guardarMejor(niv.n); ctx.nivel(niv.n);
          ctx.sonar("victoria"); ctx.vibrar("exito");
          for (let i = 0; i < 50; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [MOSTAZA, TEAL, ROJO][i % 3], 1, 2);
        } else { ctx.sonar("derrota"); ctx.vibrar("error"); }
      };

      const tocarFicha = (f: Ficha) => {
        const [x0, y0] = pos(f);
        const cara = coger(fs, b, f);
        ultima = f.id;
        vuelan.push({ f, x0, y0, t: 0 });
        ctx.sonar("toque"); ctx.vibrar("suave");
        if (cara !== null) {
          combo = tiempo - ultimoTrio < 4 ? combo + 1 : 1; ultimoTrio = tiempo;
          puf.push({ i: Math.max(0, b.caras.length - 0), cara, t: 0 });
          setTimeout(() => {
            const [px, py] = posRanura(Math.min(BANDEJA - 1, b.caras.length + 1));
            fx.estallido(px, py + ranura.w * 0.6, MOSTAZA, 16, 1.1);
            if (combo > 1) fx.numero(ctx.ancho / 2, ranura.y - 30, `¡Combo x${combo}!`, MOSTAZA, 22);
            ctx.sonar(combo > 1 ? "combo" : "moneda");
          }, 220);
          ultima = -1;
        }
        if (!quedan(fs) && !b.caras.length) setTimeout(() => terminar(true), 500);
        else if (llena(b)) setTimeout(() => { if (llena(b)) terminar(false); }, 400);
        else if (b.caras.length >= BANDEJA - 2) mostrar("¡Cuidado, bandeja casi llena!");
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const fo = arte("trios/tr_fondo");
        if (fo) { const k = Math.max(ancho / fo.naturalWidth, alto / fo.naturalHeight); c.drawImage(fo, (ancho - fo.naturalWidth * k) / 2, (alto - fo.naturalHeight * k) / 2, fo.naturalWidth * k, fo.naturalHeight * k); }
        else { c.fillStyle = "#c49a5a"; c.fillRect(0, 0, ancho, alto); }
        c.fillStyle = "rgba(29,20,16,0.2)"; c.fillRect(0, 0, ancho, alto);
        // Tablero (12 x 16 medias fichas: la fila de abajo es para las que se sacan)
        const zonaAlto = alto - 96 - 200;
        const u = Math.min((ancho - 20) / 13, zonaAlto / (16.6 * 1.18));
        geo = { u, v: u * 1.18, d: u * 0.22, x0: (ancho - 12 * u) / 2 + u * 0.4, y0: 100 + (zonaAlto - 16 * u * 1.18) / 2 + u * 0.3 };
        const orden = fs.filter((f) => !f.fuera).sort((a, b2) => a.z - b2.z || a.y - b2.y || a.x - b2.x);
        for (const f of orden) { const [x, y] = pos(f); ficha(c, f.cara, x, y, geo.u * 2, geo.v * 2, !libre(fs, f)); }
        // Bandeja
        const bw = Math.min(ancho - 24, 7 * 56), bx = (ancho - bw) / 2, by = alto - 182;
        ranura = { x0: bx + 8, y: by + 12, w: (bw - 16) / BANDEJA };
        panel(c, bx, by, bw, ranura.w * 1.25 + 22, MADERA, 18);
        for (let i = 0; i < BANDEJA; i++) { const [x, y] = posRanura(i); c.fillStyle = "rgba(29,20,16,0.35)"; c.beginPath(); c.roundRect(x, y, ranura.w * 0.84, ranura.w * 1.1, 6); c.fill(); }
        const enVuelo = new Set(vuelan.map((v) => v.f.id));
        b.ids.forEach((id, i) => { if (enVuelo.has(id)) return; const [x, y] = posRanura(i); ficha(c, b.caras[i], x, y, ranura.w * 0.84, ranura.w * 1.1); });
        if (b.caras.length >= BANDEJA - 2) { c.lineWidth = 4; c.strokeStyle = `rgba(217,65,43,${0.5 + Math.sin(tiempo * 10) * 0.5})`; c.beginPath(); c.roundRect(bx, by, bw, ranura.w * 1.25 + 22, 18); c.stroke(); }
        // Fichas volando a la bandeja
        for (const v of vuelan) {
          v.t += dt * 4.5;
          const i = b.ids.indexOf(v.f.id), [tx, ty] = posRanura(i >= 0 ? i : Math.min(BANDEJA - 1, b.ids.length));
          const k = Math.min(1, v.t), e = 1 - (1 - k) * (1 - k);
          const w = geo.u * 2 + (ranura.w * 0.84 - geo.u * 2) * e, h = geo.v * 2 + (ranura.w * 1.1 - geo.v * 2) * e;
          ficha(c, v.f.cara, v.x0 + (tx - v.x0) * e, v.y0 + (ty - v.y0) * e - Math.sin(k * Math.PI) * 30, w, h, false, i >= 0 || k < 1 ? 1 : 1 - (k - 1));
        }
        vuelan = vuelan.filter((v) => v.t < 1);
        // Cabecera
        panel(c, 10, 10, ancho - 20, 78, MADERA, 18);
        letras(c, `Nivel ${niv.n}`, 26, 34, 18, PAPEL, "left");
        letras(c, `${quedan(fs)} / ${total} fichas`, 26, 62, 13, PAPEL_OSCURO, "left");
        const m2 = Math.floor(tiempo / 60), s2 = String(Math.floor(tiempo % 60)).padStart(2, "0");
        letras(c, `${m2}:${s2}`, ancho - 28, 40, 24, PAPEL, "right");
        const est = estrellasDe(tiempo, total);
        letras(c, "★".repeat(est), ancho - 28, 66, 13, MOSTAZA, "right");
        // Potenciadores
        const yb = alto - 82, sep = (ancho - 4 * 84) / 5;
        const boton = (id: string, i: number, txt: string, num: number | null, activo: boolean) => {
          const z = { x: sep + i * (84 + sep), y: yb, w: 84, h: 62 };
          panel(c, z.x, z.y, z.w, z.h, activo ? PAPEL : PAPEL_OSCURO, 14);
          letras(c, txt, z.x + 42, z.y + 24, 14, TINTA, "center", false);
          if (num !== null) letras(c, String(num), z.x + 42, z.y + 45, 13, activo ? TEAL : "#8a7a60", "center", false);
          zonas[id] = z;
        };
        boton("mapa", 0, "Mapa", null, true);
        boton("deshacer", 1, "Deshacer", g.deshacer, g.deshacer > 0 && ultima >= 0);
        boton("sacar", 2, "Sacar 3", g.sacar, g.sacar > 0 && b.caras.length > 0);
        boton("barajar", 3, "Barajar", g.barajar, g.barajar > 0);
        fx.dibujar(c, dt);
        if (aviso.t > 0) { aviso.t -= dt; c.globalAlpha = Math.min(1, aviso.t * 2); letras(c, aviso.txt, ancho / 2, by - 24, 18, MOSTAZA); c.globalAlpha = 1; }
      };

      const fichaEn = (x: number, y: number): Ficha | null => {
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
            if (dentro(x, y, zonas.otra)) empezar(ganado ? niv.n + 1 : niv.n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = leer(); }
            return;
          }
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = leer(); return; }
          if (dentro(x, y, zonas.deshacer)) { if (g.deshacer > 0 && ultima >= 0 && deshacer(fs, b, ultima)) { g.deshacer--; guardar(g); ultima = -1; ctx.sonar("cartas"); } else ctx.sonar("error"); return; }
          if (dentro(x, y, zonas.sacar)) { if (g.sacar > 0 && b.caras.length) { sacar(fs, b); g.sacar--; guardar(g); ultima = -1; ctx.sonar("cofre"); mostrar("¡Fuera de la bandeja!"); } else ctx.sonar("error"); return; }
          if (dentro(x, y, zonas.barajar)) { if (g.barajar > 0) { barajar(fs, Math.random); g.barajar--; guardar(g); ctx.sonar("cartas"); mostrar("¡Barajado!"); } else ctx.sonar("error"); return; }
          if (llena(b)) return;
          const f = fichaEn(x, y);
          if (!f) return;
          if (!libre(fs, f)) { ctx.sonar("error"); return; }
          tocarFicha(f);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const n = mapa.soltar(x, y, g); if (n) empezar(n); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          if (modo === "juego") tiempo += dt;
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, ganado
              ? { titulo: `¡Nivel ${niv.n}!`, estrellas, lineas: [`${Math.floor(tiempo)} segundos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" }
              : { titulo: "¡Bandeja llena!", lineas: [`Te faltaron ${quedan(fs)} fichas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
