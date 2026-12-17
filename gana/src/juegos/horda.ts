// Horda: aguanta 5 minutos contra oleadas de monstruos (tipo Vampire Survivors), con el estilo común de los años 30.
// Arrastra el dedo para moverte; las armas atacan solas; recoge cristales para subir de nivel y elegir mejoras.

import { arrancar, type DefJuego } from "./marco";
import {
  DURACION, MEJORAS, MONSTRUOS, angFuego, avanzar, elegir, nivelDe, nuevo, opciones, radioAura, radioFuego, xpParaSubir,
  type Estado, type IdMejora, type Efecto,
} from "./horda-logica";
import {
  Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, arte, barra, dentro, goma, letras, panel, precargar, sprite, tarjetaFin,
  type Zona,
} from "./estilo";

const A = (n: string) => `horda/${n}`;
const COLOR_MONSTRUO: Record<string, string> = { slime: "#7cc04a", murcielago: "#8e5bb5", esqueleto: "#efe6cf", fantasma: "#a8d8e8", ogro: "#5e9a3a" };
const TAM_MONSTRUO = (r: number) => r * 2.9;

export function precargarHorda(): void {
  precargar(["heroe", "slime", "murcielago", "esqueleto", "fantasma", "ogro", "xp", "corazon", "iman", "espada", "daga", "fuego",
    "aura", "rayo", "hacha", "bota", "escudo", "suelo"].map(A));
}

