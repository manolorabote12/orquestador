// Regata con el estilo común de los años 30: carrera de barcas río arriba vista desde arriba; toca alternando
// izquierda y derecha para remar (repetir el mismo lado frena). Remos animados, estela, rivales que reman a su
// ritmo, línea de meta con banderines, puestos y mapa de niveles. Barca de RunPod.

import { arrancar, type DefJuego } from "./marco";
import { LARGO_REGATA, palada, rivalesRegata, type Remero } from "./lote16-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Mundo, Temblor, cabecera, progreso, superado } from "./puzle";

export function precargarRegata(): void { precargar(["regata/rg_fondo", "regata/rg_mapa", "regata/rg_barca"]); }
const datos = progreso("pp-regata");
const CARRILES = [72, 144, 216, 288], TINTES = ["none", "hue-rotate(160deg)", "hue-rotate(260deg)", "hue-rotate(60deg)"];

export const juegoRegata: DefJuego = {
  id: "pp-regata", titulo: "Regata", descripcion: "Toca alternando izquierda y derecha para remar. Si repites el mismo lado, la barca frena. ¡Llega la primera a la meta!",
  imagen: "arte/regata/rg_barca.webp", color: "#3f7fa0",
  crear(lienzo, base) {
    precargarRegata();
    return arrancar(lienzo, "pp-regata", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "regata/rg_mapa", titulo: "Regata" });
      const mundo = new Mundo(360, 640);
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, yo: Remero = { y: 0, v: 0, lado: -1, ritmo: 0 }, rivales: { y: number; v: number; fase: number }[] = [], largo = 1600, cam = 0, cuenta = 3, tiempo = 0;
      let remoI = 0, remoD = 0, puesto = 0, llegadas: number[] = [], tFin = 0, ganado = false, acabado = false, estela: { x: number; y: number; t: number }[] = [];
      let fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;

      const empezar = (m: number) => {
        n = m; yo = { y: 0, v: 0, lado: -1, ritmo: 0 }; const az = semilla(m * 77 + 1);
        rivales = rivalesRegata(m, az).map((v, k) => ({ y: 0, v, fase: k * 1.3 })); largo = LARGO_REGATA(m); cam = 0; cuenta = 3; tiempo = 0; puesto = 0; llegadas = []; estela = [];
        ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => { const margen = Math.min(...rivales.map((r) => largo - r.y)); return margen > 260 ? 3 : margen > 100 ? 2 : 1; };
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(180, 220, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 900);
      };
      const pantallaY = (y: number) => 520 - (y - cam);

      const actualizar = (dt: number) => {
        if (acabado) return;
        if (cuenta > 0) { const antes = Math.ceil(cuenta); cuenta -= dt; if (Math.ceil(cuenta) !== antes) ctx.sonar(cuenta <= 0 ? "subir" : "toque"); return; }
        tiempo += dt;
        yo.v -= yo.v * 1.2 * dt; yo.y += yo.v * dt; // el frenado es proporcional: la velocidad depende del ritmo de paladas
        remoI = Math.max(0, remoI - dt * 4); remoD = Math.max(0, remoD - dt * 4);
        rivales.forEach((r, k) => { r.y += r.v * (1 + Math.sin(tiempo * 2.4 + r.fase) * 0.25) * dt; if (r.y >= largo && !llegadas.includes(k + 1)) llegadas.push(k + 1); });
        if (yo.y >= largo && !llegadas.includes(0)) { llegadas.push(0); puesto = llegadas.indexOf(0) + 1; acabar(puesto === 1); if (puesto === 1) { ctx.sonar("combo"); temblor.sacudir(4, 0.2); } }
        else if (llegadas.length >= 3 && !llegadas.includes(0)) { puesto = 4; acabar(false); }
        cam += (yo.y - cam) * Math.min(1, dt * 6);
        if (yo.v > 40 && Math.random() < 0.6) estela.push({ x: CARRILES[0] + (Math.random() - 0.5) * 16, y: yo.y - 30, t: 1 });
        for (const e of estela) e.t -= dt * 1.2;
        estela = estela.filter((e) => e.t > 0);
      };

      const barca = (c: CanvasRenderingContext2D, x: number, y: number, tinte: string, rI: number, rD: number) => {
        // La barca ya trae sus remos: con cada palada se balancea hacia el lado y salpica
        if (rI > 0.6 || rD > 0.6) { c.fillStyle = "rgba(255,255,255,0.6)"; for (const s of [-1, 1]) if ((s < 0 ? rI : rD) > 0.6) { c.beginPath(); c.arc(x + s * 40, y + 10, 6 + (s < 0 ? rI : rD) * 5, 0, Math.PI * 2); c.fill(); } }
        c.save(); c.translate(x, y); c.rotate((rD - rI) * 0.12); if (tinte !== "none") c.filter = tinte; sprite(c, "regata/rg_barca", 0, 0, 74); c.restore();
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(Math.min(dt, 1 / 30));
        mundo.ajustar(ancho, alto, 0);
        c.fillStyle = "#3f7fa0"; c.fillRect(0, 0, ancho, alto);
        const sacudido = temblor.aplicar(c, dt);
        mundo.entrar(c);
        // El río se desplaza: dos copias del fondo en bucle
        // Copias alternas volteadas en vertical para que el río no tenga cortes
        const des = (cam % 1280 + 1280) % 1280;
        sprite(c, "regata/rg_fondo", 180, des + 320, 640); sprite(c, "regata/rg_fondo", 180, des - 1280 + 320, 640);
        c.save(); c.translate(0, des - 320); c.scale(1, -1); sprite(c, "regata/rg_fondo", 180, 0, 640); c.restore();
        for (let k = 1; k < 4; k++) { const x = (CARRILES[k - 1] + CARRILES[k]) / 2; for (let y = -((cam * 1) % 40); y < 640; y += 40) { c.beginPath(); c.arc(x, y + (cam % 40 + 40) % 40, 3, 0, Math.PI * 2); c.fillStyle = k % 2 ? ROJO : PAPEL; c.fill(); } }
        // Meta
        const ym = pantallaY(largo);
        if (ym > -40 && ym < 700) { for (let x = 30; x < 330; x += 20) { c.fillStyle = (x / 20) % 2 ? PAPEL : TINTA; c.fillRect(x, ym - 5, 20, 10); } c.fillStyle = TINTA; c.fillRect(24, ym - 60, 6, 70); c.fillRect(330, ym - 60, 6, 70); for (let x = 30; x < 330; x += 22) { c.fillStyle = [ROJO, MOSTAZA, TEAL][(x / 22) % 3 | 0]; c.beginPath(); c.moveTo(x, ym - 58); c.lineTo(x + 18, ym - 58); c.lineTo(x + 9, ym - 44); c.fill(); } }
        for (const e of estela) { c.beginPath(); c.arc(e.x, pantallaY(e.y), 6 * e.t + 2, 0, Math.PI * 2); c.fillStyle = `rgba(255,255,255,${e.t * 0.5})`; c.fill(); }
        rivales.forEach((r, k) => { const v = Math.sin(tiempo * 6 + r.fase); barca(c, CARRILES[k + 1], pantallaY(r.y), TINTES[k + 1], Math.max(0, v), Math.max(0, -v)); });
        barca(c, CARRILES[0], pantallaY(yo.y), "none", remoI, remoD);
        letras(c, "TÚ", CARRILES[0], pantallaY(yo.y) + 50, 14, MOSTAZA);
        fx.dibujar(c, dt);
        c.restore();
        if (sacudido) c.restore();
        const delante = rivales.filter((r) => r.y > yo.y).length + 1;
        cabecera(c, ancho, `‹ Nivel ${n}`, `${Math.round(largo / 10)} m`, `${delante}º`, "puesto", { txt: `${Math.round(yo.v / 3)} nudos`, color: MOSTAZA });
        barra(c, 26, 88, ancho - 52, 8, Math.min(1, yo.y / largo), MOSTAZA);
        if (cuenta > 0) { panel(c, ancho / 2 - 60, alto / 2 - 50, 120, 100, PAPEL, 18); letras(c, String(Math.ceil(cuenta)), ancho / 2, alto / 2, 60, ROJO); }
        for (const [x, lado, on] of [[ancho * 0.25, "Izquierda", remoI > 0.5], [ancho * 0.75, "Derecha", remoD > 0.5]] as [number, string, boolean][]) {
          const quiere = (lado === "Izquierda" ? 0 : 1) !== yo.lado;
          panel(c, x - 70, alto - 94 + (on ? 4 : 0), 140, 76, on ? MOSTAZA : quiere ? PAPEL : "#c9c2b0", 16); letras(c, lado, x, alto - 56 + (on ? 4 : 0), 18, TINTA);
        }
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
          if (acabado || cuenta > 0) return;
          const lado: 0 | 1 = x < ctx.ancho / 2 ? 0 : 1, r = palada(yo, lado);
          if (lado === 0) remoI = 1; else remoD = 1;
          if (r > 0) { ctx.sonar("toque"); fx.estallido(CARRILES[0] + (lado ? 40 : -40), 520, "#dff3ff", 4, 0.4); } else { ctx.sonar("error"); temblor.sacudir(2, 0.1); }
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
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`¡Primera en ${Math.round(tiempo)} s!`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: `Llegaste ${puesto}º`, lineas: ["Alterna los lados con ritmo"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
