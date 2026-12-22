// PlayPaga: gana dinero jugando, con ofertas y encuestas. Pantallas: Inicio, Jugar, Ofertas, Retirar y Tú.
// Mascota: el cofre. Estilo cartoon colorido, lluvia de monedas, cofre diario, sonidos y vibración.

import "@fontsource/fredoka/latin-500.css";
import "@fontsource/fredoka/latin-600.css";
import "@fontsource/fredoka/latin-700.css";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/luckiest-guy/latin-400.css";
import "./styles.css";
import { premiosMapa } from "./juegos/mapa";
import { crearApi, extraEvento, type Evento, type Extra, type Album, type Bienvenida, type Juego, type Mision, type Propia } from "./api";
import { alSuperarNivel } from "./juegos/marco";
import { JUEGOS } from "./juegos/indice";
import { PRECARGA } from "./juegos/precargas";
import { esperarArte } from "./juegos/estilo";
import { activarAvisos, avisosActivos, avisosElegidos, avisosPosibles, programarAvisos } from "./avisos";
import { sonar as sonarEf, vibrar as vibrarEf } from "./efectos";
import { contar, fiesta, lluviaMonedas, ponerSonido, sonar, sonidoActivo, vibrar } from "./efectos";
import { frasesCofre, IMPORTES, MINIMOS, euros, huella, importesRetiro, mensajeError, monedas, nombreMovimiento, progresoRetiro, validarDestino,
  type Estado, type Metodo, type Movimiento } from "./logica";
import { abrir, anunciosDisponibles, compartir, idDispositivo, senalesDispositivo, verAnuncio, verIntersticial } from "./nativo";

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
const img = (src: string, clase = "", tam?: number) => h("img", { src, alt: "", class: clase, width: tam, height: tam, draggable: "false" });

const api = crearApi();
const raiz = document.getElementById("app")!;
type Pestana = "inicio" | "jugar" | "ofertas" | "retirar" | "tu";
let pestana: Pestana = "inicio";
let estado: Estado | null = null;
let extra: Extra | null = null;
let yo: string | null = null;

function aviso(texto: string, tipo: "ok" | "error" = "ok"): void {
  if (tipo === "error") { sonar("error"); vibrar("error"); }
  const t = h("div", { class: `aviso ${tipo}`, role: "status" }, texto);
  document.body.append(t);
  setTimeout(() => t.classList.add("fuera"), 2600);
  setTimeout(() => t.remove(), 3100);
}

function cifra(m: number, clase = ""): HTMLElement {
  return h("span", { class: "cifra " + clase }, img("arte/moneda.webp", "moneda"), h("span", { class: "num" }, monedas(m)));
}

/** Gana monedas con efecto: lluvia desde `origen` hasta el saldo y el número subiendo. */
async function celebrar(origen: Element | null, antes: number): Promise<void> {
  const pildora = document.querySelector(".pildora");
  const ahora = estado?.disponible ?? antes;
  const ganado = Math.max(0, ahora - antes);
  if (ganado > 0) {
    const n = pildora?.querySelector(".num");
    const p = lluviaMonedas(ganado, origen, pildora);
    if (n) contar(n, antes, ahora, monedas);
    document.querySelectorAll(".saldo .num").forEach((el) => contar(el, antes, ahora, monedas));
    await p;
  }
}

async function recargar(sinPintar = false): Promise<void> {
  try {
    [estado, extra] = await Promise.all([api.estado(), api.extra().catch(() => extra)]);
    if (avisosActivos()) { const e = estado; void api.evento().catch(() => null).then((ev) => programarAvisos(e, ev)); }
  } catch (e) {
    aviso(mensajeError(e), "error");
  }
  if (!sinPintar) pintar();
}

/** Recarga sin repintar de golpe: así se ve la lluvia de monedas y luego se pinta. */
async function ganar(origen: Element | null): Promise<void> {
  const antes = estado?.disponible ?? 0;
  await recargar(true);
  await celebrar(origen, antes);
  pintar();
}

// ------------------------------------------------------------------ entrar

function pantallaEntrar(): HTMLElement {
  let email = "";
  const caja = h("div", { class: "entrar" });
  const paso1 = () => {
    const input = h("input", { type: "email", placeholder: "tu@correo.com", autocomplete: "email", "aria-label": "Correo" });
    const boton = h("button", { class: "btn amarillo grande", type: "submit" }, "Empezar a ganar");
    const form = h("form", { onsubmit: async (ev: Event) => {
      ev.preventDefault();
      email = input.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { aviso("Escribe un correo válido.", "error"); return; }
      boton.disabled = true;
      try { await api.pedirCodigo(email); paso2(); } catch (e) { aviso(mensajeError(e), "error"); } finally { boton.disabled = false; }
    } }, input, boton);
    caja.replaceChildren(
      h("div", { class: "logo-grande" }, h("span", { class: "play" }, "Play"), h("span", { class: "paga" }, "Paga")),
      img("arte/cofre/hola.webp", "cofre-entrar"),
      h("h1", {}, "Juega, cumple retos y cobra"),
      h("p", { class: "suave" }, "Desde 5 € por PayPal, banco o tarjetas regalo. Sin trucos: 1.000 monedas son 1 €."),
      h("div", { class: "tarjeta" }, form),
      h("p", { class: "mini suave" }, "Mayores de 18. Una cuenta por persona y móvil."));
  };
  const paso2 = () => {
    const input = h("input", { inputmode: "numeric", maxlength: "6", placeholder: "000000", class: "codigo", "aria-label": "Código" });
    const boton = h("button", { class: "btn amarillo grande", type: "submit" }, "Entrar");
    caja.replaceChildren(img("arte/cofre/sorprendido.webp", "cofre-entrar"), h("h1", {}, "Mira tu correo"),
      h("p", { class: "suave" }, `Te hemos enviado un código a ${email}.${api.demo ? " En la demo es 123456." : ""}`),
      h("div", { class: "tarjeta" }, h("form", { onsubmit: async (ev: Event) => {
        ev.preventDefault();
        boton.disabled = true;
        try { await api.entrar(email, input.value.trim()); await arrancar(); } catch (e) { aviso(e instanceof Error && e.message.includes("demo") ? e.message : "Código incorrecto o caducado.", "error"); } finally { boton.disabled = false; }
      } }, input, boton)),
      h("button", { class: "btn enlace", type: "button", onclick: paso1 }, "Usar otro correo"));
    input.focus();
  };
  paso1();
  return caja;
}

/** Justo después del primer cofre (cuando ya sabe qué es): ¿le avisamos cuando esté listo el siguiente? */
function preguntarAvisos(): void {
  const cerrar = () => { modal.classList.add("fuera"); setTimeout(() => modal.remove(), 250); };
  const si = h("button", { class: "btn amarillo grande", type: "button", onclick: async () => {
    const ok = await activarAvisos(true); cerrar();
    if (ok) { aviso("¡Hecho! Te aviso cuando tu cofre esté listo."); void recargar(true); } else aviso("Sin permiso no puedo avisarte. Puedes activarlo en Tú.", "error");
  } }, "Sí, avísame");
  const no = h("button", { class: "btn enlace", type: "button", onclick: () => { void activarAvisos(false); cerrar(); } }, "Ahora no");
  const modal = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "Avisos" },
    h("div", { class: "modal-caja avisos-caja" }, img("arte/cofre/hola.webp", "", 120), h("h2", {}, "¿Te aviso mañana?"),
      h("p", {}, "Te mando un aviso cuando tu cofre esté listo y si tu racha está a punto de apagarse. Nada más."), si, no));
  document.body.append(modal);
  si.focus();
}

// ------------------------------------------------------------------ cofre diario

/** El cofre del día: el premio es fijo y se dice antes (nada de azar, como pide Google Play). */
function abrirCofre(e: Estado): void {
  const premio = e.diario_hoy;
  const cofre = img("arte/cofre_diario_cerrado.webp", "cofre-dia");
  const texto = h("p", { class: "premio-texto" }, `Dentro hay ${premio} monedas`);
  const boton = h("button", { class: "btn amarillo grande" }, "¡Ábrelo!");
  const modal = h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": "Cofre diario" },
    h("div", { class: "modal-caja" }, h("h2", {}, "Cofre del día"), h("div", { class: "rayos" }), cofre, texto, boton));
  const cerrar = () => { modal.classList.add("fuera"); setTimeout(() => modal.remove(), 250); };
  modal.addEventListener("click", (ev) => { if (ev.target === modal) cerrar(); });
  boton.onclick = async () => {
    boton.disabled = true;
    sonar("cofre");
    vibrar("suave");
    cofre.classList.add("temblar");
    const antes = estado?.disponible ?? 0;
    try {
      const r = await api.diario();
      await new Promise((res) => setTimeout(res, 650));
      cofre.classList.remove("temblar");
      cofre.src = "arte/cofre_diario_abierto.webp";
      cofre.classList.add("abierto");
      texto.textContent = `+${r.monedas} monedas · ${r.racha} ${r.racha === 1 ? "día" : "días"} seguidos`;
      fiesta();
      await recargar(true);
      boton.textContent = "¡Genial!";
      boton.disabled = false;
      boton.onclick = async () => {
        cerrar(); await celebrar(document.querySelector(".tarjeta.cofre"), antes); pintar();
        if (avisosPosibles() && !avisosElegidos()) preguntarAvisos();
      };
    } catch (err) {
      cofre.classList.remove("temblar");
      aviso(mensajeError(err), "error");
      cerrar();
    }
  };
  document.body.append(modal);
  boton.focus();
}

