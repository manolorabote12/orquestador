// Un Trazo con el estilo común de los años 30: un caracol (RunPod) tiene que pasar por todas las baldosas del jardín
// una sola vez; arrastra desde él casilla a casilla (vuelve atrás para deshacer). Rastro brillante, baldosas que
// se iluminan, huecos de musgo, pistas de la solución y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { casillasTrazo, nivelTrazo, vecinasTrazo, type Trazo } from "./lote16-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarUnTrazo(): void { precargar(["untrazo/ut_fondo", "untrazo/ut_mapa", "untrazo/ut_caracol"]); }
const datos = progreso("pp-untrazo");

export const juegoUnTrazo: DefJuego = {
  id: "pp-untrazo", titulo: "Un Trazo", descripcion: "Arrastra desde el caracol y pasa por todas las baldosas una sola vez. Vuelve hacia atrás para deshacer.",
  imagen: "arte/untrazo/ut_caracol.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarUnTrazo();
    return arrancar(lienzo, "pp-untrazo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "untrazo/ut_mapa", titulo: "Un Trazo" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: Trazo = nivelTrazo(1), camino: number[] = [], arrastrando = false, intentos = 0, tFin = 0, ganado = false, ayuda = -1, brillo: number[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 }, cabeza = { x: 0, y: 0 };

      const empezar = (m: number) => { n = m; t = nivelTrazo(m); camino = [t.inicio]; intentos = 0; ganado = false; ayuda = -1; brillo = Array(t.cols * t.filas).fill(0); cabeza = { x: 0, y: 0 }; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (intentos <= 1 ? 3 : intentos <= 3 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % t.cols + 0.5) * tab.l, y: tab.y + (Math.floor(i / t.cols) + 0.5) * tab.l });
      const casilla = (x: number, y: number) => { const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l); return cx >= 0 && cy >= 0 && cx < t.cols && cy < t.filas ? cy * t.cols + cx : -1; };

      const pisar = (i: number) => {
        if (i < 0 || t.huecos.has(i) || ganado) return;
        const ult = camino[camino.length - 1];
        if (i === ult) return;
        if (camino.length >= 2 && i === camino[camino.length - 2]) { camino.pop(); ctx.sonar("cartas"); return; }
        if (camino.includes(i) || !vecinasTrazo(t, ult, i)) return;
        camino.push(i); brillo[i] = 1; ayuda = -1; ctx.sonar("toque"); ctx.vibrar("suave");
        if (camino.length % 5 === 0) { const p = centro(i); fx.estallido(p.x, p.y, MOSTAZA, 6, 0.5); }
        if (camino.length === casillasTrazo(t)) {
          ganado = true; ctx.sonar("combo"); superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          camino.forEach((q, k) => setTimeout(() => { const p = centro(q); fx.estallido(p.x, p.y, [MOSTAZA, TEAL, ROJO][k % 3], 3, 0.5); }, k * 25));
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 600 + camino.length * 25);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "untrazo/ut_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${casillasTrazo(t)} baldosas`, `${camino.length}/${casillasTrazo(t)}`, "pisadas", { txt: intentos ? `${intentos} intentos` : "a la primera", color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 30) / t.cols, (alto - 96 - 130) / t.filas));
        tab = { x: (ancho - l * t.cols) / 2, y: 108 + (alto - 96 - 130 - l * t.filas) / 2, l };
        panel(c, tab.x - 10, tab.y - 10, l * t.cols + 20, l * t.filas + 20, "rgba(60,80,40,0.85)", 14);
        for (let i = 0; i < t.cols * t.filas; i++) {
          const x = tab.x + (i % t.cols) * l, y = tab.y + Math.floor(i / t.cols) * l;
          if (t.huecos.has(i)) { c.fillStyle = "#4e6a2e"; c.fillRect(x + 3, y + 3, l - 6, l - 6); for (let k = 0; k < 5; k++) { c.fillStyle = "rgba(122,154,58,0.6)"; c.beginPath(); c.arc(x + 8 + ((i * 13 + k * 17) % (l - 16)), y + 8 + ((i * 7 + k * 23) % (l - 16)), 4, 0, Math.PI * 2); c.fill(); } continue; }
          const pisada = camino.includes(i); brillo[i] = Math.max(0, brillo[i] - dt * 2);
          c.fillStyle = TINTA; c.beginPath(); c.roundRect(x + 3, y + 5, l - 6, l - 6, 8); c.fill();
          c.fillStyle = pisada ? "#f3d27a" : i === ayuda ? MOSTAZA : "#cfc4ad";
          c.beginPath(); c.roundRect(x + 3, y + 2, l - 6, l - 6, 8); c.fill();
          if (i === ayuda) { c.fillStyle = `rgba(255,255,255,${0.2 + Math.sin(reloj * 8) * 0.2})`; c.beginPath(); c.roundRect(x + 3, y + 2, l - 6, l - 6, 8); c.fill(); }
          if (brillo[i] > 0) { c.fillStyle = `rgba(255,255,255,${brillo[i] * 0.6})`; c.beginPath(); c.roundRect(x + 3, y + 2, l - 6, l - 6, 8); c.fill(); }
        }
        // Rastro de baba brillante
        if (camino.length > 1) {
          c.lineCap = "round"; c.lineJoin = "round";
          for (const [w, col] of [[l * 0.36, "rgba(122,170,200,0.45)"], [l * 0.16, "rgba(220,240,255,0.85)"]] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); camino.forEach((q, k) => { const p = centro(q); if (k) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.stroke(); }
        }
        // Caracol en la cabeza del trazo (se desliza hacia ella)
        const fin = centro(camino[camino.length - 1]);
        if (!cabeza.x && !cabeza.y) cabeza = { ...fin }; else { cabeza.x += (fin.x - cabeza.x) * Math.min(1, dt * 14); cabeza.y += (fin.y - cabeza.y) * Math.min(1, dt * 14); }
        sprite(c, "untrazo/ut_caracol", cabeza.x, cabeza.y, l * 0.78 * (1 + Math.sin(reloj * 6) * 0.04));
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "borrar", txt: "Empezar", activo: camino.length > 1 }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        if (camino.length === 1) letras(c, "Arrastra desde el caracol", ancho / 2, tab.y + l * t.filas + 26, 15, PAPEL);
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
          if (ganado) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.borrar)) { camino = [t.inicio]; intentos++; ctx.sonar("cartas"); return; }
          if (dentro(x, y, zonas.pista)) {
            // Siguiente casilla de la solución si lo hecho coincide con ella; si no, se vuelve al trozo bueno
            let k = 0; while (k < camino.length && camino[k] === t.solucion[k]) k++;
            if (g.pistas <= 0) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g);
            if (k < camino.length) { camino = camino.slice(0, k); intentos++; }
            ayuda = t.solucion[camino.length] ?? -1; ctx.sonar("subir"); return;
          }
          const i = casilla(x, y);
          if (i === camino[camino.length - 1]) arrastrando = true;
          else if (camino.includes(i)) { const k = camino.indexOf(i); camino = camino.slice(0, k + 1); arrastrando = true; ctx.sonar("cartas"); }
          else if (i >= 0) { pisar(i); arrastrando = true; }
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (arrastrando) pisar(casilla(x, y)); },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          // Si se queda atascado (sin vecinas libres) cuenta como intento fallido
          if (arrastrando && !ganado) { const ult = camino[camino.length - 1]; const libres = [ult - 1, ult + 1, ult - t.cols, ult + t.cols].filter((q) => q >= 0 && q < t.cols * t.filas && !t.huecos.has(q) && !camino.includes(q) && vecinasTrazo(t, ult, q)); if (!libres.length && camino.length > 1) { intentos++; temblor.sacudir(3, 0.15); ctx.sonar("error"); } }
          arrastrando = false;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${casillasTrazo(t)} baldosas de un trazo`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
