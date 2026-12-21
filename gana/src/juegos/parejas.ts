// Parejas (memoria) con el estilo común de los años 30: salón del mago, cartas que se voltean con los dibujos
// del Mahjong, rachas de aciertos, iconos parecidos en niveles altos y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ICONOS, estrellasParejas, nivelParejas, type Parejas } from "./lote6-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

export function precargarParejas(): void { precargar(["parejas/me_fondo", "parejas/me_mapa", ...ICONOS.map((i) => `mahjong/mj_${i}`)]); }
const datos = progreso("pp-parejas");

export const juegoParejas: DefJuego = {
  id: "pp-parejas", titulo: "Parejas", descripcion: "Da la vuelta a las cartas de dos en dos y encuentra todas las parejas con los menos fallos posibles.",
  imagen: "arte/mahjong/mj_globo.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarParejas();
    return arrancar(lienzo, "pp-parejas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "parejas/me_mapa", titulo: "Parejas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Parejas = nivelParejas(1), giro: number[] = [], hechas: boolean[] = [], abiertas: number[] = [], fallos = 0, racha = 0, tFin = 0, ganado = false;
      let pop: number[] = [], mal: number[] = [], espera = 0, vistazo = 0, tiempo = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let pos: Zona[] = [];

      const empezar = (k: number) => {
        n = k; p = nivelParejas(k); const total = p.cartas.length;
        giro = Array(total).fill(0); hechas = Array(total).fill(false); abiertas = []; fallos = 0; racha = 0; ganado = false;
        pop = Array(total).fill(1); mal = Array(total).fill(0); espera = 0; tiempo = 0;
        vistazo = k <= 5 ? 1.6 : 0; // en los primeros niveles se enseñan un momento al empezar
        fx = new Efectos(); modo = "juego"; ctx.sonar("cartas");
      };
      const pares = () => p.cartas.length / 2;

      const voltear = (i: number) => {
        if (ganado || espera > 0 || vistazo > 0 || hechas[i] || abiertas.includes(i) || abiertas.length >= 2) return;
        abiertas.push(i); ctx.sonar("cartas");
        if (abiertas.length < 2) return;
        const [a, b] = abiertas;
        if (p.cartas[a] === p.cartas[b]) {
          setTimeout(() => {
            hechas[a] = hechas[b] = true; pop[a] = pop[b] = 0; abiertas = []; racha++;
            for (const k of [a, b]) { const z = pos[k]; fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 12, 0.9); }
            ctx.sonar(racha >= 3 ? "combo" : "moneda"); ctx.vibrar("suave");
            if (racha >= 2) { const z = pos[b]; fx.numero(z.x + z.w / 2, z.y, `Racha ×${racha}`, MOSTAZA, 16 + Math.min(10, racha * 2)); }
            if (hechas.every(Boolean)) {
              ganado = true;
              superado(g, n, estrellasParejas(fallos, pares())); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
              setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 700);
            }
          }, 350);
        } else {
          espera = 0.85; fallos++; racha = 0;
          setTimeout(() => { mal[a] = mal[b] = 0.4; temblor.sacudir(4, 0.15); ctx.sonar("error"); }, 350);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (!ganado && modo === "juego") tiempo += dt;
        if (vistazo > 0) vistazo -= dt;
        if (espera > 0) { espera -= dt; if (espera <= 0) abiertas = []; }
        fondoPintado(c, ancho, alto, "parejas/me_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        const hechasN = hechas.filter(Boolean).length / 2;
        cabecera(c, ancho, `Nivel ${n}`, p.parecidas ? "Dibujos parecidos" : `${pares()} parejas`, String(fallos), "fallos", { txt: `${hechasN}/${pares()}`, color: MOSTAZA });
        const zonaAlto = alto - 96 - 92, sep = 8;
        const w = Math.min((ancho - 24 - sep * (p.cols - 1)) / p.cols, ((zonaAlto - sep * (p.filas - 1)) / p.filas) * 0.78), h = w / 0.78;
        const x0 = (ancho - (w * p.cols + sep * (p.cols - 1))) / 2, y0 = 96 + (zonaAlto - (h * p.filas + sep * (p.filas - 1))) / 2;
        pos = p.cartas.map((_, i) => ({ x: x0 + (i % p.cols) * (w + sep), y: y0 + Math.floor(i / p.cols) * (h + sep), w, h }));
        p.cartas.forEach((icono, i) => {
          const z = pos[i], abierta = hechas[i] || abiertas.includes(i) || vistazo > 0;
          giro[i] += ((abierta ? 1 : 0) - giro[i]) * Math.min(1, dt * 12);
          const k = Math.cos(giro[i] * Math.PI); // 1 dorso, -1 cara
          if (pop[i] < 1) pop[i] += dt * 3;
          const esc = rebote(pop[i]);
          let dx = 0; if (mal[i] > 0) { mal[i] -= dt; dx = Math.sin(mal[i] * 60) * 5; }
          c.save(); c.translate(z.x + z.w / 2 + dx, z.y + z.h / 2); c.scale(Math.abs(k) * esc, esc);
          if (k > 0) {
            panel(c, -w / 2, -h / 2, w, h, "#4f3a7a", 10);
            c.strokeStyle = "rgba(232,179,58,0.55)"; c.lineWidth = 2;
            for (let r = 0.15; r < 0.5; r += 0.12) { c.beginPath(); c.roundRect(-w * (0.5 - r) + 4, -h * (0.5 - r) + 4, w * (1 - 2 * r) - 8, h * (1 - 2 * r) - 8, 6); c.stroke(); }
            letras(c, "?", 0, 2, w * 0.4, MOSTAZA);
          } else {
            panel(c, -w / 2, -h / 2, w, h, hechas[i] ? "#f7e7b6" : PAPEL, 10);
            if (!sprite(c, `mahjong/mj_${ICONOS[icono]}`, 0, 0, w * 0.78)) letras(c, ICONOS[icono].slice(0, 2), 0, 0, w * 0.3, TINTA, "center", false);
          }
          c.restore();
        });
        if (vistazo > 0) letras(c, "¡Memoriza!", ancho / 2, y0 - 16, 22, MOSTAZA);
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Mirar", num: g.pistas, activo: g.pistas > 0 && vistazo <= 0 }], 120));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(n + 1);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.pista)) {
            // Mirar: enseña todas las cartas 1,2 s (cuesta una pista)
            if (g.pistas <= 0 || vistazo > 0 || ganado) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); vistazo = 1.2; fallos++; ctx.sonar("subir"); return;
          }
          const i = pos.findIndex((z) => dentro(x, y, z));
          if (i >= 0) voltear(i);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasParejas(fallos, pares()), lineas: [`${pares()} parejas con ${fallos} ${fallos === 1 ? "fallo" : "fallos"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