// ------------------------------------------------------------------ inicio

function tarjetaCofre(e: Estado): HTMLElement {
  const dias = h("div", { class: "racha-dias", "aria-label": `${e.racha} días seguidos` },
    ...Array.from({ length: 7 }, (_, i) => h("span", { class: i < e.racha ? "si" : i === e.racha && !e.diario_hecho ? "hoy" : "" },
      i < e.racha ? img("arte/racha.webp", "", 22) : String(i + 1))));
  return h("section", { class: "tarjeta cofre" + (e.diario_hecho ? " hecho" : "") },
    img(e.diario_hecho ? "arte/cofre_diario_abierto.webp" : "arte/cofre_diario_cerrado.webp", "cofre-mini" + (e.diario_hecho ? "" : " latido")),
    h("div", { class: "cofre-txt" },
      h("h2", {}, e.diario_hecho ? "Vuelve mañana" : "Tu cofre de hoy"),
      h("p", { class: "mini suave" }, e.diario_hecho ? `Mañana: hasta ${Math.min(e.diario_hoy + 10, 50)} monedas si no rompes la racha.` : `${e.diario_hoy} monedas. Cada día seguido, más.`),
      dias),
    !e.diario_hecho ? h("button", { class: "btn amarillo", onclick: () => abrirCofre(e) }, "Abrir") : null);
}

const FORMAS: { img: string; titulo: string; detalle: (e: Estado) => string; extra: (e: Estado) => string; ir: Pestana; color: string }[] = [
  { img: "arte/ofertas.webp", titulo: "Ofertas", detalle: () => "Instala y juega a apps", extra: () => "hasta 20 €", ir: "ofertas", color: "rosa" },
  { img: "arte/encuestas.webp", titulo: "Encuestas", detalle: () => "Tu opinión, 5-15 min", extra: () => "0,30-2 €", ir: "ofertas", color: "turquesa" },
  { img: "arte/jugar.webp", titulo: "Juegos", detalle: () => extra ? `${extra.minutos_hoy}/${extra.minutos_dia} min pagados hoy` : "Gana mientras juegas", extra: () => `+${extra?.monedas_minuto ?? 1}/min`, ir: "jugar", color: "morado" },
  { img: "arte/invitar.webp", titulo: "Invita", detalle: (e) => `${e.invitados} ${e.invitados === 1 ? "amigo" : "amigos"}`, extra: () => "hasta 15 %", ir: "tu", color: "verde" },
];

const NIVELES: Record<string, { nombre: string; color: string }> = {
  bronce: { nombre: "Bronce", color: "#d98b4a" }, plata: { nombre: "Plata", color: "#9aa7c7" },
  oro: { nombre: "Oro", color: "#ffc93c" }, diamante: { nombre: "Diamante", color: "#5ee0f0" },
};

function insignia(): HTMLElement | null {
  if (!extra) return null;
  const n = NIVELES[extra.nivel.nivel];
  return h("span", { class: "insignia", style: `--nivel:${n.color}` }, `${n.nombre}${extra.nivel.bonus ? ` +${extra.nivel.bonus} %` : ""}`);
}

/** «Primeros pasos»: tres cosas que ya dan monedas por sí mismas y, al acabarlas, un bono fijo una sola vez. */
function tarjetaBienvenida(): HTMLElement {
  const caja = h("section", { class: "tarjeta bienvenida", hidden: true });
  void api.bienvenida().then((b: Bienvenida) => {
    if (b.cobrada) { caja.remove(); return; }
    const pasos = [
      { ok: b.cofre, txt: "Abre tu primer cofre", detalle: "Monedas al momento", ir: () => document.querySelector(".tarjeta.cofre")?.scrollIntoView({ behavior: "smooth", block: "center" }) },
      { ok: b.nivel, txt: "Supera el nivel 1 de un juego", detalle: "Cada nivel paga", ir: () => irA("jugar") },
      { ok: b.minutos >= b.minutos_pide, txt: `Juega ${b.minutos_pide} minutos`, detalle: `${Math.min(b.minutos, b.minutos_pide)} / ${b.minutos_pide} min`, ir: () => irA("jugar") },
    ];
    const hechos = pasos.filter((x) => x.ok).length;
    const listo = hechos === pasos.length;
    caja.hidden = false;
    caja.replaceChildren(
      h("div", { class: "bv-cab" }, img(listo ? "arte/cofre/celebrando.webp" : "arte/cofre/hola.webp", "bv-cofre", 86),
        h("div", {}, h("h2", {}, listo ? "¡Lo has conseguido!" : "Primeros pasos"),
          h("p", { class: "mini" }, listo ? `Tu bono de bienvenida te espera: ${b.premio} monedas.` : `Haz estas 3 cosas y te regalo ${b.premio} monedas extra.`))),
      h("ol", { class: "bv-pasos" }, ...pasos.map((x) => h("li", { class: x.ok ? "hecho" : "" },
        h("span", { class: "bv-marca", "aria-hidden": "true" }, x.ok ? "✔" : ""),
        h("span", { class: "bv-txt" }, h("strong", {}, x.txt), h("span", { class: "mini suave" }, x.ok ? "Hecho" : x.detalle)),
        x.ok ? null : h("button", { class: "btn blanco", type: "button", onclick: () => { sonar("toque"); x.ir(); } }, "Ir")))),
      h("div", { class: "barra", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "3", "aria-valuenow": String(hechos) },
        h("i", { style: `width:${Math.max(4, Math.round((hechos / 3) * 100))}%` }), h("span", {}, `${hechos} de 3`)),
      listo ? h("button", { class: "btn verde grande", type: "button", onclick: async (ev: Event) => {
        const bt = ev.currentTarget as HTMLButtonElement; bt.disabled = true;
        try { await api.bienvenidaReclamar(); await ganar(bt); } catch (er) { bt.disabled = false; aviso(mensajeError(er), "error"); }
      } }, img("arte/moneda.webp", "moneda"), `Cobrar ${b.premio} monedas`) : "");
  }).catch(() => caja.remove());
  return caja;
}

function seccionMisiones(): HTMLElement {
  const caja = h("section", { class: "tarjeta misiones" }, h("h2", {}, "Misiones"), h("p", { class: "mini suave" }, "Cargando…"));
  void api.misiones().then((ms) => {
    const fila = (m: Mision) => {
      const lista = m.progreso >= m.objetivo && !m.reclamada;
      const pct = Math.round((Math.min(m.progreso, m.objetivo) / m.objetivo) * 100);
      return h("li", { class: m.reclamada ? "hecha" : lista ? "lista" : "" },
        h("span", { class: "mis-txt" }, h("strong", {}, m.titulo),
          h("span", { class: "barra fina" }, h("i", { style: `width:${pct}%` })),
          h("span", { class: "mini suave" }, `${monedas(Math.min(m.progreso, m.objetivo))} / ${monedas(m.objetivo)} · ${m.periodo === "dia" ? "hoy" : "esta semana"}`)),
        m.reclamada ? h("span", { class: "etiqueta pagado" }, "Hecha")
          : h("button", { class: "btn " + (lista ? "verde" : "blanco"), disabled: !lista, onclick: async (ev: Event) => {
            const b = ev.currentTarget as HTMLElement;
            try { await api.misionReclamar(m.id); await ganar(b); } catch (er) { aviso(mensajeError(er), "error"); }
          } }, img("arte/moneda.webp", "moneda"), `+${m.premio}`));
    };
    caja.replaceChildren(h("div", { class: "fila" }, h("h2", {}, "Misiones"), h("span", { class: "mini suave" }, "Premio fijo, sin suerte")),
      h("ul", { class: "lista-misiones" }, ...ms.map(fila)));
  }).catch(() => caja.remove());
  return caja;
}

function listaMovimientos(movs: Movimiento[], max: number, porEuro: number): HTMLElement {
  if (!movs.length) return h("div", { class: "vacio" }, img("arte/cofre/triste.webp", "", 110), h("p", { class: "suave" }, "Aún no hay movimientos. ¡Abre tu cofre de hoy!"));
  return h("ul", { class: "movs" }, ...movs.slice(0, max).map((m) => h("li", { class: m.estado === "anulado" ? "anulado" : "" },
    img(m.monedas < 0 ? "arte/retirar.webp" : m.tipo === "encuesta" ? "arte/encuestas.webp" : m.tipo === "anuncio" || m.tipo === "juego" ? "arte/jugar.webp"
      : m.tipo === "diario" ? "arte/racha.webp" : m.tipo === "referido" ? "arte/invitar.webp" : "arte/ofertas.webp", "mov-icono", 36),
    h("span", { class: "mov-txt" }, h("span", {}, nombreMovimiento(m)),
      h("span", { class: "suave mini" }, m.estado === "retenido" && m.libera_en
        ? `En camino · llega el ${new Date(m.libera_en).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}`
        : new Date(m.created_at).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))),
    h("span", { class: "mov-cant " + (m.monedas < 0 ? "menos" : m.estado === "retenido" ? "camino" : "mas") },
      (m.monedas > 0 ? "+" : "") + monedas(m.monedas), h("small", {}, euros(Math.abs(m.monedas), porEuro))))));
}

