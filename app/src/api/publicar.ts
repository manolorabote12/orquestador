// Publicar: Google Play, App Store, AdMob y los videos para redes (YouTube).

import { ErrorApp } from "../errores";
import type { Conexion } from "./conexion";
import { errorTienda, validarTiendaJuego, type TiendaJuego } from "./compras-juego";

/** Texto para publicar en un idioma (lo escribe la IA). */
/** Cambios sobre una creación (queue_ajuste, migración 109). */
export interface Ajuste {
  preparar?: boolean;
  datos?: { titulo?: string; subtitulo?: string; autor?: string; sinopsis?: string };
  /** Libro: {i, titulo, texto}. Cómic: {p, v, dialogos, cartela, onomatopeya} (página y viñeta). */
  textos?: { i?: number; titulo?: string; texto?: string; p?: number; v?: number; dialogos?: string[]; cartela?: string; onomatopeya?: string }[];
  reescribir?: { i: number; instruccion: string };
  portada?: { instruccion: string };
  /** Canción: letra nueva (a mano) u otro estilo con IA; las dos se vuelven a cantar. */
  letra?: string;
  estilo?: { instruccion: string };
  /** Otra imagen con IA. Cómic: página y viñeta (p, v). Cuento: página (i; -1 es la portada). */
  ilustracion?: { p?: number; v?: number; i?: number; instruccion: string };
}

export interface Publicacion {
  titulo: string;
  texto: string;
  hashtags: string[];
}

/** Vídeos para redes del estudio de marketing: 3 clips y lo que se pega en cada red. */
export interface Marketing {
  videos: { estilo: string; gancho: string; mp4: string; portada: string }[];
  publicacion: { es: Publicacion; en: Publicacion };
  redes: Record<"es" | "en", { tiktok: string; reels: string; shorts_titulo: string; shorts_descripcion: string }>;
  voz: string;
  zip: string;
  /** Tráiler horizontal 16:9 (ficha de Google Play y YouTube). */
  trailer?: string;
  youtube?: { modo: string; videos: { estilo: string; id: string; url: string }[]; error?: string };
}

/** Piloto de marketing de una creación (30 nov): plan de 14 días y recursos para redes. */
export interface PublicacionPlan {
  dia: number;
  red: string;
  red_nombre: string;
  formato: "clip" | "carrusel" | "imagen" | "historia" | "texto";
  recurso: string;
  texto_final: string;
  hora: string;
  objetivo?: string;
}
export interface PromoCreacion {
  tipo: "promo";
  plan: { publico: string; promesa: string; angulos: string[]; bio: string; llamada: string; no_hacer: string[]; calendario: PublicacionPlan[] };
  clips: string[];
  carrusel: string[];
  cuadrada: string;
  historia: string;
  calendario: string;
  zip: string;
}

export type ModoYoutube = "no" | "oculto" | "publico";

/** Un paso de la guía de publicación en Google Play (lo genera la fábrica: fabrica/play/cuestionarios.py). */
export interface PasoGuia {
  id: string;
  titulo: string;
  texto: string;
  enlace?: string;
  campos?: Record<string, string>;
  datos?: { tipo: string; recogido: boolean; compartido: boolean; fines: string[]; nota?: string }[];
}

/** Lo que deja el trabajador al preparar o subir el juego a Google Play. */
export interface Publicar {
  guia: { juego: string; paquete: string; pasos: PasoGuia[]; aviso: string };
  privacidad_url: string;
  paquete: string;
  huella_llave: string;
  version_code: number;
  aab: string;
  resultado?: { version: number; pista: string; borrador: boolean; imagenes: number };
}

/** Estado del juego en Google Play (projects.play). */
export interface EstadoPlay {
  paquete?: string;
  version_code?: number;
  estado?: "primer_aab" | "subido" | "borrador";
  pista?: string;
  huella_llave?: string;
}

export interface CuentaPlay {
  estudio: string;
  correo: string;
  llave_huella: string | null;
}

export interface CuentaApple {
  equipo: string;
  clave_id: string;
  emisor: string;
}

