// Mis juegos y el taller: encargos, trabajos en marcha, versiones, cambios con Chispa y archivos.

import { FunctionsHttpError } from "@supabase/supabase-js";
import type { NivelesJuego } from "../editor";
import { ErrorApp } from "../errores";
import type { Conexion } from "./conexion";
import type { AdmobIds, EstadoPlay, Marketing, Publicar } from "./publicar";
import type { TiendaJuego } from "./compras-juego";
import type { VistaPrevia } from "../previa";

/** Respuesta a la pausa de la creación en vivo: seguir sin cambios (la fábrica no espera más). */
export const SEGUIR_SIN_CAMBIOS = "__seguir__";

export interface Evento {
  paso: string;
  estado: string;
  mensaje: string;
  t?: number;
  titulo?: string;
  /** Paquete web provisional (arte del kit) para jugar mientras se dibuja el definitivo. */
  boceto?: string;
  /** El boceto ya lleva el arte de verdad (juego en directo: se rehace al terminar el arte). */
  arte?: boolean;
  /** Paquete web de un cambio ya probado por los bots: se puede jugar mientras se termina el APK. */
  adelanto?: string;
  /** Juego a medida: miniatura de lo que el estudio acaba de pintar (ruta en la nube). */
  foto?: string;
  /** Juego a medida: capturas de las pantallas tal como están ahora (rutas en la nube). */
  fotos?: string[];
  /** Creación en vivo: texto para leer mientras se crea (letra, guion, plan, capítulo...), ruta en la nube. */
  leer?: string;
  leer_titulo?: string;
  /** Pausa para pedir un cambio: segundos que la fábrica espera respuesta antes de seguir sola. */
  espera?: number;
}

