// Serpiente con el estilo común de los años 30: huerto visto desde arriba, culebra de goma con cara,
// manzanas que botan, manzana dorada, muros por nivel, giros deslizando el dedo y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { girar, nivelSerpiente, pasoSerpiente, type Dir, type Serpiente } from "./arcade-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarSerpiente(): void { precargar(["serpiente/se_fondo", "serpiente/se_mapa", "serpiente/se_cabeza", "serpiente/se_manzana"]); }
const datos = progreso("pp-serpiente");
const GIRO: Record<Dir, number> = { arriba: 0, der: Math.PI / 2, abajo: Math.PI, izq: -Math.PI / 2 };

export const juegoSerpiente: DefJuego = {
  id: "pp-serpiente", titulo: "Serpiente", descripcion: "Desliza para girar, come manzanas y crece sin chocar. Cada nivel, más rápido y con más muros.",
  imagen: "arte/serpiente/se_cabeza.webp", color: "#5f8a2a",
  crear(lienzo, base) {
    precargarSerpiente();
    return arrancar(lienzo, "pp-serpiente", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "serpiente/se_mapa", titulo: "Serpiente" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, s: Serpiente = nivelSerpiente(1), acum = 0, tFin = 0, ganado = false, muerto = false, tiempo = 0, empezado = false, doradas = 0;
      let previo: [number, number][] = [], comiendo = 0, tMuerte = 0;
      let dedo: { x: number; y: number } | null = null;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let tab = { x: 0, y: 0, l: 0 };

      const empezar = (k: number) => {
        n = k; s = nivelSerpiente(k); previo = s.cuerpo.map((p) => [...p] as [number, number]); acum = 0; ganado = false; muerto = false; tiempo = 0; empezado = false; doradas = 0;
        comiendo = 0; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const centro = (c: number, f: number) => ({ x: tab.x + c * tab.l + tab.l / 2, y: tab.y + f * tab.l + tab.l / 2 });
      const par = () => s.objetivo * 2.4;

      const paso = () => {
        previo = s.cuerpo.map((p) => [...p] as [number, number]);
        const comida = [...s.comida], dorada = s.dorada ? [...s.dorada] : null;
        const r = pasoSerpiente(s);
        if (r === "chocar") {
          muerto = true; tMuerte = 0; temblor.sacudir(12, 0.4); ctx.sonar("choque"); ctx.vibrar("error");
          const p = centro(...s.cuerpo[0]); fx.estallido(p.x, p.y, ROJO, 18, 1.2);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 1000);
          return;
        }
        if (r === "comer" || r === "ganar") {
          const p = centro(comida[0], comida[1]); fx.estallido(p.x, p.y, ROJO, 12, 0.8); fx.numero(p.x, p.y - 10, `${s.comidas}/${s.objetivo}`, MOSTAZA, 16);
          comiendo = 1; ctx.sonar("moneda"); ctx.vibrar("suave");
        }
        if (r === "dorada" && dorada) { const p = centro(dorada[0], dorada[1]); fx.estallido(p.x, p.y, MOSTAZA, 20, 1.2); fx.numero(p.x, p.y - 10, "¡Dorada!", MOSTAZA, 20); doradas++; ctx.sonar("cofre"); }
        if (r === "ganar") {
          ganado = true;
          superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("combo");
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 700);
        }
      };
      const estrellas = () => (tiempo <= par() ? 2 : 1) + (doradas > 0 ? 1 : 0);

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (empezado && !ganado && !muerto && modo === "juego") {
          tiempo += dt; acum += dt;
          const t = 1 / s.velocidad;
          while (acum >= t && !muerto && !ganado) { acum -= t; paso(); }
        }
        fondoPintado(c, ancho, alto, "serpiente/se_fondo", 0.15);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Come ${s.objetivo} manzanas`, `${s.comidas}/${s.objetivo}`, "manzanas");
        barra(c, 26, 88, ancho - 52, 10, s.comidas / s.objetivo, ROJO);
        const zonaAlto = alto - 108 - 92;
        const l = Math.floor(Math.min((ancho - 20) / s.cols, zonaAlto / s.filas));
        tab = { x: (ancho - l * s.cols) / 2, y: 108 + (zonaAlto - l * s.filas) / 2, l };
        // Césped a cuadros con marco
        panel(c, tab.x - 6, tab.y - 6, l * s.cols + 12, l * s.filas + 12, "#6f8f3e", 10);
        for (let f = 0; f < s.filas; f++) for (let ci = 0; ci < s.cols; ci++) { c.fillStyle = (f + ci) % 2 ? "#a9c46c" : "#b6cf78"; c.fillRect(tab.x + ci * l, tab.y + f * l, l, l); }
        // Muros: setos
        for (const m of s.muros) {
          const ci = m % s.cols, f = Math.floor(m / s.cols), x = tab.x + ci * l, y = tab.y + f * l;
          c.fillStyle = "#3f6b2a"; c.beginPath(); c.roundRect(x + 1, y + 1, l - 2, l - 2, 5); c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
          c.fillStyle = "rgba(255,255,255,0.18)"; c.beginPath(); c.arc(x + l * 0.35, y + l * 0.35, l * 0.15, 0, Math.PI * 2); c.fill();
        }
        // Manzanas que botan
        const bote = Math.sin(reloj * 6) * l * 0.06;
        const pm = centro(...s.comida);
        if (!sprite(c, "serpiente/se_manzana", pm.x, pm.y + bote, l * 1.1)) { c.beginPath(); c.arc(pm.x, pm.y, l * 0.4, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); }
        if (s.dorada) {
          const pd = centro(...s.dorada);
          c.beginPath(); c.arc(pd.x, pd.y, l * (0.7 + Math.sin(reloj * 8) * 0.1), 0, Math.PI * 2); c.fillStyle = "rgba(232,179,58,0.35)"; c.fill();
          sprite(c, "serpiente/se_manzana", pd.x, pd.y + bote, l * 1.1);
          letras(c, "★", pd.x, pd.y - l * 0.1, l * 0.5, MOSTAZA);
        }
        // Cuerpo: se desliza suave entre casillas (interpola con el paso anterior)
        const k = muerto ? 1 : Math.min(1, acum * s.velocidad);
        const pts = s.cuerpo.map((p, i) => {
          const a = previo[i] ?? p;
          let dx = p[0] - a[0], dy = p[1] - a[1];
          if (Math.abs(dx) > 1) dx = 0; if (Math.abs(dy) > 1) dy = 0; // atraviesa el borde: sin deslizar
          return centro(a[0] + dx * k, a[1] + dy * k);
        });
        comiendo = Math.max(0, comiendo - dt * 3);
        for (let i = pts.length - 1; i >= 0; i--) {
          const p = pts[i], r = l * (0.46 - (i / pts.length) * 0.12) * (i === 1 ? 1 + comiendo * 0.25 : 1);
          c.beginPath(); c.arc(p.x + 1.5, p.y + 2, r, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
          c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fillStyle = muerto && Math.floor(reloj * 10) % 2 ? "#e9a08e" : i % 2 ? "#5f9e3a" : "#6fb146"; c.fill();
          c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
          if (i % 2 === 0 && i > 0) { c.beginPath(); c.arc(p.x, p.y, r * 0.35, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill(); }
        }
        const cabeza = pts[0];
        // Cabeza vista desde arriba: ojos de tarta que miran hacia donde va y lengua que sale a ratos
        c.save(); c.translate(cabeza.x, cabeza.y); c.rotate(GIRO[s.dir]);
        const rc = l * 0.58;
        if (Math.sin(reloj * 5) > 0.3 && !muerto) { c.strokeStyle = ROJO; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -rc); c.lineTo(0, -rc - l * 0.35); c.lineTo(-l * 0.12, -rc - l * 0.5); c.moveTo(0, -rc - l * 0.35); c.lineTo(l * 0.12, -rc - l * 0.5); c.stroke(); }
        c.beginPath(); c.ellipse(1.5, 2, rc, rc * 1.1, 0, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
        c.beginPath(); c.ellipse(0, 0, rc, rc * 1.1, 0, 0, Math.PI * 2); c.fillStyle = "#6fb146"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        for (const lado of [-1, 1]) {
          c.beginPath(); c.ellipse(lado * rc * 0.45, -rc * 0.35, rc * 0.32, rc * 0.4, 0, 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 2; c.stroke();
          c.beginPath(); c.arc(lado * rc * 0.45, -rc * 0.5, rc * 0.17, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill();
          c.beginPath(); c.moveTo(lado * rc * 0.45, -rc * 0.5); c.arc(lado * rc * 0.45, -rc * 0.5, rc * 0.17, -0.9, -0.3); c.closePath(); c.fillStyle = PAPEL; c.fill(); // ojo de tarta
        }
        if (muerto) { c.strokeStyle = TINTA; c.lineWidth = 2; for (const lado of [-1, 1]) { const ex = lado * rc * 0.45, ey = -rc * 0.35; c.beginPath(); c.moveTo(ex - 5, ey - 5); c.lineTo(ex + 5, ey + 5); c.moveTo(ex + 5, ey - 5); c.lineTo(ex - 5, ey + 5); c.stroke(); } }
        c.restore();
        if (!empezado) { panel(c, ancho / 2 - 140, tab.y + l * 6, 280, 70, PAPEL, 14); letras(c, "Desliza el dedo para girar", ancho / 2, tab.y + l * 6 + 26, 16, TINTA, "center", false); letras(c, "y empezar", ancho / 2, tab.y + l * 6 + 48, 16, TINTA, "center", false); }
        if (muerto) tMuerte += dt;
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }], 140));
        letras(c, `Velocidad ${Math.round(s.velocidad * 10) / 10}`, ancho - 20, alto - 48, 14, PAPEL, "right");
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      const deslizar = (dx: number, dy: number) => {
        const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "der" : "izq") : dy > 0 ? "abajo" : "arriba";
        if (!empezado) { empezado = true; ctx.sonar("subir"); }
        girar(s, d);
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
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          dedo = { x, y };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo || ganado || muerto) return;
          const dx = x - dedo.x, dy = y - dedo.y;
          if (Math.hypot(dx, dy) > 22) { deslizar(dx, dy); dedo = { x, y }; } // permite varios giros en un mismo trazo
        },
        soltar(x, y) {
          if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); return; }
          dedo = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 20));
          if (modo === "fin") {
            tFin += dt;
            const mm = Math.floor(tiempo / 60), ss = Math.floor(tiempo % 60);
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Tiempo ${mm}:${String(ss).padStart(2, "0")}`, doradas ? `${doradas} ${doradas === 1 ? "manzana dorada" : "manzanas doradas"}` : "Busca la manzana dorada: ★ extra"], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Choque!", lineas: [`${s.comidas} de ${s.objetivo} manzanas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