export interface AdmobIds {
  app_id: string;
  interstitial: string;
  rewarded: string;
  /** Opcionales: bloque de banner, de apertura de app y perfil de monetización elegido por el autor. */
  banner?: string;
  app_open?: string;
  perfil?: string;
}

const ERRORES_ADMOB: Record<string, string> = {
  bad_app_id: "El ID de app de AdMob tiene la forma ca-app-pub-0000000000000000~0000000000 (con ~).",
  bad_ad_unit: "Cada bloque de anuncios tiene la forma ca-app-pub-0000000000000000/0000000000 (con /).",
  mixed_accounts: "La app y los bloques tienen que ser de la misma cuenta de AdMob.",
  test_ids: "Esos son los ids de prueba de Google: pega los de tu cuenta de AdMob.",
  project_not_found: "Ese juego no existe.",
  bad_profile: "Ese tipo de monetización no existe.",
};

/** Comprobación en el móvil antes de mandar (el servidor lo vuelve a comprobar). */
export function validarAdmob(ids: AdmobIds): string | null {
  if (!/^ca-app-pub-\d{16}~\d{10}$/.test(ids.app_id.trim())) return ERRORES_ADMOB.bad_app_id;
  if (![ids.interstitial, ids.rewarded].every((u) => /^ca-app-pub-\d{16}\/\d{10}$/.test(u.trim()))) return ERRORES_ADMOB.bad_ad_unit;
  const cuenta = ids.app_id.trim().split("~")[0];
  if ([ids.interstitial, ids.rewarded].some((u) => u.trim().split("/")[0] !== cuenta)) return ERRORES_ADMOB.mixed_accounts;
  if (cuenta === "ca-app-pub-3940256099942544") return ERRORES_ADMOB.test_ids;
  for (const u of [ids.banner ?? "", ids.app_open ?? ""].map((x) => x.trim()).filter((x) => x)) {
    if (!/^ca-app-pub-\d{16}\/\d{10}$/.test(u)) return ERRORES_ADMOB.bad_ad_unit;
    if (u.split("/")[0] !== cuenta) return ERRORES_ADMOB.mixed_accounts;
  }
  return null;
}

