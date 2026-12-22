// Pesca de Tesoros con el estilo común de los años 30: barca en la superficie, el anzuelo se balancea como un
// péndulo y se lanza con un toque; sube más despacio cuanto más pesa lo que trae (cofres, perlas, peces y botas
// de RunPod), tiempo y objetivo por nivel, burbujas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { BARCO, moverPeces, nivelPesca, puntaAnzuelo, tocaCosa, type Cosa, type Pesca } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarPesca(): void { precargar(["pesca2/pe2_fondo", "pesca2/pe2_mapa", "pesca2/pe2_cofre", "pesca2/pe2_pez", "pesca2/pe2_bota", "pesca2/pe2_perla", "pesca2/pe2_gancho"]); }
const datos = progreso("pp-pesca");
const LARGO_MIN = 40, LARGO_MAX = 560;

export const juegoPesca: DefJuego = {
  id: "pp-pesca", titulo: "Pesca de Tesoros", descripcion: "Toca para lanzar el anzuelo cuando apunte al tesoro. Los cofres valen mucho pero pesan; las botas no valen nada.",
  imagen: "arte/pesca2/pe2_cofre.webp", color: TEAL,
  crear(lienzo, base) {
    precargarPesca();
    return arrancar(lienzo, "pp-pesca", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "pesca2/pe2_mapa", titulo: "Pesca de Tesoros" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, p: Pesca = nivelPesca(1), puntos = 0, tiempo = 45, tFin = 0, ganado = false, acabado = false;
      let ang = 0, angT = 0, largo = LARGO_MIN, estado: "balancea" | "baja" | "sube" = "balancea", carga: Cosa | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, burbujas: { x: number; y: number; v: number }[] = [];

      const empezar = (m: number) => {
        n = m; p = nivelPesca(m); puntos = 0; tiempo = p.tiempo; ganado = false; acabado = false;
        angT = 0; largo = LARGO_MIN; estado = "balancea"; carga = null; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
        burbujas = Array.from({ length: 14 }, () => ({ x: Math.random() * 360, y: 220 + Math.random() * 420, v: 15 + Math.random() * 30 }));
      };
      const estrellas = () => (puntos >= p.objetivo * 1.5 ? 3 : puntos >= p.objetivo * 1.2 ? 2 : 1);
      const acabar = () => {
        if (acabado) return;
        acabado = true; ganado = puntos >= p.objetivo;
        if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(ganado ? "victoria" : "derrota"); if (ganado) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 600);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo -= dt;
        if (tiempo <= 0) { tiempo = 0; acabar(); return; }
        moverPeces(p, dt);
        for (const b of burbujas) { b.y -= b.v * dt; if (b.y < 200) { b.y = 640; b.x = Math.random() * 360; } }
        if (estado === "balancea") { angT += dt * 1.6; ang = Math.sin(angT) * 1.15; }
        else if (estado === "baja") {
          largo += 420 * dt;
          const [x, y] = puntaAnzuelo(ang, largo), c = tocaCosa(p, x, y);
          if (c) { carga = c; c.cogida = true; estado = "sube"; ctx.sonar(c.tipo === "bota" ? "golpe" : "cofre"); ctx.vibrar("suave"); fx.estallido(x, y, "#cfe9ef", 8, 0.6); }
          else if (largo > LARGO_MAX || x < 0 || x > 360 || y > 640) { estado = "sube"; ctx.sonar("toque"); }
        } else {
          largo -= (carga ? 380 / carga.peso : 520) * dt;
          if (carga) { const [x, y] = puntaAnzuelo(ang, largo); carga.x = x; carga.y = y + carga.r * 0.6; }
          if (largo <= LARGO_MIN) {
            largo = LARGO_MIN; estado = "balancea";
            if (carga) {
              puntos += carga.valor;
              fx.numero(BARCO.x, BARCO.y - 30, `+${carga.valor}`, carga.tipo === "bota" ? PAPEL : MOSTAZA, carga.tipo === "cofre" ? 30 : 22);
              if (carga.tipo === "cofre" || carga.tipo === "perla") { fx.estallido(BARCO.x, BARCO.y - 10, MOSTAZA, 16, 1.2); ctx.sonar("moneda"); temblor.sacudir(3, 0.15); }
              else ctx.sonar(carga.tipo === "bota" ? "error" : "moneda");
              p.cosas = p.cosas.filter((q) => q !== carga);
              carga = null;
              if (!p.cosas.some((q) => q.tipo !== "bota")) acabar();
            }
          }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#123a4a"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // El fondo trae la barca pintada: se escala y se coloca para que quede justo donde sale el sedal
        c.fillStyle = "#e9dcc0"; c.fillRect(-200, -200, 760, 260);
        if (!sprite(c, "pesca2/pe2_fondo", 184, 411, 768)) { c.fillStyle = "#2f8f83"; c.fillRect(0, 160, 360, 480); }
        for (const b of burbujas) { c.beginPath(); c.arc(b.x + Math.sin(reloj * 2 + b.y) * 3, b.y, 3, 0, Math.PI * 2); c.strokeStyle = "rgba(220,240,245,0.6)"; c.lineWidth = 1.5; c.stroke(); }
        // Cosas del fondo
        for (const o of p.cosas) {
          if (o === carga) continue;
          const bote = o.tipo === "pez" ? Math.sin(reloj * 4 + o.x) * 3 : 0;
          if (o.tipo === "perla") { const gr = c.createRadialGradient(o.x, o.y, 2, o.x, o.y, o.r * 2); gr.addColorStop(0, `rgba(255,250,220,${0.4 + Math.sin(reloj * 3 + o.y) * 0.2})`); gr.addColorStop(1, "rgba(255,250,220,0)"); c.fillStyle = gr; c.beginPath(); c.arc(o.x, o.y, o.r * 2, 0, Math.PI * 2); c.fill(); }
          sprite(c, `pesca2/pe2_${o.tipo}`, o.x, o.y + bote, o.r * 2.6, { espejo: o.tipo === "pez" && o.vx < 0 });
        }
        // Sedal y anzuelo
        const [hx, hy] = puntaAnzuelo(ang, largo);
        c.beginPath(); c.moveTo(BARCO.x, BARCO.y); c.lineTo(hx, hy); c.strokeStyle = "rgba(29,20,16,0.85)"; c.lineWidth = 2; c.stroke();
        if (carga) sprite(c, `pesca2/pe2_${carga.tipo}`, carga.x, carga.y, carga.r * 2.6);
        sprite(c, "pesca2/pe2_gancho", hx, hy, 30, { giro: -ang });
        // Guía de puntería mientras se balancea
        if (estado === "balancea") { c.setLineDash([4, 8]); c.beginPath(); c.moveTo(hx, hy); const [gx, gy] = puntaAnzuelo(ang, 260); c.lineTo(gx, gy); c.strokeStyle = "rgba(255,246,200,0.45)"; c.lineWidth = 2; c.stroke(); c.setLineDash([]); }
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Objetivo ${p.objetivo}`, String(puntos), "tesoro", { txt: `⏱ ${Math.ceil(tiempo)}`, color: tiempo < 10 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, puntos / p.objetivo), puntos >= p.objetivo ? "#7a9a3a" : MOSTAZA);
        if (puntos === 0 && estado === "balancea") letras(c, "Toca para lanzar", ancho / 2, alto - 40, 16, PAPEL);
        fx.dibujar(c, dt);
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
          if (estado === "balancea" && !acabado) { estado = "baja"; ctx.sonar("tajo"); }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(modo === "fin" ? 0 : dt);
          if (modo === "fin") {
            tFin += dt; fx.dibujar(c, dt);
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${puntos} de tesoro (objetivo ${p.objetivo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "Se acabó el tiempo", lineas: [`${puntos} de ${p.objetivo}`, "Los cofres hondos valen más"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void TINTA;