/** Cobros recientes de otros jugadores (solo retiros pagados de verdad; nombre abreviado). */
function cobrosRecientes(): HTMLElement {
  const caja = h("section", { class: "tarjeta cobros-recientes" });
  caja.hidden = true;
  void api.cobrosRecientes().then((cs) => {
    if (!cs.length) return;
    const hace = (f: string) => { const m = Math.max(1, Math.round((Date.now() - Date.parse(f)) / 60000)); return m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
    const fila = h("div", { class: "cr-fila" }, ...[...cs, ...cs].map((c) => h("span", { class: "cr" },
      img(c.metodo === "paypal" ? "arte/retirar.webp" : c.metodo === "banco" ? "arte/billetes.webp" : "arte/tarjeta.webp", "", 22),
      h("strong", {}, c.quien), ` cobró ${(c.cent / 100).toLocaleString("es-ES", { minimumFractionDigits: c.cent % 100 ? 2 : 0 })} €`,
      h("span", { class: "mini" }, ` · ${c.metodo === "tarjeta" ? c.marca ?? "tarjeta" : c.metodo === "paypal" ? "PayPal" : "banco"} · ${hace(c.cuando)}`))));
    caja.replaceChildren(h("h2", {}, "Cobros recientes"), h("div", { class: "cr-ventana" }, fila));
    caja.hidden = false;
  }).catch(() => { /* sin cobros todavía */ });
  return caja;
}

function quedaTexto(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000)), d = Math.floor(min / 1440), hh = Math.floor((min % 1440) / 60);
  return d ? `${d} d ${hh} h` : hh ? `${hh} h ${min % 60} min` : `${min} min`;
}

/** Aviso del evento de temporada (en marcha o en los próximos 7 días). */
function bannerEvento(): HTMLElement {
  const caja = h("section", { class: "evento-banner", hidden: true });
  void api.evento().then((ev) => {
    if (!ev) return;
    const ahora = Date.now(), en = ahora >= Date.parse(ev.desde);
    const op = { timeZone: "Europe/Madrid" } as const;
    const rango = (a: Date, b: Date) => {
      const mes = (d: Date) => d.toLocaleDateString("es-ES", { ...op, month: "long" }), dia = (d: Date) => d.toLocaleDateString("es-ES", { ...op, day: "numeric" });
      return mes(a) === mes(b) ? `Del ${dia(a)} al ${dia(b)} de ${mes(b)}` : `Del ${dia(a)} de ${mes(a)} al ${dia(b)} de ${mes(b)}`;
    };
    const fin = new Date(Date.parse(ev.hasta) - 1);
    caja.replaceChildren(img("arte/evento/navidad.webp", "evento-img"),
      h("div", {}, h("strong", {}, en ? `¡${ev.nombre} en marcha!` : `Llega ${ev.nombre}`),
        h("p", {}, en ? ev.texto : `${rango(new Date(ev.desde), fin)}: ${ev.texto.charAt(0).toLowerCase() + ev.texto.slice(1)}.`),
        h("span", { class: "mini" }, en ? `Termina en ${quedaTexto(Date.parse(ev.hasta) - ahora)}` : `Empieza en ${quedaTexto(Date.parse(ev.desde) - ahora)}`)));
    caja.classList.toggle("en-marcha", en);
    caja.hidden = false;
  }).catch(() => { /* sin evento */ });
  return caja;
}

/** El cofre de la tarjeta del saldo habla: al entrar dice lo más útil para ti y, si lo tocas, otra cosa. */
let fraseVista = -1;
function mascota(e: Estado): HTMLElement {
  const frases = frasesCofre(e, new Date().getHours());
  const cara = img(`arte/cofre/${frases[0].pose}.webp`, "");
  const globo = h("span", { class: "globo", role: "status" });
  let quita = 0;
  const decir = (i: number, saltar: boolean) => {
    const f = frases[i % frases.length];
    cara.src = `arte/cofre/${f.pose}.webp`;
    globo.textContent = f.texto;
    globo.classList.remove("ve"); void globo.offsetWidth; globo.classList.add("ve");
    if (saltar) { boton.classList.remove("salta"); void boton.offsetWidth; boton.classList.add("salta"); }
    clearTimeout(quita); quita = window.setTimeout(() => globo.classList.remove("ve"), 5200);
  };
  const boton = h("button", { class: "saldo-cofre mascota", type: "button", "aria-label": "El cofre te da un consejo", onclick: () => { sonar("toque"); vibrar("suave"); decir(++fraseVista, true); } }, cara);
  // Habla solo la primera vez que se pinta Inicio en esta visita (después, solo si lo tocas)
  if (fraseVista < 0) { fraseVista = 0; setTimeout(() => decir(0, true), 700); }
  return h("span", { class: "mascota-caja" }, boton, globo);
}

function vistaInicio(e: Estado): HTMLElement {
  const p = progresoRetiro(e);
  const falta = Math.max(0, e.retiro_minimo - e.disponible);
  return h("div", { class: "vista" },
    h("section", { class: "saldo" },
      mascota(e),
      h("p", { class: "saldo-etq" }, "Tu tesoro ", insignia()),
      cifra(e.disponible, "grande"),
      h("p", { class: "euros" }, `= ${euros(e.disponible, e.monedas_por_euro)}`),
      e.retenido ? h("p", { class: "mini en-camino" }, `+${monedas(e.retenido)} en camino`) : null,
      h("div", { class: "barra", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(p * 100)) },
        h("i", { style: `width:${Math.max(4, Math.round(p * 100))}%` }), h("span", {}, falta ? `${Math.round(p * 100)} % para tus ${euros(e.retiro_minimo, e.monedas_por_euro)}` : "¡Listo para cobrar!")),
      !falta ? h("button", { class: "btn verde grande", onclick: () => irA("retirar") }, "Cobrar mi dinero") : null),
    tarjetaBienvenida(),
    bannerEvento(),
    tarjetaCofre(e),
    seccionMisiones(),
    cobrosRecientes(),
    h("section", {}, h("h2", { class: "titulo-sec" }, "Formas de ganar"),
      h("div", { class: "formas" }, ...FORMAS.map((f) => h("button", { class: `forma ${f.color}`, type: "button", onclick: () => { sonar("toque"); irA(f.ir); } },
        img(f.img, "forma-img"), h("strong", {}, f.titulo), h("span", { class: "mini" }, f.detalle(e)), h("span", { class: "forma-extra" }, f.extra(e)))))),
    h("section", { class: "tarjeta" }, h("div", { class: "fila" }, h("h2", {}, "Lo último"), h("button", { class: "btn enlace", onclick: () => irA("tu") }, "Ver todo")),
      listaMovimientos(e.movimientos, 5, e.monedas_por_euro)));
}

// ------------------------------------------------------------------ jugar

function portada(j: Juego): HTMLElement {
  if (j.imagen) return h("img", { src: j.imagen, alt: "", loading: "lazy", class: "portada" + (j.original ? " contener" : ""), style: j.color ? `--fondo-juego:${j.color}` : null });
  let n = 0;
  for (const c of j.titulo) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return h("span", { class: "portada sin-portada", style: `--tono:${n % 360}` }, j.titulo.slice(0, 1));
}

async function mirarAnuncio(boton: HTMLElement, juego?: string): Promise<void> {
  const e = estado!;
  if (e.anuncios_hoy >= e.anuncios_dia) { aviso("Ya has visto todos los anuncios de hoy. ¡Mañana más!", "error"); return; }
  try {
    if (anunciosDisponibles()) {
      const visto = await verAnuncio(yo!, juego);
      if (!visto) { aviso("Mira el anuncio entero para ganar las monedas.", "error"); return; }
      await new Promise((r) => setTimeout(r, 3000)); // Google avisa al servidor en unos segundos.
      await ganar(boton);
    } else if (api.simular) {
      await api.simular("anuncio", e.anuncio_monedas, "Anuncio visto");
      await ganar(boton);
    } else {
      aviso("Los anuncios solo funcionan en la app del móvil.", "error");
    }
  } catch (err) { aviso(err instanceof Error ? err.message : mensajeError(err), "error"); }
}

/** Pantalla de juego: el juego (propio en lienzo, o de la galería en un marco), el reloj de minutos que pagan, un
 *  latido cada 30 s al servidor con los toques de ese rato y un anuncio entre partidas cada pocos minutos. */