export interface Resultado {
  apk?: string;
  /** Paquete web de la versión (index.pck) para jugar dentro de la app. */
  web?: string;
  /** Ficha de Google Play (.zip): icono, gráfico destacado, capturas con mensajes y textos ES/EN. */
  ficha?: string;
  /** Trailer automático (MP4): slideshow con zoom de las capturas de la ficha, cartel final y música. */
  trailer?: string;
  /** Clip vertical de 15 s (MP4 1080x1920) jugado por el bot, para TikTok, Shorts y Reels. */
  clip?: string;
  /** Estudio de marketing: 3 clips con guion, subtítulos y voz en off hechos por IA. */
  marketing?: Marketing;
  /** Versión de PC (1 dic): .zip para Windows, Linux y navegador, y su tamaño en MB. */
  pc?: { windows: string; linux: string; web: string; mb?: Record<string, number>; version?: number };
  /** Publicación en Google Play: .aab, guía, política de privacidad. */
  publicar?: Publicar;
  icono?: string;
  capturas: string[];
  proyecto?: string;
  informe?: string;
  /** Niveles de la versión (mapas, nombres y género) para el editor manual. */
  niveles?: string;
  /** Creaciones que no son juegos (30 nov): qué es. Sin él, es un juego. */
  formato?: Formato;
  /** Web o app: vista previa en un archivo (vista.json) para verla dentro de la app. */
  vista?: string;
  /** Fuente de una web o app (libre/ y assets/) para cambiarla o retocarla. */
  fuente?: string;
  /** Arte: «carrusel» o «marca» (7 dic), con sus archivos propios. */
  pieza?: string;
  texto_post?: string;
  hoja_marca?: string;
  tarjeta_frente?: string;
  tarjeta_dorso?: string;
  marca?: string;
  /** Web o app: la carpeta lista para subir a cualquier alojamiento (.zip). */
  sitio?: string;
  /** Automatización: el flujo (JSON) probado en seco. */
  flujo?: string;
  /** Lo que es, en una o dos frases. */
  resumen?: string;
  /** Canción: MP3 masterizado, WAV, portada 3000x3000, vídeo con la letra, letra y ficha para la distribuidora. */
  audio?: string;
  wav?: string;
  portada?: string;
  video?: string;
  letra?: string;
  ficha_musica?: string;
  /** Vídeo narrado: miniatura, ficha para publicar (título, descripción, etiquetas), guion y subtítulos. */
  miniatura?: string;
  ficha_video?: string;
  guion?: string;
  subtitulos?: string;
  orientacion?: "vertical" | "horizontal";
  /** Cuento ilustrado: PDF para leer, PDF de imprenta (KDP), EPUB, ficha para tiendas y texto. */
  pdf?: string;
  pdf_imprenta?: string;
  /** Cuento: cubierta completa para la tapa blanda de KDP (contraportada + lomo + portada). */
  cubierta_imprenta?: string;
  epub?: string;
  ficha_libro?: string;
  texto?: string;
  /** Libro (7 dic): capítulos en JSON para editarlos en la app ({titulo, subtitulo, autor, sinopsis, capitulos: [{titulo, texto}]}). */
  capitulos_libro?: string;
  /** Cómic (7 dic): guion en JSON para cambiar bocadillos y viñetas desde la app. */
  guion_comic?: string;
  /** Cuento (7 dic): el cuento en JSON (páginas con su texto) para cambiarlo desde la app. */
  cuento_json?: string;
  /** Canción (7 dic): letra, estilo y datos en JSON para cambiarla desde la app. */
  cancion_json?: string;
  paginas?: number;
  /** Cómic: archivo para lectores de cómic (.cbz), páginas pequeñas para leer en la app y número de viñetas. */
  cbz?: string;
  /** App para Google Play (TWA, 1 dic). */
  android?: { aab: string; apk: string; paquete: string; version_code: number; huella: string; huella_play?: string; host?: string };
  /** Subida a YouTube de una creación con vídeo (1 dic). */
  youtube?: { id: string; url: string; privacidad: "oculto" | "publico"; titulo?: string };
  /** Videoclip de una canción (5 dic): planos animados al ritmo de la letra. */
  videoclip?: { video: string; formato: "horizontal" | "vertical"; planos: number; cortes: number; letra?: boolean; concepto?: string };
  paginas_img?: string[];
  /** Libro (5 dic): palabras y tipo (novela, poesía, recetas...). */
  palabras?: number;
  tipo_libro?: string;
  /** Arte (5 dic): las 4 variantes (la mejor primero), la lámina para imprimir y el PNG transparente. */
  variantes?: string[];
  impresion?: string;
  transparente?: string;
  sobre_blanco?: string;
  papel?: string;
  /** Arte (5 dic): el diseño en el tamaño exacto de cada plataforma (youtube_miniatura, vertical, x_cabecera...). */
  pack?: Record<string, string>;
  /** Pódcast (5 dic): transcripción con tiempos, notas del episodio y capítulos. */
  transcripcion?: string;
  notas?: string;
  capitulos?: { titulo: string; ini: number }[];
  vinetas?: number;
  duracion?: number;
  /** Web o app ya publicada: su dirección. */
  publicada?: { url: string; slug: string; app_id?: string | null; cuando?: string };
}

/** Lo que se puede crear además de juegos. */
export type Formato = "web" | "app" | "flujo" | "cancion" | "video" | "libro" | "comic" | "obra" | "arte" | "podcast";

/** Una automatización instalada en la Nube: su estado, cómo se dispara y lo último que hizo. */
export interface EstadoFlujo {
  activo: boolean;
  disparador: string;
  cron: string | null;
  ultima: string | null;
  fallos: number;
  creditos: number;
  /** Dirección para el formulario, otra app o el bot de Telegram. */
  enlace: string | null;
  telegram: { conectado: boolean; chat?: boolean };
  bot?: string;
  ejecuciones: { inicio: string; ms: number; ok: boolean; seco: boolean; origen: string; error: string | null; registro: { paso: string; tipo: string; ok: boolean; error?: string }[] }[];
}

/** Lo que pasó en una prueba en seco. */
export interface PruebaFlujo {
  ok: boolean;
  parado?: string;
  error?: string;
  usos_ia: number;
  registro: { paso: string; tipo: string; ok: boolean; resultado?: unknown; error?: string; simulado?: boolean }[];
  simulados: { tipo: string; que: unknown }[];
}

export type Estado = "queued" | "running" | "done" | "failed";

export interface Trabajo {
  id: string;
  kind: string;
  project_id: string | null;
  status: Estado;
  created_at: string;
  idea: string;
  progress: Evento[];
  result: Resultado | null;
  error: string | null;
  refunded: boolean;
  titulo: string | null;
  /** Tuercas que costó (las que se devuelven si falla). */
  coste?: number;
  /** Cómo se encargó: libre (juego a medida), web, app, flujo... */
  modo?: string;
}

