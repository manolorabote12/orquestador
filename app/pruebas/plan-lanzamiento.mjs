// Lanzamiento de 7 días: cada día con su material listo, progreso y el día que toca.
import { diaDeHoy, pendiente, planLanzamiento, recursosJuego } from "./.plan-lanzamiento.mjs";

let fallos = 0;
const check = (n, ok, d = "") => { console.log((ok ? "  OK   " : "  FALLO ") + n + (ok ? "" : `  (${d})`)); if (!ok) fallos++; };

const files = {
  trailer: "u/j/v1/trailer.mp4",
  clip: "u/j/v1/clip.mp4",
  capturas: ["u/j/v1/capturas/01_menu.png", "u/j/v1/capturas/91_partida.png", "u/j/v1/capturas/92_partida.png", "u/j/v1/capturas/93_partida.png"],
  marketing: { videos: [{ estilo: "reto", mp4: "u/m/reto.mp4" }, { estilo: "epico", mp4: "u/m/epico.mp4" }] },
};
const datos = { titulo: "Zorro Bombero", genero: "plataformas", jugar: "https://x/j" };
const p = planLanzamiento(datos, files);
check("7 días, todos con material", p.length === 7 && p.every((d) => d.recurso), p.map((d) => d.recurso?.ruta).join(","));
check("día 1 y 7: el tráiler", p[0].recurso.ruta === files.trailer && p[6].recurso.ruta === files.trailer);
check("día 2: el clip de partida", p[1].recurso.ruta === files.clip);
check("día 3 y 6: fotos de partida reales", /9\d_partida/.test(p[2].recurso.ruta) && /9\d_partida/.test(p[5].recurso.ruta));
check("nunca el mismo vídeo dos días seguidos", p.every((d, i) => i === 0 || d.recurso.tipo !== "video" || p[i - 1].recurso.ruta !== d.recurso.ruta));
check("ya no pide grabar nada", p.every((d) => !/graba/i.test(d.idea)), p.map((d) => d.idea).join(" | "));
check("nombres de archivo limpios", p[0].recurso.nombre === "zorro-bombero-trailer.mp4", p[0].recurso.nombre);
check("los textos siguen siendo los del plan (con el enlace)", p[0].texto.includes("https://x/j"));

const pobre = planLanzamiento(datos, { capturas: [] });
check("sin material: el plan sigue (sin recurso, con la idea de siempre)", pobre.length === 7 && pobre.every((d) => d.recurso === null) && /graba/i.test(pobre[1].idea));
const soloTrailer = planLanzamiento(datos, { trailer: "t.mp4", capturas: ["a/01.png"] });
check("solo tráiler y una captura: todos los días tienen algo", soloTrailer.every((d) => d.recurso), soloTrailer.map((d) => d.recurso?.ruta).join(","));
check("en inglés", planLanzamiento({ ...datos, idioma: "en" }, files)[0].idea.startsWith("Ready: the trailer"));
check("fotos de partida primero", recursosJuego(files).fotos[0].ruta.includes("91_partida"));

const prog = { inicio: "2026-12-10", hechos: [1, 2], titulo: "Z" };
check("día de hoy", diaDeHoy(prog, new Date(2026, 11, 12, 23, 30)) === 3);
check("pendiente: el de hoy", pendiente(prog, new Date(2026, 11, 12)) === 3);
check("pendiente: el primero atrasado", pendiente({ ...prog, hechos: [1, 3] }, new Date(2026, 11, 13)) === 2);
check("al día: nada pendiente", pendiente({ ...prog, hechos: [1, 2, 3] }, new Date(2026, 11, 12)) === null);
check("pasada la semana: lo que falte", pendiente({ ...prog, hechos: [1, 2, 3, 4, 5, 6] }, new Date(2027, 0, 20)) === 7);
check("cambio de mes", diaDeHoy({ inicio: "2026-12-30", hechos: [] }, new Date(2027, 0, 2)) === 4);
console.log(`== ${fallos} fallos ==`);
process.exit(fallos ? 1 : 0);
