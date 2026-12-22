// Hamburguesas con el estilo común de los años 30: cocina de un restaurante de carretera; memoriza el pedido de la
// comanda antes de que se dé la vuelta y apila los ingredientes (RunPod) en el mismo orden. Capas que caen con
// rebote, tapa automática, tres hamburguesas por nivel, vidas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { INGREDIENTES, pasoBurger, pedidoBurger, tiempoMemoria, type Ingrediente } from "./lote17-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarHamburguesas(): void { precargar(["hamburguesas/hb_fondo", "hamburguesas/hb_mapa", ...["pan_arriba", "pan_abajo", ...INGREDIENTES].map((k) => "hamburguesas/hb_" + k)]); }
const datos = progreso("pp-hamburguesas");
const POR_NIVEL = 3, GROSOR: Record<string, number> = { carne: 16, queso: 7, lechuga: 9, tomate: 8, cebolla: 8, pan_abajo: 16, pan_arriba: 26 };

export const juegoHamburguesas: DefJuego = {
  id: "pp-hamburguesas", titulo: "Hamburguesas", descripcion: "Memoriza la comanda antes de que se dé la vuelta y apila los ingredientes en el mismo orden. ¡Tres hamburguesas por nivel!",
  imagen: "arte/hamburguesas/hb_carne.webp", color: "#c97b3a",
  crear(lienzo, base) {
    precargarHamburguesas();
    return arrancar(lienzo, "pp-hamburguesas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "hamburguesas/hb_mapa", titulo: "Hamburguesas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, k = 0, pedido: Ingrediente[] = [], puestos: Ingrediente[] = [], ver = 0, vidas = 3, hechas = 0, tFin = 0, ganado = false, acabado = false, sale = 0, tapa = 0;
      let caida: number[] = [], azar = semilla(1), fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const nueva = () => { pedido = pedidoBurger(n, k, azar); puestos = []; caida = []; ver = tiempoMemoria(n, pedido.length); sale = 0; tapa = 0; ctx.sonar("cartas"); };
      const empezar = (m: number) => { n = m; k = 0; vidas = 3; hechas = 0; azar = semilla(m * 991 + 3); ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; nueva(); };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 800);
      };
      const poner = (ing: Ingrediente) => {
        if (ver > 0 || sale > 0 || tapa > 0 || acabado) return;
        const r = pasoBurger(pedido, puestos, ing);
        if (r === "mal") {
          vidas--; temblor.sacudir(7, 0.3); ctx.sonar("error"); ctx.vibrar("error"); fx.numero(ctx.ancho / 2, ctx.alto * 0.45, "¡Ese no era!", ROJO, 22);
          if (vidas <= 0) { acabar(false); return; }
          puestos = []; caida = []; ver = tiempoMemoria(n, pedido.length) * 0.7; return; // se vuelve a enseñar la comanda
        }
        puestos.push(ing); caida.push(0); ctx.sonar("toque"); ctx.vibrar("suave");
        if (r === "completa") { tapa = 0.01; ctx.sonar("combo"); }
      };

      const actualizar = (dt: number) => {
        if (ver > 0) { ver -= dt; if (ver <= 0) ctx.sonar("cartas"); }
        caida = caida.map((v) => Math.min(1, v + dt * 5));
        if (tapa > 0) { tapa += dt; if (tapa > 0.7 && sale === 0) { sale = 0.01; hechas++; fx.estallido(ctx.ancho / 2, ctx.alto * 0.62, MOSTAZA, 18, 1.1); fx.numero(ctx.ancho / 2, ctx.alto * 0.45, "¡Marchando!", MOSTAZA, 24); } }
        if (sale > 0) { sale += dt; if (sale > 0.8) { k++; if (k >= POR_NIVEL) acabar(true); else nueva(); } }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) actualizar(dt);
        fondoPintado(c, ancho, alto, "hamburguesas/hb_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `Hamburguesa ${Math.min(k + 1, POR_NIVEL)} de ${POR_NIVEL}`, `${hechas}`, "servidas", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        // Comanda (se da la vuelta al acabar el tiempo de memoria)
        const cw = 150, ch = 60 + pedido.length * 22, cx = ancho - cw - 14, cy = 104, vuelta = ver > 0 ? 1 : 0;
        c.save(); c.translate(cx + cw / 2, cy + ch / 2); c.scale(vuelta ? 1 : 0.98, 1); c.rotate(0.03);
        panel(c, -cw / 2, -ch / 2, cw, ch, vuelta ? PAPEL : "#d8cfb8", 8);
        if (vuelta) {
          letras(c, "COMANDA", 0, -ch / 2 + 16, 13, ROJO);
          [...pedido].reverse().forEach((ing, i) => sprite(c, "hamburguesas/hb_" + ing, 0, -ch / 2 + 40 + i * 22, 70));
          c.fillStyle = MOSTAZA; c.fillRect(-cw / 2 + 8, ch / 2 - 10, (cw - 16) * (ver / tiempoMemoria(n, pedido.length)), 4);
        } else letras(c, "¿?", 0, 0, 36, TINTA);
        c.restore();
        // Plato y pila
        const px = ancho * 0.38 + (sale > 0 ? sale * sale * ancho * 1.5 : 0), base = alto * 0.68;
        c.beginPath(); c.ellipse(px, base + 18, 96, 20, 0, 0, Math.PI * 2); c.fillStyle = "#f6f1e4"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
        let y = base;
        // Cada capa se pinta aplastada a su grosor (así el queso o el tomate quedan como lonchas)
        const capa = (ruta: string, gros: number, k2: number) => {
          const yy = y - gros / 2 - (1 - k2) * 140, img = arte("hamburguesas/hb_" + ruta), h = gros * 2.1 * (k2 >= 1 ? 1 : 1.1);
          if (img) c.drawImage(img, px - 72, yy - h / 2, 144, h);
          y -= gros;
        };
        capa("pan_abajo", GROSOR.pan_abajo, 1);
        puestos.forEach((ing, i) => capa(ing, GROSOR[ing], caida[i] * caida[i] * (3 - 2 * caida[i])));
        if (tapa > 0) capa("pan_arriba", GROSOR.pan_arriba, Math.min(1, tapa * 3));
        // Botones de ingredientes
        const bw = (ancho - 20) / INGREDIENTES.length;
        INGREDIENTES.forEach((ing, i) => {
          const x = 10 + i * bw, by = alto - 112;
          zonas["i" + i] = { x, y: by, w: bw - 6, h: 96 };
          panel(c, x, by, bw - 6, 96, ver > 0 ? "#c9c2b0" : PAPEL, 12);
          sprite(c, "hamburguesas/hb_" + ing, x + (bw - 6) / 2, by + 40, bw * 0.78, { alfa: ver > 0 ? 0.5 : 1 });
          letras(c, ing, x + (bw - 6) / 2, by + 80, 12, TINTA);
        });
        if (ver > 0) letras(c, "¡Memoriza la comanda!", ancho * 0.36, 128, 16, PAPEL);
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
          INGREDIENTES.forEach((ing, i) => { if (dentro(x, y, zonas["i" + i])) poner(ing); });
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${POR_NIVEL} hamburguesas perfectas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Comanda equivocada!", lineas: [`${hechas} de ${POR_NIVEL} servidas`, "Lee la comanda de abajo arriba"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
