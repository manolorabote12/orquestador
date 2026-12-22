// Invasores del Cielo con el estilo común de los años 30: una avioneta roja defiende el valle de una flota de
// globos gruñones que baja en formación, disparo automático, arrastra para moverte, mejoras que caen (doble tiro y
// escudo), zepelín jefe cada 5 niveles; arte de RunPod y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { formacion, oleada, type Oleada } from "./lote11-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarInvasores(): void { precargar(["invasores/iv_fondo", "invasores/iv_mapa", "invasores/iv_avion", "invasores/iv_globo", "invasores/iv_zepelin"]); }
const datos = progreso("pp-invasores");
interface Enemigo { x: number; y: number; vivo: boolean; golpe: number; fase: number }
interface Bala { x: number; y: number; vx: number; vy: number; mia: boolean }

export const juegoInvasores: DefJuego = {
  id: "pp-invasores", titulo: "Invasores del Cielo", descripcion: "Arrastra la avioneta para esquivar y apuntar: dispara sola. Revienta todos los globos antes de que lleguen al valle.",
  imagen: "arte/invasores/iv_avion.webp", color: ROJO,
  crear(lienzo, base) {
    precargarInvasores();
    return arrancar(lienzo, "pp-invasores", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "invasores/iv_mapa", titulo: "Invasores del Cielo" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, o: Oleada = oleada(1), ene: Enemigo[] = [], balas: Bala[] = [], mejoras: { x: number; y: number; tipo: "doble" | "escudo" }[] = [];
      let ax = 180, objetivoX = 180, dir = 1, cadencia = 0, vidas = 3, tFin = 0, ganado = false, acabado = false, invencible = 0, doble = 0, escudo = 0;
      let jefe: { x: number; vida: number; golpe: number; t: number } | null = null, puntos = 0, tiempo = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, nubes = [0, 1, 2, 3].map((k) => ({ x: k * 110, y: k * 170 }));

      const empezar = (m: number) => {
        n = m; o = oleada(m); ene = formacion(o).map((p) => ({ ...p, vivo: true, golpe: 0, fase: Math.random() * 6 })); balas = []; mejoras = [];
        ax = 180; objetivoX = 180; dir = 1; cadencia = 0; vidas = 3; ganado = false; acabado = false; invencible = 0; doble = 0; escudo = 0; puntos = 0; tiempo = 0;
        jefe = o.jefe ? { x: 180, vida: o.vidasJefe, golpe: 0, t: 0 } : null;
        fx = new Efectos(); modo = "juego"; ctx.sonar("motor");
      };
      const estrellas = () => (vidas === 3 ? 3 : vidas === 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 800);
      };
      const herido = () => {
        if (invencible > 0) return;
        if (escudo > 0) { escudo = 0; invencible = 0.8; ctx.sonar("cristal"); fx.estallido(ax, 560, "#8fc6d8", 14, 1); return; }
        vidas--; invencible = 1.8; temblor.sacudir(8, 0.35); ctx.vibrar("error"); ctx.sonar("explosion"); fx.estallido(ax, 560, MOSTAZA, 20, 1.2); fx.humo(ax, 560, 6);
        if (vidas <= 0) acabar(false);
      };

      const actualizar = (dt: number) => {
        if (acabado) return;
        tiempo += dt; invencible = Math.max(0, invencible - dt); doble = Math.max(0, doble - dt); escudo = Math.max(0, escudo - dt);
        ax += (objetivoX - ax) * Math.min(1, dt * 14);
        // Disparo automático
        cadencia -= dt;
        if (cadencia <= 0) { cadencia = 0.32; ctx.sonar("tajo"); if (doble > 0) { balas.push({ x: ax - 12, y: 540, vx: -30, vy: -620, mia: true }, { x: ax + 12, y: 540, vx: 30, vy: -620, mia: true }); } else balas.push({ x: ax, y: 536, vx: 0, vy: -620, mia: true }); }
        // Formación: va de lado a lado y baja un poco al tocar el borde; acelera cuando quedan pocos
        const vivos = ene.filter((e) => e.vivo), prisa = 1 + (1 - vivos.length / Math.max(1, ene.length)) * 1.5;
        let borde = false;
        for (const e of vivos) { e.x += dir * o.vel * prisa * dt; if (e.x < 24 || e.x > 336) borde = true; e.golpe = Math.max(0, e.golpe - dt); }
        if (borde) { dir = -dir; for (const e of vivos) { e.y += o.bajada; e.x += dir * 4; } }
        if (vivos.some((e) => e.y > 520)) { vidas = 0; acabar(false); return; }
        // Disparos enemigos (desde los de abajo de cada columna)
        if (vivos.length && Math.random() < o.disparo * dt * 2) { const e = vivos[Math.floor(Math.random() * vivos.length)]; balas.push({ x: e.x, y: e.y + 18, vx: 0, vy: 220 + n * 4, mia: false }); }
        if (jefe) {
          jefe.t += dt; jefe.golpe = Math.max(0, jefe.golpe - dt); jefe.x = 180 + Math.sin(jefe.t * 0.9) * 110;
          if (Math.random() < dt * 1.2) for (const vx of [-90, 0, 90]) balas.push({ x: jefe.x, y: 100, vx, vy: 240, mia: false });
        }
        for (const b of balas) { b.x += b.vx * dt; b.y += b.vy * dt; }
        for (const b of balas) {
          if (b.mia) {
            for (const e of vivos) if (Math.abs(b.x - e.x) < 18 && Math.abs(b.y - e.y) < 20) {
              e.vivo = false; b.y = -99; puntos += 10; fx.estallido(e.x, e.y, ["#8e5bb5", "#7a9a3a"][Math.floor(e.fase) % 2], 12, 0.8); ctx.sonar("explosion");
              if (Math.random() < 0.08) mejoras.push({ x: e.x, y: e.y, tipo: Math.random() < 0.5 ? "doble" : "escudo" });
              break;
            }
            if (jefe && jefe.vida > 0 && Math.abs(b.x - jefe.x) < 70 && Math.abs(b.y - 80) < 30) {
              b.y = -99; jefe.vida--; jefe.golpe = 0.1; ctx.sonar("golpe"); fx.estallido(b.x, 90, PAPEL, 4, 0.4);
              if (jefe.vida <= 0) { puntos += 100; for (let q = 0; q < 5; q++) setTimeout(() => { if (jefe) { fx.estallido(jefe.x - 50 + q * 25, 80, MOSTAZA, 18, 1.2); ctx.sonar("explosion"); } }, q * 120); temblor.sacudir(10, 0.5); setTimeout(() => (jefe = null), 650); }
            }
          } else if (Math.abs(b.x - ax) < 18 && Math.abs(b.y - 556) < 18) { b.y = 999; herido(); }
        }
        balas = balas.filter((b) => b.y > -20 && b.y < 660);
        for (const m of mejoras) { m.y += 120 * dt; if (Math.abs(m.x - ax) < 26 && Math.abs(m.y - 556) < 26) { m.y = 999; if (m.tipo === "doble") doble = 8; else escudo = 10; ctx.sonar("subir"); fx.numero(ax, 520, m.tipo === "doble" ? "¡Doble!" : "¡Escudo!", MOSTAZA, 22); } }
        mejoras = mejoras.filter((m) => m.y < 660);
        if (!vivos.length && (!jefe || jefe.vida <= 0)) acabar(true);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#8fc6d8"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // El suelo pasa por debajo: fondo en bucle vertical
        // Copias alternas volteadas en vertical: los bordes casan y no se ve el corte
        const des = (reloj * 40) % 1280;
        sprite(c, "invasores/iv_fondo", 180, des + 320, 640);
        sprite(c, "invasores/iv_fondo", 180, des - 1280 + 320, 640);
        c.save(); c.translate(0, des - 320); c.scale(1, -1); sprite(c, "invasores/iv_fondo", 180, 0, 640); c.restore();
        for (const nb of nubes) { nb.y += 70 * dt; if (nb.y > 700) { nb.y = -60; nb.x = Math.random() * 360; } c.fillStyle = "rgba(255,255,255,0.35)"; c.beginPath(); c.ellipse(nb.x, nb.y, 60, 20, 0, 0, Math.PI * 2); c.fill(); }
        if (jefe) {
          const bote = Math.sin(reloj * 2) * 4;
          sprite(c, "invasores/iv_zepelin", jefe.x, 80 + bote, 170, { alfa: jefe.vida > 0 ? 1 : 0.5 });
          if (jefe.golpe > 0) { c.globalCompositeOperation = "lighter"; sprite(c, "invasores/iv_zepelin", jefe.x, 80 + bote, 170, { alfa: 0.4 }); c.globalCompositeOperation = "source-over"; }
          if (jefe.vida > 0) barra(c, jefe.x - 60, 120, 120, 8, jefe.vida / o.vidasJefe, ROJO);
        }
        for (const e of ene) if (e.vivo) sprite(c, "invasores/iv_globo", e.x, e.y + Math.sin(reloj * 3 + e.fase) * 3, 40, { estirar: 1 + Math.sin(reloj * 5 + e.fase) * 0.04 });
        for (const b of balas) {
          if (b.mia) { c.fillStyle = MOSTAZA; c.strokeStyle = TINTA; c.lineWidth = 1.5; c.beginPath(); c.ellipse(b.x, b.y, 3, 8, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
          else { c.fillStyle = "#8e5bb5"; c.beginPath(); c.arc(b.x, b.y, 5, 0, Math.PI * 2); c.fill(); c.strokeStyle = TINTA; c.lineWidth = 1.5; c.stroke(); }
        }
        for (const m of mejoras) { c.beginPath(); c.arc(m.x, m.y, 14, 0, Math.PI * 2); c.fillStyle = m.tipo === "doble" ? MOSTAZA : TEAL; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 2; c.stroke(); letras(c, m.tipo === "doble" ? "2" : "◈", m.x, m.y, 14, PAPEL); }
        if (!acabado || ganado) {
          const ladeo = Math.max(-0.35, Math.min(0.35, (objetivoX - ax) / 60));
          if (!(invencible > 0 && Math.floor(reloj * 12) % 2 === 0)) sprite(c, "invasores/iv_avion", ax, 556, 58, { giro: ladeo * 0.4 });
          if (escudo > 0) { c.beginPath(); c.arc(ax, 556, 36, 0, Math.PI * 2); c.strokeStyle = `rgba(143,198,216,${0.5 + Math.sin(reloj * 8) * 0.3})`; c.lineWidth = 4; c.stroke(); }
        }
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        const vivos = ene.filter((e) => e.vivo).length;
        cabecera(c, ancho, `‹ Nivel ${n}`, jefe ? "¡Zepelín jefe!" : `Quedan ${vivos} globos`, String(puntos), "puntos", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        if (tiempo < 3) letras(c, "Arrastra para mover · dispara sola", ancho / 2, alto - 30, 15, PAPEL);
      };

      const moverA = (x: number) => { objetivoX = Math.max(22, Math.min(338, mundo.x(x))); };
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
          moverA(x);
        },
        mover(x, y) { if (modo === "mapa") { mapa.mover(x, y, g); return; } if (modo === "juego") moverA(x); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${puntos} puntos`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Te derribaron!", lineas: ["Recoge el escudo azul"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
