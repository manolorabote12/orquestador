// Lógica pura del lote 17: Hamburguesas, La Balanza, Paracaídas, Jaulas de Números y Cálculo Rápido.

import { semilla, type Azar } from "./lote10-logica";

// =============================================================== HAMBURGUESAS
export const INGREDIENTES = ["carne", "queso", "lechuga", "tomate", "cebolla"] as const;
export type Ingrediente = (typeof INGREDIENTES)[number];
export function pedidoBurger(n: number, k: number, az: Azar): Ingrediente[] {
  const capas = Math.min(7, 2 + Math.floor(n / 4) + Math.floor(k / 2)), tipos = Math.min(5, 3 + Math.floor(n / 5));
  return Array.from({ length: capas }, () => INGREDIENTES[Math.floor(az() * tipos)]);
}
/** Comprueba la capa nueva: "bien", "mal" o "completa". */
export function pasoBurger(pedido: Ingrediente[], puestos: Ingrediente[], nuevo: Ingrediente): "bien" | "mal" | "completa" {
  if (pedido[puestos.length] !== nuevo) return "mal";
  return puestos.length + 1 === pedido.length ? "completa" : "bien";
}
export const tiempoMemoria = (n: number, capas: number) => Math.max(1.2, 1 + capas * 0.55 - n * 0.03);

// =============================================================== LA BALANZA
export interface Balanza { carga: number; pesas: number[]; minimo: number }
/** Mínimo de pesas para equilibrar: cada pesa puede ir al plato de la carga (resta) o al otro (suma), o quedarse fuera. */
export function minimoBalanza(carga: number, pesas: number[]): number {
  let mejor = new Map<number, number>([[0, 0]]);
  for (const p of pesas) {
    const nuevo = new Map(mejor);
    for (const [s, c] of mejor) for (const d of [p, -p]) { const k = s + d; if (Math.abs(k) > 200) continue; if ((nuevo.get(k) ?? 99) > c + 1) nuevo.set(k, c + 1); }
    mejor = nuevo;
  }
  return mejor.get(carga) ?? -1;
}
export function nivelBalanza(n: number): Balanza {
  for (let intento = 0; ; intento++) {
    const az = semilla(n * 4813 + intento * 3), juegos = [[1, 2, 5, 10], [1, 3, 9, 27], [2, 3, 7, 12], [1, 4, 6, 15], [3, 5, 8, 20]];
    const base = juegos[Math.min(juegos.length - 1, Math.floor(n / 6))].slice(), pesas: number[] = [];
    for (const p of base) { const cuantas = 1 + Math.floor(az() * 2); for (let k = 0; k < cuantas; k++) pesas.push(p); }
    const carga = 3 + Math.floor(az() * Math.min(60, 10 + n * 3));
    const m = minimoBalanza(carga, pesas);
    if (m >= Math.min(4, 1 + Math.floor(n / 4)) || (m > 0 && intento > 50)) return { carga, pesas, minimo: m };
  }
}

// =============================================================== PARACAÍDAS
export interface Salto { aros: { x: number; y: number; cogido: boolean }[]; pajaros: { x: number; y: number; v: number }[]; fondo: number; diana: number }
export function nivelParacaidas(n: number): Salto {
  const az = semilla(n * 3907 + 1), fondo = 2400 + Math.min(30, n) * 120, aros: Salto["aros"] = [], pajaros: Salto["pajaros"] = [];
  let x = 180;
  for (let y = 500; y < fondo - 300; y += 220 + az() * 80) { x = Math.max(60, Math.min(300, x + (az() - 0.5) * 220)); aros.push({ x, y, cogido: false }); }
  for (let y = 650; y < fondo - 250; y += Math.max(180, 420 - n * 12) + az() * 160) pajaros.push({ x: az() * 360, y, v: (60 + az() * (40 + n * 4)) * (az() < 0.5 ? -1 : 1) });
  return { aros, pajaros, fondo, diana: 60 + az() * 240 };
}

