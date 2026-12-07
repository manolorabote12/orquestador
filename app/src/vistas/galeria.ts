// Comunidad (7 dic): todo lo que se ha hecho con Orquestador. Dos pestañas: «Juegos» (los juegos de la casa, hechos con el
// Estudio libre, y la galería de juegos de la comunidad) y «Creaciones» (apps, webs, canciones, vídeos, cuentos... de la
// galería, con «Haz uno como este»).
//
// Juegos: al estilo de los portales de juegos.
// Se juega al momento dentro de la app; «Siguiente» encadena partidas sin salir. Entre partidas sale
// un anuncio de Orquestador (solo en la app instalada, como mucho uno cada 2 juegos y 90 s) y cada
// anuncio cuenta para el reparto mensual a quien creó ese juego.

import type { App } from "../main";
import { type JuegoEscaparate } from "../api";
import { abrirJugador } from "../jugador";
import { intersticialDisponible, mostrarIntersticial } from "../nativo";
import { abrir, aviso, bloqueError, h, type VistaHecha } from "../ui";
import { mensajeError } from "../errores";
import { GENERO } from "./escaparate";
import { CASA, disponiblesCasa, pckCasa, portadaCasa, type JuegoCasa } from "../casa";
import type { ItemGaleria } from "../galeria";
import { fichaGaleria } from "./inspirate";
import { nombreFormato } from "./crear";

type Pestana = "juegos" | "creaciones";
const FORMATOS_COMUNIDAD = ["", "app", "web", "cancion", "video", "libro", "comic", "obra", "arte", "podcast"];

/** Fila de los juegos de la casa: grandes, con su arte, para jugar al momento. */
function filaCasa(app: App): HTMLElement {
  const fila = h("div", { class: "casa-fila", role: "list" });
  const pesos: Record<string, number> = {};
  function jugarCasa(j: JuegoCasa): void {
    const pck = pckCasa(j.id);
    const motor = app.api.motor();
    if (!pck && motor) { aviso("Este juego se puede jugar en la versión publicada de la app."); return; }
    abrirJugador({ motor, pck: motor ? pck : null, titulo: j.titulo, portada: portadaCasa(j.id) });
  }
  function pintar(): void {
    fila.replaceChildren(...CASA.map((j) => {
      const mb = pesos[j.id];
      return h("article", { class: "casa-tarjeta", role: "listitem" },
        h("button", { class: "casa-tocar", type: "button", "aria-label": `Jugar a ${j.titulo}`, onclick: () => jugarCasa(j) },
          h("img", { src: portadaCasa(j.id), alt: "", loading: "lazy", width: "1024", height: "500" }),
          h("span", { class: "casa-pie" },
            h("strong", {}, j.titulo),
            h("span", { class: "small" }, j.genero + (mb ? ` · ${mb} MB` : "")),
            h("span", { class: "casa-texto small" }, j.texto),
            h("span", { class: "gal-jugar" }, "▶ Jugar gratis"))),
        j.play ? h("button", { class: "gal-play", type: "button", "aria-label": `${j.titulo} en Google Play`,
          onclick: () => void abrir(`https://play.google.com/store/apps/details?id=${encodeURIComponent(j.play!)}`) }, "Google Play") : null);
    }));
  }
  pintar();
  void disponiblesCasa().then((d) => { Object.assign(pesos, d); if (Object.keys(d).length) pintar(); });
  return h("section", { class: "casa", "aria-label": "Juegos de la casa" },
    h("h2", { class: "galeria-titulo" }, "Hechos con Orquestador"),
    h("p", { class: "muted small" }, "Juegos grandes creados con la fábrica: decenas de niveles, música propia y su historia. Gratis y sin instalar."),
    fila);
}

