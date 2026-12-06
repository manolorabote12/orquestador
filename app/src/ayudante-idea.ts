// Ayudante de la idea (6 dic): mientras escribes, un medidor dice lo completa que está tu idea y el siguiente truco
// para mejorarla; con «Mejorar con IA» el editor de encargos la reescribe completa (sin inventar datos tuyos) y te
// pregunta lo que falta con respuestas de un toque. Así cualquiera escribe un buen encargo sin saber de prompts.

export interface Falta { pregunta: string; opciones: string[] }
export interface Pulido { idea: string; nota: number; faltan: Falta[]; consejo: string }

/** Pistas por formato: [lo que se busca en el texto, el consejo si falta]. Orden = importancia. */
const PISTAS: Record<string, [RegExp, string][]> = {
  _: [
    [/\b(para|dirigid[ao]|p[úu]blico|clientes?|niñ[oa]s|familias?|turistas|socios|alumnos|jóvenes|mayores|vecinos)\b/i, "Di para quién es."],
    [/\b(que|donde|cuando|porque|para que)\b.*\b(que|donde|cuando|porque)\b/i, "Cuenta qué tiene que pasar o qué tiene que conseguir."],
    [/\b(estilo|tono|colores?|alegre|elegante|divertid[oa]|serio|cálido|moderno|retro|minimalista|oscur[oa]|épic[oa]|tiern[oa]|enérgic[oa])\b/i, "Añade cómo tiene que sentirse: tono, estilo o colores."],
    [/(«|"|\d|[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ])/, "Pon un detalle concreto: un nombre, un número, una frase que deba salir."],
  ],
  web: [[/\b(llam|reserv|compr|escrib|pedid|encarg|contact|apunt|whatsapp)/i, "Di qué tiene que hacer quien entre: llamar, comprar, reservar..."]],
  app: [[/\b(apunt|guard|registr|reserv|consult|crear|marcar|controlar|seguir|compart)/i, "Di qué hace la gente en ella cada día."]],
  cancion: [[/\b(recuerdo|historia|cuando|noche|verano|amor|abuel|fiesta|mañana|viaje|perd)/i, "Cuenta el momento o la historia que canta."]],
  video: [[/\b(gancho|empieza|sab[ií]as|curios|secreto|truco|error|por qué)/i, "Piensa el gancho: qué engancha en los 3 primeros segundos."]],
  libro: [[/\b(miedo|aprende|descubre|quiere|problema|perdid|busca|sueña)/i, "Dale al protagonista un problema o un deseo."]],
  comic: [[/\b(descubre|giro|de repente|pero|resulta)/i, "Añade el giro: qué cambia la historia de golpe."]],
  arte: [[/\b(fondo|primer plano|centro|escena|atardecer|noche|retrato|paisaje)/i, "Describe la escena: qué se ve delante y qué detrás."]],
};

export interface Fuerza { nota: number; etiqueta: string; consejo: string }

/** Lo completa que está una idea (0-100), al momento y sin gastar: largo, respuestas y las pistas del formato. */
export function fuerzaIdea(formato: string, idea: string, respuestas: Record<string, string> = {}): Fuerza {
  const t = idea.trim();
  const pistas = [...(PISTAS[formato] ?? []), ...PISTAS._];
  const faltan = pistas.filter(([re]) => !re.test(t));
  const largo = Math.min(40, Math.round(t.length / 6));
  const cubiertas = (pistas.length - faltan.length) / pistas.length;
  const extra = Math.min(15, Object.keys(respuestas).length * 3);
  const nota = t.length < 15 ? Math.min(15, largo) : Math.min(100, Math.round(largo + cubiertas * 45 + extra));
  const etiqueta = nota >= 80 ? "Muy completa" : nota >= 55 ? "Buena" : nota >= 30 ? "Se puede mejorar" : "Muy corta";
  const consejo = t.length < 15 ? "Cuéntalo en una o dos frases: qué es y para quién." : faltan[0]?.[1] ?? "¡Así sale genial! Si quieres, pídele a la IA que la pula.";
  return { nota, etiqueta, consejo };
}

/** Une una respuesta de un toque a la idea, como lo escribiría la persona. */
export function anadirRespuesta(idea: string, pregunta: string, respuesta: string): string {
  const p = pregunta.replace(/[¿?]/g, "").trim();
  const base = idea.trim().replace(/[.\s]+$/, "");
  return `${base}. ${p.charAt(0).toUpperCase() + p.slice(1)}: ${respuesta}.`;
}
