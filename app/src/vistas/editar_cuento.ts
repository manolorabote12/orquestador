// Cambiar un cuento desde la app (7 dic): el texto de cada página, el título o el autor a mano (gratis; se vuelve a
// maquetar y a narrar) u otra ilustración con IA, con el mismo personaje, por pocas tuercas. Sale como versión nueva.
import type { App } from "../main";
import type { Ajuste, Proyecto } from "../api";
import { mensajeError } from "../errores";
import { aviso, h, svg, ICONOS } from "../ui";
import { sonar } from "../sonido";

interface Cuento { titulo: string; autor?: string; sinopsis?: string; paginas: { texto: string }[] }

const IDEAS_ILUSTRACION = ["Al atardecer", "Más alegre", "Con más detalle", "Más de cerca", "De noche con estrellas", "Con lluvia"];

export function panelEditarCuento(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel editar-libro editar-cuento", "aria-live": "polite" },
    h("h3", { class: "con-ico" }, h("img", { src: "objetos/obj_cambio.webp", alt: "" }), "Cambiar el cuento"));
  const estado = h("p", { class: "status", role: "status" });
  const cuerpo = h("div", { class: "editar-cuerpo" }, h("p", { class: "muted small" }, "Cargando el cuento…"));
  panel.append(cuerpo, estado);
  const ruta = p.files?.cuento_json;
  if (!ruta) {
    cuerpo.replaceChildren(h("p", { class: "muted small" }, "Este cuento es de antes de poder cambiarlo por partes. Usa «Pedir un cambio» para rehacerlo con lo que quieras."));
    return panel;
  }

  async function enviar(ajuste: Ajuste, boton: HTMLButtonElement, hecho: string): Promise<void> {
    boton.disabled = true;
    estado.className = "status";
    estado.textContent = "En la cola de la fábrica…";
    try {
      const r = await app.api.ajustar(p.id, ajuste);
      app.ponerTuercas(r.credits);
      const parar = app.api.seguir(r.job_id, (t) => {
        const ultimo = t.progress[t.progress.length - 1];
        if (ultimo) estado.textContent = ultimo.mensaje;
        if (t.status === "done") {
          parar();
          sonar("exito");
          estado.className = "status ok";
          estado.textContent = hecho;
          boton.disabled = false;
        } else if (t.status === "failed") {
          parar();
          estado.className = "status err";
          estado.textContent = "No ha salido bien." + (t.refunded ? " Te hemos devuelto las tuercas." : "");
          boton.disabled = false;
        }
      });
    } catch (e) {
      estado.className = "status err";
      estado.textContent = mensajeError(e, "No se pudo guardar el cambio.");
      boton.disabled = false;
    }
  }

  void (async () => {
    try {
      const res = await fetch(await app.api.url(ruta));
      if (!res.ok) throw new Error(String(res.status));
      pintar((await res.json()) as Cuento);
    } catch {
      cuerpo.replaceChildren(h("p", { class: "muted small" }, "No he podido abrir el cuento. Prueba otra vez más tarde."));
    }
  })();

  function pintar(c: Cuento): void {
    let precioImagen = 10;
    void app.api.precios().then((pr) => { if (pr.creacion_ajuste_imagen !== undefined) precioImagen = pr.creacion_ajuste_imagen; }).catch(() => undefined);
    const editados = new Map<number, string>();
    const titulo = h("input", { class: "input", type: "text", maxlength: "60", value: c.titulo, "aria-label": "Título" }) as HTMLInputElement;
    const autor = h("input", { class: "input", type: "text", maxlength: "60", value: c.autor ?? "", "aria-label": "Autor" }) as HTMLInputElement;
    const guardar = h("button", { class: "btn btn-brass", type: "button" }, "Guardar textos") as HTMLButtonElement;
    const contar = () => { guardar.textContent = editados.size ? `Guardar textos (${editados.size} ${editados.size === 1 ? "página" : "páginas"})` : "Guardar textos"; };

    /** Pedir otra ilustración (i = -1: la portada). */
    const otraImagen = (i: number): HTMLElement => {
      const pide = h("input", { class: "input", type: "text", maxlength: "400", placeholder: "Ej.: que Lía salte en un charco" }) as HTMLInputElement;
      const ideas = h("div", { class: "chips desliza", role: "group" }, ...IDEAS_ILUSTRACION.map((t) => h("button", { class: "chip", type: "button",
        onclick: () => { const a = pide.value.trim().replace(/[.\s]+$/, ""); pide.value = (a ? `${a}. ${t}` : t).slice(0, 400); pide.focus(); } }, t)));
      const b = h("button", { class: "btn btn-line", type: "button" }, i < 0 ? "Otra portada" : "Otra ilustración",
        h("span", { class: "price" }, svg(ICONOS.tuerca), String(precioImagen))) as HTMLButtonElement;
      b.addEventListener("click", () => {
        const t = pide.value.trim();
        if (t.length < 3) { pide.focus(); aviso("Dime cómo la quieres."); return; }
        if (app.tuercas < precioImagen) { aviso("No tienes tuercas suficientes."); return; }
        void enviar({ ilustracion: { i, instruccion: t } }, b, "Hecho: ilustración nueva, cuento maquetado y narrado de nuevo. Vuelve a abrirlo para verlo.");
      });
      return h("details", { class: "plegable" }, h("summary", {}, i < 0 ? "Otra portada con IA" : "Otra ilustración con IA"), pide, ideas, h("div", { class: "btn-row" }, b));
    };

    const paginas = c.paginas.map((pg, i) => {
      const txt = h("textarea", { class: "input", rows: "3", maxlength: "600", "aria-label": `Texto de la página ${i + 1}` }) as HTMLTextAreaElement;
      txt.value = pg.texto;
      txt.addEventListener("input", () => {
        if (txt.value.trim() !== pg.texto.trim()) editados.set(i, txt.value.trim()); else editados.delete(i);
        contar();
      });
      return h("article", { class: "editar-vineta" }, h("strong", {}, `Página ${i + 1}`), txt, otraImagen(i));
    });

    guardar.addEventListener("click", () => {
      const datos: NonNullable<Ajuste["datos"]> = {};
      if (titulo.value.trim() && titulo.value.trim() !== c.titulo) datos.titulo = titulo.value.trim();
      if (autor.value.trim() !== (c.autor ?? "")) datos.autor = autor.value.trim();
      const textos = [...editados.entries()].map(([i, texto]) => ({ i, texto }));
      if (!textos.length && !Object.keys(datos).length) { aviso("No has cambiado nada todavía."); return; }
      if (textos.some((t) => t.texto.length < 3)) { aviso("Una página no puede quedar vacía."); return; }
      void enviar({ datos, textos }, guardar, "Hecho: cuento maquetado y narrado de nuevo con tus textos. Vuelve a abrirlo para verlo.");
    });
    cuerpo.replaceChildren(
      h("p", { class: "muted small" }, "Cambia lo que dice cada página (gratis) o pide otra ilustración. La narración se vuelve a grabar con tus textos."),
      h("div", { class: "editar-grid" }, h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, "Título"), titulo),
        h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, "Autor"), autor)),
      otraImagen(-1),
      h("div", { class: "editar-vinetas" }, ...paginas),
      h("div", { class: "btn-row" }, guardar));
  }
  return panel;
}
