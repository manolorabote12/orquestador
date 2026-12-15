// Chispa, compañera de todo el camino (13 dic, «tipo Muse»): siempre a mano en una burbuja flotante.
// - Se adelanta (sin gastar IA): vigila TODOS tus encargos y te avisa al momento cuando algo termina o falla (también
//   con un aviso del móvil si la app está en segundo plano), te da el consejo de cada pantalla la primera vez y te
//   recuerda el siguiente paso de tu misión.
// - Recuerda: la conversación sigue en cualquier móvil, sabe lo que le has contado que te importa y lleva tu «misión»
//   (un objetivo grande partido en pasos, p. ej. «súbelo a Google Play y consígueme probadores»). Lo puedes borrar todo.
// - Actúa contigo: propone acciones de un toque. Nunca cobra ni publica sola: lo que cuesta tuercas pide confirmación con
//   el precio a la vista y se hace con las llamadas de siempre.

import type { App, Vista } from "./main";
import type { AccionChispa, MisionChispa } from "./api/comunidad";
import type { Trabajo } from "./api/juegos";
import { avisarJuegoListo, recordarLanzamiento, vibrar } from "./comodidad";
import { fecha, lanzamientosEnMarcha, pendiente } from "./plan-lanzamiento";
import { abrirSeccion, type PestanaJuego } from "./vistas/juegos";
import { aviso, h, imagenChispa, type Pose } from "./ui";

type Mensaje = { de: "yo" | "chispa"; texto: string };

interface Sugerencia { texto: string; pose: Pose; accion?: AccionChispa; pregunta?: string }

let abrirPanel: (pregunta?: string) => void = () => undefined;

/** Abre el panel de Chispa desde cualquier sitio (p. ej. Cuenta → Ayuda). */
export function abrirChispa(pregunta?: string): void {
  abrirPanel(pregunta);
}

const VISTOS = "orq-chispa-vistos";

function yaVisto(clave: string): boolean {
  try {
    return (JSON.parse(localStorage.getItem(VISTOS) ?? "[]") as string[]).includes(clave);
  } catch {
    return false;
  }
}

function marcarVisto(clave: string): void {
  try {
    const l = (JSON.parse(localStorage.getItem(VISTOS) ?? "[]") as string[]).slice(-80);
    l.push(clave);
    localStorage.setItem(VISTOS, JSON.stringify(l));
  } catch { /* sin almacenamiento: se repetirá alguna vez */ }
}

/** Nombre corto de lo que se encargó, para los avisos. */
function queEs(t: Trabajo): string {
  const m = t.modo ?? t.kind;
  const nombres: Record<string, string> = { web: "web", app: "app", flujo: "automatización", cancion: "canción", video: "vídeo",
    podcast: "pódcast", libro: "cuento", comic: "cómic", obra: "obra", arte: "lámina" };
  return nombres[m] ?? "juego";
}

/** El siguiente paso, sin IA: lo último que ha pasado con tus encargos. */
export function siguientePaso(trabajos: Trabajo[]): (Sugerencia & { clave: string }) | null {
  const t = trabajos[0];
  if (!t) {
    return { clave: "bienvenida", pose: "hola", texto: "¡Hola! Soy Chispa. Te acompaño de la idea a tenerlo publicado y dando dinero. ¿Qué creamos?",
      accion: { tipo: "ir", vista: "taller", etiqueta: "Empezar a crear" } };
  }
  const nombre = t.titulo ? `«${t.titulo}»` : "tu encargo";
  if (t.status === "running" || t.status === "queued") {
    return { clave: `marcha-${t.id}`, pose: "trabajando", texto: `Estoy con ${nombre}. Te aviso en cuanto esté; mientras, puedes verlo crecer en directo.`,
      accion: { tipo: "ir", vista: "taller", etiqueta: "Verlo en directo" } };
  }
  if (t.status === "failed") {
    return { clave: `fallo-${t.id}`, pose: "triste",
      texto: `${nombre} no salió bien${t.refunded || !t.coste ? " y ya tienes tus tuercas de vuelta" : ""}. ¿Lo intentamos de otra manera?`,
      accion: { tipo: "ir", vista: "taller", etiqueta: "Probar otra vez" } };
  }
  if (t.status === "done" && t.project_id) {
    const r = (t.result ?? {}) as Record<string, unknown>;
    if (t.modo === "libre" && r.rapido) {
      return { clave: `rapido-${t.id}`, pose: "celebrando", texto: `¡${nombre} ya se puede jugar! Si te gusta, el siguiente paso es el juego completo: el que se publica y da dinero.`,
        accion: { tipo: "ir", vista: "juegos", proyecto: t.project_id, etiqueta: "Jugarlo y seguir" } };
    }
    return { clave: `hecho-${t.id}`, pose: "celebrando", texto: `¡${nombre} está listo! Ábrelo: ahí puedes cambiar lo que quieras y llevarlo a Google Play.`,
      accion: { tipo: "ir", vista: "juegos", proyecto: t.project_id, etiqueta: "Abrirlo" } };
  }
  return null;
}

