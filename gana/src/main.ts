// Orquestador Gana: gana dinero jugando, con ofertas y encuestas. Pantallas: Inicio, Jugar, Ofertas, Retirar y Tú.

import "@fontsource/atkinson-hyperlegible/latin-400";
import "@fontsource/atkinson-hyperlegible/latin-700";
import "@fontsource/big-shoulders-stencil-display/latin-800";
import "./styles.css";
import { crearApi, type Juego } from "./api";
import { euros, huella, importesRetiro, mensajeError, monedas, nombreMovimiento, progresoRetiro, validarDestino,
  type Estado, type Metodo, type Movimiento } from "./logica";
import { abrir, anunciosDisponibles, compartir, idDispositivo, verAnuncio } from "./nativo";

type Hijo = Node | string | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") el.className = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of hijos) if (c != null && c !== false) el.append(c);
  return el;
}

const api = crearApi();
const raiz = document.getElementById("app")!;
type Pestana = "inicio" | "jugar" | "ofertas" | "retirar" | "tu";
let pestana: Pestana = "inicio";
let estado: Estado | null = null;
let yo: string | null = null;

function aviso(texto: string, tipo: "ok" | "error" = "ok"): void {
  const t = h("div", { class: `aviso ${tipo}`, role: "status" }, texto);
  document.body.append(t);
  setTimeout(() => t.classList.add("fuera"), 2600);
  setTimeout(() => t.remove(), 3100);
}

/** Moneda dibujada (para no depender de un emoji que cada móvil pinta distinto). */
function moneda(tam = 20): SVGSVGElement {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", String(tam));
  s.setAttribute("height", String(tam));
  s.setAttribute("aria-hidden", "true");
  s.classList.add("moneda");
  s.innerHTML = '<circle cx="12" cy="12" r="10.5" fill="#f2b84b"/><circle cx="12" cy="12" r="7.6" fill="none" stroke="#a8731c" stroke-width="1.4"/>' +
    '<path d="M12 7.2l1.5 3.1 3.4.5-2.5 2.4.6 3.4L12 15l-3 1.6.6-3.4-2.5-2.4 3.4-.5z" fill="#a8731c"/>';
  return s;
}

function cifra(m: number, clase = ""): HTMLElement {
  return h("span", { class: "cifra " + clase }, moneda(clase.includes("grande") ? 34 : 16), monedas(m));
}

async function recargar(): Promise<void> {
  try {
    estado = await api.estado();
  } catch (e) {
    aviso(mensajeError(e), "error");
  }
  pintar();
}

// ------------------------------------------------------------------ entrar

function pantallaEntrar(): HTMLElement {
  let email = "";
  const caja = h("div", { class: "entrar" });
  const paso1 = () => {
    const input = h("input", { type: "email", placeholder: "tu@correo.com", autocomplete: "email", "aria-label": "Correo" });
    const boton = h("button", { class: "btn principal", type: "submit" }, "Enviarme el código");
    const form = h("form", { onsubmit: async (ev: Event) => {
      ev.preventDefault();
      email = input.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { aviso("Escribe un correo válido.", "error"); return; }
      boton.disabled = true;
      try { await api.pedirCodigo(email); paso2(); } catch (e) { aviso(mensajeError(e), "error"); } finally { boton.disabled = false; }
    } }, input, boton);
    caja.replaceChildren(
      h("img", { src: "chispa/ganando.webp", alt: "", class: "chispa-entrar", width: "180", height: "216" }),
      h("h1", {}, "Gana dinero jugando"),
      h("p", { class: "suave" }, "Juegos, ofertas y encuestas que pagan. Retira desde 5 € por PayPal, banco o tarjetas regalo."),
      form,
      h("p", { class: "mini suave" }, "Mayores de 18. Una cuenta por persona y móvil."));
    input.focus();
  };
  const paso2 = () => {
    const input = h("input", { inputmode: "numeric", maxlength: "6", placeholder: "000000", class: "codigo", "aria-label": "Código" });
    const boton = h("button", { class: "btn principal", type: "submit" }, "Entrar");
    caja.replaceChildren(h("h1", {}, "Mira tu correo"), h("p", { class: "suave" }, `Te hemos enviado un código a ${email}.${api.demo ? " En la demo es 123456." : ""}`),
      h("form", { onsubmit: async (ev: Event) => {
        ev.preventDefault();
        boton.disabled = true;
        try { await api.entrar(email, input.value.trim()); await arrancar(); } catch (e) { aviso(e instanceof Error && e.message.includes("demo") ? e.message : "Código incorrecto o caducado.", "error"); } finally { boton.disabled = false; }
      } }, input, boton),
      h("button", { class: "btn enlace", type: "button", onclick: paso1 }, "Usar otro correo"));
    input.focus();
  };
  paso1();
  return caja;
}

