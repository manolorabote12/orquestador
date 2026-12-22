// La Balanza con el estilo común de los años 30: botica antigua, balanza de latón (RunPod) con un saco de peso
// conocido; arrastra pesas de hierro (RunPod) a cualquiera de los dos platos hasta equilibrarla. El brazo se inclina
// con suavidad, se puede quitar una pesa tocándola, mínimo de pesas calculado y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { nivelBalanza, type Balanza } from "./lote17-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarBalanza(): void { precargar(["balanza/bz_fondo", "balanza/bz_mapa", "balanza/bz_base", "balanza/bz_pesa"]); }
const datos = progreso("pp-balanza");

export const juegoBalanza: DefJuego = {
  id: "pp-balanza", titulo: "La Balanza", descripcion: "Arrastra pesas a los platos hasta que la balanza quede equilibrada. También puedes poner pesas junto al saco.",
  imagen: "arte/balanza/bz_pesa.webp", color: "#b8a37a",
  crear(lienzo, base) {
    precargarBalanza();
    return arrancar(lienzo, "pp-balanza", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "balanza/bz_mapa", titulo: "La Balanza" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, b: Balanza = nivelBalanza(1), sitio: number[] = [], ang = 0, quieto = 0, tFin = 0, ganado = false, movs = 0;
      let arrastre: { i: number; x: number; y: number } | null = null, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      // sitio[i]: 0 en la mesa, -1 en el plato del saco, 1 en el otro plato

      const empezar = (m: number) => { n = m; b = nivelBalanza(m); sitio = b.pesas.map(() => 0); ang = 0.3; quieto = 0; ganado = false; movs = 0; fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); };
      const usadas = () => sitio.filter((s) => s !== 0).length;
      const estrellas = () => (usadas() <= b.minimo ? 3 : usadas() <= b.minimo + 1 ? 2 : 1);
      const diferencia = () => b.pesas.reduce((s, p, i) => s + p * sitio[i], 0) - b.carga; // >0 baja el plato derecho
      const geo = () => { const cx = ctx.ancho / 2, py = ctx.alto * 0.34, brazo = Math.min(118, ctx.ancho * 0.3); return { cx, py, brazo, iz: { x: cx - Math.cos(ang) * brazo, y: py - Math.sin(ang) * brazo + 120 }, de: { x: cx + Math.cos(ang) * brazo, y: py + Math.sin(ang) * brazo + 120 } }; };
      const enMesa = (i: number) => { const libres = sitio.map((s, j) => (s === 0 ? j : -1)).filter((j) => j >= 0), k = libres.indexOf(i), cols = Math.min(6, libres.length); return { x: ctx.ancho / 2 + (k % cols - (cols - 1) / 2) * 56, y: ctx.alto - 190 + Math.floor(k / cols) * 58 }; };
      const enPlato = (i: number) => { const lado = sitio[i], G = geo(), p = lado < 0 ? G.iz : G.de, mismos = sitio.map((s, j) => (s === lado ? j : -1)).filter((j) => j >= 0), k = mismos.indexOf(i); return { x: p.x + (lado < 0 ? 30 : 0) + (k % 3 - 1) * 30, y: p.y - 22 - Math.floor(k / 3) * 26 }; };
      const donde = (i: number) => (sitio[i] === 0 ? enMesa(i) : enPlato(i));

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const d = diferencia(), objetivo = Math.max(-0.35, Math.min(0.35, d * 0.025));
        ang += (objetivo - ang) * Math.min(1, dt * 4);
        if (!ganado && d === 0 && usadas() > 0) { quieto += dt; if (quieto > 0.6) { ganado = true; ctx.sonar("combo"); superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); const G = geo(); fx.estallido(G.cx, G.py, MOSTAZA, 24, 1.2); setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ancho / 2, alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 700); } } else quieto = 0;
        fondoPintado(c, ancho, alto, "balanza/bz_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Se puede con ${b.minimo} ${b.minimo === 1 ? "pesa" : "pesas"}`, String(usadas()), "pesas", { txt: d === 0 ? "¡Equilibrio!" : d > 0 ? `sobran ${d}` : `faltan ${-d}`, color: d === 0 ? "#7a9a3a" : MOSTAZA });
        const G = geo();
        sprite(c, "balanza/bz_base", G.cx, G.py + 115, 230); // columna y pie de RunPod (el brazo y los platos se dibujan para que se muevan)
        // Brazo y cadenas
        c.lineCap = "round"; c.lineWidth = 10; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(G.cx - Math.cos(ang) * G.brazo, G.py - Math.sin(ang) * G.brazo); c.lineTo(G.cx + Math.cos(ang) * G.brazo, G.py + Math.sin(ang) * G.brazo); c.stroke();
        c.lineWidth = 6; c.strokeStyle = "#c9a14a"; c.stroke();
        c.beginPath(); c.arc(G.cx, G.py, 9, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        for (const p of [G.iz, G.de]) {
          c.strokeStyle = "rgba(29,20,16,0.7)"; c.lineWidth = 1.5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(p.x, p.y - 120); c.lineTo(p.x + s * 56, p.y); c.stroke(); }
          c.beginPath(); c.ellipse(p.x, p.y, 62, 13, 0, 0, Math.PI * 2); c.fillStyle = "#c9a14a"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
        }
        // Saco con su peso
        c.save(); c.translate(G.iz.x - 26, G.iz.y - 30); c.fillStyle = "#c9a066"; c.beginPath(); c.moveTo(-22, 26); c.quadraticCurveTo(-26, -10, -8, -22); c.lineTo(8, -22); c.quadraticCurveTo(26, -10, 22, 26); c.closePath(); c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke(); letras(c, String(b.carga), 0, 6, 18, TINTA); c.restore();
        // Pesas
        b.pesas.forEach((p, i) => {
          const a = arrastre?.i === i ? { x: arrastre.x, y: arrastre.y } : donde(i), tam = 44 + Math.min(16, p * 0.8);
          sprite(c, "balanza/bz_pesa", a.x, a.y, tam);
          letras(c, String(p), a.x, a.y + tam * 0.18, 15, PAPEL);
          zonas["p" + i] = { x: a.x - tam / 2 - 6, y: a.y - tam / 2 - 6, w: tam + 12, h: tam + 12 };
        });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "quitar", txt: "Vaciar", activo: usadas() > 0 }], 120));
        if (!movs) letras(c, "Arrastra las pesas a los platos", ancho / 2, alto - 236, 15, PAPEL);
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(n + 1);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (ganado) return;
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.quitar)) { sitio = sitio.map(() => 0); ctx.sonar("cartas"); return; }
          for (let i = b.pesas.length - 1; i >= 0; i--) if (dentro(x, y, zonas["p" + i])) { arrastre = { i, x, y }; ctx.sonar("toque"); return; }
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (arrastre) { arrastre.x = x; arrastre.y = y; } },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (!arrastre) return;
          const i = arrastre.i, G = geo(), antes = sitio[i];
          const cerca = (p: { x: number; y: number }) => Math.abs(x - p.x) < 90 && y > p.y - 150 && y < p.y + 40;
          sitio[i] = cerca(G.iz) ? -1 : cerca(G.de) ? 1 : 0;
          // Un toque sin arrastrar sobre una pesa de un plato la devuelve a la mesa
          if (antes !== 0 && sitio[i] === antes && Math.hypot(x - donde(i).x, y - donde(i).y) < 20) sitio[i] = 0;
          if (sitio[i] !== antes) { movs++; ctx.sonar(sitio[i] ? "golpe" : "cartas"); ctx.vibrar("suave"); if (sitio[i]) { const p = enPlato(i); fx.estallido(p.x, p.y, PAPEL, 4, 0.4); } }
          arrastre = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Equilibrada con ${usadas()} ${usadas() === 1 ? "pesa" : "pesas"} (mínimo ${b.minimo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
void panel;
