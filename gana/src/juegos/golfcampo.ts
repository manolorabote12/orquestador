// Golf de Campo con el estilo común de los años 30: hoyo visto de lado con colinas, búnker de arena, agua y la
// bandera (RunPod); arrastra hacia atrás desde la bola para golpear (dirección y fuerza, con el inicio de la
// curva a la vista). Botes, rodadura, penalización en el agua, par por hoyo y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { ANCHO_G, R_BOLA, enTramo, nivelGolf, pasoGolf, sueloGolf, type Bola, type Hoyo } from "./lote18-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarGolfCampo(): void { precargar(["golfcampo/gf_fondo", "golfcampo/gf_mapa", "golfcampo/gf_bandera"]); }
const datos = progreso("pp-golfcampo");
const MAX_GOLPES = 6;

export const juegoGolfCampo: DefJuego = {
  id: "pp-golfcampo", titulo: "Golf de Campo", descripcion: "Arrastra hacia atrás desde la bola para golpear. Evita el agua y la arena y métela en el hoyo en los menos golpes posibles.",
  imagen: "arte/golfcampo/gf_bandera.webp", color: "#5f8a2a",
  crear(lienzo, base) {
    precargarGolfCampo();
    return arrancar(lienzo, "pp-golfcampo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "golfcampo/gf_mapa", titulo: "Golf de Campo" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, h: Hoyo = nivelGolf(1), b: Bola = { x: 20, y: 0, vx: 0, vy: 0, quieta: true }, golpes = 0, ultimo = { x: 20 }, apunta: { ang: number; pot: number; izq: boolean } | null = null, dedo: { x: number; y: number } | null = null;
      let tFin = 0, ganado = false, acabado = false, acum = 0, estela: { x: number; y: number }[] = [], fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const colocar = (x: number) => { b = { x, y: sueloGolf(h, x) - R_BOLA, vx: 0, vy: 0, quieta: true }; estela = []; };
      const empezar = (m: number) => { n = m; h = nivelGolf(m); golpes = 0; colocar(20); ultimo = { x: 20 }; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => (golpes <= h.par - 1 ? 3 : golpes <= h.par ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 800);
      };

      const actualizar = (dt: number) => {
        if (acabado || b.quieta) return;
        acum += dt;
        while (acum >= 1 / 120) {
          acum -= 1 / 120;
          const r = pasoGolf(h, b, 1 / 120);
          if (r === "hoyo") { b.quieta = true; ctx.sonar("combo"); fx.estallido(h.hoyo, sueloGolf(h, h.hoyo), MOSTAZA, 24, 1.2); fx.numero(h.hoyo, sueloGolf(h, h.hoyo) - 60, golpes === 1 ? "¡Hoyo en uno!" : golpes < h.par ? "¡Birdie!" : golpes === h.par ? "¡Par!" : "¡Dentro!", MOSTAZA, 26); acabar(true); return; }
          if (r === "agua" || r === "fuera") { golpes++; ctx.sonar(r === "agua" ? "cristal" : "error"); temblor.sacudir(4, 0.2); fx.numero(b.x, b.y - 30, r === "agua" ? "¡Al agua! +1" : "¡Fuera! +1", ROJO, 18); if (r === "agua") fx.estallido(b.x, b.y, "#8fc6d8", 14, 0.8); colocar(ultimo.x); if (golpes >= MAX_GOLPES) acabar(false); return; }
        }
        if (Math.random() < 0.5) { estela.push({ x: b.x, y: b.y }); if (estela.length > 30) estela.shift(); }
        if (b.quieta) { ultimo = { x: b.x }; if (golpes >= MAX_GOLPES) acabar(false); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#cfe6ec"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "golfcampo/gf_fondo", 180, 300, 700);
        // Terreno
        c.beginPath(); c.moveTo(-10, 700); for (let x = 0; x <= ANCHO_G; x += 3) c.lineTo(x, h.suelo[x]); c.lineTo(370, 700); c.closePath(); c.fillStyle = "#6f9a48"; c.fill();
        c.lineWidth = 3; c.strokeStyle = TINTA; c.beginPath(); for (let x = 0; x <= ANCHO_G; x += 3) (x ? c.lineTo(x, h.suelo[x]) : c.moveTo(x, h.suelo[x])); c.stroke();
        for (let x = 0; x <= ANCHO_G; x += 18) { c.fillStyle = "rgba(29,60,20,0.25)"; c.fillRect(x, h.suelo[x] + 12, 10, 3); }
        c.fillStyle = "#84b85a"; for (let x = h.hoyo - 30; x <= h.hoyo + 30; x += 3) c.fillRect(x, h.suelo[x] + 1, 3, 5); // green
        for (const [a, z] of h.arena) { c.fillStyle = "#e6cf8a"; c.beginPath(); c.moveTo(a, h.suelo[a]); for (let x = a; x <= z; x += 2) c.lineTo(x, h.suelo[x] + 10); c.lineTo(z, h.suelo[z]); c.fill(); }
        for (const [a, z] of h.agua) { c.fillStyle = "#3f7fa0"; c.fillRect(a, h.suelo[a] - 2, z - a, 30); c.strokeStyle = "rgba(255,255,255,0.6)"; c.lineWidth = 2; for (let x = a + 4; x < z - 4; x += 10) { c.beginPath(); c.arc(x + Math.sin(reloj * 2 + x) * 2, h.suelo[a] + 6, 3, 0.2, Math.PI - 0.2); c.stroke(); } }
        // Hoyo y bandera
        const yh = sueloGolf(h, h.hoyo); c.fillStyle = TINTA; c.beginPath(); c.ellipse(h.hoyo, yh + 1, 7, 3, 0, 0, Math.PI * 2); c.fill();
        sprite(c, "golfcampo/gf_bandera", h.hoyo + 6, yh - 34, 72, { giro: Math.sin(reloj * 2) * 0.03 });
        // Tee
        c.fillStyle = PAPEL; c.fillRect(18, sueloGolf(h, 20) - 2, 4, 6);
        // Estela, puntería y bola
        estela.forEach((p, k) => { c.beginPath(); c.arc(p.x, p.y, 2, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${k / estela.length * 0.6})`; c.fill(); });
        if (apunta && b.quieta) {
          let x = b.x, y = b.y, vx = Math.cos(apunta.ang) * apunta.pot * (apunta.izq ? -1 : 1), vy = -Math.sin(apunta.ang) * apunta.pot;
          for (let k = 0; k < 28; k++) { vy += 600 / 60; x += vx / 60; y += vy / 60; if (k % 3 === 0) { c.beginPath(); c.arc(x, y, 5 - k * 0.09, 0, Math.PI * 2); c.fillStyle = `rgba(201,62,42,${0.95 - k / 40})`; c.fill(); c.lineWidth = 1.5; c.strokeStyle = PAPEL; c.stroke(); } }
        }
        if (!(acabado && ganado)) { c.beginPath(); c.arc(b.x, b.y, R_BOLA + 1, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Par ${h.par}${enTramo(h.arena, b.x) && b.quieta ? " · en la arena" : ""}`, String(golpes), "golpes", { txt: `máx. ${MAX_GOLPES}`, color: MOSTAZA });
        if (!golpes && !apunta) letras(c, "Arrastra hacia atrás desde la bola", ancho / 2, alto - 30, 15, PAPEL);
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
          if (b.quieta && !acabado) dedo = { x: mundo.x(x), y: mundo.y(y) };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          const dx = dedo.x - mundo.x(x), dy = dedo.y - mundo.y(y), L = Math.hypot(dx, dy);
          apunta = L < 10 ? null : { ang: Math.max(0.05, Math.min(1.45, Math.atan2(-dy, Math.max(1, Math.abs(dx))))), pot: Math.min(540, 60 + L * 2.8), izq: dx < 0 };
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (dedo && apunta && b.quieta) {
            ultimo = { x: b.x }; b.vx = Math.cos(apunta.ang) * apunta.pot * (apunta.izq ? -1 : 1); b.vy = -Math.sin(apunta.ang) * apunta.pot; b.quieta = false; golpes++; estela = [];
            ctx.sonar("golpe"); ctx.vibrar("suave"); fx.estallido(b.x, b.y, "#6f9a48", 6, 0.4);
          }
          dedo = null; apunta = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${golpes} ${golpes === 1 ? "golpe" : "golpes"} (par ${h.par})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Demasiados golpes!", lineas: ["Golpes suaves cerca del green"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void panel;