// ------------------------------------------------------------------ inicio

function racha(e: Estado): HTMLElement {
  const dias = h("div", { class: "racha-dias", "aria-hidden": "true" },
    ...Array.from({ length: 7 }, (_, i) => h("i", { class: i < (e.diario_hecho ? e.racha : e.racha) ? "si" : i === e.racha && !e.diario_hecho ? "hoy" : "" })));
  const boton = h("button", { class: "btn principal", disabled: e.diario_hecho, onclick: async () => {
    boton.disabled = true;
    try {
      const r = await api.diario();
      aviso(`+${r.monedas} monedas. ¡${r.racha} ${r.racha === 1 ? "día" : "días"} seguidos!`);
      await recargar();
    } catch (err) { aviso(mensajeError(err), "error"); boton.disabled = false; }
  } }, e.diario_hecho ? "Vuelve mañana" : `Recoger +${e.diario_hoy}`);
  return h("section", { class: "tarjeta racha" },
    h("div", { class: "fila" }, h("div", {}, h("h2", {}, "Racha diaria"),
      h("p", { class: "suave mini" }, e.racha ? `${e.racha} ${e.racha === 1 ? "día seguido" : "días seguidos"}. Cada día seguido, más monedas.` : "Entra cada día: el premio sube con la racha.")), boton),
    dias);
}

function formasDeGanar(e: Estado): HTMLElement {
  const quedan = Math.max(0, e.anuncios_dia - e.anuncios_hoy);
  const fila = (icono: string, titulo: string, detalle: string, extra: string, ir: Pestana | (() => void)) =>
    h("button", { class: "forma", type: "button", onclick: () => (typeof ir === "function" ? ir() : irA(ir)) },
      h("img", { src: icono, alt: "", width: "52", height: "52" }),
      h("span", { class: "forma-txt" }, h("strong", {}, titulo), h("span", { class: "suave mini" }, detalle)),
      h("span", { class: "forma-extra" }, extra));
  return h("section", { class: "formas" }, h("h2", {}, "Formas de ganar"),
    fila("chispa/tuercas.webp", "Ofertas", "Instala y juega a apps, regístrate en servicios", "Hasta 20 €", "ofertas"),
    fila("chispa/hola.webp", "Encuestas", "Da tu opinión en 5-15 minutos", "0,30-2 €", "ofertas"),
    fila("chispa/jugando.webp", "Juega y mira anuncios", quedan ? `Quedan ${quedan} anuncios hoy` : "Vuelve mañana a por más", `+${e.anuncio_monedas} cada uno`, "jugar"),
    fila("chispa/celebrando.webp", "Invita a amigos", "Te llevas el 10 % de lo que ganen el primer mes", `${e.invitados} ${e.invitados === 1 ? "amigo" : "amigos"}`, "tu"));
}

function listaMovimientos(movs: Movimiento[], max: number, porEuro: number): HTMLElement {
  if (!movs.length) return h("p", { class: "suave vacio" }, "Aún no hay movimientos. Empieza por la racha de hoy.");
  return h("ul", { class: "movs" }, ...movs.slice(0, max).map((m) => h("li", { class: m.estado === "anulado" ? "anulado" : "" },
    h("span", { class: "mov-txt" }, h("span", {}, nombreMovimiento(m)),
      h("span", { class: "suave mini" }, m.estado === "retenido" && m.libera_en
        ? `En camino: disponible el ${new Date(m.libera_en).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}`
        : new Date(m.created_at).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))),
    h("span", { class: "mov-cant " + (m.monedas < 0 ? "menos" : m.estado === "retenido" ? "camino" : "mas") },
      (m.monedas > 0 ? "+" : "") + monedas(m.monedas), h("small", {}, euros(Math.abs(m.monedas), porEuro))))));
}

