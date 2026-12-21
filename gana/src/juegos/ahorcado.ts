// Ahorcado en versión amable con el estilo común de los años 30: un globo que baja hacia el mar con cada fallo
// (suelta un saco de arena), palabra en fichas que se voltean, teclado con Ñ, pista, y el globo sube al ganar.

import { arrancar, type DefJuego } from "./marco";
import { ABC, adivinada, estrellasAhorcado, fallos, nivelAhorcado, type Ahorcado } from "./lote7-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, botonera, cabecera, fondoPintado, progreso, rebote, superado } from "./puzle";

export function precargarAhorcado(): void { precargar(["ahorcado/ah_fondo", "ahorcado/ah_mapa", "ahorcado/ah_globo", "ahorcado/ah_saco"]); }
const datos = progreso("pp-ahorcado");

export const juegoAhorcado: DefJuego = {
  id: "pp-ahorcado", titulo: "Ahorcado", descripcion: "Adivina la palabra letra a letra antes de que el globo caiga al mar. Cada fallo suelta un saco.",
  imagen: "arte/ahorcado/ah_globo.webp", color: ROJO,
  crear(lienzo, base) {
    precargarAhorcado();
    return arrancar(lienzo, "pp-ahorcado", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "ahorcado/ah_mapa", titulo: "Ahorcado" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, reintento = 0, a: Ahorcado = nivelAhorcado(1), dichas = new Set<string>(), tFin = 0, ganado = false, perdido = false;
      let globoY = 0, subida = 0, sacos: { x: number; y: number; vy: number; g: number }[] = [], volteo: Record<number, number> = {}, tSplash = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, teclas: { l: string; z: Zona }[] = [], reloj = 0;
      let escena = { x: 0, y: 0, w: 0, h: 0 };

      const empezar = (k: number) => {
        reintento = k === n && perdido ? reintento + 1 : 0;
        n = k; a = nivelAhorcado(k, reintento); dichas = new Set(); ganado = false; perdido = false; globoY = 0; subida = 0; sacos = []; volteo = {}; tSplash = -1;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const nf = () => fallos(a.palabra, dichas);

      const decir = (l: string) => {
        if (ganado || perdido || dichas.has(l)) return;
        dichas.add(l);
        if (a.palabra.includes(l)) {
          [...a.palabra].forEach((x, i) => { if (x === l) volteo[i] = -i * 0.06; });
          ctx.sonar("moneda"); ctx.vibrar("suave");
          if (adivinada(a.palabra, dichas)) {
            ganado = true; subida = 0;
            superado(g, n, estrellasAhorcado(nf())); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
            ctx.sonar("combo");
            setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.3, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 1300);
          }
        } else {
          // Fallo: suelta un saco y el globo baja
          sacos.push({ x: escena.x + escena.w / 2 + 18, y: escena.y + 40 + globoY * (escena.h - 110) + 70, vy: 0, g: 0 });
          temblor.sacudir(4, 0.15); ctx.sonar("error"); ctx.vibrar("error");
          if (nf() >= a.fallosMax) { perdido = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 1500); }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        fondoPintado(c, ancho, alto, "ahorcado/ah_fondo", 0.35);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Tema: ${a.tema}`, `${a.fallosMax - nf()}`, "sacos", { txt: `${a.palabra.length} letras`, color: MOSTAZA });
        // Escena: cielo, mar con olas, globo que baja según los fallos (y sube al ganar)
        escena = { x: 16, y: 96, w: ancho - 32, h: Math.min(260, alto * 0.32) };
        c.save(); c.beginPath(); c.roundRect(escena.x, escena.y, escena.w, escena.h, 14); c.clip();
        const cielo = c.createLinearGradient(0, escena.y, 0, escena.y + escena.h); cielo.addColorStop(0, "#9fd3d6"); cielo.addColorStop(1, "#f3e3c3");
        c.fillStyle = cielo; c.fillRect(escena.x, escena.y, escena.w, escena.h);
        const mar = escena.y + escena.h - 34;
        c.fillStyle = "#3f7f9a"; c.beginPath(); c.moveTo(escena.x, escena.y + escena.h);
        for (let x = escena.x; x <= escena.x + escena.w; x += 8) c.lineTo(x, mar + Math.sin(x * 0.05 + reloj * 2) * 4);
        c.lineTo(escena.x + escena.w, escena.y + escena.h); c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        const meta = nf() / a.fallosMax;
        globoY += (meta - globoY) * Math.min(1, dt * 2);
        if (ganado) subida += dt;
        const gy = escena.y + 70 + globoY * (escena.h - 120) - subida * 160 + Math.sin(reloj * 1.5) * 4;
        if (perdido && globoY > 0.97 && tSplash < 0) { tSplash = 0; fx.estallido(escena.x + escena.w / 2, mar, "#bfe3ef", 30, 1.4); ctx.sonar("explosion"); temblor.sacudir(8, 0.3); }
        sprite(c, "ahorcado/ah_globo", escena.x + escena.w / 2, gy, 140, { giro: Math.sin(reloj) * 0.04 });
        // Sacos que quedan colgando de la cesta
        for (let k = 0; k < a.fallosMax - nf(); k++) sprite(c, "ahorcado/ah_saco", escena.x + escena.w / 2 - 30 + (k % 4) * 20, gy + 66 + Math.floor(k / 4) * 14, 22);
        for (const s of sacos) { s.vy += 900 * dt; s.y += s.vy * dt; s.g += dt * 6; sprite(c, "ahorcado/ah_saco", s.x, s.y, 24, { giro: s.g }); if (s.y > mar && s.vy > 0) { fx.estallido(s.x, mar, "#bfe3ef", 6, 0.5); s.vy = -9999; } }
        sacos = sacos.filter((s) => s.vy > -9000);
        c.restore();
        c.beginPath(); c.roundRect(escena.x, escena.y, escena.w, escena.h, 14); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
        // Palabra: fichas de papel que se voltean al acertar
        const L = a.palabra.length, fw = Math.min(40, (ancho - 30) / L - 4), py = escena.y + escena.h + 22;
        [...a.palabra].forEach((l, i) => {
          const x = (ancho - L * (fw + 4)) / 2 + i * (fw + 4), vista = dichas.has(l) || perdido;
          let v = volteo[i] ?? 1; if (v < 1) { v += dt * 4; volteo[i] = v; }
          const k = Math.max(0, v), esc = Math.abs(Math.cos(Math.min(1, k) * Math.PI));
          c.save(); c.translate(x + fw / 2, py + fw * 0.6); c.scale(1, vista && k < 1 ? (k < 0.5 ? esc : esc) : 1);
          panel(c, -fw / 2, -fw * 0.6, fw, fw * 1.2, vista ? (dichas.has(l) ? PAPEL : "#e9a08e") : PAPEL_OSCURO, 8);
          if (vista && (k >= 0.5 || volteo[i] === undefined)) letras(c, l, 0, 3, fw * 0.62 * rebote(Math.min(1, k)), TINTA, "center", false);
          c.restore();
        });
        // Teclado: 27 letras en 3 filas de 9
        const ty = py + fw * 1.2 + 24, kw = (ancho - 16) / 9, kh = Math.min(48, (alto - 86 - ty) / 3 - 6);
        teclas = [];
        [...ABC].forEach((l, i) => {
          const z = { x: 8 + (i % 9) * kw + 2, y: ty + Math.floor(i / 9) * (kh + 6), w: kw - 4, h: kh };
          const usada = dichas.has(l), bien = usada && a.palabra.includes(l);
          panel(c, z.x, z.y, z.w, z.h, usada ? (bien ? "#7a9a3a" : "#8a7a60") : PAPEL, 8);
          letras(c, l, z.x + z.w / 2, z.y + z.h / 2 + 2, 18, usada ? PAPEL : TINTA, "center", usada);
          teclas.push({ l, z });
        });
        Object.assign(zonas, botonera(c, ancho, alto, [{ id: "mapa", txt: "Mapa" }, { id: "pista", txt: "Pista", num: g.pistas, activo: g.pistas > 0 && !ganado && !perdido }], 120));
        fx.dibujar(c, dt);
        if (sacudido) c.restore();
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
          if (dentro(x, y, zonas.pista)) {
            const falta = [...a.palabra].find((l) => !dichas.has(l));
            if (g.pistas <= 0 || !falta || ganado || perdido) { ctx.sonar("error"); return; }
            g.pistas--; datos.guardar(g); ctx.sonar("subir"); decir(falta); return;
          }
          const t = teclas.find((k) => dentro(x, y, k.z));
          if (t) decir(t.l);
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const k = mapa.soltar(x, y, g); if (k) empezar(k); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellasAhorcado(nf()), lineas: [`«${a.palabra}»`, nf() ? `${nf()} ${nf() === 1 ? "fallo" : "fallos"}` : "Sin un fallo"], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Al agua!", lineas: [`Era «${a.palabra}»`, "Prueba con otra palabra"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
