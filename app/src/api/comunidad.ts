// Comunidad: escaparate, me gusta, remix, reto de la semana, ideas de Chispa y denuncias.

import type { Pulido } from "../ayudante-idea";
import type { ItemGaleria, MiGaleria } from "../galeria";
import { ErrorApp } from "../errores";
import type { Conexion } from "./conexion";

/** Un gancho original: lo que la fábrica sabe hacer, con su marca para encargarlo. */
/** Lo que Chispa propone hacer con un toque (el servidor solo deja ids y formatos del propio usuario). */
export interface AccionChispa {
  tipo: "ir" | "crear" | "cambiar" | "completar" | "marketing" | "probadores";
  etiqueta: string;
  vista?: string;
  proyecto?: string;
  formato?: string;
  idea?: string;
  instruccion?: string;
  /** "1" = retoque rápido (barato, unos minutos). */
  pequeno?: string;
  /** Al abrir un juego: en qué pestaña y sección (p. ej. compartir / lanzamiento). */
  pestana?: string;
  seccion?: string;
}

/** Un objetivo grande que Chispa acompaña paso a paso («súbelo y consígueme probadores»). */
export interface MisionChispa { titulo: string; pasos: { texto: string; hecho: boolean }[] }
export interface RespuestaChispa { respuesta: string; a_soporte: boolean; acciones: AccionChispa[]; mision?: MisionChispa | null; recordado?: string[] }
export interface MemoriaChispa { charla: { de: "yo" | "chispa"; texto: string }[]; mision: MisionChispa | null; notas: string[] }

export interface Gancho { titulo: string; genero: string; giros: string[]; idea: string; por_que: string; marca: string }

/** Un juego del Escaparate (público: nunca lleva quién es el usuario). */
/** Reto de la semana: un tema y premio para los 3 juegos con más jugadas y me gusta esa semana. */
export interface RetoSemana {
  semana: number;
  tema: string;
  termina: string;
  premios: number[];
  mi_proyecto: string | null;
  participantes: number;
  ganadores_anterior: { titulo: string; autor: string; puesto: number }[];
}

export interface PuestoReto { puesto: number; project_id: string; titulo: string; genero: string; autor: string; version: number; puntos: number }

export interface JuegoEscaparate {
  project_id: string;
  titulo: string;
  genero: string;
  resumen: string;
  autor: string;
  version: number;
  jugadas: number;
  megusta: number;
  remixes: number;
  publicado_en: string;
  /** Paquete de Google Play si el autor lo ha publicado en produccion (portal_lista). */
  play?: string | null;
}

/** Lo que ganan los juegos de un creador en la galería (anuncios) y lo que puede hacer con ello. */
export interface MisGanancias {
  saldo_cent: number;
  ganado_cent: number;
  anuncios_mes: number;
  por_juego: { titulo: string; anuncios: number }[];
  movimientos: { tipo: "reparto" | "a_tuercas" | "cobro" | "cobro_devuelto"; cent: number; tuercas: number; nota: string | null; created_at: string }[];
  cobros: { cent: number; estado: "pendiente" | "pagado" | "rechazado"; created_at: string }[];
  tuercas_por_euro: number;
  cobro_minimo_cent: number;
  cobro_activo: boolean;
  reparto_pct: number;
}

