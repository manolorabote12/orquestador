// Conecta 4 contra la máquina con el estilo común de los años 30: sala de juegos, tablero de madera, fichas que
// caen botando, la máquina piensa más cuanto más alto el nivel, línea ganadora que brilla y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { C4_COLS, C4_FILAS, ganador4, jugadaMaquina, libres4, semilla, soltar4, vacio4, type Tablero4 } from "./lote6-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarConecta(): void { precargar(["conecta/c4_fondo", "conecta/c4_mapa", "conecta/c4_roja", "conecta/c4_amarilla"]); }
const datos = progreso("pp-conecta");
const COLOR = ["", ROJO, MOSTAZA];

export const juegoConecta: DefJuego = {
  id: "pp-conecta", titulo: "Conecta 4", descripcion: "Gánale a la máquina poniendo cuatro fichas en línea. Cada nivel, la máquina piensa más jugadas por delante.",
  imagen: "arte/conecta/c4_fondo.webp", color: "#4f6fa8",
  crear(lienzo, base) {
    precargarConecta();
    return arrancar(lienzo, "pp-conecta", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "conecta/c4_mapa", titulo: "Conecta 4" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: Tablero4 = vacio4(), turno = 1, jugadas = 0, tFin = 0, resultado: "" | "gana" | "pierde" | "tablas" = "", linea: number[] = [];
      let caida: { col: number; fila: number; quien: number; y: number; vy: number; botes: number } | null = null, piensa = 0, colDedo = -1;
      let az = semilla(1), fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        n = k; t = vacio4(); jugadas = 0; resultado = ""; linea = []; caida = null; colDedo = -1; az = semilla(k * 97 + Date.now() % 1000);
        turno = k % 2 === 1 ? 1 : 2; piensa = turno === 2 ? 0.8 : 0;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (jugadas <= 10 ? 3 : jugadas <= 15 ? 2 : 1);

      const echar = (col: number, quien: number) => {
        const fila = soltar4(t, col, quien);
        if (fila < 0) return false;
        t[fila * C4_COLS + col] = 0; // se pone al caer
        caida = { col, fila, quien, y: -1, vy: 0, botes: 0 };
        if (quien === 1) jugadas++;
        ctx.sonar("toque");
        return true;
      };

      const alCaer = () => {
        const cd = caida!; caida = null;
        t[cd.fila * C4_COLS + cd.col] = cd.quien;
        ctx.sonar("golpe"); ctx.vibrar("suave"); temblor.sacudir(2, 0.08);
        const gan = ganador4(t);
        if (gan) {
          linea = gan.linea; resultado = gan.quien === 1 ? "gana" : "pierde";
          if (resultado === "gana") {
            superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
            ctx.sonar("combo");
            for (const i of linea) fx.estallido(tab.x + (i % C4_COLS) * tab.l + tab.l / 2, tab.y + Math.floor(i / C4_COLS) * tab.l + tab.l / 2, MOSTAZA, 12, 1);
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1300);
          } else { ctx.sonar("derrota"); setTimeout(() => { modo = "fin"; tFin = 0; }, 1500); }
          return;
        }
        if (!libres4(t).length) { resultado = "tablas"; setTimeout(() => { modo = "fin"; tFin = 0; }, 900); return; }
        turno = cd.quien === 1 ? 2 : 1;
        if (turno === 2) piensa = 0.5 + az() * 0.5;
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !resultado && turno === 2 && !caida) { piensa -= dt; if (piensa <= 0) echar(jugadaMaquina(t, n, az), 2); }
        fondoPintado(c, ancho, alto, "conecta/c4_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Máquina: ${["", "despistada", "novata", "atenta", "lista", "muy lista", "maestra"][Math.min(6, 1 + Math.floor(n / 4))]}`, String(jugadas), "jugadas",
          { txt: resultado ? "" : turno === 1 ? "Te toca" : "Piensa…", color: turno === 1 ? ROJO : MOSTAZA });
        const zonaAlto = alto - 96 - 110;
        const l = Math.floor(Math.min((ancho - 30) / C4_COLS, zonaAlto / (C4_FILAS + 1)));
        tab = { x: (ancho - l * C4_COLS) / 2, y: 96 + l + (zonaAlto - l * (C4_FILAS + 1)) / 2, l };
        // Ficha que espera arriba (sigue al dedo)
        if (!resultado && turno === 1 && !caida) {
          const col = colDedo >= 0 ? colDedo : 3, x = tab.x + col * l + l / 2;
          if (!sprite(c, "conecta/c4_roja", x, tab.y - l * 0.55 + Math.sin(reloj * 5) * 3, l * 0.9)) { c.beginPath(); c.arc(x, tab.y - l * 0.55, l * 0.4, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); }
        }
        // Fichas (detrás del tablero) y la que cae
        const ficha = (x: number, y: number, quien: number, brillo = 0) => {
          if (!sprite(c, quien === 1 ? "conecta/c4_roja" : "conecta/c4_amarilla", x, y, l * 0.9)) {
            c.beginPath(); c.arc(x, y, l * 0.4, 0, Math.PI * 2); c.fillStyle = COLOR[quien]; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
          }
          if (brillo) { c.beginPath(); c.arc(x, y, l * 0.4, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${brillo})`; c.fill(); }
        };
        c.fillStyle = "#1f2f4a"; c.fillRect(tab.x - 6, tab.y - 6, l * C4_COLS + 12, l * C4_FILAS + 12); // fondo de los agujeros
        for (let i = 0; i < t.length; i++) if (t[i]) ficha(tab.x + (i % C4_COLS) * l + l / 2, tab.y + Math.floor(i / C4_COLS) * l + l / 2, t[i], linea.includes(i) ? 0.25 + Math.sin(reloj * 8) * 0.2 : 0);
        if (caida) {
          const fin = caida.fila;
          caida.vy += 40 * dt; caida.y += caida.vy * dt * 3;
          if (caida.y >= fin) { caida.y = fin; caida.vy = -caida.vy * 0.3; caida.botes++; if (caida.botes >= 2 || Math.abs(caida.vy) < 1) alCaer(); }
          if (caida) ficha(tab.x + caida.col * l + l / 2, tab.y + caida.y * l + l / 2, caida.quien);
        }
        // Tablero de madera con agujeros (evenodd)
        c.beginPath(); c.roundRect(tab.x - 10, tab.y - 10, l * C4_COLS + 20, l * C4_FILAS + 20, 14);
        for (let i = 0; i < C4_COLS * C4_FILAS; i++) { const x = tab.x + (i % C4_COLS) * l + l / 2, y = tab.y + Math.floor(i / C4_COLS) * l + l / 2; c.moveTo(x + l * 0.42, y); c.arc(x, y, l * 0.42, 0, Math.PI * 2, true); }
        c.fillStyle = "#3f5f97"; c.fill("evenodd"); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
        c.fillStyle = "#2f4a78"; c.fillRect(tab.x - 18, tab.y + l * C4_FILAS + 8, l * C4_COLS + 36, 16); c.strokeRect(tab.x - 18, tab.y + l * C4_FILAS + 8, l * C4_COLS + 36, 16);
        if (resultado === "tablas") letras(c, "¡Tablas!", ancho / 2, tab.y + l * 3, 34, MOSTAZA);
        panel(c, 20, alto - 70, 110, 48, PAPEL, 12); letras(c, "Mapa", 75, alto - 45, 16, TINTA, "center", false); zonas.mapa = { x: 20, y: alto - 70, w: 110, h: 48 };
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      const columna = (x: number) => { const col = Math.floor((x - tab.x) / tab.l); return col >= 0 && col < C4_COLS ? col : -1; };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(resultado === "gana" ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          colDedo = columna(x);
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } const col = columna(x); if (col >= 0) colDedo = col; },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          const col = columna(x);
          if (col < 0 || resultado || turno !== 1 || caida || y < 84) return;
          if (!echar(col, 1)) { ctx.sonar("error"); temblor.sacudir(3, 0.1); }
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = resultado === "gana"
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Ganaste en ${jugadas} jugadas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: resultado === "tablas" ? "¡Tablas!" : "Ganó la máquina", lineas: [resultado === "tablas" ? "Nadie hizo cuatro en línea" : "Tapa sus líneas de tres a tiempo"], record: false, boton: "Revancha", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
