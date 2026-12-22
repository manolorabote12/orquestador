// Penaltis con el estilo común de los años 30: estadio, portero bulldog original y balón dibujados en RunPod,
// desliza hacia la portería (donde termina el dedo es donde va el balón; más rápido, más fuerte), el portero se
// estira, poste, parada o golazo, 5 tiros por nivel y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { nivelPenaltis, resolverPenalti, semilla, type Penalti } from "./lote8-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, arte, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPenaltis(): void { precargar(["penaltis/pe_fondo", "penaltis/pe_mapa", "penaltis/pe_portero", "penaltis/pe_balon"]); }
const datos = progreso("pp-penaltis");
/** Portería en el mundo (se ajusta al dibujo del estadio al instalar el arte). */
export const PORTERIA = { x0: 136, x1: 302, y0: 218, y1: 298 }; // medido sobre pe_fondo dibujado en el mundo
const CX = (PORTERIA.x0 + PORTERIA.x1) / 2, BALON0 = { x: 205, y: 560 };

export const juegoPenaltis: DefJuego = {
  id: "pp-penaltis", titulo: "Penaltis", descripcion: "Desliza hacia la portería: donde acaba tu dedo va el balón. Engaña al portero y marca los goles del nivel en 5 tiros.",
  imagen: "arte/penaltis/pe_portero.webp", color: "#3f7f4a",
  crear(lienzo, base) {
    precargarPenaltis();
    return arrancar(lienzo, "pp-penaltis", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "penaltis/pe_mapa", titulo: "Penaltis" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Penalti = nivelPenaltis(1), historial: string[] = [], tFin = 0, ganado = false, acabado = false, az = semilla(1);
      let vuelo: { tx: number; ty: number; t: number; res: string; salto: number; alto: number; curva: number } | null = null;
      let trazo: { x: number; y: number; t: number }[] = [], aviso = "", tAviso = 0, red = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; p = nivelPenaltis(k); historial = []; ganado = false; acabado = false; az = semilla(k * 41 + Date.now() % 997); vuelo = null; trazo = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (p.goles >= 5 ? 3 : p.goles > p.objetivo ? 2 : 1);
      const aPorteria = (x: number, y: number) => ({ px: ((x - PORTERIA.x0) / (PORTERIA.x1 - PORTERIA.x0)) * 2 - 1, py: (PORTERIA.y1 - y) / (PORTERIA.y1 - PORTERIA.y0) });
      const deAPorteria = (px: number, py: number) => ({ x: PORTERIA.x0 + ((px + 1) / 2) * (PORTERIA.x1 - PORTERIA.x0), y: PORTERIA.y1 - py * (PORTERIA.y1 - PORTERIA.y0) });

      const chutar = () => {
        if (trazo.length < 2 || vuelo || acabado) return;
        const z = trazo[trazo.length - 1], a = trazo.find((q) => q.t >= z.t - 0.2) ?? trazo[0];
        if (a.y - z.y < 60) return;
        const fuerza = Math.min(1, Math.hypot(z.x - a.x, z.y - a.y) / Math.max(0.05, z.t - a.t) / 2200);
        // Prolonga el gesto hasta la altura de la portería
        const k = (PORTERIA.y1 - 40 - a.y) / (z.y - a.y), tx = a.x + (z.x - a.x) * Math.max(1, k), ty = Math.min(z.y, PORTERIA.y1 - 10) - (fuerza > 0.8 ? 30 : 0);
        const { px, py } = aPorteria(tx, ty);
        const mitad = trazo[Math.floor(trazo.length / 2)], curva = (mitad.x - (a.x + z.x) / 2) * 0.8;
        const r = resolverPenalti(p, px, py, fuerza, az);
        vuelo = { tx, ty, t: 0, res: r.res, salto: r.salto, alto: r.alto, curva };
        ctx.sonar("golpe"); ctx.vibrar("suave");
      };

      const resolver = () => {
        const v = vuelo!; vuelo = null; p.tiros--;
        historial.push(v.res);
        if (v.res === "gol") { p.goles++; aviso = "¡GOOOL!"; red = 1; ctx.sonar("combo"); ctx.vibrar("exito"); temblor.sacudir(8, 0.3); for (let k = 0; k < 30; k++) fx.estallido(v.tx, v.ty, [ROJO, MOSTAZA, TEAL][k % 3], 1, 1.6); }
        else if (v.res === "parada") { aviso = "¡Parada!"; ctx.sonar("error"); temblor.sacudir(5, 0.2); }
        else if (v.res === "poste") { aviso = "¡Al poste!"; ctx.sonar("golpe"); temblor.sacudir(6, 0.2); }
        else { aviso = "¡Fuera!"; ctx.sonar("error"); }
        tAviso = 1.3;
        const quedan = p.tiros, faltan = p.objetivo - p.goles;
        if (faltan > quedan || quedan === 0) setTimeout(terminar, 1200); // si ya no llegas, o se acabaron los tiros
      };
      const terminar = () => {
        if (acabado) return;
        acabado = true; ganado = p.goles >= p.objetivo;
        if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 300); }
        else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 300);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        red = Math.max(0, red - dt * 2);
        fondoPintado(c, ancho, alto, "penaltis/pe_fondo", 0.35);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // El estadio va dentro del mundo para que su portería coincida siempre con la del juego
        const est = arte("penaltis/pe_fondo");
        if (est) { const k = 640 / est.naturalHeight, w = est.naturalWidth * k; c.drawImage(est, (360 - w) / 2, 0, w, 640); }
        // Red que se hincha con el gol
        if (red > 0) { c.fillStyle = `rgba(255,255,255,${red * 0.25})`; c.fillRect(PORTERIA.x0, PORTERIA.y0, PORTERIA.x1 - PORTERIA.x0, PORTERIA.y1 - PORTERIA.y0); }
        // Portero: espera moviéndose de lado a lado; al chutar se estira hacia su lado
        let kx = CX + Math.sin(reloj * 2) * 12, ky = PORTERIA.y1 - 30, giro = 0;
        if (vuelo) { const k = Math.min(1, vuelo.t * 2.2), d = deAPorteria(vuelo.salto, vuelo.alto); kx = CX + (d.x - CX) * k; ky = PORTERIA.y1 - 30 - (PORTERIA.y1 - 30 - d.y) * k * 0.8; giro = vuelo.salto * 1.2 * k; }
        sprite(c, "penaltis/pe_portero", kx, ky, 70, { giro });
        // Balón: vuela hacia el punto con una curva y se hace pequeño
        if (vuelo) {
          vuelo.t += dt / 0.55;
          const k = Math.min(1, vuelo.t), x = BALON0.x + (vuelo.tx - BALON0.x) * k + Math.sin(k * Math.PI) * vuelo.curva, y = BALON0.y + (vuelo.ty - BALON0.y) * k - Math.sin(k * Math.PI) * 50;
          sprite(c, "penaltis/pe_balon", x, y, 46 - 26 * k, { giro: k * 12 });
          if (k >= 1) resolver();
        } else if (!acabado) {
          c.beginPath(); c.ellipse(BALON0.x, BALON0.y + 18, 20, 6, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.3)"; c.fill();
          sprite(c, "penaltis/pe_balon", BALON0.x, BALON0.y, 46);
          if (trazo.length > 1) { c.strokeStyle = "rgba(251,246,234,0.8)"; c.lineWidth = 4; c.setLineDash([6, 6]); c.beginPath(); trazo.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); c.setLineDash([]); }
        }
        if (tAviso > 0) { tAviso -= dt; const a = Math.min(1, tAviso * 2); c.globalAlpha = a; letras(c, aviso, 180, 440, aviso === "¡GOOOL!" ? 48 + (1 - a) * 12 : 34, aviso === "¡GOOOL!" ? MOSTAZA : PAPEL); c.globalAlpha = 1; }
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Marca ${p.objetivo} de 5`, `${p.goles}`, "goles");
        // Marcador de tiros: ● gol, ✕ fallo, ○ por tirar
        historial.concat(Array(Math.max(0, 5 - historial.length)).fill("")).forEach((h, i) => letras(c, h === "gol" ? "●" : h ? "✕" : "○", ancho / 2 - 50 + i * 25, 104, 18, h === "gol" ? MOSTAZA : h ? ROJO : PAPEL));
        if (!historial.length && !vuelo && !trazo.length) letras(c, "Desliza hacia la portería", ancho / 2, alto - 24, 16, PAPEL);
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
          if (!vuelo && !acabado) trazo = [{ x: mundo.x(x), y: mundo.y(y), t: reloj }];
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (trazo.length) trazo.push({ x: mundo.x(x), y: mundo.y(y), t: reloj }); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; } chutar(); trazo = []; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${p.goles} goles de ${5 - p.tiros} tiros`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Casi!", lineas: [`${p.goles} goles; hacían falta ${p.objetivo}`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
