// Carrera Loca: carreras en falso 3D (como los arcade clásicos) con el estilo común de los años 30.
// Taller (mejoras con las monedas que ganas) → cuenta atrás → carrera contra 4 rivales → podio con estrellas.
// Mantén pulsado a la izquierda o a la derecha para girar; el botón del centro es el nitro.

import { arrancar, type DefJuego } from "./marco";
import {
  ANCHO, MAX_MEJORA, MEJORAS, RIVALES, SEG, avanzar, estrellasDe, garajeNuevo, nueva, precioMejora, premio, puesto, segmentoEn,
  temaDe, velMax, type Estado, type Garaje, type Mejora, type Tema,
} from "./carrera-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, arte, barra, boton, dentro, goma, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";

const A = (n: string) => `carrera/${n}`;
const PROF = 0.84;          // profundidad de cámara (campo de visión de ~100º)
const ALTURA = 1100;        // altura de la cámara
const DIBUJO = 160;         // segmentos que se dibujan hacia delante
const NOMBRES_TEMA: Record<Tema, string> = { campo: "Campiña", desierto: "Desierto", noche: "Ciudad de noche" };
const COLOR: Record<Tema, { hierba: [string, string]; carretera: [string, string]; niebla: string; borde: [string, string] }> = {
  campo: { hierba: ["#93b24c", "#84a443"], carretera: ["#706b62", "#67635b"], niebla: "#eadbb5", borde: [ROJO, PAPEL] },
  desierto: { hierba: ["#e2b66c", "#d5a85d"], carretera: ["#7d6d5c", "#746556"], niebla: "#f2dcaa", borde: [ROJO, PAPEL] },
  noche: { hierba: ["#3f5b3b", "#37503a"], carretera: ["#4b4752", "#44404b"], niebla: "#2b2542", borde: [MOSTAZA, "#2b2542"] },
};
const TAM_COSA: Record<string, number> = { arbol: 2600, pino: 3000, cartel: 2600, casa: 3400, molino: 4200, roca: 1500, cactus: 2400, farola: 2600 };

export function precargarCarrera(): void {
  precargar(["coche", "rival_0", "rival_1", "rival_2", "rival_3", "arbol", "pino", "cartel", "casa", "molino", "roca", "cactus", "farola",
    "nitro", "moneda", "mancha", "meta", "cielo_campo", "cielo_desierto", "cielo_noche"].map(A));
}

interface Guardado { hasta: number; estrellas: Record<number, number>; g: Garaje; monedas: number }
const CLAVE = "pp-carrera";
function leer(): Guardado {
  try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g && g.hasta) return { ...g, g: { ...garajeNuevo(), ...g.g } }; } catch { /* nada */ }
  return { hasta: 1, estrellas: {}, g: garajeNuevo(), monedas: 0 };
}
function guardar(g: Guardado): void { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } }

interface P { x: number; y: number; w: number; escala: number }