async function abrirJugador(j: Juego): Promise<void> {
  let ses: Awaited<ReturnType<typeof api.jugarEmpezar>>;
  try { ses = await api.jugarEmpezar(j.project_id); } catch (er) { aviso(mensajeError(er), "error"); return; }
  let toques = 0, segundos = 0, minutos = ses.minutos_hoy, desdeAnuncio = 0, cerrado = false;
  let info = { hoy: 0, racha: 0, multiplicador: 100, doble_hasta: null as string | null, evento: null as Evento | null | undefined };
  const anillo = h("span", { class: "anillo", style: "--p:0" });
  const rotulo = h("span", { class: "hud-txt" }, "");
  const pintarHud = () => {
    const lleno = minutos >= ses.minutos_dia;
    const mult = info.multiplicador / 100;
    rotulo.replaceChildren(h("strong", {}, lleno ? "Tope de hoy" : `+${Math.round((extra?.monedas_minuto ?? 1) * mult * 10) / 10} por minuto${mult > 1 ? ` (x${mult})` : ""}`), h("span", { class: "mini" }, `${minutos}/${ses.minutos_dia} min hoy`));
  };
  pintarHud();
  const salir = h("button", { class: "btn blanco", type: "button", "aria-label": "Salir del juego" }, "✕");
  const hud = h("div", { class: "hud" }, salir, h("strong", { class: "hud-titulo" }, j.titulo), h("span", { class: "hud-reloj" }, anillo, rotulo));
  const zona = h("div", { class: "jugador-zona" });
  const capa = h("div", { class: "jugador", role: "dialog", "aria-modal": "true", "aria-label": j.titulo }, hud, zona);
  // Barra de ganancias: lo ganado hoy, la racha de días y las monedas x2 por anuncio (que se note que ganas)
  const chipHoy = h("span", { class: "chip-g" }, ""), chipRacha = h("span", { class: "chip-g racha" }, "");
  const botonDoble = h("button", { class: "chip-g doble", type: "button" }, "");
  const chipEvento = h("span", { class: "chip-g evento", hidden: true }, "");
  const barraG = h("div", { class: "barra-ganas" }, chipHoy, chipRacha, chipEvento, botonDoble);
  hud.after(barraG);
  const pintarGanas = () => {
    // El multiplicador local sigue al reloj del x2 (el servidor lo confirma en cada latido)
    const x2 = info.doble_hasta && Date.parse(info.doble_hasta) > Date.now();
    info.multiplicador = Math.round((100 + (info.racha >= 7 ? 25 : info.racha >= 3 ? 10 : 0)) * (x2 ? 2 : 1) * (100 + extraEvento(info.evento, "minutos")) / 100);
    pintarHud();
    chipHoy.replaceChildren(img("arte/moneda.webp", ""), `Hoy +${monedas(info.hoy)}`);
    const exNiv = extraEvento(info.evento, "niveles");
    premiosMapa.nivel = Math.floor(3 * (100 + exNiv) / 100); premiosMapa.diez = Math.floor(33 * (100 + exNiv) / 100);
    const exMin = extraEvento(info.evento, "minutos");
    chipEvento.hidden = !exMin;
    if (exMin && info.evento) { chipEvento.textContent = `🎄 ${info.evento.nombre} · +${exMin} %`; chipEvento.title = info.evento.texto; }
    chipRacha.textContent = info.racha >= 3 ? `🔥 ${info.racha} días · +${info.racha >= 7 ? 25 : 10} %` : `🔥 ${info.racha} ${info.racha === 1 ? "día" : "días"}`;
    chipRacha.title = "Juega días seguidos: desde 3 días +10 % y desde 7 días +25 % por minuto";
    const quedaX2 = info.doble_hasta ? Math.max(0, Date.parse(info.doble_hasta) - Date.now()) : 0;
    botonDoble.classList.toggle("activo", quedaX2 > 0);
    botonDoble.textContent = quedaX2 > 0 ? `x2 · ${Math.floor(quedaX2 / 60000)}:${String(Math.floor(quedaX2 / 1000) % 60).padStart(2, "0")}` : "x2 con anuncio";
  };
  void api.jugarInfo().then((i) => { info = { ...info, ...i }; pintarGanas(); }).catch(() => pintarGanas());
  botonDoble.onclick = async () => {
    try {
      if (anunciosDisponibles()) {
        const visto = await verAnuncio(yo!, "doble");
        if (!visto) { aviso("Mira el anuncio entero para activar las monedas x2.", "error"); return; }
        await new Promise((r) => setTimeout(r, 3000)); // Google avisa al servidor
      } else if (api.simularDoble) await api.simularDoble();
      else { aviso("Los anuncios solo funcionan en la app del móvil.", "error"); return; }
      info = { ...info, ...(await api.jugarInfo()) };
      pintarGanas(); fiesta(); sonar("fanfarria");
      aviso("¡Monedas x2 durante 15 minutos!", "ok");
    } catch (er) { aviso(mensajeError(er), "error"); }
  };
  // Premio fijo al superar un nivel (el servidor comprueba que has jugado de verdad)
  const premioNivel = (monedasNivel: number, n: number) => {
    const caja = h("div", { class: "premio-nivel" }, img("arte/moneda.webp", ""), h("strong", {}, `+${monedas(monedasNivel)}`), h("span", {}, `¡Premio por el nivel ${n}!`));
    capa.append(caja);
    sonar("cofre"); vibrar("exito");
    void lluviaMonedas(Math.min(18, 6 + monedasNivel / 3), caja, chipHoy);
    info.hoy += monedasNivel; pintarGanas();
    setTimeout(() => caja.remove(), 2600);
  };
  alSuperarNivel((juego, n) => {
    void api.logro(juego, n).then((r) => {
      if (r.monedas > 0) premioNivel(r.monedas, n);
      else if (r.motivo === "tope_dia") aviso("Ya cobraste todos los premios de nivel de hoy. ¡Mañana más!", "ok");
    }).catch(() => { /* sin premio, no pasa nada */ });
  });
  const relojX2 = setInterval(() => { if (info.doble_hasta) pintarGanas(); }, 1000);
  document.body.append(capa);
  let partida: { parar(): void } | null = null;
  const contarToque = () => { toques++; };
  if (j.original) {
    const lienzo = h("canvas", { class: "lienzo" });
    zona.append(lienzo);
    const def = JUEGOS.find((d) => d.id === j.project_id);
    // El arte de cada juego se baja al abrirlo (no los 28 MB de los 100 al arrancar)
    if (def) {
      PRECARGA.get(def)?.();
      zona.classList.add("cargando-arte");
      salir.onclick = () => { clearInterval(relojX2); alSuperarNivel(null); capa.remove(); void ganar(null); };
      await esperarArte();
      zona.classList.remove("cargando-arte");
      if (!capa.isConnected) return; // lo cerró mientras cargaba
    }
    partida = def ? def.crear(lienzo, { c: lienzo.getContext("2d")!, ancho: 0, alto: 0, toque: contarToque, sonar: sonarEf, vibrar: vibrarEf, mejor: () => 0, guardarMejor: () => false, nivel: () => {} })
      : null;
  } else if (j.web) {
    zona.append(h("iframe", { src: j.web, title: j.titulo, allow: "autoplay; fullscreen", class: "marco" }));
  }
  const alMensaje = (ev: MessageEvent) => {
    if (ev.data && ev.data.playpaga === "toques") toques += Number(ev.data.n) || 0;
  };
  window.addEventListener("message", alMensaje);
  const reloj = setInterval(() => {
    if (document.hidden) return;
    segundos++;
    desdeAnuncio++;
    anillo.style.setProperty("--p", String((segundos % 60) / 60));
  }, 1000);
  const latido = setInterval(async () => {
    if (document.hidden || cerrado) return;
    const n = toques;
    toques = 0;
    try {
      const r = await api.jugarLatido(ses.sesion, n);
      minutos = r.minutos_hoy;
      pintarHud();
      info = { ...info, hoy: r.hoy ?? info.hoy + r.monedas, racha: r.racha ?? info.racha, multiplicador: r.multiplicador ?? info.multiplicador, doble_hasta: r.doble_hasta ?? null };
      pintarGanas();
      if (r.monedas > 0) { lluviaMonedasMini(r.monedas); }
      if (!r.contado && n < 3) rotulo.classList.add("parado"); else rotulo.classList.remove("parado");
    } catch { /* se reintenta en el siguiente */ }
    if (desdeAnuncio >= ses.anuncio_cada) { desdeAnuncio = 0; void verIntersticial(); }
  }, 30000);
  const lluviaMonedasMini = (m: number) => {
    sonar("moneda");
    const pop = h("span", { class: "hud-pop" }, img("arte/moneda.webp", "moneda"), `+${m}`);
    hud.append(pop);
    setTimeout(() => pop.remove(), 1600);
  };
  salir.onclick = async () => {
    cerrado = true;
    clearInterval(reloj); clearInterval(latido); clearInterval(relojX2);
    alSuperarNivel(null);
    window.removeEventListener("message", alMensaje);
    partida?.parar();
    capa.remove();
    await ganar(null);
  };
}

// ------------------------------------------------------------------ álbum de cromos

const MEDALLAS = [10, 25, 50];
const medallas = (n: number) => MEDALLAS.filter((m) => n >= m).length;

function cromo(j: Juego, n: number, a: Album): HTMLElement {
  const tiene = n >= a.cromo;
  return h("figure", { class: "cromo" + (tiene ? " tiene" : ""), style: j.color ? `--fondo-juego:${j.color}` : null, title: j.titulo },
    j.imagen ? h("img", { src: j.imagen, alt: "", loading: "lazy" }) : h("span", { class: "cromo-letra" }, j.titulo.slice(0, 1)),
    tiene ? null : h("span", { class: "cromo-falta" }, `Nivel ${a.cromo}`),
    h("figcaption", {}, j.titulo),
    h("span", { class: "cromo-medallas", "aria-label": `${medallas(n)} de 3 medallas` }, ...MEDALLAS.map((m) => h("i", { class: n >= m ? "si" : "" }))));
}

