// Colorea por Números con el estilo común de los años 30: estudio de pintor; cada lámina sale de un dibujo de
// RunPod de la propia app, convertido en casillas con su paleta numerada. Elige un color y pinta (toca o arrastra)
// las casillas con su número; al terminar aparece el dibujo original con confeti. Mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { coloresLamina, laminaDesdePixeles, tamLamina, type Lamina } from "./lote19-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

const DIBUJOS = ["suma/sd_manzana", "untrazo/ut_caracol", "cuenta/cn_pato", "dulce/dz_caramelo", "pesca2/pe2_pez", "hielo/ph_pinguino", "globos/gl_globo", "cuenta/cn_oveja", "latas/tl_lata", "laberinto/lg_queso",
  "hamburguesas/hb_tomate", "asteroides/as_cohete", "cruza/cz_gallina", "cafeteria/caf_cafe", "capitales/qz_globo", "cuenta/cn_vaca", "paracaidas/pr_paraca", "caballo/sc_caballo", "dulce/dz_pollito", "nieve/bn_oso"];
export function precargarColorea(): void { precargar(["colorea/cp_fondo", "colorea/cp_mapa", ...DIBUJOS]); }
const datos = progreso("pp-colorea");

export const juegoColorea: DefJuego = {
  id: "pp-colorea", titulo: "Colorea por Números", descripcion: "Elige un color de la paleta y pinta las casillas que llevan su número. ¡Descubre el dibujo escondido!",
  imagen: "arte/suma/sd_manzana.webp", color: "#8e5bb5",
  crear(lienzo, base) {
    precargarColorea();
    return arrancar(lienzo, "pp-colorea", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "colorea/cp_mapa", titulo: "Colorea por Números" });
      let modo: "mapa" | "cargando" | "juego" | "fin" = "mapa";
      let n = 1, lam: Lamina | null = null, pintadas: boolean[] = [], sel = 0, errores = 0, revela = 0, pintando = false, tFin = 0, ganado = false, ruta = DIBUJOS[0];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, tab = { x: 0, y: 0, l: 0 }, brillo: number[] = [];

      const preparar = (): boolean => {
        const img = arte(ruta); if (!img || !img.naturalWidth) return false;
        const t = tamLamina(n), lienzo2 = document.createElement("canvas"); lienzo2.width = t; lienzo2.height = t;
        const c2 = lienzo2.getContext("2d")!; const k = Math.min(t / img.naturalWidth, t / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
        c2.drawImage(img, (t - w) / 2, (t - h) / 2, w, h);
        lam = laminaDesdePixeles(c2.getImageData(0, 0, t, t).data, t, t, coloresLamina(n));
        pintadas = lam.celdas.map(() => false); brillo = lam.celdas.map(() => 0); sel = 0; return true;
      };
      const empezar = (m: number) => { n = m; ruta = DIBUJOS[(m - 1) % DIBUJOS.length]; lam = null; errores = 0; revela = 0; ganado = false; fx = new Efectos(); modo = "cargando"; ctx.sonar("toque"); };
      const estrellas = () => (errores <= 2 ? 3 : errores <= 8 ? 2 : 1);
      const faltan = (q: number) => lam ? lam.celdas.filter((v, i) => v === q && !pintadas[i]).length : 0;
      const pintar = (x: number, y: number) => {
        if (!lam || ganado) return;
        const cx = Math.floor((x - tab.x) / tab.l), cy = Math.floor((y - tab.y) / tab.l);
        if (cx < 0 || cy < 0 || cx >= lam.ancho || cy >= lam.alto) return;
        const i = cy * lam.ancho + cx, v = lam.celdas[i];
        if (v < 0 || pintadas[i]) return;
        if (v !== sel) { errores++; temblor.sacudir(2, 0.08); ctx.sonar("error"); pintando = false; return; }
        pintadas[i] = true; brillo[i] = 1; if (Math.random() < 0.4) ctx.sonar("toque");
        if (!faltan(sel)) { ctx.sonar("moneda"); fx.numero(ctx.ancho / 2, tab.y - 10, `¡Color ${sel + 1} listo!`, MOSTAZA, 20); const sig = lam.paleta.findIndex((_, q) => faltan(q) > 0); if (sig >= 0) sel = sig; }
        if (lam.celdas.every((q, j) => q < 0 || pintadas[j])) {
          ganado = true; revela = 0.01; ctx.sonar("combo"); superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 1800);
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "colorea/cp_fondo", 0.4);
        if (!lam) return;
        const sacudido = temblor.aplicar(c, dt);
        const total = lam.celdas.filter((v) => v >= 0).length, hechas = pintadas.filter((p, i) => p && lam!.celdas[i] >= 0).length;
        cabecera(c, ancho, `Nivel ${n}`, `${lam.ancho}×${lam.alto} · ${lam.paleta.length} colores`, `${Math.round((hechas / total) * 100)} %`, "pintado", { txt: errores ? `${errores} fallos` : "sin fallos", color: MOSTAZA });
        const l = Math.floor(Math.min((ancho - 24) / lam.ancho, (alto - 96 - 150) / lam.alto) * 10) / 10;
        tab = { x: (ancho - l * lam.ancho) / 2, y: 104 + (alto - 96 - 150 - l * lam.alto) / 2, l };
        panel(c, tab.x - 8, tab.y - 8, l * lam.ancho + 16, l * lam.alto + 16, "#fbf7ee", 8);
        for (let i = 0; i < lam.celdas.length; i++) {
          const v = lam.celdas[i]; if (v < 0) continue;
          const x = tab.x + (i % lam.ancho) * l, y = tab.y + Math.floor(i / lam.ancho) * l;
          if (pintadas[i]) { const [r, gg, b] = lam.paleta[v]; c.fillStyle = `rgb(${r},${gg},${b})`; c.fillRect(x, y, l + 0.5, l + 0.5); brillo[i] = Math.max(0, brillo[i] - dt * 3); if (brillo[i] > 0) { c.fillStyle = `rgba(255,255,255,${brillo[i] * 0.6})`; c.fillRect(x, y, l, l); } continue; }
          c.fillStyle = v === sel ? `rgba(232,179,58,${0.35 + Math.sin(reloj * 4) * 0.1})` : "#e9e3d6"; c.fillRect(x, y, l + 0.5, l + 0.5);
          if (l >= 12) letras(c, String(v + 1), x + l / 2, y + l / 2 + 1, l * 0.6, v === sel ? TINTA : "rgba(29,20,16,0.45)");
        }
        if (l >= 6) { c.strokeStyle = "rgba(29,20,16,0.08)"; c.lineWidth = 1; for (let k = 0; k <= lam.ancho; k++) { c.beginPath(); c.moveTo(tab.x + k * l, tab.y); c.lineTo(tab.x + k * l, tab.y + lam.alto * l); c.stroke(); } for (let k = 0; k <= lam.alto; k++) { c.beginPath(); c.moveTo(tab.x, tab.y + k * l); c.lineTo(tab.x + lam.ancho * l, tab.y + k * l); c.stroke(); } }
        // Al terminar aparece el dibujo original encima
        if (revela > 0) { revela = Math.min(1, revela + dt * 0.8); sprite(c, ruta, tab.x + (l * lam.ancho) / 2, tab.y + (l * lam.alto) / 2, l * lam.ancho * 0.95, { alfa: revela }); }
        // Paleta
        const pw = Math.min(56, (ancho - 20) / lam.paleta.length), py = alto - 120;
        lam.paleta.forEach(([r, gg, b], q) => {
          const x = ancho / 2 + (q - (lam!.paleta.length - 1) / 2) * pw, hecho = !faltan(q);
          zonas["c" + q] = { x: x - pw / 2, y: py, w: pw, h: 70 };
          c.beginPath(); c.arc(x, py + 26 - (q === sel ? 6 : 0), pw * 0.4, 0, Math.PI * 2); c.fillStyle = `rgb(${r},${gg},${b})`; c.fill(); c.lineWidth = q === sel ? 4 : 2.5; c.strokeStyle = q === sel ? MOSTAZA : TINTA; c.stroke();
          letras(c, hecho ? "✓" : String(q + 1), x, py + 27 - (q === sel ? 6 : 0), pw * 0.36, r + gg + b > 380 ? TINTA : PAPEL);
          if (!hecho) letras(c, String(faltan(q)), x, py + 60, 11, PAPEL);
        });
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
          if (modo !== "juego" || !lam) return;
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          for (let q = 0; q < lam.paleta.length; q++) if (dentro(x, y, zonas["c" + q])) { sel = q; ctx.sonar("toque"); return; }
          pintando = true; pintar(x, y);
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (pintando) pintar(x, y); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; } pintando = false; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          if (modo === "cargando") { if (preparar()) modo = "juego"; else { fondoPintado(c, ancho, alto, "colorea/cp_fondo", 0.4); letras(c, "Preparando la lámina…", ancho / 2, alto / 2, 20, PAPEL); return; } }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Lámina terminada · ${errores} fallos`], record: false, boton: "Siguiente lámina", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
