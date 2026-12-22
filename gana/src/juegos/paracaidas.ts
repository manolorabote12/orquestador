// Paracaídas con el estilo común de los años 30: un zorro (RunPod) baja colgado de su paracaídas; arrastra a los
// lados para guiarlo por los aros y esquivar los cuervos (RunPod). Rachas de viento, nubes que pasan, aterrizaje
// en la diana con bonus, vidas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { nivelParacaidas, type Salto } from "./lote17-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarParacaidas(): void { precargar(["paracaidas/pr_fondo", "paracaidas/pr_mapa", "paracaidas/pr_paraca", "paracaidas/pr_pajaro"]); }
const datos = progreso("pp-paracaidas");

export const juegoParacaidas: DefJuego = {
  id: "pp-paracaidas", titulo: "Paracaídas", descripcion: "Arrastra a los lados para guiar al zorro por los aros y esquivar los cuervos. ¡Aterriza en la diana!",
  imagen: "arte/paracaidas/pr_paraca.webp", color: "#8fc6d8",
  crear(lienzo, base) {
    precargarParacaidas();
    return arrancar(lienzo, "pp-paracaidas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "paracaidas/pr_mapa", titulo: "Paracaídas" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, s: Salto = nivelParacaidas(1), x = 180, objetivoX = 180, y = 0, vidas = 3, aros = 0, invencible = 0, viento = 0, tViento = 0, tFin = 0, ganado = false, acabado = false, diana = 0;
      let nubes: { x: number; y: number; t: number }[] = [], fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, dedo = false;

      const empezar = (m: number) => { n = m; s = nivelParacaidas(m); x = 180; objetivoX = 180; y = 0; vidas = 3; aros = 0; invencible = 0; viento = 0; tViento = 2; diana = 0; ganado = false; acabado = false; nubes = Array.from({ length: 8 }, (_, k) => ({ x: Math.random() * 360, y: k * 300, t: 60 + Math.random() * 60 })); fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => { const f = (aros + diana * 2) / (s.aros.length + 2); return f > 0.8 ? 3 : f > 0.5 ? 2 : 1; };
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, y - 100, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 800);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tViento -= dt; if (tViento <= 0) { viento = (Math.random() - 0.5) * Math.min(120, 30 + n * 5); tViento = 2 + Math.random() * 2; }
        invencible = Math.max(0, invencible - dt);
        x += (objetivoX - x) * Math.min(1, dt * 3) + viento * dt; x = Math.max(24, Math.min(336, x));
        y += (120 + Math.min(90, n * 4)) * dt;
        for (const p of s.pajaros) { p.x += p.v * dt; if (p.x < -40) p.x = 400; if (p.x > 400) p.x = -40; }
        for (const a of s.aros) if (!a.cogido && Math.abs(a.y - (y + 20)) < 14 && Math.abs(a.x - x) < 30) { a.cogido = true; aros++; ctx.sonar("moneda"); ctx.vibrar("suave"); fx.estallido(a.x, a.y, MOSTAZA, 12, 0.8); }
        if (invencible <= 0) for (const p of s.pajaros) if (Math.hypot(p.x - x, p.y - (y + 10)) < 34) {
          vidas--; invencible = 1.6; temblor.sacudir(6, 0.3); ctx.sonar("choque"); ctx.vibrar("error"); fx.estallido(x, y, "#3a3a3a", 14, 0.9);
          if (vidas <= 0) { acabar(false); return; }
        }
        if (y + 60 >= s.fondo) { y = s.fondo - 60; diana = Math.abs(x - s.diana) < 40 ? 1 : 0; if (diana) { ctx.sonar("combo"); fx.numero(x, y - 30, "¡Diana!", MOSTAZA, 26); } acabar(true); }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#cfe6ec"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "paracaidas/pr_fondo", 180, 320, 700);
        const cam = Math.min(y - 200, s.fondo - 640);
        c.save(); c.translate(0, -cam);
        for (const nb of nubes) { if (nb.y < cam - 80) nb.y += 2400; c.fillStyle = "rgba(255,255,255,0.75)"; c.beginPath(); c.ellipse(nb.x, nb.y, nb.t, nb.t * 0.35, 0, 0, Math.PI * 2); c.fill(); }
        // Suelo con diana
        const ys = s.fondo; c.fillStyle = "#7fae52"; c.fillRect(-20, ys, 400, 200); c.fillStyle = "#6f9a48"; c.fillRect(-20, ys, 400, 10);
        for (const [r, col] of [[44, ROJO], [30, PAPEL], [16, ROJO]] as [number, string][]) { c.beginPath(); c.ellipse(s.diana, ys + 6, r, r * 0.3, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
        for (const a of s.aros) if (!a.cogido && a.y > cam - 40 && a.y < cam + 680) { c.beginPath(); c.ellipse(a.x, a.y, 34, 12, 0, 0, Math.PI * 2); c.lineWidth = 8; c.strokeStyle = TINTA; c.stroke(); c.lineWidth = 5; c.strokeStyle = MOSTAZA; c.stroke(); }
        for (const p of s.pajaros) if (p.y > cam - 40 && p.y < cam + 680) sprite(c, "paracaidas/pr_pajaro", p.x, p.y + Math.sin(reloj * 8 + p.y) * 4, 50, { espejo: p.v > 0, estirar: 1 + Math.sin(reloj * 14 + p.y) * 0.08 });
        if (!(invencible > 0 && Math.floor(reloj * 12) % 2 === 0) && !(acabado && !ganado)) sprite(c, "paracaidas/pr_paraca", x, y, 96, { giro: (objetivoX - x) * 0.004 + viento * 0.002 + Math.sin(reloj * 2) * 0.04 });
        fx.dibujar(c, dt);
        c.restore();
        // Viento
        if (Math.abs(viento) > 15) { c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const yy = 150 + k * 110, xx = ((reloj * viento * 2 + k * 90) % 400 + 400) % 400 - 20; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + Math.sign(viento) * 30, yy); c.stroke(); } }
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${Math.max(0, Math.round((s.fondo - y) / 10))} m al suelo`, `${aros}/${s.aros.length}`, "aros", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 8, Math.min(1, y / s.fondo), MOSTAZA);
        if (y < 200 && !dedo) letras(c, "Arrastra a los lados", ancho / 2, alto - 40, 16, TINTA);
      };

      return {
        tocar(xx, yy) {
          if (modo === "mapa") { mapa.tocar(xx, yy); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(xx, yy, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(xx, yy, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (yy < 84 && xx < 140) { modo = "mapa"; g = datos.leer(); return; }
          dedo = true; objetivoX = mundo.x(xx);
        },
        mover(xx, yy) { if (modo === "mapa") { mapa.mover(xx, yy, g); return; } if (dedo) objetivoX = mundo.x(xx); },
        soltar(xx, yy) { if (modo === "mapa") { const m = mapa.soltar(xx, yy, g); if (m) empezar(m); return; } dedo = false; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${aros} de ${s.aros.length} aros${diana ? " · ¡diana!" : ""}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Cuervos!", lineas: ["Mira hacia dónde vuelan antes de cruzar"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
