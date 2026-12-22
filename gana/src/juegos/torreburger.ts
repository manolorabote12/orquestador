// Torre de Hamburguesas con el estilo común de los años 30: caen ingredientes (RunPod) en la cocina del restaurante;
// arrastra el plato para atraparlos y apilar la hamburguesa más alta. Cuanto más alta, más se tambalea; las botas
// viejas te quitan una vida. Cuando llegas a la altura pedida, atrapa la tapa de pan para cerrarla. Mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { atrapa, objetivoTorre, siguienteCaida, type Caida, type Cae } from "./lote19-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarTorreBurger(): void { precargar(["hamburguesas/hb_fondo", "hamburguesas/hb_mapa", "pesca2/pe2_bota", ...["pan_arriba", "pan_abajo", "carne", "queso", "lechuga", "tomate", "cebolla"].map((k) => "hamburguesas/hb_" + k)]); }
const datos = progreso("pp-torreburger");
const GROSOR: Record<string, number> = { carne: 14, queso: 6, lechuga: 8, tomate: 7, cebolla: 7, pan_abajo: 14, pan_arriba: 22 };

export const juegoTorreBurger: DefJuego = {
  id: "pp-torreburger", titulo: "Torre de Hamburguesas", descripcion: "Arrastra el plato para atrapar los ingredientes que caen y apila la hamburguesa. Esquiva las botas y ciérrala con la tapa de pan.",
  imagen: "arte/hamburguesas/hb_pan_arriba.webp", color: "#c97b3a",
  crear(lienzo, base) {
    precargarTorreBurger();
    return arrancar(lienzo, "pp-torreburger", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "hamburguesas/hb_mapa", titulo: "Torre de Hamburguesas" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, x = 180, objetivoX = 180, pila: Cae[] = [], caidas: Caida[] = [], prox = 0, vidas = 3, tFin = 0, ganado = false, acabado = false, bamboleo = 0, az = semilla(1), dedo = false;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; x = 180; objetivoX = 180; pila = []; caidas = []; prox = 0.6; vidas = 3; bamboleo = 0; az = semilla(m * 733 + Math.floor(Math.random() * 999)); ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const altura = () => pila.reduce((s, q) => s + GROSOR[q], GROSOR.pan_abajo);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        x += (objetivoX - x) * Math.min(1, dt * 12);
        bamboleo += ((objetivoX - x) * 0.004 - bamboleo) * Math.min(1, dt * 6);
        prox -= dt;
        if (prox <= 0) { caidas.push({ x: 40 + az() * 280, y: 80, v: 150 + Math.min(200, n * 10) + az() * 60, que: siguienteCaida(n, pila.length, objetivoTorre(n), az), cogido: false }); prox = Math.max(0.45, 1.1 - n * 0.03) * (0.8 + az() * 0.4); }
        const cima = 560 - altura();
        for (const cd of caidas) {
          cd.y += cd.v * dt;
          if (cd.cogido || cd.y < cima - 10 || cd.y > cima + 14) continue;
          if (!atrapa(x, cd.x, pila.length)) continue;
          cd.cogido = true;
          if (cd.que === "bota") { vidas--; temblor.sacudir(6, 0.3); ctx.sonar("choque"); ctx.vibrar("error"); fx.numero(x, cima - 30, "¡Puaj!", ROJO, 22); if (pila.length) pila.pop(); if (vidas <= 0) { acabar(false); return; } continue; }
          if (cd.que === "pan_arriba") {
            if (pila.length >= objetivoTorre(n)) { pila.push("pan_arriba"); ctx.sonar("combo"); fx.estallido(x, cima, MOSTAZA, 24, 1.2); fx.numero(x, cima - 40, "¡Lista!", MOSTAZA, 28); acabar(true); return; }
            continue;
          }
          pila.push(cd.que); ctx.sonar("toque"); ctx.vibrar("suave"); fx.estallido(x, cima, PAPEL, 5, 0.4);
          if (pila.length % 5 === 0) { ctx.sonar("moneda"); fx.numero(x, cima - 30, `¡${pila.length} capas!`, MOSTAZA, 20); }
        }
        caidas = caidas.filter((cd) => !cd.cogido && cd.y < 700);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        fondoPintado(c, ancho, alto, "hamburguesas/hb_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        for (const cd of caidas) {
          if (cd.que === "bota") sprite(c, "pesca2/pe2_bota", cd.x, cd.y, 44, { giro: reloj * 3 });
          else { const img = arte("hamburguesas/hb_" + cd.que); if (img) { const h = GROSOR[cd.que] * 2.1; c.save(); c.translate(cd.x, cd.y); c.rotate(Math.sin(reloj * 4 + cd.x) * 0.15); c.drawImage(img, -45, -h / 2, 90, h); c.restore(); } }
        }
        // Plato y pila que se tambalea (cada capa se inclina un poco más)
        c.beginPath(); c.ellipse(x, 578, 70, 14, 0, 0, Math.PI * 2); c.fillStyle = "#f6f1e4"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
        let y = 568;
        const capa = (q: string, k: number) => { const img = arte("hamburguesas/hb_" + q), h = GROSOR[q] * 2.1, dx = Math.sin(reloj * 3) * k * k * 0.06 + bamboleo * k * 6; if (img) c.drawImage(img, x - 50 + dx, y - GROSOR[q] / 2 - h / 2, 100, h); y -= GROSOR[q]; };
        capa("pan_abajo", 0);
        pila.forEach((q, k) => capa(q, k + 1));
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, pila.length >= objetivoTorre(n) ? "¡Atrapa la tapa de pan!" : `Apila ${objetivoTorre(n)} capas`, `${Math.min(pila.length, objetivoTorre(n))}`, "capas", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, pila.length / objetivoTorre(n)), MOSTAZA);
        if (!pila.length && !dedo) letras(c, "Arrastra el plato", ancho / 2, alto - 30, 16, PAPEL);
      };

      return {
        tocar(xx, yy) {
          if (modo === "mapa") { mapa.tocar(xx, yy); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(xx, yy, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(xx, yy, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (yy < 84 && xx < 140) { modo = "mapa"; g = datos.leer(); return; }
          dedo = true; objetivoX = Math.max(60, Math.min(300, mundo.x(xx)));
        },
        mover(xx, yy) { if (modo === "mapa") { mapa.mover(xx, yy, g); return; } if (dedo) objetivoX = Math.max(60, Math.min(300, mundo.x(xx))); },
        soltar(xx, yy) { if (modo === "mapa") { const m = mapa.soltar(xx, yy, g); if (m) empezar(m); return; } dedo = false; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Hamburguesa de ${pila.length - 1} capas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Demasiadas botas!", lineas: [`Llegaste a ${pila.length} capas`, "Muévete despacio con la torre alta"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
