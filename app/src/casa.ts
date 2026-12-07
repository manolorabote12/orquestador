// Juegos de la casa (7 dic): los juegos grandes hechos con el Estudio libre de Orquestador (rama «libre»). Su paquete
// (index.pck) lo publica la web en casa/<id>.pck (workflow web.yml, desde las ramas pc-<id>) y se juegan con el mismo
// motor que los juegos de la comunidad. casa/casa.json dice cuáles hay y cuánto pesan.

export interface JuegoCasa {
  id: string;
  titulo: string;
  genero: string;
  texto: string;
  /** Paquete de Google Play cuando se publique (se enseña la insignia). */
  play?: string;
}

export const CASA: JuegoCasa[] = [
  { id: "luna", titulo: "Bajo la Luna Roja", genero: "Estrategia",
    texto: "Construye de día y resiste de noche en valles malditos, con jefes colosales, héroes y lunas que lo cambian todo." },
  { id: "farero", titulo: "El Farero de la Niebla", genero: "Rol por turnos",
    texto: "Defiende el faro de los monstruos de la niebla: 14 héroes, reliquias, decisiones y tres finales." },
  { id: "roseton", titulo: "Rosetón", genero: "Táctico",
    texto: "Monstruos de cristal en una catedral: tu prisma cambia de color con cada acción y los golpes encadenan." },
  { id: "posada", titulo: "La Posada del Último Camino", genero: "Gestión",
    texto: "Dirige la última posada antes de la mazmorra: salas, aventureros, grupos y leyendas." },
  { id: "reflejo", titulo: "El Reflejo", genero: "Runner",
    texto: "Corre en dos mundos a la vez, arriba y en el reflejo del agua, y esquiva lo que bloquea cada uno." },
  { id: "remolino", titulo: "Remolino Dulce", genero: "Puzle",
    texto: "Tres en raya de caramelos que caen hacia donde deslizas: 60 niveles entre nubes con Canela." },
];

const WEB = ((import.meta.env.VITE_WEB as string | undefined) ?? "").replace(/\/$/, "");

export function pckCasa(id: string): string | null {
  return WEB ? `${WEB}/casa/${id}.pck` : null;
}

export function portadaCasa(id: string): string {
  return `casa/${id}.webp`;
}

/** Cuáles están publicados y su peso en MB (vacío si no se sabe: se intenta igual). */
export async function disponiblesCasa(): Promise<Record<string, number>> {
  if (!WEB) return {};
  try {
    const r = await fetch(`${WEB}/casa/casa.json`, { cache: "no-cache" });
    return r.ok ? ((await r.json()) as Record<string, number>) : {};
  } catch {
    return {};
  }
}