/** Pestaña «Creaciones»: lo que la gente ha creado y compartido, por formato. */
function panelCreaciones(app: App): { el: HTMLElement; cargar(): void } {
  let formato = "";
  let orden: "top" | "nuevos" = "top";
  let pedido = 0;
  const chips = h("div", { class: "chips desliza", role: "tablist", "aria-label": "Qué tipo de creación" });
  const ordenes = h("div", { class: "chips", role: "tablist", "aria-label": "Orden" });
  const rejilla = h("div", { class: "com-rejilla", role: "list" }, h("p", { class: "muted small" }, "Cargando..."));
  function marcar(cont: HTMLElement, b: Element): void {
    for (const x of cont.children) { x.classList.toggle("activo", x === b); x.setAttribute("aria-selected", String(x === b)); }
  }
  for (const f of FORMATOS_COMUNIDAD) {
    const b = h("button", { class: "chip" + (f === formato ? " activo" : ""), type: "button", role: "tab", "aria-selected": String(f === formato) },
      f ? nombreFormato(f) : "Todo");
    b.addEventListener("click", () => { formato = f; marcar(chips, b); void cargar(); });
    chips.append(b);
  }
  for (const [k, txt] of [["top", "Lo que más gusta"], ["nuevos", "Lo nuevo"]] as ["top" | "nuevos", string][]) {
    const b = h("button", { class: "chip" + (k === orden ? " activo" : ""), type: "button", role: "tab", "aria-selected": String(k === orden) }, txt);
    b.addEventListener("click", () => { orden = k; marcar(ordenes, b); void cargar(); });
    ordenes.append(b);
  }
  const inspirar = (g: ItemGaleria) => (f: string, idea: string) => {
    void g;
    try { localStorage.setItem("orq-crear", f); localStorage.setItem("orq-idea", idea); } catch { /* sin almacenamiento */ }
    app.ir("taller");
  };
  function tarjeta(g: ItemGaleria): HTMLElement {
    const b = h("button", { class: "com-tarjeta", type: "button", role: "listitem", "aria-label": `${g.titulo}, ${nombreFormato(g.formato)}` },
      g.imagen ? h("img", { src: g.imagen, alt: "", loading: "lazy" }) : h("span", { class: "galeria-sin-img", "aria-hidden": "true" }, g.titulo.slice(0, 1)),
      h("span", { class: "com-formato" }, nombreFormato(g.formato)),
      h("span", { class: "galeria-tit" }, g.titulo),
      h("span", { class: "galeria-meta" }, `♥ ${g.megusta}` + (g.autor ? ` · ${g.autor}` : "")));
    b.addEventListener("click", () => fichaGaleria(app, g, inspirar(g)));
    return b;
  }
  async function cargar(): Promise<void> {
    const yo = ++pedido;
    rejilla.replaceChildren(h("p", { class: "muted small" }, "Cargando..."));
    try {
      const items = await app.api.galeria(formato || undefined, orden);
      if (yo !== pedido) return;
      rejilla.replaceChildren(...(items.length ? items.map(tarjeta) : [h("div", { class: "com-vacio" },
        h("p", { class: "muted" }, formato ? `Aún nadie ha compartido ${nombreFormato(formato).toLowerCase()}. Crea la primera y compártela desde su ficha.` : "Aún no hay nada compartido. Crea algo y compártelo desde su ficha."),
        h("button", { class: "btn btn-brass", type: "button", onclick: () => { try { if (formato) localStorage.setItem("orq-crear", formato); } catch { /* */ } app.ir("taller"); } }, "Crear algo"))]));
    } catch (e) {
      if (yo === pedido) rejilla.replaceChildren(bloqueError(e, "No se pudo cargar la galería.", () => void cargar()));
    }
  }
  const el = h("div", { class: "com-panel" }, chips, ordenes, rejilla,
    h("p", { class: "muted small com-nota" }, "¿Quieres salir aquí? En Creaciones, abre lo que has hecho y toca «Compartir en la galería»."));
  return { el, cargar: () => void cargar() };
}

type Orden = "top" | "semana" | "nuevos";

/** Cada cuántas partidas y segundos como mínimo puede salir un anuncio entre partidas. */
const PARTIDAS_ENTRE_ANUNCIOS = 2;
const SEGUNDOS_ENTRE_ANUNCIOS = 90;

