// Simula partidas de Burbujas con un jugador que prueba todos los ángulos y elige el mejor tiro.
// Uso: npx esbuild pruebas/dificultad-burbujas.mjs --bundle --format=esm --outfile=pruebas/.bsim.out.mjs && node pruebas/.bsim.out.mjs
import * as B from "../src/juegos/burbujas-logica.ts";
const clon = (t) => JSON.parse(JSON.stringify(t));
function partida(n, seed, torpeza) {
  const az = B.semilla(seed), niv = B.nivel(n), t = B.crear(niv, az);
  let disparos = niv.disparos, actual = B.siguiente(t, niv.colores, az), prox = B.siguiente(t, niv.colores, az), libres = 0, puntos = 0, sin = 0;
  const x0 = B.ANCHO / 2, y0 = 1 + B.FILAS_MAX * B.ALTO_FILA + 2;
  while (disparos > 0) {
    let mejor = null, val = -1;
    for (const bola of [actual, prox]) for (let a = -1.35; a <= 1.35; a += 0.03) {
      const tr = B.trayectoria(t, x0, y0, a); if (!tr.celda) continue;
      const c = clon(t); const r = B.colocar(c, tr.celda[0], tr.celda[1], { ...bola });
      const v = r.explotan.length + r.caen.length * 2 + r.pajaros * 8 - B.filaMasBaja(c) * 0.05 + az() * torpeza;
      if (v > val) { val = v; mejor = { a, celda: tr.celda, bola }; }
    }
    if (!mejor) break;
    if (mejor.bola === prox) [actual, prox] = [prox, actual];
    const r = B.colocar(t, mejor.celda[0], mejor.celda[1], actual);
    disparos--; puntos += r.puntos; libres += r.pajaros;
    if (!r.explotan.length) sin++;
    if (niv.bajaCada && sin >= niv.bajaCada) { B.bajarTecho(t, niv.colores, az); sin = 0; }
    if (B.cumplido(niv, t, libres, puntos)) return { gana: true, estrellas: B.estrellasDe(niv, puntos + disparos * 100), sobran: disparos };
    if (B.perdido(t)) return { gana: false, motivo: "abajo" };
    actual = prox; prox = B.siguiente(t, niv.colores, az);
  }
  return { gana: false, motivo: "sin disparos" };
}
for (const n of [1, 2, 3, 4, 5, 7, 9, 12, 15, 20, 26, 30, 40]) {
  const rs = Array.from({ length: 10 }, (_, i) => partida(n, n * 100 + i + 1, 3));
  const niv = B.nivel(n);
  console.log(`nivel ${n} ${niv.objetivo.tipo} col${niv.colores} filas${niv.filas} disp${niv.disparos}: gana ${rs.filter(r => r.gana).length}/10 ` +
    `estrellas ${rs.map(r => r.gana ? r.estrellas : 0).join("")} sobran ${rs.filter(r=>r.gana).map(r=>r.sobran).join(",")} pierde por ${rs.filter(r=>!r.gana).map(r=>r.motivo).join(",")}`);
}