const OBJETIVOS_LZ = ["Presentarlo", "Enseñar cómo se juega", "Retar", "Contar cómo lo hiciste", "Momento épico", "Pedir opinión", "Lanzamiento"];
/** El lanzamiento con un día pendiente (el más atrasado primero). */
function lanzamientoHoy(): { id: string; titulo: string; dia: number; objetivo: string; clave: string } | null {
  const hoy = new Date();
  const todos = lanzamientosEnMarcha().map(({ id, p }) => ({ id, p, dia: pendiente(p, hoy) })).filter((x) => x.dia !== null);
  if (!todos.length) return null;
  todos.sort((a, b) => (a.dia ?? 0) - (b.dia ?? 0));
  const x = todos[0];
  const dia = x.dia as number;
  return { id: x.id, titulo: x.p.titulo, dia, objetivo: OBJETIVOS_LZ[dia - 1] ?? "Publicar", clave: `lz7-${x.id}-${fecha(hoy)}-${dia}` };
}

/** El consejo de cada pantalla, la primera vez que entras. */
const CONSEJOS: Partial<Record<Vista, Sugerencia>> = {
  galeria: { pose: "hola", texto: "Aquí juegas lo que crea la comunidad. Si algo te inspira, «Haz uno como este» te deja la idea escrita." },
  juegos: { pose: "trabajando", texto: "Tu estudio: abre cualquier creación para cambiarla con palabras, volver a una versión anterior o publicarla." },
  lanzadera: { pose: "hola", texto: "Google Play pide 12 probadores durante 14 días. Aquí os probáis los juegos entre creadores: tú pruebas y te prueban.",
    pregunta: "¿Cómo consigo mis 12 probadores?" },
  tuercas: { pose: "hola", texto: "Siempre ves el precio antes de pagar, y si algo sale mal te devuelvo todas las tuercas. Los planes se cancelan cuando quieras." },
  cuenta: { pose: "hola", texto: "Si algo no cuadra, pregúntame a mí primero; y si hace falta una persona, te contestan en menos de 24 horas." },
};

/** Reconocimiento de voz del navegador (si lo hay): para hablarle a Chispa en vez de escribir. */
type Reconocedor = { lang: string; interimResults: boolean; start(): void; stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
function crearReconocedor(): Reconocedor | null {
  const w = window as unknown as Record<string, unknown>;
  const C = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Reconocedor) | undefined;
  if (!C) return null;
  try {
    const r = new C();
    r.lang = "es-ES";
    r.interimResults = false;
    return r;
  } catch {
    return null;
  }
}

