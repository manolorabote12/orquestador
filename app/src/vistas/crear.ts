// «¿Qué creamos hoy?» (30 nov): además de juegos, webs, apps y automatizaciones. El estudio las crea, las prueba
// (bots de uso, revisor de pantallas, crítico) y las entrega; aquí se piden, se sigue el trabajo en vivo y se ven.

import { hayUniverso, tomarUniverso } from "../universo";
import { panelEditarLibro } from "./editar_libro";
import { panelEditarComic } from "./editar_comic";
import { panelEditarCuento } from "./editar_cuento";
import { panelEditarCancion } from "./editar_cancion";
import { ideasPara } from "../ideas-inicio";
import { anadirRespuesta, fuerzaIdea } from "../ayudante-idea";
import type { App } from "../main";
import type { VistaPrevia } from "../previa";
import { panelGaleria } from "./inspirate";
import { SEGUIR_SIN_CAMBIOS } from "../api";
import type { EstadoFlujo, Evento, Formato, PromoCreacion, Proyecto, PruebaFlujo, PublicacionPlan, Resultado, Trabajo } from "../api";
import { ICONOS, abrir, aviso, garantia, h, svg } from "../ui";
import { mensajeError } from "../errores";
import { fanfarria, sonar } from "../sonido";
import { avisarJuegoListo, cancelarAvisoEspera, prepararAvisos, programarAvisoEspera, vibrar } from "../comodidad";
import { compartir } from "../compartir";
import { PLATAFORMAS as KIT_PLATAFORMAS, componer as componerKit } from "../kit-redes";

/** Atajos (7 dic): formatos de cara al usuario que la fábrica hace con una receta que ya existe y unas respuestas fijas. */
export type Atajo = "posts" | "marca" | "invitacion" | "felicitacion";
export type FormatoMenu = "juego" | Formato | "pc" | Atajo;
export const ATAJOS: Record<Atajo, { formato: Formato; extra: Record<string, string>; precio: string }> = {
  posts: { formato: "arte", extra: { pieza: "carrusel" }, precio: "creacion_carrusel" },
  marca: { formato: "arte", extra: { pieza: "marca" }, precio: "creacion_marca" },
  invitacion: { formato: "web", extra: { tipo: "Evento o boda", nivel: "esencial" }, precio: "creacion_web_esencial" },
  felicitacion: { formato: "cancion", extra: { uso: "Felicitación personalizada: el nombre de la persona sale en el estribillo" }, precio: "creacion_cancion" },
};
export const esAtajo = (f: string): f is Atajo => f in ATAJOS;

interface InfoFormato {
  id: FormatoMenu;
  nombre: string;
  que: string;
  /** Precio orientativo (el de verdad lo pone el servidor). */
  precio?: number;
  pronto?: boolean;
}

export const FORMATOS: InfoFormato[] = [
  { id: "juego", nombre: "Juego", que: "Para móvil, listo para Google Play" },
  { id: "app", nombre: "App", que: "Con cuentas, datos e IA", precio: 300 },
  { id: "web", nombre: "Web", que: "Tu negocio o proyecto, en internet", precio: 290 },
  { id: "flujo", nombre: "Automatización", que: "Que la IA haga tareas por ti", precio: 25 },
  { id: "pc", nombre: "Juego de PC", que: "Windows, Linux y navegador" },
  { id: "cancion", nombre: "Canción", que: "Con letra, voz y portada", precio: 120 },
  { id: "video", nombre: "Vídeo", que: "Reels, Shorts y YouTube, con voz", precio: 360 },
  { id: "podcast", nombre: "Pódcast", que: "Dos voces que conversan, para Spotify y YouTube", precio: 90 },
  { id: "libro", nombre: "Cuento", que: "Ilustrado, para imprimir y escuchar", precio: 320 },
  { id: "comic", nombre: "Cómic", que: "De 4 páginas a un álbum, manga o webtoon", precio: 260 },
  { id: "obra", nombre: "Libro", que: "Novela, relatos, poesía, guías o recetas", precio: 120 },
  { id: "arte", nombre: "Arte", que: "Láminas, pósters, portadas y logos", precio: 20 },
  { id: "posts", nombre: "Posts", que: "Carruseles para Instagram, LinkedIn y TikTok", precio: 60 },
  { id: "marca", nombre: "Kit de marca", que: "Logo, colores, letra y tarjeta de visita", precio: 60 },
  { id: "invitacion", nombre: "Invitación", que: "Boda, cumple o evento, con su web", precio: 150 },
  { id: "felicitacion", nombre: "Felicitación", que: "Una canción con su nombre, para regalar", precio: 120 },
];

// Dibujo de línea de respaldo si el icono pintado no carga.
const LINEA: Record<FormatoMenu, string> = {
  juego: ICONOS.juegos,
  app: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4M9 7h2v2H9zM13 7h2v2h-2zM9 11h2v2H9zM13 11h2v2h-2z"/></svg>`,
  web: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>`,
  flujo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="12" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6.5 15.5 11M15.5 13l-7 4.5"/></svg>`,
  pc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>`,
  cancion: ICONOS.musica,
  video: ICONOS.video,
  comic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M3 11h18M12 11v10"/><path d="M7 6.2h6a1.6 1.6 0 0 1 0 3.2H9.5L8 10.6V9.4H7a1.6 1.6 0 0 1 0-3.2z"/></svg>`,
  podcast: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>`,
  obra: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11M9 7.5h6M9 10.5h4"/></svg>`,
  arte: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-.9 1.1-1.8-.6-1-.1-2.2 1.1-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15.5" cy="7.5" r="1.2"/></svg>`,
  libro: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1V19c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5V20"/></svg>`,
  posts: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="12" height="15" rx="2"/><path d="M4 6v13a2 2 0 0 0 2 2h10"/><path d="M10 13l2.5-3 2 2.4L16 11"/></svg>`,
  marca: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="9" r="5"/><path d="M13 14h7v7h-7z"/><path d="M4 21l4-6 4 6z"/></svg>`,
  invitacion: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 8l9 6 9-6"/><path d="M12 3v3M9 4.5h6"/></svg>`,
  felicitacion: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V11h16v10z"/><path d="M12 11v10M3 7h18v4H3z"/><path d="M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"/></svg>`,
};

function iconoFormato(id: FormatoMenu): HTMLElement {
  const caja = h("span", { class: "fmt-icono", "aria-hidden": "true" });
  const linea = svg(LINEA[id]);
  const img = h("img", { src: `formatos/${id}.webp`, alt: "", decoding: "async", loading: "lazy" }) as HTMLImageElement;
  img.addEventListener("error", () => img.replaceWith(linea));
  caja.append(img);
  return caja;
}

/** Cabecera ilustrada de un formato (public/cabeceras/fmt_<id>.webp, hecha en RunPod: lotes/fmt_cabeceras.json).
 *  Cada formato tiene su dibujo y su color (styles.css: [data-fmt]); así un vídeo no se parece a una canción. */
export function cabeceraFormato(id: FormatoMenu, titulo: string, sub?: string, extra?: Node): HTMLElement {
  return h("header", { class: "fmt-cab", "data-fmt": id, style: `--fmt-cab: url("cabeceras/fmt_${id}.webp")` },
    h("div", { class: "fmt-cab-txt" }, h("span", { class: "fmt-cab-sello" }, FORMATOS.find((f) => f.id === id)?.nombre ?? ""), h("h2", {}, titulo), sub ? h("p", {}, sub) : ""),
    extra ?? "");
}

/** Un ejemplo de verdad hecho con la fábrica (public/demo), para ver qué sale antes de gastar nada. */
function ejemploFormato(id: FormatoMenu): HTMLElement | "" {
  const titulo: Partial<Record<FormatoMenu, string>> = { cancion: "Escucha una canción hecha aquí", video: "Mira un vídeo hecho aquí",
    libro: "Hojea un cuento hecho aquí", comic: "Hojea un cómic hecho aquí", obra: "Lee un libro hecho aquí", arte: "Mira un póster hecho aquí" };
  if (!titulo[id]) return "";
  const caja = h("details", { class: "fmt-ejemplo" }, h("summary", {}, titulo[id]!, svg(ICONOS.abajo)));
  caja.addEventListener("toggle", () => {
    if (!caja.open || caja.childElementCount > 1) return;
    if (id === "cancion") {
      caja.append(h("div", { class: "fmt-ejemplo-cancion" }, h("img", { src: "demo/portada_cancion.jpg", alt: "Portada de «Masa Madre»", width: "96", height: "96" }),
        h("div", {}, h("strong", {}, "«Masa Madre»"), h("small", { class: "muted" }, "Flamenco pop con voz de mujer, palmas y guitarra"),
          h("audio", { controls: "", preload: "none", src: "demo/cancion.mp3" }))));
    } else if (id === "video") {
      caja.append(h("video", { class: "fmt-ejemplo-video", controls: "", preload: "none", playsinline: "", poster: "demo/miniatura_video.jpg", src: "demo/video.mp4" }));
    } else {
      const pags = id === "comic" ? ["comic/portada.jpg", "comic/pagina_1.jpg", "comic/pagina_2.jpg", "comic/pagina_3.jpg"]
        : id === "arte" ? [1, 2, 3, 4].map((k) => `arte/variante_${k}.jpg`) : id === "obra" ? ["obra/portada.jpg"] : ["portada_cuento.jpg"];
      caja.append(h("div", { class: "fmt-ejemplo-paginas" }, ...pags.map((x) => h("img", { src: `demo/${x}`, alt: "", loading: "lazy" }))));
      if (id !== "arte") caja.append(h("a", { class: "chip", href: id === "comic" ? "demo/comic/comic.pdf" : id === "obra" ? "demo/obra/libro.pdf" : "demo/cuento.pdf",
        target: "_blank", rel: "noopener" }, "Abrir el PDF completo"));
      else caja.append(h("p", { class: "muted small" }, "Las cuatro versiones de un mismo encargo: el texto lo escribe la IA, letra a letra."));
      if (id === "libro") caja.append(h("audio", { controls: "", preload: "none", src: "demo/audiolibro.mp3" }));
    }
    caja.append(h("p", { class: "muted small" }, "Hecho de punta a punta con Orquestador, sin tocar nada a mano."));
  });
  return caja;
}

/** La fila de formatos. alElegir recibe el formato; los «pronto» solo avisan. */
export function selectorFormatos(alElegir: (f: FormatoMenu) => void, inicial: FormatoMenu = "juego"): { el: HTMLElement; marcar(f: FormatoMenu): void } {
  const botones: HTMLButtonElement[] = [];
  const fila = h("div", { class: "fmt-fila", role: "group", "aria-label": "Qué quieres crear" });
  for (const f of FORMATOS) {
    const b = h("button", { class: "fmt" + (f.pronto ? " fmt-pronto" : ""), type: "button", "aria-pressed": String(f.id === inicial), "data-fmt": f.id },
      iconoFormato(f.id),
      h("span", { class: "fmt-txt" }, h("strong", {}, f.nombre), h("small", {}, f.que)),
      f.pronto ? h("span", { class: "fmt-sello" }, "Pronto") : "") as HTMLButtonElement;
    b.addEventListener("click", () => {
      if (f.pronto) {
        aviso(`${f.nombre}: lo estamos terminando de probar. Muy pronto podrás crearlo aquí.`);
        return;
      }
      sonar("toque");
      marcar(f.id);
      alElegir(f.id);
    });
    botones.push(b);
    fila.append(b);
  }
  const desc = h("p", { class: "fmt-desc", "aria-live": "polite" });
  function marcar(id: FormatoMenu) {
    for (const x of botones) x.setAttribute("aria-pressed", String(x.dataset.fmt === id));
    const f = FORMATOS.find((x) => x.id === id);
    desc.dataset.fmt = id;
    desc.replaceChildren(h("strong", {}, f?.nombre ?? ""), ": ", f?.que ?? "");
  }
  marcar(inicial);
  const el = h("section", { class: "fmt-seccion" }, h("h2", { class: "fmt-titulo" }, "¿Qué creamos hoy?"), fila, desc);
  return { el, marcar };
}

// ------------------------------------------------------------------ preguntas de cada formato

interface Pregunta {
  id: string;
  texto: string;
  ayuda?: string;
  opciones?: string[];
  varias?: boolean;
  libre?: boolean;
  opcional?: boolean;
  /** Solo las opciones dadas (lo técnico: dónde se publica, la voz de narración...): sin «Otro…». */
  cerrada?: boolean;
  ejemplo?: string;
}

type Definicion = { titulo: string; idea: string; ejemplo: string; chispa: string; preguntas: Pregunta[] };
// Tipos de web y de app (5 dic): los mismos que fabrica/web/tipos.py, que da a cada uno su oficio.
export const TIPOS_WEB = [
  "Negocio local", "Restaurante o bar", "Tienda online", "Portfolio", "Blog o revista",
  "Landing de producto", "Evento o boda", "Academia o cursos", "Inmobiliaria", "Clínica o salud",
  "Gimnasio o entrenador", "Hotel o casa rural", "Asociación u ONG", "Música o artista", "Videojuego",
  "Currículum personal", "Despacho profesional", "Taller o reformas", "Belleza y peluquería", "Turismo y guías",
  "Ocio y entretenimiento", "Finanzas y seguros", "Energía y placas solares",
];
export const TIPOS_APP = [
  "Reservas y citas", "Calendario y agenda", "Finanzas personales", "Hábitos gamificados", "Fitness y entrenamiento",
  "Tienda y pedidos", "Red social o comunidad", "Gestión de equipo o tareas", "Educativa o cursos", "Quiz y trivial",
  "Diario o notas", "Recetas y cocina", "Viajes y planes", "Inventario y almacén", "Clientes y presupuestos",
  "Eventos y entradas", "Energía y consumo", "Salud y bienestar", "Mascotas", "Encuestas y votaciones",
  "Marketplace de segunda mano", "Asistente con IA", "Juego de ocio sencillo",
];
const IDIOMAS_WEB = ["Español", "Inglés", "Francés", "Alemán", "Italiano", "Portugués", "Catalán", "Euskera", "Gallego"];

const PREGUNTAS_EXTRA: Partial<Record<Formato | Atajo, Definicion>> = {};
const PREGUNTAS: Record<Exclude<Formato, "cancion" | "video" | "libro" | "comic" | "obra" | "arte" | "podcast">, Definicion> = {
  web: {
    titulo: "Tu web",
    idea: "¿De qué es la web?",
    ejemplo: "Web para mi estudio de tatuaje en Valencia: que vean mis diseños por estilos, los precios y que pidan cita por WhatsApp",
    chispa: "Cuéntame el negocio o proyecto. Hago la web entera, la pruebo en móvil y ordenador y te la dejo lista para subir.",
    preguntas: [
      { id: "nombre", texto: "Nombre", libre: true, ejemplo: "Tinta Norte" },
      { id: "tipo", texto: "¿Qué tipo de web?", opciones: TIPOS_WEB },
      { id: "accion", texto: "¿Qué tiene que hacer quien entra?", opciones: ["Llamar o escribir", "Reservar", "Comprar", "Pedir presupuesto", "Descargar algo", "Conocerte", "Apuntarse", "Ver mi trabajo", "Donar", "Venir a un evento"] },
      { id: "estilo", texto: "¿Cómo te imaginas el estilo?", opciones: ["Cálido y artesano", "Elegante", "Moderno y limpio", "Divertido y colorido", "Serio y profesional", "Minimalista", "Lujoso", "Natural y orgánico", "Retro", "Tecnológico", "Oscuro y elegante", "Juvenil", "Editorial (como una revista)", "Rústico", "Infantil"] },
      { id: "extras", texto: "¿Qué más lleva?", varias: true, opcional: true, opciones: ["Galería", "Carrito de compra", "Calculadora o simulador", "Cuenta atrás",
        "Preguntas frecuentes", "Blog o noticias", "Mapa de cómo llegar", "Animaciones llamativas", "Modo oscuro"] },
      { id: "idiomas", texto: "Idiomas", varias: true, opcional: true, cerrada: true, ayuda: "Si eliges varios, la web lleva su selector de idioma.", opciones: IDIOMAS_WEB },
      { id: "datos", texto: "Datos reales para la web", ayuda: "Teléfono, dirección, horario, precios… Solo pongo lo que me digas: nada inventado.", libre: true, opcional: true, ejemplo: "WhatsApp 600 000 000 · Calle Real 12, Granada · L-S 6:30-14:30" },
    ],
  },
  app: {
    titulo: "Tu app",
    idea: "¿Qué hace la app?",
    ejemplo: "Una app para que los socios de mi club de pádel reserven pista, vean quién juega y se apunten a torneos",
    chispa: "Dime qué tiene que resolver. La hago con cuentas, datos en la nube y su panel; unos bots la usan entera antes de dártela.",
    preguntas: [
      { id: "nombre", texto: "Nombre", libre: true, ejemplo: "Pádel Albuñán" },
      { id: "tipo", texto: "¿Qué tipo de app?", opciones: TIPOS_APP },
      { id: "para_quien", texto: "¿Para quién es?", opciones: ["Mis clientes", "Mi equipo o socios", "Mis alumnos", "Mi familia", "Cualquiera", "Solo para mí"] },
      { id: "datos", texto: "¿Qué ve cada persona?", cerrada: true, opciones: ["Cada uno lo suyo (privado)", "Todos comparten lo mismo", "Mezcla: algo privado y algo público"] },
      { id: "extras", texto: "¿Qué más lleva?", varias: true, opcional: true, opciones: ["Gamificación (puntos, rachas, logros)", "Gráficas y estadísticas", "IA dentro", "Fotos y archivos",
        "Cobrar suscripción o pagos", "Avisos por correo", "Calendario y citas", "Mapa", "Chat entre usuarios", "Ranking", "Modo oscuro", "Funciona sin conexión", "Exportar a Excel (CSV)"] },
      { id: "idiomas", texto: "Idiomas", varias: true, opcional: true, cerrada: true, ayuda: "Si eliges varios, la app lleva su selector de idioma.", opciones: IDIOMAS_WEB },
      { id: "estilo", texto: "Estilo", opciones: ["Limpio y sencillo", "Cálido y cercano", "Oscuro y moderno", "Divertido y colorido", "Profesional", "Minimalista", "Lujoso", "Tecnológico", "Retro", "Infantil", "Deportivo", "Natural"] },
    ],
  },
  flujo: {
    titulo: "Tu automatización",
    idea: "¿Qué quieres que pase solo?",
    ejemplo: "Cuando alguien rellene el formulario de mi web, que la IA le conteste con amabilidad y a mí me llegue un aviso",
    chispa: "Cuéntamelo como se lo contarías a un ayudante. Lo monto, lo pruebo con ejemplos y te digo qué tienes que conectar.",
    preguntas: [
      { id: "cuando", texto: "¿Cuándo salta?", cerrada: true, opciones: ["A una hora fija", "Cuando alguien rellena un formulario", "Cuando me escriben por Telegram", "Cuando pasa algo en mi app", "Cuando yo pulse un botón"] },
      { id: "llega", texto: "¿Por dónde te llega?", varias: true, cerrada: true, opciones: ["Correo", "Telegram", "Se guarda en mi app"] },
      { id: "detalle", texto: "Algún detalle más", libre: true, opcional: true, ejemplo: "Los lunes a las 8, en español, corto y sin emojis" },
    ],
  },
};

