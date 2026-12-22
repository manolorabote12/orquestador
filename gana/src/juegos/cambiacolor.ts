// Cambia Color con el estilo común de los años 30: cielo de feria de noche, una bola que sube a saltitos con cada
// toque y sólo puede atravesar la parte del aro (o de las barras) de su mismo color; cambiadores de color entre
// obstáculos, estrellas de la tienda de caramelos (RunPod), estela, cámara que sólo sube y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { COLORES_CC, colorAro, colorBarras, nivelColor, type Obstaculo } from "./lote14-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarCambiaColor(): void { precargar(["cambiacolor/cb_fondo", "cambiacolor/cb_mapa", "dulce/dz_estrella"]); }
const datos = progreso("pp-cambiacolor");
const R_BOLA = 14, GROSOR = 16;

export const juegoCambiaColor: DefJuego = {
  id: "pp-cambiacolor", titulo: "Cambia Color", descripcion: "Toca para que la bola salte. Sólo puede cruzar por la parte del aro que sea de su mismo color. ¡Llega arriba del todo!",
  imagen: "arte/dulce/dz_estrella.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarCambiaColor();
    return arrancar(lienzo, "pp-cambiacolor", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cambiacolor/cb_mapa", titulo: "Cambia Color" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, obs: Obstaculo[] = [], y = 560, vy = 0, color = 0, cam = 0, t = 0, empezado = false, pasados = 0, estrellasC = 0, tFin = 0, ganado = false, acabado = false;
      let cambios: { y: number; usado: boolean; color: number }[] = [], premios: { y: number; cogida: boolean }[] = [], estela: { y: number; c: number }[] = [], meta = 0, aplasta = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => {
        n = m; obs = nivelColor(m); y = 560; vy = 0; cam = 0; t = 0; empezado = false; pasados = 0; estrellasC = 0; ganado = false; acabado = false; estela = [];
        // Cambiador antes de cada obstáculo: da un color que ese obstáculo tiene (siempre tienen los cuatro)
        cambios = obs.map((o, k) => ({ y: o.y + 170, usado: k === 0, color: o.cambio }));
        color = obs[0].cambio; premios = obs.map((o) => ({ y: o.y, cogida: false })); meta = obs[obs.length - 1].y - 260;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => Math.max(1, Math.min(3, Math.round((estrellasC / obs.length) * 3)));
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        else { estela = []; temblor.sacudir(8, 0.35); ctx.sonar("cristal"); ctx.vibrar("error"); for (let q = 0; q < 24; q++) fx.estallido(180, y, COLORES_CC[q % 4], 1, 1.4); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, cam + 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, bien ? 500 : 900);
      };
      /** ¿La bola (en x=180) choca con un color distinto en este obstáculo? */
      const choca = (o: Obstaculo): boolean => {
        if (o.tipo === "aro") {
          for (const [cy, ang] of [[o.y - o.radio, -Math.PI / 2], [o.y + o.radio, Math.PI / 2]] as [number, number][]) if (Math.abs(y - cy) < GROSOR / 2 + R_BOLA) return colorAro(o, ang, t) !== color;
          return false;
        }
        return Math.abs(y - o.y) < GROSOR / 2 + R_BOLA && colorBarras(o, 180, t) !== color;
      };

      const actualizar = (dt: number) => {
        if (acabado || !empezado) return;
        t += dt; vy += 1500 * dt; y += vy * dt; aplasta = Math.max(0, aplasta - dt * 5);
        estela.push({ y, c: color }); if (estela.length > 10) estela.shift();
        for (const o of obs) if (choca(o)) { acabar(false); return; }
        for (const cb of cambios) if (!cb.usado && Math.abs(y - cb.y) < 20) { cb.usado = true; color = cb.color; ctx.sonar("subir"); fx.estallido(180, cb.y, COLORES_CC[color], 14, 0.9); }
        for (const p of premios) if (!p.cogida && Math.abs(y - p.y) < 22) { p.cogida = true; estrellasC++; ctx.sonar("moneda"); fx.numero(180, p.y - 20, "★", MOSTAZA, 24); }
        pasados = obs.filter((o) => y < o.y - (o.radio || 0) - 20).length;
        cam = Math.min(cam, y - 400);
        if (y > cam + 680) acabar(false);
        if (y < meta) acabar(true);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 40));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#1c2240"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "cambiacolor/cb_fondo", 180, 320, 700, { alfa: 0.7 });
        c.save(); c.translate(0, -cam);
        // Meta
        for (let x = 0; x < 360; x += 20) { c.fillStyle = (x / 20) % 2 ? PAPEL : TINTA; c.fillRect(x, meta - 6, 20, 12); }
        letras(c, "META", 180, meta - 30, 24, MOSTAZA);
        for (const o of obs) {
          if (o.y - 140 > cam + 680 || o.y + 140 < cam - 40) continue;
          if (o.tipo === "aro") {
            for (let q = 0; q < 4; q++) {
              const a0 = o.fase + o.vel * t + q * Math.PI / 2;
              c.beginPath(); c.arc(180, o.y, o.radio, a0 + 0.04, a0 + Math.PI / 2 - 0.04); c.lineWidth = GROSOR + 4; c.strokeStyle = TINTA; c.stroke();
              c.beginPath(); c.arc(180, o.y, o.radio, a0 + 0.04, a0 + Math.PI / 2 - 0.04); c.lineWidth = GROSOR; c.strokeStyle = COLORES_CC[q]; c.stroke();
            }
          } else {
            const ancho2 = 90, desp = ((o.fase * 60 + o.vel * 60 * t) % (ancho2 * 4) + ancho2 * 4) % (ancho2 * 4);
            for (let x = desp - ancho2 * 8; x < 360 + ancho2; x += ancho2) { const q = Math.round((x - desp) / ancho2); const col = ((q % 4) + 4) % 4; c.fillStyle = TINTA; c.fillRect(x, o.y - GROSOR / 2 - 2, ancho2, GROSOR + 4); c.fillStyle = COLORES_CC[col]; c.fillRect(x + 2, o.y - GROSOR / 2, ancho2 - 4, GROSOR); }
          }
        }
        for (const p of premios) if (!p.cogida) sprite(c, "dulce/dz_estrella", 180, p.y + Math.sin(reloj * 3 + p.y) * 3, 30, { giro: Math.sin(reloj * 2) * 0.3 });
        for (const cb of cambios) if (!cb.usado) {
          for (let q = 0; q < 4; q++) { c.beginPath(); c.moveTo(180, cb.y); c.arc(180, cb.y, 13, reloj * 3 + q * Math.PI / 2, reloj * 3 + (q + 1) * Math.PI / 2); c.closePath(); c.fillStyle = COLORES_CC[q]; c.fill(); }
          c.beginPath(); c.arc(180, cb.y, 13, 0, Math.PI * 2); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        }
        estela.forEach((e, k) => { c.beginPath(); c.arc(180, e.y, R_BOLA * (k / estela.length), 0, Math.PI * 2); c.fillStyle = COLORES_CC[e.c] + "66"; c.fill(); });
        if (!acabado || ganado) {
          c.save(); c.translate(180, y); c.scale(1 + aplasta * 0.2, 1 - aplasta * 0.2);
          c.beginPath(); c.arc(0, 0, R_BOLA, 0, Math.PI * 2); c.fillStyle = COLORES_CC[color]; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          c.beginPath(); c.arc(-3, -4, 3.5, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.7)"; c.fill();
          c.restore();
        }
        fx.dibujar(c, dt);
        c.restore();
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${obs.length} obstáculos`, `${pasados}/${obs.length}`, "pasados", { txt: `★ ${estrellasC}`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 8, pasados / obs.length, COLORES_CC[color]);
        if (!empezado) letras(c, "Toca para saltar", ancho / 2, alto - 40, 18, PAPEL);
      };

      return {
        tocar(x, yy) {
          if (modo === "mapa") { mapa.tocar(x, yy); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, yy, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(x, yy, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (yy < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          if (acabado) return;
          empezado = true; vy = -470; aplasta = 1; ctx.sonar("toque");
        },
        mover(x, yy) { if (modo === "mapa") mapa.mover(x, yy, g); },
        soltar(x, yy) { if (modo === "mapa") { const m = mapa.soltar(x, yy, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${estrellasC} de ${obs.length} estrellas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Color equivocado!", lineas: [`Pasaste ${pasados} de ${obs.length}`, "Espera a que gire tu color"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