/** Lo que la app puede pedir en esta area (servidor real o demostracion). */
export interface ApiPublicar {
  /** Tuercas que cuestan los vídeos para redes (las cobra el servidor). */
  precioMarketing(): Promise<number>;
  /** Encarga los 3 vídeos para redes de la versión actual del juego. */
  marketing(proyectoId: string, youtube?: ModoYoutube): Promise<{ job_id: string; credits: number }>;
  /** Encarga la versión de PC del juego (Windows, Linux y navegador; la exporta la fábrica). */
  versionPc(proyectoId: string): Promise<{ job_id: string; credits: number }>;
  /** Sube a YouTube el vídeo de una creación (vídeo, canción con letra o vídeo-cuento). Gratis. */
  subirYoutube(proyectoId: string, privacidad: "oculto" | "publico"): Promise<{ job_id: string }>;
  /** Videoclip de una canción: planos animados con IA al ritmo de la letra. */
  videoclip(proyectoId: string, formato: "horizontal" | "vertical", letra: boolean): Promise<{ job_id: string; credits: number }>;
  /** Cambio en una web o app ya entregada: la fábrica parte de lo que hay y deja una versión nueva. */
  /** pequeno: retoque rápido (un par de minutos, muy barato) en webs, apps y juegos a medida. */
  cambiarCreacion(proyectoId: string, instruccion: string, pequeno?: boolean): Promise<{ job_id: string; credits: number }>;
  /** De la prueba rápida de un juego al juego completo (8 dic): parte de la prueba; sale como versión nueva. */
  completarJuego(proyectoId: string): Promise<{ job_id: string; credits: number }>;
  /** De la primera versión rápida de una web o app a la completa (parte de ella; cobra la diferencia). */
  completarCreacion(proyectoId: string): Promise<{ job_id: string; credits: number }>;
  /** Retoques a mano de una web o app (gratis, sin IA): textos cambiados y fotos nuevas. Sale una versión nueva. */
  retocar(proyectoId: string, textos: { de: string; a: string }[], fotos: { ruta: string; archivo: Blob }[]): Promise<{ job_id: string; credits: number }>;
  /** Cambios sobre una creación hecha (7 dic): a mano (gratis) o una parte con IA (reescribir, otra portada). Versión nueva. */
  ajustar(proyectoId: string, ajuste: Ajuste): Promise<{ job_id: string; credits: number }>;
  /** App para Google Play (TWA): encarga el .aab a la fábrica. */
  appAndroid(proyectoId: string): Promise<{ job_id: string; credits: number }>;
  /** Guarda la huella SHA-256 de la llave de firma de Play (Play Console → Integridad de la app). */
  huellaPlayAndroid(proyectoId: string, huella: string): Promise<void>;
  /** Publica assetlinks.json para que Android abra la app sin barra del navegador. */
  enlazarAndroid(proyectoId: string): Promise<void>;
  /** Tuercas que cuesta la versión de PC (las cobra el servidor). */
  precioPc(): Promise<number>;
  /** Canal de YouTube conectado (para subir los vídeos de marketing). */
  youtubeEstado(): Promise<{ conectado: boolean; canal?: string }>;
  /** URL de Google para dar permiso (se abre en el navegador). */
  youtubeConectar(): Promise<string>;
  youtubeDesconectar(): Promise<void>;
  /** Datos de publicación del usuario (estudio y correo), o null si aún no los ha puesto. */
  cuentaPlay(): Promise<CuentaPlay | null>;
  /** Guarda estudio y correo. Devuelve el correo de la cuenta de servicio de Orquestador. */
  guardarCuentaPlay(estudio: string, correo: string): Promise<{ cuenta_servicio: string }>;
  /** Prepara (primer_aab) o sube (subir) el juego a Google Play. Gratis. */
  publicar(proyectoId: string, modo: "primer_aab" | "subir", pista: string): Promise<{ job_id: string }>;
  /** Datos de Apple (equipo e ids de la clave; la .p8 nunca vuelve a la app). */
  cuentaApple(): Promise<CuentaApple | null>;
  guardarCuentaApple(d: CuentaApple & { p8: string }): Promise<void>;
  /** Compila en un Mac en la nube y sube a App Store Connect (TestFlight). */
  publicarIOS(proyectoId: string): Promise<{ job_id: string }>;
  /** Guarda (o quita, con todo vacío) los ids de AdMob del juego para la versión de tienda. */
  guardarAdmob(proyectoId: string, ids: AdmobIds | null): Promise<AdmobIds | null>;
  /** Guarda (o quita, con null) las compras a medida del juego para la versión de tienda. */
  guardarTienda(proyectoId: string, t: TiendaJuego | null): Promise<TiendaJuego | null>;
}

