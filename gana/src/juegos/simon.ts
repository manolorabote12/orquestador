// Simón con el estilo común de los años 30: estudio de radio, cuatro botones de máquina recreativa (dibujados en
// RunPod) que se iluminan con su nota, la secuencia crece y acelera, 3 vidas y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { nivelSimon } from "./lote7-logica";
import { nota } from "../efectos";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

const BOTONES = ["simon/si_rojo", "simon/si_azul", "simon/si_verde", "simon/si_amarillo"];
const LUZ = ["rgba(255,90,70,", "rgba(90,150,255,", "rgba(120,220,90,", "rgba(255,220,80,"];
const NOTAS = [0, 4, 7, 12]; // do, mi, sol, do agudo
export function precargarSimon(): void { precargar(["simon/si_fondo", "simon/si_mapa", ...BOTONES]); }
const datos = progreso("pp-simon");

export const juegoSimon: DefJuego = {
  id: "pp-simon", titulo: "Simón", descripcion: "Mira y escucha la secuencia de botones y repítela. Cada ronda, una nota más y un poco más rápido.",
  imagen: "arte/simon/si_rojo.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarSimon();
    return arrancar(lienzo, "pp-simon", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "simon/si_mapa", titulo: "Simón" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, sim = nivelSimon(1), ronda = 1, paso = 0, fase: "mira" | "tu" | "bien" = "mira", tFase = 0, vidas = 3, tFin = 0, ganado = false, perdido = false;
      let luz = [0, 0, 0, 0], pulso = [0, 0, 0, 0], empezado = false, mostrada = -1;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      let pos: { x: number; y: number; r: number }[] = [];

      const empezar = (k: number) => {
        n = k; sim = nivelSimon(k); ronda = 1; paso = 0; fase = "mira"; tFase = -0.8; mostrada = -1; vidas = 3; ganado = false; perdido = false; empezado = false;
        luz = [0, 0, 0, 0]; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const encender = (b: number) => { luz[b] = 1; pulso[b] = 1; nota(NOTAS[b]); };

      const pulsar = (b: number) => {
        if (fase !== "tu" || ganado || perdido) return;
        encender(b);
        const p = pos[b];
        if (b === sim.secuencia[paso]) {
          paso++; fx.estallido(p.x, p.y, MOSTAZA, 5, 0.5); ctx.vibrar("suave");
          if (paso >= ronda) {
            fase = "bien"; tFase = 0;
            fx.numero(ctx.ancho / 2, pos[0].y - pos[0].r - 30, ronda >= 5 && ronda % 5 === 0 ? `¡${ronda} seguidas!` : "¡Bien!", MOSTAZA, 22);
            if (ronda >= sim.meta) {
              ganado = true;
              const est = vidas === 3 ? 3 : vidas === 2 ? 2 : 1;
              superado(g, n, est); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n);
              ctx.sonar("combo");
              setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 900);
            }
          }
        } else {
          vidas--; temblor.sacudir(10, 0.35); ctx.sonar("error"); ctx.vibrar("error");
          fx.numero(ctx.ancho / 2, pos[0].y - pos[0].r - 30, vidas > 0 ? "¡Esa no! Otra vez" : "¡Esa no!", ROJO, 22);
          if (vidas <= 0) { perdido = true; setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 900); }
          else { fase = "mira"; tFase = -1; paso = 0; mostrada = -1; } // repite la misma ronda
        }
      };

      const actualizar = (dt: number) => {
        tFase += dt;
        if (fase === "mira" && tFase >= 0) {
          // Enseña la secuencia: cada nota dura «velocidad» y deja un hueco
          const k = Math.floor(tFase / sim.velocidad);
          if (k >= ronda) { fase = "tu"; paso = 0; return; }
          if (k > mostrada) { mostrada = k; encender(sim.secuencia[k]); }
        }
        if (fase === "bien" && tFase > 0.7 && !ganado) { ronda++; fase = "mira"; tFase = -0.3; mostrada = -1; }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && empezado && !ganado && !perdido) actualizar(dt);
        for (let b = 0; b < 4; b++) { luz[b] = Math.max(0, luz[b] - dt * (1 / Math.max(0.2, sim.velocidad * 0.7))); pulso[b] = Math.max(0, pulso[b] - dt * 5); }
        fondoPintado(c, ancho, alto, "simon/si_fondo", 0.4);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `Nivel ${n}`, `Llega a ${sim.meta} notas`, `${Math.min(ronda, sim.meta)}/${sim.meta}`, "ronda", { txt: "♥".repeat(Math.max(0, vidas)) + "♡".repeat(3 - Math.max(0, vidas)), color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, (Math.min(ronda, sim.meta) - 1 + (fase === "bien" ? 1 : 0)) / sim.meta, MOSTAZA);
        // Placa de madera con los 4 botones
        const lado = Math.min(ancho - 30, alto - 300), cx = ancho / 2, cy = 120 + 30 + lado / 2, r = lado * 0.22;
        panel(c, cx - lado / 2, cy - lado / 2, lado, lado, "#6b4428", 30);
        c.beginPath(); c.arc(cx, cy, lado * 0.16, 0, Math.PI * 2); c.fillStyle = "#3a2516"; c.fill(); c.lineWidth = 4; c.strokeStyle = TINTA; c.stroke();
        letras(c, fase === "tu" ? "¡Tú!" : fase === "bien" ? "¡Bien!" : empezado ? "Mira" : "", cx, cy + 2, 20, fase === "tu" ? MOSTAZA : PAPEL);
        pos = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: cx + dx * lado * 0.24, y: cy + dy * lado * 0.24, r }));
        pos.forEach((p, b) => {
          const esc = 1 - pulso[b] * 0.08;
          if (luz[b] > 0) { const gr = c.createRadialGradient(p.x, p.y, r * 0.3, p.x, p.y, r * 1.6); gr.addColorStop(0, LUZ[b] + (0.75 * luz[b]) + ")"); gr.addColorStop(1, LUZ[b] + "0)"); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r * 1.6, 0, Math.PI * 2); c.fill(); }
          if (!sprite(c, BOTONES[b], p.x, p.y, r * 2.2 * esc)) { c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fillStyle = LUZ[b] + "1)"; c.fill(); }
          if (luz[b] > 0) { c.beginPath(); c.arc(p.x, p.y, r * 0.8 * esc, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${luz[b] * 0.45})`; c.fill(); }
        });
        if (!empezado) { panel(c, ancho / 2 - 120, cy + lado / 2 + 20, 240, 56, MOSTAZA, 16); letras(c, "¡Empezar!", ancho / 2, cy + lado / 2 + 50, 22, TINTA, "center", false); zonas.empezar = { x: ancho / 2 - 120, y: cy + lado / 2 + 20, w: 240, h: 56 }; }
        else if (fase === "tu") letras(c, `Repite: ${paso}/${ronda}`, ancho / 2, cy + lado / 2 + 40, 20, PAPEL);
        panel(c, 20, alto - 70, 110, 48, PAPEL, 12); letras(c, "Mapa", 75, alto - 45, 16, TINTA, "center", false); zonas.mapa = { x: 20, y: alto - 70, w: 110, h: 48 };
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
          if (!empezado) { if (dentro(x, y, zonas.empezar)) { empezado = true; tFase = -0.6; ctx.sonar("subir"); } return; }
          const b = pos.findIndex((p) => Math.hypot(x - p.x, y - p.y) < p.r * 1.05);
          if (b >= 0) pulsar(b);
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: vidas === 3 ? 3 : vidas === 2 ? 2 : 1, lineas: [`Secuencia de ${sim.meta} notas`, vidas === 3 ? "Sin un fallo" : `Te quedaban ${vidas} ${vidas === 1 ? "vida" : "vidas"}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Esa no era!", lineas: [`Llegaste a ${ronda - 1} de ${sim.meta} notas`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
