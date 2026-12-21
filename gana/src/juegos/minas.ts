// Buscaminas sin adivinar con el estilo común de los años 30: mina de carbón, tierra que se cava, banderas,
// apertura en cascada animada, 3 vidas, pista y mapa de niveles. Mantén pulsado (o usa el modo bandera) para marcar.

import { arrancar, type DefJuego } from "./marco";
import { abrir, crear, estrellasDe, ganada, nivel, semilla, vecinas, type Nivel, type Tablero } from "./minas-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

export function precargarMinas(): void { precargar(["minas/mi_fondo", "minas/mi_mapa", "minas/mi_mina", "minas/mi_bandera"]); }
const datos = progreso("pp-minas");
const COLOR_N = ["", TEAL, "#5f8a2a", ROJO, "#4f6fa8", "#8e5bb5", "#a8743f", TINTA, TINTA];

export const juegoMinas: DefJuego = {
  id: "pp-minas", titulo: "Buscaminas", descripcion: "Cava sin tocar las minas: los números dicen cuántas hay alrededor. Siempre se resuelve con lógica, sin jugársela.",
  imagen: "arte/minas/mi_mina.webp", color: "#8a5a33",
  crear(lienzo, base) {
    precargarMinas();
    return arrancar(lienzo, "pp-minas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "minas/mi_mapa", titulo: "Buscaminas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let nv: Nivel = nivel(1), t: Tablero | null = null, abiertas: boolean[] = [], banderas: boolean[] = [], estalladas: boolean[] = [];
      let aparece: Record<number, number> = {}, cola: { i: number; t: number }[] = [];
      let vidas = 3, tiempo = 0, tFin = 0, ganado = false, modoBandera = false, empezado = false;
      let pulsado: { x: number; y: number; t: number; hecho: boolean } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        nv = nivel(k); t = null; empezado = false;
        const total = nv.filas * nv.cols;
        abiertas = Array(total).fill(false); banderas = Array(total).fill(false); estalladas = Array(total).fill(false);
        aparece = {}; cola = []; vidas = 3; tiempo = 0; ganado = false; modoBandera = false; fx = new Efectos(); modo = "juego";
        ctx.sonar("toque");
      };

      const centro = (i: number) => ({ x: tab.x + (i % nv.cols) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / nv.cols) * tab.l + tab.l / 2 });
      const quedanMinas = () => nv.minas - banderas.filter(Boolean).length - estalladas.filter(Boolean).length;

      const comprobar = () => {
        if (!t || ganado || !ganada(t, abiertas)) return;
        ganado = true;
        const usadas = 3 - vidas, est = estrellasDe(tiempo, nv, usadas);
        superado(g, nv.n, est); datos.guardar(g); ctx.guardarMejor(nv.n); ctx.nivel(nv.n);
        // Las minas que quedan se marcan solas con banderitas que saltan
        t.minas.forEach((m, i) => { if (m && !banderas[i] && !estalladas[i]) { banderas[i] = true; aparece[i] = -Math.random() * 0.5; } });
        ctx.sonar("combo");
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 900);
      };

      const cavar = (i: number) => {
        if (abiertas[i] || banderas[i] || estalladas[i]) return;
        if (!t) { t = crear(nv, semilla(nv.n * 6007 + 17), i); empezado = true; }
        if (t.minas[i]) {
          estalladas[i] = true; vidas--;
          const p = centro(i);
          fx.estallido(p.x, p.y, ROJO, 26, 1.6); fx.humo(p.x, p.y, 10);
          temblor.sacudir(14, 0.45); ctx.sonar("explosion"); ctx.vibrar("error");
          fx.numero(p.x, p.y - 26, vidas > 0 ? `¡Bum! Quedan ${vidas}` : "¡Bum!", ROJO, 20);
          if (vidas <= 0) {
            t.minas.forEach((m, k) => { if (m && !banderas[k]) estalladas[k] = true; });
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900);
          }
          comprobar();
          return;
        }
        const hechas = abrir(nv, t, abiertas, i, banderas);
        // Cascada: se ven aparecer en orden, con un golpecito cada pocas
        hechas.forEach((k, n) => { abiertas[k] = false; cola.push({ i: k, t: n * 0.018 }); });
        if (hechas.length > 6) ctx.sonar("cartas"); else ctx.sonar("toque");
        ctx.vibrar("suave");
        if (hechas.length > 15) { const p = centro(i); fx.numero(p.x, p.y - 20, `+${hechas.length}`, MOSTAZA, 20); }
      };

      const abrirCascada = (dt: number) => {
        for (const c of cola) c.t -= dt;
        const listas = cola.filter((c) => c.t <= 0);
        cola = cola.filter((c) => c.t > 0);
        for (const c of listas) {
          abiertas[c.i] = true; aparece[c.i] = 0;
          if (Math.random() < 0.25) { const p = centro(c.i); fx.estallido(p.x, p.y, "#8a5a33", 3, 0.4); }
        }
        if (listas.length && !cola.length) comprobar();
      };

      const marcar = (i: number) => {
        if (abiertas[i] || estalladas[i]) return;
        banderas[i] = !banderas[i]; aparece[i] = 0;
        ctx.sonar(banderas[i] ? "golpe" : "toque"); ctx.vibrar("suave");
      };

      /** Tocar un número ya abierto con sus banderas completas abre las de alrededor (como en el clásico). */
      const acorde = (i: number) => {
        if (!t || !abiertas[i] || !t.numeros[i]) return false;
        const vs = vecinas(nv, i), marcadas = vs.filter((j) => banderas[j] || estalladas[j]).length;
        if (marcadas !== t.numeros[i]) return false;
        let algo = false;
        for (const j of vs) if (!abiertas[j] && !banderas[j] && !estalladas[j]) { cavar(j); algo = true; }
        return algo;
      };

      const casilla = (x: number, y: number) => {
        const c = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l);
        return c >= 0 && c < nv.cols && f >= 0 && f < nv.filas ? f * nv.cols + c : -1;
      };

      // ---------------------------------------------------------------- dibujo
      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (empezado && !ganado && vidas > 0 && modo === "juego") tiempo += dt;
        abrirCascada(dt);
        // Pulsación larga: bandera sin soltar el dedo
        if (pulsado && !pulsado.hecho && reloj - pulsado.t > 0.38) {
          const i = casilla(pulsado.x, pulsado.y);
          if (i >= 0 && !abiertas[i]) { marcar(i); ctx.vibrar("exito"); }
          pulsado.hecho = true;
        }
        fondoPintado(c, ancho, alto, "minas/mi_fondo", 0.3);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${nv.n}`, `${nv.filas}×${nv.cols} · ${nv.minas} minas`, String(Math.max(0, quedanMinas())), "por marcar",
          { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        const zonaAlto = alto - 96 - 92;
        const l = Math.floor(Math.min((ancho - 24) / nv.cols, zonaAlto / nv.filas));
        tab = { x: (ancho - l * nv.cols) / 2, y: 96 + (zonaAlto - l * nv.filas) / 2, l };
        // Marco de madera
        c.fillStyle = TINTA; c.beginPath(); c.roundRect(tab.x - 9, tab.y - 7, l * nv.cols + 18, l * nv.filas + 18, 12); c.fill();
        c.fillStyle = "#5a3a22"; c.beginPath(); c.roundRect(tab.x - 8, tab.y - 8, l * nv.cols + 16, l * nv.filas + 16, 12); c.fill();
        const total = nv.filas * nv.cols;
        for (let i = 0; i < total; i++) {
          const x = tab.x + (i % nv.cols) * l, y = tab.y + Math.floor(i / nv.cols) * l;
          const par = (Math.floor(i / nv.cols) + (i % nv.cols)) % 2 === 0;
          if (abiertas[i] || estalladas[i]) {
            const a = aparece[i] ?? 1; if (a < 1) aparece[i] = a + dt * 4;
            const k = rebote(Math.max(0, a));
            c.fillStyle = estalladas[i] ? "#e9a08e" : par ? "#f1e0bb" : "#e8d3a6";
            c.fillRect(x + 0.5, y + 0.5, l - 1, l - 1);
            if (estalladas[i]) { if (!sprite(c, "minas/mi_mina", x + l / 2, y + l / 2, l * 0.85 * k)) letras(c, "✹", x + l / 2, y + l / 2, l * 0.7, TINTA, "center", false); }
            else if (t && t.numeros[i]) letras(c, String(t.numeros[i]), x + l / 2, y + l / 2 + 2, l * 0.62 * k, COLOR_N[t.numeros[i]], "center", false);
          } else {
            // Tierra sin cavar: bloque con luz arriba y sombra abajo
            c.fillStyle = par ? "#8fb35a" : "#82a650"; c.fillRect(x, y, l, l);
            c.fillStyle = "rgba(255,255,255,0.22)"; c.fillRect(x, y, l, 3);
            c.fillStyle = "rgba(29,20,16,0.25)"; c.fillRect(x, y + l - 3, l, 3);
            if (banderas[i]) {
              const a = aparece[i] ?? 1; if (a < 1) aparece[i] = a + dt * 4;
              if (a >= 0 && !sprite(c, "minas/mi_bandera", x + l / 2, y + l / 2, l * 0.85 * rebote(a))) letras(c, "⚑", x + l / 2, y + l / 2, l * 0.6, ROJO, "center", false);
            }
          }
        }
        if (pulsado && !pulsado.hecho) { // anillo que se llena al mantener pulsado
          const i = casilla(pulsado.x, pulsado.y);
          if (i >= 0 && !abiertas[i]) { const p = centro(i), k = Math.min(1, (reloj - pulsado.t) / 0.38); c.beginPath(); c.arc(p.x, p.y, l * 0.55, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.lineWidth = 4; c.strokeStyle = MOSTAZA; c.stroke(); }
        }
        if (!empezado) letras(c, "Toca cualquier casilla para empezar", ancho / 2, tab.y + tab.l * nv.filas + 22, 14, PAPEL, "center");
        Object.assign(zonas, botonera(c, ancho, alto, [
          { id: "mapa", txt: "Mapa" },
          { id: "modo", txt: modoBandera ? "Bandera" : "Cavar", marcado: modoBandera },
          { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && empezado },
        ], 96));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      /** Pista: abre una casilla segura que toque con lo ya abierto (o cualquiera segura). */
      const darPista = () => {
        if (!t || g.pistas <= 0) { ctx.sonar("error"); return; }
        const total = nv.filas * nv.cols;
        const seguras = [...Array(total).keys()].filter((i) => !abiertas[i] && !t!.minas[i] && !banderas[i]);
        const junto = seguras.filter((i) => vecinas(nv, i).some((j) => abiertas[j]));
        const i = (junto.length ? junto : seguras)[0];
        if (i === undefined) return;
        g.pistas--; datos.guardar(g);
        const p = centro(i); fx.estallido(p.x, p.y, MOSTAZA, 14, 1); ctx.sonar("subir");
        cavar(i);
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? nv.n + 1 : nv.n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (ganado || vidas <= 0) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.modo)) { modoBandera = !modoBandera; ctx.sonar("toque"); return; }
          if (dentro(x, y, zonas.pista)) { darPista(); return; }
          if (casilla(x, y) >= 0) pulsado = { x, y, t: reloj, hecho: false };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (pulsado && Math.hypot(x - pulsado.x, y - pulsado.y) > 14) pulsado.hecho = true;
        },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          const p = pulsado; pulsado = null;
          if (!p || p.hecho || ganado || vidas <= 0) return;
          const i = casilla(p.x, p.y);
          if (i < 0) return;
          if (abiertas[i]) { if (!acorde(i)) ctx.sonar("toque"); return; }
          if (modoBandera && t) marcar(i); else cavar(i);
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${nv.n}!`, estrellas: estrellasDe(tiempo, nv, 3 - vidas), lineas: [`Tiempo ${mm}:${String(ss).padStart(2, "0")}`, vidas === 3 ? "Sin explosiones" : `${3 - vidas} ${3 - vidas === 1 ? "explosión" : "explosiones"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Bum!", estrellas: 0, lineas: ["Tres minas: vuelve a intentarlo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
