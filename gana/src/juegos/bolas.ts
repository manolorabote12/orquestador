// Ordenar Bolas con el estilo común de los años 30: botica del alquimista, tubos de cristal, mapa de niveles,
// bolas ocultas, deshacer, pista y tubo extra. Toca un tubo para coger las bolas de arriba y otro para soltarlas.

import { arrancar, type DefJuego } from "./marco";
import { CAP, completo, crear, estrellasDe, mover, nivel, pista, puede, racha, resuelto, semilla, type Nivel, type Tubo } from "./bolas-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, TEAL, TINTA, arte, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";

const COLOR = ["#d9412b", "#2f8f83", "#e8b33a", "#4f6fa8", "#7a9a3a", "#8e5bb5", "#e98fae", "#f3ead6", "#e07a2c"];
const rutaBola = (c: number) => (c < 6 ? `burbujas/bu_${c}` : `bolas/or_${c}`);
const MADERA = "#6b4428";
export function precargarBolas(): void {
  precargar(["bolas/or_6", "bolas/or_7", "bolas/or_8", "bolas/or_tubo", "bolas/or_misterio", "bolas/or_fondo", "bolas/or_mapa",
    ...[0, 1, 2, 3, 4, 5].map((i) => `burbujas/bu_${i}`)]);
}

interface Guardado { hasta: number; estrellas: Record<number, number>; pistas: number; tubos: number }
const CLAVE = "pp-bolas";
function leer(): Guardado {
  try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g && g.hasta) return g; } catch { /* nada */ }
  return { hasta: 1, estrellas: {}, pistas: 3, tubos: 2 };
}
function guardar(g: Guardado): void { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } }

