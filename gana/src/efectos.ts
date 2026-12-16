// Efectos de PlayPaga: lluvia de monedas que vuela al saldo, contador que sube, sonidos (sintetizados, sin
// archivos) y vibración. Todo respeta «reducir movimiento» y el interruptor de sonido.

import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

const quieto = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// ------------------------------------------------------------------ sonido

let ctx: AudioContext | null = null;
export function sonidoActivo(): boolean {
  try { return localStorage.getItem("pp-sonido") !== "0"; } catch { return true; }
}
export function ponerSonido(si: boolean): void {
  try { localStorage.setItem("pp-sonido", si ? "1" : "0"); } catch { /* nada */ }
}

function tono(frec: number, inicio: number, dur: number, vol = 0.18, tipo: OscillatorType = "sine"): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frec, ctx.currentTime + inicio);
  g.gain.setValueAtTime(0, ctx.currentTime + inicio);
  g.gain.linearRampToValueAtTime(vol, ctx.currentTime + inicio + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + inicio + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + inicio);
  o.stop(ctx.currentTime + inicio + dur + 0.05);
}

export type Sonido = "moneda" | "fanfarria" | "toque" | "cofre" | "error";
export function sonar(s: Sonido): void {
  if (!sonidoActivo()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { return; }
  if (s === "moneda") { tono(1319, 0, 0.12, 0.14, "square"); tono(1976, 0.07, 0.35, 0.12, "square"); }
  else if (s === "toque") tono(660, 0, 0.06, 0.08, "triangle");
  else if (s === "error") { tono(330, 0, 0.12, 0.12, "triangle"); tono(247, 0.1, 0.2, 0.12, "triangle"); }
  else if (s === "cofre") { tono(196, 0, 0.18, 0.2, "triangle"); tono(392, 0.12, 0.25, 0.16, "triangle"); tono(784, 0.25, 0.4, 0.12); }
  else if (s === "fanfarria") [523, 659, 784, 1047].forEach((f, i) => tono(f, i * 0.11, i === 3 ? 0.6 : 0.16, 0.15, "square"));
}

// ------------------------------------------------------------------ vibración

export function vibrar(tipo: "suave" | "exito" | "error" = "suave"): void {
  try {
    if (Capacitor.isNativePlatform()) {
      if (tipo === "exito") void Haptics.notification({ type: NotificationType.Success });
      else if (tipo === "error") void Haptics.notification({ type: NotificationType.Error });
      else void Haptics.impact({ style: ImpactStyle.Light });
    } else navigator.vibrate?.(tipo === "exito" ? [20, 40, 30] : tipo === "error" ? [60] : 12);
  } catch { /* sin vibración */ }
}

// ------------------------------------------------------------------ lluvia de monedas

/** Monedas que salen de `desde` (o del centro) y vuelan a `hacia` (la píldora del saldo). */
export function lluviaMonedas(cantidad: number, desde?: Element | null, hacia?: Element | null): Promise<void> {
  sonar("moneda");
  vibrar("exito");
  if (quieto()) return Promise.resolve();
  const n = Math.max(6, Math.min(24, Math.round(Math.sqrt(cantidad) * 2)));
  const o = desde?.getBoundingClientRect() ?? new DOMRect(innerWidth / 2 - 20, innerHeight / 2 - 20, 40, 40);
  const d = hacia?.getBoundingClientRect() ?? new DOMRect(innerWidth - 70, 20, 40, 30);
  const capa = document.createElement("div");
  capa.className = "lluvia";
  document.body.append(capa);
  const vuelos: Promise<unknown>[] = [];
  for (let i = 0; i < n; i++) {
    const m = document.createElement("img");
    m.src = "arte/moneda.webp";
    m.alt = "";
    capa.append(m);
    const x0 = o.left + o.width / 2, y0 = o.top + o.height / 2;
    const ang = Math.random() * Math.PI * 2, r = 50 + Math.random() * 90;
    const x1 = x0 + Math.cos(ang) * r, y1 = y0 + Math.sin(ang) * r - 40;
    const x2 = d.left + d.width / 2, y2 = d.top + d.height / 2;
    const anim = m.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(0.4) rotate(0deg)`, opacity: 0 },
      { transform: `translate(${x1}px, ${y1}px) scale(1) rotate(${180 + Math.random() * 180}deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x2}px, ${y2}px) scale(0.5) rotate(540deg)`, opacity: 0.9 },
    ], { duration: 900 + Math.random() * 300, delay: i * 35, easing: "cubic-bezier(.5,0,.4,1)", fill: "forwards" });
    vuelos.push(anim.finished.then(() => {
      m.remove();
      if (i % 3 === 0) sonar("toque");
    }));
  }
  return Promise.all(vuelos).then(() => {
    capa.remove();
    hacia?.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 350, easing: "ease-out" });
  });
}

/** El número sube de `de` a `a` (mientras las monedas llegan). */
export function contar(el: Element, de: number, a: number, formato: (n: number) => string): void {
  if (quieto() || de === a) { el.textContent = formato(a); return; }
  const t0 = performance.now(), dur = 1100;
  const paso = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = formato(Math.round(de + (a - de) * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/** Confeti de estrellas y gemas para los momentos grandes (cofre, primer retiro). */
export function fiesta(): void {
  sonar("fanfarria");
  vibrar("exito");
  if (quieto()) return;
  const capa = document.createElement("div");
  capa.className = "lluvia";
  document.body.append(capa);
  const colores = ["#ff5fa2", "#7b5cff", "#22c3c3", "#ffc93c", "#3ccf7a"];
  for (let i = 0; i < 60; i++) {
    const p = document.createElement(i % 6 === 0 ? "img" : "i");
    if (p instanceof HTMLImageElement) { p.src = "arte/moneda.webp"; p.alt = ""; }
    else {
      p.style.background = colores[i % colores.length];
      if (i % 4 === 0) p.className = "estrella";
    }
    capa.append(p);
    const x = Math.random() * innerWidth;
    p.animate([
      { transform: `translate(${x}px, -30px) rotate(0deg)` },
      { transform: `translate(${x + (Math.random() - 0.5) * 160}px, ${innerHeight + 40}px) rotate(${Math.random() * 720}deg)` },
    ], { duration: 1600 + Math.random() * 1200, delay: Math.random() * 400, easing: "cubic-bezier(.3,.6,.6,1)", fill: "forwards" });
  }
  setTimeout(() => capa.remove(), 3400);
}
