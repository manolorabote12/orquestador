import { frasesCofre, planAvisos, euros, huella, ibanValido, importesRetiro, mensajeError, monedas, ocultar, progresoRetiro, validarDestino } from "./.logica.mjs";
let f = 0;
const ok = (n, c, d = "") => { console.log((c ? "  OK   " : "  FALLO ") + n + (c ? "" : `  (${d})`)); if (!c) f++; };
ok("monedas con puntos", monedas(12345) === "12.345", monedas(12345));
ok("euros: 1.234 monedas = 1,23 €", euros(1234).replace(/\s/g, " ") === "1,23 €", euros(1234));
ok("euros redondea hacia abajo", euros(999).startsWith("0,99"), euros(999));
ok("progreso", progresoRetiro({ disponible: 2500, retiro_minimo: 5000 }) === 0.5);
ok("importes que caben", JSON.stringify(importesRetiro({ disponible: 12000, retiro_minimo: 5000, monedas_por_euro: 1000 })) === "[5000,10000]");
ok("importes desde el mínimo del método", JSON.stringify(importesRetiro({ disponible: 2500, retiro_minimo: 1000, monedas_por_euro: 1000 }, 1000)) === "[1000,2000]");
ok("IBAN válido", ibanValido("ES9121000418450200051332"));
ok("IBAN con un número cambiado", !ibanValido("ES9121000418450200051333"));
ok("banco: IBAN con espacios", validarDestino("banco", "es91 2100 0418 4502 0005 1332") === null);
ok("banco: IBAN mal", validarDestino("banco", "ES91 2100 0418 4502 0005 1333")?.includes("no es correcto"));
ok("paypal sin arroba", validarDestino("paypal", "pepe") !== null);
ok("paypal bien", validarDestino("paypal", "pepe@correo.es") === null);
ok("ocultar correo", ocultar("pepe@correo.es") === "pe•••@correo.es");
ok("ocultar IBAN", ocultar("ES91 2100 0418 4502 0005 1332") === "ES91 •••• 1332");
ok("errores en palabras", mensajeError(new Error("P0001: account_too_new")).includes("muy nueva"));
ok("error desconocido", mensajeError("x").includes("Algo ha fallado"));
const h1 = await huella("abc"), h2 = await huella("abc"), h3 = await huella("abd");
ok("huella estable y distinta", h1 === h2 && h1 !== h3 && h1.length === 64);
{ // avisos
  const e = { diario_hecho: false, racha: 4, disponible: 3000, retiro_minimo: 5000, monedas_por_euro: 1000 };
  const manana8 = new Date(2026, 11, 22, 8, 0), tarde = new Date(2026, 11, 22, 21, 0);
  let a = planAvisos(e, manana8, null);
  ok("avisos: cofre hoy a las 10 si aún no lo abrió", a[0].en.getHours() === 10 && a[0].en.getDate() === 22);
  ok("avisos: racha esa misma noche", a.find((x) => x.id === 2)?.en.getHours() === 20);
  ok("avisos: lo que falta para cobrar", /2\.?000/.test(a.find((x) => x.id === 4).titulo), a.find((x) => x.id === 4).titulo);
  a = planAvisos({ ...e, diario_hecho: true }, tarde, { nombre: "Navidad", desde: "2026-12-24T00:00:00+01:00" });
  ok("avisos: abierto → mañana a las 10", a[0].en.getDate() === 23 && a[0].en.getHours() === 10);
  ok("avisos: racha en peligro mañana", a.find((x) => x.id === 2)?.en.getDate() === 23);
  ok("avisos: evento el día que empieza", a.find((x) => x.id === 3)?.en.getDate() === 24);
  a = planAvisos({ ...e, racha: 1 }, tarde, null);
  ok("avisos: sin racha no avisa de racha, a las 21 sin cofre → mañana", !a.some((x) => x.id === 2) && a[0].en.getDate() === 23);
  ok("avisos: todo en el futuro", a.every((x) => x.en > tarde));
}

{ // cofre que habla
  const e = { diario_hecho: false, racha: 4, disponible: 4600, retenido: 0, retiro_minimo: 5000, monedas_por_euro: 1000, anuncios_hoy: 30, anuncios_dia: 30, invitados: 2 };
  let f = frasesCofre(e, 12);
  ok("cofre: primero que lo abras y cuida la racha", f[0].texto.includes("racha de 4") && f[0].pose === "sorprendido");
  ok("cofre: casi para cobrar", f.some((x) => x.texto.startsWith("¡Casi!")));
  ok("cofre: sin anuncios ni invitar si no toca", !f.some((x) => x.texto.includes("anuncio") || x.texto.includes("Invita")));
  f = frasesCofre({ ...e, diario_hecho: true, disponible: 6000 }, 1);
  ok("cofre: ya puede cobrar y es tarde", f[0].pose === "celebrando" && f.some((x) => x.pose === "triste"));
}

console.log(`== ${f} fallos ==`);
process.exit(f ? 1 : 0);
