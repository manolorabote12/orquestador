// Bolos con el estilo común de los años 30: bolera, pista de tablones, bolos y bola dibujados en RunPod,
// desliza para tirar (si curvas el trazo, la bola hace efecto), plenos y semiplenos con fiesta y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { PISTA, bolosIniciales, nivelBolos, pasoBolos, puntuarCuadros, tirar, type Bola, type Tirada } from "./lote7-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarBolos(): void { precargar(["bolos/bo_fondo", "bolos/bo_mapa", "bolos/bo_bolo", "bolos/bo_bola"]); }
const datos = progreso("pp-bolos");

export const juegoBolos: DefJuego = {
  id: "pp-bolos", titulo: "Bolos", descripcion: "Desliza hacia arriba para lanzar la bola; curva el trazo para darle efecto. Suma los puntos del nivel en 3 tiradas.",
  imagen: "arte/bolos/bo_bolo.webp", color: "#4f6fa8",
  crear(lienzo, base) {
    precargarBolos();
    return arrancar(lienzo, "pp-bolos", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "bolos/bo_mapa", titulo: "Bolos" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, nv = nivelBolos(1), cuadros: number[][] = [[]], bolos: Bola[] = bolosIniciales(), tr: Tirada | null = null, tFin = 0, ganado = false, acabado = false;
      let trazo: { x: number; y: number; t: number }[] = [], giroBola = 0, barrer = 0, aviso = "", tAviso = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; nv = nivelBolos(k); cuadros = [[]]; bolos = bolosIniciales(); tr = null; ganado = false; acabado = false; trazo = []; barrer = 0;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const total = () => puntuarCuadros(cuadros.filter((x) => x.length));
      const avisar = (t: string) => { aviso = t; tAviso = 1.4; };

      const lanzar = () => {
        if (trazo.length < 3 || tr || acabado || barrer > 0) return;
        const a = trazo[0], z = trazo[trazo.length - 1], dt = Math.max(0.05, z.t - a.t), dy = z.y - a.y, dx = z.x - a.x;
        if (dy > -40) return;
        const vel = Math.min(900, Math.max(380, (-dy / dt) * 0.9));
        const mitad = trazo[Math.floor(trazo.length / 2)];
        // Efecto: cuánto se sale el trazo de la línea recta (por la mitad)
        const desvio = (mitad.x - (a.x + z.x) / 2);
        const x = Math.max(PISTA.x + 16, Math.min(PISTA.x + PISTA.w - 16, a.x));
        tr = tirar(bolos, x, (dx / -dy) * vel * 0.6, -vel, Math.max(-3, Math.min(3, -desvio * 0.12)));
        ctx.sonar("motor"); ctx.vibrar("suave");
      };

      const finTirada = () => {
        const caidos = tr!.caidos.size, cuadro = cuadros[cuadros.length - 1];
        cuadro.push(caidos);
        const primera = cuadro.length === 1;
        if (primera && caidos === 10) { avisar("¡PLENO!"); ctx.sonar("combo"); temblor.sacudir(10, 0.4); for (let k = 0; k < 40; k++) fx.estallido(180, 160, [ROJO, MOSTAZA, TEAL][k % 3], 1, 1.8); }
        else if (!primera && cuadro[0] + caidos === 10) { avisar("¡Semipleno!"); ctx.sonar("combo"); fx.estallido(180, 160, MOSTAZA, 30, 1.4); }
        else if (caidos === 0) { avisar(tr!.bola.fuera ? "¡Al canal!" : "¡Ninguno!"); ctx.sonar("error"); }
        else { avisar(`${caidos} ${caidos === 1 ? "bolo" : "bolos"}`); ctx.sonar("moneda"); }
        const caidosIds = tr!.caidos;
        tr = null;
        const cuadroAcabado = cuadro.length === 2 || cuadro[0] === 10;
        barrer = 1.1;
        setTimeout(() => {
          if (cuadroAcabado) {
            if (cuadros.length >= nv.tiradas) { terminar(); return; }
            cuadros.push([]); bolos = bolosIniciales();
          } else bolos = bolos.filter((p) => !caidosIds.has(p.id)).map((p) => ({ ...bolosIniciales().find((q) => q.id === p.id)! }));
        }, 1000);
      };

      const terminar = () => {
        acabado = true;
        if (total() >= nv.objetivo) {
          ganado = true;
          const est = total() >= nv.objetivo * 1.5 ? 3 : total() >= nv.objetivo * 1.2 ? 2 : 1;
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 400);
        } else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 400);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (tr) {
          const r = pasoBolos(tr, Math.min(dt, 1 / 30));
          if (r.golpes) { ctx.sonar("choque"); temblor.sacudir(Math.min(6, 1 + r.golpes), 0.1); }
          giroBola += Math.hypot(tr.bola.vx, tr.bola.vy) * dt * 0.05;
          if (r.fin) finTirada();
        }
        if (barrer > 0) barrer -= dt;
        fondoPintado(c, ancho, alto, "bolos/bo_fondo", 0.55);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Pista de tablones con canales y flechas de puntería
        c.fillStyle = TINTA; c.fillRect(PISTA.x - 22, PISTA.y0 - 10, PISTA.w + 44, PISTA.y1 - PISTA.y0 + 60);
        c.fillStyle = "#5a4a3a"; c.fillRect(PISTA.x - 18, PISTA.y0 - 6, 16, PISTA.y1 - PISTA.y0 + 52); c.fillRect(PISTA.x + PISTA.w + 2, PISTA.y0 - 6, 16, PISTA.y1 - PISTA.y0 + 52);
        for (let k = 0; k < 10; k++) { c.fillStyle = k % 2 ? "#e2b878" : "#d9ab6a"; c.fillRect(PISTA.x + (k * PISTA.w) / 10, PISTA.y0, PISTA.w / 10, PISTA.y1 - PISTA.y0 + 40); }
        c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(PISTA.x + 10, PISTA.y0, 14, PISTA.y1 - PISTA.y0 + 40);
        for (let k = 1; k <= 5; k++) { const x = PISTA.x + (k * PISTA.w) / 6, y = 400; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x - 5, y + 4); c.lineTo(x + 5, y + 4); c.closePath(); c.fillStyle = ROJO; c.fill(); }
        c.fillStyle = ROJO; c.fillRect(PISTA.x, 540, PISTA.w, 3);
        // Bolos (de atrás hacia delante); los que caen se inclinan y giran
        const todos = [...bolos].sort((a, b) => a.y - b.y);
        for (const p of todos) {
          if (p.fuera) continue;
          const v = Math.hypot(p.vx, p.vy), cae = tr?.caidos.has(p.id) ?? false;
          const giro = cae ? Math.atan2(p.vx, -p.vy) * 0.6 + reloj * (v > 30 ? 6 : 0) : 0;
          const alfa = barrer > 0 && !tr && cae ? Math.max(0, barrer) : 1;
          c.beginPath(); c.ellipse(p.x, p.y + 4, 9, 4, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.25)"; c.fill();
          if (!sprite(c, "bolos/bo_bolo", p.x, p.y - 16, 40, { giro, alfa })) { c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); }
        }
        // Bola
        if (tr && !tr.bola.fuera) sprite(c, "bolos/bo_bola", tr.bola.x, tr.bola.y, 32, { giro: giroBola });
        else if (tr) sprite(c, "bolos/bo_bola", tr.bola.x < 180 ? PISTA.x - 10 : PISTA.x + PISTA.w + 10, tr.bola.y, 22, { giro: giroBola });
        else if (!acabado && barrer <= 0) {
          const x = trazo.length ? Math.max(PISTA.x + 16, Math.min(PISTA.x + PISTA.w - 16, trazo[0].x)) : 180;
          sprite(c, "bolos/bo_bola", x, 575 + Math.sin(reloj * 3) * 2, 32);
          if (trazo.length > 1) { c.strokeStyle = "rgba(243,227,195,0.7)"; c.lineWidth = 4; c.setLineDash([6, 6]); c.beginPath(); trazo.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); c.setLineDash([]); }
        }
        if (tAviso > 0) { tAviso -= dt; const k = Math.min(1, tAviso * 2); c.globalAlpha = k; letras(c, aviso, 180, 250, aviso.startsWith("¡PLENO") ? 44 : 30, aviso.startsWith("¡") ? MOSTAZA : PAPEL); c.globalAlpha = 1; }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Suma ${nv.objetivo} en ${nv.tiradas} cuadros`, String(total()), "puntos", { txt: `Cuadro ${Math.min(cuadros.length, nv.tiradas)}/${nv.tiradas}`, color: MOSTAZA });
        // Marcador de cuadros
        const mw = (ancho - 40) / nv.tiradas;
        for (let k = 0; k < nv.tiradas; k++) {
          const cu = cuadros[k] ?? [], x = 20 + k * mw;
          panel(c, x + 2, 90, mw - 4, 28, PAPEL, 6);
          const txt = cu[0] === 10 ? "X" : cu.length === 2 && cu[0] + cu[1] === 10 ? `${cu[0]} /` : cu.map(String).join(" ");
          letras(c, txt, x + mw / 2, 105, 14, TINTA, "center", false);
        }
        if (!trazo.length && !tr && !acabado && cuadros.flat().length === 0) letras(c, "Desliza hacia arriba para lanzar", ancho / 2, alto - 24, 15, PAPEL);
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
          if (!tr && !acabado && barrer <= 0) trazo = [{ x: mundo.x(x), y: mundo.y(y), t: reloj }];
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (trazo.length) trazo.push({ x: mundo.x(x), y: mundo.y(y), t: reloj }); },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          lanzar(); trazo = [];
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const est = total() >= nv.objetivo * 1.5 ? 3 : total() >= nv.objetivo * 1.2 ? 2 : 1;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: est, lineas: [`${total()} puntos (pedía ${nv.objetivo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Casi!", lineas: [`${total()} de ${nv.objetivo} puntos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