/** Servidor real (Supabase). */
export function supaPublicar(con: Conexion): ApiPublicar {
  const api: ApiPublicar = {
    async cuentaApple() {
      const { data } = await con.sb.from("apple_cuentas").select("equipo,clave_id,emisor").maybeSingle();
      return (data as CuentaApple | null) ?? null;
    },

    async guardarCuentaApple(d: CuentaApple & { p8: string }) {
      await con.invocar<{ ok: boolean }>("apple-setup", { ...d }, "No se pudieron guardar tus datos de Apple.");
    },

    publicarIOS(proyectoId: string) {
      return con.invocar<{ job_id: string }>("publish-ios", { project_id: proyectoId }, "No se pudo preparar la subida a Apple.");
    },

    async guardarAdmob(proyectoId: string, ids: AdmobIds | null) {
      if (ids) {
        const err = validarAdmob(ids);
        if (err) throw new ErrorApp(err);
      }
      const { data, error } = await con.sb.rpc("set_project_admob", { p_project: proyectoId,
        p_app_id: ids?.app_id.trim() ?? "", p_interstitial: ids?.interstitial.trim() ?? "", p_rewarded: ids?.rewarded.trim() ?? "",
        p_banner: ids?.banner?.trim() ?? "", p_app_open: ids?.app_open?.trim() ?? "", p_perfil: ids?.perfil?.trim() ?? "" });
      if (error) {
        const codigo = Object.keys(ERRORES_ADMOB).find((k) => error.message.includes(k));
        throw new ErrorApp(codigo ? ERRORES_ADMOB[codigo] : "No se pudieron guardar los anuncios.");
      }
      return (data as AdmobIds | null) ?? null;
    },

    async guardarTienda(proyectoId: string, t: TiendaJuego | null) {
      if (t) {
        const err = validarTiendaJuego(t);
        if (err) throw new ErrorApp(err);
      }
      const { data, error } = await con.sb.rpc("set_project_tienda", { p_project: proyectoId, p_tienda: t });
      if (error) throw new ErrorApp(errorTienda(error.message));
      return (data as TiendaJuego | null) ?? null;
    },

    async precioMarketing() {
      const { data } = await con.sb.from("pricing").select("credits").eq("kind", "game_marketing").maybeSingle();
      return (data?.credits as number | undefined) ?? 20;
    },

    marketing(proyectoId: string, youtube: ModoYoutube = "no") {
      return con.invocar<{ job_id: string; credits: number }>("create-marketing", { project_id: proyectoId, youtube }, "No se pudieron encargar los vídeos.");
    },

    versionPc(proyectoId: string) {
      return con.invocar<{ job_id: string; credits: number }>("version-pc", { project_id: proyectoId }, "No se pudo encargar la versión de PC.");
    },

    subirYoutube(proyectoId: string, privacidad: "oculto" | "publico") {
      return con.invocar<{ job_id: string }>("subir-youtube", { project_id: proyectoId, privacidad }, "No se pudo preparar la subida a YouTube.");
    },

    videoclip(proyectoId: string, formato: "horizontal" | "vertical", letra: boolean) {
      return con.invocar<{ job_id: string; credits: number }>("videoclip", { project_id: proyectoId, formato, letra }, "No se pudo encargar el videoclip.");
    },

    async retocar(proyectoId: string, textos: { de: string; a: string }[], fotos: { ruta: string; archivo: Blob }[]) {
      const { data } = await con.sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) throw new ErrorApp("Vuelve a iniciar sesión.");
      const subidas: { ruta: string; subida: string }[] = [];
      for (const [i, f] of fotos.slice(0, 8).entries()) {
        const tipo = f.archivo.type === "image/png" ? "png" : f.archivo.type === "image/webp" ? "webp" : "jpg";
        const subida = `${uid}/${proyectoId}/retoque_${Date.now()}_${i}.${tipo}`;
        const { error } = await con.sb.storage.from("referencias").upload(subida, f.archivo, { upsert: true, contentType: f.archivo.type || "image/jpeg" });
        if (error) throw new ErrorApp("No se pudo subir una foto. Usa JPG o PNG de menos de 4 MB.");
        subidas.push({ ruta: f.ruta, subida });
      }
      const r = await con.invocar<{ job_id: string; credits: number }>("retoque", { project_id: proyectoId, textos, fotos: subidas },
        "No se pudieron guardar los retoques.");
      return { job_id: r.job_id, credits: r.credits };
    },

    async ajustar(proyectoId: string, ajuste: Ajuste) {
      const { data, error } = await con.sb.rpc("queue_ajuste", { p_project: proyectoId, p_ajuste: ajuste });
      if (error) {
        const m = error.message;
        throw new ErrorApp(m.includes("insufficient_credits") ? "No tienes tuercas suficientes."
          : m.includes("project_busy") ? "Ya se está haciendo un cambio: espera a que termine."
          : m.includes("daily_limit") ? "Has llegado al máximo de cambios de hoy. Mañana más."
          : m.includes("bad_idea") ? "No has cambiado nada todavía." : "No se pudo guardar el cambio.");
      }
      const fila = (Array.isArray(data) ? data[0] : data) as { job_id: string; credits_left: number };
      return { job_id: fila.job_id, credits: fila.credits_left };
    },

    async cambiarCreacion(proyectoId: string, instruccion: string, pequeno = false) {
      const { data, error } = await con.sb.rpc("queue_cambio_creacion", { p_project: proyectoId, p_instruccion: instruccion, p_pequeno: pequeno });
      if (error) {
        const m = error.message;
        throw new ErrorApp(m.includes("insufficient_credits") ? "No tienes tuercas suficientes."
          : m.includes("project_busy") ? "Ya se está haciendo un cambio: espera a que termine."
          : m.includes("bad_idea") ? "Cuéntame el cambio en una frase o dos."
          : m.includes("pricing_disabled") || m.includes("disabled") ? "Los cambios aún no están abiertos." : "No se pudo encargar el cambio.");
      }
      const fila = (Array.isArray(data) ? data[0] : data) as { job_id: string; credits_left: number };
      return { job_id: fila.job_id, credits: fila.credits_left };
    },

    async completarCreacion(proyectoId: string) {
      const { data, error } = await con.sb.rpc("queue_completar_creacion", { p_project: proyectoId });
      if (error) {
        const m = error.message;
        throw new ErrorApp(m.includes("insufficient_credits") ? "No tienes tuercas suficientes."
          : m.includes("project_busy") ? "Ya se está haciendo algo en esta creación: espera a que termine."
          : "No se pudo encargar la versión completa.");
      }
      const fila = (Array.isArray(data) ? data[0] : data) as { job_id: string; credits_left: number };
      return { job_id: fila.job_id, credits: fila.credits_left };
    },

    async completarJuego(proyectoId: string) {
      const { data, error } = await con.sb.rpc("queue_completar_juego", { p_project: proyectoId });
      if (error) {
        const m = error.message;
        throw new ErrorApp(m.includes("insufficient_credits") ? "No tienes tuercas suficientes."
          : m.includes("project_busy") ? "Ya se está haciendo algo en este juego: espera a que termine."
          : "No se pudo encargar el juego completo.");
      }
      const fila = (Array.isArray(data) ? data[0] : data) as { job_id: string; credits_left: number };
      return { job_id: fila.job_id, credits: fila.credits_left };
    },

    appAndroid(proyectoId: string) {
      return con.invocar<{ job_id: string; credits: number }>("app-android", { project_id: proyectoId }, "No se pudo encargar la app para Android.");
    },

    async huellaPlayAndroid(proyectoId: string, huella: string) {
      const { error } = await con.sb.rpc("android_huella_play", { p_project: proyectoId, p_huella: huella });
      if (error) throw new ErrorApp(error.message.includes("bad_fingerprint") ? "Esa huella no parece una SHA-256 (32 pares como AB:CD:...)." : "No se pudo guardar la huella.");
    },

    async enlazarAndroid(proyectoId: string) {
      await con.invocar<{ ok: boolean }>("app-android", { project_id: proyectoId, accion: "enlazar" }, "No se pudo enlazar la app.");
    },

    async precioPc() {
      const { data } = await con.sb.from("pricing").select("credits").eq("kind", "game_pc").maybeSingle();
      return (data?.credits as number | undefined) ?? 10;
    },

    async youtubeEstado() {
      const { data } = await con.sb.rpc("youtube_estado");
      return (data as { conectado: boolean; canal?: string } | null) ?? { conectado: false };
    },

    async youtubeConectar() {
      const r = await con.invocar<{ url: string }>("youtube", {}, "No se pudo conectar con YouTube.");
      return r.url;
    },

    async youtubeDesconectar() {
      await con.sb.rpc("youtube_desconectar");
    },

    async cuentaPlay() {
      const { data } = await con.sb.from("play_cuentas").select("estudio,correo,llave_huella").maybeSingle();
      return (data as CuentaPlay | null) ?? null;
    },

    guardarCuentaPlay(estudio: string, correo: string) {
      return con.invocar<{ cuenta_servicio: string }>("play-setup", { estudio, correo }, "No se pudieron guardar tus datos.");
    },

    publicar(proyectoId: string, modo: "primer_aab" | "subir", pista: string) {
      return con.invocar<{ job_id: string }>("publish-game", { project_id: proyectoId, modo, pista }, "No se pudo preparar la publicación.");
    },
  };
  return api;
}
