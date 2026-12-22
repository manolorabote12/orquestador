// Laberinto Glotón con el estilo común de los años 30: un ratón recorre la bodega de quesos comiéndose las migas
// mientras los gatos le persiguen; desliza para girar (se recuerda el siguiente giro), quesos grandes en las
// esquinas que asustan a los gatos y los dejan cazables, vidas, combos y mapa de niveles. Arte de RunPod.

import { arrancar, type DefJuego } from "./marco";
import { nivelLaberinto, pasoGato, puedePasar, type Laberinto } from "./lote11-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarLaberinto(): void { precargar(["laberinto/lg_fondo", "laberinto/lg_mapa", "laberinto/lg_raton", "laberinto/lg_gato", "laberinto/lg_queso"]); }
const datos = progreso("pp-laberinto");
interface Bicho { de: number; a: number; k: number; previa: number; casa: number; espera: number }

export const juegoLaberinto: DefJuego = {
  id: "pp-laberinto", titulo: "Laberinto Glotón", descripcion: "Desliza para guiar al ratón y cómete todas las migas sin que te pillen los gatos. ¡Los quesos grandes los asustan!",
  imagen: "arte/laberinto/lg_queso.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarLaberinto();
    return arrancar(lienzo, "pp-laberinto", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "laberinto/lg_mapa", titulo: "Laberinto Glotón" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, l: Laberinto = nivelLaberinto(1), raton: Bicho = { de: 0, a: 0, k: 0, previa: -1, casa: 0, espera: 0 }, gatos: Bicho[] = [];
      let dir = -1, quiere = -1, grandes = new Set<number>(), miedo = 0, cazados = 0, vidas = 3, puntos = 0, total = 0, tFin = 0, ganado = false, acabado = false, pausa = 0, mira = 1;
      let dedo: { x: number; y: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const centro = (i: number) => ({ x: tab.x + (i % l.cols) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / l.cols) * tab.l + tab.l / 2 });
      const pos = (b: Bicho) => { const a = centro(b.de), z = centro(b.a); return { x: a.x + (z.x - a.x) * b.k, y: a.y + (z.y - a.y) * b.k }; };
      const colocar = () => {
        raton = { de: l.raton, a: l.raton, k: 0, previa: -1, casa: l.raton, espera: 0 };
        gatos = l.gatos.map((c, q) => ({ de: c, a: c, k: 0, previa: -1, casa: c, espera: 1 + q * 1.5 }));
        dir = -1; quiere = -1; pausa = 1;
      };
      const empezar = (m: number) => {
        n = m; l = nivelLaberinto(m); vidas = 3; puntos = 0; miedo = 0; cazados = 0; ganado = false; acabado = false;
        const ult = l.cols * l.filas - 1;
        grandes = new Set([0, l.cols - 1, ult - l.cols + 1, ult].filter((i) => l.queso.has(i)));
        total = l.queso.size; colocar(); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };

      const llegar = (i: number) => {
        if (l.queso.has(i)) {
          l.queso.delete(i); puntos++;
          if (grandes.has(i)) { grandes.delete(i); miedo = 7; cazados = 0; ctx.sonar("subir"); const p = centro(i); fx.estallido(p.x, p.y, MOSTAZA, 16, 1); fx.numero(p.x, p.y - 20, "¡A por ellos!", MOSTAZA, 20); }
          else if (puntos % 3 === 0) ctx.sonar("moneda");
          if (!l.queso.size) acabar(true);
        }
      };
      const actualizar = (dt: number) => {
        if (acabado) return;
        if (pausa > 0) { pausa -= dt; return; }
        miedo = Math.max(0, miedo - dt);
        // Ratón: al llegar a una casilla toma el giro que pediste si se puede, si no sigue recto
        const velR = 5.2;
        if (raton.de === raton.a) {
          if (quiere >= 0 && puedePasar(l, raton.de, quiere) >= 0) dir = quiere;
          const sig = dir >= 0 ? puedePasar(l, raton.de, dir) : -1;
          if (sig >= 0) { raton.a = sig; raton.k = 0; if (dir === 1) mira = 1; if (dir === 3) mira = -1; }
        } else {
          raton.k += velR * dt;
          // Dar la vuelta en mitad del pasillo
          if (quiere >= 0 && quiere === (dir + 2) % 4) { const d = raton.de; raton.de = raton.a; raton.a = d; raton.k = 1 - raton.k; dir = quiere; mira = dir === 1 ? 1 : dir === 3 ? -1 : mira; }
          if (raton.k >= 1) { raton.de = raton.a; raton.k = 0; llegar(raton.de); }
        }
        l.raton = raton.k < 0.5 ? raton.de : raton.a;
        // Gatos
        const velG = (miedo > 0 ? 2.4 : 3.4 + Math.min(1.6, n * 0.06));
        for (const gt of gatos) {
          if (gt.espera > 0) { gt.espera -= dt; continue; }
          if (gt.de === gt.a) { const s = pasoGato(l, gt.de, gt.previa, n, Math.random, miedo > 0); gt.previa = gt.de; gt.a = s; gt.k = 0; }
          else { gt.k += velG * dt; if (gt.k >= 1) { gt.de = gt.a; gt.k = 0; } }
          const a = pos(gt), b = pos(raton);
          if (Math.hypot(a.x - b.x, a.y - b.y) < tab.l * 0.55) {
            if (miedo > 0) {
              cazados++; const extra = 5 * cazados; fx.numero(a.x, a.y - 20, `¡+${extra}!`, MOSTAZA, 24); fx.estallido(a.x, a.y, MOSTAZA, 14, 1);
              ctx.sonar("combo"); temblor.sacudir(3, 0.15);
              gt.de = gt.a = gt.casa; gt.k = 0; gt.espera = 3; gt.previa = -1;
            } else {
              vidas--; temblor.sacudir(8, 0.4); ctx.vibrar("error"); ctx.sonar("monstruo"); fx.estallido(b.x, b.y, PAPEL, 18, 1.1);
              if (vidas <= 0) { acabar(false); return; }
              colocar(); return;
            }
          }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "laberinto/lg_fondo", 0.5);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, miedo > 0 ? `¡Gatos asustados! ${Math.ceil(miedo)}` : `Quedan ${l.queso.size} migas`, String(total - l.queso.size), "migas", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        const lado = Math.floor(Math.min((ancho - 20) / l.cols, (alto - 96 - 30) / l.filas));
        tab = { x: (ancho - lado * l.cols) / 2, y: 100 + (alto - 96 - 30 - lado * l.filas) / 2, l: lado };
        c.fillStyle = "rgba(45,30,20,0.82)"; c.fillRect(tab.x - 6, tab.y - 6, lado * l.cols + 12, lado * l.filas + 12);
        // Muros de madera: se dibujan los bordes de cada casilla
        c.lineCap = "round";
        for (const [ancho2, color] of [[9, TINTA], [5, "#c28a4e"]] as [number, string][]) {
          c.lineWidth = ancho2; c.strokeStyle = color; c.beginPath();
          for (let i = 0; i < l.cols * l.filas; i++) {
            const x = tab.x + (i % l.cols) * lado, y = tab.y + Math.floor(i / l.cols) * lado, m = l.muros[i];
            if (m & 1) { c.moveTo(x, y); c.lineTo(x + lado, y); }
            if (m & 8) { c.moveTo(x, y); c.lineTo(x, y + lado); }
            if ((m & 2) && i % l.cols === l.cols - 1) { c.moveTo(x + lado, y); c.lineTo(x + lado, y + lado); }
            if ((m & 4) && Math.floor(i / l.cols) === l.filas - 1) { c.moveTo(x, y + lado); c.lineTo(x + lado, y + lado); }
          }
          c.stroke();
        }
        for (const i of l.queso) {
          const p = centro(i);
          if (grandes.has(i)) sprite(c, "laberinto/lg_queso", p.x, p.y + Math.sin(reloj * 4 + i) * 2, lado * 0.8 * (1 + Math.sin(reloj * 6) * 0.06));
          else { c.beginPath(); c.arc(p.x, p.y, lado * 0.09, 0, Math.PI * 2); c.fillStyle = "#f2cc52"; c.fill(); c.lineWidth = 1.2; c.strokeStyle = TINTA; c.stroke(); }
        }
        for (const gt of gatos) {
          const p = pos(gt), asustado = miedo > 0, parpadeo = asustado && miedo < 2 && Math.floor(reloj * 8) % 2 === 0;
          c.save(); if (asustado) c.filter = parpadeo ? "none" : "grayscale(1) brightness(1.4)";
          sprite(c, "laberinto/lg_gato", p.x, p.y - 2 + Math.abs(Math.sin(reloj * 10 + gt.casa)) * -2, lado * 1.05, { espejo: centro(gt.a).x < centro(gt.de).x, alfa: gt.espera > 0 ? 0.5 : 1 });
          c.restore();
          if (asustado) letras(c, "!", p.x + lado * 0.35, p.y - lado * 0.45, 14, PAPEL);
        }
        if (!acabado || ganado) { const p = pos(raton); sprite(c, "laberinto/lg_raton", p.x, p.y - Math.abs(Math.sin(reloj * 14)) * 2, lado * 0.95, { espejo: mira < 0 }); }
        if (pausa > 0 && !acabado) letras(c, "¡Ya!", ancho / 2, alto / 2, 40 + (1 - pausa) * 10, MOSTAZA);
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
          dedo = { x, y };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          const dx = x - dedo.x, dy = y - dedo.y;
          if (Math.hypot(dx, dy) > 22) { quiere = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; dedo = { x, y }; if (dir < 0) dir = quiere; }
        },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${total} migas · ${cazados} gatos espantados`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Te pillaron!", lineas: [`${total - l.queso.size} de ${total} migas`, "Usa los quesos grandes"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
