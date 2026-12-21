// Nonogramas con el estilo común de los años 30: estudio de pintor, lienzo cuadriculado, pistas de filas y columnas,
// pintar arrastrando, cruces, 3 vidas, líneas que se tachan solas y el dibujo que se revela en color al ganar.

import { arrancar, type DefJuego } from "./marco";
import { crear, estrellasDe, resuelto, type Nonograma } from "./nonograma-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

export function precargarNono(): void { precargar(["nono/no_fondo", "nono/no_mapa"]); }
const datos = progreso("pp-nono");
const TINTAS = [ROJO, TEAL, "#d99a1e", "#4f6fa8", "#5f8a2a", "#8e5bb5"];

export const juegoNonograma: DefJuego = {
  id: "pp-nonograma", titulo: "Nonogramas", descripcion: "Pinta las casillas que dicen los números de cada fila y columna y descubre el dibujo escondido.",
  imagen: "arte/nono/no_fondo.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarNono();
    return arrancar(lienzo, "pp-nonograma", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "nono/no_mapa", titulo: "Nonogramas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Nonograma = crear(1), marcas: number[][] = [], aparece: number[][] = [];
      let vidas = 3, errores = 0, tFin = 0, ganado = false, cruz = false, tRevela = -1;
      let trazo: { valor: number; f0: number; c0: number; eje: "f" | "c" | null } | null = null;
      let filasHechas: boolean[] = [], colsHechas: boolean[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0, pw: 0, ph: 0 };

      const empezar = (k: number) => {
        n = k; p = crear(k);
        marcas = Array.from({ length: p.tam }, () => Array(p.tam).fill(0));
        aparece = Array.from({ length: p.tam }, () => Array(p.tam).fill(1));
        filasHechas = Array(p.tam).fill(false); colsHechas = Array(p.tam).fill(false);
        vidas = 3; errores = 0; ganado = false; cruz = false; tRevela = -1; trazo = null; fx = new Efectos(); modo = "juego";
        ctx.sonar("toque");
      };

      const centro = (f: number, c: number) => ({ x: tab.x + c * tab.l + tab.l / 2, y: tab.y + f * tab.l + tab.l / 2 });

      /** Revisa filas y columnas: las que cumplen sus pistas se tachan y sus huecos se llenan de cruces. */
      const revisarLineas = () => {
        let nuevas = 0;
        for (let f = 0; f < p.tam; f++) {
          const hecha = p.sol[f].every((v, c) => (marcas[f][c] === 1) === v);
          if (hecha && !filasHechas[f]) { filasHechas[f] = true; nuevas++; for (let c = 0; c < p.tam; c++) if (!marcas[f][c]) { marcas[f][c] = 2; aparece[f][c] = -c * 0.04; } }
        }
        for (let c = 0; c < p.tam; c++) {
          const hecha = p.sol.every((fila, f) => (marcas[f][c] === 1) === fila[c]);
          if (hecha && !colsHechas[c]) { colsHechas[c] = true; nuevas++; for (let f = 0; f < p.tam; f++) if (!marcas[f][c]) { marcas[f][c] = 2; aparece[f][c] = -f * 0.04; } }
        }
        if (nuevas) ctx.sonar("combo");
        if (!ganado && resuelto(marcas, p)) {
          ganado = true; tRevela = 0;
          const est = estrellasDe(errores);
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("subir");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, TINTAS[k % 6], 1, 2.2); }, 1700);
        }
      };

      /** Aplica el trazo a una casilla. Un error (pintar donde no va, o tachar donde sí va) cuesta una vida y se corrige solo. */
      const aplicar = (f: number, c: number) => {
        if (!trazo || marcas[f][c] === trazo.valor || (marcas[f][c] !== 0 && trazo.valor !== 0)) return;
        const deberia = p.sol[f][c];
        if (trazo.valor === 0) { if (marcas[f][c] === 2) { marcas[f][c] = 0; ctx.sonar("toque"); } return; } // borrar cruces propias
        const bien = (trazo.valor === 1) === deberia;
        marcas[f][c] = deberia ? 1 : 2; aparece[f][c] = 0;
        const q = centro(f, c);
        if (!bien) {
          vidas--; errores++; trazo = null;
          temblor.sacudir(8); ctx.sonar("error"); ctx.vibrar("error");
          fx.numero(q.x, q.y - 20, "¡Ups!", ROJO, 18);
          if (vidas <= 0) setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 600);
        } else {
          if (deberia) fx.estallido(q.x, q.y, TINTA, 3, 0.35);
          ctx.sonar("toque");
        }
        revisarLineas();
      };

      const casilla = (x: number, y: number) => {
        const c = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
        return f >= 0 && f < p.tam && c >= 0 && c < p.tam ? { f, c } : null;
      };

      // ---------------------------------------------------------------- dibujo
      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "nono/no_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Lienzo ${p.tam}×${p.tam}`, String(p.sol.flat().filter(Boolean).length - marcas.flat().filter((v) => v === 1).length), "por pintar",
          { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        const maxF = Math.max(...p.filas.map((x) => x.length)), maxC = Math.max(...p.cols.map((x) => x.length));
        const zonaAlto = alto - 96 - 96;
        const l = Math.floor(Math.min((ancho - 28) / (p.tam + maxF * 0.55), zonaAlto / (p.tam + maxC * 0.6)));
        const pw = maxF * l * 0.55, ph = maxC * l * 0.6;
        tab = { x: (ancho - (p.tam * l + pw)) / 2 + pw, y: 96 + (zonaAlto - (p.tam * l + ph)) / 2 + ph, l, pw, ph };
        panel(c, tab.x - pw - 10, tab.y - ph - 10, p.tam * l + pw + 20, p.tam * l + ph + 20, PAPEL, 14);
        // Pistas (las de la línea hecha se apagan); franja de la fila y columna del dedo
        const tf = Math.min(18, l * 0.5);
        p.filas.forEach((ps, f) => {
          if (trazo && f === trazo.f0) { c.fillStyle = "rgba(232,179,58,0.3)"; c.fillRect(tab.x - pw - 4, tab.y + f * l, pw + p.tam * l + 4, l); }
          ps.forEach((v, k) => letras(c, String(v), tab.x - (ps.length - k) * l * 0.55 + l * 0.27 - 4, tab.y + f * l + l / 2 + 1, tf, filasHechas[f] ? "#b8a888" : TINTA, "center", false));
        });
        p.cols.forEach((ps, ci) => {
          if (trazo && ci === trazo.c0) { c.fillStyle = "rgba(232,179,58,0.3)"; c.fillRect(tab.x + ci * l, tab.y - ph - 4, l, ph + p.tam * l + 4); }
          ps.forEach((v, k) => letras(c, String(v), tab.x + ci * l + l / 2, tab.y - (ps.length - k) * l * 0.6 + l * 0.3 - 2, tf, colsHechas[ci] ? "#b8a888" : TINTA, "center", false));
        });
        // Casillas
        const tinta = TINTAS[p.color];
        for (let f = 0; f < p.tam; f++) for (let ci = 0; ci < p.tam; ci++) {
          const x = tab.x + ci * l, y = tab.y + f * l, v = marcas[f][ci];
          c.fillStyle = (Math.floor(f / 5) + Math.floor(ci / 5)) % 2 ? "#f3e6c8" : "#faf1dc"; c.fillRect(x, y, l, l);
          let a = aparece[f][ci]; if (a < 1) { a += dt * 4; aparece[f][ci] = a; }
          const k = rebote(Math.max(0, a));
          if (v === 1) {
            // Al revelar, la tinta negra se vuelve del color del dibujo en ola diagonal
            const rv = tRevela >= 0 ? Math.max(0, Math.min(1, tRevela * 2.2 - (f + ci) * 0.07)) : 0;
            const m = (l - 3) * k;
            c.fillStyle = rv > 0.5 ? tinta : TINTA;
            c.fillRect(x + (l - m) / 2, y + (l - m) / 2, m, m);
            if (rv > 0 && rv < 1) { c.fillStyle = `rgba(255,255,255,${Math.sin(rv * Math.PI) * 0.7})`; c.fillRect(x, y, l, l); }
          } else if (v === 2 && a >= 0 && tRevela < 0) {
            c.strokeStyle = "rgba(29,20,16,0.45)"; c.lineWidth = 2; const d = l * 0.28 * k;
            c.beginPath(); c.moveTo(x + l / 2 - d, y + l / 2 - d); c.lineTo(x + l / 2 + d, y + l / 2 + d); c.moveTo(x + l / 2 + d, y + l / 2 - d); c.lineTo(x + l / 2 - d, y + l / 2 + d); c.stroke();
          }
        }
        if (tRevela >= 0) tRevela += dt;
        // Rejilla con líneas gruesas cada 5
        for (let k = 0; k <= p.tam; k++) {
          c.strokeStyle = k % 5 === 0 || k === p.tam ? TINTA : "rgba(29,20,16,0.3)"; c.lineWidth = k % 5 === 0 || k === p.tam ? 2.5 : 1;
          c.beginPath(); c.moveTo(tab.x + k * l, tab.y); c.lineTo(tab.x + k * l, tab.y + p.tam * l); c.moveTo(tab.x, tab.y + k * l); c.lineTo(tab.x + p.tam * l, tab.y + k * l); c.stroke();
        }
        if (tRevela > 0.9) letras(c, "¡Dibujo terminado!", ancho / 2, tab.y + p.tam * l + 30, 20, MOSTAZA);
        Object.assign(zonas, botonera(c, ancho, alto, [
          { id: "mapa", txt: "Mapa" },
          { id: "pintar", txt: "Pintar", marcado: !cruz },
          { id: "cruz", txt: "Cruz", marcado: cruz },
          { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 },
        ], 84));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      /** Pista: resuelve la línea con más casillas por pintar que aún no está hecha. */
      const darPista = () => {
        if (g.pistas <= 0) { ctx.sonar("error"); return; }
        let mejor = -1, mejorN = 0;
        for (let f = 0; f < p.tam; f++) { if (filasHechas[f]) continue; const k = p.sol[f].filter((v, ci) => v && marcas[f][ci] !== 1).length; if (k > mejorN) { mejorN = k; mejor = f; } }
        if (mejor < 0) return;
        g.pistas--; datos.guardar(g); ctx.sonar("subir");
        p.sol[mejor].forEach((v, ci) => { if (v && marcas[mejor][ci] !== 1) { marcas[mejor][ci] = 1; aparece[mejor][ci] = -ci * 0.05; const q = centro(mejor, ci); fx.estallido(q.x, q.y, MOSTAZA, 4, 0.6); } });
        revisarLineas();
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
          if (ganado || vidas <= 0) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.pintar)) { cruz = false; ctx.sonar("toque"); return; }
          if (dentro(x, y, zonas.cruz)) { cruz = true; ctx.sonar("toque"); return; }
          if (dentro(x, y, zonas.pista)) { darPista(); return; }
          const k = casilla(x, y);
          if (!k) return;
          // El trazo hace lo mismo en todas las casillas: si empiezas en una cruz tuya, borra cruces
          const valor = marcas[k.f][k.c] === 2 && cruz ? 0 : marcas[k.f][k.c] !== 0 ? -1 : cruz ? 2 : 1;
          if (valor === -1) return;
          trazo = { valor, f0: k.f, c0: k.c, eje: null };
          aplicar(k.f, k.c);
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!trazo) return;
          const k = casilla(x, y);
          if (!k) return;
          // El trazo se queda en la fila o columna donde empezó (como en los nonogramas de papel)
          if (!trazo.eje && (k.f !== trazo.f0 || k.c !== trazo.c0)) trazo.eje = k.f === trazo.f0 ? "f" : "c";
          const f = trazo.eje === "f" ? trazo.f0 : k.f, ci = trazo.eje === "c" ? trazo.c0 : k.c;
          aplicar(f, ci);
        },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          trazo = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasDe(errores), lineas: [errores ? `${errores} ${errores === 1 ? "fallo" : "fallos"}` : "Sin fallos"], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Sin vidas", estrellas: 0, lineas: ["Tres fallos: vuelve a intentarlo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