function vistaInicio(e: Estado): HTMLElement {
  const p = progresoRetiro(e);
  const falta = Math.max(0, e.retiro_minimo - e.disponible);
  return h("div", { class: "vista" },
    h("section", { class: "saldo" },
      h("p", { class: "suave mini" }, "Tu saldo"),
      cifra(e.disponible, "grande"),
      h("p", { class: "euros" }, `= ${euros(e.disponible, e.monedas_por_euro)}`),
      e.retenido ? h("p", { class: "suave mini" }, `+ ${monedas(e.retenido)} en camino (el anunciante las está confirmando)`) : null,
      h("div", { class: "barra", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(p * 100)) },
        h("i", { style: `width:${Math.round(p * 100)}%` })),
      h("p", { class: "mini" }, falta ? `Te faltan ${monedas(falta)} monedas para retirar ${euros(e.retiro_minimo, e.monedas_por_euro)}` : "¡Ya puedes retirar!"),
      !falta ? h("button", { class: "btn principal", onclick: () => irA("retirar") }, "Retirar mi dinero") : null),
    racha(e),
    formasDeGanar(e),
    h("section", {}, h("div", { class: "fila" }, h("h2", {}, "Actividad"), h("button", { class: "btn enlace", onclick: () => irA("tu") }, "Ver todo")),
      listaMovimientos(e.movimientos, 5, e.monedas_por_euro)));
}

// ------------------------------------------------------------------ jugar

function portada(j: Juego): HTMLElement {
  if (j.imagen) return h("img", { src: j.imagen, alt: "", loading: "lazy" });
  // Sin imagen: un mosaico con la inicial y un color sacado del título.
  let n = 0;
  for (const c of j.titulo) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return h("span", { class: "sin-portada", style: `--tono:${n % 360}` }, j.titulo.slice(0, 1));
}

async function mirarAnuncio(juego?: string): Promise<void> {
  const e = estado!;
  if (e.anuncios_hoy >= e.anuncios_dia) { aviso("Ya has visto todos los anuncios de hoy. Mañana más.", "error"); return; }
  try {
    if (anunciosDisponibles()) {
      const visto = await verAnuncio(yo!, juego);
      if (!visto) { aviso("Mira el anuncio entero para ganar las monedas.", "error"); return; }
      aviso(`+${e.anuncio_monedas} monedas en unos segundos`);
      setTimeout(() => void recargar(), 4000);
    } else if (api.simular) {
      await api.simular("anuncio", e.anuncio_monedas, "Anuncio visto");
      aviso(`+${e.anuncio_monedas} monedas (demo)`);
      await recargar();
    } else {
      aviso("Los anuncios solo funcionan en la app del móvil.", "error");
    }
  } catch (err) { aviso(err instanceof Error ? err.message : mensajeError(err), "error"); }
}

function vistaJugar(e: Estado): HTMLElement {
  const quedan = Math.max(0, e.anuncios_dia - e.anuncios_hoy);
  const rejilla = h("div", { class: "juegos" }, h("p", { class: "suave" }, "Cargando juegos…"));
  void api.juegos().then((js) => {
    rejilla.replaceChildren(...js.map((j) => h("article", { class: "juego" }, portada(j),
      h("div", { class: "juego-txt" }, h("strong", {}, j.titulo), j.autor ? h("span", { class: "suave mini" }, `de ${j.autor}`) : null),
      h("div", { class: "juego-acc" },
        j.web ? h("button", { class: "btn secundario", onclick: () => void abrir(j.web!) }, "Jugar") : null,
        h("button", { class: "btn principal", disabled: !quedan, onclick: () => void mirarAnuncio(j.project_id) }, moneda(14), `+${e.anuncio_monedas}`)))));
  }).catch((err) => rejilla.replaceChildren(h("p", { class: "suave" }, mensajeError(err))));
  return h("div", { class: "vista" },
    h("header", { class: "cab" }, h("h1", {}, "Juega y gana"),
      h("p", { class: "suave" }, "Juegos hechos por la comunidad de Orquestador. Cada anuncio que ves entero te da monedas.")),
    h("div", { class: "tarjeta fila contador" },
      h("span", {}, h("strong", {}, `${e.anuncios_hoy} de ${e.anuncios_dia}`), " anuncios hoy"),
      h("button", { class: "btn principal", disabled: !quedan, onclick: () => void mirarAnuncio() }, `Ver uno · +${e.anuncio_monedas}`)),
    rejilla);
}

// ------------------------------------------------------------------ ofertas

