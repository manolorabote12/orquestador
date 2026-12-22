// Torre Espiral con el estilo común de los años 30: una bola bota por una torre de pisos de madera; arrastra a los
// lados para girar la torre y que caiga por los huecos, evitando los tramos rojos con pinchos. Si atraviesa tres pisos
// seguidos se vuelve bola de fuego y rompe el siguiente. Cámara que baja, astillas, combos y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ANCHO_TRAMO, SEP_PISO, TRAMOS, nivelEspiral, tramoEn, type Piso } from "./lote15-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarEspiral(): void { precargar(["espiral/te_fondo", "espiral/te_mapa"]); }
const datos = progreso("pp-espiral");
const COLORES = ["#c97b3a", "#2f8f83", "#8e5bb5", "#3f5f97", "#7a9a3a"];

export const juegoEspiral: DefJuego = {
  id: "pp-espiral", titulo: "Torre Espiral", descripcion: "Arrastra a los lados para girar la torre y que la bola caiga por los huecos. ¡Cuidado con los tramos rojos!",
  imagen: "arte/dulce/dz_estrella.webp", color: "#c97b3a",
  crear(lienzo, base) {
    precargarEspiral();
    return arrancar(lienzo, "pp-espiral", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "espiral/te_mapa", titulo: "Torre Espiral" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, pisos: Piso[] = [], by = 150, vy = 0, giro = 0, cam = 0, racha = 0, pasados = 0, puntos = 0, dedo: number | null = null, aplasta = 0, empezado = false;
      let tFin = 0, ganado = false, acabado = false, fuego = 0, astillas: { x: number; y: number; vx: number; vy: number; c: string; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; pisos = nivelEspiral(m); by = 150; vy = 0; giro = 0; cam = 0; racha = 0; pasados = 0; puntos = 0; empezado = false; ganado = false; acabado = false; fuego = 0; astillas = []; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (puntos >= pisos.length * 3 ? 3 : puntos >= pisos.length * 1.8 ? 2 : 1);
      const fondo = () => pisos[pisos.length - 1].y + SEP_PISO;
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        else { temblor.sacudir(8, 0.35); ctx.vibrar("error"); fx.estallido(180, by, ROJO, 20, 1.2); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, cam + 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, bien ? 500 : 900);
      };
      const romper = (p: Piso) => {
        p.roto = true; temblor.sacudir(5, 0.2); ctx.sonar("explosion"); ctx.vibrar("suave");
        for (let k = 0; k < 18; k++) astillas.push({ x: 180 + (Math.random() - 0.5) * 300, y: p.y, vx: (Math.random() - 0.5) * 400, vy: -150 - Math.random() * 250, c: COLORES[pisos.indexOf(p) % COLORES.length], t: 1.2 });
      };

      const actualizar = (dt: number) => {
        if (acabado || !empezado) return;
        const antes = by;
        vy = Math.min(900, vy + 1500 * dt); by += vy * dt; aplasta = Math.max(0, aplasta - dt * 5); fuego = Math.max(0, fuego - dt);
        for (const p of pisos) {
          if (p.roto || !(antes < p.y - 12 && by >= p.y - 12)) continue;
          const t = tramoEn(p, giro);
          if (t === 0) { racha++; pasados++; puntos += racha; ctx.sonar(racha >= 3 ? "combo" : "toque"); fx.numero(180, p.y - 30, `+${racha}`, MOSTAZA, 16 + Math.min(10, racha * 2)); p.roto = true; if (racha >= 3) fuego = 0.6; continue; }
          if (racha >= 3) { romper(p); pasados++; puntos += racha; racha = 0; continue; }
          if (t === 2) { acabar(false); return; }
          by = p.y - 12; vy = -560; aplasta = 1; racha = 0; ctx.sonar("golpe"); fx.estallido(180, p.y - 6, PAPEL, 4, 0.4);
        }
        if (by > fondo() - 12) { by = fondo() - 12; acabar(true); }
        cam += (Math.max(cam, by - 250) - cam) * Math.min(1, dt * 8);
        for (const a of astillas) { a.x += a.vx * dt; a.y += a.vy * dt; a.vy += 900 * dt; a.t -= dt; }
        astillas = astillas.filter((a) => a.t > 0);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 40));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#cfe6ec"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "espiral/te_fondo", 180, 320, 700);
        c.save(); c.translate(0, -cam);
        // Columna central de la torre (con rayas que giran con la torre)
        c.fillStyle = "#e6cfa0"; c.fillRect(150, cam - 20, 60, 700); c.strokeStyle = TINTA; c.lineWidth = 3; c.strokeRect(150, cam - 20, 60, 700);
        for (let y = Math.floor(cam / 40) * 40; y < cam + 680; y += 40) { const off = ((giro * 0.3) % 20 + 20) % 20; c.strokeStyle = "rgba(29,20,16,0.2)"; c.lineWidth = 2; c.beginPath(); c.moveTo(150 + off, y); c.lineTo(150 + off + 20, y + 40); c.stroke(); }
        for (const p of pisos) {
          if (p.roto || p.y < cam - 30 || p.y > cam + 680) continue;
          const col = COLORES[pisos.indexOf(p) % COLORES.length], total = TRAMOS * ANCHO_TRAMO;
          for (let k = -1; k <= 1; k++) for (let q = 0; q < TRAMOS; q++) {
            const x = ((giro % total) + total) % total + q * ANCHO_TRAMO + k * total - total, t = p.tramos[q];
            if (x > 380 || x + ANCHO_TRAMO < -20 || t === 0) continue;
            c.fillStyle = TINTA; c.fillRect(x, p.y - 12, ANCHO_TRAMO + 1, 24);
            c.fillStyle = t === 2 ? ROJO : col; c.fillRect(x + 1, p.y - 10, ANCHO_TRAMO - 1, 20);
            c.fillStyle = "rgba(255,255,255,0.2)"; c.fillRect(x + 1, p.y - 10, ANCHO_TRAMO - 1, 5);
            if (t === 2) { c.fillStyle = TINTA; for (let s = 0; s < 4; s++) { c.beginPath(); c.moveTo(x + 4 + s * 14, p.y - 10); c.lineTo(x + 11 + s * 14, p.y - 20); c.lineTo(x + 18 + s * 14, p.y - 10); c.fill(); } }
          }
        }
        // Meta abajo
        { const y = fondo(); c.fillStyle = MOSTAZA; c.fillRect(0, y, 360, 30); for (let x = 0; x < 360; x += 24) { c.fillStyle = (x / 24) % 2 ? PAPEL : TINTA; c.fillRect(x, y, 12, 8); } letras(c, "¡META!", 180, y + 50, 26, MOSTAZA); }
        for (const a of astillas) { c.save(); c.translate(a.x, a.y); c.rotate(a.t * 8); c.fillStyle = a.c; c.fillRect(-8, -4, 16, 8); c.strokeStyle = TINTA; c.lineWidth = 1.5; c.strokeRect(-8, -4, 16, 8); c.restore(); }
        if (!acabado || ganado) {
          if (fuego > 0 || racha >= 3) { for (let k = 0; k < 3; k++) fx.estallido(180 + (Math.random() - 0.5) * 10, by - 10, Math.random() < 0.5 ? MOSTAZA : ROJO, 1, 0.3); }
          c.save(); c.translate(180, by - 12); c.scale(1 + aplasta * 0.25, 1 - aplasta * 0.25);
          c.beginPath(); c.arc(0, 0, 12, 0, Math.PI * 2); c.fillStyle = racha >= 3 ? "#ff8a3a" : ROJO; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          c.beginPath(); c.arc(-4, -4, 3.5, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.7)"; c.fill();
          c.restore();
        }
        fx.dibujar(c, dt);
        c.restore();
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${pisos.length} pisos`, String(puntos), "puntos", { txt: racha >= 3 ? "¡FUEGO!" : `${pasados}/${pisos.length}`, color: racha >= 3 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 8, pasados / pisos.length, MOSTAZA);
        if (!empezado) letras(c, "Arrastra a los lados para girar", ancho / 2, alto - 40, 16, TINTA);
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
          dedo = x; empezado = true;
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (dedo !== null && !acabado) { giro += (x - dedo) * 1.1; dedo = x; } },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${puntos} puntos · ${pisos.length} pisos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Pinchazo!", lineas: [`Bajaste ${pasados} de ${pisos.length} pisos`, "Tres huecos seguidos = bola de fuego"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
