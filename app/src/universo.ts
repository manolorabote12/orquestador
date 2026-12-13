// Universo compartido (13 dic): lo que creas no se queda en un formato. Desde un juego (o cualquier creación) se lleva su
// mundo, su protagonista y su estilo a un cómic, un cuento, una canción, un vídeo o un pódcast. La idea queda escrita en
// el taller (se puede cambiar) y el encargo lleva «universo»: la descripción del mundo, que los estudios leen junto a la
// entrevista para mantener nombres, personajes y estética.

import type { App } from "./main";
import type { Proyecto } from "./api/juegos";
import { h } from "./ui";

const CLAVE = "orq-universo";

interface Destino { formato: string; nombre: string; idea: (t: string, mundo: string) => string }

const DESTINOS: Destino[] = [
  { formato: "comic", nombre: "Cómic", idea: (t, m) => `Un cómic ambientado en el mundo de mi juego «${t}». ${m} Una aventura nueva con los mismos personajes y el mismo estilo.` },
  { formato: "libro", nombre: "Cuento", idea: (t, m) => `Un cuento ilustrado con la historia de mi juego «${t}». ${m} Mismos personajes y mismo estilo visual.` },
  { formato: "cancion", nombre: "Canción", idea: (t, m) => `La canción oficial de mi juego «${t}». ${m} Que suene a su mundo y se pueda usar como banda sonora del tráiler.` },
  { formato: "video", nombre: "Vídeo", idea: (t, m) => `Un vídeo corto vertical para redes que presente mi juego «${t}». ${m} Con su protagonista y su estilo.` },
  { formato: "podcast", nombre: "Pódcast", idea: (t, m) => `Un pódcast breve donde se cuenta la historia y los secretos del mundo de mi juego «${t}». ${m}` },
];

/** Lo esencial del mundo de una creación, en una frase corta (para la idea y para «universo»). */
export function describirMundo(p: Proyecto): string {
  const e = p.entrevista ?? {};
  const f = (p.files ?? {}) as Record<string, unknown>;
  const partes = [
    e.fantasia ? `Fantasía: ${e.fantasia}.` : "",
    e.estetica ? `Estética: ${e.estetica}.` : "",
    !e.fantasia && typeof f.resumen === "string" ? `${f.resumen}` : "",
    e.publico ? `Público: ${e.publico}.` : "",
  ].filter(Boolean);
  return partes.join(" ").replace(/\s+/g, " ").trim().slice(0, 600);
}

/** Lo deja preparado para el taller: formato, idea escrita y el universo que se mandará con el encargo. */
export function llevarA(app: App, p: Proyecto, d: Destino): void {
  const mundo = describirMundo(p);
  try {
    localStorage.setItem("orq-crear", d.formato);
    localStorage.setItem("orq-idea", d.idea(p.titulo, mundo).slice(0, 1400));
    localStorage.setItem(CLAVE, JSON.stringify({ formato: d.formato, texto: `Universo de «${p.titulo}». ${mundo}`.slice(0, 300) }));
  } catch { /* sin almacenamiento: se queda en el taller sin la idea */ }
  app.ir("taller");
}

/** El universo pendiente para este formato (y se consume: solo vale para el siguiente encargo). */
export function tomarUniverso(formato: string): string | null {
  try {
    const u = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as { formato: string; texto: string } | null;
    if (!u || u.formato !== formato) return null;
    localStorage.removeItem(CLAVE);
    return u.texto;
  } catch {
    return null;
  }
}

/** Mira (sin consumir) si hay un universo pendiente para este formato. */
export function hayUniverso(formato: string): string | null {
  try {
    const u = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as { formato: string; texto: string } | null;
    return u && u.formato === formato ? u.texto : null;
  } catch {
    return null;
  }
}

export function seccionUniverso(app: App, p: Proyecto): HTMLElement {
  const fila = h("div", { class: "chips" });
  for (const d of DESTINOS) fila.append(h("button", { class: "chip", type: "button", onclick: () => llevarA(app, p, d) }, d.nombre));
  return h("section", { class: "sheet universo" },
    h("div", { class: "sheet-head" }, h("h2", {}, "Lleva este mundo a otro formato")),
    h("p", { class: "muted" }, `Haz un cómic, un cuento, la canción o un vídeo de «${p.titulo}» con sus personajes y su estilo. Te dejo la idea escrita en el taller y ves el precio antes de crear.`),
    fila);
}
