// Cruza el Camino con el estilo común de los años 30: una gallina cruza la granja carril a carril, carreteras con
// coches y camiones y ríos con troncos (RunPod), desliza o toca para saltar, la cámara la sigue, trigo para
// picotear por el camino y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { FILA_C, estadoCruza, moverCarriles, nivelCruza, type Carril } from "./lote11-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarCruza(): void { precargar(["cruza/cz_mapa", "cruza/cz_gallina", "cruza/cz_coche", "cruza/cz_camion", "cruza/cz_tronco"]); }
const datos = progreso("pp-cruza");
const COLUMNA = 40;

export const juegoCruza: DefJuego = {
  id: "pp-cruza", titulo: "Cruza el Camino", descripcion: "Toca para avanzar y desliza a los lados. Esquiva los coches y salta de tronco en tronco hasta el otro lado de la granja.",
  imagen: "arte/cruza/cz_gallina.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarCruza();
    return arrancar(lienzo, "pp-cruza", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cruza/cz_mapa", titulo: "Cruza el Camino" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, cs: Carril[] = [], fila = 0, gx = 180, dibX = 180, dibF = 0, salto = 0, cam = 0, vidas = 3, tiempo = 0, tFin = 0, ganado = false, acabado = false, invencible = 0, mira = 0;
      let trigo = new Set<string>(), granos = 0, dedo: { x: number; y: number; t: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => {
        n = m; cs = nivelCruza(m); fila = 0; gx = 180; dibX = 180; dibF = 0; salto = 0; cam = 0; vidas = 3; tiempo = 0; ganado = false; acabado = false; invencible = 0; granos = 0; mira = 0;
        trigo = new Set(); cs.forEach((c, f) => { if (c.tipo === "hierba" && f > 0 && f < cs.length - 1) trigo.add(`${f}:${60 + Math.floor(((f * 7919) % 7)) * 40}`); });
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const yFila = (f: number) => 560 - f * FILA_C;
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, cam + 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };
      const morir = (agua: boolean) => {
        vidas--; invencible = 1.6; temblor.sacudir(7, 0.3); ctx.vibrar("error");
        fx.estallido(gx, yFila(fila), agua ? "#8fc6d8" : PAPEL, 18, 1.1);
        ctx.sonar(agua ? "cristal" : "choque");
        if (vidas <= 0) { acabar(false); return; }
        // Vuelve a la última hierba
        while (fila > 0 && cs[fila].tipo !== "hierba") fila--;
        gx = Math.max(20, Math.min(340, Math.round((gx - 20) / COLUMNA) * COLUMNA + 20)); dibF = fila;
      };
      const saltar = (df: number, dx: number) => {
        if (acabado || salto > 0) return;
        const nf = Math.max(0, Math.min(cs.length - 1, fila + df)), nx = Math.max(20, Math.min(340, gx + dx * COLUMNA));
        if (nf === fila && nx === gx) return;
        fila = nf; gx = nx; salto = 1; mira = dx ? (dx > 0 ? 1 : -1) : 0;
        ctx.sonar("toque");
        const k = `${fila}:${Math.round(gx)}`;
        if (trigo.has(k)) { trigo.delete(k); granos++; fx.numero(gx, yFila(fila) - 20, "+1", MOSTAZA, 20); ctx.sonar("moneda"); }
        if (fila === cs.length - 1) acabar(true);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo += dt;
        moverCarriles(cs, dt);
        salto = Math.max(0, salto - dt * 7);
        invencible = Math.max(0, invencible - dt);
        dibF += (fila - dibF) * Math.min(1, dt * 16);
        const c = cs[fila], est = estadoCruza(c, gx);
        if (est === "tronco" && salto === 0) { gx += c.vel * dt; if (gx < 6 || gx > 354) { if (!invencible) morir(true); else gx = Math.max(6, Math.min(354, gx)); } }
        if (salto === 0 && est === "muere" && !invencible) morir(c.tipo === "rio");
        dibX += (gx - dibX) * Math.min(1, dt * 18);
        cam += (Math.min(0, yFila(fila) - 420) - cam) * Math.min(1, dt * 5);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#6f9a48"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        c.translate(0, -cam);
        cs.forEach((cr, f) => {
          const y = yFila(f) - FILA_C / 2;
          if (y - cam > 700 || y - cam < -60) return;
          if (cr.tipo === "hierba") {
            c.fillStyle = f % 2 ? "#7fae52" : "#76a54a"; c.fillRect(-40, y, 440, FILA_C);
            for (let x = 8; x < 360; x += 26) { c.fillStyle = "rgba(40,70,20,0.35)"; c.fillRect(x + ((f * 13) % 11), y + 10 + ((x * 7) % 25), 3, 7); }
            if (f === cs.length - 1) { c.fillStyle = "#c9a15a"; c.fillRect(-40, y, 440, FILA_C); letras(c, "¡GRANERO!", 180, y + FILA_C / 2, 22, ROJO); }
          } else if (cr.tipo === "carretera") {
            c.fillStyle = "#5b5450"; c.fillRect(-40, y, 440, FILA_C);
            c.fillStyle = "rgba(242,227,194,0.6)"; for (let x = 0; x < 360; x += 40) c.fillRect(x + 8, y + FILA_C - 2, 22, 3);
          } else {
            c.fillStyle = "#3f7fa0"; c.fillRect(-40, y, 440, FILA_C);
            c.strokeStyle = "rgba(255,255,255,0.25)"; c.lineWidth = 2;
            for (let x = 0; x < 360; x += 50) { const xx = (x + reloj * cr.vel * 0.3) % 400 - 20; c.beginPath(); c.arc(xx, y + FILA_C / 2, 8, 0.2, Math.PI - 0.2); c.stroke(); }
          }
          for (const o of cr.cosas) {
            const cx = o.x + o.w / 2, cy = y + FILA_C / 2, izq = cr.vel < 0;
            if (cr.tipo === "rio") sprite(c, "cruza/cz_tronco", cx, cy, o.w * 1.08, { estirar: 1 });
            else if (o.w > 80) sprite(c, "cruza/cz_camion", cx, cy - 4, Math.min(o.w * 1.1, 104), { espejo: izq });
            else sprite(c, "cruza/cz_coche", cx, cy - 3, o.w * 1.2, { espejo: izq });
          }
          for (const k of trigo) { const [tf, tx] = k.split(":").map(Number); if (tf === f) { const b = Math.sin(reloj * 3 + tx) * 2; c.fillStyle = MOSTAZA; c.strokeStyle = TINTA; c.lineWidth = 1.5; for (let q = -1; q <= 1; q++) { c.beginPath(); c.ellipse(tx + q * 5, y + FILA_C / 2 - 4 + b, 3, 7, q * 0.3, 0, Math.PI * 2); c.fill(); c.stroke(); } } }
        });
        // Gallina: salto con altura y aplastado al caer
        const gy = yFila(dibF) - Math.sin(salto * Math.PI) * 16, parpadeo = invencible > 0 && Math.floor(reloj * 12) % 2 === 0;
        if (!acabado || ganado) {
          c.beginPath(); c.ellipse(dibX, yFila(dibF) + 12, 14, 5, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.25)"; c.fill();
          if (!parpadeo) sprite(c, "cruza/cz_gallina", dibX, gy - 6, 50, { espejo: mira < 0, estirar: salto > 0 ? 1.12 : 1 });
        }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${cs.length - 1} carriles`, `${Math.max(0, fila)}`, "avance", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        if (fila === 0 && tiempo < 4) letras(c, "Toca para avanzar · desliza a los lados", ancho / 2, alto - 34, 15, PAPEL);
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
          dedo = { x, y, t: reloj };
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (!dedo || modo !== "juego") return;
          const dx = x - dedo.x, dy = y - dedo.y; dedo = null;
          if (Math.hypot(dx, dy) < 18) saltar(1, 0);
          else if (Math.abs(dx) > Math.abs(dy)) saltar(0, dx > 0 ? 1 : -1);
          else saltar(dy < 0 ? 1 : -1, 0);
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${granos} de trigo · ${Math.round(tiempo)} s`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Plaf!", lineas: ["Espera el hueco y salta"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
