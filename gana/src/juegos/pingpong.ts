// Ping-Pong contra la máquina con el estilo común de los años 30: mesa y palas dibujadas en RunPod, la pelota
// bota (sombra que se separa en el aire), el ángulo depende de dónde golpeas, la máquina mejora por nivel.

import { arrancar, type DefJuego } from "./marco";
import { MESA_P, PALA_W, nivelPingPong, pasoPingPong, sacarPP, semilla, type PingPong } from "./lote8-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPingPong(): void { precargar(["pingpong/pp_fondo", "pingpong/pp_mapa", "pingpong/pp_mesa", "pingpong/pp_pala"]); }
const datos = progreso("pp-pingpong");
export const SUPERFICIE_PP = { x0: 0.105, y0: 0.023, x1: 0.895, y1: 0.95 }; // medido sobre pp_mesa

export const juegoPingPong: DefJuego = {
  id: "pp-pingpong", titulo: "Ping-Pong", descripcion: "Mueve tu pala con el dedo y devuelve la pelota. Golpea con el borde para cruzarla. Gana el que llegue antes a los puntos.",
  imagen: "arte/pingpong/pp_pala.webp", color: ROJO,
  crear(lienzo, base) {
    precargarPingPong();
    return arrancar(lienzo, "pp-pingpong", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "pingpong/pp_mapa", titulo: "Ping-Pong" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: PingPong = nivelPingPong(1), tFin = 0, ganado = false, acabado = false, az = semilla(1), dedoX: number | null = null;
      let aviso = "", tAviso = 0, rachaMax = 0, golpePala = [0, 0];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; p = nivelPingPong(k); az = semilla(k * 29 + 1); sacarPP(p, true, az); ganado = false; acabado = false; dedoX = null; rachaMax = 0;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => { const dif = p.puntos[0] - p.puntos[1]; return dif >= p.meta - 1 ? 3 : dif >= 2 ? 2 : 1; };

      const actualizar = (dt: number) => {
        for (const e of pasoPingPong(p, dt, dedoX, az)) {
          if (e === "pala") { ctx.sonar("toque"); ctx.vibrar("suave"); fx.estallido(p.x, p.y, PAPEL, 5, 0.4); golpePala[p.vy < 0 ? 0 : 1] = 1; rachaMax = Math.max(rachaMax, p.golpes); if (p.golpes >= 6 && p.golpes % 3 === 0) fx.numero(180, 350, `¡Peloteo ×${p.golpes}!`, MOSTAZA, 20); }
          else if (e === "punto_yo") { aviso = "¡Punto!"; tAviso = 1.1; ctx.sonar("moneda"); temblor.sacudir(4, 0.15); for (let k = 0; k < 16; k++) fx.estallido(180, MESA_P.y0, [MOSTAZA, TEAL][k % 2], 1, 1.2); }
          else if (e === "punto_cpu") { aviso = "Punto de la máquina"; tAviso = 1.1; ctx.sonar("error"); ctx.vibrar("error"); temblor.sacudir(4, 0.15); }
        }
        if (!acabado && (p.puntos[0] >= p.meta || p.puntos[1] >= p.meta)) {
          acabado = true; ganado = p.puntos[0] >= p.meta;
          if (ganado) {
            superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 900);
          } else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) actualizar(Math.min(dt, 1 / 30));
        golpePala = golpePala.map((v) => Math.max(0, v - dt * 5));
        fondoPintado(c, ancho, alto, "pingpong/pp_fondo", 0.4);
        mundo.ajustar(ancho, alto, 90);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        const im = arte("pingpong/pp_mesa"), pw = MESA_P.x1 - MESA_P.x0, ph = MESA_P.y1 - MESA_P.y0;
        if (im) { const w = pw / (SUPERFICIE_PP.x1 - SUPERFICIE_PP.x0), hh = ph / (SUPERFICIE_PP.y1 - SUPERFICIE_PP.y0); c.drawImage(im, MESA_P.x0 - SUPERFICIE_PP.x0 * w, MESA_P.y0 - SUPERFICIE_PP.y0 * hh, w, hh); }
        else { c.fillStyle = "#2f6f4a"; c.fillRect(MESA_P.x0, MESA_P.y0, pw, ph); }
        // Pelota: bota en cada mitad (la altura sale de la distancia a la red y a la pala)
        const tramo = p.vy > 0 ? (p.y - 350) / (MESA_P.y1 - 350) : (350 - p.y) / (350 - MESA_P.y0);
        const altura = Math.abs(Math.sin(Math.max(0, Math.min(1, tramo)) * Math.PI)) * 26 + 6;
        c.beginPath(); c.ellipse(p.x + altura * 0.4, p.y + altura * 0.5, 7, 4, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.35)"; c.fill();
        c.beginPath(); c.arc(p.x, p.y - altura * 0.3, 7 + altura * 0.05, 0, Math.PI * 2); c.fillStyle = "#fbf6ea"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        // Palas (RunPod): la de la máquina arriba, girada
        const pala = (x: number, y: number, arriba: boolean, k: number) => {
          c.save(); c.translate(x, y); if (arriba) c.rotate(Math.PI);
          if (!sprite(c, "pingpong/pp_pala", 0, 18, 74, { estirar: 1 + k * 0.12 })) { c.fillStyle = ROJO; c.fillRect(-PALA_W / 2, -8, PALA_W, 16); }
          c.restore();
        };
        pala(p.cpu, MESA_P.y0 - 6, true, golpePala[1]);
        pala(p.yo, MESA_P.y1 + 6, false, golpePala[0]);
        if (tAviso > 0) { tAviso -= dt; const a = Math.min(1, tAviso * 2); c.globalAlpha = a; letras(c, aviso, 180, 330, aviso === "¡Punto!" ? 40 : 24, aviso === "¡Punto!" ? MOSTAZA : ROJO); c.globalAlpha = 1; }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Primero a ${p.meta} puntos`, `${p.puntos[0]} - ${p.puntos[1]}`, "tú - máquina");
        if (p.puntos[0] + p.puntos[1] === 0 && p.golpes === 0) letras(c, "Mueve el dedo para mover tu pala", ancho / 2, alto - 20, 14, PAPEL);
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
          dedoX = mundo.x(x);
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } dedoX = mundo.x(x); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Ganaste ${p.puntos[0]} a ${p.puntos[1]}`, `Peloteo más largo: ${rachaMax}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Ganó la máquina", lineas: [`${p.puntos[0]} a ${p.puntos[1]}`], record: false, boton: "Revancha", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
