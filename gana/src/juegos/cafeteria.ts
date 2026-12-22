// Cafetería con el estilo común de los años 30: clientes animales (RunPod) llegan a la barra con su pedido en un
// bocadillo de cómic, arrastra (o toca y toca) cada producto hasta el cliente, cada producto tarda un poco en
// prepararse, barras de paciencia, propinas en corazones (no son monedas de la app) y mapa de niveles.

import { arrancar, type DefJuego } from "./marco";
import { nivelCafe, pedido, propina, servir, type NivelCafe, type Producto } from "./lote12-logica";
import { semilla } from "./lote10-logica";
import { Efectos, MOSTAZA, PAPEL, ROJO, TEAL, TINTA, barra, dentro, letras, panel, precargar, sprite, tarjetaFin, type Zona } from "./estilo";
import { MapaNiveles } from "./mapa";
import { Temblor, cabecera, fondoPintado, progreso, superado } from "./puzle";

const BICHOS = ["caf_buho", "caf_cerdo", "caf_perro"];
const PREP: Record<Producto, number> = { cafe: 1.4, tarta: 0.6, bocata: 1.0, zumo: 0.8 };
export function precargarCafeteria(): void { precargar(["cafeteria/caf_fondo", "cafeteria/caf_mapa", ...BICHOS.map((b) => "cafeteria/" + b), "cafeteria/caf_cafe", "cafeteria/caf_tarta", "cafeteria/caf_bocata", "cafeteria/caf_zumo"]); }
const datos = progreso("pp-cafeteria");
interface Cliente { hueco: number; cara: string; pide: Producto[]; total: number; paciencia: number; max: number; entra: number; sale: number; feliz: boolean; golpe: number }