/** Pantalla del álbum: un cromo por juego propio (al nivel 5), medallas a los niveles 10/25/50 y un premio fijo cada 10. */
function abrirAlbum(js: Juego[], a: Album): void {
  const propios = js.filter((j) => j.original);
  const tiene = propios.filter((j) => (a.niveles[j.project_id] ?? 0) >= a.cromo).length;
  const cerrar = () => { modal.classList.add("fuera"); setTimeout(() => modal.remove(), 250); };
  const bloques: HTMLElement[] = [];
  const paginas = Math.max(1, Math.floor(propios.length / a.tramo));
  for (let t = 1; t <= paginas; t++) {
    // la última página se lleva los que sobran (p. ej. 11 cromos si hay 101 juegos)
    const trozo = propios.slice((t - 1) * a.tramo, t === paginas ? undefined : t * a.tramo);
    const hechos = Math.min(a.tramo, Math.max(0, tiene - (t - 1) * a.tramo));
    const cobrado = a.cobrados.includes(t);
    const listo = tiene >= t * a.tramo && !cobrado;
    bloques.push(h("section", { class: "album-pagina" },
      h("div", { class: "fila" }, h("h3", {}, `Página ${t}`),
        cobrado ? h("span", { class: "etiqueta pagado" }, `+${a.premio} cobradas`)
          : h("button", { class: "btn " + (listo ? "verde" : "blanco"), disabled: !listo, onclick: async (ev: Event) => {
            const b = ev.currentTarget as HTMLButtonElement; b.disabled = true;
            try { await api.albumReclamar(t); cerrar(); await ganar(null); } catch (er) { b.disabled = false; aviso(mensajeError(er), "error"); }
          } }, img("arte/moneda.webp", "moneda"), listo ? `Cobrar +${a.premio}` : `${hechos}/${a.tramo} · +${a.premio}`)),
      h("div", { class: "album-rejilla" }, ...trozo.map((j) => cromo(j, a.niveles[j.project_id] ?? 0, a)))));
  }
  const modal = h("div", { class: "modal album", role: "dialog", "aria-modal": "true", "aria-label": "Álbum de cromos" },
    h("div", { class: "album-caja" },
      h("header", { class: "album-cab" }, h("button", { class: "btn blanco", type: "button", "aria-label": "Cerrar", onclick: cerrar }, "✕"),
        h("div", {}, h("h2", {}, "Mi álbum"), h("p", { class: "mini" }, `${tiene} de ${propios.length} cromos · supera el nivel ${a.cromo} de un juego para pegar su cromo`))),
      h("p", { class: "mini album-nota" }, `Cada página completa: +${a.premio} monedas. Medallas a los niveles ${MEDALLAS.join(", ")}. Sin sobres ni suerte: cada cromo es el del juego que juegas.`),
      ...bloques));
  document.body.append(modal);
}

function tarjetaAlbum(js: Juego[], a: Album): HTMLElement {
  const propios = js.filter((j) => j.original);
  const tiene = propios.filter((j) => (a.niveles[j.project_id] ?? 0) >= a.cromo).length;
  const sig = Math.min(propios.length, (Math.floor(tiene / a.tramo) + 1) * a.tramo);
  const porCobrar = Math.floor(tiene / a.tramo) - a.cobrados.length;
  return h("button", { class: "tarjeta album-tarjeta", type: "button", onclick: () => { sonar("toque"); abrirAlbum(js, a); } },
    h("span", { class: "album-mini" }, ...propios.slice(0, 3).map((j) => cromo(j, a.niveles[j.project_id] ?? 0, a))),
    h("span", { class: "album-txt" }, h("strong", {}, "Mi álbum de cromos"),
      h("span", { class: "barra fina" }, h("i", { style: `width:${Math.round((tiene / Math.max(1, propios.length)) * 100)}%` })),
      h("span", { class: "mini suave" }, porCobrar > 0 ? `¡Tienes ${porCobrar} ${porCobrar === 1 ? "página" : "páginas"} por cobrar!` : `${tiene}/${propios.length} · te faltan ${sig - tiene} para +${a.premio}`)),
    porCobrar > 0 ? h("span", { class: "punto-aviso" }, String(porCobrar)) : "");
}

// ------------------------------------------------------------------ ranking semanal (solo de honor)

function tarjetaRanking(): HTMLElement {
  const caja = h("section", { class: "tarjeta ranking", hidden: true });
  void api.ranking().then((r) => {
    if (!r.top.length) return;
    const dias = Math.max(0, Math.ceil((Date.parse(r.hasta) - Date.now()) / 864e5));
    let abierto = false;
    const fila = (f: (typeof r.top)[number]) => h("li", { class: (f.yo ? "yo " : "") + (f.puesto <= 3 ? `podio p${f.puesto}` : "") },
      h("span", { class: "rk-puesto" }, String(f.puesto)), h("span", { class: "rk-quien" }, f.yo ? "Tú" : f.quien),
      h("span", { class: "rk-niveles" }, `${f.niveles} ${f.niveles === 1 ? "nivel" : "niveles"}`));
    const pintarR = () => {
      const visibles = abierto ? r.top : r.top.slice(0, 5);
      const yoFuera = r.yo && !visibles.some((f) => f.yo);
      caja.replaceChildren(
        h("div", { class: "fila" }, h("h2", {}, "Ranking de la semana"), h("span", { class: "mini suave" }, dias <= 1 ? "Acaba hoy" : `Quedan ${dias} días`)),
        h("p", { class: "mini suave" }, r.yo ? `Vas el ${r.yo.puesto}.º de ${r.jugadores} con ${r.yo.niveles} niveles. Solo de honor: no da monedas.` : "Supera niveles de los juegos PlayPaga para entrar. Solo de honor."),
        h("ol", { class: "rk-lista" }, ...visibles.map(fila), yoFuera ? h("li", { class: "rk-hueco", "aria-hidden": "true" }, "···") : "",
          yoFuera && r.yo ? fila({ puesto: r.yo.puesto, niveles: r.yo.niveles, quien: "Tú", yo: true }) : ""),
        r.top.length > 5 ? h("button", { class: "btn enlace", type: "button", onclick: () => { abierto = !abierto; pintarR(); } }, abierto ? "Ver menos" : `Ver los ${r.top.length}`) : "");
    };
    pintarR(); caja.hidden = false;
  }).catch(() => caja.remove());
  return caja;
}

function vistaJugar(e: Estado): HTMLElement {
  const quedan = Math.max(0, e.anuncios_dia - e.anuncios_hoy);
  const rejilla = h("div", { class: "juegos" }, h("p", { class: "suave" }, "Cargando juegos…"));
  const hueco = h("div", {});
  void Promise.all([api.juegos(), api.album().catch(() => null)]).then(([js, al]) => {
    if (al) hueco.replaceWith(tarjetaAlbum(js, al));
    const med = (j: Juego) => { const n = al?.niveles[j.project_id] ?? 0; return al && n >= al.cromo ? h("span", { class: "juego-medallas", "aria-label": `${medallas(n)} de 3 medallas` }, ...MEDALLAS.map((m) => h("i", { class: n >= m ? "si" : "" }))) : null; };
    rejilla.replaceChildren(...js.map((j) => h("article", { class: "juego" + (j.original ? " original" : "") }, portada(j),
      j.original ? h("span", { class: "sello" }, "PlayPaga") : null, j.original ? med(j) : null,
      h("div", { class: "juego-txt" }, h("strong", {}, j.titulo), h("span", { class: "mini suave" }, j.original ? j.descripcion ?? "" : j.autor ? `de ${j.autor}` : "")),
      h("div", { class: "juego-acc" },
        j.original || j.web ? h("button", { class: "btn morado", onclick: () => { sonar("toque"); void abrirJugador(j); } }, "Jugar y ganar") : null,
        !j.original ? h("button", { class: "btn amarillo", disabled: !quedan, "aria-label": `Ver anuncio por ${e.anuncio_monedas} monedas`, onclick: (ev: Event) => void mirarAnuncio(ev.currentTarget as HTMLElement, j.project_id) },
          img("arte/moneda.webp", "moneda"), `+${e.anuncio_monedas}`) : null))));
  }).catch((err) => rejilla.replaceChildren(h("p", { class: "suave" }, mensajeError(err))));
  return h("div", { class: "vista" },
    h("header", { class: "cab morado" }, img("arte/jugar.webp", "cab-img"), h("div", {}, h("h1", {}, "Juega y gana"),
      h("p", {}, `Cada minuto que juegas de verdad: +${extra?.monedas_minuto ?? 1} moneda (hasta ${extra?.minutos_dia ?? 60} min al día). Y cada anuncio entero, +${e.anuncio_monedas}.`))),
    bannerEvento(),
    h("div", { class: "tarjeta fila contador" },
      h("div", {}, h("strong", {}, `${e.anuncios_hoy}/${e.anuncios_dia}`), h("span", { class: "mini suave" }, " anuncios hoy"),
        h("div", { class: "barra fina" }, h("i", { style: `width:${Math.round((e.anuncios_hoy / Math.max(1, e.anuncios_dia)) * 100)}%` }))),
      h("button", { class: "btn amarillo", disabled: !quedan, onclick: (ev: Event) => void mirarAnuncio(ev.currentTarget as HTMLElement) }, img("arte/moneda.webp", "moneda"), `Ver uno · +${e.anuncio_monedas}`)),
    hueco,
    tarjetaRanking(),
    rejilla);
}

// ------------------------------------------------------------------ ofertas

