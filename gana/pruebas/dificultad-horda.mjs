// Simula partidas de Horda con un jugador que huye y recoge cristales. Uso: npx esbuild pruebas/dificultad-horda.mjs --bundle --format=esm --outfile=pruebas/.hsim.out.mjs && node pruebas/.hsim.out.mjs
import * as H from "../src/juegos/horda-logica.ts";
function partida(seed, listo) {
  const az = H.semilla(seed), e = H.nuevo(); let pasos = 0; const t0 = Date.now(); let maxM = 0, heridas = 0; const linea = [];
  while (!e.fin && pasos < 60 * H.DURACION + 10) {
    if (e.pendientes) { const op = H.opciones(e, az); H.elegir(e, listo ? (op.find((o) => H.MEJORAS[o].arma) ?? op[0]) : op[0]); continue; }
    // huye del monstruo más cercano y si no, da vueltas
    let dx = Math.cos(e.t * 0.4), dy = Math.sin(e.t * 0.4);
    let g = null, gd = 1e9; for (const q of e.gemas) { const d = Math.hypot(q.x - e.x, q.y - e.y); if (d < gd) { gd = d; g = q; } }
    if (g && gd < 300) { dx = (g.x - e.x) / gd; dy = (g.y - e.y) / gd; }
    let fx = 0, fy = 0; for (const m of e.monstruos) { const d = Math.hypot(m.x - e.x, m.y - e.y); if (d < 120) { fx -= (m.x - e.x) / (d * d); fy -= (m.y - e.y) / (d * d); } }
    if (fx || fy) { const l = Math.hypot(fx, fy); dx = dx * 0.3 + fx / l; dy = dy * 0.3 + fy / l; }
    const r = H.avanzar(e, 1 / 60, [dx, dy], az); if (r.herido) heridas++; pasos++; if (pasos % 3600 === 0) linea.push(`${e.t|0}s:${e.monstruos.length}m/${e.monstruos.filter(m=>Math.hypot(m.x-e.x,m.y-e.y)<200).length}c`); maxM = Math.max(maxM, e.monstruos.length);
  }
  return `${e.fin || "?"} t=${Math.round(e.t)}s nivel=${e.nivel} muertes=${e.muertes} vida=${Math.round(e.vida)} armas=${JSON.stringify(e.armas)} max=${maxM} ${Date.now() - t0}ms heridas=${heridas} ${linea.join(' ')}`;
}
for (let s = 1; s <= 6; s++) console.log(partida(s, s % 2 === 0));