export const juegoCafeteria: DefJuego = {
  id: "pp-cafeteria", titulo: "Cafetería", descripcion: "Arrastra cada producto hasta el cliente que lo pide antes de que se le acabe la paciencia. ¡Contentos dan propina!",
  imagen: "arte/cafeteria/caf_cafe.webp", color: "#a8743f",
  crear(lienzo, base) {
    precargarCafeteria();
    return arrancar(lienzo, "pp-cafeteria", base.toque, (ctx) => {
      let g = datos.leer();
      const mapa = new MapaNiveles({ fondo: "cafeteria/caf_mapa", titulo: "Cafetería" });
      let modo: "mapa" | "juego" | "fin" = "mapa";
      let n = 1, nv: NivelCafe = nivelCafe(1), az = semilla(1), clientes: Cliente[] = [], llegados = 0, contentos = 0, enfadados = 0, corazones = 0, prox = 0;
      let listo: Record<string, number> = {}, llevando: { que: Producto; x: number; y: number; movido: boolean } | null = null;
      let tFin = 0, ganado = false, acabado = false, fx = new Efectos(), temblor = new Temblor(), zonas: Record<string, Zona> = {}, reloj = 0;
      const huecoX = (h: number) => ctx.ancho * (0.2 + h * 0.3);

      const empezar = (m: number) => {
        n = m; nv = nivelCafe(m); az = semilla(m * 4441 + 3); clientes = []; llegados = 0; contentos = 0; enfadados = 0; corazones = 0; prox = 0.8;
        listo = {}; for (const p of nv.productos) listo[p] = 1; llevando = null; ganado = false; acabado = false; fx = new Efectos(); modo = "juego"; ctx.sonar("toque");
      };
      const estrellas = () => (enfadados === 0 ? 3 : enfadados <= 2 ? 2 : 1);
      const acabar = (bien: boolean) => {
        if (acabado) return;
        acabado = true; ganado = bien; llevando = null;
        if (bien) { superado(g, n, estrellas()); datos.guardar(g); ctx.guardarMejor(n); ctx.nivel(n); }
        setTimeout(() => { modo = "fin"; tFin = 0; ctx.sonar(bien ? "victoria" : "derrota"); if (bien) { ctx.vibrar("exito"); for (let q = 0; q < 60; q++) fx.estallido(ctx.ancho / 2, ctx.alto * 0.35, [ROJO, MOSTAZA, TEAL][q % 3], 1, 2.2); } }, 700);
      };
      const yCliente = () => ctx.alto * 0.42;

      const actualizar = (dt: number) => {
        if (acabado) return;
        for (const p of nv.productos) listo[p] = Math.min(1, listo[p] + dt / PREP[p]);
        prox -= dt;
        const libres = [0, 1, 2].filter((h) => !clientes.some((c) => c.hueco === h && c.sale === 0));
        if (prox <= 0 && llegados < nv.clientes && libres.length) {
          const h = libres[Math.floor(az() * libres.length)], pide = pedido(nv, az);
          clientes.push({ hueco: h, cara: BICHOS[Math.floor(az() * BICHOS.length)], pide, total: pide.length, paciencia: nv.paciencia + pide.length * 3, max: nv.paciencia + pide.length * 3, entra: 0, sale: 0, feliz: false, golpe: 0 });
          llegados++; prox = nv.cada * (0.7 + az() * 0.6); ctx.sonar("toque");
        }
        for (const c of clientes) {
          c.entra = Math.min(1, c.entra + dt * 3); c.golpe = Math.max(0, c.golpe - dt);
          if (c.sale > 0) { c.sale += dt; continue; }
          c.paciencia -= dt;
          if (c.paciencia <= 0) {
            c.sale = 0.01; c.feliz = false; enfadados++; ctx.sonar("error"); temblor.sacudir(4, 0.2);
            fx.numero(huecoX(c.hueco), yCliente() - 80, "¡Hmpf!", ROJO, 22);
          }
        }
        clientes = clientes.filter((c) => c.sale < 0.8);
        if (enfadados > nv.clientes - nv.objetivo) acabar(false);
        else if (llegados >= nv.clientes && !clientes.some((c) => c.sale === 0)) acabar(contentos >= nv.objetivo);
      };

      const entregar = (que: Producto, x: number, y: number) => {
        const c = clientes.find((q) => q.sale === 0 && Math.abs(x - huecoX(q.hueco)) < ctx.ancho * 0.15 && y > yCliente() - 130 && y < yCliente() + 80);
        if (!c) return false;
        if (!servir(c.pide, que)) { c.golpe = 0.3; ctx.sonar("error"); temblor.sacudir(2, 0.1); return true; }
        listo[que] = 0; ctx.sonar("cartas"); ctx.vibrar("suave");
        fx.estallido(huecoX(c.hueco), yCliente() - 60, PAPEL, 6, 0.5);
        if (!c.pide.length) {
          const p = propina(c.paciencia / c.max); c.sale = 0.01; c.feliz = true; contentos++; corazones += p;
          fx.numero(huecoX(c.hueco), yCliente() - 90, "♥".repeat(p), ROJO, 26); fx.estallido(huecoX(c.hueco), yCliente() - 40, MOSTAZA, 14, 1); ctx.sonar(p === 3 ? "combo" : "moneda");
        }
        return true;
      };

      const dibujarJuego = (dt: number) => {
        const { c, ancho, alto } = ctx;
        if (modo === "juego") actualizar(dt);
        fondoPintado(c, ancho, alto, "cafeteria/caf_fondo", 0.25);
        const sacudido = temblor.aplicar(c, dt);
        cabecera(c, ancho, `‹ Nivel ${n}`, `Contenta a ${nv.objetivo} de ${nv.clientes}`, String(contentos), "contentos", { txt: `♥ ${corazones}`, color: ROJO });
        barra(c, 26, 88, ancho - 52, 10, Math.min(1, contentos / nv.objetivo), contentos >= nv.objetivo ? "#7a9a3a" : MOSTAZA);
        const yc = yCliente();
        for (const cl of clientes) {
          const x = huecoX(cl.hueco) + (cl.sale > 0 ? (cl.feliz ? 1 : -1) * cl.sale * 300 : (1 - cl.entra) * 200), bote = Math.abs(Math.sin(reloj * 3 + cl.hueco)) * 3;
          const sacude = cl.golpe > 0 ? Math.sin(reloj * 60) * 4 : 0, enfadado = cl.paciencia / cl.max < 0.3 && cl.sale === 0;
          c.save(); if (enfadado) c.filter = "sepia(0.6) saturate(2) hue-rotate(-20deg)";
          sprite(c, "cafeteria/" + cl.cara, x + sacude, yc - bote, 120, { alfa: cl.sale > 0 ? 1 - cl.sale : 1 });
          c.restore();
          if (cl.sale > 0) continue;
          // Bocadillo con el pedido
          const bw = 30 + cl.pide.length * 34, bx = x - bw / 2, by = yc - 140;
          panel(c, bx, by, bw, 44, PAPEL, 14);
          c.beginPath(); c.moveTo(x - 8, by + 44); c.lineTo(x, by + 56); c.lineTo(x + 8, by + 44); c.fillStyle = PAPEL; c.fill();
          cl.pide.forEach((p, k) => sprite(c, "cafeteria/caf_" + p, bx + 32 + k * 34, by + 22, 30));
          barra(c, x - 40, yc + 64, 80, 8, cl.paciencia / cl.max, cl.paciencia / cl.max > 0.5 ? "#7a9a3a" : cl.paciencia / cl.max > 0.25 ? MOSTAZA : ROJO);
        }
        // Barra de madera y productos
        const yb = alto - 150;
        c.fillStyle = "#6b4226"; c.fillRect(0, yb, ancho, 150); c.fillStyle = "#8a5a33"; c.fillRect(0, yb, ancho, 16); c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(0, yb + 16, ancho, 4);
        const w = ancho / nv.productos.length;
        nv.productos.forEach((p, k) => {
          const x = w * k + w / 2, y = yb + 80, r = Math.min(40, w * 0.4), l = listo[p];
          zonas["p" + k] = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
          c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 3; c.strokeStyle = TINTA; c.stroke();
          if (l < 1) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - l)); c.closePath(); c.fillStyle = "rgba(29,20,16,0.35)"; c.fill(); }
          const lleva = llevando?.que === p;
          sprite(c, "cafeteria/caf_" + p, x, y - (l >= 1 ? Math.abs(Math.sin(reloj * 4 + k)) * 2 : 0), r * 1.5, { alfa: lleva ? 0.35 : l >= 1 ? 1 : 0.6 });
        });
        if (llevando) { c.save(); c.translate(llevando.x, llevando.y); c.rotate(Math.sin(reloj * 10) * 0.08); sprite(c, "cafeteria/caf_" + llevando.que, 0, 0, 62); c.restore(); }
        if (contentos === 0 && llegados <= 1) letras(c, "Arrastra el producto al cliente", ancho / 2, yb - 16, 15, PAPEL);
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
          if (acabado) return;
          // Si ya lleva algo (tocar y tocar), este toque es la entrega
          if (llevando && !llevando.movido) { const q = llevando.que; llevando = null; if (!entregar(q, x, y)) ctx.sonar("toque"); return; }
          for (let k = 0; k < nv.productos.length; k++) if (dentro(x, y, zonas["p" + k])) {
            const p = nv.productos[k];
            if (listo[p] < 1) { ctx.sonar("error"); return; }
            llevando = { que: p, x, y, movido: false }; ctx.sonar("toque"); return;
          }
        },
        mover(x, y) {
          if (modo === "mapa") { mapa.mover(x, y, g); return; }
          if (llevando) { if (Math.hypot(x - llevando.x, y - llevando.y) > 8) llevando.movido = true; llevando.x = x; llevando.y = y; }
        },
        soltar(x, y) {
          if (modo === "mapa") { const m = mapa.soltar(x, y, g); if (m) empezar(m); return; }
          if (llevando && llevando.movido) { const q = llevando.que; llevando = null; entregar(q, x, y); }
        },
        fotograma(dt) {
          const { c, ancho, alto } = ctx;
          reloj += dt;
          if (modo === "mapa") { mapa.dibujar(c, ancho, alto, g); return; }
          dibujarJuego(Math.min(dt, 1 / 30));
          if (modo === "fin") {
            tFin += dt;
            const z = ganado
              ? tarjetaFin(c, ancho, alto, tFin, { titulo: `¡Nivel ${n}!`, estrellas: estrellas(), lineas: [`${contentos} clientes contentos · ♥ ${corazones}`], record: false, boton: "Siguiente nivel", salir: "Volver al mapa" })
              : tarjetaFin(c, ancho, alto, tFin, { titulo: "¡Se fueron enfadados!", lineas: [`${contentos} de ${nv.objetivo} contentos`, "Atiende primero al que tiene menos paciencia"], record: false, boton: "Reintentar", salir: "Volver al mapa" });
            zonas.otra = z.otra; zonas.salir = z.salir!;
          }
        },
      };
    });
  },
};
