// Hundir la Flota contra la máquina con el estilo común de los años 30: sala de mapas, mar enemigo arriba
// (toca para disparar), tu flota abajo, agua con salpicadura, tocado con fuego, hundido con explosión; quien
// acierta repite. La máquina busca alrededor de lo tocado y, en niveles altos, calcula probabilidades.

import { arrancar, type DefJuego } from "./marco";
import { colocarFlota, disparar, disparoMaquina, flotaHundida, semilla, tamFlota, type Mar } from "./lote6-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarFlota(): void { precargar(["flota/hf_fondo", "flota/hf_mapa", "flota/hf_barco_corto", "flota/hf_barco_largo"]); }
const datos = progreso("pp-flota");
const MAR = "#3f7f9a", MAR2 = "#4a8ca8";

export const juegoFlota: DefJuego = {
  id: "pp-flota", titulo: "Hundir la Flota", descripcion: "Dispara al mar enemigo y hunde todos sus barcos antes de que la máquina hunda los tuyos. Si aciertas, repites.",
  imagen: "arte/flota/hf_fondo.webp", color: TEAL,
  crear(lienzo, base) {
    precargarFlota();
    return arrancar(lienzo, "pp-flota", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "flota/hf_mapa", titulo: "Hundir la Flota" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, rival: Mar = colocarFlota(8, semilla(1)), mia: Mar = colocarFlota(8, semilla(2)), turno: 1 | 2 = 1, espera = 0, tiros = 0, tFin = 0, resultado: "" | "gana" | "pierde" = "";
      let anim: { mar: 1 | 2; i: number; t: number; res: string }[] = [], az = semilla(3), aviso = "", tAviso = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let arriba = { x: 0, y: 0, l: 0 }, abajo = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        n = k; const tam = tamFlota(k), s = Date.now() % 100000;
        rival = colocarFlota(tam, semilla(k * 31 + s)); mia = colocarFlota(tam, semilla(k * 53 + s + 7)); az = semilla(k * 7 + s);
        turno = 1; espera = 0; tiros = 0; resultado = ""; anim = []; aviso = "";
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const avisar = (t: string) => { aviso = t; tAviso = 1.1; };
      const estrellas = () => { const total = rival.tam * rival.tam; return tiros <= total * 0.5 ? 3 : tiros <= total * 0.7 ? 2 : 1; };
      const centro = (r: typeof arriba, tam: number, i: number) => ({ x: r.x + (i % tam) * r.l + r.l / 2, y: r.y + Math.floor(i / tam) * r.l + r.l / 2 });

      const efecto = (quien: 1 | 2, i: number, res: string) => {
        const r = quien === 1 ? arriba : abajo, p = centro(r, rival.tam, i);
        anim.push({ mar: quien, i, t: 0, res });
        if (res === "agua") { fx.estallido(p.x, p.y, "#bfe3ef", 8, 0.5); ctx.sonar("toque"); avisar("¡Agua!"); }
        else if (res === "tocado") { fx.estallido(p.x, p.y, MOSTAZA, 14, 0.9); fx.humo(p.x, p.y, 3); temblor.sacudir(5, 0.15); ctx.sonar("golpe"); avisar("¡Tocado!"); }
        else { fx.estallido(p.x, p.y, ROJO, 26, 1.5); fx.humo(p.x, p.y, 8); temblor.sacudir(12, 0.35); ctx.sonar("explosion"); ctx.vibrar("exito"); avisar("¡Hundido!"); }
      };

      const fin = (gana: boolean) => {
        resultado = gana ? "gana" : "pierde";
        if (gana) {
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.3, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1200);
        } else { ctx.sonar("derrota"); setTimeout(() => { modo = "fin"; tFin = 0; }, 1300); }
      };

      const disparoTuyo = (i: number) => {
        const r = disparar(rival, i);
        if (r.res === "repetido") { ctx.sonar("error"); return; }
        tiros++; efecto(1, i, r.res);
        if (flotaHundida(rival)) { fin(true); return; }
        if (r.res === "agua") { turno = 2; espera = 0.9; }
      };

      const dibujarMar = (c: CanvasRenderingContext2D, r: typeof arriba, m: Mar, mios: boolean) => {
        const tam = m.tam, l = r.l;
        panel(c, r.x - 8, r.y - 8, l * tam + 16, l * tam + 16, "#6b4428", 10);
        for (let i = 0; i < tam * tam; i++) {
          const x = r.x + (i % tam) * l, y = r.y + Math.floor(i / tam) * l;
          c.fillStyle = (i % tam + Math.floor(i / tam)) % 2 ? MAR : MAR2; c.fillRect(x, y, l, l);
          // Olitas que se mueven
          c.strokeStyle = "rgba(255,255,255,0.18)"; c.lineWidth = 1.2; c.beginPath();
          const o = Math.sin(reloj * 2 + i) * l * 0.08; c.moveTo(x + l * 0.2, y + l * 0.6 + o); c.quadraticCurveTo(x + l * 0.35, y + l * 0.5 + o, x + l * 0.5, y + l * 0.6 + o); c.stroke();
        }
        // Barcos: los tuyos siempre; los del rival, solo hundidos
        for (const b of m.barcos) {
          if (!mios && b.tocadas < b.celdas.length) continue;
          const xs = b.celdas.map((c) => c % tam), ys = b.celdas.map((c) => Math.floor(c / tam));
          const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), hor = y0 === y1;
          const mx = hor ? 0.1 : 0.2, my = hor ? 0.2 : 0.1, hundido = b.tocadas === b.celdas.length;
          const im = arte(b.celdas.length <= 3 ? "flota/hf_barco_corto" : "flota/hf_barco_largo");
          const bx = r.x + x0 * l + l * mx, by = r.y + y0 * l + l * my, bw = (x1 - x0 + 1) * l - 2 * l * mx, bh = (y1 - y0 + 1) * l - 2 * l * my;
          if (im) {
            c.save(); c.translate(bx + bw / 2, by + bh / 2); if (!hor) c.rotate(Math.PI / 2);
            const largo = hor ? bw : bh, ancho = hor ? bh : bw;
            if (hundido) c.filter = "grayscale(1) brightness(0.5)";
            c.drawImage(im, -largo / 2, -ancho * 0.6, largo, ancho * 1.2);
            c.filter = "none"; c.restore();
          } else { c.beginPath(); c.roundRect(bx, by, bw, bh, l * 0.3); c.fillStyle = hundido ? "#5a4a3a" : "#9aa3a8"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
        }
        // Disparos: agua (aros blancos), tocado (fuego que parpadea), hundido (marca oscura)
        for (let i = 0; i < tam * tam; i++) {
          const d = m.disparos[i];
          if (!d) continue;
          const p = centro(r, tam, i);
          if (d === 1) { c.beginPath(); c.arc(p.x, p.y, l * 0.18, 0, Math.PI * 2); c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(p.x, p.y, l * 0.06, 0, Math.PI * 2); c.fillStyle = "#fff"; c.fill(); }
          else {
            const fl = 1 + Math.sin(reloj * 14 + i) * 0.15;
            c.beginPath(); c.moveTo(p.x, p.y - l * 0.34 * fl); c.quadraticCurveTo(p.x + l * 0.28, p.y, p.x, p.y + l * 0.22); c.quadraticCurveTo(p.x - l * 0.28, p.y, p.x, p.y - l * 0.34 * fl);
            c.fillStyle = d === 3 ? "#e0553f" : MOSTAZA; c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke();
          }
        }
        // Onda del último disparo
        for (const a of anim) if ((a.mar === 1) !== mios) { const p = centro(r, tam, a.i), k = a.t * 2; c.beginPath(); c.arc(p.x, p.y, l * (0.3 + k), 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.7 - k)})`; c.stroke(); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        // Turno de la máquina (si acierta, repite)
        if (modo === "juego" && !resultado && turno === 2) {
          espera -= dt;
          if (espera <= 0) {
            const i = disparoMaquina(mia, n, az), r = disparar(mia, i);
            efecto(2, i, r.res);
            if (flotaHundida(mia)) fin(false);
            else if (r.res === "agua") turno = 1; else espera = 0.8;
          }
        }
        for (const a of anim) a.t += dt;
        anim = anim.filter((a) => a.t < 0.5);
        fondoPintado(c, ancho, alto, "flota/hf_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        const vivosR = rival.barcos.filter((b) => b.tocadas < b.celdas.length).length, vivosM = mia.barcos.filter((b) => b.tocadas < b.celdas.length).length;
        cabecera(c, ancho, `‹ Nivel ${n}`, `Les quedan ${vivosR} barcos · a ti ${vivosM}`, String(tiros), "disparos", { txt: resultado ? "" : turno === 1 ? "¡Dispara!" : "Te disparan…", color: turno === 1 ? MOSTAZA : ROJO });
        const tam = rival.tam, lA = Math.floor(Math.min((ancho - 36) / tam, (alto - 96 - 230) / tam)), lB = Math.floor(Math.min(160 / tam, (ancho * 0.5) / tam));
        arriba = { x: (ancho - lA * tam) / 2, y: 112, l: lA };
        abajo = { x: (ancho - lB * tam) / 2 + 50, y: arriba.y + lA * tam + 34, l: lB };
        letras(c, "Mar enemigo", arriba.x, arriba.y - 2, 12, PAPEL, "left");
        dibujarMar(c, arriba, rival, false);
        dibujarMar(c, abajo, mia, true);
        letras(c, "Tu flota", abajo.x - 16, abajo.y + lB * tam / 2, 16, PAPEL, "right");
        if (tAviso > 0) { tAviso -= dt; const k = Math.min(1, tAviso * 3); c.globalAlpha = k; letras(c, aviso, ancho / 2, arriba.y + lA * tam / 2, 34 + (1 - k) * 10, aviso === "¡Agua!" ? PAPEL : aviso === "¡Hundido!" ? ROJO : MOSTAZA); c.globalAlpha = 1; }
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(resultado === "gana" ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          if (resultado || turno !== 1) return;
          const tam = rival.tam, ci = Math.floor((x - arriba.x) / arriba.l), f = Math.floor((y - arriba.y) / arriba.l);
          if (ci >= 0 && ci < tam && f >= 0 && f < tam) disparoTuyo(f * tam + ci);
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
            const z = resultado === "gana"
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Flota hundida en ${tiros} disparos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Te hundieron", lineas: ["Busca alrededor de cada tocado"], record: false, boton: "Revancha", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
