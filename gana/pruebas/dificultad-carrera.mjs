// Simula carreras con un piloto automático para ajustar la dificultad.
// Uso: npx esbuild pruebas/dificultad-carrera.mjs --bundle --format=esm --outfile=pruebas/.csim.out.mjs && node pruebas/.csim.out.mjs
import * as C from "../src/juegos/carrera-logica.ts";
function carrera(n, g, torpe) {
  const e = C.nueva(n, g); let choques = 0;
  while (!e.fin && e.t < 300) {
    const sg = C.segmentoEn(e.c, e.z + C.SEG * 3);
    let objetivo = -sg.curva * 0.12;
    for (let k = 1; k < 12; k++) { const s2 = C.segmentoEn(e.c, e.z + C.SEG * k); for (const r of s2.recogibles) if (!r.cogido && r.tipo === "moneda" && k > 3) objetivo = r.x; }
    const giro = Math.max(-1, Math.min(1, (objetivo - e.x) * 3 + (torpe ? Math.sin(e.t * 1.7) * 0.6 : 0)));
    const r = C.avanzar(e, 1 / 60, giro, true); if (r.choque) choques++;
  }
  return `${e.puesto}º t=${e.t.toFixed(0)}s monedas=${e.monedas} choques=${choques} premio=${C.premio(e)}`;
}
const cero = C.garajeNuevo(), medio = { motor: 2, aceleracion: 2, agarre: 2, nitro: 2 }, top = { motor: 5, aceleracion: 5, agarre: 5, nitro: 5 };
for (const n of [1, 2, 4, 6, 8, 10, 14, 20]) console.log(`nivel ${n} ${C.temaDe(n)}: sin mejoras ${carrera(n, cero, false)} | torpe ${carrera(n, cero, true)} | medio ${carrera(n, medio, true)} | top ${carrera(n, top, true)}`);
