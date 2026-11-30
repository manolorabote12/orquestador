// Prueba del motor de flujos (sin red): node prueba_motor.ts
import { comprobarUrl, cronToca, cumple, ejecutar, rellenar, type Json, type Servicios, textoDeHtml, validar, validarCron } from "./motor.ts";

let fallos = 0;
function ok(nombre: string, c: boolean, d: unknown = "") {
  console.log((c ? "  OK    " : "  FALLO ") + nombre + (c ? "" : `  (${typeof d === "string" ? d : JSON.stringify(d)})`));
  if (!c) fallos++;
}

const hechos: { tipo: string; que: Json }[] = [];
const s: Servicios = {
  async ia(pregunta, op) {
    hechos.push({ tipo: "ia", que: pregunta });
    if (op.formato === "json") return { urgente: pregunta.includes("URGENTE"), titulo: "Resumen" };
    return `resumen de: ${pregunta.slice(0, 30)}`;
  },
  async leerWeb(url) { return { texto: "Noticia uno. Noticia dos.", titulo: "Web", enlaces: [url + "/1", url + "/2", url + "/3"] }; },
  async http(metodo, url) { return { estado: 200, datos: { metodo, url, lista: [1, 2] } }; },
  async correo(para, asunto, texto) { hechos.push({ tipo: "correo", que: { para, asunto, texto } }); },
  async telegram(chat, texto) { hechos.push({ tipo: "telegram", que: { chat, texto } }); },
  async guardar(coleccion, datos) { hechos.push({ tipo: "guardar", que: { coleccion, datos } }); return { id: "x1" }; },
  async buscar() { return [{ a: 1 }, { a: 2 }]; },
};

// validar
ok("flujo vacio no vale", validar({}).length > 0);
const malo = validar({ nombre: "x", disparador: { tipo: "hora", cron: "* * * * *" }, pasos: [{ tipo: "volar" }, { tipo: "ia" }, { id: "a", tipo: "fijar", valor: 1 }, { id: "a", tipo: "fijar", valor: 2 }] });
ok("cron cada minuto no vale", malo.some((e) => e.includes("cron")), malo);
ok("tipo de paso desconocido", malo.some((e) => e.includes("pasos[0]")), malo);
ok("ia sin pregunta", malo.some((e) => e.includes("pregunta")), malo);
ok("id repetido", malo.some((e) => e.includes("repetido")), malo);
ok("json sin ejemplo", validar({ nombre: "x", disparador: { tipo: "manual" }, pasos: [{ tipo: "ia", pregunta: "a", formato: "json" }] }).some((e) => e.includes("ejemplo")));
ok("si sin entonces", validar({ nombre: "x", disparador: { tipo: "manual" }, pasos: [{ tipo: "si", condicion: true }] }).some((e) => e.includes("entonces")));

// cron
ok("cron valido", validarCron("0 8 * * 1") === "");
ok("cron con 4 partes", validarCron("0 8 * *") !== "");
ok("cron fuera de rango", validarCron("0 25 * * *") !== "");
const lunes8 = new Date("2026-11-30T07:00:00Z"); // lunes 8:00 en Madrid
ok("lunes a las 8 en Madrid toca", cronToca("0 8 * * 1", lunes8));
ok("a las 9 no toca", !cronToca("0 9 * * 1", lunes8));
ok("martes no toca", !cronToca("0 8 * * 2", lunes8));
ok("cada 15 min (minuto 0)", cronToca("*/15 * * * *", lunes8));
ok("dias laborables", cronToca("0 8 * * 1-5", lunes8));

// plantillas y condiciones
const ctx: Record<string, Json> = { a: { b: [1, 2, 3], t: "hola" }, n: 5 };
ok("plantilla de texto", rellenar("dice {{a.t}} {{n}}", ctx) === "dice hola 5");
ok("plantilla sola conserva el tipo", JSON.stringify(rellenar("{{a.b}}", ctx)) === "[1,2,3]");
ok("cantidad de una lista", rellenar("{{a.b.cantidad}}", ctx) === 3);
ok("plantilla que no existe = vacio", rellenar("x{{no.hay}}y", ctx) === "xy");
ok("condicion mayor", cumple({ valor: "{{n}}", mayor: 3 }, ctx));
ok("condicion contiene", cumple({ valor: "{{a.t}}", contiene: "HOL" }, ctx));
ok("condicion todas/alguna", cumple({ todas: [{ valor: "{{n}}", menor: 10 }, { alguna: [{ valor: "{{n}}", es: 4 }, { valor: "{{n}}", es: 5 }] }] }, ctx));
ok("condicion vacia", cumple({ valor: "{{no.hay}}", vacio: true }, ctx));

// direcciones
for (const u of ["http://localhost:3000", "http://127.0.0.1", "http://10.0.0.1/x", "http://169.254.169.254/latest", "http://[::1]/", "ftp://x.es", "http://2130706433/"]) {
  let bloqueado = false;
  try { comprobarUrl(u); } catch { bloqueado = true; }
  ok(`bloquea ${u}`, bloqueado);
}
let pasa = true;
try { comprobarUrl("https://www.boe.es/diario"); } catch { pasa = false; }
ok("deja una web normal", pasa);