function seccionPropias(): HTMLElement {
  const caja = h("section", {}, h("h2", { class: "titulo-sec" }, "Ofertas PlayPaga"));
  void api.propias().then((ps) => {
    if (!ps.length) { caja.remove(); return; }
    caja.append(h("div", { class: "propias" }, ...ps.map((p: Propia) => {
      const entrada = p.verificacion === "auto_orquestador" ? null
        : h("input", { placeholder: p.verificacion === "codigo" ? "Escribe el código" : "Tu usuario o un enlace de prueba", "aria-label": "Prueba" });
      const hecha = p.estado === "aprobada", pendiente = p.estado === "pendiente";
      return h("article", { class: "tarjeta propia" + (hecha ? " hecha" : "") },
        h("div", { class: "fila" }, img(p.imagen ?? "arte/ofertas.webp", "propia-img", 56),
          h("div", { class: "propia-txt" }, h("strong", {}, p.titulo), h("span", { class: "mini suave" }, p.descripcion)),
          h("span", { class: "propia-premio" }, img("arte/moneda.webp", "moneda"), monedas(p.monedas))),
        hecha ? h("p", { class: "mini ok" }, "¡Hecha y cobrada!") : pendiente ? h("p", { class: "mini aviso-mini" }, "La estamos revisando. Te llegará pronto.")
          : h("div", { class: "fila propia-acc" }, p.url ? h("button", { class: "btn blanco", onclick: () => void abrir(p.url!) }, "Ir") : null, entrada,
            h("button", { class: "btn verde", onclick: async (ev: Event) => {
              const b = ev.currentTarget as HTMLElement;
              try {
                const r = await api.propiaReclamar(p.id, entrada?.value);
                if (r.estado === "aprobada") await ganar(b); else { aviso("¡Recibido! La revisamos y te llegan las monedas."); pintar(); }
              } catch (er) { aviso(mensajeError(er), "error"); }
            } }, p.verificacion === "auto_orquestador" ? "Ya lo hice" : "Enviar")));
    })));
  }).catch(() => caja.remove());
  return caja;
}

/** Ofertas de juegos en curso: cada paso pagado (nivel 5, 10, 20…), lo que falta por liberar y reclamar si no llega. */
function seccionEnCurso(): HTMLElement {
  const caja = h("section", { class: "en-curso" });
  const formulario = (o: { proveedor: string; titulo: string }) => {
    const paso = h("input", { type: "text", placeholder: "¿Qué paso? (p. ej. «Llega al nivel 20»)", maxlength: "80" }) as HTMLInputElement;
    const nota = h("textarea", { placeholder: "Cuándo lo hiciste y qué pasó", maxlength: "600", rows: "3" }) as HTMLTextAreaElement;
    const f = h("form", { class: "reclamar" }, paso, nota,
      h("button", { class: "btn morado", type: "submit" }, "Enviar reclamación"),
      h("p", { class: "mini suave" }, "La revisamos con el proveedor. Guarda una captura de tu progreso por si nos la piden."));
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      if (!paso.value.trim()) { aviso("Dinos qué paso no te han pagado.", "error"); return; }
      try { await api.reclamar(o.proveedor, o.titulo, paso.value.trim(), nota.value.trim()); aviso("Reclamación enviada. Te avisamos con lo que diga el proveedor.", "ok"); f.remove(); }
      catch (er) { aviso(mensajeError(er), "error"); }
    };
    return f;
  };
  void api.misOfertas().then((os) => {
    if (!os.length) return;
    caja.replaceChildren(h("h2", { class: "titulo-sec" }, "Tus ofertas en curso"),
      ...os.map((o) => {
        const tarjeta = h("article", { class: "tarjeta oferta-curso" },
          h("div", { class: "oc-cab" }, h("strong", {}, o.titulo), h("span", { class: "oc-total" }, `+${euros(o.monedas)}`)),
          h("ol", { class: "oc-pasos" }, ...o.detalle.map((d) => h("li", { class: d.estado },
            h("span", {}, d.estado === "anulado" ? "✗" : d.estado === "retenido" ? "⏳" : "✓"),
            h("span", { class: "oc-paso" }, (d.titulo.split(" - ")[1] ?? d.titulo)),
            h("span", { class: "oc-m" }, `+${monedas(d.monedas)}`)))),
          o.retenidas > 0 ? h("p", { class: "mini" }, `⏳ ${monedas(o.retenidas)} monedas en camino${o.libera_en ? `, se liberan el ${new Date(o.libera_en).toLocaleDateString("es-ES")}` : ""}.`) : null);
        const boton = h("button", { class: "btn enlace", type: "button" }, "¿Te falta un paso? Reclamar");
        boton.onclick = () => { boton.replaceWith(formulario(o)); };
        tarjeta.append(boton);
        return tarjeta;
      }));
  }).catch(() => { /* sin seguimiento ahora */ });
  return caja;
}

function vistaOfertas(e: Estado): HTMLElement {
  const tarjeta = (p: Estado["proveedores"][number], i: number) => h("button", { class: `prov ${["rosa", "turquesa", "morado", "verde"][i % 4]}`, type: "button", onclick: async (ev: Event) => {
    const b = ev.currentTarget as HTMLElement;
    sonar("toque");
    try {
      const url = await api.muro(p.id);
      if (url) { await abrir(url); return; }
      if (api.simular) {
        const m = p.tipo === "encuestas" ? 450 : 750;
        await api.simular(p.tipo === "encuestas" ? "encuesta" : "oferta", m, p.tipo === "encuestas" ? "Encuesta completada (demo)" : "Oferta completada (demo)");
        await ganar(b);
        return;
      }
      aviso("Este proveedor no está disponible ahora.", "error");
    } catch (err) { aviso(mensajeError(err), "error"); }
  } }, img(p.tipo === "encuestas" ? "arte/encuestas.webp" : "arte/ofertas.webp", "prov-img"),
    h("span", { class: "prov-txt" }, h("strong", {}, p.nombre), h("span", { class: "mini" }, p.tipo === "encuestas" ? "Encuestas pagadas" : "Apps, juegos y registros")),
    h("span", { class: "flecha", "aria-hidden": "true" }, "›"));
  return h("div", { class: "vista" },
    h("header", { class: "cab rosa" }, img("arte/ofertas.webp", "cab-img"), h("div", {}, h("h1", {}, "Ofertas y encuestas"),
      h("p", {}, "Lo que más paga. Mira varios: cada uno tiene ofertas distintas."))),
    !e.proveedores.length ? h("div", { class: "tarjeta vacio" }, img("arte/cofre/sorprendido.webp", "", 110), h("p", {}, "¡Las ofertas llegan muy pronto! Mientras, abre tu cofre y juega.")) : null,
    h("section", { class: "tarjeta extras-ofertas" },
      h("strong", {}, "Te llevas el 75 % de cada oferta, más extras"),
      h("div", { class: "chips-extra" },
        h("span", {}, "🎁 Primera oferta +50 %"), h("span", {}, "⭐ Tu nivel hasta +15 %"), h("span", {}, "🔥 Racha hasta +25 %"))),
    seccionEnCurso(),
    seccionPropias(),
    e.proveedores.length ? h("h2", { class: "titulo-sec" }, "Ofertas y encuestas de nuestros socios") : null,
    h("div", { class: "provs" }, ...e.proveedores.map(tarjeta)),
    h("section", { class: "tarjeta consejos" }, h("h2", {}, "Para que te las paguen"),
      h("ul", {},
        h("li", {}, "Hazla desde este móvil y sin VPN."),
        h("li", {}, "Instala la app desde el enlace de la oferta, no buscándola en Play."),
        h("li", {}, "Las grandes quedan «en camino» unos días mientras el anunciante las confirma."),
        h("li", {}, "Si no te llega un paso, reclámalo en «Tus ofertas en curso»: lo tramitamos nosotros."))));
}

// ------------------------------------------------------------------ retirar

const MARCAS = ["Amazon", "Google Play", "Steam", "Decathlon", "Zalando"];

/** Cobro rápido: tras unos retiros pagados, las ofertas llegan al momento (sin días de espera). */
function chipConfianza(): HTMLElement {
  const caja = h("div", { class: "tarjeta confianza" });
  caja.hidden = true;
  void api.confianza().then((c) => {
    caja.hidden = false;
    caja.replaceChildren(h("strong", {}, c.confianza ? "⚡ Cobro rápido activado" : "⚡ Cobro rápido"),
      h("p", { class: "mini" }, c.confianza ? "Eres de confianza: tus ofertas llegan al momento, sin días de espera."
        : `Con ${c.necesarios} retiros cobrados, tus ofertas llegarán al momento. Llevas ${Math.min(c.retiros_pagados, c.necesarios)} de ${c.necesarios}.`),
      ...(c.confianza ? [] : [h("div", { class: "barra-conf" }, h("span", { style: `width:${Math.min(100, (c.retiros_pagados / c.necesarios) * 100)}%` }))]));
  }).catch(() => { /* sin dato */ });
  return caja;
}

