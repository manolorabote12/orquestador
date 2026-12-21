// Corredor con el estilo común de los años 30: la mascota de PlayPaga (el cofre) corre con patas de goma por un
// pueblo del oeste, salta barriles, cajas y agujeros (doble salto), recoge estrellitas, 3 vidas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { JUG_H, JUGADOR_X, SUELO_C, nivelCorredor, pasoCorredor, saltar, type Corredor } from "./lote5-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarCorredor(): void { precargar(["corredor/co_fondo", "corredor/co_mapa", "corredor/co_barril", "corredor/co_caja", "cofre/hola", "cofre/sorprendido", "pajaro/pj_pajaro", "comun/estrella"]); }
const datos = progreso("pp-corredor");

export const juegoCorredor: DefJuego = {
  id: "pp-corredor", titulo: "Corredor", descripcion: "El cofre de PlayPaga corre solo: toca para saltar (dos veces para el doble salto) y recoge estrellitas hasta la meta.",
  imagen: "arte/cofre/hola.webp", color: "#e07a2c",
  crear(lienzo, base) {
    precargarCorredor();
    return arrancar(lienzo, "pp-corredor", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "corredor/co_mapa", titulo: "Corredor" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, c0: Corredor = nivelCorredor(1), tFin = 0, ganado = false, perdido = false, vidas = 3, escudo = 0, monedas = 0, empezado = false, paso = 0, aplasta = 0;
      let polvo: { x: number; y: number; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; c0 = nivelCorredor(k); ganado = false; perdido = false; vidas = 3; escudo = 0; monedas = 0; empezado = false; polvo = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };

      const actualizar = (dt: number) => {
        escudo = Math.max(0, escudo - dt);
        const r = pasoCorredor(c0, dt);
        paso += dt * c0.velocidad * 0.05;
        if (r.aterriza) { aplasta = 1; ctx.sonar("golpe"); for (let k = 0; k < 4; k++) polvo.push({ x: JUGADOR_X - 10 + k * 6, y: SUELO_C, t: 0 }); }
        if (r.monedas) { monedas += r.monedas; ctx.sonar("moneda"); fx.estallido(JUGADOR_X + 10, c0.y - JUG_H, MOSTAZA, 5, 0.5); }
        if (r.choque && escudo <= 0) {
          vidas--; temblor.sacudir(12, 0.4); ctx.sonar("choque"); ctx.vibrar("error");
          fx.estallido(JUGADOR_X, c0.y - JUG_H / 2, PAPEL, 14, 1);
          if (vidas <= 0) { perdido = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900); return; }
          fx.numero(180, 260, `¡Ay! Quedan ${vidas}`, ROJO, 24);
          // Quita lo que te ha golpeado y te pone en el suelo con escudo
          c0.obstaculos = c0.obstaculos.filter((o) => o.x > JUGADOR_X + 30 || o.x + o.w < JUGADOR_X - 30);
          c0.y = SUELO_C; c0.vy = 0; c0.saltos = 0; escudo = 1.6;
        }
        if (c0.distancia >= c0.meta && !ganado) {
          ganado = true;
          const est = vidas === 3 ? 3 : vidas === 2 ? 2 : 1;
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 700);
        }
      };

      /** El cofre corriendo: patas de goma que van y vienen, cuerpo que bota y se aplasta al caer. */
      const jugador = (c: CanvasRenderingContext2D) => {
        const y = c0.y, enAire = c0.saltos > 0;
        aplasta = Math.max(0, aplasta - 0.06);
        if (escudo > 0 && Math.floor(reloj * 12) % 2) c.globalAlpha = 0.4;
        c.strokeStyle = TINTA; c.lineCap = "round";
        for (const lado of [-1, 1]) {
          const fase = Math.sin(paso + (lado > 0 ? 0 : Math.PI)), px = JUGADOR_X + lado * 8 + (enAire ? lado * 4 : fase * 10), py = y - (enAire ? 6 : Math.max(0, -fase) * 8);
          c.lineWidth = 7; c.beginPath(); c.moveTo(JUGADOR_X + lado * 8, y - 14); c.quadraticCurveTo(JUGADOR_X + lado * 8 + fase * 4, y - 6, px, py); c.stroke();
          c.fillStyle = "#fbf6ea"; c.beginPath(); c.ellipse(px + 4, py, 8, 5, 0, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.stroke();
        }
        const bote = enAire ? 0 : Math.abs(Math.sin(paso)) * 4, est = 1 - aplasta * 0.2;
        const ruta = escudo > 0 || perdido ? "cofre/sorprendido" : "cofre/hola";
        if (!sprite(c, ruta, JUGADOR_X, y - 32 - bote, 70, { estirar: enAire ? 1.08 : est, giro: enAire ? -0.1 : 0 })) { panel(c, JUGADOR_X - 22, y - 56, 44, 40, "#a8743f", 8); }
        c.globalAlpha = 1; c.lineCap = "butt";
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && empezado && !ganado && !perdido) actualizar(Math.min(dt, 1 / 30));
        else paso += dt * 6;
        const f = arte("corredor/co_fondo");
        if (f) { const k = alto / f.naturalHeight, w = f.naturalWidth * k, off = (c0.distancia * 0.15) % w; for (let x = -off; x < ancho; x += w) c.drawImage(f, x, 0, w, alto); }
        else { c.fillStyle = "#f0c98a"; c.fillRect(0, 0, ancho, alto); }
        mundo.ajustar(ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Suelo con huecos donde hay agujeros
        const huecos = c0.obstaculos.filter((o) => o.tipo === "hoyo");
        let x = -100;
        for (const h of [...huecos.sort((a, b) => a.x - b.x), { x: 600, w: 0 }]) {
          if (h.x > x) {
            c.fillStyle = TINTA; c.fillRect(x, SUELO_C, h.x - x, 200);
            c.fillStyle = "#c98a4a"; c.fillRect(x + 2, SUELO_C + 4, h.x - x - 4, 200);
            c.fillStyle = "#a8743f"; for (let k = Math.ceil((x + (c0.distancia % 40)) / 40) * 40 - (c0.distancia % 40); k < h.x - 10; k += 40) c.fillRect(k, SUELO_C + 16, 18, 5);
          }
          x = h.x + h.w;
        }
        // Estrellitas (puntos del juego; no son monedas de PlayPaga)
        for (const m of c0.monedas) if (!m.cogida && !sprite(c, "comun/estrella", m.x, m.y + Math.sin(reloj * 6 + m.x * 0.05) * 3, 24)) { c.beginPath(); c.arc(m.x, m.y, 9, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); }
        // Obstáculos
        for (const o of c0.obstaculos) {
          if (o.tipo === "barril") { if (!sprite(c, "corredor/co_barril", o.x + o.w / 2, o.y + o.h / 2, o.h * 1.08)) panel(c, o.x, o.y, o.w, o.h, "#8a5a33", 8); }
          else if (o.tipo === "caja2") { for (const k of [0, 1]) if (!sprite(c, "corredor/co_caja", o.x + o.w / 2, o.y + o.h * 0.25 + k * o.h * 0.5, o.h * 0.56)) panel(c, o.x, o.y + k * o.h / 2, o.w, o.h / 2, "#a8743f", 4); }
          else if (o.tipo === "pajaro") { sprite(c, "pajaro/pj_pajaro", o.x + o.w / 2, o.y + o.h / 2 + Math.sin(reloj * 8) * 3, 46, { espejo: true }); }
        }
        // Polvo al caer
        for (const p of polvo) { p.t += dt; c.globalAlpha = Math.max(0, 0.6 - p.t); c.beginPath(); c.arc(p.x - p.t * 60, p.y - p.t * 20, 5 + p.t * 14, 0, Math.PI * 2); c.fillStyle = "#e9d6b0"; c.fill(); }
        polvo = polvo.filter((p) => p.t < 0.6); c.globalAlpha = 1;
        jugador(c);
        // Meta: bandera a cuadros cuando se acerca
        const faltan = c0.meta - c0.distancia;
        if (faltan < 400) { const mx = JUGADOR_X + faltan; for (let k = 0; k < 8; k++) for (const lado of [0, 1]) { c.fillStyle = (k + lado) % 2 ? TINTA : PAPEL; c.fillRect(mx + lado * 10, SUELO_C - 160 + k * 20, 10, 20); } letras(c, "META", mx + 10, SUELO_C - 176, 18, MOSTAZA); }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${monedas} estrellitas`, `${Math.round(Math.min(1, c0.distancia / c0.meta) * 100)} %`, "recorrido", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, c0.distancia / c0.meta), "#e07a2c");
        if (!empezado) letras(c, "Toca para saltar · dos veces, doble salto", ancho / 2, alto * 0.4, 16, PAPEL);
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
          if (ganado || perdido) return;
          if (!empezado) { empezado = true; ctx.sonar("subir"); return; }
          if (saltar(c0)) { ctx.sonar(c0.saltos === 2 ? "subir" : "toque"); if (c0.saltos === 2) fx.estallido(JUGADOR_X, c0.y - 10, PAPEL, 6, 0.5); }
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
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: vidas === 3 ? 3 : vidas === 2 ? 2 : 1, lineas: [`${monedas} estrellitas recogidas`, vidas === 3 ? "Sin un tropiezo" : `Te quedaban ${vidas} ${vidas === 1 ? "vida" : "vidas"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Tropiezo!", lineas: [`Llegaste al ${Math.round((c0.distancia / c0.meta) * 100)} %`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
