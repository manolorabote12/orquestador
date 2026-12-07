// Galería de creaciones (7 dic): «Inspírate» en el Taller (lo que otros han creado, por formato) y, en la ficha de cada
// creación, compartirla. «Haz uno como este» abre el compositor del mismo formato con la idea de partida.
import type { App } from "../main";
import type { Proyecto, Resultado } from "../api";
import { imagenGaleria, type ItemGaleria } from "../galeria";
import { mensajeError } from "../errores";
import { abrir, aviso, h } from "../ui";
import { sonar } from "../sonido";
import { nombreFormato } from "./crear";

export function seccionInspirate(app: App, alInspirar: (formato: string, idea: string) => void): { el: HTMLElement; poner(formato: string | null): void } {
  const lista = h("div", { class: "galeria-fila", role: "list" });
  const titulo = h("h2", { class: "galeria-titulo" }, "Inspírate");
  const sub = h("p", { class: "muted small" }, "Toca uno y hazlo a tu manera.");
  const el = h("section", { class: "galeria-seccion", hidden: true, "aria-label": "Galería de creaciones" }, titulo, sub, lista);
  let pedido = 0;
  async function poner(formato: string | null) {
    const yo = ++pedido;
    if (!formato) { el.hidden = true; return; }
    try {
      const items = await app.api.galeria(formato);
      if (yo !== pedido) return;
      el.hidden = !items.length;
      titulo.textContent = "Inspírate";
      lista.replaceChildren(...items.map((g) => tarjeta(g)));
    } catch {
      el.hidden = true;
    }
  }
  function tarjeta(g: ItemGaleria): HTMLElement {
    const b = h("button", { class: "galeria-tarjeta", type: "button", role: "listitem", "aria-label": `${g.titulo}, de ${g.autor || "alguien"}` },
      g.imagen ? h("img", { src: g.imagen, alt: "", loading: "lazy" }) : h("span", { class: "galeria-sin-img", "aria-hidden": "true" }, g.titulo.slice(0, 1)),
      h("span", { class: "galeria-tit" }, g.titulo),
      h("span", { class: "galeria-meta" }, `♥ ${g.megusta}` + (g.ejemplo ? " · ejemplo" : g.autor ? ` · ${g.autor}` : "")));
    b.addEventListener("click", () => fichaGaleria(app, g, alInspirar));
    return b;
  }
  return { el, poner: (f) => void poner(f) };
}

/** Ficha de una creación de la galería: me gusta, verla en vivo, «Haz uno como este» y denunciar. */
export function fichaGaleria(app: App, g: ItemGaleria, alInspirar: (formato: string, idea: string) => void): void {
  const megusta = h("button", { class: "chip", type: "button", "aria-pressed": String(g.me_gusta) }, `♥ ${g.megusta}`) as HTMLButtonElement;
  megusta.addEventListener("click", async () => {
    try {
      g.megusta = await app.api.meGustaGaleria(g.project_id);
      g.me_gusta = !g.me_gusta;
      megusta.setAttribute("aria-pressed", String(g.me_gusta));
      megusta.textContent = `♥ ${g.megusta}`;
    } catch (e) { aviso(mensajeError(e, "No se pudo guardar el me gusta.")); }
  });
  const hacer = h("button", { class: "btn btn-brass", type: "button" }, "Haz uno como este") as HTMLButtonElement;
  const cerrar = h("button", { class: "btn btn-line", type: "button" }, "Cerrar") as HTMLButtonElement;
  const denunciar = h("button", { class: "linklike small", type: "button" }, "Denunciar") as HTMLButtonElement;
  const capa = h("div", { class: "galeria-capa", role: "dialog", "aria-modal": "true", "aria-label": g.titulo },
    h("div", { class: "galeria-ficha sheet" },
      g.imagen ? h("img", { class: "galeria-grande", src: g.imagen, alt: "" }) : "",
      h("h3", {}, g.titulo),
      h("p", { class: "muted small" }, `${nombreFormato(g.formato)}${g.autor ? ` · de ${g.autor}` : ""}${g.inspiraciones ? ` · ${g.inspiraciones} lo han usado de inspiración` : ""}`),
      g.resumen ? h("p", {}, g.resumen) : "",
      g.idea ? h("details", { class: "plegable" }, h("summary", {}, "La idea de la que salió"), h("p", { class: "galeria-idea" }, g.idea)) : "",
      h("div", { class: "btn-row galeria-acciones" }, megusta,
        g.enlace ? h("button", { class: "chip", type: "button", onclick: () => void abrir(g.enlace) }, "Verla en vivo") : ""),
      h("div", { class: "btn-row" }, hacer, cerrar),
      g.mio ? "" : denunciar));
  const salir = () => { capa.remove(); document.removeEventListener("keydown", tecla); };
  const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") salir(); };
  cerrar.addEventListener("click", salir);
  capa.addEventListener("click", (e) => { if (e.target === capa) salir(); });
  hacer.addEventListener("click", async () => {
    try {
      const r = await app.api.inspirarGaleria(g.project_id);
      salir();
      sonar("exito");
      alInspirar(r.formato, r.idea);
    } catch (e) { aviso(mensajeError(e, "Esa creación ya no está en la galería.")); }
  });
  denunciar.addEventListener("click", async () => {
    const motivo = window.prompt("¿Qué tiene de malo? (lo revisamos)");
    if (!motivo || motivo.trim().length < 3) return;
    try { await app.api.denunciarGaleria(g.project_id, motivo.trim()); aviso("Gracias: lo revisamos."); }
    catch (e) { aviso(mensajeError(e, "No se pudo enviar la denuncia.")); }
  });
  document.addEventListener("keydown", tecla);
  document.body.append(capa);
  hacer.focus();
}

