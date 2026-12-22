// Cuesta Arriba con el estilo común de los años 30: un cacharro (RunPod) sube colinas con suspensión y física;
// mantén pulsado a la derecha para acelerar y a la izquierda para frenar. Gasolina que se gasta, bidones por el
// camino, polvo de las ruedas, cámara que sigue al coche, meta por distancia y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { BATALLA, R_RUEDA, alturaCuesta, anguloCoche, cocheNuevo, nivelCuesta, pasoCoche, volcado, type Coche, type Terreno } from "./lote16-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarCuesta(): void { precargar(["cuesta/cu_fondo", "cuesta/cu_mapa", "cuesta/cu_coche", "cuesta/cu_rueda", "cuesta/cu_bidon"]); }
const datos = progreso("pp-cuesta");

export const juegoCuesta: DefJuego = {
  id: "pp-cuesta", titulo: "Cuesta Arriba", descripcion: "Mantén pulsado a la derecha para acelerar y a la izquierda para frenar. Llega a la meta sin volcar ni quedarte sin gasolina.",
  imagen: "arte/cuesta/cu_bidon.webp", color: "#c97b3a",
  crear(lienzo, base) {
    precargarCuesta();
    return arrancar(lienzo, "pp-cuesta", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cuesta/cu_mapa", titulo: "Cuesta Arriba" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: Terreno = nivelCuesta(1), c: Coche = cocheNuevo(t), bidones: number[] = [], camX = 0, camY = 0, dedos = new Map<number, number>(), quieto = 0, tiempo = 0;
      let tFin = 0, ganado = false, acabado = false, motivo = "", acum = 0, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; t = nivelCuesta(m); c = cocheNuevo(t); bidones = [...t.bidones]; camX = 0; camY = 0; dedos.clear(); quieto = 0; tiempo = 0; ganado = false; acabado = false; acum = 0; fx = new Efectos(); modo = "juego"; ctx.sonar("motor"); };
      const estrellas = () => (c.combustible > 0.4 ? 3 : c.combustible > 0.15 ? 2 : 1);
      const acabar = (bien: boolean, por = "") => {
        if (acabado) return;
        acabado = true; ganado = bien; motivo = por;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        else { temblor.sacudir(8, 0.4); ctx.sonar("choque"); ctx.vibrar("error"); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo += dt;
        let gas = 0; for (const x of dedos.values()) gas += x > ctx.ancho / 2 ? 1 : -0.7;
        gas = Math.max(-0.7, Math.min(1, gas));
        acum += dt;
        while (acum >= 1 / 120) { acum -= 1 / 120; pasoCoche(c, t, gas, 1 / 120); }
        const mx = (c.a.x + c.b.x) / 2;
        if (gas > 0 && c.combustible > 0 && (c.a.suelo || c.b.suelo) && Math.random() < 0.5) fx.estallido(c.a.x - 8, c.a.y + R_RUEDA - 2, "#c9a066", 1, 0.4);
        for (let k = bidones.length - 1; k >= 0; k--) if (Math.abs(bidones[k] - mx) < 30) { bidones.splice(k, 1); c.combustible = 1; ctx.sonar("subir"); fx.numero(mx, (c.a.y + c.b.y) / 2 - 50, "¡Gasolina!", MOSTAZA, 20); fx.estallido(mx, (c.a.y + c.b.y) / 2 - 20, MOSTAZA, 12, 0.8); }
        if (volcado(c, t)) { acabar(false, "¡Volcaste!"); return; }
        if (c.combustible <= 0 && Math.hypot(c.a.vx, c.a.vy) < 8) { quieto += dt; if (quieto > 1.5) { acabar(false, "Sin gasolina"); return; } } else quieto = 0;
        if (mx >= t.meta) acabar(true);
        camX += (mx - 120 - camX) * Math.min(1, dt * 5); camY += ((c.a.y + c.b.y) / 2 - 360 - camY) * Math.min(1, dt * 3);
      };

      const dibujarJuego = (dt: number) => {
        const { c: cx, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        cx.fillStyle = "#cfe6ec"; cx.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(cx, dt);
        mundo.entrar(cx);
        sprite(cx, "cuesta/cu_fondo", 180, 320, 700, { alfa: 0.95 }); // cielo fijo: las colinas ya dan la sensación de avance
        cx.save(); cx.translate(-camX, -camY);
        // Colinas: tierra, hierba y piedrecitas
        const x0 = Math.max(0, Math.floor(camX / t.paso) * t.paso - 20), x1 = camX + 400;
        cx.beginPath(); cx.moveTo(x0, camY + 700); for (let x = x0; x <= x1; x += t.paso) cx.lineTo(x, alturaCuesta(t, x)); cx.lineTo(x1, camY + 700); cx.closePath(); cx.fillStyle = "#a8743f"; cx.fill();
        cx.lineWidth = 12; cx.strokeStyle = "#6f9a48"; cx.beginPath(); for (let x = x0; x <= x1; x += t.paso) (x === x0 ? cx.moveTo(x, alturaCuesta(t, x) + 5) : cx.lineTo(x, alturaCuesta(t, x) + 5)); cx.stroke();
        cx.lineWidth = 3; cx.strokeStyle = TINTA; cx.beginPath(); for (let x = x0; x <= x1; x += t.paso) (x === x0 ? cx.moveTo(x, alturaCuesta(t, x)) : cx.lineTo(x, alturaCuesta(t, x))); cx.stroke();
        for (let x = Math.floor(x0 / 37) * 37; x < x1; x += 37) { cx.fillStyle = "rgba(29,20,16,0.25)"; cx.beginPath(); cx.arc(x, alturaCuesta(t, x) + 24 + ((x * 7) % 30), 3, 0, Math.PI * 2); cx.fill(); }
        // Marcas de distancia y meta
        for (let m = Math.ceil(x0 / 500) * 500; m < x1; m += 500) { const y = alturaCuesta(t, m); cx.fillStyle = PAPEL; cx.fillRect(m - 2, y - 40, 4, 40); letras(cx, `${m / 10} m`, m, y - 50, 13, TINTA); }
        if (t.meta > x0 && t.meta < x1) { const y = alturaCuesta(t, t.meta); cx.fillStyle = TINTA; cx.fillRect(t.meta - 2, y - 90, 4, 90); for (let q = 0; q < 4; q++) for (let r = 0; r < 3; r++) { cx.fillStyle = (q + r) % 2 ? PAPEL : TINTA; cx.fillRect(t.meta + 2 + q * 10, y - 90 + r * 10, 10, 10); } }
        for (const b of bidones) if (b > x0 && b < x1) sprite(cx, "cuesta/cu_bidon", b, alturaCuesta(t, b) - 22 + Math.sin(reloj * 4 + b) * 3, 34);
        // Coche: carrocería entre las ruedas
        const a = anguloCoche(c), mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
        cx.save(); cx.translate(mx, my); cx.rotate(a); sprite(cx, "cuesta/cu_coche", 0, -18, BATALLA + 46); cx.restore();
        for (const w of [c.a, c.b]) { cx.save(); cx.translate(w.x, w.y); cx.rotate(w.giro); sprite(cx, "cuesta/cu_rueda", 0, 0, R_RUEDA * 2.3); cx.restore(); }
        fx.dibujar(cx, dt);
        cx.restore();
        cx.restore();
        if (sacudido) cx.restore();
        const metros = Math.max(0, Math.round(mx / 10)), total = Math.round(t.meta / 10);
        cabecera(cx, ancho, `‹ Nivel ${n}`, `Meta: ${total} m`, `${metros}`, "metros", { txt: `⛽ ${Math.round(c.combustible * 100)} %`, color: c.combustible < 0.2 ? ROJO : MOSTAZA });
        barra(cx, 26, 88, ancho - 52, 10, c.combustible, c.combustible < 0.2 ? ROJO : "#7a9a3a");
        // Pedales
        for (const [x, txt, on] of [[ancho * 0.14, "Freno", [...dedos.values()].some((v) => v < ancho / 2)], [ancho * 0.86, "Gas", [...dedos.values()].some((v) => v > ancho / 2)]] as [number, string, boolean][]) {
          panel(cx, x - 42, alto - 96 + (on ? 4 : 0), 84, 76, on ? MOSTAZA : PAPEL, 14); letras(cx, txt, x, alto - 58 + (on ? 4 : 0), 18, TINTA);
        }
      };

      return {
        tocar(x, y, dedo) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          dedos.set(dedo ?? 0, x); if (x > ctx.ancho / 2) ctx.sonar("motor");
        },
        mover(x, y, dedo) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (dedos.has(dedo ?? 0)) dedos.set(dedo ?? 0, x); },
        soltar(x, y, dedo) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedos.delete(dedo ?? 0); },
        fotograma(dt) {
          const { c: cx, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(cx, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(cx, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${Math.round(t.meta / 10)} m en ${Math.round(tiempo)} s`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(cx, ancho, alto, tFin, { titulo: motivo || "¡Uy!", lineas: [`Llegaste a ${Math.round((c.a.x + c.b.x) / 20)} m`, "Suelta el gas en las bajadas"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