export interface Version {
  version: number;
  prompt: string;
  created_at: string;
  files: Resultado | null;
}

export interface Proyecto {
  id: string;
  titulo: string;
  version: number;
  files: Resultado | null;
  updated_at: string;
  versiones: Version[];
  /** Cambio o restauración en marcha (si lo hay). */
  activo: Trabajo | null;
  /** Estado en Google Play (null si aún no se ha preparado). */
  play: EstadoPlay | null;
  /** Nombres de los niveles (del diseño). */
  niveles: string[];
  /** Género del juego (del diseño), p. ej. "aldea". */
  genero?: string;
  /** Ids de AdMob del juego (null = se publica sin anuncios). */
  admob?: AdmobIds | null;
  /** Compras a medida del creador (null = las del kit). */
  tienda?: TiendaJuego | null;
  /** Qué lleva el juego publicado (del diseño; lo que falta va encendido). */
  funciones?: Partial<Record<Funcion, boolean>>;
  /** "infantil" = para menores de 13 (sin compras, avisos ni nada online). */
  publico?: "todos" | "infantil";
  /** Giros y mezclas que lleva el juego (fabrica/giros.py). */
  giros?: string[];
  /** Índice de originalidad 0-100 frente a los demás juegos de la fábrica (fabrica/originalidad.py). */
  originalidad?: number | null;
  /** Prueba A/B de un nivel en marcha (la mitad de los jugadores juega la versión B). */
  prueba_ab?: { nivel: number; hacia: "mas_facil" | "mas_dificil" | "distinto" } | null;
  /** Solo en un juego a medida (modo libre): lo que se contestó en la entrevista antes de fabricarlo. */
  entrevista?: Record<string, string>;
  /** Solo en un juego a medida: la "huella" creativa que anotó el estudio al terminarlo (para no repetirse en el siguiente). */
  huella?: { metafora: string; navegacion: string; estructura: string; estetica: string; mecanica: string };
  /** Estado en la App Store de Apple. */
  ios?: { bundle?: string; build?: number; estado?: string; subido_en?: number } | null;
}

export type Funcion = "tienda" | "pase" | "avisos" | "nube" | "online";

export interface Propuesta {
  plan_id: string | null;
  resumen: string;
  pregunta: string | null;
  no_puedo: string | null;
  operaciones: string[];
  coste: number;
}

export type Entrada =
  | { tipo: "proyecto"; id: string; titulo: string; version: number; icono?: string; fecha: string; ocupado: boolean;
      /** Para la tarjeta: tipo de juego, giros y una captura vertical (la del juego en marcha). */
      genero?: string; giros?: string[]; portada?: string;
      /** Web, app o automatización (sin él, un juego). */
      formato?: Formato }
  | { tipo: "encargo"; trabajo: Trabajo };

const COLUMNAS = "id,kind,project_id,status,created_at,detail,progress,result,error,refunded,cost,projects(title)";

interface FilaTrabajo {
  id: string;
  kind: string;
  project_id: string | null;
  status: Estado;
  created_at: string;
  detail: { idea?: string; instruccion?: string; version?: number; modo?: string } | null;
  progress: Evento[] | null;
  result: Resultado | null;
  error: string | null;
  refunded: boolean;
  cost?: number | null;
  projects: { title: string } | { title: string }[] | null;
}

function aTrabajo(f: FilaTrabajo): Trabajo {
  const p = Array.isArray(f.projects) ? f.projects[0] : f.projects;
  const ultimoTitulo = [...(f.progress ?? [])].reverse().find((e) => e.titulo)?.titulo ?? null;
  const d = f.detail ?? {};
  return {
    id: f.id,
    kind: f.kind,
    project_id: f.project_id,
    status: f.status,
    created_at: f.created_at,
    idea: f.kind === "game_marketing" ? "Vídeos para redes" : f.kind === "game_publish" ? "Publicar en Google Play" : (typeof d.idea === "string" ? d.idea.replace(/^\[(plantilla|gancho):[a-z0-9_:,]*\]\s*/, "") : undefined) ?? d.instruccion ?? (d.version ? `Volver a la versión ${d.version}` : ""),
    progress: f.progress ?? [],
    result: f.result ? { ...f.result, capturas: f.result.capturas ?? [] } : null,
    error: f.error,
    refunded: f.refunded,
    titulo: p?.title ?? ultimoTitulo,
    coste: typeof f.cost === "number" ? f.cost : undefined,
    modo: typeof d.modo === "string" ? d.modo : undefined,
  };
}

