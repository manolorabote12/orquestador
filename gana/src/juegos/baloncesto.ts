// Baloncesto con el estilo común de los años 30: gimnasio, canasta y balón dibujados en RunPod, desliza hacia
// arriba para lanzar, el balón pasa por dentro de la red (que se estira), canasta limpia, aro que se mueve en
// niveles altos y mapa de niveles. En los primeros niveles se ve la trayectoria para aprender.

import { arrancar, type DefJuego } from "./marco";
import { ARO, BALON_R, GRAV_B, nivelBaloncesto, pasoBaloncesto, tirarBalon, type Baloncesto } from "./lote8-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, arte, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarBaloncesto(): void { precargar(["baloncesto/ba_fondo", "baloncesto/ba_mapa", "baloncesto/ba_canasta", "baloncesto/ba_balon"]); }
const datos = progreso("pp-baloncesto");
/** Dónde está el aro dentro del dibujo de la canasta (fracciones del ancho y alto), medido al instalar el arte. */
export const ARO_EN_DIBUJO = { cx: 0.523, y: 0.504, ancho: 0.371 }; // medido sobre ba_canasta

export const juegoBaloncesto: DefJuego = {
  id: "pp-baloncesto", titulo: "Baloncesto", descripcion: "Desliza hacia arriba para lanzar el balón a canasta. Encesta las del nivel con los balones que tienes.",
  imagen: "arte/baloncesto/ba_balon.webp", color: "#e07a2c",
  crear(lienzo, base) {
    precargarBaloncesto();
    return arrancar(lienzo, "pp-baloncesto", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "baloncesto/ba_mapa", titulo: "Baloncesto" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, b: Baloncesto = nivelBaloncesto(1), tFin = 0, ganado = false, acabado = false, giro = 0, red = 0, limpias = 0, racha = 0;
      let trazo: { x: number; y: number; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; b = nivelBaloncesto(k); ganado = false; acabado = false; limpias = 0; racha = 0; trazo = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (b.canastas - b.objetivo + b.tiros >= 3 || limpias >= b.objetivo ? 3 : b.tiros >= 1 ? 2 : 1);
      const velTiro = (): [number, number] | null => {
        if (trazo.length < 2) return null;
        // Solo cuenta el último gesto (0,15 s): da igual cuánto rato tengas el dedo puesto antes
        const z = trazo[trazo.length - 1], a = trazo.find((q) => q.t >= z.t - 0.15) ?? trazo[0], dt = Math.max(0.05, z.t - a.t);
        const vx = ((z.x - a.x) / dt) * 0.55, vy = ((z.y - a.y) / dt) * 0.55;
        if (vy > -300) return null;
        const v = Math.hypot(vx, vy), max = 1150, k = v > max ? max / v : 1;
        return [vx * k, vy * k];
      };

      const comprobarFin = () => {
        if (acabado || b.enJuego) return;
        if (b.canastas >= b.objetivo) {
          acabado = true; ganado = true;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 600);
        } else if (b.tiros <= 0) { acabado = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 600); }
      };

      const actualizar = (dt: number) => {
        for (const e of pasoBaloncesto(b, dt)) {
          if (e === "aro") { ctx.sonar("golpe"); temblor.sacudir(2, 0.06); }
          else if (e === "tablero") ctx.sonar("golpe");
          else if (e === "canasta" || e === "limpia") {
            red = 1; racha++;
            if (e === "limpia") limpias++;
            ctx.sonar(e === "limpia" ? "combo" : "moneda"); ctx.vibrar("suave");
            fx.estallido(b.aroX, ARO.y + 20, MOSTAZA, e === "limpia" ? 20 : 10, 1);
            fx.numero(b.aroX, ARO.y - 50, e === "limpia" ? "¡Limpia!" : racha >= 3 ? `¡En racha ×${racha}!` : "¡Canasta!", MOSTAZA, e === "limpia" ? 26 : 22);
          } else if (e === "fallo") { racha = 0; ctx.sonar("error"); comprobarFin(); }
        }
        if (!b.enJuego) comprobarFin();
      };

      /** Canasta de RunPod colocada para que su aro coincida con el de la física. */
      const canasta = (c: CanvasRenderingContext2D, soloRed: boolean) => {
        const im = arte("baloncesto/ba_canasta");
        if (!im) { if (!soloRed) { c.fillStyle = "#fff"; c.fillRect(b.aroX - 60, ARO.y - 100, 120, 80); c.strokeStyle = ROJO; c.lineWidth = 4; c.beginPath(); c.moveTo(b.aroX - ARO.r, ARO.y); c.lineTo(b.aroX + ARO.r, ARO.y); c.stroke(); } return; }
        const w = (ARO.r * 2) / ARO_EN_DIBUJO.ancho, h = (w * im.naturalHeight) / im.naturalWidth, x = b.aroX - ARO_EN_DIBUJO.cx * w, y = ARO.y - ARO_EN_DIBUJO.y * h;
        if (!soloRed) { c.drawImage(im, x, y, w, h); return; }
        // La red por delante del balón, y se estira al encestar
        const sy = ARO_EN_DIBUJO.y * im.naturalHeight, sh = im.naturalHeight - sy, est = 1 + red * 0.25;
        c.drawImage(im, 0, sy, im.naturalWidth, sh, x, ARO.y, w, (h - ARO_EN_DIBUJO.y * h) * est);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        red = Math.max(0, red - dt * 3);
        fondoPintado(c, ancho, alto, "baloncesto/ba_fondo", 0.3);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        canasta(c, false);
        // Trayectoria de ayuda (primeros niveles) mientras se arrastra
        const v = velTiro();
        if (v && n <= 4 && !b.enJuego) { c.fillStyle = "rgba(251,246,234,0.7)"; for (let k = 1; k < 14; k++) { const t = k * 0.06, x = b.x + v[0] * t, y = b.y + v[1] * t + 0.5 * GRAV_B * t * t; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); } }
        // Balón (gira en el aire) y la red por delante cuando pasa por el aro
        if (b.enJuego) giro += dt * (b.vx > 0 ? 8 : -8);
        const esc = b.enJuego ? Math.max(0.75, 1 - (560 - b.y) / 1500) : 1;
        c.beginPath(); c.ellipse(b.x, 600, 18 * esc, 5, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.25)"; c.fill();
        if (!sprite(c, "baloncesto/ba_balon", b.x, b.y, BALON_R * 2.3 * esc, { giro })) { c.beginPath(); c.arc(b.x, b.y, BALON_R, 0, Math.PI * 2); c.fillStyle = "#e07a2c"; c.fill(); }
        if (b.y > ARO.y - 30 && b.y < ARO.y + 80) canasta(c, true);
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Encesta ${b.objetivo}`, `${b.canastas}/${b.objetivo}`, "canastas", { txt: `${b.tiros} balones`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, b.canastas / b.objetivo), "#e07a2c");
        if (b.canastas === 0 && b.tiros === nivelBaloncesto(n).tiros && !trazo.length) letras(c, "Desliza hacia arriba para lanzar", ancho / 2, alto - 24, 15, PAPEL);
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
          if (!b.enJuego && !acabado && b.tiros > 0) trazo = [{ x: mundo.x(x), y: mundo.y(y), t: reloj }];
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (trazo.length) trazo.push({ x: mundo.x(x), y: mundo.y(y), t: reloj }); },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          const v = velTiro(); trazo = [];
          if (v && !b.enJuego && !acabado) { tirarBalon(b, v[0], v[1]); ctx.sonar("toque"); ctx.vibrar("suave"); }
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${b.canastas} canastas, ${limpias} limpias`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Casi!", lineas: [`${b.canastas} de ${b.objetivo} canastas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
