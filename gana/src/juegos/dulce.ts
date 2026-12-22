// Dulce Caída con el estilo común de los años 30: tienda de caramelos, un caramelo (RunPod) cuelga de cuerdas;
// desliza el dedo para cortarlas y que caiga en el pico del pollito, recogiendo estrellas por el camino. Cuerdas
// que se comban cuando están flojas, rastro del corte, el pollito abre el pico al acercarse; niveles siempre
// resolubles (comprobado en las pruebas) y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { comeDulce, cortaCuerda, nivelDulce, pasoDulce, perdidoDulce, type Dulce } from "./lote13-logica";
import { Efectos, MOSTAZA, ROJO, TEAL, TINTA, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarDulce(): void { precargar(["dulce/dz_fondo", "dulce/dz_mapa", "dulce/dz_caramelo", "dulce/dz_pollito", "dulce/dz_estrella"]); }
const datos = progreso("pp-dulce");

export const juegoDulce: DefJuego = {
  id: "pp-dulce", titulo: "Dulce Caída", descripcion: "Desliza el dedo para cortar las cuerdas y que el caramelo caiga en el pico del pollito. ¡Coge las tres estrellas!",
  imagen: "arte/dulce/dz_caramelo.webp", color: "#d9412b",
  crear(lienzo, base) {
    precargarDulce();
    return arrancar(lienzo, "pp-dulce", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "dulce/dz_mapa", titulo: "Dulce Caída" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, d: Dulce = nivelDulce(1), rastro: { x: number; y: number; t: number }[] = [], dedo: { x: number; y: number } | null = null, cortes = 0;
      let tFin = 0, ganado = false, acabado = false, comiendo = 0, giro = 0, acum = 0, cogidas = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => { n = m; d = nivelDulce(m); rastro = []; dedo = null; cortes = 0; ganado = false; acabado = false; comiendo = 0; giro = 0; acum = 0; cogidas = 0; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const estrellas = () => Math.max(1, d.estrellas.filter((e) => e.cogida).length);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, bien ? 900 : 500);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        // Paso fijo para que la física sea igual que en las pruebas
        acum += dt;
        while (acum >= 1 / 60) {
          acum -= 1 / 60; pasoDulce(d, 1 / 60); giro += (d.x - d.px) * 0.05;
          const ahora = d.estrellas.filter((e) => e.cogida).length;
          if (ahora > cogidas) { cogidas = ahora; const e = d.estrellas.find((q) => q.cogida && Math.hypot(q.x - d.x, q.y - d.y) < 40)!; fx.estallido(e?.x ?? d.x, e?.y ?? d.y, MOSTAZA, 14, 1); fx.numero(d.x, d.y - 30, "★", MOSTAZA, 26); ctx.sonar("subir"); ctx.vibrar("suave"); }
          if (comeDulce(d)) { comiendo = 1; ctx.sonar("combo"); fx.estallido(d.pollito.x, d.pollito.y - 30, MOSTAZA, 20, 1.2); acabar(true); return; }
          if (perdidoDulce(d)) { temblor.sacudir(5, 0.25); ctx.sonar("error"); acabar(false); return; }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#f2e3c2"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "dulce/dz_fondo", 180, 320, 700, { alfa: 0.75 });
        // Estrellas
        for (const e of d.estrellas) if (!e.cogida) sprite(c, "dulce/dz_estrella", e.x, e.y + Math.sin(reloj * 3 + e.x) * 3, 40 * (1 + Math.sin(reloj * 5 + e.y) * 0.05), { giro: Math.sin(reloj * 2 + e.x) * 0.2 });
        // Pollito: abre el pico (se estira) cuando el caramelo se acerca
        const cerca = Math.max(0, 1 - Math.hypot(d.x - d.pollito.x, d.y - d.pollito.y) / 220);
        comiendo = Math.max(0, comiendo - dt * 2);
        sprite(c, "dulce/dz_pollito", d.pollito.x, d.pollito.y + 10, 96, { estirar: 1 + cerca * 0.12 + comiendo * 0.2 + Math.sin(reloj * 4) * 0.02 });
        // Cuerdas: tensas en línea recta, flojas con comba
        for (const cu of d.cuerdas) {
          c.beginPath(); c.arc(cu.ax, cu.ay, 7, 0, Math.PI * 2); c.fillStyle = "#8a5a33"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
          if (cu.cortada) continue;
          const dist = Math.hypot(d.x - cu.ax, d.y - cu.ay), comba = Math.max(0, cu.largo - dist) * 0.7;
          const mx = (cu.ax + d.x) / 2, my = (cu.ay + d.y) / 2 + comba;
          for (const [w, col] of [[5, TINTA], [3, "#c9a066"]] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(cu.ax, cu.ay); c.quadraticCurveTo(mx, my, d.x, d.y); c.stroke(); }
        }
        if (!(acabado && ganado)) { c.save(); c.translate(d.x, d.y); c.rotate(giro); sprite(c, "dulce/dz_caramelo", 0, 0, 46); c.restore(); }
        // Rastro del dedo
        rastro = rastro.filter((p) => reloj - p.t < 0.25);
        if (rastro.length > 1) { c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 6; c.beginPath(); rastro.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `${d.cuerdas.length} ${d.cuerdas.length === 1 ? "cuerda" : "cuerdas"}`, `${d.estrellas.filter((e) => e.cogida).length}/3`, "estrellas", { txt: `✂ ${cortes}`, color: MOSTAZA });
        if (!cortes) letras(c, "Desliza el dedo para cortar", ancho / 2, alto - 30, 15, TINTA);
      };

      const cortar = (a: { x: number; y: number }, b: { x: number; y: number }) => {
        for (const cu of d.cuerdas) if (!cu.cortada && cortaCuerda(d, cu, a, b)) {
          cu.cortada = true; cortes++; ctx.sonar("tajo"); ctx.vibrar("suave");
          fx.estallido((a.x + b.x) / 2, (a.y + b.y) / 2, "#c9a066", 8, 0.5);
        }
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
          dedo = { x: mundo.x(x), y: mundo.y(y) }; rastro.push({ ...dedo, t: reloj });
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo || acabado) return;
          const p = { x: mundo.x(x), y: mundo.y(y) };
          cortar(dedo, p); dedo = p; rastro.push({ ...p, t: reloj });
        },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 20));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${d.estrellas.filter((e) => e.cogida).length} de 3 estrellas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se cayó!", lineas: ["Corta cuando el caramelo se balancee hacia el pollito"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