/** Lo que la app puede pedir en esta area (servidor real o demostracion). */
export interface ApiJuegos {
  /** Encarga el juego; con previaId se fabrica el diseño de esa vista previa (el que el jugador aprobó). */
  encargar(idea: string, previaId?: string): Promise<{ job_id: string; credits: number }>;
  /** Juego a medida (sin plantilla): el estudio lo crea desde la idea y la entrevista, contando cada paso. */
  /** rapido: la prueba rápida (barata, sin APK) en vez del juego completo. */
  encargarLibre(idea: string, entrevista: Record<string, string>, rapido?: boolean): Promise<{ job_id: string; credits: number }>;
  /** Una web, una app o una automatización a medida (el estudio la crea, la prueba y la entrega). */
  encargarCreacion(formato: Formato, idea: string, entrevista: Record<string, string>): Promise<{ job_id: string; credits: number }>;
  /** La última marca que hice con el kit de marca (para que lo demás salga con ella), o null. */
  miMarca(): Promise<{ nombre: string; eslogan: string; paleta: { nombre: string; hex: string }[]; letra: string } | null>;
  /** Quita de «Mis creaciones» los encargos que no salieron (ya devueltos). */
  ocultarFallidos(): Promise<number>;
  /** Vista previa gratis de una web o app: plan y maqueta de la portada. Con previaId y cambio, la rehace con ese cambio. */
  previaCreacion(formato: "web" | "app", idea: string, respuestas: Record<string, string>, previaId?: string, cambio?: string): Promise<VistaPrevia>;
  /** Sube una web o app creada a su dirección pública (y da de alta la app en la Nube). */
  publicarCreacion(proyectoId: string): Promise<{ url: string; slug: string; primera: boolean }>;
  /** Cobros en una app publicada: conecta el Stripe del creador (enlace de pago + secreto del webhook); null lo apaga. */
  cobrosApp(proyectoId: string, enlace: string | null, secreto: string | null): Promise<{ activo: boolean; webhook: string }>;
  /** Automatizaciones: estado, encender o apagar, conectar Telegram y probar en seco. */
  flujo(proyectoId: string, accion: "estado" | "activar" | "telegram", extra?: Record<string, unknown>): Promise<EstadoFlujo>;
  probarFlujo(proyectoId: string, disparador: Record<string, unknown>): Promise<PruebaFlujo>;
  /** Vista previa gratis: la fábrica piensa solo el diseño (un minuto). Se sigue con seguir(job_id). */
  vistaPrevia(idea: string): Promise<{ job_id: string }>;
  /** Guarda gratis el boceto de una vista previa en Mis juegos (borrador: se juega, sin APK). */
  guardarBoceto(previaId: string): Promise<{ project_id: string }>;
  /** Borra un boceto guardado (solo borradores). */
  borrarBoceto(proyectoId: string): Promise<void>;
  trabajos(): Promise<Trabajo[]>;
  /** Avisa de cada cambio del trabajo hasta que termina. Devuelve la función para dejar de seguirlo. */
  seguir(id: string, cb: (t: Trabajo) => void): () => void;
  /** Creación en vivo: el cambio que pide el usuario al ver el borrador (o SEGUIR para no esperar). */
  responderTrabajo(id: string, texto: string): Promise<void>;
  /** Carpeta pública del motor web de Godot (null si no está configurado). */
  motor(): string | null;
  /** URL temporal (1 hora) para ver o descargar un archivo del juego. */
  url(ruta: string): Promise<string>;
  juegos(): Promise<Entrada[]>;
  proyecto(id: string): Promise<Proyecto>;
  /** Chispa propone un cambio (gratis): resumen, coste y si hay algo que aún no sabe hacer. */
  proponer(proyectoId: string, instruccion: string): Promise<Propuesta>;
  /** Niveles de la versión actual para el editor manual (null si la versión es antigua). */
  nivelesJuego(p: Proyecto): Promise<NivelesJuego | null>;
  /** Propuesta sin IA desde el editor manual: niveles dibujados a mano, textos o historia. */
  planManual(proyectoId: string, operaciones: Record<string, unknown>[]): Promise<Propuesta>;
  /** Aplica la propuesta: cobra exactamente su coste y encola el cambio. */
  aplicar(planId: string): Promise<{ job_id: string; credits: number }>;
  /** Vuelve a una versión anterior (gratis). */
  volver(proyectoId: string, version: number): Promise<{ job_id: string }>;
  /** Lo que cuesta que Chispa programe un cambio nuevo (agente programador). */
  precioPrograma(): Promise<number>;
  /** Chispa programa lo que el taller no sabe hacer: código revisado, compilado y probado por bots. */
  programar(proyectoId: string, instruccion: string): Promise<{ job_id: string; credits: number }>;
  /** Modo experto: código para enlazar el plugin de Chispa en Godot (el anterior deja de valer). */
  expertoEnlace(proyectoId: string): Promise<string>;
  /** Modo experto: sube el proyecto cambiado a mano (.zip) y encarga la versión nueva (bots y APK). */
  expertoSubir(proyectoId: string, zip: Blob): Promise<{ job_id: string; credits: number; cost: number }>;
  /** Sube tu dibujo (o la foto de tu mascota o juguete) y la IA lo revisa para usarlo de protagonista. */
  revisarDibujo(proyectoId: string, imagen: Blob): Promise<{ ok: boolean; descripcion?: string; motivo?: string }>;
}

