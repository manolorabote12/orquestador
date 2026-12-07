/** Vista previa gratis de webs y apps (7 dic): el plan y la maqueta de la portada antes de pagar. */
export interface PlanPrevia {
  titulo: string;
  para_quien: string;
  estilo: { paleta: string[]; letra: string; tono: string };
  partes: { nombre: string; que: string }[];
  funciones: string[];
  textos: { titular: string; subtitulo: string; boton: string };
  por_completar: string[];
  nivel: "esencial" | "completa";
  por_que_nivel: string;
}

export interface VistaPrevia { id: string; plan: PlanPrevia; html: string }
