// Burbujas (tipo Bubble Shooter) con el estilo común de los años 30: mapa de niveles, objetivos (despejar, liberar
// pájaros, puntos), techo que baja, bombas, arcoíris, piedras y potenciadores. Arrastra para apuntar y suelta para
// disparar; toca el cañón para cambiar la burbuja por la siguiente.

import { arrancar, type DefJuego } from "./marco";
import {
  ALTO_FILA, ANCHO, FILAS_MAX, bajarTecho, centro, colocar, crear, cumplido, cuantas, estrellasDe, nivel, perdido, semilla,
  siguiente, trayectoria, type Bola, type Nivel, type Tablero,
} from "./burbujas-logica";
import { Efectos, MOSTAZA, PAPEL, PAPEL_OSCURO, ROJO, TEAL, TINTA, arte, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";

const A = (n: string) => `burbujas/${n}`;
const COLOR = ["#d9412b", "#2f8f83", "#e8b33a", "#4f6fa8", "#7a9a3a", "#8e5bb5"];
const MADERA = "#6b4428";
export function precargarBurbujas(): void {
  precargar(["bu_0", "bu_1", "bu_2", "bu_3", "bu_4", "bu_5", "bu_bomba", "bu_arcoiris", "bu_piedra", "bu_canon", "bu_pajaro", "bu_fondo", "bu_mapa"].map(A));
}

interface Guardado { hasta: number; estrellas: Record<number, number>; bomba: number; arcoiris: number }
const CLAVE = "pp-burbujas";
function leer(): Guardado {
  try { const g = JSON.parse(localStorage.getItem(CLAVE) ?? ""); if (g && g.hasta) return g; } catch { /* nada */ }
  return { hasta: 1, estrellas: {}, bomba: 2, arcoiris: 2 };
}
function guardar(g: Guardado): void { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* nada */ } }

interface Cae { x: number; y: number; vx: number; vy: number; b: Bola; r: number }
interface Pop { x: number; y: number; t: number; b: Bola }