export const juegoHorda: DefJuego = {
  id: "pp-horda", titulo: "Horda", descripcion: "Aguanta 5 minutos contra oleadas de monstruos. Las armas atacan solas: tú elige mejoras.",
  imagen: "arte/horda/heroe.webp", color: ROJO,
  crear(lienzo, base) {
    precargarHorda();
    return arrancar(lienzo, "pp-horda", base.toque, (ctx) => {
      let e: Estado = nuevo();
      let ops: IdMejora[] = [], zonasOps: Zona[] = [];
      let palo: { ox: number; oy: number; x: number; y: number } | null = null;
      let fx = new Efectos(), efectos: (Efecto & { t: number })[] = [];
      let temblor = 0, aviso = { txt: "", t: 0 }, tFin = 0, zonaOtra: Zona | null = null, record = false, ayuda = 4;
      let ultimoSonido = 0, reloj = 0;

      const reiniciar = () => {
        e = nuevo(); ops = []; fx = new Efectos(); efectos = []; temblor = 0; aviso = { txt: "", t: 0 }; tFin = 0; ayuda = 4;
      };
      const mostrar = (txt: string) => { aviso = { txt, t: 2.2 }; };

      const dibujarSuelo = (camX: number, camY: number) => {
        const { c, ancho, alto } = ctx;
        const img = arte(A("suelo"));
        if (!img) { c.fillStyle = "#d9c08f"; c.fillRect(0, 0, ancho, alto); return; }
        const s = img, lado = 360;
        const x0 = -(((camX % lado) + lado) % lado), y0 = -(((camY % lado) + lado) % lado);
        for (let y = y0; y < alto; y += lado) for (let x = x0; x < ancho; x += lado) c.drawImage(s, x, y, lado + 1, lado + 1);
      };

      const sombra = (x: number, y: number, r: number) => {
        const { c } = ctx;
        c.beginPath(); c.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.28)"; c.fill();
      };

      const circulo = (x: number, y: number, r: number, color: string) => {
        const { c } = ctx;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
      };

      const icono = (id: IdMejora, x: number, y: number, tam: number) => {
        if (!sprite(ctx.c, A(id), x, y, tam)) circulo(x, y, tam * 0.35, MOSTAZA);
      };

      const dibujarMundo = (dt: number) => {
        const { c, ancho, alto } = ctx;
        let camX = e.x - ancho / 2, camY = e.y - alto / 2 - 20;
        if (temblor > 0) { camX += (Math.random() - 0.5) * 12 * temblor; camY += (Math.random() - 0.5) * 12 * temblor; }
        dibujarSuelo(camX, camY);
        const X = (x: number) => x - camX, Y = (y: number) => y - camY;
        const t = e.t;
        // Aura (debajo de todo)
        const nAura = e.armas.aura ?? 0;
        if (nAura) {
          const r = radioAura(nAura);
          c.save(); c.globalAlpha = 0.35 + Math.sin(t * 5) * 0.08;
          c.beginPath(); c.arc(X(e.x), Y(e.y), r, 0, Math.PI * 2); c.fillStyle = MOSTAZA; c.fill();
          c.globalAlpha = 0.8; c.setLineDash([10, 8]); c.lineDashOffset = -t * 40; c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          c.restore();
        }
        // Cristales y corazones
        for (const g of e.gemas) {
          const x = X(g.x), y = Y(g.y);
          if (x < -20 || y < -20 || x > ancho + 20 || y > alto + 20) continue;
          const bote = Math.sin(t * 5 + g.x * 0.1) * 3;
          if (g.corazon) { if (!sprite(c, A("corazon"), x, y + bote, 26)) circulo(x, y + bote, 9, ROJO); }
          else if (!sprite(c, A("xp"), x, y + bote, g.xp > 5 ? 30 : g.xp > 1 ? 22 : 17)) circulo(x, y + bote, 5, TEAL);
        }
        // Monstruos y héroe ordenados por altura
        const cosas: { y: number; dibujar: () => void }[] = [];
        for (const m of e.monstruos) {
          const x = X(m.x), y = Y(m.y);
          if (x < -80 || y < -80 || x > ancho + 80 || y > alto + 80) continue;
          const def = MONSTRUOS[m.tipo], tam = TAM_MONSTRUO(def.radio);
          cosas.push({ y: m.y, dibujar: () => {
            sombra(x, y + def.radio * 0.9, def.radio * 0.9);
            const flota = m.tipo === "murcielago" || m.tipo === "fantasma" ? Math.sin(t * 6 + m.id) * 5 - 8 : 0;
            if (!sprite(c, A(m.tipo), x, y + flota, tam, { espejo: e.x < m.x, estirar: goma(t, m.id), blanco: m.golpe > 0, alfa: m.tipo === "fantasma" ? 0.85 : 1 }))
              circulo(x, y + flota, def.radio, m.golpe > 0 ? "#fff" : COLOR_MONSTRUO[m.tipo]);
            if (m.tipo === "ogro") barra(c, x - 40, y - tam * 0.62, 80, 9, m.vida / m.max, ROJO);
          } });
        }
        const parpadeo = e.invulnerable > 0 && Math.floor(t * 20) % 2 === 0;
        cosas.push({ y: e.y, dibujar: () => {
          sombra(X(e.x), Y(e.y) + 22, 18);
          const anda = palo ? goma(t * 1.6, 0, 0.08) : goma(t * 0.6, 0, 0.03);
          if (!parpadeo && !sprite(c, A("heroe"), X(e.x), Y(e.y), 64, { espejo: e.mira[0] < 0, estirar: anda }))
            circulo(X(e.x), Y(e.y), 18, PAPEL);
          barra(c, X(e.x) - 24, Y(e.y) + 32, 48, 7, e.vida / e.vidaMax, ROJO);
        } });
        cosas.sort((a, b) => a.y - b.y).forEach((k) => k.dibujar());
        // Bolas de fuego que giran
        const nF = e.armas.fuego ?? 0;
        for (let i = 0; nF && i < nF + 1; i++) {
          const a = angFuego(t, i, nF + 1), r = radioFuego(nF);
          const x = X(e.x + Math.cos(a) * r), y = Y(e.y + Math.sin(a) * r);
          if (!sprite(c, A("fuego"), x, y, 34, { giro: a * 2 })) circulo(x, y, 10, "#ff8a3d");
        }
        // Proyectiles
        for (const p of e.proyectiles) {
          const ang = p.tipo === "hacha" ? t * 14 : Math.atan2(p.vy, p.vx) + Math.PI / 4;
          if (!sprite(c, A(p.tipo), X(p.x), Y(p.y), p.tipo === "hacha" ? 38 : 28, { giro: ang })) circulo(X(p.x), Y(p.y), 5, "#ccc");
        }
        // Tajos y rayos
        for (const f of efectos) {
          f.t += dt;
          const k = 1 - f.t / 0.22;
          if (k <= 0) continue;
          c.save(); c.globalAlpha = k;
          if (f.tipo === "tajo") {
            c.translate(X(f.x), Y(f.y)); c.rotate(f.ang ?? 0);
            c.beginPath(); c.arc(-30, 0, 46, -1.1, 1.1); c.lineWidth = 14 * k + 2; c.strokeStyle = PAPEL; c.lineCap = "round"; c.stroke();
            c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          } else if (f.tipo === "rayo") {
            if (!sprite(c, A("rayo"), X(f.x), Y(f.y) - 50, 110)) { c.fillStyle = MOSTAZA; c.fillRect(X(f.x) - 4, Y(f.y) - 120, 8, 120); }
            c.beginPath(); c.arc(X(f.x), Y(f.y), 40 * (1 - k) + 10, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = MOSTAZA; c.stroke();
          }
          c.restore();
        }
        efectos = efectos.filter((f) => f.t < 0.22);
        fx.dibujar(c, dt, camX, camY);
        // Joystick
        if (palo) {
          c.save(); c.globalAlpha = 0.5;
          c.beginPath(); c.arc(palo.ox, palo.oy, 46, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
          const dx = palo.x - palo.ox, dy = palo.y - palo.oy, d = Math.hypot(dx, dy), k = d > 46 ? 46 / d : 1;
          circulo(palo.ox + dx * k, palo.oy + dy * k, 20, PAPEL);
          c.restore();
        }
      };

      const dibujarHud = () => {
        const { c, ancho } = ctx;
        barra(c, 10, 8, ancho - 20, 14, e.xp / xpParaSubir(e.nivel), TEAL);
        letras(c, `Nv ${e.nivel}`, 16, 42, 20, MOSTAZA, "left");
        const queda = Math.max(0, DURACION - e.t);
        letras(c, `${Math.floor(queda / 60)}:${String(Math.floor(queda % 60)).padStart(2, "0")}`, ancho / 2, 44, 30, queda < 30 ? MOSTAZA : PAPEL);
        sprite(c, A("esqueleto"), ancho - 26, 42, 28);
        letras(c, String(e.muertes), ancho - 44, 43, 20, PAPEL, "right");
        // Armas que llevas
        const ids = [...Object.keys(e.armas), ...Object.keys(e.pasivas)] as IdMejora[];
        ids.forEach((id, i) => {
          const x = 22 + i * 34, y = 76;
          icono(id, x, y, 28);
          letras(c, String(nivelDe(e, id)), x + 11, y + 10, 11, PAPEL);
        });
        if (aviso.t > 0) {
          c.globalAlpha = Math.min(1, aviso.t * 2);
          letras(c, aviso.txt, ancho / 2, 150, 28, MOSTAZA);
          c.globalAlpha = 1;
        }
        if (ayuda > 0 && e.t < 6) {
          c.globalAlpha = Math.min(1, ayuda);
          letras(c, "Arrastra para moverte", ancho / 2, ctx.alto - 150, 22, PAPEL);
          letras(c, "Tus armas atacan solas", ancho / 2, ctx.alto - 118, 16, PAPEL);
          c.globalAlpha = 1;
        }
      };

      const dibujarMejoras = () => {
        const { c, ancho, alto } = ctx;
        c.fillStyle = "rgba(29,20,16,0.6)"; c.fillRect(0, 0, ancho, alto);
        letras(c, "¡Subes de nivel!", ancho / 2, alto * 0.18, 32, MOSTAZA);
        letras(c, "Elige una mejora", ancho / 2, alto * 0.18 + 36, 16, PAPEL);
        const w = Math.min(340, ancho - 32), h = 96, x = (ancho - w) / 2;
        zonasOps = ops.map((id, i) => {
          const y = alto * 0.28 + i * (h + 16), n = nivelDe(e, id) + 1, def = MEJORAS[id];
          const z = { x, y, w, h };
          panel(c, x, y, w, h, i === 0 ? "#f6e6c4" : PAPEL, 18);
          c.beginPath(); c.arc(x + 48, y + h / 2, 34, 0, Math.PI * 2); c.fillStyle = def.arma ? "#f2c66a" : "#9fd3c7"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          icono(id, x + 48, y + h / 2, 52);
          letras(c, def.nombre, x + 96, y + 30, 20, TINTA, "left", false);
          letras(c, n === 1 ? "¡NUEVA!" : `Nivel ${n}`, x + w - 16, y + 30, 14, n === 1 ? ROJO : TEAL, "right", false);
          c.font = "700 14px Nunito, sans-serif"; c.fillStyle = "#4a3523"; c.textAlign = "left"; c.fillText(def.texto(n), x + 96, y + 62);
          return z;
        });
      };

      return {
        tocar(x, y) {
          if (e.fin) {
            if (tFin > 0.5 && dentro(x, y, zonaOtra)) { reiniciar(); ctx.sonar("toque"); }
            return;
          }
          if (e.pendientes > 0 && ops.length) {
            const i = zonasOps.findIndex((z) => dentro(x, y, z));
            if (i < 0) return;
            const id = ops[i];
            elegir(e, id); ops = [];
            ctx.sonar("fanfarria"); ctx.vibrar("exito");
            fx.estallido(e.x, e.y, MOSTAZA, 24, 1.4);
            mostrar(`${MEJORAS[id].nombre} ${nivelDe(e, id)}`);
            return;
          }
          palo = { ox: x, oy: y, x, y };
        },
        mover(x, y) { if (palo) { palo.x = x; palo.y = y; } },
        soltar() { palo = null; },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (!e.fin && e.pendientes === 0) {
            const dir: [number, number] = palo ? [(palo.x - palo.ox) / 46, (palo.y - palo.oy) / 46] : [0, 0];
            if (palo && Math.hypot(dir[0], dir[1]) > 0.2) ayuda -= dt;
            const r = avanzar(e, dt, dir, Math.random);
            for (const g of r.golpes) {
              if (g.muerto) {
                fx.estallido(g.x, g.y, COLOR_MONSTRUO[g.tipo], g.tipo === "ogro" ? 40 : 7, g.tipo === "ogro" ? 2 : 1);
                if (g.tipo === "ogro") { fx.humo(g.x, g.y, 14); temblor = 0.6; ctx.sonar("fanfarria"); mostrar("¡Ogro derrotado!"); }
                else if (reloj - ultimoSonido > 0.08) { ctx.sonar("monstruo"); ultimoSonido = reloj; }
              }
              if (g.dano >= 20) fx.numero(g.x, g.y - 20, String(g.dano), g.dano >= 40 ? MOSTAZA : PAPEL, 16);
            }
            for (const f of r.efectos) {
              efectos.push({ ...f, t: 0 });
              if (f.tipo === "rayo") { ctx.sonar("rayo"); temblor = Math.max(temblor, 0.15); fx.estallido(f.x, f.y, MOSTAZA, 6); }
            }
            if (r.recogido && reloj - ultimoSonido > 0.06) { ctx.sonar("moneda"); ultimoSonido = reloj; }
            if (r.curado) { fx.numero(e.x, e.y - 40, "+30", "#7cc04a", 22); ctx.sonar("cofre"); }
            if (r.herido) { temblor = Math.max(temblor, 0.25); ctx.vibrar("error"); ctx.sonar("golpe"); fx.estallido(e.x, e.y, ROJO, 6); }
            if (r.jefe) { mostrar("¡Llega el ogro!"); ctx.sonar("error"); ctx.vibrar("error"); }
            if (r.subio) { ops = opciones(e, Math.random); ctx.sonar("subir"); fx.estallido(e.x, e.y, TEAL, 20, 1.2); }
            if (e.fin) {
              tFin = 0; record = ctx.guardarMejor(e.puntos);
              if (e.fin === "ganado") { const v = Number(localStorage.getItem("pp-horda-victorias") ?? 0) + 1; try { localStorage.setItem("pp-horda-victorias", String(v)); } catch { /* nada */ } ctx.nivel(v); }
              if (e.fin === "ganado") { ctx.sonar("victoria"); ctx.vibrar("exito"); fx.estallido(e.x, e.y, MOSTAZA, 50, 2); }
              else { ctx.sonar("derrota"); ctx.vibrar("error"); fx.humo(e.x, e.y, 12); }
            }
          }
          temblor = Math.max(0, temblor - dt);
          aviso.t = Math.max(0, aviso.t - dt);
          dibujarMundo(e.pendientes > 0 || e.fin ? dt * 0.3 : dt);
          dibujarHud();
          if (e.pendientes > 0 && !e.fin) { if (!ops.length) ops = opciones(e, Math.random); dibujarMejoras(); }
          if (e.fin) {
            tFin += dt;
            const ganado = e.fin === "ganado", m = Math.floor(e.t / 60), s = String(Math.floor(e.t % 60)).padStart(2, "0");
            zonaOtra = tarjetaFin(c, ancho, alto, tFin, {
              titulo: ganado ? "¡Sobreviviste!" : "¡Te pillaron!", record, boton: "Otra partida",
              lineas: [`Aguantaste ${m}:${s}`, `${e.muertes} monstruos · nivel ${e.nivel}`, `${e.puntos} puntos`],
            }).otra;
          }
        },
      };
    });
  },
};