function vistaOfertas(e: Estado): HTMLElement {
  const tarjeta = (p: Estado["proveedores"][number]) => h("button", { class: "prov", type: "button", onclick: async () => {
    try {
      const url = await api.muro(p.id);
      if (url) { await abrir(url); return; }
      if (api.simular) {
        const m = p.tipo === "encuestas" ? 450 : 750;
        await api.simular(p.tipo === "encuestas" ? "encuesta" : "oferta", m, p.tipo === "encuestas" ? "Encuesta completada (demo)" : "Oferta completada (demo)");
        aviso(`Demo: has completado una ${p.tipo === "encuestas" ? "encuesta" : "oferta"} (+${m})`);
        await recargar();
        return;
      }
      aviso("Este proveedor no está disponible ahora.", "error");
    } catch (err) { aviso(mensajeError(err), "error"); }
  } }, h("span", { class: "prov-icono" }, p.tipo === "encuestas" ? "?" : "+"),
    h("span", { class: "forma-txt" }, h("strong", {}, p.nombre), h("span", { class: "suave mini" }, p.tipo === "encuestas" ? "Encuestas pagadas" : "Apps, juegos y registros")),
    h("span", { class: "forma-extra" }, "Abrir"));
  const ofertas = e.proveedores.filter((p) => p.tipo === "ofertas");
  const encuestas = e.proveedores.filter((p) => p.tipo === "encuestas");
  return h("div", { class: "vista" },
    h("header", { class: "cab" }, h("h1", {}, "Ofertas y encuestas"),
      h("p", { class: "suave" }, "Lo que más paga. Cada proveedor tiene sus propias ofertas: mira varios.")),
    !e.proveedores.length ? h("p", { class: "tarjeta suave" }, "Las ofertas llegan muy pronto. Mientras, gana con la racha y los juegos.") : null,
    ofertas.length ? h("section", {}, h("h2", {}, "Ofertas"), ...ofertas.map(tarjeta)) : null,
    encuestas.length ? h("section", {}, h("h2", {}, "Encuestas"), ...encuestas.map(tarjeta)) : null,
    h("section", { class: "tarjeta consejos" }, h("h2", {}, "Para que te las paguen"),
      h("ul", {},
        h("li", {}, "Haz la oferta desde este móvil y sin VPN."),
        h("li", {}, "Instala la app desde el enlace de la oferta, no buscándola en Play."),
        h("li", {}, "Las grandes quedan «en camino» unos días mientras el anunciante las confirma."),
        h("li", {}, "Si no te llegan, escribe al proveedor desde su propia página: guarda el número de la oferta."))));
}

// ------------------------------------------------------------------ retirar

const MARCAS = ["Amazon", "Google Play", "Steam", "Decathlon", "Zalando"];

