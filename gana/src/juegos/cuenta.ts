// Cuenta Rápido con el estilo común de los años 30: por el prado cruzan corriendo ovejas, vacas y patitos (RunPod);
// cuando pasan, la pregunta: ¿cuántas ovejas? Cinco rondas por nivel, cada vez más animales y más rápidos, polvo,
// respuestas con salto y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { desfileCuenta, type Animal, type Desfile } from "./lote18-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

export function precargarCuenta(): void { precargar(["cuenta/cn_fondo", "cuenta/cn_mapa", "cuenta/cn_oveja", "cuenta/cn_vaca", "cuenta/cn_pato"]); }
const datos = progreso("pp-cuenta");
const RONDAS = 5, NOMBRE: Record<Animal, string> = { oveja: "ovejas", vaca: "vacas", pato: "patitos" }, VERDE = "#5f8a2a";

export const juegoCuenta: DefJuego = {
  id: "pp-cuenta", titulo: "Cuenta Rápido", descripcion: "Cuenta los animales que cruzan el prado. Al final te preguntan cuántos había de uno de ellos. ¡Acierta cuatro de cinco!",
  imagen: "arte/cuenta/cn_oveja.webp", color: "#7a9a3a",
  crear(lienzo, base) {
    precargarCuenta();
    return arrancar(lienzo, "pp-cuenta", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cuenta/cn_mapa", titulo: "Cuenta Rápido" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, ronda = 0, d: Desfile = desfileCuenta(1, 0, semilla(1)), t = 0, fase: "corren" | "pregunta" | "respuesta" = "corren", elegida = -1, aciertos = 0, tFin = 0, ganado = false, acabado = false, espera = 0;
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const nueva = () => { d = desfileCuenta(n, ronda, semilla(n * 301 + ronda * 7 + Math.floor(Math.random() * 999))); t = -0.6; fase = "corren"; elegida = -1; };
      const empezar = (m: number) => { n = m; ronda = 0; aciertos = 0; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; nueva(); ctx.sonar("toque"); };
      const estrellas = () => (aciertos === 5 ? 3 : 2);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 500);
      };
      const xBicho = (b: Desfile["bichos"][0]) => -60 + (t - b.sale) * b.v;

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego" && !acabado) {
          t += dt;
          if (fase === "corren" && t > 0 && d.bichos.every((b) => xBicho(b) > ancho + 60)) { fase = "pregunta"; ctx.sonar("cartas"); }
          if (fase === "respuesta") { espera -= dt; if (espera <= 0) { ronda++; if (ronda >= RONDAS || RONDAS - ronda + aciertos < 4) acabar(aciertos >= 4); else nueva(); } }
        }
        fondoPintado(c, ancho, alto, "cuenta/cn_fondo", 0.15);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, fase === "corren" ? "¡Cuenta bien!" : `¿Cuántas ${NOMBRE[d.pregunta]}?`, `${aciertos}`, "aciertos", { txt: `${Math.min(ronda + 1, RONDAS)}/${RONDAS}`, color: MOSTAZA });
        // Animales corriendo por tres carriles del prado
        const yCarril = (k: number) => alto * 0.42 + k * alto * 0.1;
        if (fase === "corren") for (const b of [...d.bichos].sort((p, q) => p.carril - q.carril)) {
          const x = xBicho(b); if (x < -60 || x > ancho + 60) continue;
          const y = yCarril(b.carril) - Math.abs(Math.sin((t - b.sale) * 12)) * 8, tam = b.tipo === "vaca" ? 84 : b.tipo === "oveja" ? 68 : 50;
          c.beginPath(); c.ellipse(x, yCarril(b.carril) + tam * 0.38, tam * 0.35, 6, 0, 0, Math.PI * 2); c.fillStyle = "rgba(29,20,16,0.2)"; c.fill();
          sprite(c, "cuenta/cn_" + b.tipo, x, y, tam, { estirar: 1 + Math.sin((t - b.sale) * 24) * 0.04 });
          if (Math.random() < 0.15) fx.estallido(x - tam * 0.4, yCarril(b.carril) + tam * 0.35, "#c9a066", 1, 0.3);
        }
        if (fase !== "corren") {
          panel(c, 30, alto * 0.24, ancho - 60, 110, PAPEL, 18);
          sprite(c, "cuenta/cn_" + d.pregunta, ancho / 2 - 70, alto * 0.24 + 55, 80);
          letras(c, `¿Cuántas ${NOMBRE[d.pregunta]}?`, ancho / 2 + 40, alto * 0.24 + 55, 20, TINTA);
          d.opciones.forEach((o, i) => {
            const bw = (ancho - 60) / 2, x = 20 + (i % 2) * (bw + 20), y = alto * 0.5 + Math.floor(i / 2) * 100;
            const col = fase === "pregunta" ? PAPEL : i === d.buena ? VERDE : i === elegida ? ROJO : "#c9c2b0";
            panel(c, x, y, bw, 84, col, 16); letras(c, String(o), x + bw / 2, y + 42, 38, fase === "respuesta" && (i === d.buena || i === elegida) ? PAPEL : TINTA);
            zonas["o" + i] = { x, y, w: bw, h: 84 };
          });
        }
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
          if (y < 84 && x < 140) { modo = "mapa"; g = datos.leer(); return; }
          if (fase !== "pregunta") return;
          for (let i = 0; i < 4; i++) if (dentro(x, y, zonas["o" + i])) {
            elegida = i; fase = "respuesta"; espera = 1.4; const z = zonas["o" + i];
            if (i === d.buena) { aciertos++; ctx.sonar("moneda"); ctx.vibrar("suave"); fx.estallido(z.x + z.w / 2, z.y + z.h / 2, MOSTAZA, 14, 0.9); }
            else { ctx.sonar("error"); temblor.sacudir(5, 0.2); fx.numero(ctx.ancho / 2, ctx.alto * 0.45, `Eran ${d.respuesta}`, ROJO, 22); }
            return;
          }
        },
        mover(x, y) { if (modo === "mapa") mapa.mover(x, y, g); },
        soltar(x, y) { if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); } },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${aciertos} de ${RONDAS} bien contados`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se escaparon!", lineas: [`${aciertos} de ${RONDAS}`, "Cuenta sólo un tipo de animal"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
