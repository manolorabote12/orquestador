// Simula a un jugador «goloso» en varios niveles de Gemas para comprobar que la dificultad sube con calma.
// Uso: npm test (genera .juegos.mjs) y luego node pruebas/dificultad-gemas.mjs
import { gemas as G } from "./.juegos.mjs";
const { N } = G;
function jugarNivel(n, seed) {
  const az = G.semilla(seed), niv = G.nivel(n); let t = G.crear(niv, az); const prog = { puntos: 0, recogidas: Array(6).fill(0) };
  let movs = niv.movs;
  const resolver = (forzar, mov) => { let cad = 0; while (forzar.length || G.grupos(t).length) { cad++; const p = G.explotar(t, cad, mov, forzar); forzar = []; prog.puntos += p.puntos; for (const [, , c] of p.quitadas) if (c < 6) prog.recogidas[c]++; G.caer(t, niv.colores, az); } };
  while (movs > 0 && !G.objetivosCumplidos(niv, t, prog)) {
    let mejor = null, val = -1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const b = [x + dx, y + dy]; if (b[0] >= N || b[1] >= N) continue;
      if (!G.esJugadaValida(t, [x, y], b)) continue;
      const r = G.intercambiar(t, [x, y], b); const v = G.grupos(r).reduce((s, g) => s + g.celdas.length, 0) + (r.esp[y][x] || r.esp[b[1]][b[0]] ? 6 : 0) + (niv.hielo.length ? G.grupos(r).flatMap(g=>g.celdas).filter(([cx,cy])=>t.hielo[cy][cx]>0).length*2 : 0) + az();
      if (v > val) { val = v; mejor = [[x, y], b]; }
    }
    if (!mejor) { G.barajar(t, az); continue; }
    const [a, b] = mejor; const arc = t.esp[a[1]][a[0]] === G.ARCOIRIS || t.esp[b[1]][b[0]] === G.ARCOIRIS; const dos = t.esp[a[1]][a[0]] && t.esp[b[1]][b[0]];
    const r = G.intercambiar(t, a, b); t.tipo = r.tipo; t.esp = r.esp; movs--;
    resolver(arc ? G.celdasArcoiris(t, b, a) : dos ? [a, b] : [], [a, b]);
    if (!G.hayJugada(t)) G.barajar(t, az);
  }
  return G.objetivosCumplidos(niv, t, prog) ? G.estrellasDe(niv, prog.puntos + movs * 250) : 0;
}
for (const n of [5,12,26,30,33,36,38,40,42,46,48,52,56,60,64,68,72,76,80,90,100]) {
  const r = Array.from({ length: 12 }, (_, i) => jugarNivel(n, i + 1));
  const niv = G.nivel(n);
  console.log(`nivel ${n} ${niv.objetivos.map(o => o.tipo).join("+")} col${niv.colores} movs${niv.movs}: gana ${r.filter(x => x).length}/12  estrellas ${r.join("")}`);
}