// html
const h = textoDeHtml('<html><title>Hola</title><style>x{}</style><body><p>Uno</p><script>malo()</script><a href="/dos">2</a></body></html>', "https://e.es/a");
ok("texto de html sin scripts", h.texto.includes("Uno") && !h.texto.includes("malo") && h.titulo === "Hola" && h.enlaces[0] === "https://e.es/dos", h);

// ejecutar: noticias -> por cada enlace IA -> si urgente, Telegram; correo de resumen; guardar
const flujo = {
  nombre: "Vigilar noticias",
  disparador: { tipo: "hora", cron: "0 8 * * 1-5" },
  pasos: [
    { id: "web", tipo: "leer_web", url: "https://noticias.example.com" },
    { tipo: "para_cada", lista: "{{web.enlaces}}", como: "enlace", pasos: [
      { id: "analisis", tipo: "ia", pregunta: "¿Es urgente {{enlace}}? {{enlace_n}}", formato: "json", ejemplo: { urgente: false, titulo: "" } },
      { tipo: "si", condicion: { valor: "{{analisis.urgente}}", es: true }, entonces: [{ tipo: "telegram", texto: "URGENTE: {{enlace}}" }] },
    ] },
    { id: "resumen", tipo: "ia", pregunta: "Resume: {{web.texto}}" },
    { tipo: "correo", para: "yo", asunto: "Noticias del {{ahora.fecha}}", texto: "{{resumen}}" },
    { id: "guardado", tipo: "guardar", coleccion: "resumenes", datos: { texto: "{{resumen}}", n: "{{web.enlaces.cantidad}}" } },
    { tipo: "parar", si: { valor: "{{guardado.id}}", es: "x1" }, motivo: "ya guardado" },
    { tipo: "correo", asunto: "no deberia llegar", texto: "x" },
  ],
};
ok("el flujo de ejemplo es valido", validar(flujo).length === 0, validar(flujo));
const r = await ejecutar(flujo, {}, s, lunes8);
ok("ejecuta bien", r.ok, r.error);
ok("para donde se le dice", r.parado === "ya guardado", r.parado);
ok("una IA por enlace + resumen", r.usos_ia === 4, r.usos_ia);
ok("ningun Telegram (nada urgente)", !hechos.some((x) => x.tipo === "telegram"));
const correo = hechos.find((x) => x.tipo === "correo")?.que as Record<string, string>;
ok("correo con la fecha y el resumen", !!correo && correo.asunto.includes("30 de noviembre") && correo.texto.startsWith("resumen de:"), correo);
const g = hechos.find((x) => x.tipo === "guardar")?.que as Record<string, Record<string, Json>>;
ok("guarda con el tipo conservado", g?.datos?.n === 3, g);
ok("no llega al correo de despues de parar", !hechos.some((x) => x.tipo === "correo" && (x.que as Record<string, string>).asunto === "no deberia llegar"));
ok("registro de pasos", r.registro.length >= 10 && r.registro.every((x) => x.ok), r.registro.length);

// Urgente: el disparador manda el texto
const r2 = await ejecutar({ nombre: "x", disparador: { tipo: "webhook" }, pasos: [
  { id: "a", tipo: "ia", pregunta: "{{disparador.texto}}", formato: "json", ejemplo: { urgente: false } },
  { tipo: "si", condicion: "{{a.urgente}}", entonces: [{ tipo: "telegram", chat: "{{disparador.chat}}", texto: "Ojo" }], si_no: [{ tipo: "fijar", id: "nada", valor: 1 }] },
] }, { texto: "URGENTE: se cae la web", chat: "42" }, s);
ok("si con plantilla booleana", r2.ok && hechos.some((x) => x.tipo === "telegram" && (x.que as Record<string, string>).chat === "42"), r2);

// Fallos: un paso que falla para el flujo, salvo si_falla=seguir
const sMal: Servicios = { ...s, async http() { throw new Error("se cayo"); } };
const r3 = await ejecutar({ nombre: "x", disparador: { tipo: "manual" }, pasos: [{ tipo: "http", url: "https://api.example.com" }, { tipo: "fijar", id: "b", valor: 1 }] }, {}, sMal);
ok("un fallo para el flujo", !r3.ok && (r3.error ?? "").includes("se cayo"), r3.error);
const r4 = await ejecutar({ nombre: "x", disparador: { tipo: "manual" }, pasos: [{ tipo: "http", url: "https://api.example.com", si_falla: "seguir" }, { tipo: "fijar", id: "b", valor: 1 }] }, {}, sMal);
ok("si_falla=seguir continua", r4.ok && r4.contexto.b === 1, r4);
const r5 = await ejecutar({ nombre: "x", disparador: { tipo: "manual" }, pasos: [{ tipo: "leer_web", url: "http://169.254.169.254/" }] }, {}, s);
ok("no lee direcciones internas", !r5.ok && (r5.error ?? "").includes("internas"), r5.error);
const r6 = await ejecutar({ nombre: "x", disparador: { tipo: "manual" }, pasos: [{ tipo: "fijar", id: "l", valor: Array.from({ length: 500 }, (_, i) => i) as Json },
  { tipo: "para_cada", lista: "{{l}}", pasos: [{ tipo: "ia", pregunta: "{{elemento}}" }] }] }, {}, s);
ok("tope de IA por ejecucion", !r6.ok && (r6.error ?? "").includes("IA"), r6.error);

console.log(fallos ? `FALLOS: ${fallos}` : "TODO BIEN");
process.exit(fallos ? 1 : 0);
