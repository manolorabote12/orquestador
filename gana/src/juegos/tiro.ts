// Tiro al Blanco de feria con el estilo común de los años 30: caseta con toldo, patos de hojalata, dianas y
// estrellas dibujados en RunPod que pasan en tres filas, toca para disparar, el blanco cae de espaldas, la
// estrella da 3 balas, contrarreloj y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { FILAS_T, disparoTiro, nivelTiro, pasoTiro, type Tiro } from "./lote8-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarTiro(): void { precargar(["tiro/tb_fondo", "tiro/tb_mapa", "tiro/tb_pato", "tiro/tb_diana", "tiro/tb_estrella"]); }
const datos = progreso("pp-tiro");
const SPRITE = { pato: "tiro/tb_pato", diana: "tiro/tb_diana", estrella: "tiro/tb_estrella" } as const;

export const juegoTiro: DefJuego = {
  id: "pp-tiro", titulo: "Tiro al Blanco", descripcion: "Toca los patos, dianas y estrellas de la caseta de feria antes de que se acabe el tiempo o las balas.",
  imagen: "arte/tiro/tb_pato.webp", color: MOSTAZA,
  crear(lienzo, base) {
    precargarTiro();
    return arrancar(lienzo, "pp-tiro", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "tiro/tb_mapa", titulo: "Tiro al Blanco" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, t: Tiro = nivelTiro(1), tFin = 0, ganado = false, acabado = false, empezado = false, racha = 0;
      let disparos: { x: number; y: number; t: number; acierto: boolean }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (k: number) => {
        n = k; t = nivelTiro(k); ganado = false; acabado = false; empezado = false; racha = 0; disparos = [];
        fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (t.puntos >= t.objetivo * 1.5 ? 3 : t.puntos >= t.objetivo * 1.2 ? 2 : 1);
      const terminar = () => {
        if (acabado) return;
        acabado = true; ganado = t.puntos >= t.objetivo;
        if (ganado) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("victoria"); ctx.vibrar("exito"); for (let k = 0; k < 60; k++) fx.estallido(180, 240, [ROJO, MOSTAZA, TEAL][k % 3], 1, 2.2); }, 500); }
        else setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar("derrota"); }, 500);
      };

      const disparar = (x: number, y: number) => {
        if (t.balas <= 0 || acabado) return;
        const b = disparoTiro(t, x, y);
        disparos.push({ x, y, t: 0, acierto: !!b });
        temblor.sacudir(3, 0.08); ctx.vibrar("suave");
        if (b) {
          racha++;
          const extra = racha >= 3 ? Math.floor(racha / 3) * 5 : 0;
          t.puntos += extra;
          ctx.sonar(b.tipo === "estrella" ? "cofre" : "golpe");
          fx.estallido(x, y, b.tipo === "estrella" ? MOSTAZA : PAPEL, b.tipo === "estrella" ? 18 : 8, 0.8);
          fx.numero(x, y - 30, b.tipo === "estrella" ? `+${b.puntos} y 3 balas` : `+${b.puntos + extra}`, MOSTAZA, b.tipo === "estrella" ? 20 : 18);
          if (racha >= 3 && racha % 3 === 0) fx.numero(180, 170, `¡Racha ×${racha}!`, MOSTAZA, 22);
        } else { racha = 0; ctx.sonar("toque"); }
        if (t.puntos >= t.objetivo * 1.5) terminar(); // ya vas sobrado: 3 estrellas
        else if (t.balas <= 0) setTimeout(terminar, 600);
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && empezado && !acabado) { pasoTiro(t, dt); if (t.tiempo <= 0) terminar(); }
        fondoPintado(c, ancho, alto, "tiro/tb_fondo", 0.15);
        mundo.ajustar(ancho, alto, 96);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // Tres raíles de madera; los blancos pasan por encima y caen de espaldas al acertar
        for (const y of FILAS_T) { c.fillStyle = TINTA; c.fillRect(0, y + 2, 360, 14); c.fillStyle = "#a8743f"; c.fillRect(0, y, 360, 12); c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(0, y, 360, 3); }
        for (const b of t.blancos) {
          const y = FILAS_T[b.fila], esc = 1 - b.caida;
          if (esc <= 0.02) continue;
          c.save(); c.translate(b.x, y); c.scale(1, esc);
          sprite(c, SPRITE[b.tipo], 0, -26, b.tipo === "estrella" ? 46 : 56, { espejo: b.vel < 0 && b.tipo === "pato" });
          c.restore();
        }
        // Agujeros de bala y fogonazo
        for (const d of disparos) {
          d.t += dt;
          if (d.t < 0.12) { c.beginPath(); c.arc(d.x, d.y, 18 * (1 - d.t * 6), 0, Math.PI * 2); c.fillStyle = "rgba(255,240,180,0.8)"; c.fill(); }
          if (!d.acierto) { c.globalAlpha = Math.max(0, 1 - d.t / 2); c.beginPath(); c.arc(d.x, d.y, 4, 0, Math.PI * 2); c.fillStyle = TINTA; c.fill(); c.globalAlpha = 1; }
        }
        disparos = disparos.filter((d) => d.t < 2);
        // Balas que quedan, en el mostrador
        for (let k = 0; k < t.balas; k++) { const x = 20 + (k % 16) * 20, y = 560 + Math.floor(k / 16) * 26; c.fillStyle = MOSTAZA; c.beginPath(); c.roundRect(x - 4, y - 10, 8, 20, 4); c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke(); }
        if (!empezado) letras(c, "Toca para empezar", 180, 500, 24, PAPEL);
        fx.dibujar(c, dt);
        c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, `Consigue ${t.objetivo} puntos`, String(t.puntos), "puntos", { txt: `${Math.ceil(t.tiempo)} s`, color: t.tiempo < 8 ? ROJO : MOSTAZA });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, t.puntos / t.objetivo), t.puntos >= t.objetivo ? "#7a9a3a" : MOSTAZA);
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
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          if (!empezado) { empezado = true; ctx.sonar("subir"); return; }
          disparar(mundo.x(x), mundo.y(y));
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${t.puntos} puntos (pedía ${t.objetivo})`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: t.balas <= 0 ? "Sin balas" : "¡Tiempo!", lineas: [`${t.puntos} de ${t.objetivo} puntos`], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
