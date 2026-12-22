// Empuja Cajas (Sokoban) con el estilo común de los años 30: almacén del puerto, mozo oso y cajas de RunPod,
// desliza para andar (o toca una casilla en línea), las cajas en su sitio se iluminan, deshacer y reiniciar,
// niveles siempre resolubles y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { moverSokoban, nivelSokoban, sokobanResuelto, type Sokoban } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCajas(): void { precargar(["cajas/ec_fondo", "cajas/ec_mapa", "cajas/ec_caja", "cajas/ec_mozo"]); }
const datos = progreso("pp-cajas");

export const juegoCajas: DefJuego = {
  id: "pp-cajas", titulo: "Empuja Cajas", descripcion: "Desliza para mover al mozo y empuja cada caja a su marca. Las cajas no se pueden arrastrar: ¡piensa antes de empujar!",
  imagen: "arte/cajas/ec_caja.webp", color: "#a8743f",
  crear(lienzo, base) {
    precargarCajas();
    return arrancar(lienzo, "pp-cajas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cajas/ec_mapa", titulo: "Empuja Cajas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, s: Sokoban = nivelSokoban(1), inicio: Sokoban = s, movs = 0, empujes = 0, tFin = 0, ganado = false;
      let historia: { cajas: number[]; jugador: number }[] = [], dibujo = { jx: 0, jy: 0, cajas: [] as { x: number; y: number }[] }, mira = 2, enMeta = new Set<number>(), golpe = 0;
      let dedo: { x: number; y: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const copiar = (x: Sokoban): Sokoban => ({ ...x, cajas: [...x.cajas] });
      const empezar = (m: number) => {
        n = m; inicio = nivelSokoban(m); s = copiar(inicio); movs = 0; empujes = 0; ganado = false; historia = []; mira = 2;
        dibujo = { jx: s.jugador % s.cols, jy: Math.floor(s.jugador / s.cols), cajas: s.cajas.map((c) => ({ x: c % s.cols, y: Math.floor(c / s.cols) })) };
        enMeta = new Set(); fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const par = () => Math.round(inicio.tirones * 2.2 + 8);
      const estrellas = () => (movs <= par() ? 3 : movs <= par() * 1.7 ? 2 : 1);
      const centro = (i: number) => ({ x: tab.x + (i % s.cols) * tab.l + tab.l / 2, y: tab.y + Math.floor(i / s.cols) * tab.l + tab.l / 2 });

      const andar = (dir: number) => {
        if (ganado) return;
        const antes = { cajas: [...s.cajas], jugador: s.jugador };
        const r = moverSokoban(s, dir);
        mira = dir;
        if (r === "choca") { golpe = 0.2; ctx.sonar("golpe"); temblor.sacudir(2, 0.08); return; }
        historia.push(antes); movs++;
        if (r === "empuja") {
          empujes++; ctx.sonar("motor"); ctx.vibrar("suave");
          const ahora = new Set(s.cajas.filter((c) => s.metas.includes(c)));
          for (const c of ahora) if (!enMeta.has(c)) { const p = centro(c); fx.estallido(p.x, p.y, MOSTAZA, 12, 0.9); ctx.sonar("moneda"); }
          enMeta = ahora;
        } else ctx.sonar("toque");
        if (sokobanResuelto(s)) {
          ganado = true;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 800);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "cajas/ec_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `${s.cajas.length} ${s.cajas.length === 1 ? "caja" : "cajas"} · ★★★ en ${par()}`, String(movs), "pasos", { txt: `${enMeta.size}/${s.cajas.length}`, color: MOSTAZA });
        const zonaAlto = alto - 96 - 92;
        const l = Math.floor(Math.min((ancho - 20) / s.cols, zonaAlto / s.filas));
        tab = { x: (ancho - l * s.cols) / 2, y: 96 + (zonaAlto - l * s.filas) / 2, l };
        // Suelo de tablones, muros de ladrillo oscuro y marcas pintadas
        for (let i = 0; i < s.cols * s.filas; i++) {
          const x = tab.x + (i % s.cols) * l, y = tab.y + Math.floor(i / s.cols) * l;
          if (s.muro[i]) {
            c.fillStyle = "#4a3020"; c.fillRect(x, y, l, l);
            c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(x, y + l / 2); c.lineTo(x + l, y + l / 2); c.moveTo(x + l / 2, y); c.lineTo(x + l / 2, y + l / 2); c.moveTo(x + l / 4, y + l / 2); c.lineTo(x + l / 4, y + l); c.moveTo(x + (3 * l) / 4, y + l / 2); c.lineTo(x + (3 * l) / 4, y + l); c.stroke();
            c.fillStyle = "rgba(255,255,255,0.08)"; c.fillRect(x, y, l, 3);
          } else {
            c.fillStyle = (Math.floor(i / s.cols) % 2) ? "#c99a62" : "#d2a66d"; c.fillRect(x, y, l, l);
            c.strokeStyle = "rgba(90,58,34,0.35)"; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, l - 1, l - 1);
          }
          if (s.metas.includes(i)) {
            const p = centro(i), pul = 1 + Math.sin(reloj * 3) * 0.06;
            c.beginPath(); c.arc(p.x, p.y, l * 0.3 * pul, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = ROJO; c.stroke();
            c.beginPath(); c.moveTo(p.x - l * 0.16, p.y - l * 0.16); c.lineTo(p.x + l * 0.16, p.y + l * 0.16); c.moveTo(p.x + l * 0.16, p.y - l * 0.16); c.lineTo(p.x - l * 0.16, p.y + l * 0.16); c.stroke();
          }
        }
        // Las cajas y el mozo se deslizan suave a su casilla
        const k = Math.min(1, dt * 16);
        s.cajas.forEach((cj, q) => {
          const d = (dibujo.cajas[q] ??= { x: cj % s.cols, y: Math.floor(cj / s.cols) });
          d.x += (cj % s.cols - d.x) * k; d.y += (Math.floor(cj / s.cols) - d.y) * k;
          const x = tab.x + d.x * l + l / 2, y = tab.y + d.y * l + l / 2, ok = s.metas.includes(cj);
          if (ok) { c.fillStyle = `rgba(122,154,58,${0.45 + Math.sin(reloj * 4) * 0.15})`; c.fillRect(x - l / 2 + 2, y - l / 2 + 2, l - 4, l - 4); }
          if (!sprite(c, "cajas/ec_caja", x, y, l * 0.98)) { c.fillStyle = "#a8743f"; c.fillRect(x - l * 0.42, y - l * 0.42, l * 0.84, l * 0.84); }
          if (ok) letras(c, "✓", x + l * 0.3, y - l * 0.3, l * 0.35, "#7a9a3a");
        });
        dibujo.jx += (s.jugador % s.cols - dibujo.jx) * k; dibujo.jy += (Math.floor(s.jugador / s.cols) - dibujo.jy) * k;
        golpe = Math.max(0, golpe - dt);
        const jx = tab.x + dibujo.jx * l + l / 2, jy = tab.y + dibujo.jy * l + l / 2, bote = Math.abs(Math.sin(reloj * 6)) * l * 0.04;
        c.beginPath(); c.ellipse(jx, jy + l * 0.38, l * 0.3, l * 0.1, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.3)"; c.fill();
        if (!sprite(c, "cajas/ec_mozo", jx, jy - bote, l * 1.05, { espejo: mira === 3, estirar: golpe > 0 ? 0.9 : 1 })) { c.beginPath(); c.arc(jx, jy, l * 0.35, 0, Math.PI * 2); c.fillStyle = TEAL; c.fill(); }
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "deshacer", txt: "Deshacer", activo: historia.length > 0 }, { id: "reiniciar", txt: "Empezar", activo: movs > 0 }], 100));
        if (movs === 0) letras(c, "Desliza para andar", ancho / 2, tab.y + l * s.filas + 18, 15, PAPEL);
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
          if (dentro(x, y, zonas.deshacer)) { const h = historia.pop(); if (h) { s.cajas = h.cajas; s.jugador = h.jugador; movs++; enMeta = new Set(s.cajas.filter((q) => s.metas.includes(q))); ctx.sonar("cartas"); } return; }
          if (dentro(x, y, zonas.reiniciar)) { const m = n; empezar(m); return; }
          dedo = { x, y };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          const dx = x - dedo.x, dy = y - dedo.y;
          if (Math.hypot(dx, dy) > 26) { andar(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); dedo = { x, y }; } // deslizar y seguir: varios pasos
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (dedo && Math.hypot(x - dedo.x, y - dedo.y) < 10) {
            // Toque en una casilla en línea con el mozo: anda hacia ella paso a paso
            const ci = Math.floor((x - tab.x) / tab.l), f = Math.floor((y - tab.y) / tab.l), jx = s.jugador % s.cols, jy = Math.floor(s.jugador / s.cols);
            if (ci === jx && f !== jy) andar(f > jy ? 2 : 0); else if (f === jy && ci !== jx) andar(ci > jx ? 1 : 3);
          }
          dedo = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${movs} pasos y ${empujes} empujones`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
