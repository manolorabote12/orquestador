// Defiende el Castillo con el estilo común de los años 30: prado visto desde arriba con un camino de tierra,
// torres de arqueros y de cañón (RunPod) en los huecos, mejoras, oleadas de nabos gruñones y gólems de roca,
// flechas y balas con explosión, oro por cada bicho, velocidad x2 y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { TORRES, caminoCastillo, huecosTorres, largoCamino, oleadasCastillo, oroInicial, puntoCamino, type Enemigo, type Punto } from "./lote12-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarCastillo(): void { precargar(["castillo/dc_fondo", "castillo/dc_mapa", "castillo/dc_torre", "castillo/dc_canon", "castillo/dc_castillo", "castillo/dc_bicho", "castillo/dc_ogro"]); }
const datos = progreso("pp-castillo");
type Tipo = keyof typeof TORRES;
interface Torre { p: Punto; tipo: Tipo; nivel: number; cd: number; giro: number; tiro: number }
interface Bicho extends Enemigo { d: number; max: number; golpe: number; vivo: boolean }
interface Tiro { x: number; y: number; obj: Bicho; vel: number; dano: number; area: number; tipo: Tipo }
const MEJORA = 60;

export const juegoCastillo: DefJuego = {
  id: "pp-castillo", titulo: "Defiende el Castillo", descripcion: "Toca los huecos de piedra para poner torres y para mejorarlas. Que ningún bicho llegue al castillo.",
  imagen: "arte/castillo/dc_torre.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarCastillo();
    return arrancar(lienzo, "pp-castillo", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "castillo/dc_mapa", titulo: "Defiende el Castillo" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, camino: Punto[] = caminoCastillo(1), largo = 0, huecos: Punto[] = [], olas: Enemigo[][] = [], ola = -1, enOla = false, tOla = 0;
      let torres: Torre[] = [], bichos: Bicho[] = [], tiros: Tiro[] = [], oro = 0, vidas = 10, rapido = false, menu: number = -1, tFin = 0, ganado = false, acabado = false;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, aviso = "", tAviso = 0;

      const empezar = (m: number) => {
        n = m; camino = caminoCastillo(m); largo = largoCamino(camino); huecos = huecosTorres(camino); olas = oleadasCastillo(m);
        ola = -1; enOla = false; torres = []; bichos = []; tiros = []; oro = oroInicial(m); vidas = 10; menu = -1; ganado = false; acabado = false;
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque"); avisar("Pon torres y pulsa ¡Oleada!");
      };
      const avisar = (t: string) => { aviso = t; tAviso = 2.2; };
      const estrellas = () => (vidas >= 10 ? 3 : vidas >= 6 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };
      const lanzarOla = () => {
        if (enOla || ola >= olas.length - 1) return;
        ola++; enOla = true; tOla = 0;
        bichos = olas[ola].map((e) => ({ ...e, d: 0, max: e.vida, golpe: 0, vivo: true }));
        ctx.sonar("monstruo"); avisar(`Oleada ${ola + 1} de ${olas.length}`);
      };
      const alcance = (t: Torre) => TORRES[t.tipo].alcance + (t.nivel - 1) * 12;

      const actualizar = (dt: number) => {
        if (acabado) return;
        if (enOla) tOla += dt;
        for (const b of bichos) {
          if (!b.vivo || tOla < b.sale) continue;
          b.d += b.vel * dt; b.golpe = Math.max(0, b.golpe - dt);
          if (b.d >= largo) {
            b.vivo = false; vidas -= b.tipo === "ogro" ? 3 : 1; temblor.sacudir(6, 0.3); ctx.sonar("choque"); ctx.vibrar("error");
            fx.estallido(180, 590, ROJO, 12, 1);
            if (vidas <= 0) { vidas = 0; acabar(false); return; }
          }
        }
        for (const t of torres) {
          t.cd -= dt; t.tiro = Math.max(0, t.tiro - dt);
          if (t.cd > 0) continue;
          // Apunta al bicho más avanzado dentro del alcance
          let obj: Bicho | null = null;
          for (const b of bichos) { if (!b.vivo || tOla < b.sale) continue; const p = puntoCamino(camino, b.d); if (Math.hypot(p.x - t.p.x, p.y - t.p.y) <= alcance(t) && (!obj || b.d > obj.d)) obj = b; }
          if (!obj) continue;
          const def = TORRES[t.tipo], p = puntoCamino(camino, obj.d);
          t.cd = def.cadencia / (1 + (t.nivel - 1) * 0.25); t.giro = Math.atan2(p.y - t.p.y, p.x - t.p.x); t.tiro = 0.15;
          tiros.push({ x: t.p.x, y: t.p.y - 30, obj, vel: t.tipo === "arquero" ? 520 : 300, dano: def.dano * (1 + (t.nivel - 1) * 0.6), area: def.area, tipo: t.tipo });
          ctx.sonar(t.tipo === "arquero" ? "tajo" : "golpe");
        }
        for (const s of tiros) {
          const p = puntoCamino(camino, s.obj.d), dx = p.x - s.x, dy = p.y - 6 - s.y, d = Math.hypot(dx, dy);
          if (d < s.vel * dt + 4) {
            s.vel = -1;
            const golpear = (b: Bicho) => {
              b.vida -= s.dano; b.golpe = 0.12;
              if (b.vida <= 0 && b.vivo) { b.vivo = false; oro += b.premio; const q = puntoCamino(camino, b.d); fx.estallido(q.x, q.y, b.tipo === "ogro" ? "#8a8070" : "#c9a0dc", 12, 0.9); fx.numero(q.x, q.y - 20, `+${b.premio}`, MOSTAZA, 18); ctx.sonar("moneda"); }
            };
            if (s.area) { fx.estallido(p.x, p.y, MOSTAZA, 10, 0.7); fx.humo(p.x, p.y, 4); for (const b of bichos) { if (!b.vivo) continue; const q = puntoCamino(camino, b.d); if (Math.hypot(q.x - p.x, q.y - p.y) < s.area) golpear(b); } ctx.sonar("explosion"); }
            else if (s.obj.vivo) golpear(s.obj);
          } else { s.x += (dx / d) * s.vel * dt; s.y += (dy / d) * s.vel * dt; }
        }
        tiros = tiros.filter((s) => s.vel > 0);
        if (enOla && bichos.every((b) => !b.vivo)) {
          enOla = false; bichos = [];
          if (ola >= olas.length - 1) acabar(true);
          else { const extra = 20 + ola * 5; oro += extra; avisar(`¡Oleada superada! +${extra} de oro`); ctx.sonar("combo"); }
        }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") for (let k = 0; k < (rapido ? 2 : 1); k++) actualizar(dt);
        mundo.ajustar(ancho, alto - 78, 92);
        c.fillStyle = "#6f9a48"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "castillo/dc_fondo", 180, 320, 680);
        // Camino de tierra: borde oscuro, tierra y huellas
        c.lineJoin = "round"; c.lineCap = "round";
        for (const [w, col] of [[44, "#6b4a2a"], [36, "#c9a066"], [4, "rgba(107,74,42,0.25)"]] as [number, string][]) {
          c.lineWidth = w; c.strokeStyle = col; c.beginPath(); camino.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
        }
        sprite(c, "castillo/dc_castillo", 180, 592, 120);
        huecos.forEach((h, i) => {
          if (torres.some((t) => t.p === h)) return;
          c.beginPath(); c.ellipse(h.x, h.y + 4, 20, 12, 0, 0, Math.PI * 2); c.fillStyle = i === menu ? MOSTAZA : "#9a9488"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke();
          if (!enOla || i === menu) { c.fillStyle = "rgba(29,20,16,0.5)"; letras(c, "+", h.x, h.y + 3, 16, PAPEL); }
        });
        // Bichos y torres ordenados por altura para que se tapen bien
        const cosas: { y: number; pinta: () => void }[] = [];
        for (const b of bichos) {
          if (!b.vivo || tOla < b.sale) continue;
          const p = puntoCamino(camino, b.d), q = puntoCamino(camino, b.d + 2), ogro = b.tipo === "ogro", tam = ogro ? 48 : 32;
          cosas.push({ y: p.y, pinta: () => {
            const bote = Math.abs(Math.sin(reloj * (ogro ? 6 : 10) + b.sale)) * 3;
            sprite(c, ogro ? "castillo/dc_ogro" : "castillo/dc_bicho", p.x, p.y - tam / 2 - bote, tam, { espejo: q.x < p.x, alfa: 1 });
            if (b.golpe > 0) { c.globalCompositeOperation = "lighter"; sprite(c, ogro ? "castillo/dc_ogro" : "castillo/dc_bicho", p.x, p.y - tam / 2 - bote, tam, { espejo: q.x < p.x, alfa: 0.5 }); c.globalCompositeOperation = "source-over"; }
            if (b.vida < b.max) barra(c, p.x - 14, p.y - tam - 8, 28, 5, b.vida / b.max, b.vida / b.max > 0.4 ? "#7a9a3a" : ROJO);
          } });
        }
        torres.forEach((t, i) => cosas.push({ y: t.p.y + 6, pinta: () => {
          if (i === menu - 1000) { c.beginPath(); c.arc(t.p.x, t.p.y, alcance(t), 0, Math.PI * 2); c.fillStyle = "rgba(242,227,194,0.15)"; c.fill(); c.strokeStyle = "rgba(242,227,194,0.6)"; c.lineWidth = 2; c.stroke(); }
          const tam = 54 + (t.nivel - 1) * 6, sacude = t.tiro > 0 ? 0.94 : 1;
          sprite(c, t.tipo === "arquero" ? "castillo/dc_torre" : "castillo/dc_canon", t.p.x, t.p.y - tam / 2 + 10, tam, { estirar: sacude });
          for (let k = 1; k < t.nivel; k++) letras(c, "★", t.p.x - 8 + (k - 1) * 16, t.p.y + 14, 12, MOSTAZA);
        } }));
        cosas.sort((a, b) => a.y - b.y).forEach((o) => o.pinta());
        for (const s of tiros) {
          if (s.tipo === "arquero") { const a = Math.atan2(puntoCamino(camino, s.obj.d).y - s.y, puntoCamino(camino, s.obj.d).x - s.x); c.strokeStyle = TINTA; c.lineWidth = 2.5; c.beginPath(); c.moveTo(s.x - Math.cos(a) * 10, s.y - Math.sin(a) * 10); c.lineTo(s.x, s.y); c.stroke(); }
          else { c.beginPath(); c.arc(s.x, s.y, 5, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill(); }
        }
        // Menú de construcción / mejora
        if (menu >= 0 && menu < 1000) {
          const h = huecos[menu];
          (["arquero", "canon"] as Tipo[]).forEach((tipo, k) => {
            const x = Math.max(44, Math.min(316, h.x + (k ? 42 : -42))), y = h.y - 52, puede = oro >= TORRES[tipo].precio;
            zonas["t" + k] = { x: x - 30, y: y - 30, w: 60, h: 60 };
            c.beginPath(); c.arc(x, y, 28, 0, Math.PI * 2); c.fillStyle = puede ? PAPEL : "#9a9488"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
            sprite(c, tipo === "arquero" ? "castillo/dc_torre" : "castillo/dc_canon", x, y - 4, 36, { alfa: puede ? 1 : 0.5 });
            letras(c, String(TORRES[tipo].precio), x, y + 20, 13, puede ? TINTA : ROJO);
          });
        } else if (menu >= 1000) {
          const t = torres[menu - 1000], x = Math.max(60, Math.min(300, t.p.x)), y = t.p.y - 76, puede = oro >= MEJORA && t.nivel < 3;
          zonas.mejora = { x: x - 50, y: y - 20, w: 100, h: 40 };
          panel(c, x - 50, y - 20, 100, 40, puede ? MOSTAZA : "#9a9488", 10);
          letras(c, t.nivel >= 3 ? "Al máximo" : `Mejorar ${MEJORA}`, x, y, 14, TINTA);
        }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, enOla ? `Oleada ${ola + 1} de ${olas.length}` : ola < 0 ? `${olas.length} oleadas` : `Siguiente: ${ola + 2} de ${olas.length}`, String(oro), "oro", { txt: `♥ ${vidas}`, color: ROJO });
        // Botones de abajo
        const by = alto - 64;
        zonas.ola = { x: ancho / 2 - 80, y: by, w: 160, h: 52 };
        panel(c, ancho / 2 - 80, by, 160, 52, enOla ? "#9a9488" : ROJO, 14);
        letras(c, enOla ? "En marcha…" : "¡Oleada!", ancho / 2, by + 26, 20, PAPEL);
        zonas.rapido = { x: ancho - 86, y: by, w: 70, h: 52 };
        panel(c, ancho - 86, by, 70, 52, rapido ? MOSTAZA : PAPEL, 14); letras(c, "x2", ancho - 51, by + 26, 20, TINTA);
        if (tAviso > 0) { tAviso -= dt; panel(c, ancho / 2 - 150, 104, 300, 40, PAPEL, 12); letras(c, aviso, ancho / 2, 124, 16, TINTA); }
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
          if (dentro(x, y, zonas.ola)) { menu = -1; lanzarOla(); return; }
          if (dentro(x, y, zonas.rapido)) { rapido = !rapido; ctx.sonar("toque"); return; }
          const wx = mundo.x(x), wy = mundo.y(y), zm = (z: Zona | undefined) => z && wx > z.x && wx < z.x + z.w && wy > z.y && wy < z.y + z.h;
          if (menu >= 0 && menu < 1000) {
            for (const k of [0, 1]) if (zm(zonas["t" + k])) {
              const tipo: Tipo = k ? "canon" : "arquero";
              if (oro < TORRES[tipo].precio) { ctx.sonar("error"); return; }
              oro -= TORRES[tipo].precio; const h = huecos[menu];
              torres.push({ p: h, tipo, nivel: 1, cd: 0, giro: 0, tiro: 0 });
              fx.humo(h.x, h.y, 6); fx.estallido(h.x, h.y, PAPEL, 10, 0.7); ctx.sonar("cofre"); ctx.vibrar("suave"); menu = -1; return;
            }
          } else if (menu >= 1000 && zm(zonas.mejora)) {
            const t = torres[menu - 1000];
            if (t.nivel >= 3 || oro < MEJORA) { ctx.sonar("error"); return; }
            oro -= MEJORA; t.nivel++; fx.estallido(t.p.x, t.p.y - 20, MOSTAZA, 14, 1); ctx.sonar("subir"); menu = -1; return;
          }
          const ti = torres.findIndex((t) => Math.hypot(t.p.x - wx, t.p.y - 14 - wy) < 30);
          if (ti >= 0) { menu = menu === 1000 + ti ? -1 : 1000 + ti; ctx.sonar("toque"); return; }
          const hi = huecos.findIndex((h) => Math.hypot(h.x - wx, h.y - wy) < 26 && !torres.some((t) => t.p === h));
          menu = hi >= 0 && menu !== hi ? hi : -1;
          if (hi >= 0) ctx.sonar("toque");
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`Castillo a salvo con ${vidas} ♥`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Asaltaron el castillo!", lineas: ["Los cañones dañan a varios a la vez"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