export function montarChispaGuia(app: App, vistaActual: () => Vista): HTMLElement {
  const historial: Mensaje[] = [];
  let mision: MisionChispa | null = null;
  let memoriaCargada = false;
  let notas: string[] = [];
  const boton = h("button", { class: "chispa-flota", type: "button", "aria-label": "Hablar con Chispa" }, imagenChispa("hola", "chispa-flota-img")) as HTMLButtonElement;
  const punto = h("span", { class: "chispa-punto", hidden: true, "aria-hidden": "true" });
  boton.append(punto);
  const globo = h("div", { class: "chispa-globo", hidden: true, role: "status" });
  const cajaMision = h("div", { class: "chispa-mision", hidden: true });
  const hilo = h("div", { class: "chispa-hilo", "aria-live": "polite" });
  const campo = h("input", { type: "text", class: "input", maxlength: "1200", placeholder: "Escríbele a Chispa…", "aria-label": "Mensaje para Chispa" }) as HTMLInputElement;
  const enviar = h("button", { class: "btn btn-brass", type: "button" }, "Enviar") as HTMLButtonElement;
  const cerrar = h("button", { class: "linkish", type: "button", "aria-label": "Cerrar" }, "Cerrar");
  const atajos = h("div", { class: "chips chispa-atajos" });
  for (const q of ["¿Qué hago ahora?", "Quiero crear un juego", "Súbelo a Google Play y consígueme probadores", "¿Cómo gano dinero con esto?"]) {
    atajos.append(h("button", { class: "chip", type: "button", onclick: () => void preguntar(q) }, q));
  }
  const reconocedor = crearReconocedor();
  const micro = reconocedor ? h("button", { class: "btn btn-line chispa-micro", type: "button", "aria-label": "Hablarle a Chispa" }, "🎙") as HTMLButtonElement : null;
  const olvidar = h("button", { class: "linkish small", type: "button" }, "Olvidar lo que sabes de mí") as HTMLButtonElement;
  const recuerdos = h("details", { class: "chispa-recuerdos" }, h("summary", { class: "small muted" }, "Lo que Chispa recuerda de ti"));
  const panel = h("section", { class: "chispa-panel sheet", hidden: true, role: "dialog", "aria-label": "Chispa" },
    h("div", { class: "sheet-head" }, h("h2", {}, "Chispa"), cerrar),
    cajaMision, hilo, atajos, h("div", { class: "btn-row chispa-escribir" }, campo, ...(micro ? [micro] : []), enviar), recuerdos);
  const raiz = h("div", { class: "chispa-guia" }, globo, panel, boton);

  const burbuja = (m: Mensaje) => h("p", { class: `ayuda-msg ${m.de}` }, m.texto);

  // ------------------------------------------------------------ misión
  function pintarMision(): void {
    cajaMision.replaceChildren();
    cajaMision.hidden = !mision;
    if (!mision) return;
    const m = mision;
    const hechos = m.pasos.filter((p) => p.hecho).length;
    const siguiente = m.pasos.findIndex((p) => !p.hecho);
    const lista = h("ol", { class: "chispa-pasos" });
    m.pasos.forEach((p, i) => {
      const caja = h("input", { type: "checkbox", "aria-label": p.texto }) as HTMLInputElement;
      caja.checked = p.hecho;
      caja.addEventListener("change", async () => {
        caja.disabled = true;
        try {
          mision = await app.api.chispaPaso(i, caja.checked);
          if (!mision) { aviso("¡Misión cumplida!"); vibrar("exito"); }
          pintarMision();
        } catch (e) {
          caja.checked = !caja.checked;
          caja.disabled = false;
          aviso(e instanceof Error ? e.message : "No se pudo guardar.");
        }
      });
      const li = h("li", { class: `${p.hecho ? "hecho" : ""} ${i === siguiente ? "ahora" : ""}`.trim() }, h("label", {}, caja, h("span", {}, p.texto)));
      if (i === siguiente) li.append(h("button", { class: "linkish small", type: "button", onclick: () => void preguntar(`Ayúdame con este paso: ${p.texto}`) }, "Hagámoslo"));
      lista.append(li);
    });
    cajaMision.append(
      h("div", { class: "chispa-mision-cab" }, h("strong", {}, m.titulo), h("span", { class: "small muted" }, `${hechos} de ${m.pasos.length}`)),
      h("div", { class: "chispa-barra", role: "progressbar", "aria-label": "Progreso de la misión", "aria-valuemin": "0",
        "aria-valuemax": String(m.pasos.length), "aria-valuenow": String(hechos) },
        h("i", { style: `width:${Math.round((hechos / m.pasos.length) * 100)}%` })),
      lista);
  }

  function pintarRecuerdos(nuevas: string[]): void {
    notas = nuevas;
    recuerdos.querySelectorAll(":scope > :not(summary)").forEach((n) => n.remove());
    if (!notas.length) recuerdos.append(h("p", { class: "small muted" }, "Todavía nada. Cuéntame tus metas y me acordaré para ayudarte mejor."));
    else recuerdos.append(h("ul", { class: "small" }, ...notas.map((n) => h("li", {}, n))));
    recuerdos.append(olvidar);
  }

  olvidar.addEventListener("click", async () => {
    if (olvidar.dataset.seguro !== "1") {
      olvidar.dataset.seguro = "1";
      olvidar.textContent = "Toca otra vez para borrarlo todo (conversación, misión y notas)";
      return;
    }
    olvidar.disabled = true;
    try {
      await app.api.chispaOlvidar();
      historial.length = 0;
      mision = null;
      hilo.replaceChildren(burbuja({ de: "chispa", texto: "Listo, lo he olvidado todo. Empezamos de cero cuando quieras." }));
      pintarMision();
      pintarRecuerdos([]);
    } catch (e) {
      aviso(e instanceof Error ? e.message : "No se pudo borrar ahora.");
    } finally {
      olvidar.disabled = false;
      olvidar.dataset.seguro = "";
      olvidar.textContent = "Olvidar lo que sabes de mí";
    }
  });

  async function cargarMemoria(): Promise<void> {
    if (memoriaCargada) return;
    memoriaCargada = true;
    try {
      const m = await app.api.chispaMemoria();
      mision = m.mision;
      pintarMision();
      pintarRecuerdos(m.notas);
      if (m.charla.length && historial.length === 0) {
        hilo.replaceChildren(...m.charla.slice(-12).map(burbuja));
        historial.push(...m.charla.slice(-12));
        atajos.hidden = true;
      }
      hilo.scrollTop = hilo.scrollHeight;
    } catch {
      memoriaCargada = false;
      pintarRecuerdos([]);
    }
  }

  // ------------------------------------------------------------ acciones
  async function hacer(a: AccionChispa, btn: HTMLButtonElement): Promise<void> {
    if (a.tipo === "ir") {
      panel.hidden = true;
      if (a.pestana) abrirSeccion(a.pestana as PestanaJuego, a.seccion ?? "");
      app.ir(a.vista as Vista, a.proyecto);
      return;
    }
    if (a.tipo === "crear") {
      try { localStorage.setItem("orq-crear", a.formato ?? "juego"); localStorage.setItem("orq-idea", a.idea ?? ""); } catch { /* sin almacenamiento */ }
      panel.hidden = true;
      app.ir("taller");
      aviso("Te dejo la idea escrita: revísala y pulsa crear cuando quieras.");
      return;
    }
    if (a.tipo === "probadores") {
      // Abrir la campaña de la Lanzadera: pide el enlace del Grupo de Google (lo exige Google para la prueba cerrada).
      const grupo = h("input", { type: "url", class: "input", maxlength: "120", placeholder: "https://groups.google.com/g/tu-grupo",
        "aria-label": "Enlace de tu Grupo de Google" }) as HTMLInputElement;
      const abrir = h("button", { class: "btn btn-brass", type: "button" }, "Abrir la campaña") as HTMLButtonElement;
      const caja = h("div", { class: "chispa-confirma" },
        h("p", { class: "small" }, "Pega el enlace de tu Grupo de Google (el que añadiste como probadores en la prueba cerrada de Play). Es gratis."),
        grupo, h("div", { class: "btn-row" }, abrir, h("button", { class: "btn btn-line", type: "button", onclick: () => { panel.hidden = true; app.ir("lanzadera"); } }, "¿Cómo lo creo?")));
      btn.replaceWith(caja);
      abrir.addEventListener("click", async () => {
        if (!/^https:\/\/groups\.google\.com\//.test(grupo.value.trim())) { aviso("El enlace empieza por https://groups.google.com/"); return; }
        abrir.disabled = true;
        try {
          await app.api.lzAbrir(a.proyecto!, grupo.value.trim(), "");
          caja.replaceChildren(h("p", { class: "small" }, "¡Campaña abierta! Cuando 12 personas lo prueben 14 días, Google te deja publicar. Te voy contando."));
          historial.push({ de: "chispa", texto: "He abierto la campaña de probadores en la Lanzadera." });
        } catch (e) {
          abrir.disabled = false;
          aviso(e instanceof Error ? e.message : "No se pudo abrir ahora.");
        }
      });
      return;
    }
    // Lo que cuesta tuercas: confirmación con el precio a la vista.
    const precios = await app.api.precios().catch(() => ({} as Record<string, number>));
    // Completar: una prueba rápida de juego o la primera versión de una web o app (cada una con su precio).
    const formatoP = a.tipo === "completar" || a.tipo === "cambiar" ? (await app.api.proyecto(a.proyecto!).catch(() => null))?.files?.formato : undefined;
    const webApp = formatoP === "web" || formatoP === "app";
    const coste = a.tipo === "completar" ? (formatoP === "web" || formatoP === "app"
        ? (precios[`creacion_${formatoP}_completar`] ?? (formatoP === "web" ? 250 : 250)) : (precios.game_completar ?? 630))
      : a.tipo === "marketing" ? await app.api.precioMarketing().catch(() => 0)
      : a.pequeno ? (webApp ? (precios.creacion_retoque ?? 30) : (precios.game_retoque_libre ?? 40))
      : webApp ? (precios.creacion_cambio ?? 150)
      : formatoP ? (precios[`creacion_${formatoP}`] ?? 150) : (precios.game_cambio_libre ?? 150);
    if (!coste) { panel.hidden = true; app.ir("juegos", a.proyecto); return; }
    const que = a.tipo === "completar" ? (formatoP === "web" || formatoP === "app" ? "Hacer la versión completa" : "Hacer el juego completo")
      : a.tipo === "marketing" ? "Preparar el kit de lanzamiento: plan de 14 días para redes, clips, carrusel e historias"
      : `${a.pequeno ? "Retoque rápido" : "Pedir el cambio"}: «${(a.instruccion ?? "").slice(0, 120)}»`;
    const caja = h("div", { class: "chispa-confirma" },
      h("p", { class: "small" }, `${que}. Cuesta ${coste} tuercas (tienes ${app.tuercas}). Si sale mal, te las devuelvo.`));
    const si = h("button", { class: "btn btn-brass", type: "button", disabled: app.tuercas < coste }, app.tuercas < coste ? `Te faltan ${coste - app.tuercas}` : `Sí, hazlo · ${coste}`) as HTMLButtonElement;
    const no = h("button", { class: "btn btn-line", type: "button", onclick: () => caja.remove() }, "Ahora no");
    caja.append(h("div", { class: "btn-row" }, si, no));
    btn.replaceWith(caja);
    si.addEventListener("click", async () => {
      si.disabled = true;
      try {
        const r = a.tipo === "completar" ? (formatoP === "web" || formatoP === "app" ? await app.api.completarCreacion(a.proyecto!) : await app.api.completarJuego(a.proyecto!))
          : a.tipo === "marketing" ? await app.api.marketing(a.proyecto!) : await app.api.cambiarCreacion(a.proyecto!, a.instruccion!, a.pequeno === "1");
        app.ponerTuercas(r.credits);
        caja.replaceChildren(h("p", { class: "small" }, "¡En marcha! Te aviso en cuanto esté, aunque cambies de pantalla."));
        historial.push({ de: "chispa", texto: `He puesto en marcha: ${que}.` });
        void vigilar();
      } catch (e) {
        si.disabled = false;
        aviso(e instanceof Error ? e.message : "No se pudo hacer ahora.");
      }
    });
  }

  function pintarAcciones(acciones: AccionChispa[]): void {
    if (!acciones.length) return;
    const fila = h("div", { class: "chispa-acciones" });
    for (const a of acciones) {
      const b = h("button", { class: "btn btn-line", type: "button" }, a.etiqueta) as HTMLButtonElement;
      b.addEventListener("click", () => void hacer(a, b));
      fila.append(b);
    }
    hilo.append(fila);
  }

  async function preguntar(q: string): Promise<void> {
    q = q.trim();
    if (q.length < 2 || enviar.disabled) return;
    abrirPanel();
    campo.value = "";
    enviar.disabled = true;
    atajos.hidden = true;
    hilo.append(burbuja({ de: "yo", texto: q }));
    const pensando = h("p", { class: "ayuda-msg chispa pensando", "aria-label": "Chispa está pensando" }, h("i"), h("i"), h("i"));
    hilo.append(pensando);
    hilo.scrollTop = hilo.scrollHeight;
    try {
      const r = await app.api.ayuda(q, historial, vistaActual());
      historial.push({ de: "yo", texto: q }, { de: "chispa", texto: r.respuesta });
      pensando.className = "ayuda-msg chispa";
      pensando.removeAttribute("aria-label");
      pensando.textContent = r.respuesta;
      if (r.recordado?.length) {
        hilo.append(h("p", { class: "chispa-apunte" }, `Me lo apunto: ${r.recordado.join(" · ")}`));
        pintarRecuerdos([...notas, ...r.recordado]);
      }
      if (r.mision !== undefined) {
        const nueva = !!r.mision && r.mision.titulo !== mision?.titulo;
        mision = r.mision;
        pintarMision();
        if (nueva) vibrar("suave");
      }
      pintarAcciones(r.acciones ?? []);
      if (r.a_soporte) hilo.append(h("p", { class: "muted small" }, "Esto lo mira una persona: en Cuenta → Ayuda → «Escribir a soporte». Te contestamos en menos de 24 horas."));
    } catch (e) {
      pensando.className = "ayuda-msg chispa";
      pensando.textContent = e instanceof Error ? e.message : "Ahora no puedo contestar.";
    } finally {
      enviar.disabled = false;
      hilo.scrollTop = hilo.scrollHeight;
    }
  }

  abrirPanel = (pregunta?: string) => {
    panel.hidden = false;
    globo.hidden = true;
    punto.hidden = true;
    if (!hilo.childElementCount) hilo.append(burbuja({ de: "chispa", texto: "¡Aquí estoy! ¿Qué hacemos?" }));
    void cargarMemoria();
    if (pregunta) void preguntar(pregunta);
    else campo.focus();
  };
  boton.addEventListener("click", () => (panel.hidden ? abrirPanel() : (panel.hidden = true)));
  cerrar.addEventListener("click", () => { panel.hidden = true; });
  enviar.addEventListener("click", () => void preguntar(campo.value));
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") void preguntar(campo.value); });
  if (micro && reconocedor) {
    let oyendo = false;
    reconocedor.onresult = (e) => {
      const texto = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
      if (texto) void preguntar(texto);
    };
    reconocedor.onend = reconocedor.onerror = () => { oyendo = false; micro.classList.remove("oyendo"); };
    micro.addEventListener("click", () => {
      if (oyendo) { reconocedor.stop(); return; }
      try { reconocedor.start(); oyendo = true; micro.classList.add("oyendo"); } catch { aviso("No puedo oírte ahora: escríbemelo."); }
    });
  }

  // ------------------------------------------------------------ globo (se adelanta)
  let cierreGlobo = 0;
  function decir(s: Sugerencia, duracion = 16000): void {
    const img = boton.querySelector("img");
    if (img) img.src = `mascota/${s.pose}.webp`;
    const quitar = h("button", { class: "chispa-globo-x", type: "button", "aria-label": "Cerrar", onclick: () => { globo.hidden = true; } }, "×");
    globo.replaceChildren(quitar, h("p", {}, s.texto));
    if (s.pregunta) {
      globo.append(h("button", { class: "btn btn-brass", type: "button", onclick: () => void preguntar(s.pregunta!) }, s.accion?.etiqueta ?? "Cuéntame"));
    } else if (s.accion) {
      const b = h("button", { class: "btn btn-brass", type: "button" }, s.accion.etiqueta) as HTMLButtonElement;
      b.addEventListener("click", () => { globo.hidden = true; void hacer(s.accion!, b); });
      globo.append(b);
    }
    globo.hidden = false;
    punto.hidden = true;
    clearTimeout(cierreGlobo);
    // Se retira solo para no tapar la pantalla; queda un punto en Chispa por si quieres verlo luego.
    cierreGlobo = window.setTimeout(() => {
      if (globo.hidden || globo.matches(":hover, :focus-within")) return;
      globo.hidden = true;
      punto.hidden = false;
    }, duracion);
  }

  // Vigila todos tus encargos: avisa en cuanto uno termina o falla (aunque lo pidieras desde Chispa o en otra pantalla).
  const estados = new Map<string, string>();
  let primeraVez = true;
  let pausa = 60000;
  async function vigilar(): Promise<void> {
    let trabajos: Trabajo[];
    try { trabajos = await app.api.trabajos(); } catch { return; }
    pausa = trabajos.some((t) => t.status === "running" || t.status === "queued") ? 20000 : 60000;
    const eraPrimera = primeraVez;
    primeraVez = false;
    let novedad: Trabajo | null = null;
    for (const t of trabajos) {
      const antes = estados.get(t.id);
      estados.set(t.id, t.status);
      if (!eraPrimera && !novedad && (antes === "running" || antes === "queued") && (t.status === "done" || t.status === "failed")) novedad = t;
    }
    if (novedad) {
      const s = siguientePaso([novedad]);
      if (!s) return;
      marcarVisto(s.clave);
      vibrar(novedad.status === "done" ? "exito" : "error");
      if (novedad.status === "done") void avisarJuegoListo(novedad.titulo ?? "Tu creación", queEs(novedad));
      if (panel.hidden) decir(s, 30000);
      else { hilo.append(burbuja({ de: "chispa", texto: s.texto })); if (s.accion) pintarAcciones([s.accion]); hilo.scrollTop = hilo.scrollHeight; }
      return;
    }
    if (!panel.hidden || !globo.hidden) return;
    // Sin novedades: lo último que pasó (una vez) o, al entrar, el siguiente paso de tu misión.
    const s = siguientePaso(trabajos);
    if (s && !yaVisto(s.clave)) { marcarVisto(s.clave); decir(s); return; }
    if (!eraPrimera) return;
    // Lanzamiento de 7 días: el día que toca (una vez al día), y el aviso del móvil para la tarde.
    const lz = lanzamientoHoy();
    void recordarLanzamiento(lz ? { titulo: lz.titulo, dia: lz.dia, objetivo: lz.objetivo, hoy: true } : null);
    if (lz && !yaVisto(lz.clave)) {
      marcarVisto(lz.clave);
      decir({ pose: "cohete", texto: `Hoy toca el día ${lz.dia} del lanzamiento de «${lz.titulo}»: ${lz.objetivo.toLowerCase()}. Lo tienes listo para compartir en un toque.`,
        accion: { tipo: "ir", vista: "juegos", proyecto: lz.id, pestana: "compartir", seccion: "lanzamiento", etiqueta: "Compartirlo" } }, 25000);
      return;
    }
    try {
      const m = await app.api.chispaMemoria();
      mision = m.mision;
      const p = m.mision?.pasos.find((x) => !x.hecho);
      const clave = p ? `mision-${m.mision!.titulo}-${p.texto}` : "";
      if (p && !yaVisto(clave)) {
        marcarVisto(clave);
        decir({ pose: "hola", texto: `Siguiente paso de «${m.mision!.titulo}»: ${p.texto}.`, pregunta: `Ayúdame con este paso: ${p.texto}`,
          accion: { tipo: "ir", vista: vistaActual(), etiqueta: "Hagámoslo" } });
      }
    } catch { /* sin memoria: no pasa nada */ }
  }
  const bucle = async (): Promise<void> => { await vigilar(); setTimeout(() => void bucle(), pausa); };
  setTimeout(() => void bucle(), 2500);

  // El consejo de cada pantalla, la primera vez que entras.
  let ultimaVista = "";
  new MutationObserver(() => {
    const v = document.body.dataset.vista as Vista | undefined;
    if (!v || v === ultimaVista) return;
    ultimaVista = v;
    const c = CONSEJOS[v];
    if (c && panel.hidden && globo.hidden && !yaVisto(`vista-${v}`)) {
      marcarVisto(`vista-${v}`);
      setTimeout(() => { if (globo.hidden && panel.hidden) decir(c, 12000); }, 900);
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["data-vista"] });

  return raiz;
}
