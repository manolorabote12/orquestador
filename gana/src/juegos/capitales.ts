// Capitales con el estilo común de los años 30: concurso de diez preguntas en el despacho del explorador; elige la
// capital (o el país) entre cuatro opciones antes de que se acabe el reloj. Botones que saltan, acierto en verde,
// fallo en rojo mostrando la buena, racha, globo terráqueo (RunPod) que gira y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { aciertosParaPasar, preguntasCapitales, type Pregunta } from "./lote16-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCapitales(): void { precargar(["capitales/qz_fondo", "capitales/qz_mapa", "capitales/qz_globo"]); }
const datos = progreso("pp-capitales");
const TIEMPO_P = 12, VERDE = "#5f8a2a";

export const juegoCapitales: DefJuego = {
  id: "pp-capitales", titulo: "Capitales", descripcion: "Diez preguntas de capitales del mundo. Acierta las que pide el nivel antes de que se acabe el tiempo de cada una.",
  imagen: "arte/capitales/qz_globo.webp", color: TEAL,
  crear(lienzo, base) {
    precargarCapitales();
    return arrancar(lienzo, "pp-capitales", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "capitales/qz_mapa", titulo: "Capitales" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, ps: Pregunta[] = [], q = 0, elegida = -1, tiempo = TIEMPO_P, aciertos = 0, racha = 0, espera = 0, entra = 0, tFin = 0, ganado = false, acabado = false, historial: boolean[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; ps = preguntasCapitales(m); q = 0; elegida = -1; tiempo = TIEMPO_P; aciertos = 0; racha = 0; espera = 0; entra = 0; historial = []; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas"); };
      const estrellas = () => (aciertos >= 10 ? 3 : aciertos >= aciertosParaPasar(n) + 1 ? 2 : 1);
      const responder = (i: number) => {
        if (elegida >= 0 || acabado) return;
        elegida = i; const bien = i === ps[q].buena; historial.push(bien);
        if (bien) { aciertos++; racha++; ctx.sonar(racha >= 3 ? "combo" : "moneda"); ctx.vibrar("suave"); const z = zonas["o" + i]; fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 12 + racha * 2, 0.9); if (racha >= 3) fx.numero(ctx.ancho / 2, ctx.alto * 0.36, `¡Racha de ${racha}!`, MOSTAZA, 24); }
        else { racha = 0; ctx.sonar("error"); temblor.sacudir(5, 0.2); ctx.vibrar("error"); }
        espera = 1.4;
      };
      const siguiente = () => {
        q++; elegida = -1; tiempo = TIEMPO_P; entra = 0;
        if (q >= ps.length) {
          acabado = true; ganado = aciertos >= aciertosParaPasar(n);
          if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(ganado ? "victoria" : "derrota"); if (ganado) { ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); } }, 400);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) {
          entra = Math.min(1, entra + dt * 3);
          if (elegida < 0) { tiempo -= dt; if (tiempo <= 0) { elegida = 99; historial.push(false); racha = 0; ctx.sonar("error"); espera = 1.4; } }
          else { espera -= dt; if (espera <= 0) siguiente(); }
        }
        fondoPintado(c, ancho, alto, "capitales/qz_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        const p = ps[Math.min(q, ps.length - 1)];
        cabecera(c, ancho, `‹ Nivel ${n}`, `Acierta ${aciertosParaPasar(n)} de 10`, `${aciertos}`, "aciertos", { txt: `${Math.min(q + 1, 10)}/10`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.max(0, tiempo / TIEMPO_P), tiempo < 4 ? ROJO : MOSTAZA);
        // Puntos de progreso
        for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(ancho / 2 - 99 + k * 22, 116, 7, 0, Math.PI * 2); c.fillStyle = k < historial.length ? (historial[k] ? VERDE : ROJO) : k === q ? MOSTAZA : "rgba(242,227,194,0.5)"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
        sprite(c, "capitales/qz_globo", ancho / 2, alto * 0.25, Math.min(120, alto * 0.16), { giro: Math.sin(reloj * 0.8) * 0.15 });
        // Pregunta
        const pw = ancho - 40, py = alto * 0.36, e = 1 - Math.pow(1 - entra, 3);
        panel(c, 20 + (1 - e) * ancho, py, pw, 70, PAPEL, 16);
        letras(c, p.texto, ancho / 2 + (1 - e) * ancho, py + 35, p.texto.length > 30 ? 17 : 20, TINTA);
        // Opciones
        p.opciones.forEach((o, i) => {
          const y = alto * 0.5 + i * 66, retraso = Math.max(0, Math.min(1, entra * 1.6 - i * 0.15)), x = 30 + (1 - retraso) * -ancho;
          const fondo = elegida < 0 ? PAPEL : i === p.buena ? VERDE : i === elegida ? ROJO : "#c9c2b0";
          const salto = elegida === i ? Math.sin(Math.min(1, (1.4 - espera) * 4) * Math.PI) * 6 : 0;
          panel(c, x, y - salto, ancho - 60, 54, fondo, 14);
          letras(c, o, x + (ancho - 60) / 2, y + 27 - salto, o.length > 18 ? 16 : 19, elegida >= 0 && (i === p.buena || i === elegida) ? PAPEL : TINTA);
          zonas["o" + i] = { x, y, w: ancho - 60, h: 54 };
        });
        if (elegida === 99) letras(c, "¡Se acabó el tiempo!", ancho / 2, alto * 0.5 - 22, 18, ROJO);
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
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          for (let i = 0; i < 4; i++) if (dentro(x, y, zonas["o" + i])) { responder(i); return; }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${aciertos} de 10 capitales`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Casi!", lineas: [`${aciertos} de 10 (necesitabas ${aciertosParaPasar(n)})`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