export const juegoBurbujas: DefJuego = {
  id: "pp-burbujas", titulo: "Burbujas", descripcion: "Apunta, rebota y junta 3 del mismo color. Libera a los pájaros y supera cientos de niveles.",
  imagen: "arte/burbujas/bu_0.webp", color: ROJO,
  crear(lienzo, base) {
    precargarBurbujas();
    return arrancar(lienzo, "pp-burbujas", base.toque, (ctx) => {
      let g = leer();
      const mapa = new MapaNiveles({ fondo: A("bu_mapa"), titulo: "Burbujas" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let niv: Nivel = nivel(1), t: Tablero = crear(niv, Math.random), az = Math.random;
      let actual: Bola = { tipo: "color", color: 0 }, prox: Bola = { tipo: "color", color: 1 };
      let disparos = 0, puntos = 0, libres = 0, sinExplotar = 0, ganado = false, estrellas = 0, tFin = 0, final = 0;
      let apunta: number | null = null, vuelo: { pts: [number, number][]; i: number; x: number; y: number; celda: [number, number] | null; b: Bola } | null = null;
      let caen: Cae[] = [], pops: Pop[] = [], fx = new Efectos(), temblor = 0, aviso = { txt: "", t: 0 };
      let geo = { x0: 0, y0: 0, s: 1 }, zonas: Record<string, Zona> = {};
      let bajando = 0;

      const P = (ux: number, uy: number): [number, number] => [geo.x0 + ux * geo.s, geo.y0 + uy * geo.s];
      const cannon = () => ({ ux: ANCHO / 2, uy: 1 + FILAS_MAX * ALTO_FILA + 2.2 });
      const mostrar = (txt: string) => { aviso = { txt, t: 1.6 }; };

      const empezar = (n: number) => {
        niv = nivel(n); az = semilla(Date.now() % 100000);
        t = crear(niv, semilla(n * 977 + 3));
        actual = siguiente(t, niv.colores, az); prox = siguiente(t, niv.colores, az);
        disparos = niv.disparos; puntos = 0; libres = 0; sinExplotar = 0; ganado = false; final = 0;
        vuelo = null; caen = []; pops = []; fx = new Efectos(); modo = "juego"; apunta = null;
        ctx.sonar("toque");
      };

      const angulo = (x: number, y: number): number | null => {
        const [cx, cy] = P(cannon().ux, cannon().uy);
        if (y > cy - 10) return null;
        const a = Math.atan2(x - cx, cy - y);
        return Math.max(-1.38, Math.min(1.38, a));
      };

      const disparar = (a: number) => {
        const { ux, uy } = cannon();
        const tr = trayectoria(t, ux, uy, a);
        if (!tr.celda) return;
        vuelo = { pts: tr.puntos, i: 0, x: ux, y: uy, celda: tr.celda, b: actual };
        actual = prox; prox = siguiente(t, niv.colores, az);
        disparos--;
        ctx.sonar("toque");
      };

      const llegar = () => {
        const v = vuelo!; vuelo = null;
        const [r, c] = v.celda!;
        const res = colocar(t, r, c, v.b);
        puntos += res.puntos; libres += res.pajaros;
        for (const [rr, cc, b] of res.explotan) {
          const [x, y] = centro(t, rr, cc); pops.push({ x, y, t: 0, b });
          const [px, py] = P(x, y); fx.estallido(px, py, b.tipo === "color" ? COLOR[b.color] : b.tipo === "pajaro" ? "#7fb7e6" : PAPEL, 6);
          if (b.tipo === "pajaro") fx.numero(px, py - 20, "¡Libre!", MOSTAZA, 18);
        }
        for (const [rr, cc, b] of res.caen) {
          const [x, y] = centro(t, rr, cc); caen.push({ x, y, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 4, b, r: 0 });
        }
        if (res.bomba) { temblor = 0.35; ctx.sonar("explosion"); ctx.vibrar("exito"); }
        else if (res.explotan.length) { ctx.sonar(res.caen.length > 3 ? "combo" : "cristal"); ctx.vibrar("suave"); }
        else { ctx.sonar("golpe"); sinExplotar++; }
        if (res.caen.length) { const [px, py] = P(ANCHO / 2, 6); fx.numero(px, py, `+${res.caen.length * 25}`, MOSTAZA, 24); }
        if (res.explotan.length) sinExplotar = 0;
        if (niv.bajaCada && sinExplotar >= niv.bajaCada) { bajarTecho(t, niv.colores, az); sinExplotar = 0; bajando = 0.3; ctx.sonar("golpe"); mostrar("¡Baja el techo!"); }
        // La siguiente bola no puede ser de un color que ya no está
        const vivos = new Set(t.filas.flatMap((f) => f.celdas.filter((b) => b?.tipo === "color").map((b) => b!.color)));
        if (actual.tipo === "color" && vivos.size && !vivos.has(actual.color)) actual = siguiente(t, niv.colores, az);
        if (prox.tipo === "color" && vivos.size && !vivos.has(prox.color)) prox = siguiente(t, niv.colores, az);
        if (cumplido(niv, t, libres, puntos)) {
          // Lo que queda cae solo y los disparos que sobran dan puntos
          t.filas.forEach((f, rr) => f.celdas.forEach((b, cc) => { if (b) { const [x, y] = centro(t, rr, cc); caen.push({ x, y, vx: (Math.random() - 0.5) * 6, vy: -3, b, r: 0 }); f.celdas[cc] = null; } }));
          if (niv.objetivo.tipo === "despejar") mostrar("¡Limpieza!");
          final = 0.6; ctx.sonar("subir");
        } else if (perdido(t) || disparos <= 0) terminar(false);
      };

      const terminar = (gano: boolean) => {
        ganado = gano; modo = "fin"; tFin = 0;
        if (gano) {
          estrellas = estrellasDe(niv, puntos);
          g.estrellas[niv.n] = Math.max(g.estrellas[niv.n] ?? 0, estrellas);
          if (g.hasta === niv.n) { g.hasta++; if (niv.n % 3 === 0) g.bomba++; if (niv.n % 4 === 0) g.arcoiris++; }
          guardar(g); ctx.guardarMejor(puntos); ctx.nivel(niv.n);
          ctx.sonar("victoria"); ctx.vibrar("exito");
          for (let i = 0; i < 50; i++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, COLOR[i % 6], 1, 2);
        } else { ctx.sonar("derrota"); ctx.vibrar("error"); }
      };

      // ---------------------------------------------------------------- dibujo
      const bola = (c: CanvasRenderingContext2D, b: Bola, px: number, py: number, tam: number, alfa = 1) => {
        c.globalAlpha = alfa;
        const ruta = b.tipo === "color" ? A(`bu_${b.color}`) : b.tipo === "pajaro" ? null : A(`bu_${b.tipo}`);
        if (b.tipo === "pajaro") {
          c.beginPath(); c.arc(px, py, tam * 0.48, 0, Math.PI * 2); c.fillStyle = "rgba(200,230,255,0.45)"; c.fill();
          c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
          if (!sprite(c, A("bu_pajaro"), px, py + 1, tam * 0.8, { estirar: 1 + Math.sin(performance.now() / 200 + px) * 0.04 })) letras(c, "🐦", px, py, tam * 0.5);
          c.beginPath(); c.arc(px - tam * 0.18, py - tam * 0.2, tam * 0.08, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.8)"; c.fill();
        } else if (!ruta || !sprite(c, ruta, px, py, tam)) {
          c.beginPath(); c.arc(px, py, tam * 0.46, 0, Math.PI * 2);
          c.fillStyle = b.tipo === "color" ? COLOR[b.color] : b.tipo === "piedra" ? "#8a8278" : b.tipo === "bomba" ? TINTA : MOSTAZA; c.fill();
          c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        }
        c.globalAlpha = 1;
      };

      const dibujarObjetivo = (c: CanvasRenderingContext2D, x: number, y: number) => {
        const o = niv.objetivo;
        if (o.tipo === "pajaros") {
          sprite(c, A("bu_pajaro"), x + 14, y, 30);
          const falta = Math.max(0, o.cant - libres);
          letras(c, falta ? `${falta}` : "✓", x + 34, y + 1, 20, falta ? PAPEL : TEAL, "left");
        } else if (o.tipo === "puntos") {
          sprite(c, "comun/estrella", x + 14, y, 26);
          letras(c, `${Math.max(0, o.meta - puntos)}`, x + 32, y + 1, 18, PAPEL, "left");
        } else {
          letras(c, `Despeja: ${Math.max(0, cuantas(t, (b) => b.tipo !== "piedra") - 3)}`, x, y + 1, 16, PAPEL, "left");
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        const fondo = arte(A("bu_fondo"));
        if (fondo) { const k = Math.max(ancho / fondo.naturalWidth, alto / fondo.naturalHeight); c.drawImage(fondo, (ancho - fondo.naturalWidth * k) / 2, (alto - fondo.naturalHeight * k) / 2, fondo.naturalWidth * k, fondo.naturalHeight * k); }
        else { c.fillStyle = "#3a2516"; c.fillRect(0, 0, ancho, alto); }
        // Geometría: el tablero ocupa el ancho; el cañón abajo
        const s = Math.min((ancho - 16) / ANCHO, (alto - 130 - 120) / (1 + FILAS_MAX * ALTO_FILA + 3.5));
        geo = { x0: (ancho - ANCHO * s) / 2, y0: 118 + (bajando > 0 ? -bajando / 0.3 * ALTO_FILA * s : 0), s };
        let tx = 0;
        if (temblor > 0) { temblor -= dt; tx = (Math.random() - 0.5) * 10 * temblor; }
        bajando = Math.max(0, bajando - dt);
        // Marco del tablero
        const [bx0, by0] = [geo.x0 - 6, 112], bw = ANCHO * s + 12, bh = (1 + FILAS_MAX * ALTO_FILA + 4) * s;
        c.fillStyle = "rgba(29,20,16,0.45)"; c.beginPath(); c.roundRect(bx0, by0, bw, bh, 16); c.fill();
        c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
        // Línea de peligro
        const [, yl] = P(0, 1 + FILAS_MAX * ALTO_FILA - 1);
        c.save(); c.setLineDash([8, 8]); c.strokeStyle = "rgba(217,65,43,0.8)"; c.lineWidth = 2;
        c.beginPath(); c.moveTo(geo.x0, yl); c.lineTo(geo.x0 + ANCHO * s, yl); c.stroke(); c.restore();
        // Burbujas
        c.save(); c.translate(tx, 0);
        t.filas.forEach((f, r) => f.celdas.forEach((b, cc) => {
          if (!b) return;
          const [x, y] = centro(t, r, cc), [px, py] = P(x, y);
          bola(c, b, px, py, s * 2.08);
        }));
        // Explosiones (crecen y se desvanecen)
        for (const p of pops) { p.t += dt; const [px, py] = P(p.x, p.y); bola(c, p.b, px, py, s * 2.08 * (1 + p.t * 3), Math.max(0, 1 - p.t / 0.18)); }
        pops = pops.filter((p) => p.t < 0.18);
        // Las que caen
        for (const k of caen) { k.vy += 60 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.r += dt * 6; const [px, py] = P(k.x, k.y); c.save(); c.translate(px, py); c.rotate(k.r); bola(c, k.b, 0, 0, s * 2.08); c.restore(); }
        const fondoY = 1 + FILAS_MAX * ALTO_FILA + 6;
        for (const k of caen) if (k.y > fondoY && !("contado" in k)) { (k as Cae & { contado?: boolean }).contado = true; const [px, py] = P(k.x, fondoY - 2); fx.estallido(px, py, k.b.tipo === "color" ? COLOR[k.b.color] : PAPEL, 4, 0.6); if (k.b.tipo === "pajaro") fx.numero(px, py - 20, "¡Libre!", MOSTAZA, 18); }
        caen = caen.filter((k) => k.y < fondoY + 2);
        // Guía de puntería
        const { ux, uy } = cannon();
        if (apunta !== null && !vuelo && modo === "juego") {
          const tr = trayectoria(t, ux, uy, apunta);
          c.fillStyle = actual.tipo === "color" ? COLOR[actual.color] : PAPEL;
          let resto = 0;
          for (let i = 1; i < tr.puntos.length; i++) {
            const [ax, ay] = tr.puntos[i - 1], [bx, by] = tr.puntos[i], d = Math.hypot(bx - ax, by - ay);
            for (let k = resto; k < d; k += 1.1) {
              const [px, py] = P(ax + (bx - ax) * k / d, ay + (by - ay) * k / d);
              c.beginPath(); c.arc(px, py, s * 0.22, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke();
            }
            resto = (resto + 1.1 - (d % 1.1)) % 1.1;
          }
          if (tr.celda) { const [x, y] = centro(t, tr.celda[0], tr.celda[1]), [px, py] = P(x, y); c.beginPath(); c.arc(px, py, s * 0.95, 0, Math.PI * 2); c.setLineDash([4, 4]); c.strokeStyle = PAPEL; c.lineWidth = 2; c.stroke(); c.setLineDash([]); }
        }
        // Bola en vuelo
        if (vuelo) {
          let avance = 46 * dt;
          while (avance > 0 && vuelo.i < vuelo.pts.length - 1) {
            const [bx, by] = vuelo.pts[vuelo.i + 1], d = Math.hypot(bx - vuelo.x, by - vuelo.y);
            if (d <= avance) { vuelo.x = bx; vuelo.y = by; vuelo.i++; avance -= d; }
            else { vuelo.x += (bx - vuelo.x) / d * avance; vuelo.y += (by - vuelo.y) / d * avance; avance = 0; }
          }
          const [px, py] = P(vuelo.x, vuelo.y); bola(c, vuelo.b, px, py, s * 2.08);
          if (vuelo.i >= vuelo.pts.length - 1) llegar();
        }
        c.restore();
        // Cañón y burbujas que tocan
        const [cx, cy] = P(ux, uy);
        c.save(); c.translate(cx, cy + s * 1.4); c.rotate(apunta ?? 0);
        if (!sprite(c, A("bu_canon"), 0, -s * 1.6, s * 4.6)) { c.fillStyle = MOSTAZA; c.fillRect(-s * 0.8, -s * 3, s * 1.6, s * 3); }
        c.restore();
        if (!vuelo) bola(c, actual, cx, cy - s * 0.4, s * 2.08);
        const [nx, ny] = [cx + s * 4.2, cy + s * 1.8];
        c.beginPath(); c.arc(nx, ny, s * 1.4, 0, Math.PI * 2); c.fillStyle = "rgba(243,227,195,0.85)"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
        bola(c, prox, nx, ny, s * 1.7);
        zonas.cambio = { x: cx - s * 3, y: cy - s * 2.5, w: s * 9, h: s * 6 };
        // Disparos que quedan
        letras(c, String(disparos), cx - s * 4.4, cy + s * 1.6, 26, disparos <= 3 ? ROJO : PAPEL);
        // Cabecera
        panel(c, 10, 10, ancho - 20, 92, MADERA, 18);
        letras(c, `Nivel ${niv.n}`, 26, 32, 15, PAPEL_OSCURO, "left");
        dibujarObjetivo(c, 24, 64);
        const barX = ancho * 0.52, barW = ancho * 0.44 - 20;
        letras(c, String(puntos), ancho - 24, 32, 18, PAPEL, "right");
        barra(c, barX, 60, barW, 10, puntos / niv.estrellas[2], MOSTAZA);
        niv.estrellas.forEach((e) => { const sx = barX + barW * e / niv.estrellas[2]; c.globalAlpha = puntos >= e ? 1 : 0.4; sprite(c, "comun/estrella", Math.min(sx, barX + barW - 8), 65, 20); c.globalAlpha = 1; });
        // Potenciadores y salir al mapa
        const pb = alto - 72;
        const pot = (id: "bomba" | "arcoiris", x: number) => {
          const z = { x, y: pb, w: 62, h: 58 };
          panel(c, z.x, z.y, z.w, z.h, actual.tipo === id ? MOSTAZA : PAPEL, 14);
          sprite(c, A(`bu_${id}`), z.x + 31, z.y + 28, 38);
          c.beginPath(); c.arc(z.x + 54, z.y + 6, 12, 0, Math.PI * 2); c.fillStyle = g[id] ? ROJO : "#9a8466"; c.fill(); c.lineWidth = 2; c.strokeStyle = TINTA; c.stroke();
          letras(c, String(g[id]), z.x + 54, z.y + 7, 12, PAPEL);
          zonas[id] = z;
        };
        pot("bomba", ancho - 148); pot("arcoiris", ancho - 78);
        zonas.mapa = { x: 14, y: pb + 8, w: 64, h: 44 };
        panel(c, 14, pb + 8, 64, 44, MADERA, 14); letras(c, "Mapa", 46, pb + 31, 14, PAPEL);
        fx.dibujar(c, dt);
        if (aviso.t > 0) { c.globalAlpha = Math.min(1, aviso.t * 2); letras(c, aviso.txt, ancho / 2, alto * 0.42, 30, MOSTAZA); c.globalAlpha = 1; }
      };

      return {
        tocar(x, y) {
          if (modo === "mapa") { mapa.tocar(x, y); return; }
          if (modo === "fin") {
            if (tFin < 0.5) return;
            if (dentro(x, y, zonas.otra)) empezar(ganado ? niv.n + 1 : niv.n);
            else if (dentro(x, y, zonas.salir)) { modo = "mapa"; g = leer(); }
            return;
          }
          if (dentro(x, y, zonas.mapa)) { modo = "mapa"; g = leer(); return; }
          if (vuelo || final) return;
          for (const id of ["bomba", "arcoiris"] as const) if (dentro(x, y, zonas[id])) {
            if (actual.tipo === id) { actual = siguiente(t, niv.colores, az); g[id]++; guardar(g); ctx.sonar("toque"); }
            else if (g[id] > 0) { g[id]--; guardar(g); actual = { tipo: id, color: -1 }; ctx.sonar("cofre"); }
            else ctx.sonar("error");
            return;
          }
          if (dentro(x, y, zonas.cambio)) { [actual, prox] = [prox, actual]; ctx.sonar("toque"); return; }
          apunta = angulo(x, y);
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (modo === "juego" && apunta !== null) apunta = angulo(x, y) ?? apunta;
        },
        soltar(x, y) {
          if (modo === "mapa") { const n = mapa.soltar(x, y, g); if (n) empezar(n); return; }
          if (modo === "juego" && apunta !== null && !vuelo && !final) { const a = angulo(x, y) ?? apunta; disparar(a); }
          apunta = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          aviso.t = Math.max(0, aviso.t - dt);
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); fx.dibujar(c, dt); return; }
          if (final > 0 && !caen.length) {
            final -= dt;
            if (final <= 0) {
              if (disparos > 0) { disparos--; puntos += 100; final = 0.09; ctx.sonar("moneda"); const [px, py] = P(cannon().ux, cannon().uy); fx.estallido(px, py, MOSTAZA, 8); fx.numero(px, py - 30, "+100", MOSTAZA, 18); }
              else { final = 0; terminar(true); }
            }
          }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = tarjetaFin(c, ancho, alto, tFin, ganado
              ? { titulo: `¡Nivel ${niv.n}!`, estrellas, lineas: [`${puntos} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" }
              : { titulo: "¡Casi!", lineas: [perdido(t) ? "Las burbujas llegaron abajo" : "Te quedaste sin disparos", `${puntos} puntos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