function vistaRetirar(e: Estado): HTMLElement {
  let metodo: Metodo = "paypal";
  let marca = MARCAS[0];
  const opciones = importesRetiro(e);
  let cant = opciones[0] ?? e.retiro_minimo;
  const destino = h("input", { type: "email", placeholder: "Correo de tu PayPal", "aria-label": "Destino del pago" });
  const selMarca = h("select", { "aria-label": "Tarjeta regalo", hidden: true, onchange: (ev: Event) => { marca = (ev.target as HTMLSelectElement).value; } },
    ...MARCAS.map((m) => h("option", { value: m }, m)));
  const boton = h("button", { class: "btn principal ancho", type: "button" });
  const pintarBoton = () => { boton.textContent = `Retirar ${euros(cant, e.monedas_por_euro)}`; boton.disabled = !e.retiros_activos || !opciones.length; };
  const metodos = h("div", { class: "segmentos", role: "radiogroup", "aria-label": "Cómo cobrar" },
    ...([["paypal", "PayPal"], ["banco", "Banco"], ["tarjeta", "Tarjeta regalo"]] as [Metodo, string][]).map(([m, t]) =>
      h("button", { type: "button", role: "radio", "aria-checked": String(m === metodo), onclick: (ev: Event) => {
        metodo = m;
        metodos.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b === ev.currentTarget)));
        destino.type = m === "banco" ? "text" : "email";
        destino.placeholder = m === "paypal" ? "Correo de tu PayPal" : m === "banco" ? "IBAN (ES00 0000 0000 …)" : "Correo donde recibir la tarjeta";
        selMarca.hidden = m !== "tarjeta";
      } }, t)));
  const importes = h("div", { class: "segmentos" }, ...[5, 10, 20, 50].map((x) => {
    const m = x * e.monedas_por_euro;
    return h("button", { type: "button", role: "radio", "aria-checked": String(m === cant), disabled: !opciones.includes(m), onclick: (ev: Event) => {
      cant = m;
      importes.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b === ev.currentTarget)));
      pintarBoton();
    } }, `${x} €`);
  }));
  boton.onclick = async () => {
    const err = validarDestino(metodo, destino.value);
    if (err) { aviso(err, "error"); destino.focus(); return; }
    if (!confirm(`¿Retirar ${euros(cant, e.monedas_por_euro)} por ${metodo === "tarjeta" ? "tarjeta regalo de " + marca : metodo === "banco" ? "transferencia" : "PayPal"}?`)) return;
    boton.disabled = true;
    try {
      await api.pedirRetiro(cant, metodo, destino.value.trim(), metodo === "tarjeta" ? marca : undefined);
      aviso("¡Pedido! Lo revisamos y te llega en 1-3 días laborables.");
      await recargar();
    } catch (er) { aviso(mensajeError(er), "error"); pintarBoton(); }
  };
  pintarBoton();
  const estadoRetiro: Record<string, string> = { pendiente: "En revisión", aprobado: "Aprobado, enviando", pagado: "Pagado", rechazado: "Rechazado" };
  return h("div", { class: "vista" },
    h("header", { class: "cab" }, h("h1", {}, "Retirar"),
      h("p", { class: "suave" }, h("span", {}, "Disponible: "), cifra(e.disponible), ` = ${euros(e.disponible, e.monedas_por_euro)}`)),
    !e.retiros_activos ? h("p", { class: "tarjeta aviso-fijo" }, "Los retiros se abren muy pronto. Todo lo que ganes ahora se queda guardado.") : null,
    !opciones.length && e.retiros_activos ? h("p", { class: "tarjeta suave" }, `El mínimo es ${euros(e.retiro_minimo, e.monedas_por_euro)}. Te faltan ${monedas(e.retiro_minimo - e.disponible)} monedas.`) : null,
    h("section", { class: "tarjeta formulario" },
      h("h2", {}, "Cómo quieres cobrar"), metodos, selMarca,
      h("h2", {}, "Cuánto"), importes,
      h("h2", {}, "A dónde"), destino, boton,
      h("p", { class: "mini suave" }, "Revisamos cada retiro para evitar trampas. Si algo no cuadra, las monedas vuelven a tu saldo.")),
    e.retiros.length ? h("section", {}, h("h2", {}, "Tus retiros"), h("ul", { class: "movs" }, ...e.retiros.map((r) => h("li", {},
      h("span", { class: "mov-txt" }, h("span", {}, `${euros(r.monedas, e.monedas_por_euro)} · ${r.metodo === "tarjeta" ? r.marca ?? "Tarjeta" : r.metodo === "banco" ? "Banco" : "PayPal"}`),
        h("span", { class: "suave mini" }, new Date(r.created_at).toLocaleDateString("es-ES") + (r.nota ? ` · ${r.nota}` : ""))),
      h("span", { class: "etiqueta " + r.estado }, estadoRetiro[r.estado] ?? r.estado))))) : null);
}

// ------------------------------------------------------------------ tú

