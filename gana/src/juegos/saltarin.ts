// Saltarín con el estilo común de los años 30: una rana sube de nube en nube hacia el cielo, inclina el móvil o
// mantén pulsado a un lado para moverte, nubes que se mueven, que se rompen y muelles; meta de altura por nivel,
// la cámara sólo sube y si caes se acaba. Rana y nubes de RunPod.

import { arrancar, type DefJuego } from "./marco";
import { GRAV_S, SALTO_S, generarNubes, nivelSaltarin, type Saltarin } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarSaltarin(): void { precargar(["saltarin/sa_mapa", "saltarin/sa_rana", "saltarin/sa_nube"]); }
const datos = progreso("pp-saltarin");

export const juegoSaltarin: DefJuego = {
  id: "pp-saltarin", titulo: "Saltarín", descripcion: "Mantén pulsado a la izquierda o a la derecha para guiar a la rana de nube en nube. ¡Llega a la meta sin caerte!",
  imagen: "arte/saltarin/sa_rana.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarSaltarin();
    return arrancar(lienzo, "pp-saltarin", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "saltarin/sa_mapa", titulo: "Saltarín" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, s: Saltarin = nivelSaltarin(1), rx = 180, ry = 560, vx = 0, vy = 0, cam = 0, alturaMax = 0, tFin = 0, ganado = false, acabado = false;
      let dedos = new Map<number, number>(), aplasta = 0, mira = 1, saltos = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => {
        n = m; s = nivelSaltarin(m); rx = 180; ry = 570; vx = 0; vy = -SALTO_S; cam = 0; alturaMax = 0; ganado = false; acabado = false; saltos = 0;
        dedos.clear(); fx = new Efectos(); modo = "juego"; ctx.sonar("subir");
      };
      const altura = () => Math.max(0, Math.round((600 - ry) / 10));
      const meta = () => Math.round(s.meta / 10);
      const estrellas = () => (saltos <= meta() / 9 ? 3 : saltos <= meta() / 6 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        else { temblor.sacudir(6, 0.3);  }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, bien ? 500 : 900);
      };

      const actualizar = (dt: number) => {
        if (acabado) { if (!ganado) { vy += GRAV_S * dt; ry += vy * dt; } return; }
        // Mando: dedos a la izquierda o a la derecha de la pantalla
        let dir = 0; for (const x of dedos.values()) dir += x < ctx.ancho / 2 ? -1 : 1;
        dir = Math.sign(dir);
        if (dir) mira = dir;
        vx += (dir * 420 - vx) * Math.min(1, dt * 9);
        rx += vx * dt; if (rx < -15) rx = 375; if (rx > 375) rx = -15; // sale por un lado y entra por el otro
        const antes = ry;
        vy += GRAV_S * dt; ry += vy * dt;
        aplasta = Math.max(0, aplasta - dt * 4);
        for (const nb of s.nubes) {
          if (nb.tipo === "mueve") nb.x = 180 + Math.sin(reloj * 1.3 + nb.fase) * 110;
          if (nb.rota) continue;
          // Sólo al caer y cruzando el borde de arriba de la nube
          if (vy > 0 && antes <= nb.y - 6 && ry >= nb.y - 6 && Math.abs(rx - nb.x) < nb.w / 2 + 8) {
            if (nb.tipo === "rompe") { nb.rota = true; ctx.sonar("cristal"); fx.humo(nb.x, nb.y, 6); continue; }
            ry = nb.y - 6; vy = nb.tipo === "muelle" ? -SALTO_S * 1.55 : -SALTO_S; aplasta = 1; saltos++;
            ctx.sonar(nb.tipo === "muelle" ? "combo" : "toque");
            if (nb.tipo === "muelle") { fx.estallido(rx, ry, MOSTAZA, 14, 1); ctx.vibrar("suave"); } else fx.estallido(rx, ry + 4, "#ffffff", 5, 0.4);
          }
        }
        // La cámara sólo sube; las nubes viejas se quitan y se crean nuevas arriba
        cam = Math.min(cam, ry - 300);
        alturaMax = Math.max(alturaMax, altura());
        generarNubes(s, cam - 700);
        s.nubes = s.nubes.filter((nb) => nb.y < cam + 760);
        if (600 - ry >= s.meta) { acabar(true); return; }
        if (ry > cam + 700) acabar(false);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        // Cielo que se oscurece con la altura
        const k = Math.min(1, alturaMax / meta());
        const gr = c.createLinearGradient(0, 0, 0, alto); gr.addColorStop(0, k > 0.7 ? "#3f5f97" : "#8fc6d8"); gr.addColorStop(1, "#f2e3c2"); c.fillStyle = gr; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Nubes lejanas con paralaje lento (las mismas nubes de RunPod, pequeñas y transparentes)
        for (let q = 0; q < 7; q++) {
          const yy = ((q * 173 - cam * 0.2) % 760 + 760) % 760 - 60, xx = ((q * 97 + reloj * (6 + q * 2)) % 460) - 50;
          sprite(c, "saltarin/sa_nube", xx, yy, 70 + (q % 3) * 30, { alfa: 0.35 * (1 - k * 0.5) });
        }
        c.translate(0, -cam);
        // Línea de meta
        const ym = 600 - s.meta;
        if (ym > cam - 50) { c.fillStyle = ROJO; for (let x = 0; x < 360; x += 24) { c.fillRect(x, ym - 6, 12, 6); c.fillStyle = c.fillStyle === ROJO ? PAPEL : ROJO; } letras(c, "META", 180, ym - 24, 22, MOSTAZA); }
        for (const nb of s.nubes) {
          if (nb.y < cam - 40 || nb.y > cam + 680) continue;
          const alfa = nb.rota ? 0 : nb.tipo === "rompe" ? 0.75 : 1, tam = nb.w * 1.25;
          if (nb.rota) continue;
          sprite(c, "saltarin/sa_nube", nb.x, nb.y + tam * 0.22, tam, { alfa });
          if (nb.tipo === "rompe") { c.strokeStyle = "rgba(29,20,16,0.6)"; c.lineWidth = 2; c.beginPath(); c.moveTo(nb.x - 8, nb.y); c.lineTo(nb.x + 2, nb.y + 10); c.lineTo(nb.x - 4, nb.y + 18); c.stroke(); }
          if (nb.tipo === "muelle") { c.strokeStyle = "#1d1410"; c.lineWidth = 3; c.beginPath(); for (let q = 0; q <= 6; q++) c.lineTo(nb.x - 8 + (q % 2) * 16, nb.y - 4 - q * 3); c.stroke(); c.fillStyle = ROJO; c.fillRect(nb.x - 12, nb.y - 26, 24, 6); }
        }
        // Rana: se estira al subir y se aplasta al aterrizar
        const estira = 1 + Math.max(-0.15, Math.min(0.2, -vy / 4000)) - aplasta * 0.25;
        c.beginPath(); c.ellipse(rx, ry + 2, 16, 4, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.15)"; c.fill();
        if (!sprite(c, "saltarin/sa_rana", rx, ry - 26, 58, { espejo: mira < 0, estirar: estira })) { c.beginPath(); c.arc(rx, ry - 20, 18, 0, Math.PI * 2); c.fillStyle = "#7a9a3a"; c.fill(); }
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Meta: ${meta()} m`, String(alturaMax), "metros", { txt: `${Math.round(k * 100)} %`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, k, "#7a9a3a");
        if (saltos < 3) { letras(c, "‹ mantén", 60, alto - 40, 16, PAPEL); letras(c, "mantén ›", ancho - 60, alto - 40, 16, PAPEL); }
        fx.dibujar(c, dt);
      };

      return {
        tocar(x, y, dedo) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? n + 1 : n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          dedos.set(dedo ?? 0, x);
        },
        mover(x, y, dedo) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (dedos.has(dedo ?? 0)) dedos.set(dedo ?? 0, x); },
        soltar(x, y, dedo) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } dedos.delete(dedo ?? 0); },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(modo === "fin" ? 0 : Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt; fx.dibujar(c, dt);
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${meta()} m en ${saltos} saltos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Al agua!", lineas: [`Llegaste a ${alturaMax} de ${meta()} m`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
