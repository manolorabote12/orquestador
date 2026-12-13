// Chispa, compañera de todo el camino (13 dic, «tipo Muse»): siempre a mano en una burbuja flotante, se adelanta con
// el siguiente paso (sin gastar IA: reglas sobre tus encargos y creaciones) y, si le hablas, contesta con tu contexto y
// propone acciones que haces con un toque. Nunca cobra ni publica sola: lo que cuesta tuercas pide confirmación con el
// precio a la vista y se hace con las llamadas de siempre.

import type { App, Vista } from "./main";
import type { AccionChispa } from "./api/comunidad";
import type { Trabajo } from "./api/juegos";
import { aviso, h, imagenChispa, type Pose } from "./ui";

type Mensaje = { de: "yo" | "chispa"; texto: string };

interface Sugerencia { texto: string; pose: Pose; accion?: AccionChispa }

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
    const l = (JSON.parse(localStorage.getItem(VISTOS) ?? "[]") as string[]).slice(-60);
    l.push(clave);
    localStorage.setItem(VISTOS, JSON.stringify(l));
  } catch { /* sin almacenamiento: se repetirá alguna vez */ }
}

/** El siguiente paso, sin IA: lo último que ha pasado con tus encargos. */
function siguientePaso(trabajos: Trabajo[]): (Sugerencia & { clave: string }) | null {
  const t = trabajos[0];
  if (!t) {
    return { clave: "bienvenida", pose: "hola", texto: "¡Hola! Soy Chispa. Dime qué te apetece crear y te llevo de la idea a tenerlo publicado.",
      accion: { tipo: "ir", vista: "taller", etiqueta: "Empezar a crear" } };
  }
  const nombre = t.titulo ? `«${t.titulo}»` : "tu encargo";
  if (t.status === "running" || t.status === "queued") {
    return { clave: `marcha-${t.id}`, pose: "trabajando", texto: `Estoy con ${nombre}. Puedes verlo crecer en directo e ir jugándolo.`,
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

export function montarChispaGuia(app: App, vistaActual: () => Vista): HTMLElement {
  const historial: Mensaje[] = [];
  const boton = h("button", { class: "chispa-flota", type: "button", "aria-label": "Hablar con Chispa" }, imagenChispa("hola", "chispa-flota-img")) as HTMLButtonElement;
  const globo = h("div", { class: "chispa-globo", hidden: true, role: "status" });
  const hilo = h("div", { class: "chispa-hilo", "aria-live": "polite" });
  const campo = h("input", { type: "text", class: "input", maxlength: "1200", placeholder: "Escríbele a Chispa…", "aria-label": "Mensaje para Chispa" }) as HTMLInputElement;
  const enviar = h("button", { class: "btn btn-brass", type: "button" }, "Enviar") as HTMLButtonElement;
  const cerrar = h("button", { class: "linkish", type: "button", "aria-label": "Cerrar" }, "Cerrar");
  const atajos = h("div", { class: "chips chispa-atajos" });
  for (const q of ["¿Qué hago ahora?", "Quiero crear un juego", "¿Cómo lo subo a Google Play?", "¿Cómo gano dinero con esto?"]) {
    atajos.append(h("button", { class: "chip", type: "button", onclick: () => void preguntar(q) }, q));
  }
  const panel = h("section", { class: "chispa-panel sheet", hidden: true, role: "dialog", "aria-label": "Chispa" },
    h("div", { class: "sheet-head" }, h("h2", {}, "Chispa"), cerrar),
    h("p", { class: "muted small" }, "Te acompaño en todo: crear, cambiar, publicar y ganar dinero. Lo que cueste tuercas te lo enseño antes."),
    hilo, atajos, h("div", { class: "btn-row" }, campo, enviar));
  const raiz = h("div", { class: "chispa-guia" }, globo, panel, boton);

  const burbuja = (m: Mensaje) => h("p", { class: `ayuda-msg ${m.de}` }, m.texto);

  async function hacer(a: AccionChispa, btn: HTMLButtonElement): Promise<void> {
    if (a.tipo === "ir") {
      panel.hidden = true;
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
    // Lo que cuesta tuercas: confirmación con el precio a la vista.
    const precios = await app.api.precios().catch(() => ({} as Record<string, number>));
    const coste = a.tipo === "completar" ? (precios.game_completar ?? 630) : (precios.game_cambio_libre ?? 150);
    const que = a.tipo === "completar" ? "Hacer el juego completo" : `Pedir el cambio: «${(a.instruccion ?? "").slice(0, 120)}»`;
    const caja = h("div", { class: "chispa-confirma" },
      h("p", { class: "small" }, `${que}. Cuesta ${coste} tuercas (tienes ${app.tuercas}). Si sale mal, te las devuelvo.`));
    const si = h("button", { class: "btn btn-brass", type: "button", disabled: app.tuercas < coste }, app.tuercas < coste ? `Te faltan ${coste - app.tuercas}` : `Sí, hazlo · ${coste}`) as HTMLButtonElement;
    const no = h("button", { class: "btn btn-line", type: "button", onclick: () => caja.remove() }, "Ahora no");
    caja.append(h("div", { class: "btn-row" }, si, no));
    btn.replaceWith(caja);
    si.addEventListener("click", async () => {
      si.disabled = true;
      try {
        const r = a.tipo === "completar" ? await app.api.completarJuego(a.proyecto!) : await app.api.cambiarCreacion(a.proyecto!, a.instruccion!);
        app.ponerTuercas(r.credits);
        caja.replaceChildren(h("p", { class: "small" }, "¡En marcha! Te aviso cuando esté."));
        historial.push({ de: "chispa", texto: `He puesto en marcha: ${que}.` });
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
    const pensando = burbuja({ de: "chispa", texto: "…" });
    hilo.append(pensando);
    try {
      const r = await app.api.ayuda(q, historial, vistaActual());
      historial.push({ de: "yo", texto: q }, { de: "chispa", texto: r.respuesta });
      pensando.textContent = r.respuesta;
      pintarAcciones(r.acciones ?? []);
      if (r.a_soporte) hilo.append(h("p", { class: "muted small" }, "Esto lo mira una persona: en Cuenta → Ayuda → «Escribir a soporte». Te contestamos en menos de 24 horas."));
    } catch (e) {
      pensando.textContent = e instanceof Error ? e.message : "Ahora no puedo contestar.";
    } finally {
      enviar.disabled = false;
      hilo.scrollTop = hilo.scrollHeight;
    }
  }

  abrirPanel = (pregunta?: string) => {
    panel.hidden = false;
    globo.hidden = true;
    if (!hilo.childElementCount) hilo.append(burbuja({ de: "chispa", texto: "¡Aquí estoy! ¿Qué hacemos?" }));
    if (pregunta) void preguntar(pregunta);
    else campo.focus();
  };
  boton.addEventListener("click", () => (panel.hidden ? abrirPanel() : (panel.hidden = true)));
  cerrar.addEventListener("click", () => { panel.hidden = true; });
  enviar.addEventListener("click", () => void preguntar(campo.value));
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") void preguntar(campo.value); });

  // Se adelanta: cada minuto mira tus encargos y, si hay novedad, te lo dice una vez en el globo.
  async function mirar(): Promise<void> {
    if (!panel.hidden) return;
    try {
      const s = siguientePaso(await app.api.trabajos());
      if (!s || yaVisto(s.clave)) return;
      marcarVisto(s.clave);
      const img = boton.querySelector("img");
      if (img) img.src = `mascota/${s.pose}.webp`;
      globo.replaceChildren(h("p", {}, s.texto));
      if (s.accion) {
        const b = h("button", { class: "btn btn-brass", type: "button" }, s.accion.etiqueta) as HTMLButtonElement;
        b.addEventListener("click", () => { globo.hidden = true; void hacer(s.accion!, b); });
        globo.append(h("div", { class: "btn-row" }, b, h("button", { class: "linkish", type: "button", onclick: () => { globo.hidden = true; } }, "Luego")));
      }
      globo.hidden = false;
    } catch { /* sin conexión: lo intenta en el siguiente minuto */ }
  }
  setTimeout(() => void mirar(), 2500);
  setInterval(() => void mirar(), 60000);
  return raiz;
}