function vistaTu(e: Estado): HTMLElement {
  const codigo = h("input", { placeholder: "Código de un amigo", "aria-label": "Código de invitación", autocapitalize: "characters" });
  return h("div", { class: "vista" },
    h("section", { class: "tarjeta invitar" },
      h("img", { src: "chispa/celebrando.webp", alt: "", width: "96", height: "115" }),
      h("div", {}, h("h2", {}, "Invita y gana el 10 %"),
        h("p", { class: "suave mini" }, "De todo lo que tus amigos ganen en ofertas y encuestas durante su primer mes. A ellos no se les quita nada."),
        h("p", { class: "codigo-grande" }, e.codigo),
        h("button", { class: "btn principal", onclick: async () => {
          const r = await compartir(`Gano dinero extra jugando con Orquestador Gana. Usa mi código ${e.codigo} al entrar:`, "https://orquestador.app/gana");
          if (r === "copiado") aviso("Copiado: pégalo donde quieras");
        } }, "Compartir mi código"))),
    !e.invitado ? h("form", { class: "tarjeta fila", onsubmit: async (ev: Event) => {
      ev.preventDefault();
      try { await api.usarCodigo(codigo.value); aviso("¡Código guardado!"); await recargar(); } catch (er) { aviso(mensajeError(er), "error"); }
    } }, codigo, h("button", { class: "btn secundario", type: "submit" }, "Usar")) : null,
    h("section", {}, h("h2", {}, "Todo tu historial"), listaMovimientos(e.movimientos, 30, e.monedas_por_euro)),
    h("section", { class: "tarjeta reglas" }, h("h2", {}, "Reglas"),
      h("ul", {},
        h("li", {}, h("strong", {}, `${monedas(e.monedas_por_euro)} monedas = 1 €`), ", siempre. No hay sorteos ni premios al azar."),
        h("li", {}, `Retiro mínimo: ${euros(e.retiro_minimo, e.monedas_por_euro)}. Por PayPal, transferencia o tarjeta regalo.`),
        h("li", {}, "Las ofertas las pagan los anunciantes: si una oferta se anula, se descuenta."),
        h("li", {}, "Una cuenta por persona y móvil. Las trampas (VPN, varias cuentas) bloquean la cuenta."),
        h("li", {}, "Solo mayores de 18 años."))),
    h("button", { class: "btn enlace", onclick: async () => { await api.salir(); yo = null; estado = null; pintar(); } }, "Cerrar sesión"));
}

// ------------------------------------------------------------------ marco

const PESTANAS: [Pestana, string, string][] = [
  ["inicio", "Inicio", "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"],
  ["jugar", "Jugar", "M7 8h10a4 4 0 014 4v1a3 3 0 01-5.4 1.8L14.5 13h-5l-1.1 1.8A3 3 0 013 13v-1a4 4 0 014-4zM8 10v3M6.5 11.5h3M16 11h.01M18 12.5h.01"],
  ["ofertas", "Ofertas", "M4 7h16v4H4zM6 11v9h12v-9M12 7v13M12 7c-2-3-6-3-6 0M12 7c2-3 6-3 6 0"],
  ["retirar", "Retirar", "M3 7h18v12H3zM3 11h18M7 15h4"],
  ["tu", "Tú", "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0"],
];

function irA(p: Pestana): void {
  pestana = p;
  pintar();
  window.scrollTo({ top: 0 });
}

function pintar(): void {
  if (!yo) { raiz.replaceChildren(pantallaEntrar()); return; }
  if (!estado) { raiz.replaceChildren(h("p", { class: "cargando suave" }, "Cargando…")); return; }
  const e = estado;
  const vista = pestana === "jugar" ? vistaJugar(e) : pestana === "ofertas" ? vistaOfertas(e) : pestana === "retirar" ? vistaRetirar(e) : pestana === "tu" ? vistaTu(e) : vistaInicio(e);
  const barra = h("nav", { class: "pestanas", "aria-label": "Secciones" }, ...PESTANAS.map(([id, nombre, d]) => {
    const b = h("button", { type: "button", "aria-current": id === pestana ? "page" : null, onclick: () => irA(id) });
    b.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    b.append(h("span", {}, nombre));
    return b;
  }));
  const cabecera = h("header", { class: "arriba" },
    h("span", { class: "marca" }, h("img", { src: "marca-chispa.webp", alt: "", width: "28", height: "28" }), h("b", {}, "Gana")),
    h("button", { class: "pildora", type: "button", onclick: () => irA("retirar"), "aria-label": `Saldo: ${monedas(e.disponible)} monedas` }, cifra(e.disponible)));
  raiz.replaceChildren(cabecera, h("main", {}, e.bloqueado ? h("p", { class: "tarjeta aviso-fijo" }, "Tu cuenta está en revisión. No puedes ganar ni retirar hasta que la revisemos.") : null, vista), barra);
}

async function arrancar(): Promise<void> {
  yo = await api.usuario();
  if (yo) {
    try {
      const d = await api.dispositivo(await huella(await idDispositivo()));
      if (!d.ok) aviso("Este móvil ya tiene otra cuenta de Gana: solo se paga a la primera.", "error");
    } catch { /* no bloquea la entrada */ }
    await recargar();
    return;
  }
  pintar();
}

if (api.demo) document.body.append(h("div", { class: "demo" }, "Demo: nada es real"));
void arrancar();