export function vistaGaleria(app: App): VistaHecha {
  let orden: Orden = "top";
  let genero = "";
  let busca = "";
  let juegos: JuegoEscaparate[] = [];
  let vivo = true;
  let partidas = 0;
  let ultimoAnuncio = 0;

  const buscar = h("input", { type: "search", class: "gal-buscar", placeholder: "Busca un juego", "aria-label": "Buscar un juego", enterkeyhint: "search" }) as HTMLInputElement;
  const ordenes = h("div", { class: "chips", role: "tablist", "aria-label": "Orden" });
  const generos = h("div", { class: "chips desliza", role: "tablist", "aria-label": "Tipo de juego" });
  const destacado = h("div");
  const rejilla = h("div", { class: "gal-rejilla" }, h("p", { class: "muted small" }, "Cargando..."));

  const cabeza = h("header", { class: "gal-cabeza" }, buscar);
  const creadores = h("section", { class: "sheet gal-creadores" },
    h("h2", {}, "¿Quieres ver tu juego aquí?"),
    h("p", { class: "muted small" }, "Compártelo desde Mis juegos. Cada anuncio que se vea jugando a tu juego te da una parte de lo que paga: la ves en Tuercas y la pasas a tuercas o la cobras."),
    h("button", { class: "btn btn-line", type: "button", onclick: () => app.ir("juegos") }, "Ir a Mis juegos"));

  for (const [k, txt] of [["top", "Lo mejor"], ["semana", "Top de la semana"], ["nuevos", "Lo nuevo"]] as [Orden, string][]) {
    const b = h("button", { class: "chip" + (k === orden ? " activo" : ""), type: "button", role: "tab", "aria-selected": String(k === orden) }, txt);
    b.addEventListener("click", () => {
      orden = k;
      for (const x of ordenes.children) { x.classList.toggle("activo", x === b); x.setAttribute("aria-selected", String(x === b)); }
      void cargar();
    });
    ordenes.append(b);
  }
  buscar.addEventListener("input", () => { busca = buscar.value.trim().toLowerCase(); pintar(); });

  function visibles(): JuegoEscaparate[] {
    if (!busca) return juegos;
    return juegos.filter((j) => `${j.titulo} ${j.autor} ${GENERO[j.genero] ?? j.genero} ${j.resumen}`.toLowerCase().includes(busca));
  }

  /** Tras cada partida: quizás un anuncio, que cuenta para el creador del juego que se acaba de jugar. */
  async function entrePartidas(jugado: JuegoEscaparate): Promise<void> {
    partidas++;
    if (!intersticialDisponible()) return;
    const ahora = Date.now() / 1000;
    if (partidas % PARTIDAS_ENTRE_ANUNCIOS !== 0 || ahora - ultimoAnuncio < SEGUNDOS_ENTRE_ANUNCIOS) return;
    if (await mostrarIntersticial()) {
      ultimoAnuncio = ahora;
      void app.api.anuncioGaleria(jugado.project_id, "intersticial").catch(() => undefined);
    }
  }

  function jugar(j: JuegoEscaparate): void {
    const f = app.api.archivosEscaparate(j);
    const motor = app.api.motor();
    const lista = visibles();
    const i = lista.findIndex((x) => x.project_id === j.project_id);
    const otro = lista.length > 1 ? lista[(i + 1) % lista.length] : null;
    let siguiente = false;
    const web = ((import.meta.env.VITE_WEB as string | undefined) ?? "").replace(/\/$/, "");
    abrirJugador({
      motor, pck: motor ? f.pck : null, titulo: j.titulo, portada: f.portada,
      web: web ? `${web}/jugar.html?j=${j.project_id}` : null,
      siguiente: otro ? () => { siguiente = true; } : undefined,
      alCerrar: () => {
        void entrePartidas(j).finally(() => { if (siguiente && otro && vivo) jugar(otro); });
      },
    });
    void app.api.jugada(j.project_id).catch(() => undefined);
  }

  function poster(j: JuegoEscaparate, grande = false): HTMLElement {
    const f = app.api.archivosEscaparate(j);
    const img = h("img", { class: "gal-portada", alt: "", loading: "lazy", src: f.portada });
    // Sin portada: el icono; sin icono tampoco (o en la demostración), la portada ilustrada de su género.
    img.addEventListener("error", () => {
      if (img.dataset.paso === "2") return;
      if (!img.dataset.paso && f.icono) { img.dataset.paso = "1"; img.src = f.icono; img.classList.add("solo-icono"); return; }
      img.dataset.paso = "2";
      img.classList.remove("solo-icono");
      img.src = `generos_arte/${j.genero}.webp`;
    });
    const corazon = h("button", { class: "gal-megusta", type: "button", "aria-label": `Me gusta (${j.megusta})` }, `♥ ${j.megusta}`);
    corazon.addEventListener("click", async (e) => {
      e.stopPropagation();
      corazon.disabled = true;
      try {
        const n = await app.api.meGusta(j.project_id);
        corazon.textContent = `♥ ${n}`;
        corazon.classList.toggle("activo");
      } catch (err) {
        aviso(mensajeError(err, "No se pudo."));
      }
      corazon.disabled = false;
    });
    const tarjeta = h("article", { class: "gal-poster" + (grande ? " grande" : "") },
      h("button", { class: "gal-tocar", type: "button", "aria-label": `Jugar a ${j.titulo}`, onclick: () => jugar(j) },
        img,
        h("span", { class: "gal-pie" },
          h("strong", {}, j.titulo),
          h("span", { class: "small" }, [GENERO[j.genero] ?? "", j.autor].filter(Boolean).join(" · ")),
          grande ? h("span", { class: "gal-jugar" }, "▶ Jugar") : null)),
      h("span", { class: "gal-jugadas", "aria-label": `${j.jugadas} partidas` }, `▶ ${j.jugadas}`),
      corazon,
      // Publicado en Google Play: insignia que lleva a su ficha.
      j.play ? h("button", { class: "gal-play", type: "button", "aria-label": `${j.titulo} en Google Play`,
        onclick: (e: Event) => { e.stopPropagation(); void abrir(`https://play.google.com/store/apps/details?id=${encodeURIComponent(j.play!)}`); } },
        "Google Play") : null);
    return tarjeta;
  }

  function pintarGeneros(): void {
    const presentes = [...new Set(juegos.map((j) => j.genero))].filter(Boolean);
    if (genero && !presentes.includes(genero)) presentes.unshift(genero);
    generos.replaceChildren(...[["", "Todos"] as [string, string], ...presentes.map((g) => [g, GENERO[g] ?? g] as [string, string])].map(([g, txt]) => {
      const b = h("button", { class: "chip" + (g === genero ? " activo" : ""), type: "button", role: "tab", "aria-selected": String(g === genero) }, txt);
      b.addEventListener("click", () => { genero = g; void cargar(); });
      return b;
    }));
  }

  function pintar(): void {
    const lista = visibles();
    if (!lista.length) {
      destacado.replaceChildren();
      rejilla.replaceChildren(h("p", { class: "muted gal-vacio" }, busca ? "Ningún juego coincide con tu búsqueda." : "Aún no hay juegos de este tipo. ¡Fabrica el primero en el Taller!"));
      return;
    }
    const [primero, ...resto] = lista;
    destacado.replaceChildren(busca ? h("span") : poster(primero, true));
    rejilla.replaceChildren(...(busca ? lista : resto).map((j) => poster(j)));
  }

  async function cargar(): Promise<void> {
    rejilla.replaceChildren(h("p", { class: "muted small" }, "Cargando..."));
    try {
      juegos = await app.api.escaparate(orden, genero || undefined);
    } catch (e) {
      rejilla.replaceChildren(bloqueError(e, "No se pudo cargar la galería.", () => void cargar()));
      return;
    }
    if (!vivo) return;
    if (!genero) pintarGeneros(); else for (const b of generos.children) b.classList.toggle("activo", b.textContent === (GENERO[genero] ?? genero));
    pintar();
  }

  void cargar();
  const creaciones = panelCreaciones(app);
  let creacionesCargadas = false;
  const panelJuegos = h("div", { class: "com-panel" }, filaCasa(app), h("h2", { class: "galeria-titulo" }, "De la comunidad"),
    cabeza, ordenes, generos, destacado, rejilla, creadores);
  const pestanas = h("div", { class: "com-pestanas", role: "tablist", "aria-label": "Comunidad" });
  let pestana: Pestana = "juegos";
  try { if (localStorage.getItem("orq-comunidad") === "creaciones") pestana = "creaciones"; } catch { /* */ }
  function ponerPestana(p: Pestana): void {
    pestana = p;
    try { localStorage.setItem("orq-comunidad", p); } catch { /* */ }
    for (const b of pestanas.children) { const on = (b as HTMLElement).dataset.p === p; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); }
    panelJuegos.hidden = p !== "juegos";
    creaciones.el.hidden = p !== "creaciones";
    if (p === "creaciones" && !creacionesCargadas) { creacionesCargadas = true; creaciones.cargar(); }
  }
  for (const [p, txt] of [["juegos", "Juegos"], ["creaciones", "Apps, webs, canciones y más"]] as [Pestana, string][]) {
    pestanas.append(h("button", { class: "com-pestana", type: "button", role: "tab", "data-p": p, onclick: () => ponerPestana(p) }, txt));
  }
  ponerPestana(pestana);
  return {
    el: h("div", { class: "galeria" }, pestanas, panelJuegos, creaciones.el),
    limpiar: () => { vivo = false; },
  };
}
