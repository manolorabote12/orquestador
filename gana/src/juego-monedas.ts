// «Lluvia de Monedas», juego propio de PlayPaga: mueve el cofre y atrapa monedas y estrellas; esquiva las bombas.
// Partidas cortas que van acelerando. Las monedas del juego son puntos: lo que paga es el tiempo jugado (servidor).

import { sonar, vibrar } from "./efectos";

interface Cosa { x: number; y: number; v: number; tipo: "moneda" | "estrella" | "bomba"; giro: number }
interface Chispa { x: number; y: number; vx: number; vy: number; vida: number; color: string }

export interface Partida { parar(): void }

function cargar(src: string): HTMLImageElement {
  const i = new Image();
  i.src = src;
  return i;
}

export function iniciarLluvia(lienzo: HTMLCanvasElement, alTocar: () => void): Partida {
  const c = lienzo.getContext("2d")!;
  const cofre = cargar("arte/cofre/hola.webp");
  const moneda = cargar("arte/moneda.webp");
  let ancho = 0, alto = 0, dpr = 1;
  const ajustar = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    ancho = lienzo.clientWidth; alto = lienzo.clientHeight;
    lienzo.width = ancho * dpr; lienzo.height = alto * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  ajustar();
  window.addEventListener("resize", ajustar);

  let cx = ancho / 2, objetivo = cx;
  let cosas: Cosa[] = [], chispas: Chispa[] = [];
  let puntos = 0, mejor = Number(localStorage.getItem("pp-lluvia-mejor") ?? 0), vidas = 3, t = 0, siguiente = 0, fin = false, pausa = 0;
  const tamCofre = () => Math.min(110, ancho * 0.26);

  const mover = (ev: PointerEvent) => {
    const r = lienzo.getBoundingClientRect();
    objetivo = ev.clientX - r.left;
    alTocar();
  };
  const tocar = (ev: PointerEvent) => {
    mover(ev);
    if (fin && pausa <= 0) { puntos = 0; vidas = 3; cosas = []; t = 0; fin = false; sonar("toque"); }
  };
  lienzo.addEventListener("pointermove", mover);
  lienzo.addEventListener("pointerdown", tocar);

  const estallido = (x: number, y: number, color: string, n = 10) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3;
      chispas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, vida: 1, color });
    }
  };

  let antes = performance.now(), anim = 0;
  const bucle = (ahora: number) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    t += dt;
    pausa -= dt;
    const velocidad = 1 + Math.min(2.2, t / 40);
    // Fondo
    const g = c.createLinearGradient(0, 0, 0, alto);
    g.addColorStop(0, "#7b5cff"); g.addColorStop(1, "#ff86b8");
    c.fillStyle = g;
    c.fillRect(0, 0, ancho, alto);
    c.fillStyle = "rgba(255,255,255,0.25)";
    for (let i = 0; i < 18; i++) { const x = (i * 97 + t * 8) % ancho, y = (i * 53 + t * 20 * (1 + (i % 3))) % alto; c.fillRect(x, y, 2, 2); }

    if (!fin) {
      siguiente -= dt;
      if (siguiente <= 0) {
        const r = Math.random();
        const tipo: Cosa["tipo"] = r < 0.18 + Math.min(0.12, t / 300) ? "bomba" : r < 0.3 ? "estrella" : "moneda";
        cosas.push({ x: 24 + Math.random() * (ancho - 48), y: -30, v: (150 + Math.random() * 90) * velocidad, tipo, giro: Math.random() * 6 });
        siguiente = Math.max(0.28, 0.85 / velocidad);
      }
    }
    // Cofre
    cx += (objetivo - cx) * Math.min(1, dt * 14);
    const tc = tamCofre(), cy = alto - tc * 0.95;
    for (const k of cosas) {
      k.y += k.v * dt;
      k.giro += dt * 4;
      const cerca = Math.abs(k.x - cx) < tc * 0.48 && k.y > cy + tc * 0.1 && k.y < cy + tc * 0.6;
      if (cerca && !fin) {
        k.y = alto + 100;
        if (k.tipo === "bomba") {
          vidas--; sonar("error"); vibrar("error"); estallido(k.x, cy + 20, "#2b2350", 16);
          if (vidas <= 0) { fin = true; pausa = 1; if (puntos > mejor) { mejor = puntos; try { localStorage.setItem("pp-lluvia-mejor", String(mejor)); } catch { /* nada */ } } }
        } else {
          puntos += k.tipo === "estrella" ? 5 : 1; sonar("moneda"); vibrar(); estallido(k.x, cy + 10, k.tipo === "estrella" ? "#ffffff" : "#ffc93c");
        }
      }
    }
    cosas = cosas.filter((k) => k.y < alto + 40);
    for (const k of cosas) {
      c.save(); c.translate(k.x, k.y);
      if (k.tipo === "moneda") { c.scale(Math.abs(Math.cos(k.giro)) * 0.7 + 0.3, 1); if (moneda.complete) c.drawImage(moneda, -18, -18, 36, 36); }
      else if (k.tipo === "estrella") {
        c.rotate(k.giro); c.fillStyle = "#fff6a8"; c.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 20, a = (i * Math.PI) / 5; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
        c.closePath(); c.fill(); c.strokeStyle = "#e09a12"; c.lineWidth = 3; c.stroke();
      } else {
        c.fillStyle = "#2b2350"; c.beginPath(); c.arc(0, 0, 17, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#ff6b5f"; c.fillRect(-3, -26, 6, 10);
        c.fillStyle = "#fff"; c.beginPath(); c.arc(-6, -5, 4, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    if (cofre.complete) c.drawImage(cofre, cx - tc / 2, cy, tc, tc * (cofre.naturalHeight / Math.max(1, cofre.naturalWidth)));
    for (const p of chispas) { p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.vida -= dt * 1.6; c.globalAlpha = Math.max(0, p.vida); c.fillStyle = p.color; c.fillRect(p.x, p.y, 5, 5); }
    c.globalAlpha = 1;
    chispas = chispas.filter((p) => p.vida > 0);
    // Marcador
    c.fillStyle = "#fff"; c.font = "700 28px Fredoka, sans-serif"; c.textAlign = "left";
    c.fillText(String(puntos), 16, 64);
    c.font = "600 14px Nunito, sans-serif"; c.fillText(`Récord ${mejor}`, 16, 84);
    c.textAlign = "right"; c.font = "700 24px Fredoka, sans-serif";
    c.fillText("♥".repeat(Math.max(0, vidas)) + "♡".repeat(Math.max(0, 3 - vidas)), ancho - 16, 64);
    if (fin) {
      c.fillStyle = "rgba(43,35,80,0.55)"; c.fillRect(0, 0, ancho, alto);
      c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 34px Fredoka, sans-serif";
      c.fillText(puntos >= mejor && puntos > 0 ? "¡Nuevo récord!" : "¡Fin!", ancho / 2, alto / 2 - 20);
      c.font = "700 22px Fredoka, sans-serif"; c.fillText(`${puntos} puntos`, ancho / 2, alto / 2 + 16);
      c.font = "600 16px Nunito, sans-serif"; c.fillText("Toca para jugar otra", ancho / 2, alto / 2 + 52);
    }
    anim = requestAnimationFrame(bucle);
  };
  anim = requestAnimationFrame(bucle);
  return {
    parar() {
      cancelAnimationFrame(anim);
      window.removeEventListener("resize", ajustar);
    },
  };
}