function vistaRetirar(e: Estado): HTMLElement {
  let metodo: Metodo = "paypal";
  let marca = MARCAS[0];
  let minimos = { ...MINIMOS };
  let opciones = importesRetiro(e, minimos[metodo]);
  let cant = opciones[0] ?? minimos[metodo];
  const destino = h("input", { type: "email", placeholder: "Correo de tu PayPal", "aria-label": "Destino del pago" });
  const selMarca = h("select", { "aria-label": "Tarjeta regalo", hidden: true, onchange: (ev: Event) => { marca = (ev.target as HTMLSelectElement).value; } },
    ...MARCAS.map((m) => h("option", { value: m }, m)));
  const boton = h("button", { class: "btn verde grande ancho", type: "button" });
  const pintarBoton = () => { boton.textContent = `Cobrar ${euros(cant, e.monedas_por_euro)}`; boton.disabled = !e.retiros_activos || !opciones.length; };
  const metodos = h("div", { class: "metodos", role: "radiogroup", "aria-label": "Cómo cobrar" },
    ...([["paypal", "PayPal", "arte/retirar.webp"], ["banco", "Banco", "arte/billetes.webp"], ["tarjeta", "Tarjeta regalo", "arte/tarjeta.webp"]] as [Metodo, string, string][]).map(([m, t, i]) =>
      h("button", { type: "button", role: "radio", "aria-checked": String(m === metodo), onclick: (ev: Event) => {
        sonar("toque");
        metodo = m;
        metodos.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b === ev.currentTarget)));
        destino.type = m === "banco" ? "text" : "email";
        destino.placeholder = m === "paypal" ? "Correo de tu PayPal" : m === "banco" ? "IBAN (ES00 0000 0000 …)" : "Correo donde recibir la tarjeta";
        selMarca.hidden = m !== "tarjeta";
        pintarImportes();
      } }, img(i, "", 48), h("span", {}, t), h("span", { class: "mini" }, `desde ${MINIMOS[m] / e.monedas_por_euro} €`))));
  // Las cantidades dependen del método (tarjeta desde 1 €, PayPal desde 2 €, banco desde 5 €)
  const importes = h("div", { class: "importes" });
  const pintarImportes = () => {
    opciones = importesRetiro(e, minimos[metodo]);
    if (!opciones.includes(cant)) cant = opciones[0] ?? minimos[metodo];
    importes.replaceChildren(...IMPORTES.filter((x) => x * e.monedas_por_euro >= minimos[metodo]).map((x) => {
      const m = x * e.monedas_por_euro;
      return h("button", { type: "button", role: "radio", "aria-checked": String(m === cant), disabled: !opciones.includes(m), onclick: (ev: Event) => {
        sonar("toque");
        cant = m;
        importes.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b === ev.currentTarget)));
        pintarBoton();
      } }, h("strong", {}, `${x} €`), h("span", { class: "mini" }, monedas(m)));
    }));
    pintarBoton();
  };
  void api.minimos().then((mn) => { minimos = mn; pintarImportes(); }).catch(() => { /* los de por defecto */ });
  boton.onclick = async () => {
    const err = validarDestino(metodo, destino.value);
    if (err) { aviso(err, "error"); destino.focus(); return; }
    if (!confirm(`¿Cobrar ${euros(cant, e.monedas_por_euro)} por ${metodo === "tarjeta" ? "tarjeta regalo de " + marca : metodo === "banco" ? "transferencia" : "PayPal"}?`)) return;
    boton.disabled = true;
    try {
      await api.pedirRetiro(cant, metodo, destino.value.trim(), metodo === "tarjeta" ? marca : undefined);
      fiesta();
      aviso("¡Pedido! Lo revisamos y te llega en 1-3 días laborables.");
      await recargar();
    } catch (er) { aviso(mensajeError(er), "error"); pintarBoton(); }
  };
  pintarImportes();
  const estadoRetiro: Record<string, string> = { pendiente: "En revisión", aprobado: "Enviando", pagado: "Pagado", rechazado: "Rechazado" };
  const falta = Math.max(0, e.retiro_minimo - e.disponible);
  return h("div", { class: "vista" },
    h("header", { class: "cab verde" }, img("arte/retirar.webp", "cab-img"), h("div", {}, h("h1", {}, "Cobrar"),
      h("p", {}, "Tienes ", h("strong", {}, euros(e.disponible, e.monedas_por_euro)), ` (${monedas(e.disponible)} monedas)`))),
    chipConfianza(),
    !e.retiros_activos ? h("div", { class: "tarjeta aviso-fijo" }, img("arte/cofre/brillo.webp", "", 72), h("p", {}, "Los cobros se abren muy pronto. Todo lo que ganes ahora se queda guardado en tu cofre.")) : null,
    falta && e.retiros_activos ? h("div", { class: "tarjeta aviso-fijo" }, img("arte/cofre/triste.webp", "", 72), h("p", {}, `El mínimo es ${euros(e.retiro_minimo, e.monedas_por_euro)}. Te faltan ${monedas(falta)} monedas: ¡casi!`)) : null,
    h("section", { class: "tarjeta formulario" },
      h("h2", {}, "¿Cómo quieres cobrar?"), metodos, selMarca,
      h("h2", {}, "¿Cuánto?"), importes,
      h("h2", {}, "¿A dónde?"), destino, boton,
      h("p", { class: "mini suave" }, "Revisamos cada cobro para evitar trampas. Si algo no cuadra, las monedas vuelven a tu cofre.")),
    e.retiros.length ? h("section", { class: "tarjeta" }, h("h2", {}, "Tus cobros"), h("ul", { class: "movs" }, ...e.retiros.map((r) => h("li", {},
      img(r.metodo === "tarjeta" ? "arte/tarjeta.webp" : r.metodo === "banco" ? "arte/billetes.webp" : "arte/retirar.webp", "mov-icono", 36),
      h("span", { class: "mov-txt" }, h("span", {}, `${euros(r.monedas, e.monedas_por_euro)} · ${r.metodo === "tarjeta" ? r.marca ?? "Tarjeta" : r.metodo === "banco" ? "Banco" : "PayPal"}`),
        h("span", { class: "suave mini" }, new Date(r.created_at).toLocaleDateString("es-ES") + (r.nota ? ` · ${r.nota}` : ""))),
      h("span", { class: "etiqueta " + r.estado }, estadoRetiro[r.estado] ?? r.estado))))) : null);
}

// ------------------------------------------------------------------ tú

/** Invitar por niveles: tramos con premio fijo por amigos ACTIVOS y el % de comisión que sube. */
function tarjetaReferidos(): HTMLElement {
  const caja = h("section", { class: "tarjeta referidos", hidden: true });
  void api.referidos().then((r) => {
    const sig = r.tramos.find((t) => r.activos < t.invitados);
    caja.hidden = false;
    caja.replaceChildren(
      h("div", { class: "fila" }, h("h2", {}, "Tus invitados"), h("span", { class: "etiqueta" }, `Te llevas el ${r.pct} %`)),
      h("p", { class: "mini suave" }, `${r.activos} activos de ${r.invitados} invitados. Un amigo cuenta como activo cuando ha ganado ${monedas(r.activo_desde)} monedas jugando, con anuncios u ofertas.`),
      h("ol", { class: "ref-tramos" }, ...r.tramos.map((t) => {
        const listo = r.activos >= t.invitados && !t.cobrado;
        const pct = Math.round((Math.min(r.activos, t.invitados) / t.invitados) * 100);
        return h("li", { class: t.cobrado ? "hecho" : listo ? "listo" : "" },
          h("span", { class: "ref-num" }, String(t.invitados)),
          h("span", { class: "ref-txt" }, h("strong", {}, `${t.invitados} ${t.invitados === 1 ? "amigo activo" : "amigos activos"}`),
            h("span", { class: "barra fina" }, h("i", { style: `width:${Math.max(3, pct)}%` })),
            h("span", { class: "mini suave" }, `+${monedas(t.premio)} monedas · comisión ${t.pct} %`)),
          t.cobrado ? h("span", { class: "etiqueta pagado" }, "Cobrado")
            : h("button", { class: "btn " + (listo ? "verde" : "blanco"), disabled: !listo, onclick: async (ev: Event) => {
              const b = ev.currentTarget as HTMLButtonElement; b.disabled = true;
              try { await api.referidoTramo(t.nivel); await ganar(b); } catch (er) { b.disabled = false; aviso(mensajeError(er), "error"); }
            } }, img("arte/moneda.webp", "moneda"), `+${monedas(t.premio)}`));
      })),
      sig ? h("p", { class: "mini" }, `Te faltan ${sig.invitados - r.activos} para el siguiente premio.`) : h("p", { class: "mini" }, "¡Has llegado al nivel más alto!"));
  }).catch(() => caja.remove());
  return caja;
}