PREGUNTAS_EXTRA.cancion = {
  titulo: "Tu canción",
  idea: "¿De qué va la canción?",
  ejemplo: "Una canción alegre para el cumpleaños de mi madre, que se llama Carmen y le encanta bailar en la cocina",
  chispa: "Cuéntame la historia. Escribo la letra, la grabo con voz, compruebo que se entiende y te la doy con portada y vídeo.",
  preguntas: [
    { id: "genero", texto: "Estilo", opciones: ["Pop", "Rock", "Balada", "Reguetón", "Flamenco pop", "Rumba", "Cumbia", "Trap", "Rap / hip hop", "Indie", "Electrónica", "Cantautor", "Flamenco", "Sevillanas", "Copla", "Salsa", "Bachata", "Merengue", "Bolero", "Ranchera", "Corrido", "Tango", "Bossa nova", "R&B", "Soul", "Funk", "Jazz", "Blues", "Gospel", "Country", "Folk", "Pop rock", "Punk", "Metal", "House", "Techno", "Dance", "Lo-fi", "Synthwave", "K-pop", "J-pop", "Afrobeat", "Reggae", "Clásica / orquestal", "Épica de película", "Musical", "Villancico", "Infantil", "Himno"] },
    { id: "voz", texto: "Voz", opciones: ["Mujer", "Hombre", "Dúo (mujer y hombre)", "Coro", "Voz rasgada", "Voz suave y susurrada", "Voz potente"] },
    { id: "animo", texto: "¿Cómo tiene que sonar?", opciones: ["Alegre", "Emocionante", "Tranquila", "Romántica", "Con fuerza", "Divertida", "Fiestera", "Melancólica", "Épica", "Nostálgica", "Oscura", "Motivadora", "Relajante", "Triste"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Catalán", "Gallego", "Euskera", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "detalle", texto: "Nombres o frases que tienen que salir", libre: true, opcional: true, ejemplo: "Carmen, la cocina, los domingos" },
  ],
};

PREGUNTAS_EXTRA.video = {
  titulo: "Tu vídeo",
  idea: "¿De qué va el vídeo?",
  ejemplo: "Por qué los pulpos tienen tres corazones y sangre azul: un vídeo de curiosidades que enganche en los 3 primeros segundos",
  chispa: "Cuéntame la idea. Escribo el guion, pinto y animo cada escena, le pongo voz y música, y compruebo que todo se entiende.",
  preguntas: [
    { id: "donde", texto: "¿Dónde lo vas a publicar?", cerrada: true, opciones: ["Reels, TikTok o Shorts (vertical)", "YouTube (horizontal)"] },
    { id: "tipo", texto: "¿Qué tipo de vídeo?", opciones: ["Curiosidades", "Finanzas y dinero", "Ciencia", "Tecnología e IA", "Gaming", "Humor", "Historia", "Top 10", "Misterio y true crime", "Motivación", "Explicar algo",
      "Receta o tutorial", "Salud y deporte", "Psicología", "Espacio y universo", "Naturaleza y animales", "Viajes", "Cine y series", "Música", "Noticia", "Documental",
      "Cuento o historia", "Historia real", "Terror", "Para niños", "Anuncio de mi negocio", "Reseña de un producto", "Deporte", "Presentar un evento", "Felicitación"] },
    { id: "duracion", texto: "¿Cuánto dura?", cerrada: true, opcional: true, ayuda: "Si no eliges, hasta 90 s. Los de más de un minuto son para YouTube y cuestan más (lo ves en el botón).",
      opciones: ["15-30 s", "30-60 s", "1-2 min", "2-3 min", "3-5 min"] },
    { id: "imagen", texto: "Aspecto", opciones: ["Foto realista", "Cine", "Ilustración", "Animación 3D", "Anime", "Acuarela", "Cómic", "Óleo", "Documental", "Pixel art", "Plastilina", "Recortes de papel", "Dibujo a lápiz", "Neón futurista", "Vintage", "Fantasía épica", "Minimalista"] },
    { id: "voz", texto: "Voz", cerrada: true, opciones: ["Mujer", "Hombre"] },
    { id: "tono", texto: "¿Cómo tiene que sonar?", opciones: ["Cercano", "Entusiasta", "Tranquilo", "Misterioso", "Divertido", "Serio", "Épico", "Emotivo", "Inspirador", "Informativo", "Terror"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "detalle", texto: "Algo que tenga que salir", libre: true, opcional: true, ejemplo: "El nombre de mi canal, Abismo Azul, al final" },
  ],
};

PREGUNTAS_EXTRA.libro = {
  titulo: "Tu cuento",
  idea: "¿De qué va el cuento?",
  ejemplo: "Una nube tímida que no se atreve a llover y una niña con botas rojas que la ayuda a ser valiente",
  chispa: "Cuéntame la idea. Escribo el cuento, dibujo a los personajes y los mantengo iguales en cada página, lo maqueto para leer e imprimir y, si quieres, lo narro.",
  preguntas: [
    { id: "edad", texto: "¿Para qué edad?", opciones: ["0-3 años", "3-6 años", "6-9 años", "9-12 años"] },
    { id: "tema", texto: "¿Qué tiene que dejar?", opciones: ["Valentía", "Amistad", "Emociones", "Hora de dormir", "Naturaleza", "Solo diversión", "Familia", "Miedos", "Compartir", "Respeto", "Diversidad", "Cuidar el planeta", "Primer día de cole", "Un hermanito nuevo", "Aprender algo"] },
    { id: "imagen", texto: "Ilustraciones", opciones: ["Acuarela", "Lápices de colores", "Animación 3D", "Recortes de papel", "Cómic", "Libro clásico", "Gouache", "Collage", "Anime", "Tinta y acuarela", "Estilo nórdico", "Plastilina", "Pixel art", "Óleo"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Catalán", "Gallego", "Euskera", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "voz", texto: "¿Lo narro?", cerrada: true, ayuda: "La voz narra en español, inglés, portugués, francés, italiano y alemán.", opciones: ["Con narración (audiolibro y vídeo)", "Sin narración"] },
    { id: "protagonista", texto: "¿Sale alguien de verdad?", libre: true, opcional: true, ejemplo: "Mi hija Lía, 6 años, pelo rizado y gafas redondas" },
    { id: "autor", texto: "Nombre del autor en la portada", libre: true, opcional: true, ejemplo: "Daniel" },
  ],
};

PREGUNTAS_EXTRA.comic = {
  titulo: "Tu cómic",
  idea: "¿De qué va el cómic?",
  ejemplo: "Una niña detective y su nube parlante descubren quién se está llevando las nubes del pueblo",
  chispa: "Cuéntame la historia. Escribo el guion viñeta a viñeta, dibujo a los personajes y los mantengo iguales, y rotulo los bocadillos a mano (la IA de imagen escribe mal).",
  preguntas: [
    { id: "publico", texto: "¿Para quién?", opciones: ["Niños (7-12)", "Jóvenes", "Todos los públicos", "Adultos"] },
    { id: "genero", texto: "Género", opciones: ["Aventura", "Humor", "Misterio", "Ciencia ficción", "Fantasía", "Superhéroes", "Terror", "Romance", "Policiaco", "Histórico", "Western", "Deporte", "Vida cotidiana", "Biografía", "Educativo", "Piratas"] },
    { id: "imagen", texto: "Dibujo", opciones: ["Línea clara europea", "Manga", "Cómic americano", "Infantil", "Acuarela", "Blanco y negro", "Noir", "Webtoon", "Cartoon", "Pintado al óleo", "Retro años 50", "Pixel art", "Boceto a lápiz", "Ciencia ficción europea"] },
    { id: "largo", texto: "Formato", cerrada: true, ayuda: "Los largos son los que se publican en tiendas y plataformas; tardan más y cuestan más (lo ves en el botón).",
      opciones: ["Corto (4 páginas)", "Normal (6 páginas)", "Largo (8 páginas)", "Webtoon (vertical para el móvil)", "Manga (20 páginas)", "Grapa (24 páginas)", "Álbum europeo (48 páginas)"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Catalán", "Gallego", "Euskera", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "protagonista", texto: "¿Sale alguien de verdad?", libre: true, opcional: true, ejemplo: "Mi hijo Leo, 9 años, pelo rubio y gafas" },
    { id: "autor", texto: "Nombre del autor en la portada", libre: true, opcional: true, ejemplo: "Daniel" },
  ],
};

PREGUNTAS_EXTRA.obra = {
  titulo: "Tu libro",
  idea: "¿De qué va el libro?",
  ejemplo: "Una novela corta de misterio en un pueblo de la Alpujarra: una farmacéutica descubre que las cartas que llegan al pueblo son de alguien que murió hace treinta años",
  chispa: "Cuéntame la idea. Planeo el libro, lo escribo capítulo a capítulo sin perder el hilo y te lo doy maquetado para leer, imprimir y vender.",
  preguntas: [
    { id: "tipo", texto: "¿Qué tipo de libro?", opciones: ["Novela", "Relatos", "Poesía", "Guía práctica", "Recetas", "Biografía o memorias", "Ensayo o divulgación",
      "Autoayuda", "Juvenil", "Libro para primeros lectores", "Fábulas", "Libro de viajes", "Humor", "Teatro"] },
    { id: "genero", texto: "Género o tema", opcional: true, opciones: ["Misterio", "Romance", "Fantasía", "Ciencia ficción", "Terror", "Histórica", "Aventura",
      "Drama", "Thriller", "Cocina", "Salud y deporte", "Negocios", "Crianza", "Naturaleza", "Espiritualidad", "Tecnología"] },
    { id: "publico", texto: "¿Para quién?", opciones: ["Adultos", "Jóvenes (12-17)", "Niños (8-12)", "Todos los públicos"] },
    { id: "tono", texto: "Tono", opciones: ["Emocionante", "Divertido", "Íntimo", "Oscuro", "Inspirador", "Práctico y claro", "Poético", "Cercano"] },
    { id: "largo", texto: "Extensión", cerrada: true, ayuda: "Cuanto más largo, más cuesta: el precio lo ves en el botón.", opciones: ["Corto (3-6 capítulos)", "Medio (6-10 capítulos)", "Largo (10-16 capítulos)"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Catalán", "Gallego", "Euskera", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "detalle", texto: "Personajes, lugares o datos que tienen que salir", libre: true, opcional: true, ejemplo: "La farmacéutica se llama Inés; el pueblo es Albuñán" },
    { id: "autor", texto: "Nombre del autor en la portada", libre: true, opcional: true, ejemplo: "Daniel" },
  ],
};

PREGUNTAS_EXTRA.podcast = {
  titulo: "Tu pódcast",
  idea: "¿De qué va el episodio?",
  ejemplo: "Por qué soñamos y qué pasa en el cerebro mientras dormimos: ciencia, mitos y trucos para recordar los sueños",
  chispa: "Dime el tema. Escribo la conversación entre dos presentadores, les doy voz (siempre la misma a cada uno), le pongo sintonía y portada y te lo dejo listo para Spotify y YouTube.",
  preguntas: [
    { id: "tipo", texto: "¿Qué tipo de episodio?", opciones: ["Charla entre amigos", "Divulgación", "Entrevista", "Noticias y actualidad", "Historia", "Misterio y crímenes reales",
      "Negocios y emprendimiento", "Tecnología", "Deporte", "Cine y series", "Salud y bienestar", "Cuentos para dormir", "Humor", "Aprender idiomas"] },
    { id: "tono", texto: "Tono", opciones: ["Cercano", "Divertido", "Serio", "Inspirador", "Misterioso", "Relajado", "Enérgico"] },
    { id: "voces", texto: "Voces", cerrada: true, opciones: ["Mujer y hombre", "Dos mujeres", "Dos hombres"] },
    { id: "duracion", texto: "¿Cuánto dura?", cerrada: true, opciones: ["3-5 min", "5-10 min", "10-15 min"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "detalle", texto: "Datos, nombres o fuentes que tienen que salir", libre: true, opcional: true, ejemplo: "El programa se llama «Mente Nocturna»; los presentadores son Lucía y Andrés" },
  ],
};

PREGUNTAS_EXTRA.arte = {
  titulo: "Tu pieza de arte",
  idea: "¿Qué quieres?",
  ejemplo: "Un póster para un concierto de jazz bajo la lluvia en un callejón de Tokio, con neones reflejados en los charcos",
  chispa: "Dime qué quieres y en qué estilo. Te hago cuatro versiones distintas, un crítico elige la mejor y te la preparo para imprimir.",
  preguntas: [
    { id: "tipo", texto: "¿Qué es?", opciones: ["Miniatura de YouTube", "Lámina para enmarcar", "Póster o cartel", "Portada de libro", "Portada de disco",
      "Portada de pódcast", "Cabecera de canal o perfil", "Post para redes", "Logo", "Pegatina", "Ilustración", "Fondo de pantalla", "Invitación",
      "Tarjeta de felicitación", "Camiseta (diseño)", "Retrato ilustrado", "Flyer o folleto", "Menú de restaurante"] },
    { id: "plataformas", texto: "¿Para qué plataformas? (te lo doy en su tamaño exacto)", varias: true, opcional: true, cerrada: true,
      opciones: ["Pack para todas las redes", "Miniatura de YouTube", "Cabecera de canal de YouTube", "Historias, Reels, Shorts y TikTok", "Post de Instagram",
        "Cuadrada (Instagram, Facebook, WhatsApp)", "Portada de Spotify o pódcast", "Cabecera de X", "Cabecera de LinkedIn", "Portada de Facebook",
        "Banner de Twitch", "Pin de Pinterest", "Portada de libro electrónico"] },
    { id: "estilo", texto: "Estilo", opciones: ["Acuarela", "Óleo", "Ilustración digital", "Foto realista", "Anime", "Pixel art", "Minimalista", "Art déco",
      "Vintage", "Pop art", "Línea fina", "Tinta china", "Low poly", "Vaporwave", "Grabado", "Collage", "Infantil", "Cómic", "Fantasía épica", "Plano y geométrico"] },
    { id: "colores", texto: "Colores", opcional: true, opciones: ["Cálidos", "Fríos", "Pastel", "Blanco y negro", "Vivos", "Tierra", "Neón", "Dorado y negro"] },
    { id: "texto", texto: "Texto que tiene que salir (exacto)", libre: true, opcional: true, ejemplo: "JAZZ EN LA LLUVIA · 12 DE MAYO" },
    { id: "papel", texto: "Tamaño para imprimir", cerrada: true, opciones: ["A4", "A3", "50x70 cm"] },
  ],
};

PREGUNTAS_EXTRA.posts = {
  titulo: "Tu carrusel",
  idea: "¿De qué va el post?",
  ejemplo: "5 errores que cometes al entrenar en casa y cómo arreglarlos, para los seguidores de mi cuenta de fitness, que acabe invitando a mi reto de 30 días",
  chispa: "Dime el tema y para quién. Te hago de 5 a 8 diapositivas con el texto bien escrito, el PDF para LinkedIn y el texto del post con hashtags.",
  preguntas: [
    { id: "red", texto: "¿Dónde lo vas a publicar?", opciones: ["Instagram", "LinkedIn", "TikTok (carrusel de fotos)", "Facebook", "Varias"] },
    { id: "objetivo", texto: "¿Qué quieres conseguir?", opciones: ["Que lo guarden y compartan", "Que me escriban o compren", "Enseñar algo útil", "Dar a conocer mi negocio", "Contar una historia"] },
    { id: "estilo", texto: "Estilo visual", opciones: ["Foto realista", "Ilustración plana", "Acuarela", "Minimalista", "3D suave", "Collage", "Vintage", "Neón"] },
    { id: "tono", texto: "Tono", opciones: ["Cercano", "Profesional", "Divertido", "Inspirador", "Directo"] },
    { id: "idioma", texto: "Idioma", cerrada: true, opciones: ["Español", "Inglés", "Catalán", "Gallego", "Euskera", "Portugués", "Francés", "Italiano", "Alemán"] },
    { id: "datos", texto: "Datos reales que tienen que salir", libre: true, opcional: true, ejemplo: "Reto en el enlace de la bio · @entrenaconlaura" },
  ],
};

PREGUNTAS_EXTRA.marca = {
  titulo: "Tu kit de marca",
  idea: "¿Qué es tu negocio o proyecto?",
  ejemplo: "Barro Lento, mi taller de cerámica hecha a mano en Granada: tazas y platos para gente que valora lo artesano",
  chispa: "Cuéntame qué haces y para quién. Te doy cuatro logos, colores, letra, eslogan, tarjeta de visita y una hoja de marca. Y lo que crees después puede salir con tu marca.",
  preguntas: [
    { id: "nombre", texto: "Nombre de la marca", libre: true, opcional: true, ejemplo: "Barro Lento (si no tienes, te propongo uno)" },
    { id: "personalidad", texto: "¿Cómo quieres que se vea?", varias: true, opciones: ["Cercana", "Elegante", "Moderna", "Artesana", "Divertida", "Seria y de confianza", "Natural", "Atrevida", "Lujosa", "Infantil"] },
    { id: "colores", texto: "Colores", opcional: true, opciones: ["Cálidos", "Fríos", "Tierra", "Pastel", "Vivos", "Blanco y negro", "Verdes", "Azules", "Dorado"] },
    { id: "logo", texto: "Tipo de logo", opciones: ["Símbolo + nombre", "Solo el nombre con buena letra", "Iniciales", "Mascota o personaje", "Sello o emblema"] },
    { id: "contacto", texto: "Datos para la tarjeta de visita", libre: true, opcional: true, ejemplo: "600 000 000 · hola@barrolento.es · barrolento.es" },
  ],
};

PREGUNTAS_EXTRA.invitacion = {
  titulo: "Tu invitación",
  idea: "¿Qué celebras?",
  ejemplo: "Nuestra boda, Laura y Pablo, el 14 de junio de 2027 a las 18:00 en la Finca El Olivar (Granada), con cena y baile; que confirmen asistencia y si traen acompañante",
  chispa: "Cuéntame qué, cuándo y dónde. Te hago una web-invitación preciosa con cuenta atrás, cómo llegar, programa y confirmar asistencia, lista para mandar por WhatsApp.",
  preguntas: [
    { id: "evento", texto: "¿Qué es?", opciones: ["Boda", "Cumpleaños", "Bautizo o comunión", "Fiesta", "Cena de empresa", "Graduación", "Despedida", "Evento o presentación"] },
    { id: "estilo", texto: "Estilo", opciones: ["Elegante", "Rústico", "Floral", "Minimalista", "Divertido y colorido", "Infantil", "Vintage", "Boho"] },
    { id: "confirmar", texto: "Para confirmar asistencia", cerrada: true, opciones: ["Por WhatsApp", "Por correo"] },
    { id: "datos", texto: "Fecha, hora, lugar y contacto", libre: true, ejemplo: "14/06/2027 · 18:00 · Finca El Olivar, Granada · WhatsApp 600 000 000" },
    { id: "idioma", texto: "Idiomas", varias: true, cerrada: true, opciones: IDIOMAS_WEB },
  ],
};

PREGUNTAS_EXTRA.felicitacion = {
  titulo: "Tu felicitación cantada",
  idea: "¿A quién felicitas y por qué?",
  ejemplo: "A mi madre Carmen por sus 60: le encanta bailar en la cocina los domingos y siempre canta desafinando a Rocío Jurado",
  chispa: "Dime a quién y unos recuerdos. Le hago una canción con su nombre en el estribillo, con portada y vídeo con la letra para mandar por WhatsApp.",
  preguntas: [
    { id: "ocasion", texto: "Ocasión", opciones: ["Cumpleaños", "Aniversario", "Boda", "Jubilación", "Día de la madre", "Día del padre", "Graduación", "Ánimo", "Gracias", "Navidad"] },
    { id: "nombre", texto: "Nombre (tal como se pronuncia)", libre: true, ejemplo: "Carmen" },
    { id: "genero", texto: "Estilo", opciones: ["Pop", "Rumba", "Flamenco pop", "Balada", "Reguetón", "Cumbia", "Rock", "Infantil", "Sevillanas", "Bachata"] },
    { id: "voz", texto: "Voz", opciones: ["Mujer", "Hombre", "Dúo (mujer y hombre)", "Coro"] },
    { id: "detalle", texto: "Recuerdos o frases que tienen que salir", libre: true, opcional: true, ejemplo: "los domingos en la cocina, «¡a bailar!»" },
  ],
};

const PASOS: Record<string, string> = {
  espera: "Tu turno", diseno: "Pensando", arte: "Imágenes", programar: "Construyendo", pruebas: "Pruebas", subida: "Guardando", fin: "Listo", musica: "Música", video: "Vídeo", voz: "Voz", libro: "Maquetación",
  preparar: "Preparando", youtube: "YouTube", android: "Google Play", apk: "Android", pc: "PC", trailer: "Tráiler", ficha: "Ficha",
};

// Cuánto suele tardar cada formato (minutos, de-a): para la barra de espera y el texto.
const DURACION: Partial<Record<FormatoMenu, [number, number]>> = { podcast: [10, 40], obra: [10, 30], arte: [3, 8], cancion: [5, 15], video: [10, 25], libro: [10, 20], comic: [15, 30], web: [10, 30], app: [15, 40], flujo: [5, 15] };

/** Los fallos llegan como códigos del servidor: aquí, qué ha pasado en cristiano. */
export function explicarFallo(error: string | null): string {
  const e = (error ?? "").trim();
  const conocidos: Record<string, string> = {
    timeout: "Tardó más de la cuenta y lo paramos para no dejarlo colgado.",
    queue_timeout: "La fábrica estaba muy ocupada y no llegó a empezar.",
    fabrica_pausada: "La fábrica está en mantenimiento un rato.",
    cancelled: "Se canceló.",
  };
  if (conocidos[e]) return conocidos[e];
  if (/sin saldo|credit balance/i.test(e)) return "La fábrica está en mantenimiento un rato: te hemos devuelto las tuercas. Prueba de nuevo en un rato.";
  if (!e || /^[a-z_]+$/.test(e)) return "Algo falló por dentro de la fábrica.";
  return e;
}

/** El compositor de una web, app o automatización y su seguimiento en vivo. */
export function compositorCreacion(app: App, formato: Formato | Atajo, opciones: { decir(texto: string): void; alTerminar?: () => void }): { el: HTMLElement; seguir(id: string): void; limpiar(): void; ponerIdea(texto: string): void } {
  const def = (PREGUNTAS as Record<string, Definicion>)[formato] ?? PREGUNTAS_EXTRA[formato]!;
  const info = FORMATOS.find((f) => f.id === formato)!;
  // Los atajos (posts, marca, invitación, felicitación) se encargan con la receta de verdad y sus respuestas fijas.
  const real: Formato = esAtajo(formato) ? ATAJOS[formato].formato : formato;
  const fijas: Record<string, string> = esAtajo(formato) ? ATAJOS[formato].extra : {};
  // Precios del servidor (mandan); los de FORMATOS son solo de reserva hasta que llegan. El vídeo de más de un minuto y
  // la versión esencial de webs y apps tienen su propio precio.
  let pr: Record<string, number> = {};
  const RESERVA: Record<string, number> = { creacion_video_largo: 600, creacion_web_esencial: 150, creacion_app_esencial: 220,
    creacion_web_rapida: 40, creacion_app_rapida: 50,
    creacion_obra_medio: 220, creacion_obra_largo: 450, creacion_comic_corto: 200, creacion_comic_largo: 320,
    creacion_comic_webtoon: 450, creacion_comic_manga: 700, creacion_comic_grapa: 850, creacion_comic_album: 2000,
    creacion_podcast_medio: 150, creacion_podcast_largo: 220 };
  // Precio según extensión (7 dic): lo mismo que decide el servidor (queue_creacion, migración 108).
  const porExtension = (): string | null => {
    const l = (valores.largo ?? "").toLowerCase();
    const d = (valores.duracion ?? "").replace(/\s/g, "");
    if (formato === "obra") return l.startsWith("medio") ? "creacion_obra_medio" : l.startsWith("largo") ? "creacion_obra_largo" : null;
    if (formato === "comic") {
      for (const [k, kind] of [["corto", "corto"], ["largo", "largo"], ["webtoon", "webtoon"], ["manga", "manga"], ["grapa", "grapa"], ["álbum", "album"]] as const) {
        if (l.startsWith(k)) return `creacion_comic_${kind}`;
      }
      return null;
    }
    if (formato === "podcast") return d.startsWith("5-10") ? "creacion_podcast_medio" : d.startsWith("10-15") ? "creacion_podcast_largo" : null;
    return null;
  };
  const precioDe = (k: string, por: number) => pr[k] ?? RESERVA[k] ?? por;
  const conNiveles = formato === "web" || formato === "app";
  const conPrevia = real === "web" || real === "app";
  let precio = info.precio ?? 0;
  const precioAhora = () => formato === "video" && /min/i.test(valores.duracion ?? "") ? precioDe("creacion_video_largo", 600)
    : conNiveles && valores.nivel === "esencial" ? precioDe(`creacion_${formato}_esencial`, 150)
    : conNiveles && valores.nivel === "rapida" ? precioDe(`creacion_${formato}_rapida`, formato === "web" ? 40 : 50)
    : porExtension() ? precioDe(porExtension()!, info.precio ?? 0)
    : esAtajo(formato) ? precioDe(ATAJOS[formato].precio, info.precio ?? 0)
    : precioDe(`creacion_${formato}`, info.precio ?? 0);
  let dejar: (() => void) | null = null;
  const valores: Record<string, string> = {};

  const idea = h("textarea", { maxlength: "1500", placeholder: `Ej.: ${def.ejemplo}`, "aria-label": def.idea }) as HTMLTextAreaElement;
  const cuenta = h("span", { class: "tag" }, "0/1500");
  // Ideas para empezar: un toque y la idea queda escrita para retocarla (en webs y apps cambian con el tipo elegido).
  const ideasInicio = h("details", { class: "ideas-inicio" }, h("summary", {}, "¿Sin ideas? Empieza con una", svg(ICONOS.abajo)));
  const ideasLista = h("div", { class: "ideas-inicio-lista" });
  ideasInicio.append(ideasLista);
  const pintarIdeas = (tipo?: string) => {
    ideasLista.replaceChildren(...ideasPara(formato, tipo).map((t) => {
      const b = h("button", { class: "idea-inicio", type: "button" }, t) as HTMLButtonElement;
      b.addEventListener("click", () => {
        idea.value = (b.textContent || t).slice(0, 1500);
        idea.dispatchEvent(new Event("input"));
        ideasInicio.open = false;
        idea.focus();
      });
      return b;
    }));
    ideasInicio.hidden = !ideasLista.childElementCount;
  };
  // Ayudante de la idea: medidor al momento y «Mejorar con IA» (reescribe y pregunta lo que falta).
  const barra = h("span", { class: "idea-fuerza-barra" });
  const fuerzaTxt = h("span", { class: "idea-fuerza-txt" });
  const fuerzaConsejo = h("span", { class: "idea-fuerza-consejo" });
  const pulirTxt = h("span", {}, "Mejorar con IA");
  const pulir = h("button", { class: "btn btn-line btn-pulir", type: "button" }, h("img", { src: "objetos/obj_varita.webp", alt: "" }), pulirTxt) as HTMLButtonElement;
  const propuesta = h("div", { class: "idea-propuesta", hidden: true, "aria-live": "polite" });
  const medidor = h("div", { class: "idea-fuerza", role: "meter", "aria-label": "Lo completa que está tu idea", "aria-valuemin": "0", "aria-valuemax": "100" },
    h("span", { class: "idea-fuerza-pista" }, barra), fuerzaTxt);
  const ayuda = h("div", { class: "idea-ayuda" }, medidor, h("div", { class: "idea-ayuda-fila" }, fuerzaConsejo, pulir), propuesta);
  const pintarFuerza = () => {
    const f = fuerzaIdea(formato, idea.value, valores);
    barra.style.width = `${Math.max(4, f.nota)}%`;
    barra.dataset.nivel = f.nota >= 80 ? "alta" : f.nota >= 55 ? "media" : "baja";
    medidor.setAttribute("aria-valuenow", String(f.nota));
    fuerzaTxt.textContent = `Tu idea: ${f.etiqueta}`;
    fuerzaConsejo.textContent = f.consejo;
    if (pulir.dataset.ocupado !== "1") pulir.disabled = idea.value.trim().length < 8;
  };
  pulir.addEventListener("click", async () => {
    pulir.disabled = true;
    pulir.dataset.ocupado = "1";
    pulirTxt.textContent = "Pensando…";
    try {
      const r = await app.api.pulirIdea(real, idea.value.trim(), { ...valores, ...fijas });
      const usar = h("button", { class: "btn btn-line btn-usar", type: "button" }, "Usar esta versión") as HTMLButtonElement;
      const quedar = h("button", { class: "btn btn-line", type: "button" }, "Seguir con la mía") as HTMLButtonElement;
      usar.addEventListener("click", () => {
        idea.value = r.idea.slice(0, 1500);
        idea.dispatchEvent(new Event("input"));
        usar.disabled = true;
        usar.textContent = "Puesta arriba";
        sonar("exito");
      });
      quedar.addEventListener("click", () => { propuesta.hidden = true; });
      const preguntas = r.faltan.map((f) => {
        const fila = h("div", { class: "idea-falta" }, h("p", { class: "idea-falta-q" }, f.pregunta));
        const chips = h("div", { class: "chips", role: "group", "aria-label": f.pregunta });
        for (const o of f.opciones) {
          const b = h("button", { class: "chip", type: "button", "aria-pressed": "false" }, o) as HTMLButtonElement;
          b.addEventListener("click", () => {
            idea.value = anadirRespuesta(idea.value, f.pregunta, o).slice(0, 1500);
            idea.dispatchEvent(new Event("input"));
            for (const x of chips.querySelectorAll("button")) (x as HTMLButtonElement).disabled = true;
            b.setAttribute("aria-pressed", "true");
            fila.classList.add("hecha");
          });
          chips.append(b);
        }
        fila.append(chips);
        return fila;
      });
      propuesta.replaceChildren(h("p", { class: "idea-propuesta-tit" }, "Así la escribiría yo:"), h("p", { class: "idea-propuesta-txt" }, r.idea),
        h("div", { class: "btn-row" }, usar, quedar),
        ...(preguntas.length ? [h("p", { class: "idea-propuesta-tit" }, "Y esto la mejoraría aún más (un toque y se añade):"), ...preguntas] : []),
        ...(r.consejo ? [h("p", { class: "muted small" }, r.consejo)] : []));
      propuesta.hidden = false;
    } catch (e) {
      aviso(mensajeError(e, "No he podido mejorar la idea ahora. Puedes crearla tal cual."));
    } finally {
      pulir.dataset.ocupado = "";
      pulirTxt.textContent = "Mejorar con IA";
      pintarFuerza();
    }
  });
  const caja = h("div", { class: "crear-preguntas" });
  for (const p of def.preguntas) {
    const bloque = h("div", { class: "crear-pregunta" }, h("h3", { class: "composer-sub" }, p.texto + (p.opcional ? " (opcional)" : "")));
    if (p.ayuda) bloque.append(h("p", { class: "muted small" }, p.ayuda));
    if (p.opciones) {
      // Opciones de un toque, «Ver N más» si son muchas y, salvo en lo técnico, «Otro…» para escribir lo que quieras.
      const chips = h("div", { class: "chips", role: "group", "aria-label": p.texto });
      const elegidos = new Set<string>();
      let propio = "";
      const VISIBLES = 12;
      const otro = h("input", { type: "text", class: "crear-otro", maxlength: "120", hidden: true,
        placeholder: p.varias ? "Añade lo tuyo…" : "Escríbelo a tu manera…", "aria-label": `${p.texto}: otro` }) as HTMLInputElement;
      const pintar = () => {
        for (const x of chips.querySelectorAll<HTMLButtonElement>("button[data-valor]")) x.setAttribute("aria-pressed", String(elegidos.has(x.dataset.valor!)));
        const todo = [...elegidos, ...(propio ? [propio] : [])];
        if (todo.length) valores[p.id] = todo.join(", "); else delete valores[p.id];
        if (p.id === "tipo") pintarIdeas(valores.tipo);
        actualizar();
      };
      p.opciones.forEach((o, i) => {
        const b = h("button", { class: "chip", type: "button", "aria-pressed": "false", "data-valor": o }, o) as HTMLButtonElement;
        if (i >= VISIBLES) b.hidden = true;
        b.addEventListener("click", () => {
          if (p.varias) { if (elegidos.has(o)) elegidos.delete(o); else elegidos.add(o); }
          else { elegidos.clear(); elegidos.add(o); propio = ""; otro.value = ""; otro.hidden = true; botonOtro.setAttribute("aria-pressed", "false"); }
          pintar();
        });
        chips.append(b);
      });
      if (p.opciones.length > VISIBLES) {
        const mas = h("button", { class: "chip chip-mas", type: "button" }, `Ver ${p.opciones.length - VISIBLES} más`) as HTMLButtonElement;
        mas.addEventListener("click", () => { for (const x of chips.querySelectorAll<HTMLElement>("button[data-valor]")) x.hidden = false; mas.remove(); });
        chips.append(mas);
      }
      const botonOtro = h("button", { class: "chip chip-otro", type: "button", "aria-pressed": "false" }, "Otro…") as HTMLButtonElement;
      botonOtro.addEventListener("click", () => {
        otro.hidden = false;
        botonOtro.setAttribute("aria-pressed", "true");
        if (!p.varias) { elegidos.clear(); pintar(); }
        otro.focus();
      });
      otro.addEventListener("input", () => { propio = otro.value.trim(); pintar(); });
      if (!p.cerrada) chips.append(botonOtro);
      bloque.append(chips);
      if (!p.cerrada) bloque.append(otro);
    } else {
      const campo = h(p.id === "datos" || p.id === "detalle" ? "textarea" : "input", { type: "text", maxlength: "300", placeholder: p.ejemplo ? `Ej.: ${p.ejemplo}` : "", "aria-label": p.texto }) as HTMLInputElement;
      if (campo.tagName === "TEXTAREA") campo.style.minHeight = "72px";
      campo.addEventListener("input", () => {
        const v = campo.value.trim();
        if (v) valores[p.id] = v; else delete valores[p.id];
        actualizar();
      });
      bloque.append(campo);
    }
    caja.append(bloque);
  }
  const crear = h("button", { class: "btn btn-brass", type: "button" }, `Crear ${info.nombre.toLowerCase()}`,
    h("span", { class: "price" }, svg(ICONOS.tuerca), String(precio))) as HTMLButtonElement;
  const nota = h("p", { class: "muted small crear-nota" });
  const estado = h("p", { class: "status", role: "status" });

  // Webs y apps: tres niveles y vista previa gratis antes de pagar (7 dic). 14 dic: «Rápida» (la primera versión en
  // minutos, como la prueba rápida de los juegos) va primero y marcada; la completa se hace después a partir de ella.
  const NIVELES = {
    rapida: formato === "web" ? "Funcionando en minutos. Luego la haces completa desde ella" : "Usándola en minutos. Luego la haces completa desde ella",
    esencial: formato === "web" ? "Una página muy cuidada con lo que necesitas" : "3 pantallas que resuelven lo principal",
    completa: formato === "web" ? "Varias páginas, tienda, reservas, idiomas…" : "Cuentas, gráficas, avisos, logros…",
  };
  const TITULO_NIVEL = { rapida: "Rápida", esencial: "Esencial", completa: "Completa" } as const;
  if (conNiveles && !valores.nivel) valores.nivel = "rapida";
  const nivelBox = h("div", { class: "nivel-elegir", role: "radiogroup", "aria-label": "Versión", hidden: !conNiveles });
  const pintarNiveles = () => {
    nivelBox.replaceChildren(...(["rapida", "esencial", "completa"] as const).map((n) => {
      const elegido = (valores.nivel ?? "completa") === n;
      const coste = n === "completa" ? precioDe(`creacion_${formato}`, info.precio ?? 0)
        : precioDe(`creacion_${formato}_${n}`, n === "rapida" ? (formato === "web" ? 40 : 50) : 150);
      const b = h("button", { class: "nivel-op", type: "button", role: "radio", "aria-checked": String(elegido) },
        h("span", { class: "nivel-op-tit" }, TITULO_NIVEL[n]),
        h("span", { class: "nivel-op-que" }, NIVELES[n]),
        h("span", { class: "price" }, svg(ICONOS.tuerca), String(coste))) as HTMLButtonElement;
      b.addEventListener("click", () => { if (n === "completa") delete valores.nivel; else valores.nivel = n; pintarNiveles(); actualizar(); });
      return b;
    }));
  };
  let previa: VistaPrevia | null = null;
  let previaVigente = false;
  const previaBtn = h("button", { class: "btn btn-line btn-previa", type: "button", hidden: !conPrevia }, "Ver cómo quedaría · gratis") as HTMLButtonElement;
  const previaBox = h("section", { class: "previa-creacion", hidden: true, "aria-live": "polite" });
  async function pedirPrevia(cambio?: string) {
    if (idea.value.trim().length < 15) { estado.className = "status err"; estado.textContent = "Cuenta tu idea con un poco más de detalle y te enseño cómo quedaría."; return; }
    previaBtn.disabled = true;
    previaBox.hidden = false;
    previaBox.replaceChildren(h("div", { class: "previa-cargando" }, h("span", { class: "spinner", "aria-hidden": "true" }),
      h("p", {}, cambio ? "Rehaciéndola con tu cambio…" : `Dibujando cómo quedaría tu ${info.nombre.toLowerCase()}… (unos 30 segundos)`)));
    previaBox.scrollIntoView({ block: "start", behavior: "smooth" });
    try {
      const { nivel: _n, ...resp } = valores;
      previa = await app.api.previaCreacion(real as "web" | "app", idea.value.trim(), { ...resp, ...fijas }, previa?.id, cambio);
      previaVigente = true;
      pintarPrevia();
      sonar("exito");
    } catch (e) {
      previaBox.replaceChildren(h("p", { class: "status err" }, mensajeError(e, "No me ha salido la vista previa ahora. Puedes encargarla igualmente.")));
    } finally {
      previaBtn.disabled = false;
    }
  }
  function pintarPrevia() {
    if (!previa) return;
    const p = previa.plan;
    const marco = h("iframe", { class: "previa-marco", sandbox: "", title: `Maqueta de ${p.titulo}`, loading: "lazy" }) as HTMLIFrameElement;
    marco.srcdoc = previa.html;
    const cambio = h("input", { type: "text", class: "input", maxlength: "600", placeholder: "Ej.: más oscura, quita la tienda, añade reservas…", "aria-label": "Qué cambiarías" }) as HTMLInputElement;
    const rehacer = h("button", { class: "btn btn-line", type: "button" }, "Rehacer con este cambio") as HTMLButtonElement;
    rehacer.addEventListener("click", () => { if (cambio.value.trim().length >= 3) void pedirPrevia(cambio.value.trim()); else cambio.focus(); });
    cambio.addEventListener("keydown", (ev) => { if (ev.key === "Enter") rehacer.click(); });
    const meGusta = h("button", { class: "btn btn-brass", type: "button" }, "Me gusta: créala", h("span", { class: "price" }, svg(ICONOS.tuerca), String(precioAhora()))) as HTMLButtonElement;
    meGusta.addEventListener("click", () => crear.click());
    meGusta.disabled = crear.disabled;
    const recomienda = valores.nivel !== "rapida" && p.nivel !== (valores.nivel === "esencial" ? "esencial" : "completa")
      ? h("p", { class: "previa-nivel" }, `Te recomiendo la versión ${p.nivel}. ${p.por_que_nivel} `,
        h("button", { class: "linklike", type: "button", onclick: () => { if (p.nivel === "esencial") valores.nivel = "esencial"; else delete valores.nivel; pintarNiveles(); actualizar(); pintarPrevia(); } }, `Elegir ${p.nivel}`))
      : p.por_que_nivel ? h("p", { class: "previa-nivel" }, p.por_que_nivel) : "";
    previaBox.replaceChildren(
      h("h3", { class: "composer-sub" }, "Así quedaría"),
      h("p", { class: "muted small" }, "Maqueta orientativa hecha al momento: la de verdad lleva imágenes hechas para ti y funciona de verdad."),
      h("div", { class: "previa-movil" }, marco),
      h("div", { class: "previa-plan" },
        h("p", { class: "previa-tit" }, p.titulo), p.para_quien ? h("p", { class: "muted small" }, p.para_quien) : "",
        p.estilo.paleta.length ? h("div", { class: "previa-paleta", "aria-label": `Colores: ${p.estilo.tono}` }, ...p.estilo.paleta.map((c) => h("span", { style: `background:${c}`, title: c })), h("span", { class: "muted small" }, p.estilo.tono)) : "",
        h("p", { class: "previa-sub" }, real === "web" ? "Secciones" : "Pantallas"),
        h("ol", { class: "previa-partes" }, ...p.partes.map((x) => h("li", {}, h("b", {}, x.nombre), ` — ${x.que}`))),
        p.funciones.length ? h("p", { class: "previa-sub" }, "Qué se podrá hacer") : "",
        p.funciones.length ? h("ul", { class: "previa-funciones" }, ...p.funciones.map((x) => h("li", {}, x))) : "",
        p.por_completar.length ? h("p", { class: "muted small" }, `Para que salga con tus datos reales, añade a tu idea: ${p.por_completar.join(", ")}.`) : ""),
      previaVigente ? "" : h("p", { class: "status" }, "Has cambiado la idea desde esta vista previa: vuelve a verla para que coincida."),
      recomienda,
      h("div", { class: "previa-cambio" }, cambio, rehacer),
      h("div", { class: "btn-row" }, meGusta));
  }
  previaBtn.addEventListener("click", () => void pedirPrevia());
  void app.api.precios().then((x) => { pr = x; pintarNiveles(); actualizar(); }).catch(() => undefined);
  // «Con mi marca» (7 dic): si ya hizo su kit de marca, un toque y la web, app, post o vídeo salen con sus colores y su letra.
  const marcaBox = h("div", { class: "marca-usar", hidden: true });
  if (["web", "app", "arte", "video"].includes(real) && formato !== "marca") {
    void app.api.miMarca().then((m) => {
      if (!m) return;
      const resumen = `${m.nombre}${m.eslogan ? ` («${m.eslogan}»)` : ""} · colores ${m.paleta.map((c) => `${c.nombre} ${c.hex}`).join(", ")}${m.letra ? ` · letra ${m.letra}` : ""}`;
      const b = h("button", { class: "chip", type: "button", "aria-pressed": "false" },
        h("span", { class: "marca-puntos", "aria-hidden": "true" }, ...m.paleta.slice(0, 4).map((c) => h("i", { style: `background:${/^#[0-9a-f]{3,8}$/i.test(c.hex) ? c.hex : "#888"}` }))),
        `Con mi marca: ${m.nombre}`) as HTMLButtonElement;
      b.addEventListener("click", () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on));
        if (on) valores.marca = resumen.slice(0, 300); else delete valores.marca;
        actualizar();
      });
      marcaBox.append(b);
      marcaBox.hidden = false;
    }).catch(() => undefined);
  }
  pintarNiveles();

  const form = h("section", { class: "sheet plano composer crear-composer fmt-tema", "data-fmt": formato },
    cabeceraFormato(formato, def.titulo, info.que, cuenta), ejemploFormato(formato),
    h("h3", { class: "composer-sub" }, def.idea), ideasInicio, idea, ayuda, marcaBox, caja,
    conNiveles ? h("h3", { class: "composer-sub" }, "¿Qué versión quieres?") : "", nivelBox,
    h("div", { class: "btn-row composer-acciones" }, previaBtn, crear), garantia(), estado, nota, previaBox);
  const vivo = h("section", { class: "sheet crear-vivo fmt-tema", "data-fmt": formato, hidden: true, "aria-live": "polite" });
  const el = h("div", { class: "crear" }, form, vivo);

  pintarIdeas();
  idea.addEventListener("input", () => {
    if (previa && previaVigente) { previaVigente = false; pintarPrevia(); }
    actualizar();
  });

  function falta(): string | null {
    if (idea.value.trim().length < 15) return "Cuéntalo con un poco más de detalle.";
    const p = def.preguntas.find((x) => !x.opcional && !valores[x.id]);
    return p ? `Falta: ${p.texto.replace(/[¿?]/g, "").toLowerCase()}.` : null;
  }

  function actualizar() {
    cuenta.textContent = `${idea.value.length}/1500`;
    pintarFuerza();
    precio = precioAhora();
    const etiqueta = crear.querySelector(".price");
    if (etiqueta?.lastChild) etiqueta.lastChild.textContent = String(precio);
    const f = falta();
    crear.disabled = !!f || app.tuercas < precio;
    nota.textContent = app.tuercas >= precio
      ? (f ?? `Cuesta ${precio} tuercas · tienes ${app.tuercas}. Se cobra al empezar; si no sale bien, te las devolvemos.`)
      : `Cuesta ${precio} tuercas · tienes ${app.tuercas}: te faltan ${precio - app.tuercas}.`;
  }

  crear.addEventListener("click", async () => {
    if (crear.disabled) return;
    crear.disabled = true;
    estado.className = "status";
    estado.textContent = "Encargando…";
    try {
      const universo = tomarUniverso(real);
      const r = await app.api.encargarCreacion(real, idea.value.trim(), { ...valores, ...fijas, ...(previa && previaVigente ? { vista_previa: previa.id } : {}),
        ...(universo ? { universo } : {}) });
      app.ponerTuercas(r.credits);
      sonar("exito");
      vibrar("exito");
      // Aviso al móvil: al terminar (si la app está cerrada o en segundo plano) y uno de respaldo por si el sistema la cierra.
      void prepararAvisos();
      const dur = formato === "video" && /min/i.test(valores.duracion ?? "") ? 100 : (DURACION[formato] ?? DURACION[real] ?? [10, 40])[1];
      void programarAvisoEspera(r.job_id, dur + 5, info.nombre.toLowerCase());
      seguir(r.job_id);
    } catch (e) {
      estado.className = "status err";
      estado.textContent = mensajeError(e, "No se pudo encargar.");
      actualizar();
    }
  });

  /** Creación en vivo: cada paso puede traer una foto de lo que acaba de salir o un texto para leer (letra, guion, plan,
   *  capítulo). En el paso clave llega una pausa: el usuario lee el borrador y pide un cambio, o deja que siga. */
  let cerrarPausa: ((texto: string) => void) | null = null;

  function bloqueLeer(ruta: string, titulo: string, abierto = false): HTMLElement {
    const cuerpo = h("div", { class: "crear-ev-texto" }, "Cargando...");
    const det = h("details", { class: "crear-ev-leer" }, h("summary", {}, titulo), cuerpo) as HTMLDetailsElement;
    let cargado = false;
    const cargar = async () => {
      if (cargado) return;
      cargado = true;
      try {
        const r = await fetch(await app.api.url(ruta));
        if (!r.ok) throw new Error(String(r.status));
        cuerpo.textContent = (await r.text()).trim();
      } catch {
        cargado = false;
        cuerpo.textContent = "No se ha podido abrir. Vuelve a tocar para reintentarlo.";
      }
    };
    det.addEventListener("toggle", () => { if (det.open) void cargar(); });
    if (abierto) { det.open = true; void cargar(); }
    return det;
  }

  function pausa(id: string, segundos: number): HTMLElement {
    const fin = Date.now() + segundos * 1000;
    const cuenta = h("span", { class: "vivo-cuenta" });
    const caja = h("textarea", { class: "input", rows: "2", maxlength: "600", "aria-label": "Qué cambiarías",
      placeholder: "Ej.: que el estribillo sea más alegre, quita la escena 3, el protagonista es una mujer..." }) as HTMLTextAreaElement;
    const estado = h("p", { class: "muted small", role: "status" });
    const pedir = h("button", { class: "btn btn-brass", type: "button" }, "Pedir este cambio") as HTMLButtonElement;
    const seguirAsi = h("button", { class: "btn btn-line", type: "button" }, "Seguir así") as HTMLButtonElement;
    const panel = h("div", { class: "vivo-pausa" },
      h("p", { class: "vivo-pausa-tit" }, "¿Cambiarías algo antes de seguir? ", cuenta),
      caja, h("div", { class: "btn-row" }, pedir, seguirAsi), estado);
    const tic = () => {
      const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
      cuenta.textContent = s > 0 ? `Si no, sigo sola en ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "Sigo sola...";
    };
    tic();
    const reloj = window.setInterval(tic, 1000);
    const cerrar = (texto: string) => {
      window.clearInterval(reloj);
      caja.disabled = pedir.disabled = seguirAsi.disabled = true;
      panel.classList.add("cerrada");
      cuenta.textContent = "";
      estado.textContent = texto;
      if (cerrarPausa === cerrar) cerrarPausa = null;
    };
    cerrarPausa?.("");
    cerrarPausa = cerrar;
    const enviar = async (texto: string, hecho: string) => {
      pedir.disabled = seguirAsi.disabled = true;
      try {
        await app.api.responderTrabajo(id, texto);
        cerrar(hecho);
      } catch (e) {
        pedir.disabled = seguirAsi.disabled = false;
        estado.textContent = mensajeError(e, "No se pudo enviar.");
      }
    };
    pedir.addEventListener("click", () => {
      const t = caja.value.trim();
      if (!t) { caja.focus(); estado.textContent = "Escribe qué quieres cambiar, o pulsa «Seguir así»."; return; }
      void enviar(t, "Hecho: lo rehago con tu cambio.");
    });
    seguirAsi.addEventListener("click", () => void enviar(SEGUIR_SIN_CAMBIOS, "Sigo adelante."));
    return panel;
  }

  function filaEvento(ev: Evento, id: string): HTMLElement {
    if (ev.paso === "espera" && ev.estado !== "inicio") cerrarPausa?.("");
    const fila = h("li", { class: `crear-ev ev-${ev.estado}${ev.paso === "espera" ? " ev-espera" : ""}` },
      h("span", { class: "crear-ev-paso" }, PASOS[ev.paso] ?? ev.paso), h("span", { class: "crear-ev-txt" }, ev.mensaje));
    if (ev.foto) {
      const img = h("img", { class: "crear-ev-foto", alt: ev.mensaje, loading: "lazy" }) as HTMLImageElement;
      void app.api.url(ev.foto).then((u) => {
        img.src = u;
        escaparate?.(u, ev.mensaje);
      }).catch(() => img.remove());
      fila.append(img);
    }
    const esPausa = ev.paso === "espera" && ev.estado === "inicio" && !!ev.espera;
    if (ev.leer) fila.append(bloqueLeer(ev.leer, ev.leer_titulo ?? "Leer", esPausa));
    if (esPausa) fila.append(pausa(id, ev.espera!));
    return fila;
  }
  /** La última imagen que ha salido, en grande arriba: se ve avanzar sin bajar por la lista. */
  let escaparate: ((url: string, pie: string) => void) | null = null;

  function seguir(id: string) {
    dejar?.();
    form.hidden = true;
    vivo.hidden = false;
    const lista = h("ol", { class: "crear-eventos", "aria-live": "polite" });
    const foto = h("img", { alt: "" }) as HTMLImageElement;
    const pie = h("figcaption", {});
    const vitrina = h("figure", { class: "vivo-vitrina", hidden: "" }, foto, pie);
    escaparate = (u, texto) => { foto.src = u; foto.alt = texto; pie.textContent = texto; vitrina.hidden = false; };
    cerrarPausa = null;
    const cab = h("div", { class: "sheet-head" }, h("h2", {}, `Creando tu ${info.nombre.toLowerCase()}`), h("span", { class: "pill running" }, "en marcha"));
    // Barra de espera: avanza con el tiempo frente a lo que suele tardar (nunca llega al final sola) y dice cuánto llevas.
    const [dMin, dMax] = formato === "video" && /min/i.test(valores.duracion ?? "") ? [30, 100] : DURACION[formato] ?? DURACION[real] ?? [10, 40];
    const relleno = h("span", { class: "crear-barra-relleno" });
    const barra = h("div", { class: "crear-barra", role: "progressbar", "aria-label": "Progreso", "aria-valuemin": "0", "aria-valuemax": "100" }, relleno);
    const tiempo = h("p", { class: "muted small crear-tiempo" });
    let inicio = Date.now();
    let reloj = 0;
    const tic = () => {
      const min = (Date.now() - inicio) / 60000;
      const pct = Math.round(92 * (1 - Math.exp(-min / (dMax * 0.55))));
      relleno.style.width = `${pct}%`;
      barra.setAttribute("aria-valuenow", String(pct));
      tiempo.textContent = (min < 1 ? "Acaba de empezar" : `Llevas ${Math.floor(min)} min`) + ` · suele tardar entre ${dMin} y ${dMax} min.`
        + (min > dMax * 1.3 ? " Hoy va más lento de lo normal; sigue en marcha." : "");
    };
    vivo.replaceChildren(cab, barra, tiempo, h("p", { class: "muted small" }, "Mira cómo va saliendo. Puedes cerrar la app: te avisamos cuando esté."), vitrina, lista);
    tic();
    reloj = window.setInterval(tic, 15000);
    const pararReloj = () => { window.clearInterval(reloj); };
    let terminado = false;
    let dejarSeguir: (() => void) | null = null;
    const acabar = () => { terminado = true; pararReloj(); dejarSeguir?.(); dejar = null; };
    queueMicrotask(() => vivo.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    opciones.decir(formato === "flujo" ? "Monto tu automatización y la pruebo con ejemplos." : formato === "cancion" ? "Escribo la letra y la grabo. Te cuento cada paso." : formato === "video" ? "Escribo el guion y lo produzco escena a escena. Te cuento cada paso." : formato === "libro" ? "Escribo el cuento y lo ilustro página a página. Te cuento cada paso." : formato === "comic" ? "Escribo el guion y dibujo viñeta a viñeta. Te cuento cada paso." : "Manos a la obra. Te cuento cada paso.");
    let vistos = 0;
    dejarSeguir = app.api.seguir(id, (t: Trabajo) => {
      if (vistos === 0 && t.created_at) { inicio = Math.min(Date.now(), Date.parse(t.created_at) || Date.now()); tic(); }
      for (const ev of t.progress.slice(vistos)) lista.append(filaEvento(ev, id));
      if (t.status === "done" || t.status === "failed") cerrarPausa?.("");
      vistos = t.progress.length;
      lista.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      if (t.status === "done" || t.status === "failed") void cancelarAvisoEspera(id);
      if (t.status === "done") {
        void avisarJuegoListo(t.titulo ?? info.nombre, info.nombre.toLowerCase(), "ya está terminado: entra a verlo y compartirlo.");
        cab.lastElementChild!.replaceWith(h("span", { class: "pill done" }, "listo"));
        acabar();
        relleno.style.width = "100%";
        tiempo.textContent = "¡Terminado!";
        fanfarria();
        opciones.decir("¡Listo! Ábrelo y dime qué te parece.");
        const res = tarjetaResultado(app, t.titulo ?? info.nombre, t.result, t.project_id);
        vivo.append(res);
        res.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
        opciones.alTerminar?.();
      } else if (t.status === "failed") {
        cab.lastElementChild!.replaceWith(h("span", { class: "pill failed" }, "no salió"));
        acabar();
        barra.classList.add("fallo");
        tiempo.textContent = "";
        vivo.append(h("div", { class: "crear-fallo" },
          h("p", { class: "status err" }, `No ha salido bien. ${explicarFallo(t.error)}`),
          h("p", { class: "muted small" }, (t.refunded ? "Te hemos devuelto las tuercas. " : "") + "Tu idea y tus respuestas siguen guardadas: puedes repetirlo tal cual o cambiar algo antes."),
          h("button", { class: "btn btn-brass", type: "button", onclick: () => { vivo.hidden = true; form.hidden = false; actualizar(); form.scrollIntoView({ block: "start" }); } }, "Probar otra vez")));
      }
    });
    if (terminado) dejarSeguir?.();
    else dejar = () => { dejarSeguir?.(); pararReloj(); };
  }

  actualizar();
  queueMicrotask(() => opciones.decir(def.chispa));
  /** «Haz uno como este» (galería): la idea de partida queda escrita para que la cambie a su gusto. */
  function ponerIdea(texto: string) {
    const u = hayUniverso(real);
    if (u && !el.querySelector(".universo-nota")) idea.after(h("p", { class: "muted small universo-nota" }, `Con el mundo de tu creación: ${u.replace(/^Universo de /, "")}`));
    idea.value = texto.slice(0, 1500);
    idea.dispatchEvent(new Event("input"));
    idea.focus();
    idea.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  return { el, seguir, ponerIdea, limpiar: () => { dejar?.(); dejar = null; } };
}

// ------------------------------------------------------------------ resultado (taller y Mis creaciones)

export function nombreFormato(f?: string): string {
  return FORMATOS.find((x) => x.id === f)?.nombre ?? "Juego";
}

/** Tarjeta de lo creado: ver la web o la app dentro de la app, bajarla, o ver cómo funciona la automatización. */
export function tarjetaResultado(app: App, titulo: string, r: Resultado | null, proyectoId?: string | null): HTMLElement {
  const caja = h("div", { class: "crear-resultado" }, h("h3", {}, titulo));
  if (r?.resumen) caja.append(h("p", { class: "muted" }, r.resumen));
  if (r?.formato === "cancion") caja.append(reproductorCancion(app, r));
  if (r?.formato === "video") caja.append(reproductorVideo(app, r));
  if (r?.formato === "libro" || r?.formato === "comic" || r?.formato === "obra") caja.append(tarjetaLibro(app, r));
  if (r?.formato === "arte") caja.append(tarjetaArte(app, r));
  if (r?.formato === "podcast") caja.append(reproductorPodcast(app, r));
  const botones = h("div", { class: "btn-row crear-botones" });
  if (r?.vista) {
    botones.append(h("button", { class: "btn btn-brass", type: "button", onclick: () => void abrirVista(app, r.vista!, titulo) },
      r.formato === "app" ? "Probar la app" : "Ver la web"));
  }
  if (proyectoId && r?.sitio && (r.formato === "web" || r.formato === "app")) {
    botones.append(botonPublicar(app, proyectoId, r, caja));
  }
  if (r?.sitio) {
    botones.append(h("button", { class: "btn btn-line", type: "button", onclick: async () => {
      try { await abrir(await app.api.url(r.sitio!)); } catch (e) { aviso(mensajeError(e, "No se pudo descargar.")); }
    } }, svg(ICONOS.descarga), "Descargar"));
  }
  if (r?.flujo) {
    botones.append(h("button", { class: "btn btn-brass", type: "button", onclick: () => void verFlujo(app, r.flujo!, caja) }, "Ver cómo funciona"));
  }
  if (botones.childElementCount) caja.append(botones);
  if (r?.publicada) caja.append(enlacePublicado(r.publicada.url, r.formato === "app"));
  if (r?.publicada && r.formato === "app" && proyectoId) caja.append(panelCobros(app, proyectoId, r as Resultado & { cobro?: { activo?: boolean; enlace?: string } }));
  else if (r?.formato === "app") {
    caja.append(h("p", { class: "muted small" }, "En la vista previa todo se guarda solo en este móvil. Al publicarla, cada persona tendrá su cuenta y sus datos en la nube."));
  }
  if (r?.formato === "flujo" && proyectoId) {
    caja.append(h("button", { class: "btn btn-line btn-encender", type: "button", onclick: () => app.ir("juegos", proyectoId) }, "Encenderla y conectarla"));
  }
  if (proyectoId) caja.dataset.proyecto = proyectoId;
  return caja;
}

/** La misma fila de descargas en canción, vídeo, cuento y cómic: su título, y cada archivo con su icono. */
function filaDescargas(...botones: (HTMLElement | "")[]): HTMLElement {
  const fila = h("div", { class: "chips descargas-chips" }, ...botones);
  for (const b of fila.querySelectorAll<HTMLElement>(".chip")) if (!b.dataset.sinIcono) b.prepend(svg(ICONOS.descarga));
  return h("div", { class: "ficha-descargas" }, h("h4", {}, "Descargar"), fila);
}

function reproductorCancion(app: App, r: Resultado): HTMLElement {
  const caja = h("div", { class: "cancion" });
  const tapa = h("img", { class: "cancion-tapa", alt: "Portada", decoding: "async" }) as HTMLImageElement;
  const audio = h("audio", { controls: true, preload: "none", class: "cancion-audio" }) as HTMLAudioElement;
  if (r.portada) void app.api.url(r.portada).then((u) => { tapa.src = u; }).catch(() => tapa.remove());
  else if (r.icono) void app.api.url(r.icono).then((u) => { tapa.src = u; }).catch(() => tapa.remove());
  if (r.audio) void app.api.url(r.audio).then((u) => { audio.src = u; }).catch(() => audio.remove());
  const abrirRuta = (ruta: string | undefined, msg: string) => async () => {
    if (!ruta) return aviso(msg);
    try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
  };
  const letra = h("details", { class: "cancion-letra" }, h("summary", {}, "Ver la letra"));
  letra.addEventListener("toggle", async () => {
    if (!letra.open || letra.childElementCount > 1 || !r.letra) return;
    try {
      const txt = await (await fetch(await app.api.url(r.letra))).text();
      // Las marcas de sección ([verse], [chorus]) son para el motor de música: aquí solo separan estrofas.
      letra.append(h("pre", {}, txt.replace(/^\[[^\]]*\]\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim()));
    }
    catch { letra.append(h("p", { class: "muted small" }, "No se pudo cargar la letra.")); }
  });
  caja.append(tapa, audio,
    filaDescargas(
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.audio, "El MP3 no está disponible.") }, "MP3"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.wav, "El WAV no está disponible.") }, "WAV (calidad máxima)"),
      r.video ? h("button", { class: "chip", type: "button", onclick: abrirRuta(r.video, "El vídeo no está disponible.") }, "Vídeo con la letra") : "",
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.portada, "La portada no está disponible.") }, "Portada 3000 px")),
    letra,
    h("p", { class: "muted small" }, "Lista para YouTube y para distribuidoras como DistroKid o Amuse (Spotify, Apple Music). Al subirla, marca que está hecha con IA."));
  return caja;
}

/** Pódcast (5 dic): portada, el episodio con sus capítulos (tocar uno salta a ese momento) y las descargas. */
function reproductorPodcast(app: App, r: Resultado): HTMLElement {
  const caja = h("div", { class: "cancion podcast" });
  const tapa = h("img", { class: "cancion-tapa", alt: "Portada del episodio", decoding: "async" }) as HTMLImageElement;
  const audio = h("audio", { controls: true, preload: "metadata", class: "cancion-audio" }) as HTMLAudioElement;
  if (r.portada) void app.api.url(r.portada).then((u) => { tapa.src = u; }).catch(() => tapa.remove());
  if (r.audio) void app.api.url(r.audio).then((u) => { audio.src = u; }).catch(() => audio.remove());
  const abrirRuta = (ruta: string | undefined) => async () => {
    if (!ruta) return aviso("No está disponible.");
    try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
  };
  const hms = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const caps = h("ol", { class: "podcast-caps" }, ...(r.capitulos ?? []).map((c) => h("li", {},
    h("button", { type: "button", onclick: () => { audio.currentTime = c.ini; void audio.play().catch(() => undefined); } },
      h("span", { class: "podcast-t" }, hms(c.ini)), c.titulo))));
  caja.append(tapa, audio, (r.capitulos ?? []).length ? caps : "",
    filaDescargas(
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.audio) }, "MP3"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.video) }, "Vídeo para YouTube"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.portada) }, "Portada 3000 px"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.transcripcion) }, "Transcripción"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.notas) }, "Notas del episodio")),
    h("p", { class: "muted small" }, "Listo para Spotify for Creators, Apple Podcasts o iVoox (sube el MP3, la portada y las notas) y para YouTube con sus capítulos. Al publicarlo, indica que las voces son de IA."));
  return caja;
}

function tarjetaLibro(app: App, r: Resultado): HTMLElement {
  const caja = h("div", { class: "libro-caja" });
  const tapa = h("img", { class: "libro-tapa", alt: "Portada del cuento" }) as HTMLImageElement;
  if (r.portada) void app.api.url(r.portada).then((u) => { tapa.src = u; }).catch(() => tapa.remove());
  const boton = (texto: string, ruta: string | undefined, clase = "chip") => {
    const b = h("button", { class: clase, type: "button" }, texto) as HTMLButtonElement;
    b.addEventListener("click", async () => {
      if (!ruta) return aviso("No está disponible.");
      try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
    });
    return b;
  };
  const esComic = r.formato === "comic";
  const esObra = r.formato === "obra";
  const leer = boton(esComic ? "Leer el cómic" : esObra ? "Leer el libro" : "Leer el cuento", r.pdf, "btn btn-brass");
  caja.append(tapa, leer);
  if (r.audio) {
    const audio = h("audio", { controls: true, preload: "none", class: "cancion-audio" }) as HTMLAudioElement;
    void app.api.url(r.audio).then((u) => { audio.src = u; }).catch(() => audio.remove());
    caja.append(h("p", { class: "small" }, "Audiolibro"), audio);
  }
  // Cómic: las páginas se ven aquí mismo, deslizando.
  if (esComic && r.paginas_img?.length) {
    const tira = h("div", { class: "comic-tira", role: "region", "aria-label": "Páginas del cómic" });
    r.paginas_img.forEach((ruta, i) => {
      const im = h("img", { class: "comic-pagina", alt: `Página ${i + 1}`, loading: "lazy" }) as HTMLImageElement;
      void app.api.url(ruta).then((u) => { im.src = u; }).catch(() => im.remove());
      tira.append(im);
    });
    caja.append(tira);
  }
  caja.append(filaDescargas(
    boton("PDF", r.pdf), boton("EPUB (Kindle y tiendas)", r.epub), ...(esObra && r.texto ? [boton("Texto (.txt)", r.texto)] : []),
    ...(r.cbz ? [boton("CBZ (lectores de cómic)", r.cbz)] : []),
    ...(r.video ? [boton("Vídeo-cuento", r.video)] : []),
    ...(r.pdf_imprenta && !esObra ? [boton("PDF para imprenta", r.pdf_imprenta)] : []), ...(r.cubierta_imprenta ? [boton("Cubierta para imprenta", r.cubierta_imprenta)] : []),
    boton("Portada", r.portada)));
  caja.append(h("p", { class: "muted small" },
    esObra
      ? `${r.paginas ? r.paginas + " páginas" : ""}${r.palabras ? ` y ${r.palabras.toLocaleString("es-ES")} palabras` : ""}. El PDF va a 6 × 9 pulgadas (el tamaño de novela de Amazon KDP) y sirve también para imprenta, con su cubierta completa. Al publicarlo, declara que el texto está hecho con IA.`
      : esComic
      ? `${r.paginas ? r.paginas + " páginas" : ""}${r.vinetas ? `, ${r.vinetas} viñetas` : ""}. El CBZ lo abren los lectores de cómic (Panels, YACReader, CDisplayEx) y el EPUB, Kindle y Apple Books. Al publicarlo, declara que el guion y los dibujos están hechos con IA.`
      : `${r.paginas ? r.paginas + " páginas. " : ""}El PDF de imprenta va a 8,5 × 11 pulgadas con sangrado, como lo pide Amazon KDP. Al publicarlo, declara que el texto y las ilustraciones están hechos con IA.`));
  caja.append(guiaKdp(app, r));
  return caja;
}

const NOMBRE_PLATAFORMA: Record<string, string> = { youtube_miniatura: "Miniatura de YouTube", youtube_cabecera: "Cabecera de YouTube",
  vertical: "Historias y Reels (9:16)", instagram_post: "Post de Instagram", cuadrada: "Cuadrada", portada_audio: "Spotify o pódcast",
  x_cabecera: "Cabecera de X", linkedin_cabecera: "Cabecera de LinkedIn", facebook_portada: "Portada de Facebook", twitch_banner: "Banner de Twitch",
  pinterest: "Pin de Pinterest", ebook: "Libro electrónico" };

/** Arte (5 dic): las cuatro variantes (la mejor primero), para ver en grande y descargar. */
function tarjetaArte(app: App, r: Resultado): HTMLElement {
  const caja = h("div", { class: "arte-caja" });
  const esCarrusel = r.pieza === "carrusel";
  const esMarca = r.pieza === "marca";
  const grande = h("img", { class: "arte-grande", alt: "La mejor variante" }) as HTMLImageElement;
  const tira = h("div", { class: "arte-tira", role: "group", "aria-label": "Variantes" });
  (r.variantes ?? []).forEach((ruta, i) => {
    const nombre = esCarrusel ? `Diapositiva ${i + 1}` : esMarca ? `Logo ${i + 1}` : `Variante ${i + 1}`;
    const b = h("button", { class: "arte-mini", type: "button", "aria-pressed": String(i === 0), "aria-label": nombre }) as HTMLButtonElement;
    const im = h("img", { alt: "" }) as HTMLImageElement;
    void app.api.url(ruta).then((u) => { im.src = u; if (i === 0) grande.src = u; }).catch(() => b.remove());
    b.append(im, i === 0 && !esCarrusel ? h("span", { class: "arte-mejor" }, "La mejor") : "");
    b.addEventListener("click", () => { grande.src = im.src; for (const x of tira.children) x.setAttribute("aria-pressed", String(x === b)); });
    tira.append(b);
  });
  const abrirRuta = (ruta: string | undefined) => async () => {
    if (!ruta) return aviso("No está disponible.");
    try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
  };
  // Carrusel: el texto del post listo para copiar. Marca: hoja de marca y tarjeta de visita.
  if (esCarrusel && r.texto_post) {
    const pre = h("pre", { class: "post-texto" }, "…");
    const copiar = h("button", { class: "chip", type: "button" }, "Copiar el texto del post") as HTMLButtonElement;
    void (async () => { try { pre.textContent = (await (await fetch(await app.api.url(r.texto_post!))).text()).trim(); } catch { pre.remove(); copiar.remove(); } })();
    copiar.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(pre.textContent ?? ""); copiar.textContent = "Copiado"; } catch { aviso("No se pudo copiar: mantén pulsado el texto."); }
    });
    caja.append(h("h4", {}, "Texto del post"), pre, copiar);
  }
  if (esMarca && r.hoja_marca) {
    const hoja = h("img", { class: "arte-grande", alt: "Hoja de marca" }) as HTMLImageElement;
    void app.api.url(r.hoja_marca).then((u) => { hoja.src = u; }).catch(() => hoja.remove());
    caja.append(h("h4", {}, "Tu hoja de marca"), hoja,
      h("p", { class: "muted small" }, "Tu marca queda guardada: al crear una web, app, post o vídeo puedes pedir que salga con ella."));
  }
  caja.append(grande, tira, filaDescargas(
    ...(r.impresion ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(r.impresion) }, `Para imprimir ${r.papel ?? ""} (PNG)`)] : []),
    ...(r.pdf ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(r.pdf) }, esCarrusel ? "PDF para LinkedIn" : esMarca ? "Kit de marca (PDF)" : `Para imprimir ${r.papel ?? ""} (PDF)`)] : []),
    ...(r.tarjeta_frente ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(r.tarjeta_frente) }, "Tarjeta: frente")] : []),
    ...(r.tarjeta_dorso ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(r.tarjeta_dorso) }, "Tarjeta: dorso")] : []),
    ...(r.transparente ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(r.transparente) }, "PNG sin fondo")] : []),
    ...Object.entries(r.pack ?? {}).map(([k, ruta]) => h("button", { class: "chip", type: "button", onclick: abrirRuta(ruta) }, NOMBRE_PLATAFORMA[k] ?? k)),
    ...(r.sobre_blanco ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(r.sobre_blanco) }, "Sobre blanco")] : []),
    ...(r.variantes ?? []).map((v, i) => h("button", { class: "chip", type: "button", onclick: abrirRuta(v) }, esCarrusel ? `Diapositiva ${i + 1}` : esMarca ? `Logo ${i + 1}` : `Variante ${i + 1}`))),
    h("p", { class: "muted small" }, r.transparente ? "El PNG sin fondo sirve para camisetas, pegatinas y webs."
      : "La versión para imprimir va a la resolución de imprenta; las grandes se ven mejor a un par de pasos."));
  return caja;
}

/** Publicar en Amazon KDP (1 dic): KDP no tiene API, así que es una guía con todo listo para copiar y subir. */
function guiaKdp(app: App, r: Resultado): HTMLElement {
  const esComic = r.formato === "comic";
  const esObra = r.formato === "obra";
  const copiar = h("button", { class: "chip", type: "button" }, "Copiar descripción y palabras clave") as HTMLButtonElement;
  copiar.addEventListener("click", async () => {
    if (!r.ficha_libro) return aviso("La ficha no está disponible.");
    try {
      const f = await (await fetch(await app.api.url(r.ficha_libro))).json() as { titulo?: string; sinopsis?: string; palabras_clave?: string[] };
      await navigator.clipboard.writeText([`Título: ${f.titulo ?? ""}`, `Descripción: ${f.sinopsis ?? ""}`,
        `Palabras clave: ${(f.palabras_clave ?? []).join(", ")}`].join("\n\n"));
      copiar.textContent = "Copiado";
    } catch (e) { aviso(mensajeError(e, "No se pudo copiar.")); }
  });
  const pasos = [
    "Entra en kdp.amazon.com con tu cuenta de Amazon y rellena una vez tus datos de cobro e impuestos.",
    `Pulsa «Crear» → «eBook Kindle». Pega el título, la descripción y las 7 palabras clave (botón de abajo) y elige la categoría ${esComic ? "«Cómics y novelas gráficas»" : esObra ? "que encaje (Literatura y ficción, Poesía, Cocina, Autoayuda, Juvenil...)" : "«Infantil»"}.`,
    "En «Contenido generado por IA» marca que sí: texto e imágenes. Amazon lo pide y no te penaliza por decirlo.",
    "Manuscrito: sube el EPUB. Portada: sube la imagen de portada. Mira la vista previa antes de seguir.",
    "Precio: entre 2,99 y 9,99 € te da el 70 % de cada venta. Publica: tarda hasta 72 horas en salir.",
    ...(esObra ? ["Tapa blanda: «Crear» → «Tapa blanda». Medida 6 × 9\", interior en blanco y negro y papel crema (si lleva ilustraciones, color y papel blanco), «sin sangrado», acabado mate. Sube el PDF del libro y la cubierta para imprenta. Pide una copia de prueba antes de publicar."]
      : r.pdf_imprenta ? ["Tapa blanda: «Crear» → «Tapa blanda». Medida 8,5 × 11\", interior a color estándar, papel blanco, «con sangrado», acabado brillo. Sube el PDF para imprenta y la cubierta para imprenta. Pide una copia de prueba antes de publicar."] : []),
  ];
  return h("details", { class: "paso kdp-guia" }, h("summary", {}, h("span", {}, "Publicarlo en Amazon (KDP)")),
    h("ol", { class: "small" }, ...pasos.map((t) => h("li", {}, t))), copiar);
}

function reproductorVideo(app: App, r: Resultado): HTMLElement {
  const vertical = r.orientacion !== "horizontal";
  const caja = h("div", { class: "video-caja" });
  const video = h("video", { controls: true, playsinline: true, preload: "none", class: "video-reproductor" + (vertical ? " vertical" : "") }) as HTMLVideoElement;
  if (r.miniatura) void app.api.url(r.miniatura).then((u) => { video.poster = u; }).catch(() => undefined);
  if (r.video) void app.api.url(r.video).then((u) => { video.src = u; }).catch(() => video.replaceWith(h("p", { class: "muted small" }, "El vídeo no está disponible.")));
  const abrirRuta = (ruta: string | undefined, msg: string) => async () => {
    if (!ruta) return aviso(msg);
    try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
  };
  const copiar = h("button", { class: "chip", type: "button" }, "Copiar descripción") as HTMLButtonElement;
  copiar.addEventListener("click", async () => {
    if (!r.ficha_video) return aviso("La descripción no está disponible.");
    try {
      const f = await (await fetch(await app.api.url(r.ficha_video))).json() as { titulo?: string; descripcion?: string; hashtags?: string[] };
      const texto = [f.titulo, f.descripcion, (f.hashtags ?? []).map((t) => "#" + t.replace(/^#/, "")).join(" ")].filter(Boolean).join("\n\n");
      await navigator.clipboard.writeText(texto);
      copiar.textContent = "Copiada";
    } catch (e) { aviso(mensajeError(e, "No se pudo copiar.")); }
  });
  const guion = h("details", { class: "cancion-letra" }, h("summary", {}, "Ver el guion"));
  guion.addEventListener("toggle", async () => {
    if (!guion.open || guion.childElementCount > 1 || !r.guion) return;
    try { guion.append(h("pre", {}, (await (await fetch(await app.api.url(r.guion))).text()).trim())); }
    catch { guion.append(h("p", { class: "muted small" }, "No se pudo cargar el guion.")); }
  });
  copiar.dataset.sinIcono = "1";
  caja.append(video,
    filaDescargas(
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.video, "El vídeo no está disponible.") }, "MP4"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(r.miniatura, "La miniatura no está disponible.") }, "Miniatura"),
      copiar),
    guion,
    h("p", { class: "muted small" }, vertical
      ? "Listo para Reels, TikTok y Shorts. Al subirlo, marca que tiene contenido generado con IA."
      : "Listo para YouTube. Al subirlo, marca que tiene contenido generado con IA (contenido alterado o sintético)."));
  return caja;
}

function enlacePublicado(url: string, esApp: boolean): HTMLElement {
  const copiar = h("button", { class: "chip", type: "button" }, "Copiar enlace") as HTMLButtonElement;
  copiar.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(url); copiar.textContent = "Copiado"; } catch { aviso(url); }
  });
  return h("div", { class: "crear-publicada" },
    h("p", {}, h("strong", {}, "Publicada en "), h("a", { href: url, target: "_blank", rel: "noopener" }, url.replace(/^https:\/\//, ""))),
    h("div", { class: "chips" }, h("button", { class: "chip", type: "button", onclick: () => void abrir(url) }, "Abrir"), copiar),
    h("p", { class: "muted small" }, esApp
      ? "Entra en ella con el correo de tu cuenta del Orquestador: al confirmar el correo serás la dueña o el dueño y verás su panel. Tarda un par de minutos en estar en línea la primera vez."
      : "Tarda un par de minutos en estar en línea la primera vez. Compártela donde quieras."),
    guiaDominio(url, esApp));
}

/** Usar un dominio propio (tunegocio.com): la redirección vale para todo; alojarla aparte, solo para webs. */
function guiaDominio(url: string, esApp: boolean): HTMLElement {
  const paso = (t: string) => h("li", {}, t);
  return h("details", { class: "faq dominio" }, h("summary", {}, "Usar mi propio dominio (tunegocio.com)"),
    h("p", { class: "small" }, h("strong", {}, "La forma fácil (5 minutos): redirigir tu dominio.")),
    h("ol", { class: "small" },
      paso("Entra en la web donde compraste el dominio (IONOS, GoDaddy, Dondominio, Hostinger...)."),
      paso("Busca «Redirección» o «Reenvío de dominio» en los ajustes del dominio."),
      paso(`Pon que redirija a: ${url}`),
      paso("Guarda. En unos minutos, quien escriba tu dominio llegará aquí.")),
    ...(esApp ? [h("p", { class: "muted small" }, "En las apps usa la redirección: así las cuentas de tus usuarios y sus datos siguen funcionando igual.")]
      : [h("p", { class: "small" }, h("strong", {}, "Con tu dominio en la barra (gratis, 15 minutos): alojarla tú.")),
        h("ol", { class: "small" },
          paso("Descarga la carpeta lista para subir (botón «Descargar» de arriba) y descomprímela."),
          paso("Entra en app.netlify.com/drop y arrastra la carpeta: en un minuto está en internet."),
          paso("En Netlify: «Domain settings» → «Add a domain» y escribe tu dominio."),
          paso("Copia los datos que te da Netlify en la web de tu dominio (apartado DNS). En unas horas, listo.")),
        h("p", { class: "muted small" }, "Si cambias la web aquí, vuelve a descargarla y arrástrala otra vez en Netlify.")]));
}

function botonPublicar(app: App, proyectoId: string, r: Resultado, caja: HTMLElement): HTMLButtonElement {
  const b = h("button", { class: "btn btn-line", type: "button" }, r.publicada ? "Volver a publicar" : "Publicar") as HTMLButtonElement;
  b.addEventListener("click", async () => {
    b.disabled = true;
    const antes = b.textContent;
    b.textContent = "Publicando…";
    try {
      const res = await app.api.publicarCreacion(proyectoId);
      caja.querySelector(".crear-publicada")?.remove();
      caja.append(enlacePublicado(res.url, r.formato === "app"));
      r.publicada = { url: res.url, slug: res.slug };
      b.textContent = "Volver a publicar";
      sonar("exito");
    } catch (e) {
      aviso(mensajeError(e, "No se pudo publicar."));
      b.textContent = antes;
    } finally {
      b.disabled = false;
    }
  });
  return b;
}

/** Abre una web o app creada dentro de un marco aislado (no puede tocar nada del Orquestador). */
export async function abrirVista(app: App, ruta: string, titulo: string): Promise<void> {
  let vista: { inicio: string; paginas: Record<string, string> };
  try {
    const r = await fetch(await app.api.url(ruta));
    if (!r.ok) throw new Error(String(r.status));
    vista = await r.json();
  } catch (e) {
    aviso(mensajeError(e, "No se pudo abrir la vista previa."));
    return;
  }
  const marco = h("iframe", { class: "vista-marco", title: `Vista previa de ${titulo}`, sandbox: "allow-scripts allow-forms allow-modals", referrerpolicy: "no-referrer" }) as HTMLIFrameElement;
  let actual = vista.inicio in vista.paginas ? vista.inicio : Object.keys(vista.paginas)[0];
  const paginas = h("select", { class: "vista-paginas", "aria-label": "Página" }) as HTMLSelectElement;
  for (const p of Object.keys(vista.paginas)) paginas.append(h("option", { value: p }, p === "orq/admin.html" ? "Panel del dueño" : p.replace(/\.html$/, "").replace(/^index$/, "Inicio")));
  const anchoMovil = h("button", { class: "chip", type: "button", "aria-pressed": "true" }, "Móvil") as HTMLButtonElement;
  const anchoPc = h("button", { class: "chip", type: "button", "aria-pressed": "false" }, "Ordenador") as HTMLButtonElement;
  const cerrar = h("button", { class: "btn btn-line vista-cerrar", type: "button", "aria-label": "Cerrar" }, "Cerrar");
  const capa = h("div", { class: "vista-capa", role: "dialog", "aria-modal": "true", "aria-label": `Vista previa de ${titulo}` },
    h("div", { class: "vista-barra" }, h("strong", {}, titulo), paginas, h("div", { class: "chips vista-anchos" }, anchoMovil, anchoPc), cerrar),
    h("div", { class: "vista-escena" }, marco));
  function poner(p: string) {
    if (!(p in vista.paginas)) return;
    actual = p;
    paginas.value = p;
    marco.srcdoc = vista.paginas[p];
  }
  function ancho(movil: boolean) {
    capa.classList.toggle("vista-pc", !movil);
    anchoMovil.setAttribute("aria-pressed", String(movil));
    anchoPc.setAttribute("aria-pressed", String(!movil));
  }
  const alMensaje = (e: MessageEvent) => {
    if (e.source !== marco.contentWindow || !e.data || typeof e.data !== "object") return;
    if (typeof e.data.orqVista === "string") poner(e.data.orqVista);
    else if (typeof e.data.orqFuera === "string" && /^https:\/\//.test(e.data.orqFuera)) void abrir(e.data.orqFuera);
  };
  function salir() {
    window.removeEventListener("message", alMensaje);
    document.removeEventListener("keydown", tecla);
    capa.remove();
  }
  const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") salir(); };
  window.addEventListener("message", alMensaje);
  document.addEventListener("keydown", tecla);
  paginas.addEventListener("change", () => poner(paginas.value));
  anchoMovil.addEventListener("click", () => ancho(true));
  anchoPc.addEventListener("click", () => ancho(false));
  cerrar.addEventListener("click", salir);
  document.body.append(capa);
  poner(actual);
  cerrar.focus();
}

const DISPARADOR: Record<string, string> = {
  hora: "A su hora", formulario: "Cuando alguien rellena el formulario", webhook: "Cuando otra app le manda datos",
  telegram: "Cuando te escriben por Telegram", datos: "Cuando pasa algo en tu app", manual: "Cuando pulsas el botón",
};
const PASO_FLUJO: Record<string, string> = {
  ia: "La IA piensa", leer_web: "Lee una web", http: "Habla con otro servicio", correo: "Manda un correo", telegram: "Manda un Telegram",
  guardar: "Lo guarda en tu app", buscar: "Busca en tu app", si: "Comprueba algo", para_cada: "Repite por cada uno", fijar: "Apunta un dato", parar: "Para si hace falta",
};

function cronLegible(cron: string): string {
  const [m, hh, , , dia] = cron.split(/\s+/);
  const dias: Record<string, string> = { "1-5": "de lunes a viernes", "*": "todos los días", "0": "los domingos", "1": "los lunes", "2": "los martes",
    "3": "los miércoles", "4": "los jueves", "5": "los viernes", "6": "los sábados", "0,6": "los fines de semana" };
  const hora = /^\d+$/.test(hh) && /^\d+$/.test(m) ? `a las ${hh}:${m.padStart(2, "0")}` : "";
  return [dias[dia] ?? "", hora].filter(Boolean).join(" ") || cron;
}

async function verFlujo(app: App, ruta: string, donde: HTMLElement): Promise<void> {
  donde.querySelector(".flujo-pasos")?.remove();
  let f: { nombre?: string; descripcion?: string; disparador?: { tipo?: string; cron?: string }; pasos?: { tipo: string; asunto?: string; texto?: string; pregunta?: string; pasos?: unknown[]; entonces?: unknown[] }[] };
  try {
    const r = await fetch(await app.api.url(ruta));
    f = await r.json();
  } catch (e) {
    aviso(mensajeError(e, "No se pudo abrir la automatización."));
    return;
  }
  const d = f.disparador ?? {};
  const lista = h("ol", { class: "flujo-pasos" },
    h("li", { class: "flujo-disparador" }, h("strong", {}, DISPARADOR[d.tipo ?? ""] ?? "Cuando toca"), d.cron ? h("span", { class: "muted small" }, ` · ${cronLegible(d.cron)}`) : ""));
  for (const p of f.pasos ?? []) {
    // {{disparador.mensaje}} -> ‹mensaje›: que se lea como una frase, no como código.
    const legible = (s: string) => s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, r: string) => `‹${r.split(".").pop()}›`);
    const pr = p.pregunta ? legible(String(p.pregunta)) : "";
    const extra = p.asunto ? `«${legible(p.asunto)}»` : pr ? `«${pr.slice(0, 90)}${pr.length > 90 ? "…" : ""}»` : "";
    lista.append(h("li", {}, h("strong", {}, PASO_FLUJO[p.tipo] ?? p.tipo), extra ? h("span", { class: "muted small" }, ` ${extra}`) : ""));
  }
  donde.append(lista);
}

/** Ficha de una creación en Mis creaciones. */
export function fichaCreacion(app: App, p: Proyecto, volver: () => void): HTMLElement {
  const r = p.files;
  const hoja = h("section", { class: "sheet fmt-tema ficha-creacion", "data-fmt": r?.formato ?? "juego" },
    cabeceraFormato((r?.formato ?? "juego") as FormatoMenu, p.titulo, nombreFormato(r?.formato),
      h("button", { class: "chip fmt-cab-volver", type: "button", onclick: volver }, "Volver")));
  const tarjeta = tarjetaResultado(app, p.titulo, r, p.id);
  tarjeta.querySelector(".btn-encender")?.remove();
  tarjeta.querySelector(":scope > h3")?.remove();
  hoja.append(tarjeta);
  if ((r?.formato === "web" || r?.formato === "app") && (r as { rapida?: boolean }).rapida) hoja.append(panelCompletarCreacion(app, p, r.formato));
  if (r?.formato === "flujo" && r.flujo) hoja.append(panelFlujo(app, p.id, r.flujo));
  if (r?.formato === "cancion") hoja.append(panelVideoclip(app, p));
  if ((r?.formato === "web" || r?.formato === "app") && r.vista && r.fuente) hoja.append(panelRetoques(app, p));
  if (r?.formato === "obra") hoja.append(panelEditarLibro(app, p));
  if (r?.formato === "comic") hoja.append(panelEditarComic(app, p));
  if (r?.formato === "libro") hoja.append(panelEditarCuento(app, p));
  if (r?.formato === "cancion") hoja.append(panelEditarCancion(app, p));
  if (r?.formato && r.formato in IDEAS_CAMBIO) hoja.append(panelCambio(app, p, r.formato as keyof typeof IDEAS_CAMBIO));
  if (r) hoja.append(panelKitRedes(app, p, r));
  if (r?.formato && r.formato !== "flujo") hoja.append(panelGaleria(app, p, r));
  if (r?.video && (r.formato === "video" || r.formato === "cancion" || r.formato === "libro" || r.formato === "podcast")) hoja.append(panelYoutube(app, p));
  if (r?.formato === "app") hoja.append(panelAndroid(app, p));
  if (r?.formato && FORMATOS_PROMO.includes(r.formato)) hoja.append(panelPromo(app, p));
  return hoja;
}

// ------------------------------------------------------------------ cobros en una app publicada (14 dic)

/** El creador conecta SU Stripe: el dinero va directo a su cuenta y la app marca «pro» a quien paga. Sin comisión nuestra. */
function panelCobros(app: App, proyectoId: string, r: Resultado & { cobro?: { activo?: boolean; enlace?: string } }): HTMLElement {
  const activo = !!r.cobro?.activo;
  const enlace = h("input", { type: "url", class: "input", placeholder: "https://buy.stripe.com/...", value: r.cobro?.enlace ?? "",
    "aria-label": "Enlace de pago de Stripe" }) as HTMLInputElement;
  const secreto = h("input", { type: "password", class: "input", placeholder: activo ? "(guardado; déjalo vacío para no cambiarlo)" : "whsec_...",
    autocomplete: "off", "aria-label": "Secreto de firma del webhook" }) as HTMLInputElement;
  const estado = h("p", { class: "muted small", "aria-live": "polite" }, activo ? "Cobros activos: quien pague pasa a «pro» al momento." : "");
  const guardar = h("button", { class: "btn btn-brass", type: "button" }, activo ? "Guardar cambios" : "Activar cobros") as HTMLButtonElement;
  const apagar = h("button", { class: "btn btn-line", type: "button", hidden: !activo }, "Quitar cobros") as HTMLButtonElement;
  const hacer = async (on: boolean) => {
    guardar.disabled = apagar.disabled = true;
    try {
      const res = await app.api.cobrosApp(proyectoId, on ? enlace.value.trim() : null, on ? (secreto.value.trim() || null) : null);
      r.cobro = { activo: res.activo, enlace: on ? enlace.value.trim() : undefined };
      secreto.value = "";
      apagar.hidden = !res.activo;
      estado.replaceChildren(res.activo
        ? h("span", {}, "¡Cobros activos! En Stripe → Desarrolladores → Webhooks, añade este destino con los eventos «checkout.session.completed» y «customer.subscription.deleted»: ",
            h("code", { class: "copiable" }, res.webhook))
        : "Cobros quitados: el botón de pagar ya no sale en tu app.");
    } catch (e) {
      aviso(mensajeError(e, "No se pudieron guardar los cobros."));
    } finally {
      guardar.disabled = apagar.disabled = false;
    }
  };
  guardar.addEventListener("click", () => {
    if (!enlace.value.trim()) { aviso("Pega el enlace de pago de Stripe."); return; }
    if (!activo && !secreto.value.trim()) { aviso("Pega también el secreto de firma (whsec_...)."); return; }
    void hacer(true);
  });
  apagar.addEventListener("click", () => void hacer(false));
  return h("details", { class: "promo-panel cobros-panel", open: activo },
    h("summary", {}, h("strong", {}, "Cobrar en tu app"), h("span", { class: "muted small" }, activo ? " · activos" : " · con tu Stripe, sin comisión nuestra")),
    h("ol", { class: "small" },
      h("li", {}, "En stripe.com crea un «Enlace de pago» (pago único o suscripción) y pégalo aquí."),
      h("li", {}, "En Stripe → Desarrolladores → Webhooks añade un destino (te doy la dirección al guardar) y pega aquí su «secreto de firma»."),
      h("li", {}, "Listo: quien pague en tu app pasa a «pro» y el dinero va directo a tu cuenta.")),
    h("label", { class: "small" }, "Enlace de pago", enlace),
    h("label", { class: "small" }, "Secreto de firma del webhook", secreto),
    h("div", { class: "btn-row" }, guardar, apagar), estado);
}

// ------------------------------------------------------------------ de la primera versión a la completa (14 dic)

function panelCompletarCreacion(app: App, p: Proyecto, formato: "web" | "app"): HTMLElement {
  const panel = h("section", { class: "promo-panel completar-panel", "aria-live": "polite" },
    h("h3", {}, "Esta es tu primera versión"),
    h("p", { class: "muted small" }, formato === "web"
      ? "Si te gusta, hago la web completa a partir de esta (no empiezo de cero): todas sus páginas, imágenes hechas para ti, textos completos y formulario que funciona. Solo pagas la diferencia."
      : "Si te gusta, hago la app completa a partir de esta (no empiezo de cero): todas sus pantallas, ajustes, icono e imágenes cuidados y pulido general. Tus datos se mantienen. Solo pagas la diferencia."));
  const boton = h("button", { class: "btn btn-brass", type: "button", style: "width:100%" }, "Hacer la versión completa") as HTMLButtonElement;
  void app.api.precios().then((pr) => {
    const c = pr[`creacion_${formato}_completar`] ?? (formato === "web" ? 250 : 250);
    boton.replaceChildren(`Hacer la versión completa · ${c} tuercas`);
    boton.disabled = app.tuercas < c;
    if (app.tuercas < c) panel.append(h("p", { class: "muted small" }, `Te faltan ${c - app.tuercas} tuercas.`));
  }).catch(() => undefined);
  boton.addEventListener("click", async () => {
    boton.disabled = true;
    try {
      const r = await app.api.completarCreacion(p.id);
      app.ponerTuercas(r.credits);
      panel.replaceChildren(h("h3", {}, "¡En marcha!"), h("p", { class: "muted small" }, "Chispa te avisa en cuanto esté. Si algo sale mal, te devolvemos las tuercas."));
    } catch (e) {
      boton.disabled = false;
      aviso(e instanceof Error ? e.message : "No se pudo encargar ahora.");
    }
  });
  panel.append(boton);
  return panel;
}

// ------------------------------------------------------------------ Google Play para apps (1 dic)

function panelAndroid(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel android-panel", "aria-live": "polite" }, h("h3", {}, "Google Play"));
  const files = p.files as (Resultado & { publicada?: { url?: string } }) | null;
  const a = files?.android;
  const estado = h("p", { class: "muted small" });
  if (!files?.publicada?.url) {
    panel.append(h("p", { class: "muted small" }, "Primero publica la app en internet (botón «Publicar» de arriba). Después la convertimos en app de Android para Google Play."));
    return panel;
  }
  const encargar = h("button", { class: a ? "btn" : "btn btn-brass", type: "button" }, a ? "Preparar una versión nueva" : "Preparar para Google Play · 20 tuercas") as HTMLButtonElement;
  encargar.addEventListener("click", async () => {
    encargar.disabled = true;
    estado.textContent = "En la cola de la fábrica...";
    try {
      const r = await app.api.appAndroid(p.id);
      void app.refrescarTuercas();
      const parar = app.api.seguir(r.job_id, async (t) => {
        const ultimo = t.progress[t.progress.length - 1];
        if (ultimo) estado.textContent = ultimo.mensaje;
        if (t.status === "done") {
          parar();
          sonar("exito");
          try { panel.replaceWith(panelAndroid(app, await app.api.proyecto(p.id))); } catch { estado.textContent = "Lista: vuelve a abrir la app."; }
        } else if (t.status === "failed") {
          parar();
          estado.textContent = t.refunded ? "No se pudo preparar; te hemos devuelto las tuercas." : "No se pudo preparar.";
          encargar.disabled = false;
        }
      });
    } catch (e) {
      estado.textContent = "";
      aviso(mensajeError(e, "No se pudo encargar la app para Android."));
      encargar.disabled = false;
    }
  });
  if (!a) {
    panel.append(h("p", { class: "muted small" }, "La convertimos en app de Android (se abre a pantalla completa, sin barra del navegador) firmada con tu llave de subida, la misma de tus juegos."),
      encargar, estado);
    return panel;
  }
  const bajar = (ruta: string, texto: string) => h("button", { class: "chip", type: "button", onclick: async () => {
    try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir la descarga.")); }
  } }, texto);
  const huella = h("input", { type: "text", class: "ancho", placeholder: "AB:CD:12:... (SHA-256 de Play)", "aria-label": "Huella SHA-256 de la llave de firma de Play",
    value: a.huella_play ?? "", autocomplete: "off", spellcheck: "false" }) as HTMLInputElement;
  const enlazar = h("button", { class: "btn", type: "button" }, a.huella_play ? "Volver a enlazar" : "Guardar y enlazar") as HTMLButtonElement;
  enlazar.addEventListener("click", async () => {
    enlazar.disabled = true;
    try {
      if (huella.value.trim() && huella.value.trim() !== a.huella_play) await app.api.huellaPlayAndroid(p.id, huella.value.trim());
      await app.api.enlazarAndroid(p.id);
      estado.textContent = "Enlazada: en unos minutos tu app se abrirá sin la barra del navegador.";
      sonar("exito");
    } catch (e) { aviso(mensajeError(e, "No se pudo enlazar.")); }
    enlazar.disabled = false;
  });
  const pasos = [
    "En Play Console pulsa «Crear aplicación» (aplicación, gratis).",
    "Pruebas → Prueba interna → Crear versión: sube el .aab. Google te pedirá activar la firma de apps de Google Play: acéptala.",
    "Configuración → Integridad de la app → Firma de apps: copia la huella «SHA-256» del certificado de la llave de firma y pégala aquí abajo.",
    "Pulsa «Guardar y enlazar». Sin esto, la app se abre con la barra del navegador arriba.",
    "Rellena la ficha (textos, capturas, icono 512 px), el cuestionario de contenido y la política de privacidad, y envíala a revisión.",
  ];
  panel.append(h("p", { class: "small" }, `${a.paquete} · versión ${a.version_code}`),
    h("div", { class: "chips" }, bajar(a.aab, "Descargar .aab (para Play)"), bajar(a.apk, "Descargar .apk (probar en tu móvil)")),
    h("details", { class: "paso" }, h("summary", {}, h("span", {}, "Subirla a Google Play")), h("ol", { class: "small" }, ...pasos.map((t) => h("li", {}, t)))),
    h("label", { class: "small" }, "Huella SHA-256 de la llave de firma de Play"), huella, enlazar, encargar, estado);
  return panel;
}

// ------------------------------------------------------------------ YouTube (1 dic)

/** Videoclip de una canción (5 dic): se encarga desde su ficha cuando ya te gusta cómo suena. */
/** Ideas de un toque para seguir mejorando cada creación (se pueden combinar y retocar antes de pedirlo). */
const IDEAS_CAMBIO = {
  web: ["Haz la portada más llamativa", "Añade preguntas frecuentes", "Ponla también en inglés", "Botón de WhatsApp siempre visible",
    "Añade una galería de fotos", "Mejora los textos para vender más", "Añade un mapa de cómo llegar"],
  app: ["Añade modo oscuro", "Añade gráficas de resumen", "Añade logros y rachas", "Pon un buscador", "Que se pueda exportar a Excel",
    "Hazla más rápida de usar con una mano", "Mejora la pantalla de inicio"],
  cancion: ["Estribillo más pegadizo", "Más alegre y bailable", "Más lenta y emotiva", "Voz de hombre", "Cambia una frase de la letra", "Más corta"],
  video: ["Un gancho más fuerte al empezar", "Más corto y directo", "Tono más divertido", "Otra voz", "Imágenes más realistas", "Final con llamada a la acción"],
  libro: ["Final más emocionante", "Más humor", "Ilustraciones más tiernas", "Que el protagonista sea una niña", "Frases más cortas para leer solos"],
  comic: ["Giro más sorprendente", "Más acción", "Más humor", "Colores más vivos", "Final abierto para seguir"],
  obra: ["Más ejemplos prácticos", "Tono más cercano", "Un capítulo más", "Más corto y directo", "Título más llamativo"],
  podcast: ["Más divertido", "Más corto", "Más datos curiosos", "Otras voces", "Pregunta final a los oyentes"],
  arte: ["Colores más vivos", "Otro estilo", "Texto más grande", "Fondo más simple", "Más detalle en el centro"],
} as const;

/** Pedir un cambio a una creación ya entregada (6 dic). Webs y apps: se toca lo que hay. Lo demás se rehace guiado
 *  por el cambio. Sale como versión nueva: si no gusta, se vuelve a la anterior. */
/** Lo que el dueño puede cambiar a mano en su web o app (7 dic): los textos que se ven, el contacto y las fotos. */
export function editablesDeVista(paginas: Record<string, string>): { textos: { pagina: string; texto: string }[]; contacto: { tipo: string; valor: string }[]; fotos: { pagina: string; ruta: string; src: string }[] } {
  const textos: { pagina: string; texto: string }[] = [];
  const contacto: { tipo: string; valor: string }[] = [];
  const fotos: { pagina: string; ruta: string; src: string }[] = [];
  const vistos = new Set<string>();
  for (const [pagina, html] of Object.entries(paginas)) {
    if (pagina.startsWith("orq/")) continue;
    const doc = new DOMParser().parseFromString(html, "text/html");
    const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const padre = n.parentElement;
      if (!padre || padre.closest("script,style,noscript,template,svg")) continue;
      const t = (n.textContent ?? "").replace(/\s+/g, " ").trim();
      if (t.length < 2 || t.length > 400 || !/\p{L}|\d{3}/u.test(t) || vistos.has(t)) continue;
      vistos.add(t);
      textos.push({ pagina, texto: t });
    }
    for (const a of doc.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      const href = a.getAttribute("href") ?? "";
      const m = /^tel:([+\d\s-]{6,20})$/i.exec(href) ? ["Teléfono", href.slice(4)] : /^mailto:([^?]+)/i.exec(href) ? ["Correo", href.slice(7).split("?")[0]]
        : /wa\.me\/(\d{6,15})/i.exec(href) ? ["WhatsApp", /wa\.me\/(\d{6,15})/i.exec(href)![1]] : null;
      if (m && !contacto.some((c) => c.tipo === m[0] && c.valor === m[1])) contacto.push({ tipo: m[0], valor: m[1] });
    }
    for (const im of doc.querySelectorAll<HTMLImageElement>("img[data-orq-src]")) {
      const ruta = im.getAttribute("data-orq-src") ?? "";
      if (/^assets\//.test(ruta) && !fotos.some((f) => f.ruta === ruta)) fotos.push({ pagina, ruta, src: im.getAttribute("src") ?? "" });
    }
  }
  return { textos: textos.slice(0, 150), contacto, fotos: fotos.slice(0, 24) };
}

/** Foto del móvil a JPEG de 1600 px como mucho (pesa poco y sube rápido). */
async function fotoLigera(f: File): Promise<Blob> {
  const bm = await createImageBitmap(f);
  const k = Math.min(1, 1600 / Math.max(bm.width, bm.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bm.width * k);
  c.height = Math.round(bm.height * k);
  c.getContext("2d")!.drawImage(bm, 0, 0, c.width, c.height);
  return await new Promise<Blob>((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("foto"))), "image/jpeg", 0.86));
}

function panelRetoques(app: App, p: Proyecto): HTMLElement {
  const cuerpo = h("div", { class: "retoques-cuerpo" }, h("p", { class: "muted small" }, "Cargando lo que se puede cambiar…"));
  const panel = h("details", { class: "plegable panel-retoques" },
    h("summary", {}, h("span", {}, "Retocar tú mismo"), h("span", { class: "tag tag-ok" }, "Gratis")), cuerpo);
  let cargado = false;
  panel.addEventListener("toggle", async () => {
    if (!panel.open || cargado) return;
    cargado = true;
    try {
      const vista = await (await fetch(await app.api.url(p.files!.vista!))).json() as { paginas: Record<string, string> };
      pintar(editablesDeVista(vista.paginas));
    } catch (e) {
      cargado = false;
      cuerpo.replaceChildren(h("p", { class: "status err" }, mensajeError(e, "No se pudo abrir para retocar.")));
    }
  });
  function pintar(ed: ReturnType<typeof editablesDeVista>) {
    const cambios = new Map<string, string>();
    const fotosNuevas = new Map<string, File>();
    const estado = h("p", { class: "status", role: "status" });
    const guardar = h("button", { class: "btn btn-brass", type: "button", disabled: true }, "Guardar retoques") as HTMLButtonElement;
    const contar = () => {
      const n = cambios.size + fotosNuevas.size;
      guardar.disabled = n === 0;
      guardar.textContent = n ? `Guardar ${n} ${n === 1 ? "retoque" : "retoques"}` : "Guardar retoques";
    };
    const campo = (original: string, etiqueta: string) => {
      const largo = original.length > 70;
      const c = h(largo ? "textarea" : "input", { class: "retoque-campo", maxlength: "600", "aria-label": etiqueta, ...(largo ? { rows: "3" } : { type: "text" }) }) as HTMLInputElement;
      c.value = original;
      c.addEventListener("input", () => {
        const v = c.value.trim();
        if (v && v !== original) cambios.set(original, v); else cambios.delete(original);
        c.classList.toggle("cambiado", cambios.has(original));
        contar();
      });
      return c;
    };
    const buscar = h("input", { type: "search", class: "retoque-buscar", placeholder: "Busca un texto (precio, horario…)", "aria-label": "Buscar texto" }) as HTMLInputElement;
    const lista = h("div", { class: "retoque-lista" }, ...ed.textos.map((t) => h("label", { class: "retoque-fila", "data-q": t.texto.toLowerCase() },
      h("span", { class: "retoque-pag" }, t.pagina.replace(/\.html$/, "").replace(/^index$/, "Inicio")), campo(t.texto, t.texto.slice(0, 60)))));
    buscar.addEventListener("input", () => {
      const q = buscar.value.trim().toLowerCase();
      for (const f of lista.children as HTMLCollectionOf<HTMLElement>) f.hidden = !!q && !(f.dataset.q ?? "").includes(q);
    });
    const contacto = ed.contacto.length ? h("div", { class: "retoque-bloque" }, h("h4", {}, "Contacto"),
      ...ed.contacto.map((c) => h("label", { class: "retoque-fila" }, h("span", { class: "retoque-pag" }, c.tipo), campo(c.valor, c.tipo)))) : "";
    const fotos = ed.fotos.length ? h("div", { class: "retoque-bloque" }, h("h4", {}, "Fotos"),
      h("div", { class: "retoque-fotos" }, ...ed.fotos.map((f) => {
        const im = h("img", { src: f.src, alt: "", loading: "lazy" }) as HTMLImageElement;
        const sel = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true }) as HTMLInputElement;
        const b = h("button", { class: "retoque-foto", type: "button", "aria-label": `Cambiar la foto ${f.ruta.split("/").pop()}` }, im, h("span", {}, "Cambiar"), sel) as HTMLButtonElement;
        b.addEventListener("click", (ev) => { if (ev.target !== sel) sel.click(); });
        sel.addEventListener("change", () => {
          const a = sel.files?.[0];
          if (!a) return;
          fotosNuevas.set(f.ruta, a);
          im.src = URL.createObjectURL(a);
          b.classList.add("cambiado");
          contar();
        });
        return b;
      }))) : "";
    guardar.addEventListener("click", async () => {
      guardar.disabled = true;
      estado.className = "status";
      estado.textContent = fotosNuevas.size ? "Subiendo y revisando tus fotos…" : "Guardando…";
      try {
        const subir = await Promise.all([...fotosNuevas].map(async ([ruta, f]) => ({ ruta, archivo: await fotoLigera(f) })));
        const r = await app.api.retocar(p.id, [...cambios].map(([de, a]) => ({ de, a })), subir);
        estado.textContent = "En la fábrica: tarda un minuto…";
        const parar = app.api.seguir(r.job_id, (t) => {
          const u = t.progress[t.progress.length - 1];
          if (u) estado.textContent = u.mensaje;
          if (t.status === "done") {
            parar();
            sonar("exito");
            estado.className = "status ok";
            const hecho = p.files?.publicada ? "Hecho: versión nueva guardada. Pulsa «Publicar» para que se vea en tu dirección." : "Hecho: ya tienes la versión nueva. Ábrela para verla.";
            // Se vuelve a leer lo que hay ahora, para que los siguientes retoques partan de los textos nuevos.
            void app.api.proyecto(p.id).then(async (np) => {
              p.files = np.files;
              const v = await (await fetch(await app.api.url(p.files!.vista!))).json() as { paginas: Record<string, string> };
              pintar(editablesDeVista(v.paginas));
            }).catch(() => undefined).finally(() => {
              const s2 = cuerpo.querySelector<HTMLElement>(".status");
              if (s2) { s2.className = "status ok"; s2.textContent = hecho; }
            });
          } else if (t.status === "failed") {
            parar();
            estado.className = "status err";
            estado.textContent = `No ha salido bien. ${explicarFallo(t.error)}`;
            contar();
          }
        });
      } catch (e) {
        estado.className = "status err";
        estado.textContent = mensajeError(e, "No se pudieron guardar los retoques.");
        contar();
      }
    });
    cuerpo.replaceChildren(
      h("p", { class: "muted small" }, "Cambia textos, precios, horario, teléfono o fotos al momento. Sin tuercas: solo lo que pidas a la IA cuesta."),
      ed.textos.length > 8 ? buscar : "", lista, contacto, fotos,
      h("div", { class: "btn-row" }, guardar), estado);
  }
  return panel;
}

function panelCambio(app: App, p: Proyecto, formato: keyof typeof IDEAS_CAMBIO): HTMLElement {
  const tocaLoQueHay = formato === "web" || formato === "app";
  const panel = h("section", { class: "promo-panel cambio-panel", "aria-live": "polite" },
    h("h3", { class: "con-ico" }, h("img", { src: "objetos/obj_cambio.webp", alt: "" }), "Pedir un cambio"));
  const caja = h("textarea", { class: "input", rows: "3", maxlength: "1200", "aria-label": "Qué quieres cambiar",
    placeholder: formato === "web" ? "Ej.: añade una página de precios, pon el horario de verano, cambia el azul por verde..."
      : formato === "app" ? "Ej.: añade un botón para compartir, que se pueda filtrar por fecha, pon el modo oscuro..."
      : `Ej.: ${IDEAS_CAMBIO[formato][0].toLowerCase()}, ${IDEAS_CAMBIO[formato][1].toLowerCase()}...` }) as HTMLTextAreaElement;
  const estado = h("p", { class: "muted small", role: "status" });
  const clavePrecio = tocaLoQueHay ? "creacion_cambio" : `creacion_${formato}`;
  const precio = h("span", { class: "price" }, svg(ICONOS.tuerca), tocaLoQueHay ? "150" : String(FORMATOS.find((f) => f.id === formato)?.precio ?? ""));
  void app.api.precios().then((pr) => { if (pr[clavePrecio] !== undefined) precio.lastChild!.textContent = String(pr[clavePrecio]); }).catch(() => undefined);
  const hacer = h("button", { class: "btn btn-brass", type: "button" }, tocaLoQueHay ? "Cambio grande" : "Hacer el cambio", precio) as HTMLButtonElement;
  // Retoque rápido (14 dic): para lo pequeño («el botón más grande», «otro color»), en un par de minutos y muy barato.
  const precioR = h("span", { class: "price" }, svg(ICONOS.tuerca), "30");
  void app.api.precios().then((pr) => { if (pr.creacion_retoque !== undefined) precioR.lastChild!.textContent = String(pr.creacion_retoque); }).catch(() => undefined);
  const retoque = h("button", { class: "btn btn-line", type: "button", hidden: !tocaLoQueHay }, "Retoque rápido", precioR) as HTMLButtonElement;
  const bloquear = (si: boolean) => { hacer.disabled = retoque.disabled = caja.disabled = si; };
  hacer.addEventListener("click", () => void encargar(false));
  retoque.addEventListener("click", () => void encargar(true));
  async function encargar(pequeno: boolean) {
    const texto = caja.value.trim();
    if (texto.length < 5) { caja.focus(); estado.textContent = "Cuéntame el cambio en una frase o dos."; return; }
    bloquear(true);
    estado.textContent = "En la cola de la fábrica...";
    try {
      const r = await app.api.cambiarCreacion(p.id, texto, pequeno);
      app.ponerTuercas(r.credits);
      const parar = app.api.seguir(r.job_id, async (t) => {
        const ultimo = t.progress[t.progress.length - 1];
        if (ultimo) estado.textContent = ultimo.mensaje;
        if (t.status === "done") {
          parar();
          fanfarria();
          estado.textContent = "Hecho: ya tienes la versión nueva. Vuelve a abrirla para verla.";
          caja.value = "";
          bloquear(false);
        } else if (t.status === "failed") {
          parar();
          estado.textContent = `No ha salido bien. ${explicarFallo(t.error)}` + (t.refunded ? " Te hemos devuelto las tuercas." : "");
          bloquear(false);
        }
      });
    } catch (e) {
      estado.textContent = "";
      aviso(mensajeError(e, "No se pudo encargar el cambio."));
      bloquear(false);
    }
  }
  const sugerencias = h("div", { class: "chips", role: "group", "aria-label": "Ideas de cambio" }, ...IDEAS_CAMBIO[formato].map((t) => {
    const b = h("button", { class: "chip", type: "button" }, t) as HTMLButtonElement;
    b.addEventListener("click", () => {
      const actual = caja.value.trim().replace(/[.\s]+$/, "");
      caja.value = (actual ? `${actual}. ${t}` : t).slice(0, 1200);
      caja.focus();
    });
    return b;
  }));
  panel.append(h("p", { class: "muted small" }, tocaLoQueHay
    ? "Parto de lo que ya tienes y toco solo lo que pidas; lo pruebo otra vez antes de dártelo. Si no te gusta, puedes volver a la versión anterior."
    : "Lo vuelvo a hacer entero siguiendo tu cambio, con tu idea de siempre. Sale como versión nueva: si no te gusta, vuelves a la anterior."),
    sugerencias, caja,
    h("p", { class: "muted small" }, "Truco: di qué quieres y dónde («en la portada, el botón más grande y verde»). Mejor un cambio claro que muchos a la vez."),
    tocaLoQueHay ? h("p", { class: "muted small" }, "Retoque rápido: cosas pequeñas (un color, un texto, un botón) en un par de minutos. Cambio grande: páginas, pantallas o funciones nuevas.") : "",
    h("div", { class: "btn-row" }, retoque, hacer), estado);
  return panel;
}

function panelVideoclip(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel clip-panel", "aria-live": "polite" }, h("h3", {}, "Videoclip"));
  const clip = (p.files as { videoclip?: Resultado["videoclip"] } | null)?.videoclip;
  if (clip?.video) {
    const v = h("video", { controls: true, playsinline: true, preload: "none", class: "video-reproductor" + (clip.formato === "vertical" ? " vertical" : "") }) as HTMLVideoElement;
    void app.api.url(clip.video).then((u) => { v.src = u; }).catch(() => v.remove());
    panel.append(v, h("p", { class: "muted small" }, `${clip.planos} planos animados y ${clip.cortes} cortes al ritmo de la letra.`
      + (clip.concepto ? ` ${clip.concepto}` : "")),
      filaDescargas(h("button", { class: "chip", type: "button", onclick: async () => {
        try { await abrir(await app.api.url(clip.video)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
      } }, "MP4")),
      h("p", { class: "muted small" }, "Al subir la canción a YouTube desde aquí, sube el videoclip."));
    return panel;
  }
  const estado = h("p", { class: "muted small" });
  let formato: "horizontal" | "vertical" = "horizontal";
  let letra = true;
  const elegir = (grupo: HTMLElement, cb: (v: string) => void, ops: [string, string][]) => {
    for (const [v, txt] of ops) {
      const b = h("button", { class: "chip", type: "button", "aria-pressed": String(v === ops[0][0]) }, txt) as HTMLButtonElement;
      b.addEventListener("click", () => { for (const x of grupo.children) x.setAttribute("aria-pressed", String(x === b)); cb(v); });
      grupo.append(b);
    }
    return grupo;
  };
  const precio = h("span", { class: "price" }, svg(ICONOS.tuerca), "60");
  void app.api.precios().then((pr) => { if (pr.creacion_videoclip !== undefined) precio.lastChild!.textContent = String(pr.creacion_videoclip); }).catch(() => undefined);
  const hacer = h("button", { class: "btn btn-brass", type: "button" }, "Hacer el videoclip", precio) as HTMLButtonElement;
  hacer.addEventListener("click", async () => {
    hacer.disabled = true;
    estado.textContent = "En la cola de la fábrica...";
    try {
      const r = await app.api.videoclip(p.id, formato, letra);
      app.ponerTuercas(r.credits);
      const parar = app.api.seguir(r.job_id, async (t) => {
        const ultimo = t.progress[t.progress.length - 1];
        if (ultimo) estado.textContent = ultimo.mensaje;
        if (t.status === "done") {
          parar();
          fanfarria();
          try { panel.replaceWith(panelVideoclip(app, await app.api.proyecto(p.id))); } catch { estado.textContent = "Listo: vuelve a abrir la canción para verlo."; }
        } else if (t.status === "failed") {
          parar();
          estado.textContent = `No ha salido bien. ${explicarFallo(t.error)}` + (t.refunded ? " Te hemos devuelto las tuercas." : "");
          hacer.disabled = false;
        }
      });
    } catch (e) {
      estado.textContent = "";
      aviso(mensajeError(e, "No se pudo encargar el videoclip."));
      hacer.disabled = false;
    }
  });
  panel.append(h("p", { class: "muted small" }, "La IA piensa un concepto, pinta y anima escenas en el estilo de tu canción y corta al empezar cada frase. El estribillo repite sus mejores planos, como en los videoclips de verdad. Tarda entre 20 y 40 minutos."),
    h("h4", {}, "Formato"),
    elegir(h("div", { class: "chips", role: "group", "aria-label": "Formato del videoclip" }), (v) => { formato = v as typeof formato; },
      [["horizontal", "YouTube (horizontal)"], ["vertical", "Shorts, Reels y TikTok (vertical)"]]),
    h("h4", {}, "Letra en pantalla"),
    elegir(h("div", { class: "chips", role: "group", "aria-label": "Letra en pantalla" }), (v) => { letra = v === "si"; },
      [["si", "Con la letra (karaoke)"], ["no", "Solo imágenes"]]),
    hacer, estado);
  return panel;
}

/** Kit para redes (5 dic): la portada de la creación en el tamaño de cada plataforma, hecho en el móvil, gratis. */
function panelKitRedes(app: App, p: Proyecto, r: Resultado): HTMLElement | "" {
  const fuente = r.portada ?? r.miniatura ?? r.icono ?? r.variantes?.[0] ?? r.paginas_img?.[0];
  if (!fuente) return "";
  const panel = h("section", { class: "promo-panel kit-panel" }, h("h3", {}, "Kit para redes"),
    h("p", { class: "muted small" }, "Tu portada con el título, en el tamaño exacto de cada red. Se hace al momento en tu móvil y no cuesta tuercas."));
  const vista = h("img", { class: "kit-vista", alt: "", hidden: true }) as HTMLImageElement;
  const acento = getComputedStyle(document.documentElement).getPropertyValue("--brass").trim() || "#e8b04b";
  const fila = h("div", { class: "chips", role: "group", "aria-label": "Plataformas" });
  for (const pl of KIT_PLATAFORMAS) {
    const b = h("button", { class: "chip", type: "button" }, pl.nombre) as HTMLButtonElement;
    b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        const url = await app.api.url(fuente);
        const color = getComputedStyle(panel).getPropertyValue("--fa").trim() || acento;
        const blob = await componerKit(url, p.titulo, nombreFormato(r.formato), pl, color);
        const local = URL.createObjectURL(blob);
        vista.src = local;
        vista.hidden = false;
        const res = await compartir(local, `${p.titulo.replace(/[^\p{L}\p{N}]+/gu, "_").slice(0, 40)}_${pl.id}.jpg`, p.titulo);
        if (res === "descargado") aviso("Imagen descargada.");
      } catch (e) { aviso(mensajeError(e, "No se pudo crear la imagen.")); }
      finally { b.disabled = false; }
    });
    fila.append(b);
  }
  panel.append(fila, vista);
  return panel;
}

function panelYoutube(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel yt-panel", "aria-live": "polite" });
  const yt = (p.files as { youtube?: Resultado["youtube"] } | null)?.youtube;
  const estado = h("p", { class: "muted small" });
  const queEs = p.files?.formato === "cancion" ? ((p.files as { videoclip?: unknown }).videoclip ? "el videoclip" : "el vídeo con la letra") : p.files?.formato === "libro" ? "el vídeo-cuento narrado" : "el vídeo";
  panel.append(h("h3", {}, "YouTube"));
  if (yt) {
    panel.append(h("p", { class: "small" }, `En tu canal (${yt.privacidad === "publico" ? "público" : "oculto: solo quien tenga el enlace"}).`),
      h("div", { class: "chips" }, h("button", { class: "chip", type: "button", onclick: () => void abrir(yt.url) }, "Ver en YouTube"),
        h("button", { class: "chip", type: "button", onclick: async (ev: Event) => {
          try { await navigator.clipboard.writeText(yt.url); (ev.currentTarget as HTMLElement).textContent = "Enlace copiado"; } catch { aviso(yt.url); }
        } }, "Copiar enlace")));
    return panel;
  }
  panel.append(h("p", { class: "muted small" }, `Sube ${queEs} a tu canal, gratis. Se marca como contenido hecho con IA, como pide YouTube.`), estado);
  const subir = (privacidad: "oculto" | "publico") => async (ev: Event) => {
    const b = ev.currentTarget as HTMLButtonElement;
    panel.querySelectorAll("button").forEach((x) => { (x as HTMLButtonElement).disabled = true; });
    estado.textContent = "En la cola de la fábrica...";
    try {
      const r = await app.api.subirYoutube(p.id, privacidad);
      const parar = app.api.seguir(r.job_id, async (t) => {
        const ultimo = t.progress[t.progress.length - 1];
        if (ultimo) estado.textContent = ultimo.mensaje;
        if (t.status === "done") {
          parar();
          sonar("exito");
          try { panel.replaceWith(panelYoutube(app, await app.api.proyecto(p.id))); } catch { estado.textContent = "Subido: vuelve a abrir la creación para ver el enlace."; }
        } else if (t.status === "failed") {
          parar();
          estado.textContent = t.error ? `No se pudo subir: ${t.error}` : "No se pudo subir.";
          panel.querySelectorAll("button").forEach((x) => { (x as HTMLButtonElement).disabled = false; });
        }
      });
    } catch (e) {
      estado.textContent = "";
      aviso(mensajeError(e, "No se pudo preparar la subida."));
      panel.querySelectorAll("button").forEach((x) => { (x as HTMLButtonElement).disabled = false; });
      b.focus();
    }
  };
  void app.api.youtubeEstado().then((e) => {
    if (e.conectado) {
      panel.append(h("p", { class: "small" }, `Canal: ${e.canal ?? "conectado"}`),
        h("div", { class: "chips" },
          h("button", { class: "btn btn-brass", type: "button", onclick: subir("publico") }, "Subir público"),
          h("button", { class: "btn", type: "button", onclick: subir("oculto") }, "Subir oculto")));
    } else {
      const conectar = h("button", { class: "btn", type: "button" }, "Conectar mi canal de YouTube") as HTMLButtonElement;
      conectar.addEventListener("click", async () => {
        try {
          const url = await app.api.youtubeConectar();
          if (!url) { panel.replaceWith(panelYoutube(app, p)); return; }
          await abrir(url);
          estado.textContent = "Cuando des el permiso en Google, vuelve y abre otra vez la creación.";
        }
        catch (x) { aviso(mensajeError(x, "No se pudo abrir Google.")); }
      });
      panel.append(conectar);
    }
  }).catch(() => estado.textContent = "No se pudo comprobar tu canal de YouTube.");
  return panel;
}

// ------------------------------------------------------------------ piloto de marketing (30 nov)

const FORMATOS_PROMO: Formato[] = ["video", "cancion", "libro", "comic", "web", "app", "obra", "arte", "podcast"];
/** Dónde se publica cada red (se abre en otra pestaña; nunca publicamos por la persona). */
const WEB_RED: Record<string, string> = {
  tiktok: "https://www.tiktok.com/upload", instagram: "https://www.instagram.com/", youtube_shorts: "https://studio.youtube.com/",
  facebook: "https://www.facebook.com/", x: "https://x.com/compose/post", bluesky: "https://bsky.app/", threads: "https://www.threads.net/",
  linkedin: "https://www.linkedin.com/feed/", pinterest: "https://www.pinterest.com/pin-creation-tool/", whatsapp_estados: "https://web.whatsapp.com/",
  telegram: "https://web.telegram.org/",
};
const NOMBRE_FORMATO_PUB: Record<string, string> = { clip: "Clip", carrusel: "Carrusel", imagen: "Imagen", historia: "Historia", texto: "Solo texto" };

function leerHechos(id: string): number[] {
  try { return JSON.parse(localStorage.getItem(`promo-hechos-${id}`) ?? "[]") as number[]; } catch { return []; }
}
function guardarHechos(id: string, dias: number[]) {
  try { localStorage.setItem(`promo-hechos-${id}`, JSON.stringify(dias)); } catch { /* sin almacenamiento: no pasa nada */ }
}

function panelPromo(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel", "aria-live": "polite" });
  const promo = (p.files as { marketing?: unknown } | null)?.marketing as PromoCreacion | undefined;
  if (!promo || promo.tipo !== "promo") {
    const boton = h("button", { class: "btn btn-brass", type: "button" }, "Preparar el lanzamiento · 20 tuercas") as HTMLButtonElement;
    const estado = h("p", { class: "muted small" }, "Un plan de 14 días para redes con los textos listos para pegar, 2 clips verticales, un carrusel, una imagen y una historia. Tú publicas: nunca lo hacemos por ti.");
    boton.addEventListener("click", async () => {
      boton.disabled = true;
      try {
        const r = await app.api.marketing(p.id, "no");
        void app.refrescarTuercas();
        const parar = app.api.seguir(r.job_id, async (t) => {
          const ultimo = t.progress[t.progress.length - 1];
          if (ultimo) estado.textContent = ultimo.mensaje;
          if (t.status === "done") {
            parar();
            sonar("exito");
            try { panel.replaceWith(panelPromo(app, await app.api.proyecto(p.id))); } catch { estado.textContent = "Listo: vuelve a abrir la creación para verlo."; }
          } else if (t.status === "failed") {
            parar();
            estado.textContent = t.refunded ? "No se pudo preparar; te hemos devuelto las tuercas." : "No se pudo preparar.";
            boton.disabled = false;
          }
        });
      } catch (e) {
        aviso(mensajeError(e, "No se pudo encargar el lanzamiento."));
        boton.disabled = false;
      }
    });
    panel.append(h("h3", {}, "Promocionar"), estado, boton);
    return panel;
  }
  const plan = promo.plan;
  const hechos = new Set(leerHechos(p.id));
  const abrirRuta = (ruta: string) => async () => {
    try { await abrir(await app.api.url(ruta)); } catch (e) { aviso(mensajeError(e, "No se pudo abrir.")); }
  };
  const copiar = (texto: string, b: HTMLButtonElement, hecho = "Copiado") => async () => {
    try { await navigator.clipboard.writeText(texto); b.textContent = hecho; } catch { aviso("No se pudo copiar: mantén pulsado el texto para copiarlo."); }
  };
  const recursoDe = (pub: PublicacionPlan): string | undefined =>
    pub.recurso === "clip_1" ? promo.clips[0] : pub.recurso === "clip_2" ? promo.clips[1] : pub.recurso === "carrusel" ? promo.zip
      : pub.recurso === "cuadrada" ? promo.cuadrada : pub.recurso === "historia" ? promo.historia : undefined;

  const bio = h("button", { class: "chip", type: "button" }, "Copiar bio") as HTMLButtonElement;
  bio.addEventListener("click", copiar(plan.bio, bio, "Bio copiada"));
  panel.append(h("h3", {}, "Tu lanzamiento"),
    h("p", { class: "promo-promesa" }, plan.promesa),
    h("p", { class: "muted small" }, "Para: " + plan.publico),
    h("div", { class: "chips" }, bio,
      h("button", { class: "chip", type: "button", onclick: abrirRuta(promo.zip) }, "Descargar todo"),
      h("button", { class: "chip", type: "button", onclick: abrirRuta(promo.calendario) }, "Calendario")));

  // Recursos: los clips se ven aquí mismo; el carrusel en miniatura.
  const galeria = h("div", { class: "promo-galeria" });
  promo.clips.forEach((c, i) => {
    const v = h("video", { class: "promo-clip", controls: true, playsinline: true, preload: "none", "aria-label": `Clip ${i + 1}` }) as HTMLVideoElement;
    void app.api.url(c).then((u) => { v.src = u; }).catch(() => v.remove());
    void app.api.url(promo.historia).then((u) => { v.poster = u; }).catch(() => undefined);
    galeria.append(v);
  });
  promo.carrusel.slice(0, 5).forEach((c, i) => {
    const im = h("img", { class: "promo-lamina", alt: `Lámina ${i + 1} del carrusel`, loading: "lazy" }) as HTMLImageElement;
    void app.api.url(c).then((u) => { im.src = u; }).catch(() => im.remove());
    galeria.append(im);
  });
  panel.append(galeria);

  // Calendario: la siguiente sin hacer, destacada.
  const lista = h("ol", { class: "promo-dias" });
  const pintarDias = () => {
    lista.replaceChildren();
    const siguiente = plan.calendario.find((d) => !hechos.has(d.dia))?.dia;
    for (const d of plan.calendario) {
      const hecho = hechos.has(d.dia);
      const bCopiar = h("button", { class: "chip", type: "button" }, "Copiar texto") as HTMLButtonElement;
      bCopiar.addEventListener("click", copiar(d.texto_final, bCopiar));
      const rec = recursoDe(d);
      const marcar = h("button", { class: "chip promo-hecho", type: "button", "aria-pressed": String(hecho) }, hecho ? "Hecho" : "Marcar como hecho") as HTMLButtonElement;
      marcar.addEventListener("click", () => {
        if (hechos.has(d.dia)) hechos.delete(d.dia); else hechos.add(d.dia);
        guardarHechos(p.id, [...hechos]);
        pintarDias();
      });
      lista.append(h("li", { class: "promo-dia" + (hecho ? " hecho" : "") + (d.dia === siguiente ? " siguiente" : "") },
        h("div", { class: "promo-dia-cab" },
          h("strong", {}, d.dia === siguiente ? `Hoy toca · día ${d.dia}` : `Día ${d.dia}`),
          h("span", { class: "muted small" }, `${d.red_nombre} · ${d.hora} · ${NOMBRE_FORMATO_PUB[d.formato] ?? d.formato}`)),
        h("p", { class: "promo-texto" }, d.texto_final),
        h("div", { class: "chips" }, bCopiar,
          ...(rec ? [h("button", { class: "chip", type: "button", onclick: abrirRuta(rec) }, d.formato === "carrusel" ? "Bajar láminas" : "Bajar recurso")] : []),
          ...(WEB_RED[d.red] ? [h("button", { class: "chip", type: "button", onclick: () => void abrir(WEB_RED[d.red]) }, `Abrir ${d.red_nombre}`)] : []),
          marcar)));
    }
  };
  pintarDias();
  panel.append(h("h4", {}, "Calendario de 14 días"), lista);
  if (plan.no_hacer?.length) panel.append(h("details", { class: "promo-nohacer" }, h("summary", {}, "Qué no hacer"), h("ul", {}, ...plan.no_hacer.map((x) => h("li", {}, x)))));
  return panel;
}

// ------------------------------------------------------------------ automatizaciones: encender, conectar, probar, historial

const ORIGEN: Record<string, string> = { hora: "A su hora", formulario: "Formulario", webhook: "Otra app", telegram: "Telegram", manual: "A mano", prueba: "Prueba" };

function panelFlujo(app: App, proyectoId: string, rutaFlujo: string): HTMLElement {
  const panel = h("section", { class: "flujo-panel", "aria-live": "polite" }, h("p", { class: "muted" }, "Preparando tu automatización…"));
  let def: { disparador?: { tipo?: string; campos?: { nombre: string; tipo?: string }[] }; pasos?: unknown[] } = {};
  const usaTelegram = () => def.disparador?.tipo === "telegram" || JSON.stringify(def.pasos ?? []).includes('"tipo":"telegram"');

  function pintar(e: EstadoFlujo) {
    panel.replaceChildren();
    // 1 - Encendida o apagada.
    const interruptor = h("button", { class: "flujo-interruptor", type: "button", role: "switch", "aria-checked": String(e.activo),
      "aria-label": e.activo ? "Apagar la automatización" : "Encender la automatización" },
      h("span", { class: "flujo-bola", "aria-hidden": "true" })) as HTMLButtonElement;
    interruptor.addEventListener("click", async () => {
      interruptor.disabled = true;
      try { pintar(await app.api.flujo(proyectoId, "activar", { activo: !e.activo })); sonar(!e.activo ? "exito" : "toque"); }
      catch (x) { aviso(mensajeError(x, "No se pudo cambiar.")); interruptor.disabled = false; }
    });
    panel.append(h("div", { class: "flujo-encendido" + (e.activo ? " encendida" : "") }, interruptor,
      h("div", { class: "flujo-encendido-txt" }, h("strong", {}, e.activo ? "Encendida" : "Apagada"),
        h("small", { class: "muted" }, e.activo ? "Funciona sola" + (e.disparador === "hora" && e.cron ? ` (${cronLegible(e.cron)})` : "") + "." : "No hará nada hasta que la enciendas."))));
    if (e.fallos >= 5) panel.append(h("p", { class: "status err" }, "Se pausó sola porque falló 5 veces seguidas. Mira el historial, pruébala y vuelve a encenderla."));
    panel.append(h("p", { class: "muted small" }, e.creditos > 0
      ? `Puede usar la IA ${e.creditos} veces más (cada paso que lee, resume o escribe con IA gasta una).`
      : "Se le acabaron los usos de IA: los pasos que usan IA no podrán hacerse."));

    // 2 - Formulario u otra app: su dirección y un formulario listo para pegar en tu web.
    if (e.enlace && ["formulario", "webhook"].includes(e.disparador)) {
      const campos = def.disparador?.campos?.length ? def.disparador.campos : [{ nombre: "correo", tipo: "email" }, { nombre: "mensaje", tipo: "texto" }];
      const html = `<form action="${e.enlace}" method="post">\n` + campos.map((c) => c.tipo === "texto"
        ? `  <label>${c.nombre}<br><textarea name="${c.nombre}" required></textarea></label>`
        : `  <label>${c.nombre}<br><input name="${c.nombre}" type="${c.tipo === "email" ? "email" : "text"}" required></label>`).join("\n") + `\n  <button>Enviar</button>\n</form>`;
      panel.append(h("div", { class: "flujo-bloque" },
        h("h3", {}, e.disparador === "formulario" ? "Tu formulario" : "Dirección para otras apps"),
        h("p", { class: "muted small" }, e.disparador === "formulario"
          ? "Pega este formulario en tu web (o pídele a tu web del Orquestador que lo lleve). Cada envío pone en marcha la automatización."
          : "Configura la otra app para que mande sus datos (JSON) a esta dirección."),
        h("code", { class: "flujo-enlace" }, e.enlace),
        h("div", { class: "chips" }, botonCopiar("Copiar dirección", e.enlace), e.disparador === "formulario" ? botonCopiar("Copiar formulario HTML", html) : "")));
    }

    // 3 - Telegram.
    if (usaTelegram()) {
      const bloque = h("div", { class: "flujo-bloque" }, h("h3", {}, "Telegram"));
      if (e.telegram.conectado) {
        bloque.append(h("p", {}, `Conectado${e.bot ? ` con @${e.bot}` : ""}.`),
          e.telegram.chat ? h("p", { class: "muted small" }, "Los avisos te llegan a ti.")
            : h("p", { class: "muted small" }, "Ahora abre tu bot en Telegram y escríbele cualquier cosa: así sabe que los avisos son para ti."));
      } else {
        const token = h("input", { type: "text", placeholder: "123456789:AA…", "aria-label": "Token de tu bot", autocomplete: "off" }) as HTMLInputElement;
        const conectar = h("button", { class: "btn btn-line", type: "button" }, "Conectar") as HTMLButtonElement;
        conectar.addEventListener("click", async () => {
          conectar.disabled = true;
          try { pintar(await app.api.flujo(proyectoId, "telegram", { token: token.value })); sonar("exito"); }
          catch (x) { aviso(mensajeError(x, "No se pudo conectar.")); conectar.disabled = false; }
        });
        bloque.append(h("ol", { class: "flujo-pasos-tg" },
          h("li", {}, "En Telegram, abre ", h("strong", {}, "@BotFather"), " y escribe /newbot."),
          h("li", {}, "Ponle un nombre. Te dará un ", h("strong", {}, "token"), " (una línea larga con dos puntos)."),
          h("li", {}, "Pégalo aquí y pulsa Conectar.")), token, conectar);
      }
      panel.append(bloque);
    }

    // 4 - Probar en seco.
    const prueba = h("div", { class: "flujo-bloque" }, h("h3", {}, "Probar sin enviar nada"));
    const entradas: Record<string, HTMLInputElement | HTMLTextAreaElement> = {};
    const campos = def.disparador?.tipo === "formulario" || def.disparador?.tipo === "webhook"
      ? (def.disparador.campos?.length ? def.disparador.campos : [{ nombre: "correo", tipo: "email" }, { nombre: "mensaje", tipo: "texto" }])
      : def.disparador?.tipo === "telegram" ? [{ nombre: "texto", tipo: "texto" }] : [];
    for (const c of campos) {
      const el = (c.tipo === "texto" ? h("textarea", { rows: "2" }) : h("input", { type: c.tipo === "email" ? "email" : "text" })) as HTMLInputElement;
      el.setAttribute("aria-label", c.nombre);
      el.placeholder = c.nombre === "correo" ? "cliente@ejemplo.es" : c.nombre === "mensaje" || c.nombre === "texto" ? "¿Abrís el domingo?" : c.nombre;
      entradas[c.nombre] = el;
      prueba.append(h("label", { class: "flujo-campo" }, h("span", {}, c.nombre), el));
    }
    const probar = h("button", { class: "btn btn-line", type: "button" }, "Probar ahora") as HTMLButtonElement;
    const salida = h("div", { class: "flujo-salida" });
    probar.addEventListener("click", async () => {
      probar.disabled = true;
      probar.textContent = "Probando…";
      try {
        const disp: Record<string, string> = {};
        for (const [k, el] of Object.entries(entradas)) disp[k] = el.value;
        salida.replaceChildren(resultadoPrueba(await app.api.probarFlujo(proyectoId, disp)));
        void app.api.flujo(proyectoId, "estado").then((x) => historial.replaceWith(historial = pintarHistorial(x))).catch(() => undefined);
      } catch (x) { aviso(mensajeError(x, "No se pudo probar.")); }
      probar.disabled = false;
      probar.textContent = "Probar ahora";
    });
    prueba.append(h("p", { class: "muted small" }, "Lo hace todo de verdad salvo enviar: verás qué correo o mensaje habría salido."), probar, salida);
    panel.append(prueba);

    // 5 - Historial.
    let historial = pintarHistorial(e);
    panel.append(historial);
  }

  function pintarHistorial(e: EstadoFlujo): HTMLElement {
    const lista = h("ol", { class: "flujo-historial" });
    for (const x of e.ejecuciones.slice(0, 10)) {
      lista.append(h("li", { class: x.ok ? "ok" : "mal" },
        h("span", { class: "tag" }, new Date(x.inicio).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })),
        h("span", {}, ` ${ORIGEN[x.origen] ?? x.origen}${x.seco ? " (prueba)" : ""} · ${x.ok ? "bien" : "falló"}`),
        x.error ? h("small", { class: "status err" }, x.error.slice(0, 160)) : ""));
    }
    return h("div", { class: "flujo-bloque" }, h("h3", {}, "Historial"),
      e.ejecuciones.length ? lista : h("p", { class: "muted small" }, "Todavía no se ha puesto en marcha."));
  }

  void (async () => {
    try {
      const [estado, d] = await Promise.all([app.api.flujo(proyectoId, "estado"), fetch(await app.api.url(rutaFlujo)).then((x) => x.json()).catch(() => ({}))]);
      def = d;
      pintar(estado);
    } catch (e) {
      panel.replaceChildren(h("p", { class: "status err" }, mensajeError(e, "No se pudo abrir la automatización.")));
    }
  })();
  return panel;
}

function botonCopiar(texto: string, valor: string): HTMLButtonElement {
  const b = h("button", { class: "chip", type: "button" }, texto) as HTMLButtonElement;
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(valor); b.textContent = "Copiado"; setTimeout(() => { b.textContent = texto; }, 1500); }
    catch { aviso("No se pudo copiar: mantén pulsado para seleccionarlo."); }
  });
  return b;
}

function resultadoPrueba(r: PruebaFlujo): HTMLElement {
  const caja = h("div", { class: "flujo-prueba" },
    h("p", { class: r.ok ? "status" : "status err" }, r.ok ? (r.parado ? `Se paró a propósito: ${r.parado}.` : "Ha ido bien.") : `Ha fallado: ${r.error ?? ""}`));
  for (const s of r.simulados) {
    const q = s.que as Record<string, string>;
    if (s.tipo === "correo") caja.append(h("div", { class: "flujo-envio" }, h("small", { class: "tag" }, `Correo a ${q.para}`), h("strong", {}, q.asunto ?? ""), h("p", {}, q.texto ?? "")));
    else if (s.tipo === "telegram") caja.append(h("div", { class: "flujo-envio" }, h("small", { class: "tag" }, "Telegram"), h("p", {}, q.texto ?? "")));
    else caja.append(h("div", { class: "flujo-envio" }, h("small", { class: "tag" }, s.tipo), h("p", {}, JSON.stringify(s.que).slice(0, 300))));
  }
  if (r.usos_ia) caja.append(h("p", { class: "muted small" }, `Usó la IA ${r.usos_ia} ${r.usos_ia === 1 ? "vez" : "veces"} (las pruebas no gastan).`));
  return caja;
}
