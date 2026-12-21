// Pinball con el estilo común de los años 30: salón recreativo, flippers, topes y bola dibujados en RunPod,
// tirachinas, dianas P-A-G-A que suben el multiplicador, luces que parpadean al puntuar y mapa de niveles.
// Toca a la izquierda o a la derecha para cada flipper (con dos dedos, los dos a la vez).

import { arrancar, type DefJuego } from "./marco";
import { lanzarPinball, nivelPinball, pasoPinball, semilla, type Pinball } from "./lote7-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPinball(): void { precargar(["pinball/pi_fondo", "pinball/pi_mapa", "pinball/pi_flipper", "pinball/pi_tope", "pinball/pi_bola"]); }
const datos = progreso("pp-pinball");

export const juegoPinball: DefJuego = {
  id: "pp-pinball", titulo: "Pinball", descripcion: "Toca a cada lado para mover los flippers. Golpea topes y tumba las dianas P-A-G-A para multiplicar los puntos.",
  imagen: "arte/pinball/pi_tope.webp", color: ROJO,
  crear(lienzo, base) {
    precargarPinball();
    return arrancar(lienzo, "pp-pinball", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "pinball/pi_mapa", titulo: "Pinball" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Pinball = nivelPinball(1), tFin = 0, ganado = false, perdido = false, az = semilla(1), luces = 0, rastro: { x: number; y: number }[] = [];
      const dedos = new Map<number, "izq" | "der">();
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; p = nivelPinball(k); ganado = false; perdido = false; az = semilla(k * 13 + 1); rastro = []; dedos.clear();
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const flippers = () => { const izq = [...dedos.values()].includes("izq"), der = [...dedos.values()].includes("der"); p.flippers[0].pulsado = izq; p.flippers[1].pulsado = der; };

      const actualizar = (dt: number) => {
        for (const e of pasoPinball(p, dt)) {
          if (e.tipo === "tope") { ctx.sonar("golpe"); luces = 1; fx.estallido(e.x, e.y, MOSTAZA, 8, 0.7); fx.numero(e.x, e.y - 30, `+${e.puntos}`, MOSTAZA, 16); temblor.sacudir(3, 0.08); }
          else if (e.tipo === "diana") { ctx.sonar("cristal"); fx.estallido(e.x, e.y, ROJO, 10, 0.8); fx.numero(e.x, e.y + 30, `+${e.puntos}`, PAPEL, 16); }
          else if (e.tipo === "todas") { ctx.sonar("combo"); luces = 2; fx.numero(180, 150, `¡PAGA! ×${p.multiplicador}`, MOSTAZA, 30); temblor.sacudir(6, 0.2); }
          else if (e.tipo === "flipper") ctx.sonar("toque");
          else if (e.tipo === "muro") ctx.sonar("toque");
          else if (e.tipo === "perdida") {
            temblor.sacudir(10, 0.35); ctx.sonar("error"); ctx.vibrar("error");
            fx.numero(180, 420, p.bolas > 0 ? `¡Bola perdida! Quedan ${p.bolas}` : "¡Sin bolas!", ROJO, 22);
            if (p.bolas <= 0 && !ganado) { perdido = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900); }
          }
        }
        if (!ganado && p.puntos >= p.objetivo) {
          ganado = true;
          const est = p.bolas >= 3 ? 3 : p.bolas === 2 ? 2 : 1;
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 600);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !ganado && !perdido) actualizar(Math.min(dt, 1 / 30));
        luces = Math.max(0, luces - dt * 2);
        fondoPintado(c, ancho, alto, "pinball/pi_fondo", 0.5);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Tablero: madera pintada con rayos de sol que se encienden al puntuar
        c.save(); c.beginPath(); c.moveTo(20, 640); c.lineTo(20, 120); c.lineTo(80, 50); c.lineTo(280, 50); c.lineTo(340, 120); c.lineTo(340, 640); c.closePath(); c.clip();
        c.fillStyle = "#2a3f5f"; c.fillRect(0, 0, 360, 640);
        for (let k = 0; k < 16; k++) { c.beginPath(); c.moveTo(180, 230); c.arc(180, 230, 600, (k / 16) * Math.PI * 2, ((k + 0.5) / 16) * Math.PI * 2); c.closePath(); c.fillStyle = `rgba(232,179,58,${0.06 + luces * 0.08})`; c.fill(); }
        c.restore();
        // Muros: listones de madera; tirachinas con goma roja
        c.lineCap = "round";
        for (const m of p.muros) { c.beginPath(); c.moveTo(m[0] + 2, m[1] + 3); c.lineTo(m[2] + 2, m[3] + 3); c.lineWidth = 11; c.strokeStyle = TINTA; c.stroke(); }
        for (const m of p.muros) { const goma = m[1] > 370 && m[1] < 450; c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(m[2], m[3]); c.lineWidth = 8; c.strokeStyle = goma ? ROJO : "#a8743f"; c.stroke(); }
        c.lineCap = "butt";
        // Dianas P-A-G-A
        p.dianas.forEach((d, k) => {
          const caida = d.caida;
          panel(c, d.x, d.y - (caida ? 2 : 8), d.w, caida ? 6 : 16, caida ? "#5a4a3a" : [ROJO, MOSTAZA, TEAL, ROJO][k], 4);
          if (!caida) letras(c, "PAGA"[k], d.x + d.w / 2, d.y + 1, 12, PAPEL);
        });
        letras(c, `×${p.multiplicador}`, 180, 76, 16, p.multiplicador > 1 ? MOSTAZA : "rgba(243,227,195,0.4)");
        // Topes (RunPod) que se encienden y crecen al golpear
        for (const t of p.topes) {
          if (t.golpe > 0) { c.beginPath(); c.arc(t.x, t.y, t.r * (1.3 + t.golpe * 0.5), 0, Math.PI * 2); c.fillStyle = `rgba(232,179,58,${t.golpe * 0.5})`; c.fill(); }
          if (!sprite(c, "pinball/pi_tope", t.x, t.y, t.r * 2.5 * (1 + t.golpe * 0.15))) { c.beginPath(); c.arc(t.x, t.y, t.r, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); }
        }
        // Flippers (RunPod), girados desde su eje
        for (const f of p.flippers) {
          c.save(); c.translate(f.px, f.py); c.rotate(f.ang);
          if (!sprite(c, "pinball/pi_flipper", f.largo / 2, 0, f.largo + 18)) { c.fillStyle = PAPEL; c.fillRect(0, -7, f.largo, 14); }
          c.restore();
          c.beginPath(); c.arc(f.px, f.py, 6, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        }
        // Bola con estela
        const b = p.bola;
        rastro.unshift({ x: b.x, y: b.y }); if (rastro.length > 8) rastro.pop();
        rastro.forEach((q, k) => { c.globalAlpha = 0.25 * (1 - k / 8); c.beginPath(); c.arc(q.x, q.y, b.r * (1 - k / 12), 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); });
        c.globalAlpha = 1;
        // Bola: textura cromada de RunPod recortada en círculo, con contorno de tinta
        c.save(); c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.fillStyle = "#ccc"; c.fill(); c.clip();
        sprite(c, "pinball/pi_bola", b.x, b.y + b.r * 0.15, b.r * 2.5);
        c.restore(); c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke();
        if (p.lanzando && !perdido && !ganado) letras(c, "Toca para lanzar", 180, 360, 20, PAPEL);
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Consigue ${p.objetivo.toLocaleString("es-ES")} puntos`, p.puntos.toLocaleString("es-ES"), "puntos", { txt: "●".repeat(Math.max(0, p.bolas)) + "○".repeat(3 - Math.max(0, p.bolas)), color: PAPEL });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, p.puntos / p.objetivo), MOSTAZA);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y, dedo = 0) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          if (ganado || perdido) return;
          if (p.lanzando) { lanzarPinball(p, az); ctx.sonar("subir"); return; }
          dedos.set(dedo, x < ctx.ancho / 2 ? "izq" : "der"); flippers(); ctx.sonar("toque"); ctx.vibrar("suave");
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y, dedo = 0) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          dedos.delete(dedo); flippers();
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: p.bolas >= 3 ? 3 : p.bolas === 2 ? 2 : 1, lineas: [`${p.puntos.toLocaleString("es-ES")} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Sin bolas!", lineas: [`${p.puntos.toLocaleString("es-ES")} de ${p.objetivo.toLocaleString("es-ES")} puntos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
