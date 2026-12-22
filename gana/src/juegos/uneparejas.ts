// Une Parejas con el estilo común de los años 30: juguetería, fichas de marfil con los dibujos de RunPod de toda la
// app; toca dos fichas iguales que se puedan unir con un camino de dos giros como mucho, el camino se dibuja como
// una cuerda de luz, reloj, pistas, barajado automático si no quedan parejas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { barajarParejas, caminoParejas, hayPareja, nivelParejas, type Parejas } from "./lote14-logica";
import { Efectos, MOSTAZA, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

const CARAS = ["cafeteria/caf_cafe", "cafeteria/caf_tarta", "cafeteria/caf_bocata", "cafeteria/caf_zumo", "dulce/dz_caramelo", "dulce/dz_estrella", "suma/sd_manzana", "laberinto/lg_queso", "latas/tl_lata",
  "latas/tl_bola", "pesca2/pe2_pez", "pesca2/pe2_bota", "pesca2/pe2_perla", "pesca2/pe2_cofre", "damas/da_corona", "piano/pv_nota", "asteroides/as_cohete", "cruza/cz_gallina"];
export function precargarUneParejas(): void { precargar(["dulce/dz_fondo", "uneparejas/up_mapa", ...CARAS]); }
const datos = progreso("pp-uneparejas");

export const juegoUneParejas: DefJuego = {
  id: "pp-uneparejas", titulo: "Une Parejas", descripcion: "Toca dos fichas iguales para quitarlas si se pueden unir con un camino que gire dos veces como mucho. ¡Vacía el tablero!",
  imagen: "arte/dulce/dz_caramelo.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarUneParejas();
    return arrancar(lienzo, "pp-uneparejas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "uneparejas/up_mapa", titulo: "Une Parejas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Parejas = nivelParejas(1), elegida = -1, tiempo = 0, total = 0, quitadas = 0, tFin = 0, ganado = false, acabado = false, ayuda: [number, number] | null = null, racha = 0, tRacha = 0;
      let rayo: { puntos: { x: number; y: number }[]; t: number } | null = null, saliendo: { i: number; v: number; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => { n = m; p = nivelParejas(m); elegida = -1; total = p.t.filter((v) => v).length; quitadas = 0; tiempo = 150 + p.t.length; ganado = false; acabado = false; ayuda = null; rayo = null; saliendo = []; racha = 0; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas"); };
      const estrellas = () => (tiempo >= 60 ? 3 : tiempo >= 25 ? 2 : 1);
      const centro = (x: number, y: number) => ({ x: tab.x + (x - 0.5) * tab.l, y: tab.y + (y - 0.5) * tab.l }); // x,y con el borde (1..cols)
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 600);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) { tiempo -= dt; tRacha -= dt; if (tRacha <= 0) racha = 0; if (tiempo <= 0) { tiempo = 0; acabar(false); } }
        fondoPintado(c, ancho, alto, "dulce/dz_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `${total - quitadas} fichas`, String(quitadas / 2), "parejas", { txt: `⏱ ${Math.ceil(tiempo)}`, color: tiempo < 20 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, quitadas / total, MOSTAZA);
        const l = Math.floor(Math.min((ancho - 16) / (p.cols + 1), (alto - 110 - 110) / (p.filas + 1)));
        tab = { x: (ancho - l * p.cols) / 2, y: 110 + (alto - 110 - 110 - l * p.filas) / 2, l };
        for (let i = 0; i < p.t.length; i++) {
          const v = p.t[i], s = saliendo.find((q) => q.i === i);
          if (!v && !s) continue;
          const x = i % p.cols, y = Math.floor(i / p.cols), px = tab.x + x * l, py = tab.y + y * l, sel = i === elegida, ay = ayuda && ayuda.includes(i);
          const k = s ? s.t : 1, sube = sel ? 4 : 0;
          c.save(); c.globalAlpha = k; c.translate(px + l / 2, py + l / 2 - sube); c.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
          c.fillStyle = "#b8a37a"; c.beginPath(); c.roundRect(-l / 2 + 2, -l / 2 + 5, l - 4, l - 4, 7); c.fill();
          c.fillStyle = sel ? "#fff3c4" : ay ? `rgba(255,236,170,${0.7 + Math.sin(reloj * 8) * 0.3})` : "#f6ecd2"; c.beginPath(); c.roundRect(-l / 2 + 2, -l / 2 + 1, l - 4, l - 4, 7); c.fill();
          c.lineWidth = sel ? 3 : 1.5; c.strokeStyle = sel ? ROJO : TINTA; c.stroke();
          sprite(c, CARAS[((s ? s.v : v) - 1) % CARAS.length], 0, -1, l * 0.72);
          c.restore();
        }
        for (const s of saliendo) s.t -= dt * 3;
        saliendo = saliendo.filter((s) => s.t > 0);
        if (rayo) {
          rayo.t -= dt;
          c.lineCap = "round"; c.lineJoin = "round";
          for (const [w, col] of [[9, `rgba(232,179,58,${rayo.t * 2})`], [3, `rgba(255,255,255,${rayo.t * 2})`]] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); rayo.puntos.forEach((q, k) => { const z = centro(q.x, q.y); if (k) c.lineTo(z.x, z.y); else c.moveTo(z.x, z.y); }); c.stroke(); }
          if (rayo.t <= 0) rayo = null;
        }
        if (racha >= 3) letras(c, `¡Racha x${racha}!`, ancho / 2, tab.y - 14, 18, MOSTAZA);
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "baraja", txt: "Barajar" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        fx.dibujar(c, dt);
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
          if (acabado) return;
          if (y < 84 && x < 140 || dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.baraja)) { barajarParejas(p); tiempo = Math.max(0, tiempo - 5); elegida = -1; ayuda = null; ctx.sonar("cartas"); fx.numero(ancho2(), tab.y - 10, "-5 s", ROJO, 18); return; }
          if (dentro(x, y, zonas.pista)) { const par = hayPareja(p); if (g.pistas <= 0 || !par) { ctx.sonar("error"); return; } g.pistas--; datos.guardar(g); ayuda = par; ctx.sonar("subir"); return; }
          const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l);
          if (cx < 0 || cy < 0 || cx >= p.cols || cy >= p.filas) return;
          const i = cy * p.cols + cx;
          if (!p.t[i]) return;
          if (elegida < 0 || elegida === i) { elegida = elegida === i ? -1 : i; ctx.sonar("toque"); return; }
          const camino = caminoParejas(p, elegida, i);
          if (!camino) { ctx.sonar("error"); temblor.sacudir(2, 0.1); elegida = p.t[i] === p.t[elegida] ? -1 : i; return; }
          saliendo.push({ i: elegida, v: p.t[elegida], t: 1 }, { i, v: p.t[i], t: 1 });
          p.t[elegida] = 0; p.t[i] = 0; quitadas += 2; rayo = { puntos: camino, t: 0.5 }; ayuda = null;
          racha++; tRacha = 3; ctx.sonar(racha >= 3 ? "combo" : "moneda"); ctx.vibrar("suave");
          for (const j of [elegida, i]) { const z = centro((j % p.cols) + 1, Math.floor(j / p.cols) + 1); fx.estallido(z.x, z.y, MOSTAZA, 8, 0.7); }
          if (racha >= 3) tiempo += 2;
          elegida = -1;
          if (quitadas >= total) acabar(true);
          else if (!hayPareja(p)) { barajarParejas(p); fx.numero(ancho2(), tab.y + 40, "¡Barajadas!", MOSTAZA, 22); ctx.sonar("cartas"); }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Tablero limpio · sobraron ${Math.ceil(tiempo)} s`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se acabó el tiempo!", lineas: [`${quitadas / 2} de ${total / 2} parejas`, "Empieza por las de los bordes"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
      function ancho2() { return ctx.ancho / 2; }
    });
  },
};
void panel;
