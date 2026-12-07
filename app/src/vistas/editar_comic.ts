// Cambiar un cómic desde la app (7 dic): bocadillos, cartelas y onomatopeyas a mano (gratis, se vuelve a rotular) u
// otra viñeta con IA (lo que pidas, con los mismos personajes) por pocas tuercas. Sale como versión nueva.
import type { App } from "../main";
import type { Ajuste, Proyecto } from "../api";
import { mensajeError } from "../errores";
import { aviso, h, svg, ICONOS } from "../ui";
import { sonar } from "../sonido";

interface Dialogo { quien: string; texto: string; tipo: string }
interface Vineta { ilustracion: string; personajes: string[]; dialogos: Dialogo[]; cartela?: string; onomatopeya?: string }
interface Guion { titulo: string; sinopsis?: string; paginas: { vinetas: Vineta[] }[] }

const IDEAS_VINETA = ["Más cerca de la cara", "Plano más abierto", "De noche", "Más dramática", "Más divertida", "Que se le vea sorprendido"];

export function panelEditarComic(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel editar-libro editar-comic", "aria-live": "polite" },
    h("h3", { class: "con-ico" }, h("img", { src: "objetos/obj_cambio.webp", alt: "" }), "Cambiar el cómic"));
  const estado = h("p", { class: "status", role: "status" });
  const cuerpo = h("div", { class: "editar-cuerpo" }, h("p", { class: "muted small" }, "Cargando el guion…"));
  panel.append(cuerpo, estado);
  const ruta = p.files?.guion_comic;
  if (!ruta) {
    cuerpo.replaceChildren(h("p", { class: "muted small" }, "Este cómic es de antes de poder cambiarlo por partes. Usa «Pedir un cambio» para rehacerlo con lo que quieras."));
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
      pintar((await res.json()) as Guion);
    } catch {
      cuerpo.replaceChildren(h("p", { class: "muted small" }, "No he podido abrir el guion. Prueba otra vez más tarde."));
    }
  })();

  function pintar(c: Guion): void {
    let precioImagen = 10;
    void app.api.precios().then((pr) => { if (pr.creacion_ajuste_imagen !== undefined) precioImagen = pr.creacion_ajuste_imagen; }).catch(() => undefined);
    // Cambios a mano: «p.v» -> lo nuevo de esa viñeta.
    const cambios = new Map<string, { dialogos: string[]; cartela: string; onomatopeya: string }>();
    const paginasEl = h("div", { class: "chips desliza", role: "tablist", "aria-label": "Página" });
    const vista = h("div", { class: "editar-comic-pagina" });
    const vinetasEl = h("div", { class: "editar-vinetas" });
    const guardar = h("button", { class: "btn btn-brass", type: "button" }, "Guardar textos") as HTMLButtonElement;

    const contar = () => { guardar.textContent = cambios.size ? `Guardar textos (${cambios.size} ${cambios.size === 1 ? "viñeta" : "viñetas"})` : "Guardar textos"; };
    function pagina(i: number): void {
      for (const [k, b] of [...paginasEl.children].entries()) { b.classList.toggle("activo", k === i); b.setAttribute("aria-selected", String(k === i)); }
      const img = p.files?.paginas_img?.[i];
      vista.replaceChildren();
      if (img) void app.api.url(img).then((u) => vista.replaceChildren(h("img", { src: u, alt: `Página ${i + 1}`, loading: "lazy" }))).catch(() => undefined);
      vinetasEl.replaceChildren(...c.paginas[i].vinetas.map((v, j) => tarjeta(i, j, v)));
    }
    function tarjeta(i: number, j: number, v: Vineta): HTMLElement {
      const clave = `${i}.${j}`;
      const actual = cambios.get(clave) ?? { dialogos: v.dialogos.map((d) => d.texto), cartela: v.cartela ?? "", onomatopeya: v.onomatopeya ?? "" };
      const apuntar = () => {
        const igual = actual.dialogos.every((t, k) => t.trim() === v.dialogos[k].texto) && actual.cartela.trim() === (v.cartela ?? "") && actual.onomatopeya.trim() === (v.onomatopeya ?? "");
        if (igual) cambios.delete(clave); else cambios.set(clave, { ...actual, dialogos: [...actual.dialogos] });
        contar();
      };
      const campos: HTMLElement[] = v.dialogos.map((d, k) => {
        const el = h("input", { class: "input", type: "text", maxlength: "160", value: actual.dialogos[k] }) as HTMLInputElement;
        el.addEventListener("input", () => { actual.dialogos[k] = el.value; apuntar(); });
        return h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, `${d.quien}${d.tipo === "pensamiento" ? " (piensa)" : d.tipo === "grito" ? " (grita)" : ""}`), el);
      });
      if (v.cartela) {
        const el = h("input", { class: "input", type: "text", maxlength: "160", value: actual.cartela }) as HTMLInputElement;
        el.addEventListener("input", () => { actual.cartela = el.value; apuntar(); });
        campos.push(h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, "Narrador"), el));
      }
      if (v.onomatopeya) {
        const el = h("input", { class: "input", type: "text", maxlength: "14", value: actual.onomatopeya }) as HTMLInputElement;
        el.addEventListener("input", () => { actual.onomatopeya = el.value; apuntar(); });
        campos.push(h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, "Sonido"), el));
      }
      const pide = h("input", { class: "input", type: "text", maxlength: "400", placeholder: "Ej.: que Lía mire hacia arriba, de noche" }) as HTMLInputElement;
      const ideas = h("div", { class: "chips desliza", role: "group" }, ...IDEAS_VINETA.map((t) => h("button", { class: "chip", type: "button",
        onclick: () => { const a = pide.value.trim().replace(/[.\s]+$/, ""); pide.value = (a ? `${a}. ${t}` : t).slice(0, 400); pide.focus(); } }, t)));
      const redibujar = h("button", { class: "btn btn-line", type: "button" }, "Redibujar", h("span", { class: "price" }, svg(ICONOS.tuerca), String(precioImagen))) as HTMLButtonElement;
      redibujar.addEventListener("click", () => {
        const t = pide.value.trim();
        if (t.length < 3) { pide.focus(); aviso("Dime cómo quieres la viñeta."); return; }
        if (app.tuercas < precioImagen) { aviso("No tienes tuercas suficientes."); return; }
        void enviar({ ilustracion: { p: i, v: j, instruccion: t } }, redibujar, "Hecho: viñeta nueva y cómic montado de nuevo. Vuelve a abrirlo para verla.");
      });
      return h("article", { class: "editar-vineta" },
        h("div", { class: "sheet-head" }, h("strong", {}, `Viñeta ${j + 1}`), h("span", { class: "tag" }, v.dialogos.length ? `${v.dialogos.length} ${v.dialogos.length === 1 ? "bocadillo" : "bocadillos"}` : "sin bocadillos")),
        h("p", { class: "muted small" }, v.ilustracion.split(". Change requested")[0].slice(0, 140)),
        ...campos,
        h("details", { class: "plegable" }, h("summary", {}, "Redibujar esta viñeta con IA"), pide, ideas, h("div", { class: "btn-row" }, redibujar)));
    }

    c.paginas.forEach((_, i) => {
      paginasEl.append(h("button", { class: "chip", type: "button", role: "tab", onclick: () => pagina(i) }, `Página ${i + 1}`));
    });
    guardar.addEventListener("click", () => {
      if (!cambios.size) { aviso("No has cambiado nada todavía."); return; }
      const textos = [...cambios.entries()].map(([k, x]) => {
        const [pp, vv] = k.split(".").map(Number);
        return { p: pp, v: vv, dialogos: x.dialogos.map((t) => t.trim()), cartela: x.cartela.trim(), onomatopeya: x.onomatopeya.trim().toUpperCase() };
      });
      void enviar({ textos }, guardar, "Hecho: cómic rotulado de nuevo (PDF, CBZ y EPUB). Vuelve a abrirlo para verlo.");
    });
    cuerpo.replaceChildren(
      h("p", { class: "muted small" }, "Corrige lo que dicen los personajes o vuelve a dibujar una viñeta. Los textos son gratis."),
      paginasEl, vista, vinetasEl, h("div", { class: "btn-row" }, guardar));
    pagina(0);
  }
  return panel;
}