/** En la ficha de una creación: compartirla en la galería (o quitarla). */
export function panelGaleria(app: App, p: Proyecto, r: Resultado): HTMLElement {
  const estado = h("p", { class: "status", role: "status" });
  const autor = h("input", { type: "text", maxlength: "40", placeholder: "Tu nombre o apodo (opcional)", "aria-label": "Nombre con el que sale" }) as HTMLInputElement;
  const compartir = h("button", { class: "btn btn-line", type: "button" }, "Compartir en la galería") as HTMLButtonElement;
  const quitar = h("button", { class: "btn btn-line", type: "button", hidden: true }, "Quitar de la galería") as HTMLButtonElement;
  const panel = h("section", { class: "promo-panel galeria-panel" }, h("h3", {}, "Galería"),
    h("p", { class: "muted small" }, "Compártela para inspirar a otros. Se ve el título, la imagen, el resumen y la idea de partida; nunca tu correo."),
    autor, h("div", { class: "btn-row" }, compartir, quitar), estado);
  void app.api.galeriaMia(p.id).then((m) => {
    if (!m?.publicada) return;
    autor.value = m.autor;
    compartir.textContent = "Actualizar en la galería";
    quitar.hidden = false;
    estado.textContent = `En la galería: ♥ ${m.megusta} · ${m.inspiraciones} inspiraciones`;
  }).catch(() => undefined);
  compartir.addEventListener("click", async () => {
    compartir.disabled = true;
    estado.className = "status";
    estado.textContent = "Revisando y compartiendo…";
    try {
      const ruta = r.portada ?? r.miniatura ?? r.variantes?.[0] ?? r.paginas_img?.[0] ?? r.icono ?? r.capturas?.[0];
      const img = ruta ? await imagenGaleria(await app.api.url(ruta)) : null;
      const res = await app.api.compartirGaleria(p.id, autor.value.trim(), img);
      if (!res.ok) { estado.className = "status err"; estado.textContent = res.motivo ?? "No se puede compartir tal como está."; return; }
      sonar("exito");
      estado.className = "status ok";
      estado.textContent = "¡Compartida! Ya sale en «Inspírate».";
      compartir.textContent = "Actualizar en la galería";
      quitar.hidden = false;
    } catch (e) {
      estado.className = "status err";
      estado.textContent = mensajeError(e, "No se pudo compartir.");
    } finally {
      compartir.disabled = false;
    }
  });
  quitar.addEventListener("click", async () => {
    try {
      await app.api.retirarGaleria(p.id);
      quitar.hidden = true;
      compartir.textContent = "Compartir en la galería";
      estado.className = "status";
      estado.textContent = "Quitada de la galería.";
    } catch (e) { aviso(mensajeError(e, "No se pudo quitar.")); }
  });
  return panel;
}