/** Lo que la app puede pedir en esta area (servidor real o demostracion). */
export interface ApiComunidad {
  /** Escaparate de la comunidad ("top" o "nuevos"). */
  escaparate(orden: "top" | "nuevos" | "semana", genero?: string): Promise<JuegoEscaparate[]>;
  /** Galería: un anuncio visto jugando a ese juego (cuenta para el reparto a su creador). */
  anuncioGaleria(proyectoId: string, tipo: "intersticial" | "premio"): Promise<void>;
  /** Ganancias del creador por los anuncios de sus juegos en la galería. */
  misGanancias(): Promise<MisGanancias>;
  /** Pasa céntimos del saldo a tuercas. Devuelve las tuercas sumadas y el saldo nuevo. */
  gananciasATuercas(cent: number): Promise<{ tuercas: number; credits: number; saldo_cent: number }>;
  /** Pide cobrar todo el saldo en dinero por PayPal. */
  pedirCobro(paypal: string, nombre: string, mayor: boolean): Promise<{ cent: number }>;
  /** 3 propuestas de juego originales (género + giros) para una idea. */
  ganchos(idea: string): Promise<Gancho[]>;
  /** El editor de encargos pule una idea de cualquier formato y pregunta lo que falta (gratis, con cupo diario). */
  pulirIdea(formato: string, idea: string, respuestas: Record<string, string>): Promise<Pulido>;
  /** Chispa, compañera de todo el camino (13 dic): respuesta con el contexto del usuario y acciones de un toque. */
  ayuda(pregunta: string, historial: { de: "yo" | "chispa"; texto: string }[], donde?: string): Promise<RespuestaChispa>;
  /** Lo que Chispa recuerda: la conversación (en cualquier móvil), la misión en curso y lo que sabe de ti. */
  chispaMemoria(): Promise<MemoriaChispa>;
  /** Marca o desmarca un paso de la misión (si se completan todos, la misión termina). */
  chispaPaso(indice: number, hecho: boolean): Promise<MisionChispa | null>;
  /** Borra todo lo que Chispa recuerda de ti. */
  chispaOlvidar(): Promise<void>;
  /** Galería de creaciones: por formato (o todas), las que más gustan o las nuevas. */
  galeria(formato?: string, orden?: "top" | "nuevos"): Promise<ItemGaleria[]>;
  /** Si una creación mía está en la galería. */
  galeriaMia(proyectoId: string): Promise<MiGaleria | null>;
  /** Comparte una creación en la galería (se revisa antes). Devuelve el motivo si no se puede. */
  compartirGaleria(proyectoId: string, autor: string, imagen: Blob | null): Promise<{ ok: boolean; motivo?: string }>;
  retirarGaleria(proyectoId: string): Promise<void>;
  meGustaGaleria(proyectoId: string): Promise<number>;
  /** «Haz uno como este»: el formato y la idea de partida. */
  inspirarGaleria(proyectoId: string): Promise<{ formato: string; idea: string }>;
  denunciarGaleria(proyectoId: string, motivo: string): Promise<void>;
  /** Reto de la semana (tema, premios, si ya participas) y su clasificación. */
  retoSemana(): Promise<RetoSemana>;
  rankingReto(): Promise<PuestoReto[]>;
  /** Presenta uno de tus juegos (ya compartido en el Escaparate) al reto de esta semana. */
  participarReto(proyectoId: string): Promise<void>;
  /** Ficha pública de un juego (null si no está en el escaparate). */
  fichaEscaparate(proyectoId: string): Promise<JuegoEscaparate | null>;
  /** Comparte la versión actual con un enlace público. Devuelve la URL de jugar.html. */
  publicarEscaparate(proyectoId: string, autor: string): Promise<{ url: string | null }>;
  retirarEscaparate(proyectoId: string): Promise<void>;
  /** Paquete HTML5 para itch.io (zip con el juego para el navegador); enlace válido 1 día. */
  paqueteItch(proyectoId: string): Promise<{ url: string; nombre: string; mb: number }>;
  /** Copia un juego del escaparate a "Mis juegos" para cambiarlo en el taller. */
  remix(proyectoId: string): Promise<{ project_id: string }>;
  /** Pone o quita el me gusta. Devuelve el total. */
  meGusta(proyectoId: string): Promise<number>;
  /** URLs públicas de un juego del escaparate (icono, portada y paquete web). */
  archivosEscaparate(j: JuegoEscaparate): { icono: string; portada: string; pck: string | null };
  /** Contar una partida (anónimo). */
  jugada(proyectoId: string): Promise<void>;
  /** Denuncia contenido: un juego propio (lo generado por la IA) o una campaña de la Lanzadera. */
  denunciar(que: { proyecto?: string; campana?: string }, motivo: string): Promise<void>;
}

