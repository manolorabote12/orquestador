// Bolas de Nieve con el estilo común de los años 30: duelo por turnos entre un oso polar y un castor (RunPod) sobre
// colinas nevadas; arrastra hacia atrás desde el oso para apuntar (ángulo y fuerza, con el principio de la curva a
// la vista), el viento empuja la bola; impactos con nieve, vidas, máquina más certera nivel a nivel y mapa.

import { arrancar, type DefJuego } from "./marco";
import { ANCHO_D, POT_MAX, alturaSuelo, iaNieve, nivelNieve, simularTiro, type Duelo } from "./lote15-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarNieve(): void { precargar(["nieve/bn_fondo", "nieve/bn_mapa", "nieve/bn_oso", "nieve/bn_morsa"]); }
const datos = progreso("pp-nieve");

export const juegoNieve: DefJuego = {
  id: "pp-nieve", titulo: "Bolas de Nieve", descripcion: "Arrastra hacia atrás desde el oso para apuntar y suelta para lanzar. ¡Ojo con el viento! Tres impactos y el castor se rinde.",
  imagen: "arte/nieve/bn_oso.webp", color: "#8fc6d8",
  crear(lienzo, base) {
    precargarNieve();
    return arrancar(lienzo, "pp-nieve", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "nieve/bn_mapa", titulo: "Bolas de Nieve" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, d: Duelo = nivelNieve(1), turno: 1 | 2 = 1, vidasYo = 3, vidasRival = 3, tiros = 0, apunta: { ang: number; pot: number } | null = null, dedo: { x: number; y: number } | null = null;
      let vuelo: { ruta: { x: number; y: number }[]; k: number; acierta: boolean; quien: 1 | 2 } | null = null, pensando = 0, golpeYo = 0, golpeRival = 0;
      let tFin = 0, ganado = false, acabado = false, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0, copos: { x: number; y: number; v: number }[] = [];

      const empezar = (m: number) => {
        n = m; d = nivelNieve(m); turno = 1; vidasYo = 3; vidasRival = 3; tiros = 0; apunta = null; vuelo = null; pensando = 0; ganado = false; acabado = false; fx = new Efectos(); modo = "juego";
        copos = Array.from({ length: 40 }, () => ({ x: Math.random() * 360, y: Math.random() * 640, v: 20 + Math.random() * 30 })); ctx.sonar("toque");
      };
      const estrellas = () => (vidasYo === 3 ? 3 : vidasYo === 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };
      const lanzar = (quien: 1 | 2, ang: number, pot: number) => {
        const r = simularTiro(d, quien === 1 ? d.yo.x : d.rival.x, ang, pot, quien === 1 ? d.rival.x : d.yo.x);
        vuelo = { ruta: r.ruta, k: 0, acierta: r.acierta, quien }; ctx.sonar("tajo"); if (quien === 1) tiros++;
      };
      const yPersonaje = (x: number) => alturaSuelo(d, x) - 30;

      const actualizar = (dt: number) => {
        for (const cp of copos) { cp.y += cp.v * dt; cp.x += d.viento * 0.15 * dt; if (cp.y > 640) { cp.y = 80; cp.x = Math.random() * 360; } if (cp.x < 0) cp.x += 360; if (cp.x > 360) cp.x -= 360; }
        golpeYo = Math.max(0, golpeYo - dt); golpeRival = Math.max(0, golpeRival - dt);
        if (acabado) return;
        if (vuelo) {
          vuelo.k += dt * 60 * 1.6;
          if (vuelo.k >= vuelo.ruta.length - 1) {
            const fin = vuelo.ruta[vuelo.ruta.length - 1], quien = vuelo.quien;
            fx.estallido(fin.x, fin.y, "#ffffff", 16, 1); fx.humo(fin.x, fin.y, 4);
            if (vuelo.acierta) {
              temblor.sacudir(6, 0.3); ctx.sonar("choque"); ctx.vibrar(quien === 1 ? "suave" : "error");
              if (quien === 1) { vidasRival--; golpeRival = 0.6; fx.numero(fin.x, fin.y - 30, "¡Zas!", MOSTAZA, 26); if (vidasRival <= 0) { vuelo = null; acabar(true); return; } }
              else { vidasYo--; golpeYo = 0.6; if (vidasYo <= 0) { vuelo = null; acabar(false); return; } }
            } else ctx.sonar("golpe");
            vuelo = null;
            // El viento cambia un poco cada turno
            d.viento = Math.max(-90, Math.min(90, d.viento + (Math.random() - 0.5) * 20));
            turno = quien === 1 ? 2 : 1; if (turno === 2) pensando = 1;
          }
        } else if (turno === 2) { pensando -= dt; if (pensando <= 0) { const t = iaNieve(d, n); lanzar(2, t.ang, t.pot); } }
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#dfeef2"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        sprite(c, "nieve/bn_fondo", 180, 320, 700, { alfa: 0.9 });
        // Colinas de nieve
        c.beginPath(); c.moveTo(-20, 700); for (let x = 0; x <= ANCHO_D; x += 4) c.lineTo(x, d.suelo[x]); c.lineTo(380, 700); c.closePath();
        c.fillStyle = "#f7fbfc"; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
        c.fillStyle = "rgba(143,198,216,0.35)"; c.beginPath(); c.moveTo(-20, 700); for (let x = 0; x <= ANCHO_D; x += 4) c.lineTo(x, d.suelo[x] + 18); c.lineTo(380, 700); c.closePath(); c.fill();
        for (const cp of copos) { c.beginPath(); c.arc(cp.x, cp.y, 2, 0, Math.PI * 2); c.fillStyle = "rgba(255,255,255,0.85)"; c.fill(); }
        // Personajes
        const sacOso = golpeYo > 0 ? Math.sin(reloj * 50) * 4 : 0, sacMorsa = golpeRival > 0 ? Math.sin(reloj * 50) * 4 : 0;
        sprite(c, "nieve/bn_oso", d.yo.x + sacOso, yPersonaje(d.yo.x) - 4, 74, { estirar: apunta ? 0.94 : 1 + Math.sin(reloj * 3) * 0.02 });
        sprite(c, "nieve/bn_morsa", d.rival.x + sacMorsa, yPersonaje(d.rival.x) - 4, 74, { estirar: turno === 2 && !vuelo ? 0.95 + Math.sin(reloj * 10) * 0.03 : 1 + Math.sin(reloj * 3 + 1) * 0.02 });
        for (const [x, v] of [[d.yo.x, vidasYo], [d.rival.x, vidasRival]] as [number, number][]) letras(c, "♥".repeat(Math.max(0, v)) + "♡".repeat(3 - Math.max(0, v)), x, yPersonaje(x) - 56, 16, ROJO);
        // Puntería: el principio de la curva
        if (apunta && turno === 1 && !vuelo) {
          const r = simularTiro(d, d.yo.x, apunta.ang, apunta.pot, d.rival.x), corte = Math.min(r.ruta.length, 34);
          for (let k = 2; k < corte; k += 3) { c.beginPath(); c.arc(r.ruta[k].x, r.ruta[k].y, 5.5 - k * 0.09, 0, Math.PI * 2); c.fillStyle = `rgba(201,62,42,${0.95 - k / 50})`; c.fill(); c.lineWidth = 1.5; c.strokeStyle = PAPEL; c.stroke(); }
          letras(c, `${Math.round((apunta.pot / POT_MAX) * 100)} %`, d.yo.x + 30, yPersonaje(d.yo.x) - 80, 14, TINTA);
        }
        if (vuelo) { const k = Math.min(vuelo.ruta.length - 1, Math.floor(vuelo.k)), p = vuelo.ruta[k]; c.beginPath(); c.arc(p.x, p.y, 8, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = TINTA; c.stroke(); for (let q = 1; q < 6; q++) { const z = vuelo.ruta[Math.max(0, k - q * 2)]; c.beginPath(); c.arc(z.x, z.y, 6 - q, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${0.6 - q * 0.1})`; c.fill(); } }
        // Viento
        panel(c, 130, 108, 100, 34, PAPEL, 10);
        const vv = d.viento / 90; c.strokeStyle = TEAL; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(180 - vv * 30, 125); c.lineTo(180 + vv * 30, 125); c.stroke();
        if (Math.abs(vv) > 0.05) { c.beginPath(); c.moveTo(180 + vv * 30, 125); c.lineTo(180 + vv * 30 - Math.sign(vv) * 8, 119); c.moveTo(180 + vv * 30, 125); c.lineTo(180 + vv * 30 - Math.sign(vv) * 8, 131); c.stroke(); }
        letras(c, "viento", 180, 152, 12, TINTA);
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        cabecera(c, ancho, `‹ Nivel ${n}`, turno === 1 ? (vuelo ? "¡Allá va!" : "Te toca: arrastra desde el oso") : "Apunta el castor…", String(tiros), "bolas", { txt: `${vidasYo} ♥ ${vidasRival}`, color: ROJO });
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
          if (turno === 1 && !vuelo && !acabado) dedo = { x: mundo.x(x), y: mundo.y(y) };
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (!dedo) return;
          // Tirachinas: se lanza hacia el lado contrario del arrastre
          const dx = dedo.x - mundo.x(x), dy = dedo.y - mundo.y(y), largo = Math.hypot(dx, dy);
          if (largo < 10) { apunta = null; return; }
          apunta = { ang: Math.max(0.15, Math.min(1.45, Math.atan2(-dy, Math.max(1, dx)))), pot: Math.min(POT_MAX, 100 + largo * 2.6) };
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (dedo && apunta && turno === 1 && !vuelo) lanzar(1, apunta.ang, apunta.pot);
          dedo = null; apunta = null;
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(dt);
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`El castor se rinde en ${tiros} bolas`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Te enterraron en nieve!", lineas: ["Corrige el tiro según el viento"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