/** Servidor real (Supabase). */
export function supaJuegos(con: Conexion): ApiJuegos {
  const api: ApiJuegos = {
    async encargar(idea: string, previaId?: string) {
      const { data, error } = await con.sb.functions.invoke("create-game", { body: previaId ? { idea, preview_id: previaId } : { idea } });
      if (error) {
        let msg = "No se pudo encargar el juego.";
        if (error instanceof FunctionsHttpError) {
          try {
            msg = ((await error.context.json()) as { message?: string }).message ?? msg;
          } catch {
            /* respuesta sin JSON */
          }
        }
        throw new ErrorApp(msg);
      }
      return data as { job_id: string; credits: number };
    },

    async encargarLibre(idea: string, entrevista: Record<string, string>, rapido = false) {
      const { data, error } = await con.sb.functions.invoke("create-game", { body: { idea, modo: "libre", entrevista, rapido } });
      if (error) {
        let msg = "No se pudo encargar el juego.";
        if (error instanceof FunctionsHttpError) {
          try {
            msg = ((await error.context.json()) as { message?: string }).message ?? msg;
          } catch {
            /* respuesta sin JSON */
          }
        }
        throw new ErrorApp(msg);
      }
      return data as { job_id: string; credits: number };
    },

    async ocultarFallidos() {
      const { data, error } = await con.sb.rpc("ocultar_fallidos");
      if (error) throw new ErrorApp("No se pudieron quitar.");
      return Number(data ?? 0);
    },

    async miMarca() {
      const { data } = await con.sb.from("marcas").select("marca").maybeSingle();
      const m = (data as { marca?: { nombre?: string; eslogan?: string; paleta?: { nombre: string; hex: string }[]; letra?: string } } | null)?.marca;
      return m?.nombre ? { nombre: m.nombre, eslogan: m.eslogan ?? "", paleta: m.paleta ?? [], letra: m.letra ?? "" } : null;
    },

    async previaCreacion(formato: "web" | "app", idea: string, respuestas: Record<string, string>, previaId?: string, cambio?: string) {
      return con.invocar<VistaPrevia>("vista-previa", { formato, idea, respuestas, ...(previaId && cambio ? { previa_id: previaId, cambio } : {}) },
        "No me ha salido la vista previa ahora. Puedes encargarla igualmente.");
    },

    async encargarCreacion(formato: Formato, idea: string, entrevista: Record<string, string>) {
      const { data, error } = await con.sb.functions.invoke("create-game", { body: { idea, modo: formato, entrevista } });
      if (error) {
        let msg = "No se pudo encargar.";
        if (error instanceof FunctionsHttpError) {
          try {
            msg = ((await error.context.json()) as { message?: string }).message ?? msg;
          } catch {
            /* respuesta sin JSON */
          }
        }
        throw new ErrorApp(msg);
      }
      return data as { job_id: string; credits: number };
    },

    async cobrosApp(proyectoId: string, enlace: string | null, secreto: string | null) {
      const { data, error } = await con.sb.functions.invoke("cobros-app", { body: { project_id: proyectoId, enlace, secreto } });
      if (error) {
        let msg = "No se pudieron guardar los cobros.";
        if (error instanceof FunctionsHttpError) {
          try { msg = ((await error.context.json()) as { message?: string }).message ?? msg; } catch { /* sin JSON */ }
        }
        throw new ErrorApp(msg);
      }
      return data as { activo: boolean; webhook: string };
    },

    async publicarCreacion(proyectoId: string) {
      const { data, error } = await con.sb.functions.invoke("publicar-creacion", { body: { project_id: proyectoId } });
      if (error) {
        let msg = "No se pudo publicar.";
        if (error instanceof FunctionsHttpError) {
          try {
            msg = ((await error.context.json()) as { message?: string }).message ?? msg;
          } catch {
            /* respuesta sin JSON */
          }
        }
        throw new ErrorApp(msg);
      }
      return data as { url: string; slug: string; primera: boolean };
    },

    async flujo(proyectoId: string, accion: "estado" | "activar" | "telegram", extra: Record<string, unknown> = {}) {
      const { data, error } = await con.sb.functions.invoke("flujo-gestionar", { body: { project_id: proyectoId, accion, ...extra } });
      if (error) {
        let msg = "No se pudo hacer ahora mismo.";
        if (error instanceof FunctionsHttpError) {
          try { msg = ((await error.context.json()) as { message?: string }).message ?? msg; } catch { /* sin JSON */ }
        }
        throw new ErrorApp(msg);
      }
      return data as EstadoFlujo;
    },

    async probarFlujo(proyectoId: string, disparador: Record<string, unknown>) {
      const { data, error } = await con.sb.functions.invoke("flujo-gestionar", { body: { project_id: proyectoId, accion: "probar", disparador } });
      if (error) {
        let msg = "No se pudo probar ahora mismo.";
        if (error instanceof FunctionsHttpError) {
          try { msg = ((await error.context.json()) as { message?: string }).message ?? msg; } catch { /* sin JSON */ }
        }
        throw new ErrorApp(msg);
      }
      return data as PruebaFlujo;
    },

    async borrarBoceto(proyectoId: string) {
      const { error } = await con.sb.rpc("borrar_boceto", { p_project: proyectoId });
      if (error) throw new ErrorApp("No se pudo borrar el boceto.");
    },

    async guardarBoceto(previaId: string) {
      const { data, error } = await con.sb.rpc("guardar_boceto", { p_preview: previaId });
      if (error) {
        throw new ErrorApp(error.message.includes("too_many_drafts")
          ? "Ya tienes 3 bocetos guardados. Fabrica o borra uno para guardar otro."
          : "No se pudo guardar el boceto. Pide otra vista previa (es gratis).");
      }
      return { project_id: data as string };
    },

    async vistaPrevia(idea: string) {
      const { data, error } = await con.sb.functions.invoke("create-game", { body: { idea, preview: true } });
      if (error) {
        let msg = "No se pudo pedir la vista previa.";
        if (error instanceof FunctionsHttpError) {
          try {
            msg = ((await error.context.json()) as { message?: string }).message ?? msg;
          } catch {
            /* respuesta sin JSON */
          }
        }
        throw new ErrorApp(msg);
      }
      return data as { job_id: string };
    },

    async trabajos() {
      const { data, error } = await con.sb.from("jobs").select(COLUMNAS).eq("kind", "game")
        .order("created_at", { ascending: false }).limit(30);
      if (error) throw new ErrorApp("No se pudieron cargar tus juegos.");
      return (data as unknown as FilaTrabajo[]).map(aTrabajo);
    },

    async responderTrabajo(id: string, texto: string) {
      const { data, error } = await con.sb.rpc("responder_trabajo", { p_job: id, p_texto: texto });
      if (error || data === false) throw new ErrorApp("La creación ya siguió adelante; podrás pedir el cambio al terminar.");
    },

    seguir(id: string, cb: (t: Trabajo) => void) {
      let vivo = true;
      const leer = async () => {
        const { data } = await con.sb.from("jobs").select(COLUMNAS).eq("id", id).maybeSingle();
        if (!vivo || !data) return;
        const t = aTrabajo(data as unknown as FilaTrabajo);
        cb(t);
        if (t.status === "done" || t.status === "failed") parar();
      };
      // Tiempo real si está activado en Supabase; la consulta periódica es la red de seguridad.
      const canal = con.sb.channel("trabajo-" + id)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "jobs", filter: `id=eq.${id}` }, () => void leer())
        .subscribe();
      const reloj = window.setInterval(() => void leer(), 4000);
      void leer();
      const parar = () => {
        vivo = false;
        window.clearInterval(reloj);
        void con.sb.removeChannel(canal);
      };
      return parar;
    },

    motor() {
      const m = import.meta.env.VITE_MOTOR_URL as string | undefined;
      return m && !m.includes("TU_REF") ? m : null;
    },

    async url(ruta: string) {
      // APK de más de 50 MB (8 dic): no cabe en el almacén y se guarda como descarga de GitHub (enlace directo).
      if (/^https:\/\/github\.com\//.test(ruta)) return ruta;
      const { data, error } = await con.sb.storage.from("juegos").createSignedUrl(ruta, 3600);
      if (error || !data) throw new ErrorApp("No se pudo abrir el archivo.");
      return data.signedUrl;
    },

    async juegos(): Promise<Entrada[]> {
      const [{ data: ps, error }, { data: js }] = await Promise.all([
        con.sb.from("projects").select("id,title,version,files,updated_at,genero:spec->>genero,giros:spec->giros").order("updated_at", { ascending: false }).limit(50),
        con.sb.from("jobs").select(COLUMNAS + ",oculto").in("kind", ["game", "game_change", "game_restore", "game_marketing", "game_publish", "game_mod", "game_ios"])
          .in("status", ["queued", "running", "failed"]).order("created_at", { ascending: false }).limit(20),
      ]);
      // Los que no salieron: solo los de los últimos 3 días y los que no se han quitado de la lista (7 dic).
      const limite = Date.now() - 3 * 86400_000;
      const visibles = ((js ?? []) as unknown as (FilaTrabajo & { oculto?: boolean })[])
        .filter((f) => f.status !== "failed" || (!f.oculto && Date.parse(f.created_at) > limite));
      if (error) throw new ErrorApp("No se pudieron cargar tus juegos.");
      const trabajos = visibles.map(aTrabajo);
      const ocupados = new Set(trabajos.filter((t) => t.status !== "failed" && t.project_id).map((t) => t.project_id));
      const encargos: Entrada[] = trabajos.filter((t) => t.kind === "game" && !t.project_id)
        .map((t) => ({ tipo: "encargo", trabajo: t }));
      const proyectos: Entrada[] = ((ps ?? []) as { id: string; title: string; version: number; files: Resultado | null; updated_at: string; genero: string | null; giros: string[] | null }[])
        .map((p) => ({ tipo: "proyecto", id: p.id, titulo: p.title, version: p.version, icono: p.files?.icono, fecha: p.updated_at, ocupado: ocupados.has(p.id),
          genero: p.genero ?? undefined, giros: Array.isArray(p.giros) ? p.giros : [], portada: p.files?.capturas?.[2] ?? p.files?.capturas?.[0],
          formato: p.files?.formato }));
      return [...encargos, ...proyectos];
    },

    async proyecto(id: string): Promise<Proyecto> {
      const [{ data: p, error }, { data: vs }, { data: js }] = await Promise.all([
        con.sb.from("projects").select("id,title,version,files,updated_at,play,admob,tienda,ios,spec->niveles,spec->>genero,spec->funciones,spec->>publico,spec->prueba_ab,spec->giros,spec->originalidad,spec->entrevista,spec->huella").eq("id", id).maybeSingle(),
        con.sb.from("project_versions").select("version,prompt,created_at,files").eq("project_id", id).order("version"),
        con.sb.from("jobs").select(COLUMNAS).eq("project_id", id).in("status", ["queued", "running"]).limit(1),
      ]);
      if (error || !p) throw new ErrorApp("Ese juego no existe.");
      const activo = ((js ?? []) as unknown as FilaTrabajo[]).map(aTrabajo)[0] ?? null;
      return { id: p.id, titulo: p.title, version: p.version, files: p.files, updated_at: p.updated_at,
        versiones: (vs ?? []) as Version[], activo, play: (p.play as EstadoPlay | null) ?? null,
        niveles: Array.isArray((p as { niveles?: unknown }).niveles) ? (p as { niveles: string[] }).niveles : [],
        genero: String((p as { genero?: unknown }).genero ?? "plataformas"),
        admob: ((p as { admob?: AdmobIds | null }).admob) ?? null,
        tienda: ((p as { tienda?: TiendaJuego | null }).tienda) ?? null,
        funciones: ((p as { funciones?: Proyecto["funciones"] }).funciones) ?? {},
        publico: (p as { publico?: string }).publico === "infantil" ? "infantil" : "todos",
        prueba_ab: ((p as { prueba_ab?: Proyecto["prueba_ab"] }).prueba_ab) ?? null,
        giros: Array.isArray((p as { giros?: unknown }).giros) ? (p as { giros: string[] }).giros : [],
        originalidad: typeof (p as { originalidad?: unknown }).originalidad === "number" ? (p as { originalidad: number }).originalidad : null,
        entrevista: ((p as { entrevista?: Record<string, string> | null }).entrevista) ?? undefined,
        huella: ((p as { huella?: Proyecto["huella"] | null }).huella) ?? undefined,
        ios: ((p as { ios?: Proyecto["ios"] }).ios) ?? null };
    },

    proponer(proyectoId: string, instruccion: string) {
      return con.invocar<Propuesta>("plan-change", { project_id: proyectoId, instruccion }, "Chispa no ha podido pensar el cambio.");
    },

    async nivelesJuego(p: Proyecto) {
      const ruta = p.files?.niveles;
      if (!ruta) return null;
      const r = await fetch(await api.url(ruta));
      if (!r.ok) throw new ErrorApp("No se pudieron abrir los niveles.");
      return (await r.json()) as NivelesJuego;
    },

    planManual(proyectoId: string, operaciones: Record<string, unknown>[]) {
      return con.invocar<Propuesta>("plan-change", { project_id: proyectoId, operaciones }, "No se pudieron guardar tus cambios.");
    },

    aplicar(planId: string) {
      return con.invocar<{ job_id: string; credits: number }>("apply-change", { plan_id: planId }, "No se pudo aplicar el cambio.");
    },

    volver(proyectoId: string, version: number) {
      return con.invocar<{ job_id: string }>("restore-version", { project_id: proyectoId, version }, "No se pudo volver a esa versión.");
    },

    async precioPrograma() {
      const { data } = await con.sb.from("pricing").select("credits").eq("kind", "game_mod").maybeSingle();
      return (data?.credits as number | undefined) ?? 30;
    },

    async expertoEnlace(proyectoId: string) {
      const r = await con.invocar<{ codigo: string }>("experto", { accion: "enlazar", project_id: proyectoId }, "No se pudo crear el código.");
      return r.codigo;
    },
    async expertoSubir(proyectoId: string, zip: Blob) {
      const u = await con.invocar<{ url: string; ruta: string }>("experto", { accion: "subir_url", project_id: proyectoId }, "No se pudo preparar la subida.");
      const r = await fetch(u.url, { method: "PUT", headers: { "Content-Type": "application/zip", "x-upsert": "true" }, body: zip });
      if (!r.ok) throw new ErrorApp("No se pudo subir el proyecto. Comprueba la conexión y prueba otra vez.");
      return con.invocar<{ job_id: string; credits: number; cost: number }>("experto", { accion: "subir", project_id: proyectoId, ruta: u.ruta },
        "No se pudo encargar la versión.");
    },
    programar(proyectoId: string, instruccion: string) {
      return con.invocar<{ job_id: string; credits: number }>("program-change", { project_id: proyectoId, instruccion }, "Chispa no ha podido ponerse a programarlo.");
    },

    async revisarDibujo(proyectoId: string, imagen: Blob) {
      const { data } = await con.sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) throw new ErrorApp("Vuelve a iniciar sesión.");
      const { error } = await con.sb.storage.from("referencias").upload(`${uid}/${proyectoId}/heroe.png`, imagen,
        { upsert: true, contentType: imagen.type || "image/png" });
      if (error) throw new ErrorApp("No se pudo subir la imagen. Usa un PNG o JPG de menos de 4 MB.");
      return con.invocar<{ ok: boolean; descripcion?: string; motivo?: string }>("heroe-dibujo", { project_id: proyectoId },
        "No se pudo revisar la imagen.");
    },
  };
  return api;
}