/** Servidor real (Supabase). */
export function supaComunidad(con: Conexion): ApiComunidad {
  const api: ApiComunidad = {
    async ganchos(idea: string) {
      const r = await con.invocar<{ ganchos: Gancho[] }>("ganchos", { idea }, "Chispa no ha podido proponer ideas ahora.");
      return r.ganchos;
    },

    async ayuda(pregunta: string, historial: { de: "yo" | "chispa"; texto: string }[], donde?: string) {
      return con.invocar<RespuestaChispa>("ayuda", { pregunta, historial, donde },
        "Ahora no puedo contestar. Escribe a soporte y te respondemos en menos de 24 horas.");
    },

    async chispaMemoria() {
      return con.invocar<MemoriaChispa>("ayuda", { accion: "cargar" }, "Chispa no ha podido recordar ahora.");
    },

    async chispaPaso(indice: number, hecho: boolean) {
      const r = await con.invocar<{ mision: MisionChispa | null }>("ayuda", { accion: "paso", indice, hecho }, "No se pudo guardar el paso.");
      return r.mision;
    },

    async chispaOlvidar() {
      await con.invocar<{ ok: boolean }>("ayuda", { accion: "olvidar" }, "No se pudo borrar ahora. Inténtalo en un momento.");
    },

    async pulirIdea(formato: string, idea: string, respuestas: Record<string, string>) {
      return con.invocar<Pulido>("pulir-idea", { formato, idea, respuestas }, "No he podido mejorar la idea ahora. Puedes crearla tal cual.");
    },

    async galeria(formato?: string, orden: "top" | "nuevos" = "top") {
      const { data, error } = await con.sb.rpc("galeria_lista", { p_formato: formato ?? null, p_orden: orden, p_limite: 30 });
      if (error) throw new ErrorApp("No se pudo cargar la galería.");
      const base = `${(import.meta.env.VITE_SUPABASE_URL as string).replace(/\/$/, "")}/storage/v1/object/public/escaparate/`;
      return ((data ?? []) as ItemGaleria[]).map((g) => ({ ...g, imagen: g.imagen ? base + g.imagen : "" }));
    },

    async galeriaMia(proyectoId: string) {
      const { data } = await con.sb.rpc("galeria_mia", { p_project: proyectoId });
      const f = (Array.isArray(data) ? data[0] : data) as MiGaleria | undefined;
      return f ?? null;
    },

    async compartirGaleria(proyectoId: string, autor: string, imagen: Blob | null) {
      if (imagen) {
        const { data } = await con.sb.auth.getSession();
        const uid = data.session?.user.id;
        if (!uid) throw new ErrorApp("Vuelve a iniciar sesión.");
        const { error } = await con.sb.storage.from("referencias").upload(`${uid}/${proyectoId}/galeria.webp`, imagen, { upsert: true, contentType: "image/webp" });
        if (error) throw new ErrorApp("No se pudo subir la imagen.");
      }
      return con.invocar<{ ok: boolean; motivo?: string }>("galeria", { project_id: proyectoId, autor }, "No se pudo compartir.");
    },

    async retirarGaleria(proyectoId: string) {
      const { error } = await con.sb.rpc("galeria_retirar", { p_project: proyectoId });
      if (error) throw new ErrorApp("No se pudo quitar de la galería.");
    },

    async meGustaGaleria(proyectoId: string) {
      const { data, error } = await con.sb.rpc("galeria_me_gusta", { p_project: proyectoId });
      if (error) throw new ErrorApp("No se pudo guardar el me gusta.");
      return Number(data ?? 0);
    },

    async inspirarGaleria(proyectoId: string) {
      const { data, error } = await con.sb.rpc("galeria_inspirar", { p_project: proyectoId });
      const f = (Array.isArray(data) ? data[0] : data) as { formato: string; idea: string } | undefined;
      if (error || !f) throw new ErrorApp("Esa creación ya no está en la galería.");
      return f;
    },

    async denunciarGaleria(proyectoId: string, motivo: string) {
      const { error } = await con.sb.rpc("galeria_denunciar", { p_project: proyectoId, p_motivo: motivo });
      if (error) throw new ErrorApp(error.message.includes("rate_limited") ? "Has enviado muchas denuncias hoy." : "No se pudo enviar la denuncia.");
    },

    async retoSemana() {
      const { data, error } = await con.sb.rpc("reto_actual");
      if (error) throw new ErrorApp("No se pudo cargar el reto de la semana.");
      return data as RetoSemana;
    },

    async rankingReto() {
      const { data, error } = await con.sb.rpc("reto_ranking", {});
      if (error) throw new ErrorApp("No se pudo cargar la clasificación del reto.");
      return (data ?? []) as PuestoReto[];
    },

    async participarReto(proyectoId: string) {
      const { error } = await con.sb.rpc("reto_participar", { p_project: proyectoId });
      if (error) throw new ErrorApp(error.message.includes("not_shared") ? "Primero compártelo en el escaparate (pestaña Compartir)." : "No se pudo presentar al reto.");
    },

    async escaparate(orden: "top" | "nuevos" | "semana", genero?: string) {
      // portal_lista = escaparate_lista + el enlace de Google Play (si el servidor aun no la tiene, la de siempre).
      let { data, error } = await con.sb.rpc("portal_lista", { p_orden: orden, p_genero: genero ?? null });
      if (error) ({ data, error } = await con.sb.rpc("escaparate_lista", { p_orden: orden, p_genero: genero ?? null }));
      if (error) throw new ErrorApp("No se pudo cargar el escaparate.");
      return (data ?? []) as JuegoEscaparate[];
    },

    async fichaEscaparate(proyectoId: string) {
      const { data } = await con.sb.rpc("escaparate_ficha", { p_project: proyectoId });
      return ((data ?? []) as JuegoEscaparate[])[0] ?? null;
    },

    publicarEscaparate(proyectoId: string, autor: string) {
      return con.invocar<{ url: string | null }>("escaparate", { accion: "publicar", project_id: proyectoId, autor }, "No se pudo compartir el juego.");
    },

    paqueteItch(proyectoId: string) {
      return con.invocar<{ url: string; nombre: string; mb: number }>("paquete-itch", { project_id: proyectoId }, "No se pudo preparar el paquete.");
    },

    async retirarEscaparate(proyectoId: string) {
      await con.invocar("escaparate", { accion: "retirar", project_id: proyectoId }, "No se pudo quitar del escaparate.");
    },

    remix(proyectoId: string) {
      return con.invocar<{ project_id: string }>("escaparate", { accion: "remix", project_id: proyectoId }, "No se pudo hacer el remix.");
    },

    async meGusta(proyectoId: string) {
      const { data, error } = await con.sb.rpc("escaparate_megusta", { p_project: proyectoId });
      if (error) throw new ErrorApp("No se pudo guardar el me gusta.");
      return Number(data ?? 0);
    },

    archivosEscaparate(j: JuegoEscaparate) {
      const base = `${(import.meta.env.VITE_SUPABASE_URL as string).replace(/\/$/, "")}/storage/v1/object/public/escaparate/${j.project_id}`;
      return { icono: `${base}/icono.png?v=${j.version}`, portada: `${base}/portada.png?v=${j.version}`, pck: `${base}/index.pck?v=${j.version}` };
    },

    async jugada(proyectoId: string) {
      await con.sb.rpc("escaparate_jugada", { p_project: proyectoId });
    },

    async anuncioGaleria(proyectoId: string, tipo: "intersticial" | "premio") {
      await con.sb.rpc("galeria_anuncio", { p_project: proyectoId, p_tipo: tipo });
    },

    async misGanancias() {
      const { data, error } = await con.sb.rpc("mis_ganancias");
      if (error) throw new ErrorApp("No se pudieron cargar tus ganancias.");
      return data as MisGanancias;
    },

    async gananciasATuercas(cent: number) {
      const { data, error } = await con.sb.rpc("ganancias_a_tuercas", { p_cent: Math.floor(cent) });
      if (error) throw new ErrorApp(error.message.includes("insufficient") ? "No tienes tanto saldo." : "No se pudo pasar a tuercas.");
      return data as { tuercas: number; credits: number; saldo_cent: number };
    },

    async pedirCobro(paypal: string, nombre: string, mayor: boolean) {
      const { data, error } = await con.sb.rpc("pedir_cobro", { p_paypal: paypal, p_nombre: nombre, p_mayor: mayor });
      if (error) {
        const m = error.message;
        throw new ErrorApp(m.includes("cobros_off") ? "Los cobros en dinero aún no están abiertos. Mientras, puedes pasarlo a tuercas."
          : m.includes("below_minimum") ? "Aún no llegas al mínimo para cobrar."
          : m.includes("adults_only") ? "Para cobrar en dinero tienes que ser mayor de edad."
          : m.includes("bad_paypal") ? "Revisa el correo de PayPal."
          : m.includes("bad_name") ? "Escribe tu nombre completo."
          : m.includes("pending_exists") ? "Ya tienes un cobro pendiente: llegará pronto."
          : "No se pudo pedir el cobro.");
      }
      return data as { cent: number };
    },

    async denunciar(que: { proyecto?: string; campana?: string }, motivo: string) {
      const { error } = await con.sb.rpc("denunciar", { p_project: que.proyecto ?? null, p_campana: que.campana ?? null, p_motivo: motivo });
      if (error) throw new ErrorApp(error.message.includes("rate_limited") ? "Has enviado muchas denuncias hoy." : "No se pudo enviar la denuncia.");
    },
  };
  return api;
}
