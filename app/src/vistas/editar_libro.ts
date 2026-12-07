// Cambiar un libro desde la app (7 dic): a mano (título, sinopsis, capítulos: gratis, sin IA) o una parte con IA
// (reescribir un capítulo con lo que pidas, otra portada) por pocas tuercas, en vez de rehacer el libro entero.
// La fábrica lo vuelve a maquetar (PDF, cubierta, EPUB) y sale como versión nueva (queue_ajuste, migración 109).
import type { App } from "../main";
import type { Ajuste, Proyecto } from "../api";
import { mensajeError } from "../errores";
import { aviso, h, svg, ICONOS } from "../ui";
import { sonar } from "../sonido";

interface LibroEditable {
  titulo: string;
  subtitulo?: string;
  autor?: string;
  sinopsis?: string;
  capitulos: { titulo: string; texto: string }[];
}

const IDEAS_CAPITULO = ["Más diálogo", "Más emocionante", "Más corto", "Más descriptivo", "Más romántico", "Cambia el final", "Más humor", "Más misterio"];
const IDEAS_PORTADA = ["Más oscura", "Más colorida", "Más minimalista", "Con el protagonista", "Estilo acuarela", "Estilo cine"];

export function panelEditarLibro(app: App, p: Proyecto): HTMLElement {
  const panel = h("section", { class: "promo-panel editar-libro", "aria-live": "polite" },
    h("h3", { class: "con-ico" }, h("img", { src: "objetos/obj_cambio.webp", alt: "" }), "Cambiar el libro"));
  const estado = h("p", { class: "status", role: "status" });
  const cuerpo = h("div", { class: "editar-cuerpo" }, h("p", { class: "muted small" }, "Cargando el libro…"));
  panel.append(cuerpo, estado);
  const ruta = p.files?.capitulos_libro;

  /** Encarga el cambio y sigue la fábrica; al terminar avisa de que hay versión nueva. */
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

  // Libro de antes del 7 dic: hay que prepararlo una vez (gratis) para poder editarlo por capítulos.
  if (!ruta) {
    const preparar = h("button", { class: "btn btn-line", type: "button" }, "Preparar para cambiar (gratis)") as HTMLButtonElement;
    preparar.addEventListener("click", () => void enviar({ preparar: true }, preparar,
      "Listo: vuelve a abrir el libro para cambiar capítulos, título o portada."));
    cuerpo.replaceChildren(h("p", { class: "muted small" }, "Este libro es de antes de poder cambiarlo por partes. Lo preparo en un minuto, sin coste."), preparar);
    return panel;
  }

  void (async () => {
    let libro: LibroEditable;
    try {
      const res = await fetch(await app.api.url(ruta));
      if (!res.ok) throw new Error(String(res.status));
      libro = (await res.json()) as LibroEditable;
    } catch {
      cuerpo.replaceChildren(h("p", { class: "muted small" }, "No he podido abrir el libro para editarlo. Prueba otra vez más tarde."));
      return;
    }
    pintar(libro);
  })();

  function pintar(libro: LibroEditable): void {
    const precios = { texto: 25, imagen: 10 };
    const pestanas = h("div", { class: "com-pestanas", role: "tablist", "aria-label": "Cómo cambiarlo" });
    const aMano = h("div", { class: "editar-modo" });
    const conIa = h("div", { class: "editar-modo", hidden: true });
    for (const [id, txt] of [["mano", "A mano · gratis"], ["ia", "Pídelo con palabras"]] as const) {
      const b = h("button", { class: "com-pestana" + (id === "mano" ? " on" : ""), type: "button", role: "tab", "aria-selected": String(id === "mano") }, txt);
      b.addEventListener("click", () => {
        for (const x of pestanas.children) { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); }
        aMano.hidden = id !== "mano";
        conIa.hidden = id !== "ia";
      });
      pestanas.append(b);
    }

    // ---- A mano
    const campo = (etq: string, valor: string, largo = false) => {
      const el = (largo ? h("textarea", { class: "input", rows: "3", maxlength: "2000" }) : h("input", { class: "input", type: "text", maxlength: "120" })) as HTMLInputElement;
      el.value = valor;
      return { el, fila: h("label", { class: "editar-campo" }, h("span", { class: "small muted" }, etq), el) };
    };
    const tit = campo("Título", libro.titulo ?? "");
    const sub = campo("Subtítulo", libro.subtitulo ?? "");
    const aut = campo("Autor", libro.autor ?? "");
    const sin = campo("Sinopsis (contraportada)", libro.sinopsis ?? "", true);
    const editados = new Map<number, { titulo: string; texto: string }>();
    const elegir = h("select", { class: "input", "aria-label": "Capítulo" },
      ...libro.capitulos.map((c, i) => h("option", { value: String(i) }, `${i + 1}. ${c.titulo}`))) as HTMLSelectElement;
    const capTit = h("input", { class: "input", type: "text", maxlength: "120", "aria-label": "Título del capítulo" }) as HTMLInputElement;
    const capTxt = h("textarea", { class: "input editar-texto", rows: "14", "aria-label": "Texto del capítulo" }) as HTMLTextAreaElement;
    const palabras = h("span", { class: "tag" });
    let actual = 0;
    const contar = () => { palabras.textContent = `${(capTxt.value.match(/\S+/g) ?? []).length} palabras`; };
    const cargarCap = (i: number) => {
      actual = i;
      const c = editados.get(i) ?? libro.capitulos[i];
      capTit.value = c.titulo;
      capTxt.value = c.texto;
      contar();
    };
    const apuntar = () => {
      const orig = libro.capitulos[actual];
      if (capTit.value.trim() !== orig.titulo || capTxt.value.trim() !== orig.texto.trim()) {
        editados.set(actual, { titulo: capTit.value.trim() || orig.titulo, texto: capTxt.value });
      } else editados.delete(actual);
      guardar.lastChild!.textContent = editados.size ? `Guardar (${editados.size} cap.)` : "Guardar cambios";
    };
    capTit.addEventListener("input", apuntar);
    capTxt.addEventListener("input", () => { contar(); apuntar(); });
    elegir.addEventListener("change", () => cargarCap(Number(elegir.value)));
    const guardar = h("button", { class: "btn btn-brass", type: "button" }, "Guardar cambios") as HTMLButtonElement;
    guardar.addEventListener("click", () => {
      const datos: NonNullable<Ajuste["datos"]> = {};
      for (const [k, c, orig] of [["titulo", tit, libro.titulo], ["subtitulo", sub, libro.subtitulo], ["autor", aut, libro.autor], ["sinopsis", sin, libro.sinopsis]] as const) {
        if (c.el.value.trim() !== (orig ?? "").trim()) datos[k] = c.el.value.trim();
      }
      const textos = [...editados.entries()].map(([i, c]) => ({ i, titulo: c.titulo, texto: c.texto }));
      if (!textos.length && !Object.keys(datos).length) { aviso("No has cambiado nada todavía."); return; }
      if (textos.some((t) => t.texto.trim().length < 20)) { aviso("Un capítulo no puede quedar vacío."); return; }
      void enviar({ datos, textos }, guardar, "Hecho: el libro ya está maquetado de nuevo (PDF, imprenta y EPUB). Vuelve a abrirlo para verlo.");
    });
    cargarCap(0);
    aMano.append(
      h("div", { class: "editar-grid" }, tit.fila, sub.fila, aut.fila), sin.fila,
      h("div", { class: "editar-cap" }, h("div", { class: "sheet-head" }, elegir, palabras), capTit, capTxt),
      h("p", { class: "muted small" }, "Al guardar se vuelve a maquetar el libro entero con tus cambios. No cuesta tuercas."),
      h("div", { class: "btn-row" }, guardar));

    // ---- Con IA
    const capIa = h("select", { class: "input", "aria-label": "Capítulo que reescribir" },
      ...libro.capitulos.map((c, i) => h("option", { value: String(i) }, `${i + 1}. ${c.titulo}`))) as HTMLSelectElement;
    const pide = h("textarea", { class: "input", rows: "3", maxlength: "800", placeholder: "Ej.: que se conozcan en la verbena en vez de en el bar, con más diálogo" }) as HTMLTextAreaElement;
    const chips = (ideas: string[], destino: HTMLTextAreaElement | HTMLInputElement) => h("div", { class: "chips desliza", role: "group" },
      ...ideas.map((t) => h("button", { class: "chip", type: "button", onclick: () => {
        const a = destino.value.trim().replace(/[.\s]+$/, "");
        destino.value = (a ? `${a}. ${t}` : t).slice(0, 800);
        destino.focus();
      } }, t)));
    const precioTexto = h("span", { class: "price" }, svg(ICONOS.tuerca), String(precios.texto));
    const reescribir = h("button", { class: "btn btn-brass", type: "button" }, "Reescribir el capítulo", precioTexto) as HTMLButtonElement;
    reescribir.addEventListener("click", () => {
      const t = pide.value.trim();
      if (t.length < 4) { pide.focus(); aviso("Cuéntame qué cambiarías en ese capítulo."); return; }
      if (app.tuercas < precios.texto) { aviso("No tienes tuercas suficientes."); return; }
      void enviar({ reescribir: { i: Number(capIa.value), instruccion: t } }, reescribir,
        "Hecho: capítulo reescrito y libro maquetado de nuevo. Vuelve a abrirlo para leerlo.");
    });
    const pidePortada = h("input", { class: "input", type: "text", maxlength: "400", placeholder: "Ej.: un faro de noche con la luna llena" }) as HTMLInputElement;
    const precioImg = h("span", { class: "price" }, svg(ICONOS.tuerca), String(precios.imagen));
    const portada = h("button", { class: "btn btn-line", type: "button" }, "Otra portada", precioImg) as HTMLButtonElement;
    portada.addEventListener("click", () => {
      const t = pidePortada.value.trim();
      if (t.length < 3) { pidePortada.focus(); aviso("Dime cómo la quieres."); return; }
      if (app.tuercas < precios.imagen) { aviso("No tienes tuercas suficientes."); return; }
      void enviar({ portada: { instruccion: t } }, portada, "Hecho: portada nueva en el libro y en la cubierta de imprenta.");
    });
    void app.api.precios().then((pr) => {
      if (pr.creacion_ajuste_texto !== undefined) { precios.texto = pr.creacion_ajuste_texto; precioTexto.lastChild!.textContent = String(precios.texto); }
      if (pr.creacion_ajuste_imagen !== undefined) { precios.imagen = pr.creacion_ajuste_imagen; precioImg.lastChild!.textContent = String(precios.imagen); }
    }).catch(() => undefined);
    conIa.append(
      h("h4", {}, "Reescribir un capítulo"), capIa, pide, chips(IDEAS_CAPITULO, pide),
      h("p", { class: "muted small" }, "Cambia lo que pidas y respeta el resto de la historia."), h("div", { class: "btn-row" }, reescribir),
      h("h4", {}, "Otra portada"), pidePortada, chips(IDEAS_PORTADA, pidePortada), h("div", { class: "btn-row" }, portada));

    cuerpo.replaceChildren(pestanas, aMano, conIa);
  }
  return panel;
}
