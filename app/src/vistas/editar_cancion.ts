// Cambiar una canción desde la app (7 dic): el título (gratis, sin volver a cantar), la letra a mano u otro estilo
// pidiéndolo con palabras (se vuelve a grabar) y otra portada. Sale como versión nueva (queue_ajuste).
import type { App } from "../main";
import type { Ajuste, Proyecto } from "../api";
import { mensajeError } from "../errores";
import { aviso, h, svg, ICONOS } from "../ui";
import { sonar } from "../sonido";

interface Cancion { titulo: string; letra: string; etiquetas?: string }

const IDEAS_ESTILO = ["Más rockera", "Más lenta y emotiva", "Con voz de hombre", "Con voz de mujer", "Más bailable", "Acústica", "Reguetón", "Rumba"];
const IDEAS_PORTADA = ["Más colorida", "En blanco y negro", "Estilo neón", "Con atardecer", "Minimalista"];

export function panelEditarCancion(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel editar-libro editar-cancion", "aria-live": "polite" },
    h("h3", { class: "con-ico" }, h("img", { src: "objetos/obj_cambio.webp", alt: "" }), "Cambiar la canción"));
  const estado = h("p", { class: "status", role: "status" });
  const cuerpo = h("div", { class: "editar-cuerpo" }, h("p", { class: "muted small" }, "Cargando la canción…"));
  panel.append(cuerpo, estado);
  const ruta = p.files?.cancion_json;
  if (!ruta) {
    cuerpo.replaceChildren(h("p", { class: "muted small" }, "Esta canción es de antes de poder cambiarla por partes. Usa «Pedir un cambio» para rehacerla."));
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
      pintar((await res.json()) as Cancion);
    } catch {
      cuerpo.replaceChildren(h("p", { class: "muted small" }, "No he podido abrir la canción. Prueba otra vez más tarde."));
    }
  })();

  function pintar(c: Cancion): void {
    const precios = { regrabar: 50, imagen: 10 };
    const pRegrabar = h("span", { class: "price" }, svg(ICONOS.tuerca), String(precios.regrabar));
    const pRegrabar2 = h("span", { class: "price" }, svg(ICONOS.tuerca), String(precios.regrabar));
    const pImagen = h("span", { class: "price" }, svg(ICONOS.tuerca), String(precios.imagen));
    void app.api.precios().then((pr) => {
      if (pr.creacion_ajuste_regrabar !== undefined) { precios.regrabar = pr.creacion_ajuste_regrabar; pRegrabar.lastChild!.textContent = pRegrabar2.lastChild!.textContent = String(precios.regrabar); }
      if (pr.creacion_ajuste_imagen !== undefined) { precios.imagen = pr.creacion_ajuste_imagen; pImagen.lastChild!.textContent = String(precios.imagen); }
    }).catch(() => undefined);

    // Título (gratis: no se vuelve a cantar; cambian la portada y el vídeo)
    const titulo = h("input", { class: "input", type: "text", maxlength: "60", value: c.titulo, "aria-label": "Título" }) as HTMLInputElement;
    const guardarTitulo = h("button", { class: "btn btn-line", type: "button" }, "Cambiar el título (gratis)") as HTMLButtonElement;
    guardarTitulo.addEventListener("click", () => {
      const t = titulo.value.trim();
      if (!t || t === c.titulo) { aviso("Escribe el título nuevo."); return; }
      void enviar({ datos: { titulo: t } }, guardarTitulo, "Hecho: portada y vídeo con el título nuevo. Vuelve a abrirla para verla.");
    });

    // Letra a mano (se vuelve a grabar con la misma música)
    const letra = h("textarea", { class: "input editar-texto", rows: "14", "aria-label": "Letra" }) as HTMLTextAreaElement;
    letra.value = c.letra;
    const grabar = h("button", { class: "btn btn-brass", type: "button" }, "Grabar con esta letra", pRegrabar) as HTMLButtonElement;
    grabar.addEventListener("click", () => {
      const t = letra.value.trim();
      if (t === c.letra.trim()) { aviso("No has cambiado la letra todavía."); return; }
      if (!/\[(chorus|estribillo)\]/i.test(t)) { aviso("Deja las marcas de las partes, por ejemplo [verse] y [chorus], en su propia línea."); return; }
      if (app.tuercas < precios.regrabar) { aviso("No tienes tuercas suficientes."); return; }
      void enviar({ letra: t }, grabar, "Hecho: canción grabada con tu letra, con su vídeo nuevo. Vuelve a abrirla para escucharla.");
    });

    // Otro estilo con palabras
    const estilo = h("input", { class: "input", type: "text", maxlength: "400", placeholder: "Ej.: más rockera con guitarra eléctrica y voz de hombre" }) as HTMLInputElement;
    const chips = (ideas: string[], destino: HTMLInputElement) => h("div", { class: "chips desliza", role: "group" }, ...ideas.map((t) => h("button", { class: "chip", type: "button",
      onclick: () => { const a = destino.value.trim().replace(/[.\s]+$/, ""); destino.value = (a ? `${a}. ${t}` : t).slice(0, 400); destino.focus(); } }, t)));
    const otroEstilo = h("button", { class: "btn btn-brass", type: "button" }, "Grabar con otro estilo", pRegrabar2) as HTMLButtonElement;
    otroEstilo.addEventListener("click", () => {
      const t = estilo.value.trim();
      if (t.length < 3) { estilo.focus(); aviso("Cuéntame cómo la quieres."); return; }
      if (app.tuercas < precios.regrabar) { aviso("No tienes tuercas suficientes."); return; }
      void enviar({ estilo: { instruccion: t } }, otroEstilo, "Hecho: la misma letra con el estilo nuevo. Vuelve a abrirla para escucharla.");
    });

    // Otra portada
    const pidePortada = h("input", { class: "input", type: "text", maxlength: "400", placeholder: "Ej.: una carretera de noche con luces de neón" }) as HTMLInputElement;
    const portada = h("button", { class: "btn btn-line", type: "button" }, "Otra portada", pImagen) as HTMLButtonElement;
    portada.addEventListener("click", () => {
      const t = pidePortada.value.trim();
      if (t.length < 3) { pidePortada.focus(); aviso("Dime cómo la quieres."); return; }
      if (app.tuercas < precios.imagen) { aviso("No tienes tuercas suficientes."); return; }
      void enviar({ portada: { instruccion: t } }, portada, "Hecho: portada nueva (y el vídeo con ella).");
    });

    cuerpo.replaceChildren(
      h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, "Título"), titulo), h("div", { class: "btn-row" }, guardarTitulo),
      h("details", { class: "plegable" }, h("summary", {}, "Cambiar la letra"),
        h("p", { class: "muted small" }, "Se vuelve a grabar con tu letra y el mismo estilo; el bot oyente comprueba que se entiende."), letra, h("div", { class: "btn-row" }, grabar)),
      h("details", { class: "plegable" }, h("summary", {}, "Otro estilo"),
        c.etiquetas ? h("p", { class: "muted small" }, `Ahora: ${c.etiquetas}`) : "", estilo, chips(IDEAS_ESTILO, estilo), h("div", { class: "btn-row" }, otroEstilo)),
      h("details", { class: "plegable" }, h("summary", {}, "Otra portada"), pidePortada, chips(IDEAS_PORTADA, pidePortada), h("div", { class: "btn-row" }, portada)));
  }
  return panel;
}
