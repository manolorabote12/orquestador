// Lanzamiento de 7 días de un juego (15 dic). Antes el plan de redes pedía al usuario que grabara él cada vídeo
// («graba la pantalla jugando...») aunque la fábrica ya deja el tráiler, el clip jugado por el bot, los vídeos del
// estudio de marketing y fotos de una partida real. Ahora cada día viene con su material listo para compartir de un
// toque, se marca lo hecho y Chispa avisa del día que toca.

import { planRedes, type DatosRedes, type Publicacion } from "./redes";

export interface Recurso { tipo: "video" | "imagen"; ruta: string; nombre: string; que: string }
export interface DiaLanzamiento extends Publicacion { recurso: Recurso | null }

/** Lo que un juego trae hecho (subconjunto de Resultado: así se prueba sin la app). */
export interface ArchivosJuego {
  trailer?: string;
  clip?: string;
  capturas?: string[];
  marketing?: { videos?: { estilo: string; mp4: string }[] };
}

const QUE_EN: Record<string, string> = { "el tráiler": "the trailer", "el clip de partida": "the gameplay clip",
  "una foto de la partida": "a gameplay shot", "la portada": "the cover", "un vídeo del estudio": "a studio video" };

/** Los vídeos y fotos del juego, en orden de preferencia. */
export function recursosJuego(f: ArchivosJuego | null | undefined, slug = "juego"): { videos: Recurso[]; fotos: Recurso[]; portada: Recurso | null } {
  const videos: Recurso[] = [];
  if (f?.trailer) videos.push({ tipo: "video", ruta: f.trailer, nombre: `${slug}-trailer.mp4`, que: "el tráiler" });
  (f?.marketing?.videos ?? []).forEach((v, i) => v.mp4 && videos.push({ tipo: "video", ruta: v.mp4, nombre: `${slug}-${v.estilo || i + 1}.mp4`, que: "un vídeo del estudio" }));
  if (f?.clip) videos.push({ tipo: "video", ruta: f.clip, nombre: `${slug}-partida.mp4`, que: "el clip de partida" });
  const caps = f?.capturas ?? [];
  // Las fotos de partida de la fábrica se llaman 9N_partida: son las que enseñan el juego de verdad.
  const fotos: Recurso[] = caps.filter((c) => /9\d_partida/.test(c)).map((c, i) => ({ tipo: "imagen" as const, ruta: c, nombre: `${slug}-partida-${i + 1}.png`, que: "una foto de la partida" }));
  for (const c of caps) if (!/9\d_partida/.test(c)) fotos.push({ tipo: "imagen", ruta: c, nombre: `${slug}-${fotos.length + 1}.png`, que: "una foto de la partida" });
  const portada = caps[0] ? { tipo: "imagen" as const, ruta: caps[0], nombre: `${slug}-portada.png`, que: "la portada" } : null;
  return { videos, fotos, portada };
}

/** El plan de 7 días con el material de cada día ya elegido (sin repetir el mismo vídeo dos días seguidos). */
export function planLanzamiento(d: DatosRedes, f: ArchivosJuego | null | undefined): DiaLanzamiento[] {
  const slug = d.titulo.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "juego";
  const { videos, fotos, portada } = recursosJuego(f, slug);
  const v = (i: number): Recurso | null => (videos.length ? videos[i % videos.length] : null);
  const foto = (i: number): Recurso | null => (fotos.length ? fotos[i % fotos.length] : null);
  const clip = videos.find((x) => x.que === "el clip de partida") ?? null;
  const trailer = videos.find((x) => x.que === "el tráiler") ?? null;
  const porDia: (Recurso | null)[] = [
    trailer ?? v(0),                 // 1 presentarlo
    clip ?? v(1) ?? foto(0),         // 2 cómo se juega
    foto(fotos.length > 2 ? 2 : 1) ?? v(2), // 3 reto: el momento justo antes del final
    portada ?? foto(0),              // 4 cómo lo hiciste
    v(1) ?? v(0) ?? foto(1),         // 5 momento épico
    foto(0),                         // 6 pedir opinión
    trailer ?? v(0) ?? foto(0),      // 7 lanzamiento
  ];
  const en = d.idioma === "en";
  return planRedes(d).map((p, i) => {
    const r = porDia[i] ?? null;
    if (!r) return { ...p, recurso: null };
    const que = en ? QUE_EN[r.que] ?? r.que : r.que;
    const idea = en ? `Ready: ${que}. Tap Share and pick TikTok, Instagram, YouTube or WhatsApp.`
      : `Listo: ${que}. Pulsa Compartir y elige TikTok, Instagram, YouTube o WhatsApp.`;
    return { ...p, idea, recurso: r };
  });
}

// ------------------------------------------------------------------ progreso (en este dispositivo)

export interface Progreso { inicio: string; hechos: number[]; titulo: string }
const PREFIJO = "orq-lz7-";

export function fecha(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Día del plan que toca hoy (1 el día que empieza; más de 7 = la semana ya pasó). */
export function diaDeHoy(p: Progreso, hoy: Date): number {
  const [a, m, dd] = p.inicio.split("-").map(Number);
  const ini = new Date(a, m - 1, dd);
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((h.getTime() - ini.getTime()) / 86400000) + 1;
}

/** El día que hay que hacer ahora: el de hoy si falta; si no, el primero atrasado; null si va al día o terminó. */
export function pendiente(p: Progreso, hoy: Date): number | null {
  const n = Math.min(diaDeHoy(p, hoy), 7);
  for (let d = 1; d <= n; d++) if (!p.hechos.includes(d)) return d;
  return null;
}

export function leerProgreso(id: string): Progreso | null {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIJO + id) ?? "null") as Progreso | null;
    return v && typeof v.inicio === "string" && Array.isArray(v.hechos) ? v : null;
  } catch {
    return null;
  }
}

export function guardarProgreso(id: string, p: Progreso | null): void {
  try {
    if (p) localStorage.setItem(PREFIJO + id, JSON.stringify(p));
    else localStorage.removeItem(PREFIJO + id);
  } catch { /* sin almacenamiento: el plan sigue sin recordar */ }
}

/** Todos los lanzamientos en marcha (para que Chispa recuerde el de hoy). */
export function lanzamientosEnMarcha(): { id: string; p: Progreso }[] {
  const out: { id: string; p: Progreso }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(PREFIJO)) continue;
      const p = leerProgreso(k.slice(PREFIJO.length));
      if (p && p.hechos.length < 7) out.push({ id: k.slice(PREFIJO.length), p });
    }
  } catch { /* sin almacenamiento */ }
  return out;
}