// =============================================================== JAULAS DE NÚMEROS
export interface Jaula { celdas: number[]; op: "+" | "-" | "×" | "÷" | "="; valor: number }
export interface Jaulas { tam: number; solucion: number[]; jaulas: Jaula[] }
export function nivelJaulas(n: number): Jaulas {
  const tam = n <= 6 ? 4 : n <= 20 ? 5 : 6, az = semilla(n * 7457 + 2);
  // Cuadrado latino barajando filas, columnas y símbolos de uno básico
  const base = Array.from({ length: tam }, (_, f) => Array.from({ length: tam }, (_, c) => ((f + c) % tam) + 1));
  const mezcla = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const filas = mezcla([...Array(tam).keys()]), cols = mezcla([...Array(tam).keys()]), sim = mezcla([...Array(tam).keys()].map((k) => k + 1));
  const solucion = Array.from({ length: tam * tam }, (_, i) => sim[base[filas[Math.floor(i / tam)]][cols[i % tam]] - 1]);
  // Jaulas creciendo al azar (tamaño 1 a 3, alguna de 4)
  const dueno = Array(tam * tam).fill(-1), jaulas: Jaula[] = [];
  for (let i = 0; i < tam * tam; i++) {
    if (dueno[i] >= 0) continue;
    const quiere = az() < 0.12 ? 1 : az() < 0.55 ? 2 : az() < 0.9 ? 3 : 4, celdas = [i]; dueno[i] = jaulas.length;
    while (celdas.length < quiere) {
      const libres = celdas.flatMap((q) => [q + 1, q - 1, q + tam, q - tam].filter((v) => v >= 0 && v < tam * tam && dueno[v] < 0 && (Math.abs((v % tam) - (q % tam)) + Math.abs(Math.floor(v / tam) - Math.floor(q / tam)) === 1)));
      if (!libres.length) break;
      const v = libres[Math.floor(az() * libres.length)]; celdas.push(v); dueno[v] = jaulas.length;
    }
    const vals = celdas.map((q) => solucion[q]);
    let op: Jaula["op"], valor: number;
    if (celdas.length === 1) { op = "="; valor = vals[0]; }
    else if (celdas.length === 2) {
      const [a, b] = [Math.max(...vals), Math.min(...vals)], r = az();
      if (r < 0.3 && a % b === 0) { op = "÷"; valor = a / b; } else if (r < 0.55) { op = "-"; valor = a - b; } else if (r < 0.8) { op = "+"; valor = a + b; } else { op = "×"; valor = a * b; }
    } else if (az() < 0.6) { op = "+"; valor = vals.reduce((s, v) => s + v, 0); } else { op = "×"; valor = vals.reduce((s, v) => s * v, 1); }
    jaulas.push({ celdas, op, valor });
  }
  return { tam, solucion, jaulas };
}
export function cumpleJaula(j: Jaula, vals: number[]): boolean {
  if (vals.some((v) => !v)) return false;
  switch (j.op) {
    case "=": return vals[0] === j.valor;
    case "+": return vals.reduce((s, v) => s + v, 0) === j.valor;
    case "×": return vals.reduce((s, v) => s * v, 1) === j.valor;
    case "-": return Math.abs(vals[0] - vals[1]) === j.valor;
    case "÷": return Math.max(vals[0], vals[1]) / Math.min(vals[0], vals[1]) === j.valor;
  }
}
/** Resuelto si filas y columnas no repiten y todas las jaulas se cumplen (vale cualquier solución, no sólo la generada). */
export function resueltoJaulas(J: Jaulas, t: number[]): boolean {
  const n = J.tam;
  for (let k = 0; k < n; k++) {
    const f = new Set(), c = new Set();
    for (let q = 0; q < n; q++) { const a = t[k * n + q], b = t[q * n + k]; if (!a || !b || f.has(a) || c.has(b)) return false; f.add(a); c.add(b); }
  }
  return J.jaulas.every((j) => cumpleJaula(j, j.celdas.map((q) => t[q])));
}

// =============================================================== CÁLCULO RÁPIDO
export interface Cuenta { texto: string; opciones: number[]; buena: number }
export function cuentaRapida(n: number, k: number, az: Azar): Cuenta {
  const nivel = Math.min(10, Math.floor(n / 3) + Math.floor(k / 6)), tope = 10 + nivel * 8;
  const ops = nivel < 2 ? ["+", "-"] : nivel < 5 ? ["+", "-", "×"] : ["+", "-", "×", "÷"];
  const op = ops[Math.floor(az() * ops.length)];
  let a = 1 + Math.floor(az() * tope), b = 1 + Math.floor(az() * tope), r = 0;
  if (op === "+") r = a + b;
  else if (op === "-") { if (b > a) [a, b] = [b, a]; r = a - b; }
  else if (op === "×") { a = 2 + Math.floor(az() * Math.min(12, 4 + nivel)); b = 2 + Math.floor(az() * Math.min(12, 4 + nivel)); r = a * b; }
  else { b = 2 + Math.floor(az() * Math.min(12, 3 + nivel)); r = 1 + Math.floor(az() * Math.min(12, 3 + nivel)); a = b * r; }
  // Opciones cercanas (los errores típicos: ±1, ±2, ±10)
  const cerca = new Set([r]);
  const saltos = [1, -1, 2, -2, 10, -10, 3, -3];
  while (cerca.size < 4) { const s = saltos[Math.floor(az() * saltos.length)]; if (r + s >= 0) cerca.add(r + s); }
  const opciones = [...cerca]; for (let i = opciones.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [opciones[i], opciones[j]] = [opciones[j], opciones[i]]; }
  return { texto: `${a} ${op} ${b}`, opciones, buena: opciones.indexOf(r) };
}
export const objetivoCalculo = (n: number) => Math.min(30, 10 + n);
