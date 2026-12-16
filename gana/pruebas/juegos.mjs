// Lógica de los juegos propios de PlayPaga.
import { deslizarFila, mover, puedeMover, ponerFicha, grupos, nuevo, resolver, hayJugada, intercambiar, N,
  cabe, colocar, vacio, cabeEnAlgunSitio, FORMAS, repartir, robar, tocarCarta, vaAFundacion, ganada, pasoFinal, todoAbierto } from "./.juegos.mjs";
let f = 0;
const ok = (n, c, d = "") => { console.log((c ? "  OK   " : "  FALLO ") + n + (c ? "" : `  (${d})`)); if (!c) f++; };
const sem = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// 2048
ok("fila: 2 2 2 2 → 4 4", JSON.stringify(deslizarFila([2, 2, 2, 2]).fila) === "[4,4,0,0]");
ok("fila: cada ficha se une una vez (4 4 8 → 8 8)", JSON.stringify(deslizarFila([4, 4, 8, 0]).fila) === "[8,8,0,0]");
ok("fila: puntos", deslizarFila([2, 2, 4, 4]).puntos === 12);
const g = [[2, 0, 0, 2], [0, 0, 0, 0], [0, 4, 0, 0], [0, 4, 0, 0]];
ok("derecha", JSON.stringify(mover(g, "der").rejilla[0]) === "[0,0,0,4]");
ok("abajo une la columna", mover(g, "abajo").rejilla[3][1] === 8 && mover(g, "abajo").rejilla[3][0] === 2);
ok("arriba", mover(g, "arriba").rejilla[0][1] === 8);
ok("izquierda", JSON.stringify(mover(g, "izq").rejilla[0]) === "[4,0,0,0]");
ok("sin cambio no cuenta como movimiento", !mover([[2, 4, 2, 4], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], "izq").movido);
ok("tablero bloqueado", !puedeMover([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]));
ok("ficha nueva en hueco", ponerFicha([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 0]], sem(3))[3][3] > 0);

// Gemas
const az = sem(42);
const t = nuevo(az);
ok("tablero nuevo sin grupos hechos y con jugada", grupos(t).size === 0 && hayJugada(t));
let fila = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x + y * 2) % 6));
fila[0][0] = 5; fila[0][1] = 5; fila[0][2] = 5;
ok("detecta fila de 3", grupos(fila).has("0,0") && grupos(fila).has("2,0"));
const r = resolver(fila, sem(7));
ok("resolver quita 3 y rellena", r.quitadas >= 3 && r.tablero.every((f) => f.every((v) => v >= 0 && v < 6)));
ok("las de arriba caen 1", r.caida[0][0] === 1 || r.caida[0][0] === 0);
ok("intercambio no muta el original", intercambiar(t, [0, 0], [1, 0]) !== t && t[0][0] === nuevo(sem(42))[0][0]);

// Bloques
const tb = vacio();
const linea = { celdas: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], color: 1 };
ok("cabe en vacío", cabe(tb, linea, 0, 0) && !cabe(tb, linea, 4, 0));
let c1 = colocar(tb, linea, 0, 7);
c1 = colocar(c1.tab, { celdas: [[0, 0], [1, 0], [2, 0]], color: 2 }, 5, 7);
ok("fila completa se borra", c1.lineas === 1 && c1.tab[7].every((v) => v < 0));
const lleno = vacio().map((f, y) => f.map((_, x) => ((x + y) % 2 ? 1 : -1)));
ok("pieza grande no cabe en tablero salteado", !cabeEnAlgunSitio(lleno, { celdas: FORMAS[5], color: 0 }));

// Solitario
const e0 = repartir(sem(9));
ok("reparto: 28 en columnas, 24 en el mazo", e0.columnas.flat().length === 28 && e0.mazo.length === 24);
ok("solo la última de cada columna boca arriba", e0.columnas.every((c) => c.filter((x) => x.abierta).length === 1 && c[c.length - 1].abierta));
let e1 = e0; for (let i = 0; i < 24; i++) e1 = robar(e1);
ok("robar 24 vacía el mazo", e1.mazo.length === 0 && e1.descarte.length === 24);
ok("robar con mazo vacío lo rehace", robar(e1).mazo.length === 24);
const e2 = { mazo: [], descarte: [{ palo: 1, valor: 1, abierta: true }], fundaciones: [[], [], [], []], columnas: [[], [], [], [], [], [], []], puntos: 0 };
ok("el as va a una fundación", vaAFundacion(e2, e2.descarte[0]) === 0 && tocarCarta(e2, { tipo: "descarte" }).fundaciones[0].length === 1);
const e3 = { mazo: [], descarte: [], fundaciones: [[], [], [], []], puntos: 0,
  columnas: [[{ palo: 0, valor: 8, abierta: false }, { palo: 0, valor: 7, abierta: true }], [{ palo: 1, valor: 8, abierta: true }], [], [], [], [], []] };
const e4 = tocarCarta(e3, { tipo: "columna", i: 0, k: 1 });
ok("7♠ negro va sobre 8♥ rojo y destapa la de debajo", e4 && e4.columnas[1].length === 2 && e4.columnas[0][0].abierta && e4.puntos === 5);
const e5 = { mazo: [], descarte: [], fundaciones: [[], [], [], []], puntos: 0, columnas: [[{ palo: 0, valor: 13, abierta: true }], [], [], [], [], [], []] };
ok("un rey que ya está en la base no se mueve", tocarCarta(e5, { tipo: "columna", i: 0, k: 0 }) === null);
// Partida casi terminada: se completa sola.
const casi = { mazo: [], descarte: [], puntos: 0, fundaciones: [0, 1, 2, 3].map((p) => Array.from({ length: 12 }, (_, v) => ({ palo: p, valor: v + 1, abierta: true }))),
  columnas: [[{ palo: 0, valor: 13, abierta: true }], [{ palo: 1, valor: 13, abierta: true }], [{ palo: 2, valor: 13, abierta: true }], [{ palo: 3, valor: 13, abierta: true }], [], [], []] };
let k = casi, pasos = 0; while (todoAbierto(k) && !ganada(k) && pasos < 10) { k = pasoFinal(k); pasos++; }
ok("se termina sola", ganada(k) && pasos === 4);
console.log(`== ${f} fallos ==`);
process.exit(f ? 1 : 0);
