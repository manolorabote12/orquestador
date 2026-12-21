// Palabra Secreta (tipo Wordle) con el estilo común de los años 30: imprenta de periódico, fichas de tipos de plomo
// que se voltean, teclado con Ñ, diccionario español, pista (descubre una letra) y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { estrellasDe, evaluar, normalizar, solucionDe, teclado, type Pista } from "./palabra-logica";
import { Efectos, MOSTAZA, PAPEL, TEAL, TINTA, dentro, letras, panel, precargar, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarPalabra(): void { precargar(["palabra/pa_fondo", "palabra/pa_mapa"]); void cargarDiccionario(); }
const datos = progreso("pp-palabra");
const VERDE = "#5f8a2a", GRIS = "#4e4538";
const COLOR: Record<Pista, string> = { bien: VERDE, esta: "#d99a1e", no: GRIS };
const FILAS = ["qwertyuiop", "asdfghjklñ", "<zxcvbnm>"];

let diccionario: Set<string> | null = null;
async function cargarDiccionario(): Promise<void> {
  if (diccionario) return;
  try { const r = await fetch("palabras/cinco.txt"); if (r.ok) diccionario = new Set((await r.text()).split("\n").map((w) => w.trim()).filter(Boolean)); } catch { /* sin diccionario se acepta cualquiera */ }
}

export const juegoPalabra: DefJuego = {
  id: "pp-palabra", titulo: "Palabra Secreta", descripcion: "Adivina la palabra de 5 letras en 6 intentos. Verde: en su sitio. Mostaza: está en otro sitio.",
  imagen: "arte/palabra/pa_fondo.webp", color: VERDE,
  crear(lienzo, base) {
    precargarPalabra();
    return arrancar(lienzo, "pp-palabra", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "palabra/pa_mapa", titulo: "Palabra Secreta" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, reintentos = 0, sol = "", intentos: string[] = [], actual = "", tFin = 0, ganado = false, perdido = false;
      let volteo: { fila: number; t: number } | null = null, saltoFila = -1, tSalto = 0, pops: number[] = [];
      let reveladas: Record<number, string> = {}, aviso = "", tAviso = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, teclas: { k: string; z: Zona }[] = [], reloj = 0;
      let rej = { x: 0, y: 0, l: 0, sep: 0 };

      const empezar = (k: number) => {
        reintentos = k === n && perdido ? reintentos + 1 : 0;
        // Al reintentar, otra palabra (si no, ya te la sabes)
        n = k; sol = solucionDe(k + 101 * reintentos); intentos = []; actual = ""; ganado = false; perdido = false; volteo = null; saltoFila = -1; pops = [];
        reveladas = {}; aviso = ""; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };

      const avisar = (t: string) => { aviso = t; tAviso = 1.6; };

      const enviar = () => {
        if (volteo) return;
        if (actual.length < 5) { temblor.sacudir(5, 0.25); ctx.sonar("error"); avisar("Faltan letras"); return; }
        if (diccionario && !diccionario.has(actual) && actual !== sol) { temblor.sacudir(6, 0.3); ctx.sonar("error"); ctx.vibrar("error"); avisar("No está en el diccionario"); return; }
        intentos.push(actual); actual = ""; pops = [];
        volteo = { fila: intentos.length - 1, t: 0 };
      };

      const alTerminarVolteo = () => {
        const fila = intentos.length - 1, ult = intentos[fila];
        volteo = null;
        if (ult === sol) {
          ganado = true; saltoFila = fila; tSalto = 0;
          const est = estrellasDe(intentos.length);
          superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
          ctx.sonar("combo");
          const txt = ["¡Genio!", "¡Magnífico!", "¡Muy bien!", "¡Bien!", "¡Por poco!", "¡Uf, justo!"][intentos.length - 1];
          fx.numero(ctx.ancho / 2, rej.y + fila * (rej.l + rej.sep) - 10, txt, MOSTAZA, 26);
          setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [VERDE, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1300);
        } else if (intentos.length >= 6) {
          perdido = true; ctx.sonar("derrota");
          setTimeout(() => { modo = "fin"; tFin = 0; }, 900);
        } else ctx.sonar("toque");
      };

      const pulsar = (k: string) => {
        if (ganado || perdido) return;
        if (k === ">") { enviar(); return; }
        if (k === "<") { if (actual) { actual = actual.slice(0, -1); ctx.sonar("toque"); } return; }
        if (actual.length < 5 && !volteo) { actual += k; pops[actual.length - 1] = 0; ctx.sonar("toque"); ctx.vibrar("suave"); }
      };

      // ---------------------------------------------------------------- dibujo
      const ficha = (c: CanvasRenderingContext2D, x: number, y: number, l: number, letra: string, color: string | null, esc = 1, escY = 1, fantasma = false) => {
        c.save(); c.translate(x + l / 2, y + l / 2); c.scale(esc, esc * escY);
        const r = { x: -l / 2, y: -l / 2 };
        c.fillStyle = TINTA; c.beginPath(); c.roundRect(r.x + 3, r.y + 4, l, l, 8); c.fill();
        c.fillStyle = color ?? (letra ? PAPEL : "rgba(243,227,195,0.3)"); c.beginPath(); c.roundRect(r.x, r.y, l, l, 8); c.fill();
        c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        if (letra) letras(c, letra.toUpperCase(), 0, 3, l * 0.56, fantasma ? "rgba(29,20,16,0.3)" : color ? PAPEL : TINTA, "center", !!color);
        c.restore();
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "palabra/pa_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, "Palabra de 5 letras", `${Math.min(6, intentos.length + (ganado || perdido ? 0 : 1))}/6`, "intento");
        const tecAlto = 3 * 54 + 8, abajo = 84;
        const zonaAlto = alto - 96 - tecAlto - abajo - 10;
        const sep = 7, l = Math.min((ancho - 40 - sep * 4) / 5, (zonaAlto - sep * 5) / 6);
        rej = { x: (ancho - (l * 5 + sep * 4)) / 2, y: 96 + (zonaAlto - (l * 6 + sep * 5)) / 2, l, sep };
        if (tAviso > 0) tAviso -= dt;
        for (let f = 0; f < 6; f++) {
          const intento = intentos[f], esActual = f === intentos.length && !ganado && !perdido;
          const ev = intento ? evaluar(intento, sol) : null;
          let dx = 0;
          if (esActual && tAviso > 1.3) dx = Math.sin(reloj * 60) * 8 * ((tAviso - 1.3) / 0.3);
          for (let k = 0; k < 5; k++) {
            const x = rej.x + k * (l + sep) + dx, y = rej.y + f * (l + sep);
            if (ev) {
              // Volteo letra a letra: se estrecha, cambia de color y se abre
              let escY = 1, color: string | null = COLOR[ev[k]];
              if (volteo && volteo.fila === f) {
                const tk = volteo.t * 3 - k * 0.45;
                if (tk < 0) color = null; else if (tk < 1) { escY = Math.abs(Math.cos(tk * Math.PI)); if (tk < 0.5) color = null; }
              }
              let sy = 0;
              if (saltoFila === f) { const tk = tSalto * 3 - k * 0.25; if (tk > 0 && tk < 1) sy = -Math.sin(tk * Math.PI) * l * 0.35; }
              ficha(c, x, y + sy, l, intento[k], color, 1, escY);
            } else if (esActual) {
              const letra = actual[k] ?? "";
              let esc = 1;
              if (letra && pops[k] !== undefined && pops[k] < 1) { pops[k] += dt * 5; esc = 1 + Math.sin(pops[k] * Math.PI) * 0.12; }
              if (!letra && reveladas[k]) ficha(c, x, y, l, reveladas[k], null, 1, 1, true);
              else ficha(c, x, y, l, letra, null, esc);
            } else ficha(c, x, y, l, "", null);
          }
        }
        if (volteo) {
          const antes = Math.floor(volteo.t * 3 / 0.45);
          volteo.t += dt;
          const ahora = Math.floor(volteo.t * 3 / 0.45);
          if (ahora !== antes && ahora <= 4) ctx.sonar("cartas");
          if (volteo.t * 3 > 4 * 0.45 + 1) alTerminarVolteo();
        }
        if (saltoFila >= 0) tSalto += dt;
        if (tAviso > 0 && aviso) {
          const w = Math.min(ancho - 40, 280);
          c.globalAlpha = Math.min(1, tAviso * 3);
          panel(c, (ancho - w) / 2, rej.y - 6, w, 44, TINTA, 12);
          letras(c, aviso, ancho / 2, rej.y + 16, 16, PAPEL, "center", false);
          c.globalAlpha = 1;
        }
        // Teclado: cada tecla con el mejor color que se sabe de esa letra
        const est = teclado(intentos.filter((_, i) => !(volteo && i === volteo.fila)), sol);
        const ty = alto - abajo - tecAlto, kw = (ancho - 12) / 10;
        teclas = [];
        FILAS.forEach((filaT, fi) => {
          const ks = [...filaT];
          const anchos = ks.map((k) => (k === "<" || k === ">" ? kw * 1.5 : kw));
          const totalW = anchos.reduce((a, b) => a + b, 0);
          let x = (ancho - totalW) / 2;
          ks.forEach((k, i) => {
            const z = { x: x + 2, y: ty + fi * 54, w: anchos[i] - 4, h: 48 };
            const e = est[k];
            panel(c, z.x, z.y, z.w, z.h, e ? COLOR[e] : k === ">" ? MOSTAZA : PAPEL, 8);
            const txt = k === "<" ? "⌫" : k === ">" ? "Enviar" : k.toUpperCase();
            letras(c, txt, z.x + z.w / 2, z.y + z.h / 2 + 2, k === ">" ? 13 : 18, e ? PAPEL : TINTA, "center", !!e);
            teclas.push({ k, z });
            x += anchos[i];
          });
        });
        Object.assign(zonas, botonera(c, ancho, alto, [
          { id: "mapa", txt: "Mapa" },
          { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && Object.keys(reveladas).length < 4 },
        ], 120));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
      };

      /** Pista: descubre una letra que aún no se sabe en su sitio (sale en gris en la fila actual). */
      const darPista = () => {
        if (g.pistas <= 0 || ganado || perdido) { ctx.sonar("error"); return; }
        const sabidas = new Set<number>();
        intentos.forEach((p) => evaluar(p, sol).forEach((e, i) => { if (e === "bien") sabidas.add(i); }));
        const libres = [0, 1, 2, 3, 4].filter((i) => !sabidas.has(i) && !reveladas[i]);
        if (!libres.length) { avisar("Ya sabes todas las letras"); return; }
        const i = libres[Math.floor(Math.random() * libres.length)];
        reveladas[i] = sol[i]; g.pistas--; datos.guardar(g); ctx.sonar("subir");
        fx.estallido(rej.x + i * (rej.l + rej.sep) + rej.l / 2, rej.y + intentos.length * (rej.l + rej.sep) + rej.l / 2, MOSTAZA, 14, 1);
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
          if (dentro(x, y, zonas.pista)) { darPista(); return; }
          const t = teclas.find((k) => dentro(x, y, k.z));
          if (t) pulsar(normalizar(t.k) || t.k);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasDe(intentos.length), lineas: [`«${sol.toUpperCase()}» en ${intentos.length} ${intentos.length === 1 ? "intento" : "intentos"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Casi!", estrellas: 0, lineas: [`Era «${sol.toUpperCase()}»`, "Prueba otra vez el nivel"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
