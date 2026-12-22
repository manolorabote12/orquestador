// Bombas con el estilo común de los años 30: un minero (RunPod) en un prado lleno de pilares de piedra y cajas;
// pon bombas para abrir camino y atrapar a los bichos (RunPod) en la explosión en cruz. Poderes escondidos en las
// cajas (más alcance o más bombas), explosiones en cadena, cruceta y botón de bomba, y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { explosion, nivelBombas, pasoBicho, salidaBombas, type Arena } from "./lote19-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarBombas(): void { precargar(["bombas/bm_fondo", "bombas/bm_mapa", "bombas/bm_muro", "bombas/bm_bomba", "bombas/bm_heroe", "bombas/bm_bicho", "cajas/ec_caja"]); }
const datos = progreso("pp-bombas");
interface Bomba { i: number; t: number }
interface Bicho { i: number; de: number; k: number; previa: number; vivo: boolean; espera: number }

export const juegoBombas: DefJuego = {
  id: "pp-bombas", titulo: "Bombas", descripcion: "Muévete con la cruceta y pon bombas para romper cajas y atrapar a todos los bichos. ¡No te quedes en la cruz de la explosión!",
  imagen: "arte/bombas/bm_bomba.webp", color: TINTA,
  crear(lienzo, base) {
    precargarBombas();
    return arrancar(lienzo, "pp-bombas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "bombas/bm_mapa", titulo: "Bombas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, a: Arena = nivelBombas(1), yo = 0, yoDe = 0, yoK = 1, dir = -1, alcance = 2, maxBombas = 1, bombas: Bomba[] = [], fuego = new Map<number, number>(), bichos: Bicho[] = [];
      let tFin = 0, ganado = false, acabado = false, mira = 1, tiempo = 0, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 };

      const empezar = (m: number) => {
        n = m; a = nivelBombas(m); yo = salidaBombas(a); yoDe = yo; yoK = 1; dir = -1; alcance = 2; maxBombas = 1; bombas = []; fuego = new Map(); tiempo = 0;
        bichos = a.bichos.map((i, k) => ({ i, de: i, k: 1, previa: -1, vivo: true, espera: 1 + k * 0.3 }));
        ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (tiempo < 60 ? 3 : tiempo < 120 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % a.cols + 0.5) * tab.l, y: tab.y + (Math.floor(i / a.cols) + 0.5) * tab.l });
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        else { temblor.sacudir(8, 0.4); ctx.vibrar("error"); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };
      const ocupadaBomba = (i: number) => bombas.some((b) => b.i === i);
      const estallar = (b: Bomba) => {
        bombas = bombas.filter((q) => q !== b);
        const celdas = explosion(a, b.i, alcance);
        ctx.sonar("explosion"); temblor.sacudir(5, 0.25);
        for (const j of celdas) {
          fuego.set(j, 0.5);
          const p = centro(j); fx.estallido(p.x, p.y, Math.random() < 0.5 ? MOSTAZA : ROJO, 3, 0.6);
          if (a.t[j] === 2) { a.t[j] = 0; fx.humo(p.x, p.y, 3); }
          const otra = bombas.find((q) => q.i === j); if (otra) otra.t = Math.min(otra.t, 0.08); // en cadena
        }
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo += dt;
        // Movimiento del minero casilla a casilla
        if (yoK < 1) { yoK = Math.min(1, yoK + dt * 6.5); }
        else if (dir >= 0) {
          const j = yo + [-a.cols, 1, a.cols, -1][dir];
          if (a.t[j] === 0 && !ocupadaBomba(j)) { yoDe = yo; yo = j; yoK = 0; if (dir === 1) mira = 1; if (dir === 3) mira = -1; }
        }
        // Poderes al pisarlos (las cajas rotas los dejan a la vista)
        const pw = a.poderes.get(yo); if (pw && a.t[yo] === 0 && yoK >= 0.5) { a.poderes.delete(yo); if (pw === "fuego") alcance++; else maxBombas++; ctx.sonar("subir"); const p = centro(yo); fx.numero(p.x, p.y - 20, pw === "fuego" ? "¡Más alcance!" : "¡Otra bomba!", MOSTAZA, 18); }
        for (const b of [...bombas]) { b.t -= dt; if (b.t <= 0) estallar(b); }
        for (const [j, t] of fuego) { if (t - dt <= 0) fuego.delete(j); else fuego.set(j, t - dt); }
        if (fuego.has(yo)) { const p = centro(yo); fx.estallido(p.x, p.y, TINTA, 16, 1); acabar(false); return; }
        const ocupadas = new Set(bombas.map((b) => b.i));
        for (const bi of bichos) {
          if (!bi.vivo) continue;
          if (fuego.has(bi.i)) { bi.vivo = false; const p = centro(bi.i); fx.estallido(p.x, p.y, "#8e5bb5", 14, 1); fx.numero(p.x, p.y - 20, "¡Zas!", MOSTAZA, 20); ctx.sonar("combo"); continue; }
          if (bi.espera > 0) { bi.espera -= dt; continue; }
          bi.k = Math.min(1, bi.k + dt * (1.6 + Math.min(1.6, n * 0.08)));
          if (bi.k >= 1) { const sig = pasoBicho(a, bi.i, bi.previa, ocupadas, Math.random, yo, n > 5); bi.previa = bi.i; bi.de = bi.i; bi.i = sig; bi.k = sig === bi.de ? 1 : 0; if (sig === bi.de) bi.espera = 0.3; }
          if (bi.i === yo || (bi.de === yo && bi.k < 0.5)) { acabar(false); return; }
        }
        if (bichos.every((b) => !b.vivo)) acabar(true);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        fondoPintado(c, ancho, alto, "bombas/bm_fondo", 0.2);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `Alcance ${alcance} · ${maxBombas} ${maxBombas === 1 ? "bomba" : "bombas"}`, String(bichos.filter((b) => b.vivo).length), "bichos", { txt: `⏱ ${Math.floor(tiempo)}`, color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 10) / a.cols, (alto - 96 - 170) / a.filas));
        tab = { x: (ancho - l * a.cols) / 2, y: 100 + (alto - 96 - 170 - l * a.filas) / 2, l };
        c.fillStyle = "rgba(111,154,72,0.85)"; c.fillRect(tab.x, tab.y, l * a.cols, l * a.filas);
        for (let i = 0; i < a.t.length; i++) {
          const p = centro(i);
          if ((i % a.cols + Math.floor(i / a.cols)) % 2) { c.fillStyle = "rgba(0,0,0,0.05)"; c.fillRect(p.x - l / 2, p.y - l / 2, l, l); }
          const pw = a.poderes.get(i);
          if (pw && a.t[i] === 0) { c.beginPath(); c.arc(p.x, p.y, l * 0.32 + Math.sin(reloj * 6) * 1.5, 0, Math.PI * 2); c.fillStyle = pw === "fuego" ? ROJO : TEAL; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); letras(c, pw === "fuego" ? "✹" : "+1", p.x, p.y + 1, l * 0.36, PAPEL); }
          if (a.t[i] === 1) sprite(c, "bombas/bm_muro", p.x, p.y, l * 1.02);
          else if (a.t[i] === 2) sprite(c, "cajas/ec_caja", p.x, p.y, l * 0.98);
          const f = fuego.get(i); if (f) { c.fillStyle = `rgba(255,${150 + f * 200},60,${f * 1.6})`; c.beginPath(); c.arc(p.x, p.y, l * (0.45 + (0.5 - f) * 0.3), 0, Math.PI * 2); c.fill(); }
        }
        for (const b of bombas) { const p = centro(b.i), lat = 1 + Math.sin(reloj * (b.t < 0.8 ? 30 : 10)) * 0.08; sprite(c, "bombas/bm_bomba", p.x, p.y, l * 0.9 * lat); }
        for (const bi of bichos) if (bi.vivo) { const a0 = centro(bi.de), b0 = centro(bi.i), p = { x: a0.x + (b0.x - a0.x) * bi.k, y: a0.y + (b0.y - a0.y) * bi.k }; sprite(c, "bombas/bm_bicho", p.x, p.y - Math.abs(Math.sin(reloj * 8 + bi.i)) * 3, l * 0.95, { estirar: 1 + Math.sin(reloj * 6 + bi.i) * 0.06 }); }
        if (!(acabado && !ganado)) { const a0 = centro(yoDe), b0 = centro(yo), p = { x: a0.x + (b0.x - a0.x) * yoK, y: a0.y + (b0.y - a0.y) * yoK }; sprite(c, "bombas/bm_heroe", p.x, p.y - 3 - (yoK < 1 ? Math.sin(yoK * Math.PI) * 3 : 0), l * 1.05, { espejo: mira < 0 }); }
        // Cruceta y botón de bomba
        const cx = 90, cy = alto - 80, t = 40;
        for (const [d, dx, dy, s] of [[0, 0, -1, "▲"], [1, 1, 0, "▶"], [2, 0, 1, "▼"], [3, -1, 0, "◀"]] as [number, number, number, string][]) {
          const x = cx + dx * t - t / 2, y = cy + dy * t - t / 2; zonas["d" + d] = { x: x - 6, y: y - 6, w: t + 12, h: t + 12 };
          panel(c, x, y, t, t, dir === d ? MOSTAZA : PAPEL, 10); letras(c, s, x + t / 2, y + t / 2 + 1, 18, TINTA);
        }
        zonas.bomba = { x: ancho - 130, y: alto - 130, w: 110, h: 110 };
        c.beginPath(); c.arc(ancho - 75, alto - 75, 50, 0, Math.PI * 2); c.fillStyle = bombas.length < maxBombas ? ROJO : "#9a9488"; c.fill(); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
        sprite(c, "bombas/bm_bomba", ancho - 75, alto - 78, 56);
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      const direccion = (x: number, y: number) => { for (let d = 0; d < 4; d++) if (dentro(x, y, zonas["d" + d])) return d; return -1; };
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
          if (acabado) return;
          if (dentro(x, y, zonas.bomba)) {
            const i = yoK >= 0.5 ? yo : yoDe;
            if (bombas.length < maxBombas && !ocupadaBomba(i)) { bombas.push({ i, t: 2.2 }); ctx.sonar("golpe"); ctx.vibrar("suave"); } else ctx.sonar("error");
            return;
          }
          const d = direccion(x, y); if (d >= 0) dir = d;
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (dir >= 0) { const d = direccion(x, y); if (d >= 0) dir = d; } },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } if (direccion(x, y) >= 0 || dir >= 0) dir = -1; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Todos los bichos en ${Math.floor(tiempo)} s`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Pum!", lineas: ["Pon la bomba y escóndete tras una esquina"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
