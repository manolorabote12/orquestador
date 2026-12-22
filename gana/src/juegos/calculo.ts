// Cálculo Rápido con el estilo común de los años 30: pupitre de la escuela, cuentas que caen en la pizarra; toca la
// respuesta buena entre cuatro antes de que se acabe el minuto. Rachas que dan segundos, fallos que los quitan,
// tiza que salta y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { cuentaRapida, objetivoCalculo, type Cuenta } from "./lote17-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCalculo(): void { precargar(["calculo/cq_fondo", "calculo/cq_mapa"]); }
const datos = progreso("pp-calculo");
const VERDE = "#5f8a2a";

export const juegoCalculo: DefJuego = {
  id: "pp-calculo", titulo: "Cálculo Rápido", descripcion: "Resuelve cuentas tocando la respuesta buena. Llega a las que pide el nivel antes de que se acabe el minuto.",
  imagen: "arte/dulce/dz_estrella.webp", color: "#2f4a3a",
  crear(lienzo, base) {
    precargarCalculo();
    return arrancar(lienzo, "pp-calculo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "calculo/cq_mapa", titulo: "Cálculo Rápido" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, cuenta: Cuenta = { texto: "", opciones: [], buena: 0 }, k = 0, tiempo = 60, bien = 0, racha = 0, marca = -1, tMarca = 0, entra = 0, tFin = 0, ganado = false, acabado = false;
      let az = semilla(1), fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const siguiente = () => { cuenta = cuentaRapida(n, k++, az); marca = -1; entra = 0; };
      const empezar = (m: number) => { n = m; az = semilla(m * 3331 + Math.floor(Math.random() * 999)); k = 0; tiempo = 60; bien = 0; racha = 0; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; siguiente(); ctx.sonar("toque"); };
      const estrellas = () => (tiempo >= 20 ? 3 : tiempo >= 8 ? 2 : 1);
      const acabar = (ok: boolean) => {
        if (acabado) return;
        acabado = true; ganado = ok;
        if (ok) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(ok ? "victoria" : "derrota"); if (ok) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 500);
      };
      const responder = (i: number) => {
        if (acabado || marca >= 0) return;
        marca = i; tMarca = 0.35;
        const z = zonas["o" + i];
        if (i === cuenta.buena) {
          bien++; racha++; ctx.sonar(racha % 5 === 0 ? "combo" : "moneda"); ctx.vibrar("suave"); fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 8 + Math.min(10, racha), 0.7);
          if (racha % 5 === 0) { tiempo += 3; fx.numero(ctx.ancho / 2, ctx.alto * 0.3, `¡Racha ${racha}! +3 s`, MOSTAZA, 24); }
          if (bien >= objetivoCalculo(n)) acabar(true);
        } else { racha = 0; tiempo = Math.max(0, tiempo - 2); ctx.sonar("error"); temblor.sacudir(5, 0.2); fx.numero(ctx.ancho / 2, ctx.alto * 0.3, "-2 s", ROJO, 22); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) {
          tiempo -= dt; if (tiempo <= 0) { tiempo = 0; acabar(false); }
          entra = Math.min(1, entra + dt * 5);
          if (marca >= 0) { tMarca -= dt; if (tMarca <= 0) siguiente(); }
        }
        fondoPintado(c, ancho, alto, "calculo/cq_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `Resuelve ${objetivoCalculo(n)} cuentas`, `${bien}`, "bien", { txt: `⏱ ${Math.ceil(tiempo)}`, color: tiempo < 10 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, bien / objetivoCalculo(n)), bien >= objetivoCalculo(n) ? VERDE : MOSTAZA);
        // Pizarra
        const py = alto * 0.2, ph = alto * 0.26, e = 1 - Math.pow(1 - entra, 3);
        panel(c, 20, py, ancho - 40, ph, "#2f4a3a", 14);
        c.strokeStyle = "#8a5a33"; c.lineWidth = 8; c.strokeRect(20, py, ancho - 40, ph);
        letras(c, `${cuenta.texto} = ?`, ancho / 2, py + ph / 2 - (1 - e) * 30, Math.min(52, ancho / Math.max(6, cuenta.texto.length + 4) * 1.6), PAPEL);
        if (racha >= 3) letras(c, `racha ${racha}`, ancho / 2, py + ph - 18, 14, MOSTAZA);
        // Opciones 2×2
        const bw = (ancho - 60) / 2, bh = Math.min(96, alto * 0.13);
        cuenta.opciones.forEach((o, i) => {
          const x = 20 + (i % 2) * (bw + 20), y = alto * 0.55 + Math.floor(i / 2) * (bh + 18);
          const col = marca < 0 ? PAPEL : i === cuenta.buena ? VERDE : i === marca ? ROJO : "#c9c2b0", salto = marca === i ? 6 : 0;
          panel(c, x, y - salto, bw, bh, col, 16); letras(c, String(o), x + bw / 2, y + bh / 2 - salto, 34, marca >= 0 && (i === cuenta.buena || i === marca) ? PAPEL : TINTA);
          zonas["o" + i] = { x, y, w: bw, h: bh };
        });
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${bien} cuentas · sobraron ${Math.ceil(tiempo)} s`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Tiempo!", lineas: [`${bien} de ${objetivoCalculo(n)} cuentas`, "Cinco seguidas dan +3 s"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
