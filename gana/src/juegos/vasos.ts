// Los Vasos con el estilo común de los años 30: en la mesa de la feria la bola se esconde bajo un vaso (RunPod), los
// vasos se mezclan con saltos en arco cada vez más rápido y hay que señalar dónde está. Tres rondas por nivel, una
// vida de margen, vasos que se levantan, destellos y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { mezclasVasos } from "./lote16-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarVasos(): void { precargar(["vasos/vs_fondo", "vasos/vs_mapa", "vasos/vs_vaso", "latas/tl_bola"]); }
const datos = progreso("pp-vasos");
const RONDAS = 3;

export const juegoVasos: DefJuego = {
  id: "pp-vasos", titulo: "Los Vasos", descripcion: "Mira bajo qué vaso está la bola, sigue los vasos mientras se mezclan y toca el bueno. ¡Tres rondas por nivel!",
  imagen: "arte/vasos/vs_vaso.webp", color: "#a8743f",
  crear(lienzo, base) {
    precargarVasos();
    return arrancar(lienzo, "pp-vasos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "vasos/vs_mapa", titulo: "Los Vasos" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, ronda = 0, vidas = 2, fase: "ensena" | "mezcla" | "elige" | "revela" = "ensena", tFase = 0, vasos = 3, cambios: [number, number][] = [], vel = 2, paso = 0, k = 0;
      let pos: number[] = [], bola = 0, alza: number[] = [], elegido = -1, aciertos = 0, tFin = 0, ganado = false, acabado = false;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const nuevaRonda = () => {
        const m = mezclasVasos(n, ronda, semilla(n * 131 + ronda * 17 + Math.floor(Math.random() * 1000)));
        vasos = m.vasos; cambios = m.cambios; vel = m.vel; paso = 0; k = 0; elegido = -1;
        pos = [...Array(vasos).keys()]; alza = Array(vasos).fill(0); bola = Math.floor(Math.random() * vasos);
        fase = "ensena"; tFase = 0;
      };
      const empezar = (m: number) => { n = m; ronda = 0; vidas = 2; aciertos = 0; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; nuevaRonda(); ctx.sonar("cartas"); };
      const estrellas = () => (vidas === 2 ? 3 : vidas === 1 ? 2 : 1);
      const xHueco = (h: number) => ctx.ancho / 2 + (h - (vasos - 1) / 2) * Math.min(96, (ctx.ancho - 60) / vasos);
      const yMesa = () => ctx.alto * 0.62;
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tFase += dt;
        for (let i = 0; i < vasos; i++) { const objetivo = (fase === "ensena" && i === bola && tFase > 0.3 && tFase < 1.5) || (fase === "revela" && (i === elegido || i === bola)) ? 1 : 0; alza[i] += (objetivo - alza[i]) * Math.min(1, dt * 10); }
        if (fase === "ensena" && tFase > 2) { fase = "mezcla"; tFase = 0; ctx.sonar("toque"); }
        if (fase === "mezcla") {
          k += dt * vel;
          if (k >= 1) { const [a, b] = cambios[paso]; const pa = pos.indexOf(a), pb = pos.indexOf(b); [pos[pa], pos[pb]] = [pos[pb], pos[pa]]; paso++; k = 0; ctx.sonar("cartas"); if (paso >= cambios.length) { fase = "elige"; tFase = 0; } }
        }
        if (fase === "revela" && tFase > 1.6) {
          if (acabado) return;
          ronda++;
          if (ronda >= RONDAS) acabar(vidas > 0); else if (vidas <= 0) acabar(false); else nuevaRonda();
        }
      };
      /** Posición de dibujo del vaso v (con el arco del cambio en marcha). */
      const dondeVaso = (v: number) => {
        let h = pos.indexOf(v), x = xHueco(h), y = yMesa();
        if (fase === "mezcla" && paso < cambios.length) {
          const [a, b] = cambios[paso];
          if (v === a || v === b) { const otro = v === a ? b : a, hx = xHueco(pos.indexOf(otro)), e = k * k * (3 - 2 * k); x = x + (hx - x) * e; y -= Math.sin(e * Math.PI) * 40 * (v === a ? 1 : -0.6); }
        }
        return { x, y, h };
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "vasos/vs_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, fase === "ensena" ? "¡Mira dónde está la bola!" : fase === "mezcla" ? "Síguela…" : fase === "elige" ? "¿Dónde está?" : elegido === bola ? "¡Bien visto!" : "¡Era esta!", `${Math.min(ronda + 1, RONDAS)}/${RONDAS}`, "ronda", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(2 - Math.max(0, vidas)), color: ROJO });
        // Mesa
        c.fillStyle = "rgba(201,62,42,0.85)"; c.fillRect(0, yMesa() + 20, ancho, 14); for (let x = 0; x < ancho; x += 28) { c.fillStyle = PAPEL; c.fillRect(x, yMesa() + 20, 14, 14); }
        c.fillStyle = "rgba(29,20,16,0.25)"; c.fillRect(0, yMesa() + 34, ancho, 6);
        // Bola (bajo su vaso)
        const vb = dondeVaso(bola);
        c.beginPath(); c.ellipse(vb.x, yMesa() + 18, 14, 4, 0, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.25)"; c.fill();
        if (fase === "ensena" || fase === "revela") sprite(c, "latas/tl_bola", vb.x, yMesa() + 4, 28); // escondida mientras se mezcla
        for (let v = 0; v < vasos; v++) {
          const d = dondeVaso(v), sube = alza[v] * 70, tam = Math.min(86, (ancho - 60) / vasos - 6);
          c.beginPath(); c.ellipse(d.x, yMesa() + 20, tam * 0.42, 6, 0, 0, Math.PI * 2); c.fillStyle = `rgba(0,0,0,${0.3 - alza[v] * 0.15})`; c.fill();
          sprite(c, "vasos/vs_vaso", d.x, d.y - tam * 0.42 - sube, tam, { giro: alza[v] * -0.15 });
          zonas["v" + v] = { x: d.x - tam / 2, y: d.y - tam - 10, w: tam, h: tam + 30 };
          if (fase === "elige") { c.strokeStyle = `rgba(232,179,58,${0.4 + Math.sin(reloj * 5 + v) * 0.3})`; c.lineWidth = 3; c.beginPath(); c.arc(d.x, d.y - tam * 0.42, tam * 0.6, 0, Math.PI * 2); c.stroke(); }
        }
        if (fase === "ensena") letras(c, "¡Mira dónde está la bola!", ancho / 2, alto * 0.3, 20, PAPEL);
        // Velocidad de mezcla
        panel(c, ancho / 2 - 80, alto * 0.78, 160, 40, PAPEL, 12); letras(c, `${cambios.length} cambios · x${vel.toFixed(1)}`, ancho / 2, alto * 0.78 + 20, 15, TINTA);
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
          if (fase !== "elige" || acabado) return;
          for (let v = 0; v < vasos; v++) if (dentro(x, y, zonas["v" + v])) {
            elegido = v; fase = "revela"; tFase = 0;
            const d = dondeVaso(bola);
            if (v === bola) { aciertos++; ctx.sonar("combo"); ctx.vibrar("suave"); fx.estallido(d.x, yMesa() - 10, MOSTAZA, 18, 1.1); fx.numero(d.x, yMesa() - 90, "¡Ahí está!", MOSTAZA, 22); }
            else { vidas--; ctx.sonar("error"); temblor.sacudir(5, 0.2); ctx.vibrar("error"); }
            return;
          }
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${aciertos} de ${RONDAS} rondas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Te despistaron!", lineas: ["Fíjate sólo en el vaso de la bola"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
