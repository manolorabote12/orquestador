// Cadena de Canicas con el estilo común de los años 30: patio de mosaicos visto desde arriba; una cadena de canicas
// avanza por un surco hacia el agujero. El cañón (RunPod) dispara canicas: tres o más iguales juntas se rompen y,
// si al cerrarse el hueco se juntan otras tres, hay combo. La cadena retrocede con cada combo; si llega al agujero
// se pierde. Canica siguiente a la vista y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { R_CANICA, SEP, caminoCadena, largoCamino, nivelCadena, puntoCadena, quitarGrupos, tiradorCadena, type P } from "./lote19-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarCadena(): void { precargar(["cadena/zm_fondo", "cadena/zm_mapa", "cadena/zm_canon"]); }
const datos = progreso("pp-cadena");
const COLORES = [ROJO, MOSTAZA, TEAL, "#8e5bb5", "#5f8a2a"];

export const juegoCadena: DefJuego = {
  id: "pp-cadena", titulo: "Cadena de Canicas", descripcion: "Apunta y dispara canicas a la cadena. Junta tres o más del mismo color para romperlas antes de que lleguen al agujero.",
  imagen: "arte/cadena/zm_canon.webp", color: "#c97b3a",
  crear(lienzo, base) {
    precargarCadena();
    return arrancar(lienzo, "pp-cadena", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cadena/zm_mapa", titulo: "Cadena de Canicas" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, camino: P[] = [], acc: number[] = [], L = 1, bolas: number[] = [], pos: number[] = [], cabeza = 0, vel = 20, colores = 3, total = 0;
      let tirador: P = { x: 180, y: 560 }, ang = -Math.PI / 2, actual = 0, siguiente = 0, tiro: { x: number; y: number; vx: number; vy: number; c: number } | null = null, puntos = 0;
      let tFin = 0, ganado = false, acabado = false, retroceso = 0, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const presentes = () => [...new Set(bolas)];
      const nuevoColor = () => { const p = presentes(); return p.length ? p[Math.floor(Math.random() * p.length)] : 0; };
      const empezar = (m: number) => {
        n = m; camino = caminoCadena(m); acc = largoCamino(camino); L = acc[acc.length - 1]; tirador = tiradorCadena(m);
        const nv = nivelCadena(m); bolas = nv.bolas; colores = nv.colores; vel = nv.vel; void colores; total = bolas.length; cabeza = 0; pos = bolas.map((_, i) => -i * SEP); retroceso = 0;
        actual = nuevoColor(); siguiente = nuevoColor(); tiro = null; puntos = 0; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (cabeza < L * 0.5 ? 3 : cabeza < L * 0.8 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        else { temblor.sacudir(8, 0.4); ctx.vibrar("error"); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };
      const sObjetivo = (i: number) => cabeza - i * SEP;

      const actualizar = (dt: number) => {
        if (acabado) return;
        // Al principio entra deprisa; luego a su ritmo, más lenta mientras dura el retroceso de un combo
        const rapido = cabeza < L * 0.15 ? 4 : 1;
        if (retroceso > 0) { const r = Math.min(retroceso, 160 * dt); cabeza -= r; retroceso -= r; } else cabeza += vel * rapido * dt;
        for (let i = 0; i < pos.length; i++) pos[i] += (sObjetivo(i) - pos[i]) * Math.min(1, dt * 10);
        if (bolas.length && cabeza >= L) { acabar(false); return; }
        if (tiro) {
          tiro.x += tiro.vx * dt; tiro.y += tiro.vy * dt;
          if (tiro.x < -20 || tiro.x > 380 || tiro.y < 60 || tiro.y > 660) { tiro = null; return; }
          for (let i = 0; i < bolas.length; i++) {
            if (pos[i] < 0) continue;
            const p = puntoCadena(camino, acc, pos[i]);
            if (Math.hypot(p.x - tiro.x, p.y - tiro.y) > SEP - 2) continue;
            // Se mete delante o detrás de la bola tocada, según de qué lado venga
            const delante = i > 0 ? puntoCadena(camino, acc, pos[i - 1]) : puntoCadena(camino, acc, pos[i] + SEP), k = Math.hypot(delante.x - tiro.x, delante.y - tiro.y) < SEP ? i : i + 1;
            bolas.splice(k, 0, tiro.c); pos.splice(k, 0, k > 0 ? pos[k - 1] - SEP / 2 : pos[0] + SEP / 2);
            if (k === 0) cabeza += SEP;
            ctx.sonar("toque");
            const combos = quitarGrupos(bolas, k);
            if (combos.length) {
              // Se quitan también las posiciones dibujadas (el hueco se cierra solo)
              const quitadas = combos.reduce((s, c) => s + c, 0), q = puntoCadena(camino, acc, sObjetivo(k));
              pos.splice(Math.max(0, Math.min(k, pos.length - quitadas)), quitadas);
              while (pos.length > bolas.length) pos.pop();
              combos.forEach((c, j) => { puntos += c * 10 * (j + 1); setTimeout(() => { fx.estallido(q.x, q.y, COLORES[tiro?.c ?? 0], 10 + c * 3, 1); ctx.sonar(j ? "combo" : "explosion"); }, j * 180); });
              if (combos.length > 1) { fx.numero(q.x, q.y - 30, `¡Combo x${combos.length}!`, MOSTAZA, 24); temblor.sacudir(4, 0.2); }
              retroceso += 30 * combos.length + (combos.length > 1 ? 40 : 0); ctx.vibrar("suave");
              if (!bolas.length) { fx.numero(180, 300, "¡Limpio!", MOSTAZA, 30); acabar(true); }
            }
            tiro = null;
            if (!presentes().includes(actual)) actual = nuevoColor();
            if (!presentes().includes(siguiente)) siguiente = nuevoColor();
            return;
          }
        }
      };

      const canica = (c: CanvasRenderingContext2D, x: number, y: number, col: number, r = R_CANICA) => {
        c.beginPath(); c.arc(x + 2, y + 3, r, 0, Math.PI * 2); c.fillStyle = "rgba(0,0,0,0.3)"; c.fill();
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = COLORES[col]; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.6)"; c.fill();
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#e6cfa0"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "cadena/zm_fondo", 180, 320, 700, { alfa: 0.9 });
        // Surco
        c.lineCap = "round"; c.lineJoin = "round";
        for (const [w, col] of [[SEP + 10, "rgba(29,20,16,0.55)"], [SEP + 4, "#b08a5a"], [SEP - 6, "#9a744a"]] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); camino.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }
        // Agujero final (late si la cadena se acerca)
        const fin = camino[camino.length - 1], peligro = Math.max(0, (cabeza / L - 0.7) / 0.3);
        c.beginPath(); c.arc(fin.x, fin.y, 22 + peligro * Math.sin(reloj * 12) * 3, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill(); c.lineWidth = 5; c.strokeStyle = peligro > 0 ? ROJO : MOSTAZA; c.stroke();
        for (let i = bolas.length - 1; i >= 0; i--) if (pos[i] >= 0) { const p = puntoCadena(camino, acc, pos[i]); canica(c, p.x, p.y, bolas[i]); }
        // Cañón
        if (tiro) canica(c, tiro.x, tiro.y, tiro.c);
        c.save(); c.translate(tirador.x, tirador.y); c.rotate(ang + Math.PI / 2); sprite(c, "cadena/zm_canon", 0, 0, 74); c.restore();
        if (!tiro) canica(c, tirador.x + Math.cos(ang) * 30, tirador.y + Math.sin(ang) * 30, actual, R_CANICA);
        canica(c, tirador.x, tirador.y, siguiente, 8);
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Quedan ${bolas.length} canicas`, String(puntos), "puntos", { txt: peligro > 0 ? "¡Cuidado!" : `${Math.round(Math.min(1, cabeza / L) * 100)} %`, color: peligro > 0 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 8, (total - bolas.length) / total, MOSTAZA);
        if (!puntos && !tiro) letras(c, "Toca donde quieras disparar", ancho / 2, alto - 30, 15, TINTA);
      };

      const apuntar = (x: number, y: number) => { ang = Math.atan2(mundo.y(y) - tirador.y, mundo.x(x) - tirador.x); };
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
          apuntar(x, y);
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (modo === "juego") apuntar(x, y); },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (modo !== "juego" || acabado || tiro) return;
          // Tocar justo el cañón intercambia la canica actual con la siguiente
          if (Math.hypot(mundo.x(x) - tirador.x, mundo.y(y) - tirador.y) < 30) { [actual, siguiente] = [siguiente, actual]; ctx.sonar("cartas"); return; }
          apuntar(x, y);
          tiro = { x: tirador.x + Math.cos(ang) * 30, y: tirador.y + Math.sin(ang) * 30, vx: Math.cos(ang) * 720, vy: Math.sin(ang) * 720, c: actual };
          actual = siguiente; siguiente = nuevoColor(); ctx.sonar("tajo");
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${total} canicas rotas · ${puntos} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Al agujero!", lineas: [`Quedaban ${bolas.length} canicas`, "Toca el cañón para cambiar de canica"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void PAPEL;