export const juegoCarrera: DefJuego = {
  id: "pp-carrera", titulo: "Carrera Loca", descripcion: "Carreras de coches antiguos contra 4 rivales. Gana monedas, mejora tu coche en el taller y sube de circuito.",
  imagen: "arte/carrera/coche.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarCarrera();
    return arrancar(lienzo, "pp-carrera", base.toque, (ctx) => {
      let g = leer();
      let modo: "taller" | "carrera" = "taller";
      let elegido = g.hasta;
      let e: Estado = nueva(elegido, g.g);
      let fx = new Efectos();
      const dedos = new Map<number, "izq" | "der" | "nitro">();
      let zonas: Record<string, Zona> = {};
      let cielo = 0, temblor = 0, aviso = { txt: "", t: 0 }, tFin = 0, ganadas = 0, reloj = 0, ultimaCuenta = 4;

      const empezar = (n: number) => {
        elegido = n; e = nueva(n, g.g); modo = "carrera"; fx = new Efectos(); tFin = 0; ultimaCuenta = 4; dedos.clear();
        ctx.sonar("toque");
      };
      const mostrar = (txt: string) => { aviso = { txt, t: 1.4 }; };

      // ---------------------------------------------------------------- carretera
      const proyectar = (wx: number, wy: number, wz: number, camX: number, camY: number, camZ: number): P => {
        const cz = wz - camZ;
        const escala = PROF / Math.max(0.0001, cz);
        const { ancho, alto } = ctx;
        return { x: ancho / 2 + escala * (wx - camX) * ancho / 2, y: alto / 2 - escala * (wy - camY) * alto / 2, w: escala * ANCHO * ancho / 2, escala };
      };
      const poligono = (x1: number, y1: number, w1: number, x2: number, y2: number, w2: number, color: string) => {
        const { c } = ctx;
        c.fillStyle = color; c.beginPath();
        c.moveTo(x1 - w1, y1); c.lineTo(x2 - w2, y2); c.lineTo(x2 + w2, y2); c.lineTo(x1 + w1, y1); c.closePath(); c.fill();
      };

      const dibujarCarrera = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const tema = e.c.tema, col = COLOR[tema];
        const segs = e.c.segmentos, total = segs.length;
        const base = segmentoEn(e.c, e.z), pct = (e.z % SEG) / SEG;
        const yJugador = base.y1 + (base.y2 - base.y1) * pct;
        const camY = ALTURA + yJugador, camZ = e.z - SEG * 1.2;
        // Cielo panorámico que se mueve con las curvas
        cielo += base.curva * (e.vel / velMax(e.g)) * dt * 0.012;
        const img = arte(A(`cielo_${tema}`));
        const hor = alto * 0.5;
        c.fillStyle = col.niebla; c.fillRect(0, 0, ancho, alto);
        if (img) {
          const h = hor + 30, w = (img.naturalWidth * h) / img.naturalHeight;
          let x = -((cielo * w) % w); if (x > 0) x -= w;
          for (; x < ancho; x += w) c.drawImage(img, x, 0, w, h);
        }
        // Segmentos de delante a atrás (de cerca a lejos), recortando lo que tapan las colinas
        let x = 0, dx = -(base.curva * pct), maxY = alto;
        const vistos: { p1: P; p2: P; clip: number; i: number; vuelta: number }[] = [];
        for (let n = 0; n < DIBUJO; n++) {
          const idx = base.i + n;
          const s = segs[idx % total], vuelta = idx >= total ? e.c.largo : 0;
          const p1 = proyectar(0, s.y1, s.i * SEG + vuelta, e.x * ANCHO - x, camY, camZ);
          const p2 = proyectar(0, s.y2, (s.i + 1) * SEG + vuelta, e.x * ANCHO - x - dx, camY, camZ);
          x += dx; dx += s.curva;
          vistos.push({ p1, p2, clip: maxY, i: idx, vuelta });
          if (p1.escala <= 0 || s.i * SEG + vuelta - camZ <= PROF || p2.y >= maxY || p2.y >= p1.y) continue;
          const par = Math.floor(s.i / 3) % 2;
          c.fillStyle = col.hierba[par]; c.fillRect(0, p2.y, ancho, p1.y - p2.y + 1);
          poligono(p1.x, p1.y, p1.w * 1.14, p2.x, p2.y, p2.w * 1.14, col.borde[par]);
          poligono(p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, col.carretera[par]);
          if (par) { // rayas del centro
            poligono(p1.x, p1.y, p1.w * 0.025, p2.x, p2.y, p2.w * 0.025, PAPEL);
          }
          if (idx === total - 2 || idx === 2) { // línea de meta / salida a cuadros
            for (let k = 0; k < 16; k++) {
              const a = -1 + (k / 8), b = a + 1 / 8;
              c.fillStyle = k % 2 ? TINTA : PAPEL;
              c.beginPath(); c.moveTo(p1.x + p1.w * a, p1.y); c.lineTo(p2.x + p2.w * a, p2.y); c.lineTo(p2.x + p2.w * b, p2.y); c.lineTo(p1.x + p1.w * b, p1.y); c.fill();
            }
          }
          const niebla = Math.pow(n / DIBUJO, 1.6) * 0.9;
          if (niebla > 0.02) { c.globalAlpha = niebla; c.fillStyle = col.niebla; c.fillRect(0, p2.y, ancho, p1.y - p2.y + 1); c.globalAlpha = 1; }
          maxY = p2.y;
        }
        // Cosas, recogibles y rivales de lejos a cerca
        const tiempo = reloj;
        const dibujarEn = (ruta: string, p: P, wx: number, tamMundo: number, clip: number, o: { espejo?: boolean; estirar?: number; alfa?: number } = {}) => {
          const tam = p.escala * tamMundo * ancho / 2;
          if (tam < 2) return;
          const sx = p.x + p.escala * wx * ANCHO * ancho / 2;
          const i = arte(ruta);
          c.save();
          c.beginPath(); c.rect(0, 0, ancho, clip); c.clip();
          if (i) {
            const k = tam / Math.max(i.naturalWidth, i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k * (o.estirar ?? 1);
            if (o.alfa !== undefined) c.globalAlpha = o.alfa;
            c.translate(sx, p.y); if (o.espejo) c.scale(-1, 1);
            c.drawImage(i, -w / 2, -h, w, h);
          } else { c.fillStyle = MOSTAZA; c.fillRect(sx - tam / 4, p.y - tam / 2, tam / 2, tam / 2); }
          c.restore();
        };
        for (let n = vistos.length - 1; n > 0; n--) {
          const v = vistos[n], s = segs[v.i % total];
          if (v.p1.escala <= 0 || s.i * SEG + v.vuelta - camZ <= PROF) continue;
          for (const k of s.cosas) dibujarEn(A(k.tipo), v.p1, k.x, TAM_COSA[k.tipo], v.clip, { espejo: k.x < 0 && k.tipo !== "cartel" });
          for (const r of s.recogibles) {
            if (r.cogido) continue;
            if (r.tipo === "mancha") dibujarEn(A("mancha"), v.p1, r.x, 700, v.clip, { estirar: 0.35 });
            else dibujarEn(A(r.tipo), v.p1, r.x, r.tipo === "moneda" ? 420 : 520, v.clip, { estirar: r.tipo === "moneda" ? Math.abs(Math.cos(tiempo * 4 + s.i)) * 0.8 + 0.2 : 1 });
          }
          if (v.i === total - 4 && !e.fin) dibujarEn(A("meta"), v.p1, 0, ANCHO * 2.6 / 1, v.clip);
          for (const r of e.rivales) {
            const ri = Math.floor(r.z / SEG);
            if (ri !== v.i) continue;
            const k = (r.z % SEG) / SEG;
            const p = { x: v.p1.x + (v.p2.x - v.p1.x) * k, y: v.p1.y + (v.p2.y - v.p1.y) * k, w: 0, escala: v.p1.escala + (v.p2.escala - v.p1.escala) * k };
            dibujarEn(A(`rival_${r.nombre}`), p, r.x, 900, v.clip, { estirar: goma(tiempo, r.nombre, 0.03) });
          }
        }
        // El coche del jugador
        const k = e.vel / velMax(e.g);
        const bote = Math.sin(tiempo * 30) * 2 * k + (Math.abs(e.x) > 1 ? Math.sin(tiempo * 50) * 4 : 0);
        const cx = ancho / 2 + (e.golpe > 0 ? Math.sin(tiempo * 80) * 6 : 0), cy = alto - 30 + bote;
        const tam = Math.min(ancho * 0.42, 190);
        if (e.nitroActivo > 0) { // llamas del nitro
          for (let i = 0; i < 2; i++) fx.estallido(e.x * 0 + cx - tam * 0.18 + i * tam * 0.36, cy - tam * 0.12, i % 2 ? MOSTAZA : ROJO, 1, 0.5);
        }
        c.beginPath(); c.ellipse(cx, cy - 4, tam * 0.42, tam * 0.08, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.35)"; c.fill();
        c.save(); c.translate(cx, cy); c.rotate(e.giro * 0.06 + (e.patina > 0 ? Math.sin(tiempo * 20) * 0.2 : 0));
        if (!sprite(c, A("coche"), 0, -tam / 2, tam, { estirar: goma(tiempo * 2, 0, 0.02) })) { c.fillStyle = ROJO; c.fillRect(-tam / 3, -tam * 0.6, tam * 0.66, tam * 0.5); }
        c.restore();
        // Polvo al ir por la cuneta y líneas de velocidad con el nitro
        if (Math.abs(e.x) > 1 && e.vel > 1000) fx.humo(e.z * 0 + cx + (Math.random() - 0.5) * tam * 0.6, cy - 10, 1);
        fx.dibujar(c, dt);
        if (e.nitroActivo > 0 || k > 0.95) {
          c.save(); c.globalAlpha = e.nitroActivo > 0 ? 0.55 : 0.2; c.strokeStyle = PAPEL; c.lineWidth = 2;
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2 + tiempo, r1 = Math.max(ancho, alto) * (0.35 + ((tiempo * 3 + i * 0.37) % 1) * 0.3);
            c.beginPath(); c.moveTo(ancho / 2 + Math.cos(a) * r1, alto / 2 + Math.sin(a) * r1); c.lineTo(ancho / 2 + Math.cos(a) * (r1 + 60), alto / 2 + Math.sin(a) * (r1 + 60)); c.stroke();
          }
          c.restore();
        }
      };

      const dibujarHud = () => {
        const { c, ancho, alto } = ctx;
        const p = puesto(e);
        letras(c, `${p}º`, 18, 46, 44, p === 1 ? MOSTAZA : PAPEL, "left");
        letras(c, `/${RIVALES + 1}`, 18 + (p >= 10 ? 70 : 52), 54, 20, PAPEL, "left");
        sprite(c, A("moneda"), ancho - 26, 38, 30);
        letras(c, String(e.monedas), ancho - 46, 39, 22, MOSTAZA, "right");
        letras(c, `${Math.round(e.vel / 100)} km/h`, ancho - 16, 72, 16, PAPEL, "right");
        // Progreso con los rivales
        const bx = 20, bw = ancho - 40, by = 92;
        barra(c, bx, by, bw, 10, e.z / e.c.largo, TEAL);
        for (const r of e.rivales) { c.beginPath(); c.arc(bx + bw * Math.min(1, r.z / e.c.largo), by + 5, 6, 0, Math.PI * 2); c.fillStyle = PAPEL_OSCURO; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke(); }
        c.beginPath(); c.arc(bx + bw * Math.min(1, e.z / e.c.largo), by + 5, 8, 0, Math.PI * 2); c.fillStyle = ROJO; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
        // Controles: flechas a los lados y nitro en el centro
        const izq = dedos.size && [...dedos.values()].includes("izq"), der = dedos.size && [...dedos.values()].includes("der");
        for (const [lado, activo, x] of [["◀", izq, 50], ["▶", der, ancho - 50]] as const) {
          c.globalAlpha = activo ? 0.9 : 0.45;
          c.beginPath(); c.arc(x, alto - 70, 36, 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          letras(c, lado, x, alto - 68, 26, TINTA, "center", false);
        }
        c.globalAlpha = 1;
        const zn = { x: ancho - 100, y: alto - 172, w: 88, h: 52 };
        const lleno = e.nitro >= 1;
        panel(c, zn.x, zn.y, zn.w, zn.h, e.nitroActivo > 0 ? MOSTAZA : lleno ? ROJO : PAPEL_OSCURO, 16);
        if (!sprite(c, A("nitro"), zn.x + 22, zn.y + 26, 34)) letras(c, "⚡", zn.x + 22, zn.y + 26, 20);
        letras(c, e.nitroActivo > 0 ? "¡YA!" : lleno ? "NITRO" : "—", zn.x + 58, zn.y + 28, 14, lleno || e.nitroActivo > 0 ? PAPEL : TINTA);
        zonas.nitro = zn;
        // Cuenta atrás
        if (e.cuenta > 0) {
          const n = Math.ceil(e.cuenta), f = e.cuenta % 1;
          letras(c, String(n), ancho / 2, alto * 0.36, 90 * (1 + f * 0.4), n === 1 ? MOSTAZA : PAPEL);
        } else if (e.t < 0.8) letras(c, "¡YA!", ancho / 2, alto * 0.36, 90 * (1 + (0.8 - e.t)), MOSTAZA);
        if (aviso.t > 0) { c.globalAlpha = Math.min(1, aviso.t * 2); letras(c, aviso.txt, ancho / 2, alto * 0.26, 30, MOSTAZA); c.globalAlpha = 1; }
      };

      // ---------------------------------------------------------------- taller
      const dibujarTaller = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const tema = temaDe(elegido);
        const ys = Math.max(250, alto * 0.4);
        const img = arte(A(`cielo_${tema}`));
        if (img) { const k = Math.max(ancho / img.naturalWidth, (ys + 20) / img.naturalHeight); c.drawImage(img, (ancho - img.naturalWidth * k) / 2, 0, img.naturalWidth * k, img.naturalHeight * k); }
        else { c.fillStyle = COLOR[tema].niebla; c.fillRect(0, 0, ancho, alto); }
        c.fillStyle = COLOR[tema].hierba[0]; c.fillRect(0, ys - 40, ancho, alto);
        c.fillStyle = COLOR[tema].carretera[0]; c.beginPath(); c.moveTo(ancho * 0.46, ys - 40); c.lineTo(ancho * 0.54, ys - 40); c.lineTo(ancho * 0.95, alto); c.lineTo(ancho * 0.05, alto); c.fill();
        letras(c, "Carrera Loca", ancho / 2, 44, 36, MOSTAZA);
        sprite(c, A("moneda"), ancho / 2 - 46, 82, 26);
        letras(c, `${g.monedas}`, ancho / 2 - 28, 83, 20, PAPEL, "left");
        // Coche girando un poco
        sprite(c, A("coche"), ancho / 2, ys - 80, Math.min(170, ancho * 0.45, ys - 110), { estirar: goma(reloj, 0, 0.04) });
        // Selector de circuito
        panel(c, 20, ys, ancho - 40, 88, PAPEL, 18);
        letras(c, `Circuito ${elegido}`, ancho / 2, ys + 22, 22, TINTA);
        letras(c, NOMBRES_TEMA[tema], ancho / 2, ys + 44, 14, TEAL, "center", false);
        const est = g.estrellas[elegido] ?? 0;
        for (let i = 0; i < 3; i++) { c.globalAlpha = i < est ? 1 : 0.25; const sx = ancho / 2 + (i - 1) * 26; if (!sprite(c, "comun/estrella", sx, ys + 68, 24)) letras(c, "★", sx, ys + 68, 16, MOSTAZA); }
        c.globalAlpha = 1;
        zonas.ant = { x: 20, y: ys, w: 70, h: 88 };
        letras(c, "◀", 44, ys + 44, 26, elegido > 1 ? TINTA : "#c8b58c", "center", false);
        zonas.sig = { x: ancho - 90, y: ys, w: 70, h: 88 };
        letras(c, "▶", ancho - 44, ys + 44, 26, elegido < g.hasta ? TINTA : "#c8b58c", "center", false);
        // Mejoras
        const y0 = ys + 98, h = 50;
        (Object.keys(MEJORAS) as Mejora[]).forEach((m, i) => {
          const y = y0 + i * (h + 6), nv = g.g[m], precio = precioMejora(nv);
          panel(c, 20, y, ancho - 40, h, PAPEL, 14);
          letras(c, MEJORAS[m].nombre, 34, y + 19, 16, TINTA, "left", false);
          c.font = "700 12px Nunito, sans-serif"; c.fillStyle = "#5a4430"; c.textAlign = "left"; c.fillText(MEJORAS[m].texto, 34, y + 37);
          for (let k = 0; k < MAX_MEJORA; k++) { c.beginPath(); c.roundRect(ancho * 0.45 + k * 14, y + 17, 10, 16, 3); c.fillStyle = k < nv ? TEAL : "rgba(29,20,16,0.15)"; c.fill(); }
          const zb = { x: ancho - 128, y: y + 8, w: 100, h: h - 16 };
          if (nv < MAX_MEJORA) boton(c, zb, `${precio}`, g.monedas >= precio ? MOSTAZA : PAPEL_OSCURO, 16);
          else letras(c, "MÁX", zb.x + zb.w / 2, zb.y + zb.h / 2, 16, TEAL, "center", false);
          zonas["m_" + m] = zb;
        });
        zonas.correr = boton(c, { x: 30, y: alto - 84, w: ancho - 60, h: 62 }, "¡A correr!", ROJO, 28);
        fx.dibujar(c, dt);
        if (aviso.t > 0) { c.globalAlpha = Math.min(1, aviso.t * 2); letras(c, aviso.txt, ancho / 2, alto * 0.4, 24, MOSTAZA); c.globalAlpha = 1; }
      };

      const terminar = () => {
        ganadas = premio(e);
        g.monedas += ganadas;
        const est = estrellasDe(e.puesto);
        g.estrellas[elegido] = Math.max(g.estrellas[elegido] ?? 0, est);
        if (e.puesto <= 3 && elegido === g.hasta) g.hasta++;
        guardar(g);
        ctx.guardarMejor(ganadas);
        if (e.puesto <= 3) ctx.nivel(elegido);
        if (e.puesto <= 3) { ctx.sonar("victoria"); ctx.vibrar("exito"); for (let i = 0; i < 40; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.4, [MOSTAZA, ROJO, TEAL][i % 3], 1, 2); }
        else { ctx.sonar("derrota"); ctx.vibrar("error"); }
      };

      return {
        tocar(x, y, dedo = 0) {
          const { ancho } = ctx;
          if (modo === "taller") {
            if (dentro(x, y, zonas.correr)) { empezar(elegido); return; }
            if (dentro(x, y, zonas.ant) && elegido > 1) { elegido--; ctx.sonar("toque"); return; }
            if (dentro(x, y, zonas.sig) && elegido < g.hasta) { elegido++; ctx.sonar("toque"); return; }
            for (const m of Object.keys(MEJORAS) as Mejora[]) if (dentro(x, y, zonas["m_" + m])) {
              const p = precioMejora(g.g[m]);
              if (g.g[m] < MAX_MEJORA && g.monedas >= p) {
                g.monedas -= p; g.g[m]++; guardar(g);
                ctx.sonar("cofre"); ctx.vibrar("exito"); mostrar(`¡${MEJORAS[m].nombre} nivel ${g.g[m]}!`);
                const z = zonas["m_" + m]; fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 16);
              } else ctx.sonar("error");
              return;
            }
            return;
          }
          if (e.fin) {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(e.puesto <= 3 ? Math.min(g.hasta, elegido + 1) : elegido);
            else if (dentro(x, y, zonas.salir)) { modo = "taller"; elegido = Math.min(g.hasta, e.puesto <= 3 ? elegido + 1 : elegido); }
            return;
          }
          if (dentro(x, y, zonas.nitro)) dedos.set(dedo, "nitro");
          else dedos.set(dedo, x < ancho / 2 ? "izq" : "der");
        },
        mover(x, y, dedo = 0) {
          if (modo !== "carrera" || !dedos.has(dedo) || dedos.get(dedo) === "nitro") return;
          dedos.set(dedo, x < ctx.ancho / 2 ? "izq" : "der");
        },
        soltar(_x, _y, dedo = 0) { dedos.delete(dedo); },
        fotograma(dt) {
          reloj += dt;
          aviso.t = Math.max(0, aviso.t - dt);
          if (modo === "taller") { dibujarTaller(dt); return; }
          const quiere = [...dedos.values()];
          const giro = (quiere.includes("der") ? 1 : 0) - (quiere.includes("izq") ? 1 : 0);
          const antes = e.cuenta;
          const s = avanzar(e, dt, giro, quiere.includes("nitro"));
          if (antes > 0 && Math.ceil(e.cuenta) !== ultimaCuenta) { ultimaCuenta = Math.ceil(e.cuenta); ctx.sonar(e.cuenta <= 0 ? "bocina" : "toque"); }
          if (s.moneda) { ctx.sonar("moneda"); fx.numero(ctx.ancho / 2, ctx.alto - 190, "+1", MOSTAZA, 18); }
          if (s.nitro) { ctx.sonar("nitro"); ctx.vibrar("exito"); temblor = 0.3; mostrar("¡NITRO!"); }
          if (s.mancha) { ctx.sonar("derrape"); mostrar("¡Aceite!"); }
          if (s.choque) { ctx.vibrar("error"); ctx.sonar("choque"); temblor = 0.4; fx.estallido(ctx.ancho / 2, ctx.alto - 80, PAPEL, 10); }
          if (s.adelanta) { mostrar(`¡${puesto(e)}º!`); ctx.sonar("moneda"); }
          if (s.meta) terminar();
          temblor = Math.max(0, temblor - dt);
          const { c } = ctx;
          c.save();
          if (temblor > 0) c.translate((Math.random() - 0.5) * 10 * temblor, (Math.random() - 0.5) * 10 * temblor);
          dibujarCarrera(dt);
          c.restore();
          if (!e.fin) dibujarHud();
          else {
            tFin += dt;
            const m = Math.floor(e.tiempoFinal / 60), sg = (e.tiempoFinal % 60).toFixed(1).padStart(4, "0");
            const z = tarjetaFin(c, ctx.ancho, ctx.alto, tFin, {
              titulo: e.puesto === 1 ? "¡Primer puesto!" : e.puesto <= 3 ? `¡${e.puesto}º puesto!` : `${e.puesto}º puesto`,
              estrellas: estrellasDe(e.puesto), record: false,
              lineas: [`Tiempo ${m}:${sg}`, `+${ganadas} monedas para el taller`, e.puesto <= 3 ? "" : "Quedas en el podio para pasar"].filter(Boolean),
              boton: e.puesto <= 3 ? "Siguiente circuito" : "Repetir", salir: "Al taller",
            });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};