function vistaTu(e: Estado): HTMLElement {
  const codigo = h("input", { placeholder: "Código de un amigo", "aria-label": "Código de invitación", autocapitalize: "characters" });
  const interruptor = h("button", { class: "interruptor", role: "switch", "aria-checked": String(sonidoActivo()), onclick: () => {
    const si = !sonidoActivo();
    ponerSonido(si);
    interruptor.setAttribute("aria-checked", String(si));
    if (si) sonar("moneda");
  } }, h("i", {}));
  const interruptorAvisos = h("button", { class: "interruptor", role: "switch", "aria-checked": String(avisosActivos()), onclick: async () => {
    const ok = await activarAvisos(!avisosActivos());
    interruptorAvisos.setAttribute("aria-checked", String(ok));
    if (ok) void recargar(true);
  } }, h("i", {}));
  return h("div", { class: "vista" },
    h("section", { class: "invitar" },
      img("arte/cofre/celebrando.webp", "invitar-cofre"),
      h("h2", {}, "Invita y gana"),
      h("p", { class: "mini" }, "Un % de lo que tus amigos ganen en ofertas y encuestas su primer mes, y premios fijos según cuántos jueguen de verdad. A ellos no se les quita nada."),
      h("p", { class: "codigo-grande" }, e.codigo),
      h("button", { class: "btn amarillo grande", onclick: async () => {
        const r = await compartir(`Gano dinero extra jugando con PlayPaga. Usa mi código ${e.codigo} al entrar:`, "https://playpaga.app");
        if (r === "copiado") aviso("Copiado: pégalo donde quieras");
      } }, "Compartir mi código")),
    tarjetaReferidos(),
    !e.invitado ? h("form", { class: "tarjeta fila", onsubmit: async (ev: Event) => {
      ev.preventDefault();
      try { await api.usarCodigo(codigo.value); aviso("¡Código guardado!"); await recargar(); } catch (er) { aviso(mensajeError(er), "error"); }
    } }, codigo, h("button", { class: "btn morado", type: "submit" }, "Usar")) : null,
    extra ? h("section", { class: "tarjeta nivel" }, h("div", { class: "fila" }, h("h2", {}, "Tu nivel"), insignia()),
      h("p", { class: "mini suave" }, extra.nivel.siguiente
        ? `Te faltan ${monedas(extra.nivel.falta)} monedas ganadas para ${NIVELES[extra.nivel.siguiente].nombre}: cobrarás un ${extra.nivel.siguiente === "plata" ? 5 : extra.nivel.siguiente === "oro" ? 10 : 15} % más en ofertas y encuestas.`
        : "Nivel máximo: un 15 % más en todas las ofertas y encuestas."),
      h("div", { class: "niveles" }, ...(["bronce", "plata", "oro", "diamante"] as const).map((n) =>
        h("span", { class: n === extra!.nivel.nivel ? "actual" : "", style: `--nivel:${NIVELES[n].color}` }, NIVELES[n].nombre)))) : null,
    h("section", { class: "tarjeta fila" }, h("span", {}, h("strong", {}, "Sonidos"), h("br", {}), h("span", { class: "mini suave" }, "Monedas, cofre y fanfarria")), interruptor),
    avisosPosibles() ? h("section", { class: "tarjeta fila" }, h("span", {}, h("strong", {}, "Avisos"), h("br", {}), h("span", { class: "mini suave" }, "Cofre listo y racha en peligro")), interruptorAvisos) : null,
    h("section", { class: "tarjeta" }, h("h2", {}, "Todo tu historial"), listaMovimientos(e.movimientos, 30, e.monedas_por_euro)),
    h("section", { class: "tarjeta reglas" }, h("h2", {}, "Reglas"),
      h("ul", {},
        h("li", {}, h("strong", {}, `${monedas(e.monedas_por_euro)} monedas = 1 €`), ", siempre. El premio del cofre se ve antes de abrirlo: no hay sorteos ni azar."),
        h("li", {}, "Cobra desde 1 € en tarjeta regalo, 2 € por PayPal o 5 € por transferencia."),
        h("li", {}, "Las ofertas las pagan los anunciantes: si una se anula, se descuenta."),
        h("li", {}, "Una cuenta por persona y móvil. Las trampas (VPN, varias cuentas) bloquean la cuenta."),
        h("li", {}, "Solo mayores de 18 años. PlayPaga no es un casino: aquí no se apuesta nada."))),
    !WEB_LEGAL ? null : h("section", { class: "tarjeta legal" },
      h("a", { href: `${WEB_LEGAL}/playpaga-reglas.html`, target: "_blank", rel: "noopener" }, "Reglas del programa de premios"),
      h("a", { href: `${WEB_LEGAL}/playpaga-privacidad.html`, target: "_blank", rel: "noopener" }, "Política de privacidad"),
      h("a", { href: `${WEB_LEGAL}/playpaga-terminos.html`, target: "_blank", rel: "noopener" }, "Términos de uso")),
    h("button", { class: "btn enlace", onclick: async () => { await api.salir(); yo = null; estado = null; pintar(); } }, "Cerrar sesión"),
    h("button", { class: "btn enlace peligro", onclick: () => dialogoBorrar() }, "Borrar mi cuenta"));
}

/** Web donde están las páginas legales (GitHub Pages, variable ORQ_WEB). Sin ella, no se enseñan los enlaces. */
const WEB_LEGAL = ((import.meta.env.VITE_WEB as string | undefined) ?? "").replace(/\/$/, "");

/** Borrar la cuenta: hay que escribir BORRAR; avisa de que se pierden las monedas sin cobrar. */
function dialogoBorrar(): void {
  const entrada = h("input", { type: "text", placeholder: "Escribe BORRAR", autocomplete: "off" }) as HTMLInputElement;
  const aviso = h("p", { class: "mini error" });
  const fondo = h("div", { class: "modal-fondo" });
  const cerrar = () => fondo.remove();
  const boton = h("button", { class: "btn peligro", onclick: async () => {
    if (entrada.value.trim().toUpperCase() !== "BORRAR") { aviso.textContent = "Escribe BORRAR para confirmar."; return; }
    boton.setAttribute("disabled", "");
    try { await api.borrarCuenta(); cerrar(); yo = null; estado = null; pintar(); }
    catch (e) { aviso.textContent = (e as Error).message; boton.removeAttribute("disabled"); }
  } }, "Borrar para siempre") as HTMLButtonElement;
  fondo.append(h("div", { class: "modal tarjeta" },
    h("h2", {}, "¿Borrar tu cuenta?"),
    h("p", {}, "Se borran tu cuenta, tus monedas sin cobrar y tu historial. No se puede deshacer."),
    h("p", { class: "mini suave" }, "Si tienes un cobro en camino, espera a recibirlo antes de borrar."),
    entrada, aviso,
    h("div", { class: "fila" }, h("button", { class: "btn", onclick: cerrar }, "Cancelar"), boton)));
  document.body.append(fondo);
  entrada.focus();
}

// ------------------------------------------------------------------ marco

const PESTANAS: [Pestana, string, string][] = [
  ["inicio", "Inicio", "arte/cofre/hola.webp"],
  ["jugar", "Jugar", "arte/jugar.webp"],
  ["ofertas", "Ofertas", "arte/ofertas.webp"],
  ["retirar", "Cobrar", "arte/retirar.webp"],
  ["tu", "Tú", "arte/invitar.webp"],
];

function irA(p: Pestana): void {
  pestana = p;
  pintar();
  window.scrollTo({ top: 0 });
}

function pintar(): void {
  document.body.dataset.pestana = yo ? pestana : "entrar";
  if (!yo) { raiz.replaceChildren(pantallaEntrar()); return; }
  if (!estado) { raiz.replaceChildren(h("div", { class: "cargando" }, img("arte/cofre/brillo.webp", "latido", 140), h("p", {}, "Abriendo tu cofre…"))); return; }
  const e = estado;
  const vista = pestana === "jugar" ? vistaJugar(e) : pestana === "ofertas" ? vistaOfertas(e) : pestana === "retirar" ? vistaRetirar(e) : pestana === "tu" ? vistaTu(e) : vistaInicio(e);
  const barra = h("nav", { class: "pestanas", "aria-label": "Secciones" }, ...PESTANAS.map(([id, nombre, icono]) =>
    h("button", { type: "button", "aria-current": id === pestana ? "page" : null, onclick: () => { sonar("toque"); irA(id); } }, img(icono, "", 30), h("span", {}, nombre))));
  const cabecera = h("header", { class: "arriba" },
    h("span", { class: "marca" }, h("span", { class: "play" }, "Play"), h("span", { class: "paga" }, "Paga")),
    h("button", { class: "pildora", type: "button", onclick: () => irA("retirar"), "aria-label": `Saldo: ${monedas(e.disponible)} monedas` }, cifra(e.disponible)));
  raiz.replaceChildren(cabecera, h("main", {}, e.bloqueado ? h("p", { class: "tarjeta aviso-fijo" }, "Tu cuenta está en revisión. No puedes ganar ni cobrar hasta que la revisemos.") : null, vista), barra);
}

/** Fondo vivo: el cielo generado con monedas y gemas flotando (CSS; se para con «reducir movimiento»). */
function fondoVivo(): void {
  const f = h("div", { class: "fondo-vivo", "aria-hidden": "true" });
  for (let i = 0; i < 9; i++) {
    const p = i % 3 === 0 ? h("i", { class: "flota destello" }) : img("arte/moneda.webp", "flota");
    p.style.cssText = `left:${(i * 37 + 7) % 92}%;--dur:${9 + (i % 4) * 3}s;--ret:-${i * 1.7}s;--tam:${18 + (i % 3) * 10}px`;
    f.append(p);
  }
  document.body.prepend(f);
}

async function arrancar(): Promise<void> {
  yo = await api.usuario();
  if (yo) {
    pintar();
    try {
      const d = await api.dispositivo(await huella(await idDispositivo()));
      if (!d.ok) aviso("Este móvil ya tiene otra cuenta de PlayPaga: solo se paga a la primera.", "error");
      await api.senales(await senalesDispositivo());
    } catch { /* no bloquea la entrada */ }
    await recargar();
    return;
  }
  pintar();
}

fondoVivo();
if (api.demo) document.body.append(h("div", { class: "demo" }, "Demo: nada es real"));
void arrancar();