export const juegoBolas: DefJuego = {
  id: "pp-bolas", titulo: "Ordenar Bolas", descripcion: "Pasa las bolas de tubo en tubo hasta que cada uno tenga un solo color. Relajante y adictivo.",
  imagen: "arte/burbujas/bu_3.webp", color: TEAL,
  crear(lienzo, base) {
    precargarBolas();
    return arrancar(lienzo, "pp-bolas", base.toque, (ctx) => {
      let g = leer();
      const mapa = new MapaNiveles({ fondo: "bolas/or_mapa", titulo: "Ordenar Bolas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let niv: Nivel = nivel(1), tubos: Tubo[] = [], tapadas: boolean[][] = [], solucion = 1;
      let historia: { tubos: Tubo[]; tapadas: boolean[][] }[] = [];
      let movs = 0, sel: number | null = null, deshacer = 5, estrellas = 0, tFin = 0, ganado = false;
      let vuelo: { de: number; a: number; color: number; n: number; t: number } | null = null;
      let temblor: { i: number; t: number } | null = null, brillo: { i: number; t: number }[] = [], ayuda: [number, number] | null = null;
      let fx = new Efectos(), zonas: Record<string, Zona> = {}, pos: { x: number; y: number; w: number; h: number }[] = [];
      let reloj = 0;

      const empezar = (n: number) => {
        niv = nivel(n);
        const p = crear(niv, semilla(n * 7919 + 11));
        tubos = p.tubos; solucion = p.solucion;
        tapadas = tubos.map((t) => t.map((_, i) => niv.misterio && i < t.length - 1));
        historia = []; movs = 0; sel = null; deshacer = 5; vuelo = null; brillo = []; ayuda = null; ganado = false;
        fx = new Efectos(); modo = "juego";
        ctx.sonar("toque");
      };

      const destapar = () => tapadas.forEach((tp, i) => { if (tp.length && tubos[i].length) tp[tubos[i].length - 1] = false; tp.length = tubos[i].length; });

      const soltarEn = (a: number) => {
        const de = sel!; sel = null;
        if (!puede(tubos, de, a)) { temblor = { i: a, t: 0.3 }; ctx.sonar("error"); ctx.vibrar("error"); return; }
        historia.push({ tubos: tubos.map((t) => [...t]), tapadas: tapadas.map((t) => [...t]) });
        const n = Math.min(racha(tubos[de]), CAP - tubos[a].length);
        vuelo = { de, a, color: tubos[de][tubos[de].length - 1], n, t: 0 };
        ayuda = null;
      };

      const aterrizar = () => {
        const v = vuelo!; vuelo = null;
        mover(tubos, v.de, v.a);
        // Las tapas siguen a las bolas: las que se mueven ya estaban destapadas
        for (let k = 0; k < v.n; k++) { tapadas[v.de].pop(); tapadas[v.a].push(false); }
        destapar();
        movs++;
        ctx.sonar("toque"); ctx.vibrar("suave");
        if (completo(tubos[v.a])) {
          brillo.push({ i: v.a, t: 0 });
          const p = pos[v.a]; fx.estallido(p.x + p.w / 2, p.y + 10, COLOR[v.color], 18, 1.2);
          ctx.sonar("combo");
        }
        if (resuelto(tubos)) {
          ganado = true;
          estrellas = estrellasDe(movs, solucion);
          g.estrellas[niv.n] = Math.max(g.estrellas[niv.n] ?? 0, estrellas);
          if (g.hasta === niv.n) { g.hasta++; if (niv.n % 3 === 0) g.pistas++; if (niv.n % 5 === 0) g.tubos++; }
          guardar(g); ctx.guardarMejor(niv.n); ctx.nivel(niv.n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let i = 0; i < 50; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, COLOR[i % 9], 1, 2); }, 700);
        }
      };

      // ---------------------------------------------------------------- dibujo
      const colocarTubos = () => {
        const { ancho, alto } = ctx;
        const n = tubos.length, filas = n > 6 ? 2 : 1, porFila = Math.ceil(n / filas);
        const w = Math.min(64, (ancho - 30) / porFila - 8), h = w * 3.4;
        const zonaAlto = alto - 230, y0 = 150 + Math.max(0, (zonaAlto - filas * (h + 40)) / 2);
        pos = tubos.map((_, i) => {
          const fila = Math.floor(i / porFila), col = i % porFila, enFila = fila === filas - 1 ? n - porFila * (filas - 1) : porFila;
          const sep = (ancho - 20) / enFila;
          return { x: 10 + sep * col + (sep - w) / 2, y: y0 + fila * (h + 46), w, h };
        });
      };

      const bola = (c: CanvasRenderingContext2D, color: number, x: number, y: number, tam: number, tapada = false) => {
        if (tapada) { if (!sprite(c, "bolas/or_misterio", x, y, tam)) { c.beginPath(); c.arc(x, y, tam * 0.45, 0, Math.PI * 2); c.fillStyle = "#555"; c.fill(); } return; }
        if (!sprite(c, rutaBola(color), x, y, tam)) {
          c.beginPath(); c.arc(x, y, tam * 0.45, 0, Math.PI * 2); c.fillStyle = COLOR[color]; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const f = arte("bolas/or_fondo");
        if (f) { const k = Math.max(ancho / f.naturalWidth, alto / f.naturalHeight); c.drawImage(f, (ancho - f.naturalWidth * k) / 2, (alto - f.naturalHeight * k) / 2, f.naturalWidth * k, f.naturalHeight * k); }
        else { c.fillStyle = "#3a2516"; c.fillRect(0, 0, ancho, alto); }
        c.fillStyle = "rgba(29,20,16,0.25)"; c.fillRect(0, 0, ancho, alto);
        colocarTubos();
        // Cabecera
        panel(c, 10, 10, ancho - 20, 72, MADERA, 18);
        letras(c, `Nivel ${niv.n}`, 26, 34, 18, PAPEL, "left");
        letras(c, niv.misterio ? "Bolas ocultas" : `${niv.colores} colores`, 26, 60, 13, PAPEL_OSCURO, "left");
        letras(c, `${movs}`, ancho - 30, 38, 26, PAPEL, "right");
        letras(c, "movimientos", ancho - 30, 62, 12, PAPEL_OSCURO, "right");
        const mejor = Math.ceil(solucion * 1.1);
        letras(c, `★★★ en ${mejor}`, ancho / 2 + 10, 46, 14, movs <= mejor ? MOSTAZA : PAPEL_OSCURO);
        // Tubos
        tubos.forEach((t, i) => {
          const p = pos[i];
          let dx = 0;
          if (temblor?.i === i) dx = Math.sin(temblor.t * 60) * 6 * (temblor.t / 0.3);
          const bri = brillo.find((b) => b.i === i);
          if (!sprite(c, "bolas/or_tubo", p.x + p.w / 2 + dx, p.y + p.h / 2, p.h * 1.02, { alfa: 0.9 })) {
            c.beginPath(); c.roundRect(p.x + dx, p.y, p.w, p.h, [4, 4, p.w / 2, p.w / 2]); c.lineWidth = 3; c.strokeStyle = "rgba(243,227,195,0.8)"; c.stroke();
          }
          const tam = p.w * 0.84, paso = (p.h - p.w * 0.4) / CAP;
          t.forEach((color, k) => {
            const volando = vuelo && vuelo.de === i && k >= t.length - vuelo.n;
            const levantada = sel === i && k >= t.length - racha(t);
            if (volando) return;
            const y = p.y + p.h - p.w * 0.42 - k * paso - (levantada ? p.w * 0.9 + (t.length - 1 - k) * 0 : 0) - (levantada ? Math.sin(reloj * 6) * 3 : 0);
            bola(c, color, p.x + p.w / 2 + dx, y, tam, tapadas[i]?.[k]);
          });
          if (ayuda && (ayuda[0] === i || ayuda[1] === i)) {
            c.beginPath(); c.roundRect(p.x - 6 + dx, p.y - 10, p.w + 12, p.h + 20, 16);
            c.lineWidth = 5; c.strokeStyle = `rgba(232,179,58,${0.6 + Math.sin(reloj * 8) * 0.4})`; c.stroke();
            letras(c, ayuda[0] === i ? "1" : "2", p.x + p.w / 2 + dx, p.y - 24, 20, MOSTAZA);
          }
          // Brillo del cristal por delante de las bolas
          c.fillStyle = "rgba(255,255,255,0.35)"; c.beginPath(); c.roundRect(p.x + p.w * 0.2 + dx, p.y + p.h * 0.08, p.w * 0.1, p.h * 0.7, 4); c.fill();
          if (completo(t)) { // tapón de corcho
            c.fillStyle = "#a8743f"; c.beginPath(); c.roundRect(p.x + p.w * 0.18 + dx, p.y - 8, p.w * 0.64, 16, 4); c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
          }
          if (bri) { bri.t += dt; c.globalAlpha = Math.max(0, 1 - bri.t); c.fillStyle = "#fff"; c.beginPath(); c.roundRect(p.x + dx, p.y, p.w, p.h, 12); c.fill(); c.globalAlpha = 1; }
        });
        brillo = brillo.filter((b) => b.t < 1);
        if (temblor) { temblor.t -= dt; if (temblor.t <= 0) temblor = null; }
        // Bolas en el aire (arco de un tubo a otro)
        if (vuelo) {
          vuelo.t += dt * 3.2;
          const a = pos[vuelo.de], b = pos[vuelo.a], k = Math.min(1, vuelo.t);
          const paso = (b.h - b.w * 0.4) / CAP;
          for (let j = 0; j < vuelo.n; j++) {
            const x0 = a.x + a.w / 2, y0 = a.y - a.w * 0.3 - j * paso * 0.9;
            const x1 = b.x + b.w / 2, y1 = b.y + b.h - b.w * 0.42 - (tubos[vuelo.a].length + j) * paso;
            const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 80;
            bola(c, vuelo.color, x, y, a.w * 0.84);
          }
          if (vuelo.t >= 1) aterrizar();
        }
        // Botones de abajo
        const yb = alto - 78;
        const boton = (id: string, x: number, txt: string, num: number | null, activo: boolean) => {
          const z = { x, y: yb, w: 84, h: 60 };
          panel(c, z.x, z.y, z.w, z.h, activo ? PAPEL : PAPEL_OSCURO, 14);
          letras(c, txt, z.x + z.w / 2, z.y + 24, 14, TINTA, "center", false);
          if (num !== null) letras(c, String(num), z.x + z.w / 2, z.y + 44, 13, activo ? TEAL : "#8a7a60", "center", false);
          zonas[id] = z;
        };
        const sepB = (ancho - 4 * 84) / 5;
        boton("mapa", sepB, "Mapa", null, true);
        boton("deshacer", sepB * 2 + 84, "Deshacer", deshacer, deshacer > 0 && historia.length > 0);
        boton("pista", sepB * 3 + 168, "Pista", g.pistas, g.pistas > 0);
        boton("tubo", sepB * 4 + 252, "+ Tubo", g.tubos, g.tubos > 0 && tubos.length < 13);
        fx.dibujar(c, dt);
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
          if (vuelo || ganado) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = leer(); return; }
          if (dentro(x, y, zonas.deshacer)) {
            const h = historia.pop();
            if (h && deshacer > 0) { tubos = h.tubos; tapadas = h.tapadas; deshacer--; movs++; sel = null; ctx.sonar("cartas"); } else ctx.sonar("error");
            return;
          }
          if (dentro(x, y, zonas.pista)) {
            if (g.pistas <= 0) { ctx.sonar("error"); return; }
            const p = pista(tubos);
            if (p) { ayuda = p; g.pistas--; guardar(g); ctx.sonar("subir"); }
            else { ctx.sonar("error"); fx.numero(ctx.ancho / 2, ctx.alto / 2, "Deshaz algún movimiento", PAPEL, 18); }
            return;
          }
          if (dentro(x, y, zonas.tubo)) {
            if (g.tubos > 0 && tubos.length < 13) { g.tubos--; guardar(g); tubos.push([]); tapadas.push([]); ctx.sonar("cofre"); } else ctx.sonar("error");
            return;
          }
          const i = pos.findIndex((p) => x >= p.x - 8 && x <= p.x + p.w + 8 && y >= p.y - 50 && y <= p.y + p.h + 10);
          if (i < 0) { sel = null; return; }
          if (sel === null) { if (tubos[i].length && !completo(tubos[i])) { sel = i; ctx.sonar("toque"); } }
          else if (sel === i) sel = null;
          else soltarEn(i);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const n = mapa.soltar(x, y, g); if (n) empezar(n); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${niv.n}!`, estrellas, lineas: [`${movs} movimientos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};

