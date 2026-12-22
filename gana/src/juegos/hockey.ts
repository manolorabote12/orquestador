// Hockey de Aire contra la máquina con el estilo común de los años 30: mesa, disco y mazos dibujados en RunPod,
// arrastra tu mazo, la máquina defiende y ataca (más rápida por nivel), goles con fiesta y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { PISTA_H, nivelHockey, pasoHockey, semilla, type Hockey } from "./lote8-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, arte, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarHockey(): void { precargar(["pinball/pi_fondo", "hockey/ha_mapa", "hockey/ha_mesa", "hockey/ha_disco", "hockey/ha_mazo"]); }
const datos = progreso("pp-hockey");
/** Dónde cae la superficie de juego dentro del dibujo de la mesa (se mide al instalar el arte). */
export const SUPERFICIE = { x0: 0.074, y0: 0.054, x1: 0.884, y1: 0.93 }; // medido sobre ha_mesa

export const juegoHockey: DefJuego = {
  id: "pp-hockey", titulo: "Hockey de Aire", descripcion: "Arrastra tu mazo y mete el disco en la portería de la máquina. Gana el primero que llegue a los goles del nivel.",
  imagen: "arte/hockey/ha_mazo.webp", color: "#3f5f97",
  crear(lienzo, base) {
    precargarHockey();
    return arrancar(lienzo, "pp-hockey", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "hockey/ha_mapa", titulo: "Hockey de Aire" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, h: Hockey = nivelHockey(1), tFin = 0, ganado = false, acabado = false, az = semilla(1), dedo: { x: number; y: number } | null = null;
      let rastro: { x: number; y: number }[] = [], aviso = "", tAviso = 0, avisoColor = MOSTAZA;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; h = nivelHockey(k); ganado = false; acabado = false; az = semilla(k * 17 + 3); dedo = null; rastro = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => { const dif = h.goles[0] - h.goles[1]; return dif >= h.meta - 1 ? 3 : dif >= 2 ? 2 : 1; };

      const actualizar = (dt: number) => {
        for (const e of pasoHockey(h, dt, dedo, az)) {
          if (e === "golpe") { ctx.sonar("golpe"); ctx.vibrar("suave"); fx.estallido(h.disco.x, h.disco.y, PAPEL, 5, 0.4); temblor.sacudir(2, 0.06); }
          else if (e === "banda") ctx.sonar("toque");
          else if (e === "gol_yo") { aviso = "¡GOOOL!"; avisoColor = MOSTAZA; tAviso = 1.4; ctx.sonar("combo"); ctx.vibrar("exito"); temblor.sacudir(8, 0.3); for (let k = 0; k < 30; k++) fx.estallido(180, PISTA_H.y0, [ROJO, MOSTAZA, TEAL][k % 3], 1, 1.6); }
          else if (e === "gol_cpu") { aviso = "Gol de la máquina"; avisoColor = ROJO; tAviso = 1.4; ctx.sonar("error"); ctx.vibrar("error"); temblor.sacudir(6, 0.25); }
        }
        if (!acabado && (h.goles[0] >= h.meta || h.goles[1] >= h.meta)) {
          acabado = true; ganado = h.goles[0] >= h.meta;
          if (ganado) {
            superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1200);
          } else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 1200);
        }
      };

      const mazo = (x: number, y: number, rojo: boolean) => {
        c0().beginPath(); c0().ellipse(x + 3, y + 5, 26, 24, 0, 0, Math.PI * 2); c0().fillStyle = "rgba(29,20,16,0.3)"; c0().fill();
        if (!sprite(c0(), "hockey/ha_mazo", x, y, 58)) { c0().beginPath(); c0().arc(x, y, 24, 0, Math.PI * 2); c0().fillStyle = rojo ? ROJO : "#3f5f97"; c0().fill(); }
        if (rojo) { c0().beginPath(); c0().arc(x, y, 27, 0, Math.PI * 2); c0().lineWidth = 4; c0().strokeStyle = ROJO; c0().stroke(); }
      };
      const c0 = () => ctx.c;

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "pinball/pi_fondo", 0.45); // el salón recreativo (el fondo propio traía personajes ajenos)
        mundo.ajustar(ancho, alto, 90);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        const im = arte("hockey/ha_mesa"), pw = PISTA_H.x1 - PISTA_H.x0, ph = PISTA_H.y1 - PISTA_H.y0;
        if (im) { const w = pw / (SUPERFICIE.x1 - SUPERFICIE.x0), hh = ph / (SUPERFICIE.y1 - SUPERFICIE.y0); c.drawImage(im, PISTA_H.x0 - SUPERFICIE.x0 * w, PISTA_H.y0 - SUPERFICIE.y0 * hh, w, hh); }
        else { c.fillStyle = "#eef3f5"; c.fillRect(PISTA_H.x0, PISTA_H.y0, pw, ph); }
        // Estela del disco (más larga cuanto más rápido va)
        const k = h.disco, v = Math.hypot(k.vx, k.vy);
        rastro.unshift({ x: k.x, y: k.y }); if (rastro.length > Math.min(12, 2 + v / 80)) rastro.pop();
        rastro.forEach((q, i) => { c.globalAlpha = 0.3 * (1 - i / rastro.length); c.beginPath(); c.arc(q.x, q.y, k.r * (1 - i / 16), 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); });
        c.globalAlpha = 1;
        mazo(h.cpu.x, h.cpu.y, true);
        if (!sprite(c, "hockey/ha_disco", k.x, k.y, k.r * 2.4)) { c.beginPath(); c.arc(k.x, k.y, k.r, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); }
        mazo(h.yo.x, h.yo.y, false);
        if (h.saque > 0 && !acabado) letras(c, h.goles[0] + h.goles[1] === 0 ? "¡A jugar!" : "", 180, 350, 26, PAPEL);
        if (tAviso > 0) { tAviso -= dt; const a = Math.min(1, tAviso * 2); c.globalAlpha = a; letras(c, aviso, 180, 330, aviso.startsWith("¡") ? 44 + (1 - a) * 14 : 26, avisoColor); c.globalAlpha = 1; }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Primero a ${h.meta} goles`, `${h.goles[0]} - ${h.goles[1]}`, "tú - máquina");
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
          dedo = { x: mundo.x(x), y: mundo.y(y) - 30 }; // el mazo queda un poco por encima del dedo, para verlo
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (dedo) dedo = { x: mundo.x(x), y: mundo.y(y) - 30 }; },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; } dedo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Ganaste ${h.goles[0]} a ${h.goles[1]}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Ganó la máquina", lineas: [`${h.goles[0]} a ${h.goles[1]}`], record: false, boton: "Revancha", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
