// Anagramas con el estilo común de los años 30: sala de lectura, fichas de madera (RunPod) en corro, desliza el
// dedo de letra en letra para formar palabras (o tócalas una a una), las encontradas se apilan arriba, bonus por
// la palabra entera, barajar y pistas; diccionario con licencia MIT ya calculado por palabra base.

import { arrancar, type DefJuego } from "./marco";
import { barajar, baseDe, objetivoAnagrama, type BaseAnagrama } from "./lote12-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

let lista: BaseAnagrama[] | null = null;
async function cargar(): Promise<void> { if (lista) return; try { const r = await fetch("palabras/anagramas.json"); if (r.ok) lista = await r.json(); } catch { /* se reintenta al abrir un nivel */ } }
export function precargarAnagramas(): void { precargar(["anagramas/an_fondo", "anagramas/an_mapa", "anagramas/an_ficha"]); void cargar(); }
const datos = progreso("pp-anagramas");

export const juegoAnagramas: DefJuego = {
  id: "pp-anagramas", titulo: "Anagramas", descripcion: "Desliza el dedo por las letras para formar palabras. Encuentra las que pide el nivel y, si puedes, la palabra entera.",
  imagen: "arte/anagramas/an_ficha.webp", color: TEAL,
  crear(lienzo, base) {
    precargarAnagramas();
    return arrancar(lienzo, "pp-anagramas", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "anagramas/an_mapa", titulo: "Anagramas" });
      let modo: "mapa" | "cargando" | "juego" | "fin" = "mapa";
      let n = 1, b: BaseAnagrama = { base: "", palabras: [] }, fichas: string[] = [], cadena: number[] = [], halladas: string[] = [], objetivo = 0, entera = false;
      let dedo: { x: number; y: number } | null = null, aviso = "", tAviso = 0, colorAviso = PAPEL, tFin = 0, ganado = false, revelada = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, pos: { x: number; y: number }[] = [], rb = 0;

      const empezar = async (m: number) => {
        n = m; modo = "cargando"; await cargar();
        if (!lista) { modo = "mapa"; return; }
        b = baseDe(m, lista); fichas = barajar(b.base, semilla(m * 31 + 7)); cadena = []; halladas = []; entera = false; revelada = -1;
        objetivo = objetivoAnagrama(m, b.palabras.length); ganado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("cartas");
      };
      const estrellas = () => (entera ? 3 : halladas.length >= objetivo + 2 ? 2 : 1);
      const avisar = (t: string, col = PAPEL) => { aviso = t; tAviso = 1.2; colorAviso = col; };
      const palabra = () => cadena.map((i) => fichas[i]).join("");

      const comprobar = () => {
        const p = palabra(); cadena = [];
        if (p.length < 3) return;
        if (halladas.includes(p)) { avisar("Ya la tienes"); ctx.sonar("toque"); return; }
        if (!b.palabras.includes(p)) { avisar("No vale", ROJO); ctx.sonar("error"); temblor.sacudir(4, 0.15); return; }
        halladas.push(p); if (revelada >= 0 && b.palabras[revelada] === p) revelada = -1;
        if (p === b.base) { entera = true; avisar("¡Palabra entera!", MOSTAZA); ctx.sonar("combo"); for (let q = 0; q < 24; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.3, [MOSTAZA, ROJO, TEAL][q % 3], 1, 1.4); }
        else { avisar(`¡${p.toUpperCase()}!`, MOSTAZA); ctx.sonar(p.length >= 5 ? "combo" : "moneda"); }
        fx.numero(ctx.ancho / 2, ctx.alto * 0.5, `+${p.length}`, MOSTAZA, 26); ctx.vibrar("suave");
        if (halladas.length >= objetivo && !ganado) {
          ganado = true; superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); }, 900);
        }
      };
      const fichaEn = (x: number, y: number) => pos.findIndex((p) => Math.hypot(p.x - x, p.y - y) < rb * 0.75);

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "anagramas/an_fondo", 0.45);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `Encuentra ${objetivo} palabras`, `${halladas.length}/${objetivo}`, "palabras", { txt: entera ? "★ entera" : `${b.base.length} letras`, color: MOSTAZA });
        // Palabras encontradas: fichitas en filas
        const ya = [...halladas].sort((a, z) => a.length - z.length || a.localeCompare(z));
        let x = 18, y = 112; const t = 22;
        panel(c, 10, 100, ancho - 20, alto * 0.26, "rgba(242,227,194,0.85)", 14);
        for (const p of ya) {
          const w = p.length * (t + 2) + 10;
          if (x + w > ancho - 14) { x = 18; y += t + 8; }
          if (y > 100 + alto * 0.26 - t - 6) break;
          [...p].forEach((ch, k) => { c.fillStyle = p === b.base ? MOSTAZA : "#e6cfa0"; c.fillRect(x + k * (t + 2), y, t, t); c.strokeStyle = TINTA; c.lineWidth = 1.5; c.strokeRect(x + k * (t + 2), y, t, t); letras(c, ch.toUpperCase(), x + k * (t + 2) + t / 2, y + t / 2 + 1, 13, TINTA); });
          x += w;
        }
        if (revelada >= 0) { const p = b.palabras[revelada]; letras(c, `Pista: ${p[0].toUpperCase()}${"·".repeat(p.length - 1)}`, ancho / 2, 100 + alto * 0.26 - 14, 16, ROJO); }
        if (!halladas.length) letras(c, "Desliza por las letras", ancho / 2, 100 + alto * 0.16, 18, TINTA);
        // Palabra en curso
        const p = palabra(), yp = 100 + alto * 0.26 + 34;
        if (p) { panel(c, ancho / 2 - (p.length * 26 + 20) / 2, yp - 22, p.length * 26 + 20, 44, PAPEL, 12); letras(c, p.toUpperCase(), ancho / 2, yp, 26, TINTA); }
        else if (tAviso > 0) { tAviso -= dt; letras(c, aviso, ancho / 2, yp, 24 + (1 - tAviso) * 4, colorAviso); }
        // Corro de fichas
        // El corro va centrado en el hueco entre la palabra en curso y la botonera
        const arriba = yp + 34, abajo = alto - 100, cx = ancho / 2, cy = (arriba + abajo) / 2, R = Math.max(70, Math.min(ancho * 0.3, (abajo - arriba) / 2 - 36));
        rb = Math.min(64, (2 * Math.PI * R) / fichas.length * 0.72);
        pos = fichas.map((_, i) => ({ x: cx + Math.cos(-Math.PI / 2 + (i / fichas.length) * Math.PI * 2) * R, y: cy + Math.sin(-Math.PI / 2 + (i / fichas.length) * Math.PI * 2) * R }));
        c.beginPath(); c.arc(cx, cy, R + rb * 0.7, 0, Math.PI * 2); c.fillStyle = "rgba(242,227,194,0.25)"; c.fill(); c.lineWidth = 3; c.strokeStyle = "rgba(29,20,16,0.4)"; c.stroke();
        if (cadena.length) {
          c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = 10; c.strokeStyle = "rgba(201,62,42,0.75)"; c.beginPath();
          cadena.forEach((i, k) => (k ? c.lineTo(pos[i].x, pos[i].y) : c.moveTo(pos[i].x, pos[i].y)));
          if (dedo) c.lineTo(dedo.x, dedo.y);
          c.stroke();
        }
        fichas.forEach((ch, i) => {
          const usada = cadena.includes(i), q = pos[i], k = usada ? 1.12 : 1 + Math.sin(reloj * 2 + i) * 0.02;
          if (!sprite(c, "anagramas/an_ficha", q.x, q.y, rb * k)) { c.fillStyle = "#e6cfa0"; c.fillRect(q.x - rb / 2, q.y - rb / 2, rb, rb); }
          if (usada) { c.fillStyle = "rgba(232,179,58,0.45)"; c.beginPath(); c.arc(q.x, q.y, rb * 0.45, 0, Math.PI * 2); c.fill(); }
          letras(c, ch.toUpperCase(), q.x, q.y + 2, rb * 0.5, TINTA);
        });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "baraja", txt: "Barajar" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 }], 100));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) void empezar(n + 1);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = datos.leer(); }
            return;
          }
          if (modo !== "juego" || ganado) return;
          if (y < 84 && x < 140 || dentro(x, y, zonas.mapa)) { modo = "mapa"; g = datos.leer(); return; }
          if (dentro(x, y, zonas.baraja)) { fichas = barajar(fichas.join(""), Math.random); cadena = []; ctx.sonar("cartas"); return; }
          if (dentro(x, y, zonas.pista)) {
            const faltan = b.palabras.map((p, i) => [p, i] as const).filter(([p]) => !halladas.includes(p) && p !== b.base).sort((a, z) => a[0].length - z[0].length);
            if (g.pistas <= 0 || !faltan.length) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); revelada = faltan[Math.floor(Math.random() * Math.min(5, faltan.length))][1]; ctx.sonar("subir"); return;
          }
          const i = fichaEn(x, y);
          if (i >= 0) {
            // Tocar una letra: se añade (o se quita si es la última); deslizar sigue sumando
            if (cadena[cadena.length - 1] === i) cadena.pop(); else if (!cadena.includes(i)) { cadena.push(i); ctx.sonar("toque"); }
            dedo = { x, y };
          } else if (cadena.length) comprobar();
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          dedo = { x, y };
          const i = fichaEn(x, y);
          if (i < 0) return;
          if (cadena.length >= 2 && cadena[cadena.length - 2] === i) { cadena.pop(); ctx.sonar("toque"); }
          else if (!cadena.includes(i)) { cadena.push(i); ctx.sonar("toque"); ctx.vibrar("suave"); }
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) void empezar(m); return; }
          if (!dedo) return;
          dedo = null;
          // Si se deslizó por más de una letra se comprueba al soltar; con toques sueltos se comprueba al tocar fuera
          if (cadena.length >= 3 && Math.hypot(x - pos[cadena[0]].x, y - pos[cadena[0]].y) > rb * 0.5) comprobar();
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          if (modo === "cargando") { fondoPintado(c, ancho, alto, "anagramas/an_fondo", 0.45); letras(c, "Abriendo el diccionario…", ancho / 2, alto / 2, 20, PAPEL); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [entera ? `¡Hasta ${b.base.toUpperCase()}!` : `La entera era ${b.base.toUpperCase()}`, `${halladas.length} palabras`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
