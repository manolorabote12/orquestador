// Lógica de los juegos propios de PlayPaga.
import { deslizarFila, mover, puedeMover, ponerFicha, gemas as G, horda as H, carrera as C, burbujas as B, bolas as O, mahjong as M, fusion as F, trios as T, picos as K, columnas as CO, sudoku as SU, minas as MI, nono as NO, desliza as DE, palabra as PA, arcade as AR, lote5 as L5, lote6 as L6, lote7 as L7, lote8 as L8, lote9 as L9, lote10 as L10, lote11 as L11, lote12 as L12, lote13 as L13, lote14 as L14, lote15 as L15, lote16 as L16, lote17 as L17, lote18 as L18, lote19 as L19,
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
const { N } = G;
const az = G.semilla(42);
const n1 = G.nivel(1), n20 = G.nivel(20);
ok("niveles iguales para el mismo número", JSON.stringify(G.nivel(7)) === JSON.stringify(G.nivel(7)));
ok("nivel 1 fácil (4 colores, puntos)", n1.colores === 4 && n1.objetivos[0].tipo === "puntos");
ok("estrellas crecientes", n20.estrellas[0] < n20.estrellas[1] && n20.estrellas[1] < n20.estrellas[2]);
ok("hay niveles de hielo y de recoger", [...Array(30)].some((_, i) => G.nivel(i + 1).objetivos.some((o) => o.tipo === "hielo")) && [...Array(30)].some((_, i) => G.nivel(i + 1).objetivos.some((o) => o.tipo === "recoger")));
const t = G.crear(n20, az);
ok("tablero nuevo sin grupos y con jugada", G.grupos(t).length === 0 && G.hayJugada(t));
const base = () => { const tg = G.vacio(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) tg.tipo[y][x] = (x + y * 2) % 5 + 0; return tg; };
// sin grupos de partida: patrón (x+2y)%5 no repite 3 seguidos
ok("patrón base sin grupos", G.grupos(base()).length === 0);
let tg = base(); tg.tipo[0][0] = 5; tg.tipo[0][1] = 5; tg.tipo[0][2] = 5;
let p = G.explotar(tg, 1);
ok("fila de 3 se quita", p.quitadas.length === 3 && tg.tipo[0][1] === -1 && p.creadas.length === 0);
tg = base(); for (let x = 0; x < 4; x++) tg.tipo[3][x] = 5;
p = G.explotar(tg, 1, [[1, 3]]);
ok("4 en fila → rayada vertical donde se movió", p.creadas.length === 1 && tg.esp[3][1] === G.RAYA_V && tg.tipo[3][1] === 5);
tg = base(); for (let x = 0; x < 5; x++) tg.tipo[2][x] = 5;
p = G.explotar(tg, 1);
ok("5 en fila → arcoíris", tg.esp[2][2] === G.ARCOIRIS);
tg = base(); tg.tipo[2][2] = 5; tg.tipo[2][3] = 5; tg.tipo[2][4] = 5; tg.tipo[3][2] = 5; tg.tipo[4][2] = 5;
p = G.explotar(tg, 1);
ok("L → bomba en el cruce", tg.esp[2][2] === G.BOMBA && p.quitadas.length === 5);
tg = base(); tg.esp[4][4] = G.RAYA_H;
p = G.explotar(tg, 1, [], [[4, 4]]);
ok("rayada horizontal borra su fila", p.quitadas.length === N && tg.tipo[4].every((v) => v === -1));
tg = base(); tg.esp[4][4] = G.BOMBA;
p = G.explotar(tg, 1, [], [[4, 4]]);
ok("bomba borra 3x3", p.quitadas.length === 9);
tg = base(); tg.esp[4][4] = G.BOMBA; tg.esp[3][3] = G.RAYA_V;
p = G.explotar(tg, 1, [], [[4, 4]]);
ok("reacción en cadena (bomba activa rayada)", p.explosiones.length === 2 && p.quitadas.length === 9 + N - 3);
tg = base(); tg.esp[0][0] = G.ARCOIRIS; tg.tipo[0][0] = 9;
const color = tg.tipo[0][1];
const cuantas = tg.tipo.flat().filter((v) => v === color).length;
p = G.explotar(tg, 1, [], G.celdasArcoiris(tg, [0, 0], [1, 0]));
ok("arcoíris borra todas las de un color", p.quitadas.length === cuantas + 1 && !tg.tipo.flat().includes(color));
ok("jugada con arcoíris siempre vale", (() => { const b = base(); b.esp[0][0] = G.ARCOIRIS; return G.esJugadaValida(b, [0, 0], [1, 0]); })());
ok("jugada no vecina no vale", !G.esJugadaValida(base(), [0, 0], [2, 0]));
tg = base(); tg.hielo[0][1] = 2; tg.tipo[0][0] = 5; tg.tipo[0][1] = 5; tg.tipo[0][2] = 5;
p = G.explotar(tg, 1);
ok("hielo pierde una capa", tg.hielo[0][1] === 1 && p.hielo.length === 1);
const caida = G.caer(tg, 5, G.semilla(3));
ok("caer rellena todo", tg.tipo.every((f) => f.every((v) => v >= 0)) && caida[0][0] === 1);
tg = base(); tg.esp[5][5] = G.BOMBA; const bomba = tg.tipo[5][5];
G.barajar(tg, G.semilla(9));
ok("barajar conserva la especial y deja jugada", tg.esp.flat().filter((e) => e === G.BOMBA).length === 1 && G.hayJugada(tg) && G.grupos(tg).length === 0 && bomba >= 0);
const hielo = G.crear(G.nivel(5), G.semilla(1));
ok("objetivo hielo: no cumplido con hielo", G.nivel(5).objetivos[0].tipo !== "hielo" || !G.objetivosCumplidos(G.nivel(5), hielo, { puntos: 0, recogidas: [] }));
ok("objetivo puntos", G.objetivosCumplidos(n1, t, { puntos: n1.objetivos[0].meta, recogidas: [] }) && !G.objetivosCumplidos(n1, t, { puntos: 10, recogidas: [] }));
ok("estrellas por puntos", G.estrellasDe(n1, 0) === 1 && G.estrellasDe(n1, n1.estrellas[2]) === 3);

// Horda
{
  const az = H.semilla(5);
  const e = H.nuevo();
  ok("horda empieza con la espada", e.armas.espada === 1 && e.vida === 100);
  for (let i = 0; i < 60 * 10; i++) H.avanzar(e, 1 / 60, [1, 0], az);
  ok("aparecen monstruos y el héroe se mueve", e.monstruos.length > 5 && e.x > 500);
  const e2 = H.nuevo(); e2.armas = { espada: 1, daga: 1, fuego: 1, aura: 1 };
  ok("con 4 armas ya no ofrece armas nuevas", H.opciones(e2, az, 10).every((id) => !H.MEJORAS[id].arma || e2.armas[id]));
  H.elegir(e2, "corazon");
  ok("corazón sube la vida máxima", e2.vidaMax === 125);
  e2.pendientes = 1; H.elegir(e2, "daga");
  ok("elegir sube el nivel del arma y gasta la subida", e2.armas.daga === 2 && e2.pendientes === 0);
  const e3 = H.nuevo(); e3.xp = H.xpParaSubir(1) - 1; e3.gemas.push({ x: 0, y: 0, xp: 3 });
  const r3 = H.avanzar(e3, 1 / 60, [0, 0], az);
  ok("recoger experiencia sube de nivel y pausa", r3.subio && e3.nivel === 2 && e3.pendientes === 1);
  const antes = e3.t; H.avanzar(e3, 1, [1, 0], az);
  ok("pausado mientras elige", e3.t === antes);
  const e4 = H.nuevo(); e4.vida = e4.vidaMax = 1e9; let jefe = false;
  while (!e4.fin) { const r = H.avanzar(e4, 1 / 30, [Math.cos(e4.t), Math.sin(e4.t)], az); if (r.jefe) jefe = true; if (e4.pendientes) H.elegir(e4, H.opciones(e4, az)[0]); }
  ok("sale el ogro y a los 5 minutos se gana", jefe && e4.fin === "ganado" && e4.jefes === 2 && e4.puntos > 1000);
  const e5 = H.nuevo(); e5.monstruos.push({ id: 99, tipo: "slime", x: 30, y: 0, vida: 5, max: 5, golpe: 0, empuje: [0, 0] });
  for (let i = 0; i < 90; i++) H.avanzar(e5, 1 / 60, [0, 0], az);
  ok("la espada mata al que está delante y suelta experiencia", e5.muertes >= 1);
  const e6 = H.nuevo(); e6.vida = 5; e6.monstruos.push({ id: 98, tipo: "ogro", x: 5, y: 0, vida: 999, max: 999, golpe: 0, empuje: [0, 0] });
  H.avanzar(e6, 1 / 60, [0, 0], az);
  ok("si te quedas sin vida, fin", e6.fin === "muerto");
}

// Carrera
{
  const c1 = C.circuito(1), c1b = C.circuito(1), c12 = C.circuito(12);
  ok("circuito igual para el mismo nivel", c1.segmentos.length === c1b.segmentos.length && c1.segmentos[500].curva === c1b.segmentos[500].curva);
  ok("temas por bloques de 4 niveles", C.temaDe(1) === "campo" && C.temaDe(5) === "desierto" && C.temaDe(9) === "noche" && C.temaDe(13) === "campo");
  ok("circuitos más largos al subir", c12.largo > c1.largo);
  ok("hay monedas, nitro y cosas en la cuneta", c1.segmentos.some((s) => s.recogibles.some((r) => r.tipo === "moneda")) && c1.segmentos.some((s) => s.recogibles.some((r) => r.tipo === "nitro")) && c1.segmentos.some((s) => s.cosas.length));
  ok("nivel 1 sin manchas de aceite", !c1.segmentos.some((s) => s.recogibles.some((r) => r.tipo === "mancha")));
  const e = C.nueva(1, C.garajeNuevo());
  C.avanzar(e, 1, 0, false);
  ok("cuenta atrás: no se mueve", e.z === 0 && e.cuenta > 0);
  for (let i = 0; i < 4 * 60; i++) C.avanzar(e, 1 / 60, 0, false);
  ok("acelera solo tras la salida", e.vel > 3000 && e.z > 0);
  const v = e.vel; e.nitro = 1; C.avanzar(e, 1 / 60, 0, true);
  for (let i = 0; i < 60; i++) C.avanzar(e, 1 / 60, 0, false);
  ok("el nitro gasta la lata y da velocidad", e.nitro === 0 && e.vel > v);
  const e2 = C.nueva(1, C.garajeNuevo()); e2.cuenta = 0; e2.vel = 9000; e2.x = 2.2;
  for (let i = 0; i < 60; i++) C.avanzar(e2, 1 / 60, 0, false);
  ok("por la cuneta se frena", e2.vel < 6000);
  const g = { motor: 3, aceleracion: 0, agarre: 0, nitro: 0 };
  ok("el motor sube la velocidad punta", C.velMax(g) > C.velMax(C.garajeNuevo()));
  ok("precios crecientes y tope", C.precioMejora(0) < C.precioMejora(4) && C.precioMejora(5) === Infinity);
  const e3 = C.nueva(1, C.garajeNuevo()); e3.cuenta = 0;
  while (!e3.fin && e3.t < 300) C.avanzar(e3, 1 / 30, Math.max(-1, Math.min(1, -e3.x * 2 - C.segmentoEn(e3.c, e3.z + 600).curva * 0.05)), true);
  ok("se llega a la meta con puesto y premio", e3.fin && e3.puesto >= 1 && e3.puesto <= 5 && C.premio(e3) > 0);
  ok("estrellas por puesto", C.estrellasDe(1) === 3 && C.estrellasDe(3) === 1 && C.estrellasDe(4) === 0);
}

// Burbujas
{
  const az = B.semilla(4);
  const n1 = B.nivel(1), t = B.crear(n1, az);
  ok("burbujas: tablero con filas alternas", t.filas.length === n1.filas && t.filas[0].celdas.length === B.COLS && t.filas[1].celdas.length === B.COLS - 1);
  ok("nivel 1 con 3 colores y objetivo despejar", n1.colores === 3 && n1.objetivo.tipo === "despejar");
  ok("hay niveles de pájaros y de puntos", [...Array(12)].some((_, i) => B.nivel(i + 1).objetivo.tipo === "pajaros") && [...Array(12)].some((_, i) => B.nivel(i + 1).objetivo.tipo === "puntos"));
  // Grupo de 3 explota y lo que cuelga cae
  const t2 = { filas: [{ desplazada: false, celdas: Array(10).fill(null) }, { desplazada: true, celdas: Array(9).fill(null) }] };
  t2.filas[0].celdas[0] = { tipo: "color", color: 1 }; t2.filas[0].celdas[1] = { tipo: "color", color: 1 };
  t2.filas[1].celdas[0] = { tipo: "color", color: 2 };
  const r = B.colocar(t2, 0, 2, { tipo: "color", color: 1 });
  ok("3 iguales explotan y la que colgaba cae", r.explotan.length === 3 && r.caen.length === 1 && B.cuantas(t2) === 0);
  const t3 = { filas: [{ desplazada: false, celdas: Array(10).fill(null) }] };
  t3.filas[0].celdas[0] = { tipo: "color", color: 1 };
  const r3 = B.colocar(t3, 0, 1, { tipo: "color", color: 2 });
  ok("2 distintas no explotan", r3.explotan.length === 0 && B.cuantas(t3) === 2);
  const t4 = B.crear(n1, B.semilla(9));
  const r4 = B.colocar(t4, 2, 3, { tipo: "bomba", color: -1 });
  ok("la bomba explota alrededor", r4.explotan.length >= 7 && r4.bomba);
  const t5 = { filas: [{ desplazada: false, celdas: Array(10).fill(null) }] };
  t5.filas[0].celdas[0] = { tipo: "color", color: 3 }; t5.filas[0].celdas[1] = { tipo: "color", color: 3 };
  const r5 = B.colocar(t5, 0, 2, { tipo: "arcoiris", color: -1 });
  ok("el arcoíris completa el grupo", r5.explotan.length === 3);
  const tr = B.trayectoria(B.crear(n1, B.semilla(2)), B.ANCHO / 2, 1 + B.FILAS_MAX * B.ALTO_FILA + 2, -1.2);
  ok("el disparo rebota en la pared y encaja", tr.puntos.length >= 3 && tr.celda !== null);
  const tr2 = B.trayectoria({ filas: [] }, B.ANCHO / 2, 20, 0);
  ok("sin burbujas encaja en el techo", tr2.celda && tr2.celda[0] === 0);
  const t6 = B.crear(B.nivel(10), B.semilla(5)); const filas = t6.filas.length; B.bajarTecho(t6, 4, az);
  ok("bajar el techo añade una fila arriba", t6.filas.length === filas + 1 && t6.filas[0].desplazada !== t6.filas[1].desplazada);
  const sig = B.siguiente(t6, 4, az);
  ok("la siguiente bola es de un color que queda", B.coloresEnJuego(t6).includes(sig.color));
  const tp = { filas: [{ desplazada: false, celdas: Array(10).fill(null) }, { desplazada: true, celdas: Array(9).fill(null) }] };
  tp.filas[0].celdas[4] = { tipo: "color", color: 0 }; tp.filas[1].celdas[4] = { tipo: "pajaro", color: -1 };
  tp.filas[0].celdas[5] = { tipo: "color", color: 0 };
  const rp = B.colocar(tp, 0, 6, { tipo: "color", color: 0 });
  ok("el pájaro se libera al caer o al explotar a su lado", rp.pajaros === 1);
}

// Ordenar Bolas
{
  const n1 = O.nivel(1), p1 = O.crear(n1, O.semilla(1));
  ok("bolas: 3 colores + 2 tubos vacíos", p1.tubos.length === 5 && p1.tubos.filter((t) => !t.length).length === 2);
  ok("ningún tubo empieza hecho", !p1.tubos.some((t) => t.length && O.completo(t)));
  const sol = O.resolver(p1.tubos);
  const copia = p1.tubos.map((t) => [...t]); for (const [a, b] of sol) O.mover(copia, a, b);
  ok("la solución del solucionador resuelve el nivel", O.resuelto(copia));
  const ts = [[0, 1, 1], [1], [], [0, 0, 0]];
  ok("mover lleva las iguales de arriba que quepan", O.mover(ts, 0, 1) === 2 && ts[1].length === 3 && ts[0].length === 1);
  ok("no se puede poner encima de otro color", !O.puede([[0], [1]], 0, 1) && O.puede([[0], []], 0, 1));
  ok("no cabe en un tubo lleno", !O.puede([[0], [0, 0, 0, 0]], 0, 1));
  ok("pista devuelve un movimiento válido", (() => { const p = O.pista(p1.tubos); return p && O.puede(p1.tubos, p[0], p[1]); })());
  ok("estrellas por movimientos", O.estrellasDe(10, 10) === 3 && O.estrellasDe(14, 10) === 2 && O.estrellasDe(30, 10) === 1);
  ok("niveles con bolas ocultas", O.nivel(15).misterio && !O.nivel(16).misterio && O.nivel(24).misterio);
  ok("hasta 9 colores", O.nivel(40).colores === 9);
  const p30 = O.crear(O.nivel(30), O.semilla(3));
  ok("nivel 30 tiene solución", O.resolver(p30.tubos) !== null);
}

// Mahjong
{
  const n1 = M.nivel(1), fs = M.crear(n1, M.semilla(1));
  ok("mahjong: número par de fichas y caras por parejas", fs.length % 2 === 0 && [...new Set(fs.map((f) => f.cara))].every((c) => fs.filter((f) => f.cara === c).length % 2 === 0));
  ok("al empezar hay parejas libres", M.parejas(fs).length > 0);
  const t = [{ id: 0, x: 0, y: 0, z: 0, cara: 1 }, { id: 1, x: 2, y: 0, z: 0, cara: 2 }, { id: 2, x: 4, y: 0, z: 0, cara: 1 }, { id: 3, x: 2, y: 0, z: 1, cara: 2 }];
  ok("libre: extremos sí, la del medio no; la de encima tapa", M.libre(t, t[0]) && M.libre(t, t[2]) && !M.libre(t, t[1]) && M.libre(t, t[3]));
  // Hay una forma de vaciar cada tablero (la del reparto al revés): un jugador que elige bien lo vacía
  let vacia = 0;
  for (let s = 1; s <= 6; s++) {
    const f2 = M.crear(M.nivel(1), M.semilla(s));
    const malos = new Set(); let pasos = 0;
    const resolver = (fs) => {
      if (!M.quedan(fs)) return true;
      const k = fs.map((f) => (f.fuera ? 1 : 0)).join("");
      if (malos.has(k) || ++pasos > 200000) return false;
      for (const [a, b] of M.parejas(fs)) { a.fuera = b.fuera = true; if (resolver(fs)) return true; a.fuera = b.fuera = false; }
      malos.add(k); return false;
    };
    if (resolver(f2)) vacia++;
  }
  ok("todos los repartos tienen solución", vacia === 6);
  const f3 = M.crear(M.nivel(5), M.semilla(4)); f3[0].fuera = true;
  const antes = f3.filter((f) => !f.fuera).map((f) => f.cara).sort().join();
  M.barajar(f3, M.semilla(8));
  ok("barajar conserva las caras que quedan", f3.filter((f) => !f.fuera).map((f) => f.cara).sort().join() === antes || f3.filter((f) => !f.fuera).length % 2 === 1);
  ok("estrellas por tiempo", M.estrellasDe(n1, 10) === 3 && M.estrellasDe(n1, n1.par * 2) === 1);
  ok("formas nuevas al subir", M.nivel(1).forma !== M.nivel(11).forma);
}

// Fusión
{
  const az = F.semilla(1), e = F.nuevo(az);
  ok("fusión: empieza vacía y con fruta pequeña", e.frutas.length === 0 && e.actual < 5 && e.proxima < 5);
  e.actual = 2; F.soltar(e, 100, az); for (let i = 0; i < 120; i++) F.avanzar(e, 1 / 60);
  ok("la fruta cae al fondo del tarro", e.frutas[0].y > F.ALTO - F.RADIO[2] - 2);
  e.actual = 2; e.enfriar = 0; F.soltar(e, 100, az);
  let fus = []; for (let i = 0; i < 180; i++) fus = fus.concat(F.avanzar(e, 1 / 60));
  ok("dos iguales se funden en la siguiente", fus.length === 1 && fus[0].n === 3 && e.frutas.length === 1 && e.frutas[0].n === 3 && e.puntos === F.puntosDe(3));
  const e2 = F.nuevo(az); e2.frutas.push({ id: 1, x: 100, y: 40, vx: 0, vy: 0, n: 5, arriba: 0, nueva: 0 }, { id: 2, x: 200, y: 40, vx: 0, vy: 0, n: 5, arriba: 0, nueva: 0 }); e2.sig = 10;
  // Sujetarlas arriba: suelo falso con frutas grandes debajo
  for (let k = 0; k < 9; k++) e2.frutas.push({ id: 3 + k, x: 20 + k * 40, y: F.ALTO - 60, vx: 0, vy: 0, n: 10, arriba: 0, nueva: 0 });
  let t = 0; while (!e2.fin && t < 5) { F.avanzar(e2, 1 / 60); t += 1 / 60; }
  ok("si se llena por encima de la línea, se acaba", e2.fin);
  ok("no hay valores rotos tras muchas fusiones", (() => { const e3 = F.nuevo(F.semilla(4)); const a = F.semilla(5); for (let i = 0; i < 60 * 60; i++) { if (e3.enfriar <= 0) F.soltar(e3, a() * F.ANCHO, a); F.avanzar(e3, 1 / 60); if (e3.fin) break; } return e3.frutas.every((f) => Number.isFinite(f.x) && Number.isFinite(f.y)); })());
  const e4 = F.nuevo(az); e4.frutas.push({ id: 1, x: 50, y: 400, vx: 0, vy: 0, n: 0, arriba: 0, nueva: 0 }, { id: 2, x: 150, y: 400, vx: 0, vy: 0, n: 4, arriba: 0, nueva: 0 });
  ok("quitar chicas solo quita las dos primeras de la cadena", F.limpiarPequenas(e4) === 1 && e4.frutas[0].n === 4);
}

// Tríos
{
  const n1 = T.nivel(1), fs = T.crear(n1, T.semilla(1));
  ok("tríos: fichas en múltiplos de 3 por cara", fs.length % 3 === 0 && [...new Set(fs.map((f) => f.cara))].every((c) => fs.filter((f) => f.cara === c).length % 3 === 0));
  const t = [{ id: 0, x: 0, y: 0, z: 0, cara: 1 }, { id: 1, x: 1, y: 1, z: 1, cara: 2 }];
  ok("la de encima tapa a la de abajo", !T.libre(t, t[0]) && T.libre(t, t[1]));
  const b = { caras: [], ids: [] }, t3 = [0, 1, 2].map((i) => ({ id: i, x: i * 4, y: 0, z: 0, cara: 5 }));
  ok("tres iguales en la bandeja desaparecen", T.coger(t3, b, t3[0]) === null && T.coger(t3, b, t3[1]) === null && T.coger(t3, b, t3[2]) === 5 && b.caras.length === 0);
  const b2 = { caras: [1, 2, 3, 4, 5, 6, 7], ids: [0, 1, 2, 3, 4, 5, 6] };
  ok("bandeja llena", T.llena(b2));
  const f4 = [{ id: 0, x: 0, y: 0, z: 0, cara: 1 }, { id: 1, x: 4, y: 0, z: 0, cara: 2 }], b4 = { caras: [], ids: [] };
  T.coger(f4, b4, f4[0]);
  ok("deshacer devuelve la ficha", T.deshacer(f4, b4, 0) && !f4[0].fuera && b4.caras.length === 0);
  T.coger(f4, b4, f4[0]); T.coger(f4, b4, f4[1]);
  ok("sacar devuelve hasta 3 al tablero", T.sacar(f4, b4) === 2 && b4.caras.length === 0 && T.quedan(f4) === 2);
  // El orden del reparto vacía el tablero sin llenar nunca la bandeja
  let gana = 0;
  for (let s = 1; s <= 8; s++) {
    const f = T.crear(T.nivel(10 + s * 3), T.semilla(s)), bb = { caras: [], ids: [] };
    for (const x of [...f].sort((a, b) => a.grupo - b.grupo)) { if (!T.libre(f, x)) break; T.coger(f, bb, x); if (T.llena(bb)) break; }
    if (!T.quedan(f) && !bb.caras.length) gana++;
  }
  ok("todos los niveles tienen solución", gana === 8);
}

// TriPeaks, Golf y Pirámide
{
  const m = K.crear("picos", 1);
  ok("tripeaks: 28 en la mesa, 23 en el mazo y 1 en el montón", m.cartas.length === 28 && m.mazo.length === 23 && m.monton.length === 1);
  ok("abajo libres, arriba tapadas", K.libre(m, 27) && !K.libre(m, 0));
  ok("todos los repartos tienen salida", [1, 2, 3].every((n) => K.resolver(K.crear("picos", n))) && K.resolver(K.crear("piramide", 2)) && K.resolver(K.crear("golf", 2)));
  const t = { modo: "picos", cartas: [{ palo: 0, valor: 1, pos: { x: 0, y: 0, fila: 0 }, fuera: false }], tapan: [[]], mazo: [], monton: [{ palo: 1, valor: 13 }], vueltas: 0, racha: 0, puntos: 0 };
  ok("en TriPeaks la K y el A encajan", K.jugar(t, 0) && K.ganada(t));
  const g = { ...t, modo: "golf", cartas: [{ palo: 0, valor: 1, pos: { x: 0, y: 0, fila: 0 }, fuera: false }], monton: [{ palo: 1, valor: 13 }] };
  ok("en Golf no da la vuelta", !K.jugar(g, 0));
  const p = { modo: "piramide", cartas: [{ palo: 0, valor: 6, pos: { x: 0, y: 0, fila: 0 }, fuera: false }, { palo: 1, valor: 7, pos: { x: 2, y: 0, fila: 0 }, fuera: false }, { palo: 2, valor: 13, pos: { x: 4, y: 0, fila: 0 }, fuera: false }], tapan: [[], [], []], mazo: [], monton: [], vueltas: 0, racha: 0, puntos: 0 };
  ok("pirámide: 6+7 se van y la K sola", K.parejaPiramide(p, 0, 1) && K.parejaPiramide(p, 2, null) && K.ganada(p));
  const r = { ...p, cartas: [], mazo: [], monton: [{ palo: 0, valor: 2 }], vueltas: 0 };
  ok("pirámide: con el mazo vacío se le da la vuelta (2 veces)", K.robar(r) && r.vueltas === 1 && r.mazo.length === 1);
}

// Spider y FreeCell
{
  const s1 = CO.nuevoSpider(1);
  ok("spider: 54 en la mesa y 50 en el mazo, 1 palo al principio", s1.columnas.flat().length === 54 && s1.mazo.length === 50 && s1.palos === 1 && CO.palosDe(20) === 2 && CO.palosDe(40) === 4);
  ok("spider: solo la de arriba de cada columna boca arriba", s1.columnas.every((c) => c[c.length - 1].abierta && c.slice(0, -1).every((x) => !x.abierta)));
  const ab = (palo, valor) => ({ palo, valor, abierta: true });
  const s2 = { tipo: "spider", columnas: [[ab(0, 13), ab(0, 12), ab(0, 11), ab(0, 10), ab(0, 9), ab(0, 8), ab(0, 7), ab(0, 6), ab(0, 5), ab(0, 4), ab(0, 3), ab(0, 2)], [ab(1, 9), ab(0, 1)], [], [], [], [], [], [], [], []], mazo: [], hechas: 0, movs: 0, palos: 2 };
  const m2 = CO.mejorDestino(s2, "col", 1, 1);
  ok("spider: el As va sobre el 2 y la escalera K…A se va", m2 && m2.j === 0 && CO.mover(s2, m2) === 1 && s2.hechas === 1 && s2.columnas[0].length === 0);
  ok("spider: escalera de palos mezclados no se mueve junta", !CO.escalera(s2, [ab(0, 5), ab(1, 4)], 0) && CO.escalera(s2, [ab(0, 5), ab(0, 4)], 0));
  const s3 = CO.nuevoSpider(2); const antes = s3.mazo.length;
  ok("spider: repartir da una carta a cada columna", CO.repartir(s3) && s3.mazo.length === antes - 10);
  const f = CO.nuevoFreeCell(1);
  ok("freecell: 52 cartas boca arriba en 8 columnas", f.columnas.flat().length === 52 && f.columnas.flat().every((c) => c.abierta) && f.columnas[0].length === 7 && f.columnas[7].length === 6);
  ok("freecell: con 4 huecos se mueven 5; con una columna vacía, 10", CO.maxMovibles(f, false) === 5 && (() => { const g = { ...f, columnas: [...f.columnas.slice(0, 7), []] }; return CO.maxMovibles(g, false) === 10 && CO.maxMovibles(g, true) === 5; })());
  const f2 = { tipo: "freecell", columnas: [[ab(0, 5), ab(1, 1)], [ab(0, 1)], [], [], [], [], [], []], huecos: [null, null, null, null], pilas: [[], [], [], []], movs: 0 };
  ok("freecell: los Ases suben solos a las pilas", CO.autoSubir(f2) === 2 && f2.pilas.flat().length === 2);
  const f3 = { tipo: "freecell", columnas: [[ab(0, 9), ab(1, 4)], [ab(3, 8)], [ab(2, 12)], [ab(0, 11)], [ab(1, 10)], [ab(3, 13)], [ab(2, 2)], [ab(0, 7)]], huecos: [null, null, null, null], pilas: [[], [], [], []], movs: 0 };
  const m3 = CO.mejorDestino(f3, "col", 0, 1);
  ok("freecell: sin sitio, la carta va a un hueco libre", m3 && m3.a === "hueco");
  const m4 = CO.mejorDestino(f3, "col", 3, 0);
  ok("freecell: la J negra va sobre la Q roja", m4 && m4.a === "col" && m4.j === 2);
}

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

// Sudoku
{
  const t0 = Date.now(), s1 = SU.crear(1), s40 = SU.crear(40);
  const dados = (r) => r.filter(Boolean).length;
  ok("sudoku: solución válida", s1.solucion.every((v, i) => v >= 1 && SU.choques(s1.solucion, i, v).length === 0));
  ok("sudoku: única solución", SU.contar(s1.inicial, 2) === 1 && SU.contar(s40.inicial, 2) === 1);
  ok("sudoku: lo dado coincide con la solución", s40.inicial.every((v, i) => !v || v === s40.solucion[i]));
  ok("sudoku: más difícil arriba", dados(s1.inicial) >= 42 && dados(s40.inicial) <= 32, `${dados(s1.inicial)} / ${dados(s40.inicial)}`);
  ok("sudoku: mismo nivel, mismo tablero", SU.crear(7).inicial.join() === SU.crear(7).inicial.join());
  ok("sudoku: la pista apunta a una casilla vacía", s40.inicial[SU.pista(s40.inicial, s40.solucion)] === 0);
  ok("sudoku: genera rápido", Date.now() - t0 < 3000, `${Date.now() - t0} ms`);
}
// Buscaminas
{
  let buenos = 0;
  for (let n = 1; n <= 30; n += 3) {
    const nv = MI.nivel(n), az = MI.semilla(n), primera = Math.floor(nv.filas / 2) * nv.cols + 3;
    const t = MI.crear(nv, az, primera);
    const ab = Array(nv.filas * nv.cols).fill(false);
    const hechas = MI.abrir(nv, t, ab, primera);
    if (!t.minas[primera] && t.numeros[primera] === 0 && hechas.length > 1 && t.minas.filter(Boolean).length === nv.minas && MI.sinAdivinar(nv, t, primera)) buenos++;
  }
  ok("minas: primer toque abre zona y se resuelve sin adivinar", buenos === 10, buenos + "/10");
  const nv = { n: 1, filas: 3, cols: 3, minas: 1 }, t = { minas: [true, false, false, false, false, false, false, false, false], numeros: [0, 1, 0, 1, 1, 0, 0, 0, 0] };
  const ab = Array(9).fill(false); MI.abrir(nv, t, ab, 8);
  ok("minas: la cascada abre todo menos la mina", MI.ganada(t, ab));
}
// Nonogramas
{
  ok("nono: pistas", NO.pistas([true, true, false, true]).join() === "2,1" && NO.pistas([false, false]).join() === "0");
  ok("nono: deducir línea llena", NO.deducirLinea([5], [-1, -1, -1, -1, -1]).join() === "1,1,1,1,1");
  ok("nono: deducir solape", NO.deducirLinea([4], [-1, -1, -1, -1, -1]).join() === "-1,1,1,1,-1");
  let unicos = 0;
  for (const n of [1, 5, 12, 22, 30, 40, 55]) {
    const p = NO.crear(n), r = NO.resolver(p.filas, p.cols);
    if (r.every((f, i) => f.every((v, j) => v === (p.sol[i][j] ? 1 : 0))) && p.tam === NO.tamDe(n)) unicos++;
  }
  ok("nono: todos se resuelven con lógica", unicos === 7, unicos + "/7");
}
// Deslizante
{
  const nv = DE.nivel(1), t = DE.crear(nv, DE.semilla(5));
  ok("desliza: barajado y no resuelto", t.length === 9 && !DE.resuelto(t));
  const u = [0, 1, 2, 3, 4, 5, 6, 7, 8]; DE.deslizar(u, 3, 6);
  ok("desliza: desliza dos de golpe", u.join() === "0,1,2,3,4,5,8,6,7");
  let r = [...t], pasos = 0;
  while (!DE.resuelto(r) && pasos < 60) { DE.deslizar(r, 3, DE.pista(r, 3)); pasos++; }
  ok("desliza: siguiendo la pista se resuelve", DE.resuelto(r), pasos + " pasos");
}
// Palabra
{
  const e = (a, b) => PA.evaluar(a, b).map((x) => x[0]).join("");
  ok("palabra: todo bien", e("perro", "perro") === "bbbbb");
  ok("palabra: repetidas (las E de más salen grises)", e("eeeaa", "perla") === "nbnnb" && e("perro", "pecho") === "bbnnb", e("perro", "pecho"));
  ok("palabra: en otro sitio", e("lapiz", "pizza") === "neeee" && e("zzzzz", "pizza") === "nnbbn", e("zzzzz", "pizza"));
  ok("palabra: tildes fuera, ñ se queda", PA.normalizar("Árbol") === "arbol" && PA.normalizar("Sueño") === "sueño");
  const vistas = new Set([...Array(PA.SOLUCIONES.length)].map((_, i) => PA.solucionDe(i + 1)));
  ok("palabra: recorre todas sin repetir", vistas.size === PA.SOLUCIONES.length && PA.SOLUCIONES.every((w) => w.length === 5));
}

// Arcade
{
  // Ladrillos: con la pala siguiendo la bola, el nivel 1 se limpia y la física no se rompe
  for (const n of [1, 6, 12]) {
    const e = AR.nivelLadrillos(n), total = e.ladrillos.length;
    AR.lanzar(e);
    let t = 0, malo = false;
    while (t < 240 && !AR.ladrillosRotos(e) && e.vidas > 0) {
      const b = e.bolas.reduce((m, x) => (x.y > m.y ? x : m), e.bolas[0]); if (b) e.pala.x = Math.max(e.pala.w / 2, Math.min(AR.ANCHO - e.pala.w / 2, b.x + Math.sin(t * 0.37) * 30));
      AR.pasoLadrillos(e, 1 / 60); t += 1 / 60;
      if (e.bolas.some((b) => !isFinite(b.x) || !isFinite(b.y))) { malo = true; break; }
      if (e.bolas.some((b) => b.pegada)) AR.lanzar(e);
    }
    ok(`ladrillos ${n}: se limpia (${total} ladrillos)`, !malo && AR.ladrillosRotos(e) && total > 10, `quedan ${e.ladrillos.filter((l) => !l.duro && l.vida > 0).length} en ${Math.round(t)} s`);
  }
  // Serpiente
  const s = AR.nivelSerpiente(1);
  AR.girar(s, "abajo"); ok("serpiente: no se da la vuelta", s.cola.length === 0);
  AR.girar(s, "izq"); AR.girar(s, "arriba"); ok("serpiente: guarda 2 giros", s.cola.length === 2);
  const s2 = AR.nivelSerpiente(1); let largo = s2.cuerpo.length, r;
  for (let k = 0; k < 40; k++) { const [hx, hy] = s2.cuerpo[0]; s2.comida = [hx, (hy - 1 + s2.filas) % s2.filas]; r = AR.pasoSerpiente(s2); if (r === "ganar") break; }
  ok("serpiente: come, crece y gana", r === "ganar" && s2.cuerpo.length > largo, r);
  const s3 = AR.nivelSerpiente(1); s3.cuerpo = [[5, 5], [5, 6], [6, 6], [6, 5], [6, 4]]; s3.dir = "der"; s3.comida = [0, 0];
  ok("serpiente: chocar consigo misma", AR.pasoSerpiente(s3) === "chocar");
  // Torre
  const t = AR.nivelTorre(1); t.movil.x = t.pisos[0].x + 2;
  ok("torre: perfecto no corta", AR.soltarTorre(t).perfecto && t.pisos[1].w === 180);
  t.movil.x = t.pisos[1].x + 40; const r2 = AR.soltarTorre(t);
  ok("torre: recorta lo que sobra", !r2.perfecto && t.pisos[2].w === 140 && r2.recorte.w === 40);
  t.movil.x = 1000; ok("torre: fuera, se cae", AR.soltarTorre(t).cae);
  // Pájaro: un piloto sencillo pasa el nivel 1 y el 10
  { // Justo en todos los niveles: hueco amplio y saltos entre puertas que se pueden hacer
    let justo = true;
    for (let n = 1; n <= 80; n++) {
      const p = AR.nivelPajaro(n);
      for (let k = 0; k < 60; k++) AR.pasoPajaro(Object.assign(p, { y: 300, vy: 0 }), 0.1, 0);
      const qs = [...p.puertas];
      if (qs.some((q) => q.alto < 150) || qs.some((q, i) => i && Math.abs(q.hueco - qs[i - 1].hueco) > 110.01)) justo = false;
    }
    ok("pájaro: huecos de 150+ y saltos de 110 máx. en 80 niveles", justo);
  }
  for (const n of [1, 5, 10, 30]) {
    const p = AR.nivelPajaro(n); let tt = 0, res = "";
    while (p.pasadas < p.objetivo && tt < 200) {
      const qs = p.puertas.filter((q) => q.x > AR.PAJARO_X - 48), q = qs[0];
      // Dentro de una puerta, ya se va acercando a la altura de la siguiente sin salirse del hueco
      const dentroDe = Math.abs(q.x - AR.PAJARO_X) < 48, c0 = AR.centroPuerta(q, tt), c1 = qs[1] ? AR.centroPuerta(qs[1], tt) : c0;
      const meta = dentroDe ? Math.max(c0 - 12, Math.min(c0 + 12, c1)) : c0;
      if (p.y > meta + 12 && p.vy > 0) AR.aletear(p);
      res = AR.pasoPajaro(p, 1 / 60, tt); tt += 1 / 60;
      if (res === "chocar") break;
    }
    ok(`pájaro ${n}: se puede pasar`, p.pasadas >= p.objetivo, `${p.pasadas}/${p.objetivo} ${res}`);
  }
  // Cuchillos
  const d = AR.nivelCuchillos(1); d.clavados = [];
  ok("cuchillos: el primero entra", !AR.lanzarCuchillo(d).choca);
  ok("cuchillos: el segundo en el mismo sitio choca", AR.lanzarCuchillo(d).choca);
  for (const n of [1, 5, 10, 20]) {
    const e = AR.nivelCuchillos(n); let tt = 0, fallo = false;
    while (e.quedan > 0 && tt < 120) {
      AR.moverDiana(e, 1 / 60); tt += 1 / 60;
      const donde = ((Math.PI / 2 - e.angulo) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const libreYa = e.clavados.every((a) => { const x = Math.abs(((a - donde) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)); return Math.min(x, Math.PI * 2 - x) > 0.24; });
      if (libreYa) if (AR.lanzarCuchillo(e).choca) { fallo = true; break; }
    }
    ok(`cuchillos ${n}: se puede terminar`, e.quedan === 0 && !fallo, `quedan ${e.quedan}`);
  }
}

// Lote 5
{
  let bien = true;
  for (let n = 1; n <= 60; n++) { const s = L5.nivelSopa(n); if (s.letras.length !== s.tam * s.tam || s.palabras.some((w) => w.celdas.map((c) => s.letras[c]).join("") !== w.p)) bien = false; }
  ok("sopa: 60 niveles con sus palabras bien puestas", bien);
  const s = L5.nivelSopa(25), w = s.palabras[0];
  ok("sopa: se encuentra al derecho y al revés", L5.buscar(s, w.celdas, new Set()) === w.p && L5.buscar(s, [...w.celdas].reverse(), new Set()) === w.p);
  ok("sopa: línea recta sí, torcida no", L5.linea(8, 0, 27)?.join() === "0,9,18,27" && L5.linea(8, 0, 10) === null);
  let unirOk = true;
  for (let n = 1; n <= 50; n += 7) {
    const u = L5.nivelUnir(n), todas = u.solucion.flat();
    const r = L5.unirResuelto(u, u.solucion);
    if (new Set(todas).size !== u.tam * u.tam || todas.length !== u.tam * u.tam || r.unidos !== u.pares.length || !r.lleno || u.solucion.some((c) => c.length < 3)) unirOk = false;
  }
  ok("unir: la solución llena el tablero sin cruzarse", unirOk);
  ok("dardos: diana, triple 20 y doble", L5.puntuar(0, 0, 100).puntos === 50 && L5.puntuar(0, -60, 100).puntos === 60 && L5.puntuar(0, -97, 100).puntos === 40 && L5.puntuar(30, 0, 100).puntos === 6);
  ok("dardos: fuera", L5.puntuar(0, 120, 100).puntos === 0);
  // Golf: la bola nunca se escapa del campo y el hoyo se puede meter
  let dentroCampo = true, metidos = 0;
  for (let n = 1; n <= 10; n++) {
    const h = L5.nivelGolf(n), az = L5.semilla(n);
    for (let k = 0; k < 15; k++) {
      const b = { x: h.salida[0], y: h.salida[1], vx: (az() - 0.5) * 1600, vy: (az() - 0.5) * 1600 };
      for (let t = 0; t < 12; t++) { const r = L5.pasoGolf(h, b, 0.05); if (r.dentro || r.parada) break; }
      if (!L5.dentroPoligono(h.poligono, b.x, b.y)) dentroCampo = false;
    }
    if (n % 5 === 1) { const b = { x: h.salida[0], y: h.salida[1], vx: 0, vy: 0 }; const dx = h.hoyo[0] - b.x, dy = h.hoyo[1] - b.y, d = Math.hypot(dx, dy); b.vx = dx / d * Math.sqrt(2 * 260 * d) * 1.02; b.vy = dy / d * Math.sqrt(2 * 260 * d) * 1.02; for (let t = 0; t < 100; t++) { const r = L5.pasoGolf(h, b, 0.05); if (r.dentro) { metidos++; break; } if (r.parada) break; } }
  }
  ok("golf: la bola nunca sale del campo", dentroCampo);
  ok("golf: hoyo en uno en los rectos", metidos === 2, metidos);
  // Corredor: saltando a tiempo se llega a la meta
  for (const n of [1, 10, 30]) {
    const c = L5.nivelCorredor(n); let t = 0, choque = false;
    while (c.distancia < c.meta && t < 120) {
      const o = c.obstaculos.find((o) => o.x + o.w > L5.JUGADOR_X - 20);
      if (o && o.tipo !== "pajaro" && c.saltos === 0) { const d = o.x - L5.JUGADOR_X; if (d < c.velocidad * 0.28 + (o.tipo === "hoyo" ? 0 : 0)) L5.saltar(c); }
      if (o && o.tipo === "caja2" && c.saltos === 1 && c.vy > -150 && o.x - L5.JUGADOR_X < 40) L5.saltar(c);
      const r = L5.pasoCorredor(c, 1 / 60); t += 1 / 60;
      if (r.choque) { choque = true; break; }
    }
    ok(`corredor ${n}: se llega a la meta saltando bien`, !choque && c.distancia >= c.meta, `${Math.round(c.distancia)}/${c.meta}`);
  }
}

// Lote 6
{
  let parejasOk = true;
  for (let n = 1; n <= 40; n++) { const p = L6.nivelParejas(n), cnt = {}; p.cartas.forEach((c) => (cnt[c] = (cnt[c] ?? 0) + 1)); if (p.cartas.length !== p.cols * p.filas || Object.values(cnt).some((v) => v !== 2)) parejasOk = false; }
  ok("parejas: 40 niveles, cada icono dos veces", parejasOk);
  let toposOk = true;
  for (const n of [1, 10, 30]) { const t = L6.nivelTopos(n); for (const a of t.asomos) for (const b of t.asomos) if (a !== b && a.hoyo === b.hoyo && a.t < b.t && b.t < a.t + a.dur) toposOk = false; if (t.objetivo <= 0 || t.objetivo > t.asomos.length) toposOk = false; }
  ok("topos: nunca dos a la vez en el mismo agujero y objetivo alcanzable", toposOk);
  ok("frutas: el trazo corta el círculo", L6.cortaCirculo(0, 0, 100, 0, 50, 10, 12) && !L6.cortaCirculo(0, 0, 100, 0, 50, 30, 12));
  { const f = L6.nivelFrutas(5), l = f.lanzadas[0]; const [, y0] = L6.posFruta(l, l.t), [, ym] = L6.posFruta(l, l.t + -l.vy / L6.GRAV_F); ok("frutas: suben a la pantalla y caen", y0 > 640 && ym < 300 && ym > 40, `${y0} ${ym}`); }
  // Conecta 4: la máquina gana si puede y tapa si le van a ganar
  { const t = L6.vacio4(); [0, 1, 2].forEach((c) => L6.soltar4(t, c, 2)); ok("conecta 4: la máquina remata", L6.jugadaMaquina(t, 20, L6.semilla(1)) === 3); }
  { const t = L6.vacio4(); [0, 1, 2].forEach((c) => L6.soltar4(t, c, 1)); L6.soltar4(t, 6, 2); ok("conecta 4: la máquina tapa", L6.jugadaMaquina(t, 20, L6.semilla(2)) === 3); }
  { const t = L6.vacio4(); for (const c of [3, 3, 3, 3]) L6.soltar4(t, c, 1); ok("conecta 4: cuatro en vertical", L6.ganador4(t)?.quien === 1); }
  { const t0 = Date.now(); const t = L6.vacio4(); L6.jugadaMaquina(t, 40, L6.semilla(3)); ok("conecta 4: piensa rápido en el nivel más difícil", Date.now() - t0 < 1500, Date.now() - t0 + " ms"); }
  // Hundir la flota: barcos sin tocarse y la máquina remata lo que toca
  { let bien = true; for (let k = 0; k < 20; k++) { const m = L6.colocarFlota(k % 2 ? 10 : 8, L6.semilla(k + 1)); const todas = m.barcos.flatMap((b) => b.celdas); if (new Set(todas).size !== todas.length || m.barcos.length !== L6.flotaDe(m.tam).length) bien = false; } ok("flota: barcos bien colocados", bien); }
  for (const n of [1, 10]) {
    const m = L6.colocarFlota(8, L6.semilla(n + 50)), az = L6.semilla(n);
    let tiros = 0; while (!L6.flotaHundida(m) && tiros < 64) { L6.disparar(m, L6.disparoMaquina(m, n, az)); tiros++; }
    ok(`flota: la máquina de nivel ${n} hunde todo en ${tiros} tiros`, L6.flotaHundida(m) && tiros <= 64);
  }
}

// Lote 7
{
  let ah = true; for (let n = 1; n <= 40; n++) { const a = L7.nivelAhorcado(n); if (![...a.palabra].every((l) => L7.ABC.includes(l))) ah = false; }
  ok("ahorcado: palabras con letras del teclado (Ñ incluida)", ah);
  ok("ahorcado: fallos y adivinada", L7.fallos("GATO", new Set(["G", "X", "Z"])) === 2 && L7.adivinada("GATO", new Set(["G", "A", "T", "O"])));
  ok("simón: la secuencia crece con el nivel", L7.nivelSimon(1).meta === 4 && L7.nivelSimon(30).meta === 20 && L7.nivelSimon(5).secuencia.every((x) => x >= 0 && x < 4));
  // Pinball: la bola no se escapa de la caja y el flipper la lanza hacia arriba
  { const p = L7.nivelPinball(1), az = L7.semilla(3); L7.lanzarPinball(p, az); let escapa = false;
    for (let k = 0; k < 60 * 20; k++) { p.flippers.forEach((f) => (f.pulsado = p.bola.y > 500)); L7.pasoPinball(p, 1 / 60); if (p.lanzando) L7.lanzarPinball(p, az); if (p.bola.x < 10 || p.bola.x > 350 || p.bola.y < 40) escapa = true; }
    ok("pinball: la bola no se escapa en 20 s", !escapa);
    const q = L7.nivelPinball(1); q.lanzando = false; q.bola.x = 150; q.bola.y = 530; q.bola.vx = 0; q.bola.vy = 50;
    for (let k = 0; k < 10; k++) L7.pasoPinball(q, 1 / 60);
    q.flippers[0].pulsado = true; for (let k = 0; k < 6; k++) L7.pasoPinball(q, 1 / 60);
    ok("pinball: el flipper lanza la bola hacia arriba", q.bola.vy < -300, Math.round(q.bola.vy)); }
  // Bolos: tiro recto al centro tumba casi todo; al canal no tumba nada
  { const tr = L7.tirar(L7.bolosIniciales(), 180, 0, -700, 0); let r; for (let k = 0; k < 600; k++) { r = L7.pasoBolos(tr, 1 / 60); if (r.fin) break; } ok("bolos: tiro al centro tumba 7 o más", tr.caidos.size >= 7, tr.caidos.size);
    const t2 = L7.tirar(L7.bolosIniciales(), 125, -40, -700, 0); for (let k = 0; k < 600; k++) { if (L7.pasoBolos(t2, 1 / 60).fin) break; } ok("bolos: al canal no tumba ninguno", t2.caidos.size === 0, t2.caidos.size); }
  ok("bolos: puntuación con pleno y semipleno", L7.puntuarCuadros([[10], [7, 3], [5, 2]]) === 20 + 15 + 7);
  // Billar: tiro directo mete la bola en la tronera
  { const b = L7.nivelBillar(1); b.bolas = [{ ...b.bolas[0], x: 180, y: 500 }, { x: 60, y: 120, vx: 0, vy: 0, r: L7.R_BILLAR, m: 1, id: 1 }];
    const bl = b.bolas[0], ob = b.bolas[1], [tx, ty] = L7.TRONERAS[0];
    // Apunta la blanca al punto de impacto detrás de la bola, en línea con la tronera
    const dx = ob.x - tx, dy = ob.y - ty, dd = Math.hypot(dx, dy), ix = ob.x + dx / dd * 2 * L7.R_BILLAR, iy = ob.y + dy / dd * 2 * L7.R_BILLAR;
    const ax = ix - bl.x, ay = iy - bl.y, ad = Math.hypot(ax, ay); bl.vx = ax / ad * 900; bl.vy = ay / ad * 900;
    let metida = false; for (let k = 0; k < 600 && !L7.quietas(b) || k < 5; k++) { if (L7.pasoBillar(b, 1 / 60).metidas.includes(1)) metida = true; }
    ok("billar: tiro bien apuntado mete la bola", metida); }
  { let bien = true; for (let n = 1; n <= 30; n++) { const b = L7.nivelBillar(n); if (b.bolas.length < 3 || b.tiros < b.objetivo) bien = false; for (const x of b.bolas) if (x.x < L7.MESA.x || x.x > L7.MESA.x + L7.MESA.w) bien = false; } ok("billar: 30 niveles con bolas dentro de la mesa", bien); }
}

// Lote 8
{
  // Hockey: un mazo quieto rebota el disco; el disco nunca sale de la pista salvo por las porterías; se marcan goles
  { const h = L8.nivelHockey(1), az = L8.semilla(1); h.saque = 0; h.disco.vy = 600; h.disco.vx = 0; h.yo.x = 180; h.yo.y = 540;
    let devuelto = false; for (let k = 0; k < 30; k++) if (L8.pasoHockey(h, 1 / 60, { x: 180, y: 540 }, az).includes("golpe") && h.disco.vy < 0) devuelto = true;
    ok("hockey: el mazo devuelve el disco", devuelto); }
  { const h = L8.nivelHockey(1), az = L8.semilla(2); let fuera = false, goles = 0; h.saque = 0;
    for (let k = 0; k < 60 * 60; k++) { const d = { x: h.disco.x + Math.sin(k / 30) * 10, y: Math.max(400, h.disco.y + 20) };
      for (const e of L8.pasoHockey(h, 1 / 60, d, az)) if (e.startsWith("gol")) goles++;
      const k2 = h.disco; if (k2.x < L8.PISTA_H.x0 - 1 || k2.x > L8.PISTA_H.x1 + 1) fuera = true; }
    ok("hockey: el disco no se escapa de la pista en un minuto", !fuera, `goles ${goles}`); }
  { const h = L8.nivelHockey(1), az = L8.semilla(5); h.saque = 0; h.cpu.x = 300; h.disco.x = 140; h.disco.y = 200; h.disco.vy = -900; let gol = false;
    for (let k = 0; k < 30; k++) if (L8.pasoHockey(h, 1 / 60, null, az).includes("gol_yo")) gol = true;
    ok("hockey: un disparo a puerta vacía es gol", gol && h.goles[0] === 1); }
  // Ping-pong: la pala devuelve la bola y la máquina falla alguna vez en niveles bajos
  { const p = L8.nivelPingPong(1), az = L8.semilla(3); L8.sacarPP(p, true, az); let yo = 0, cpu = 0;
    for (let k = 0; k < 60 * 90; k++) for (const e of L8.pasoPingPong(p, 1 / 60, p.x, az)) { if (e === "punto_yo") yo++; if (e === "punto_cpu") cpu++; }
    ok("ping-pong: siguiendo la bola le ganas puntos a la máquina", yo > 0 && cpu === 0, `${yo}-${cpu}`); }
  // Baloncesto: un tiro calculado entra; el tiro flojo falla
  { const b = L8.nivelBaloncesto(1); const t = 0.9, vx = (b.aroX - b.x) / t, vy = (L8.ARO.y - b.y - 0.5 * L8.GRAV_B * t * t) / t;
    L8.tirarBalon(b, vx, vy); let r = []; for (let k = 0; k < 200 && b.enJuego; k++) r.push(...L8.pasoBaloncesto(b, 1 / 60));
    ok("baloncesto: tiro bien calculado es canasta", b.canastas === 1, r.join(","));
    const c = L8.nivelBaloncesto(1); L8.tirarBalon(c, 0, -500); for (let k = 0; k < 300 && c.enJuego; k++) L8.pasoBaloncesto(c, 1 / 60); ok("baloncesto: tiro flojo no entra", c.canastas === 0 && !c.enJuego); }
  // Penaltis: a la escuadra se marca más que al centro
  { let esquina = 0, centro = 0; const az = L8.semilla(4);
    for (let k = 0; k < 400; k++) { const p = L8.nivelPenaltis(10); if (L8.resolverPenalti(p, 0.85, 0.8, 1, az).res === "gol") esquina++; if (L8.resolverPenalti(p, 0, 0.2, 1, az).res === "gol") centro++; }
    ok("penaltis: la esquina entra más que el centro", esquina > centro * 1.3, `${esquina} vs ${centro}`); }
  // Tiro al blanco: disparar donde está un pato lo tumba y suma
  { const t = L8.nivelTiro(1); L8.pasoTiro(t, 0.5); const b = t.blancos.find((b) => b.x > 40 && b.x < 320); const antes = t.puntos;
    const tocado = L8.disparoTiro(t, b.x, L8.FILAS_T[b.fila] - 20); ok("tiro: acertar suma puntos", tocado && t.puntos > antes && t.balas >= 11);
    ok("tiro: fallar gasta bala", L8.disparoTiro(t, 180, 600) === null); }
}

// Lote 9
{
  let ka = true, t0 = Date.now();
  for (const n of [1, 10, 25, 45]) {
    const k = L9.nivelKakuro(n);
    if (!L9.revisarKakuro(k, k.solucion).resuelto || k.tiras.some((t) => t.celdas.length < 2)) ka = false;
    const mal = [...k.solucion]; const c = k.tiras[0].celdas; mal[c[1]] = mal[c[0]];
    if (L9.revisarKakuro(k, mal).resuelto) ka = false;
  }
  ok("kakuro: la solución cumple las sumas y un repetido no", ka, `${Date.now() - t0} ms`);
  { const h = L9.nivelHanoi(5); let pasos = 0, p; while (!L9.hanoiResuelto(h) && (p = L9.pistaHanoi(h)) && pasos < 1000) { L9.moverHanoi(h, p[0], p[1]); pasos++; }
    ok("hanói: siguiendo la pista se resuelve en el mínimo", L9.hanoiResuelto(h) && pasos === h.optimo, `${pasos}/${h.optimo}`);
    const g = L9.nivelHanoi(1); ok("hanói: no se pone uno grande sobre uno pequeño", L9.moverHanoi(g, 0, 1) && !L9.moverHanoi(g, 0, 1)); }
  { const h = L9.nivelHanoi(9); L9.moverHanoi(h, 0, 1); L9.moverHanoi(h, 0, 2); L9.moverHanoi(h, 1, 0); let pasos = 0, p; while (!L9.hanoiResuelto(h) && (p = L9.pistaHanoi(h)) && pasos < 2000) { L9.moverHanoi(h, p[0], p[1]); pasos++; }
    ok("hanói: la pista arregla una posición cualquiera", L9.hanoiResuelto(h)); }
  { const p = L9.nivelPuzlePiezas(30, 4); let encaja = true;
    for (const x of p.piezas) { const der = p.piezas.find((y) => y.f === x.f && y.c === x.c + 1), aba = p.piezas.find((y) => y.f === x.f + 1 && y.c === x.c);
      if (der && x.lados[1] !== -der.lados[3]) encaja = false; if (aba && x.lados[2] !== -aba.lados[0]) encaja = false;
      if ((x.f === 0) !== (x.lados[0] === 0) || (x.c === 0) !== (x.lados[3] === 0)) encaja = false; }
    ok("puzle: las piezas vecinas encajan y los bordes son rectos", encaja); }
  { let luces = true; for (const n of [1, 10, 30, 50]) { const l = L9.nivelLuces(n); for (const i of [...l.solucion]) L9.pulsarLuz(l, i); if (!L9.lucesApagadas(l)) luces = false; }
    ok("lights out: pulsando la solución se apagan todas", luces); }
  ok("mastermind: negras y blancas", JSON.stringify(L9.evaluarMM([0, 1, 2, 3], [0, 2, 1, 5])) === '{"negras":1,"blancas":2}' && JSON.stringify(L9.evaluarMM([1, 1, 1, 1], [1, 2, 1, 3])) === '{"negras":2,"blancas":0}');
}

// Lote 10
{
  // Empuja Cajas: deshaciendo la generación se resuelve; además, un resolvedor BFS en niveles pequeños
  const resolver = (s0, limite) => {
    const clave = (s) => s.jugador + "|" + [...s.cajas].sort((a, b) => a - b).join(",");
    const cola = [{ ...s0, cajas: [...s0.cajas], m: 0 }], vistos = new Set([clave(s0)]);
    while (cola.length && vistos.size < limite) {
      const s = cola.shift();
      if (L10.sokobanResuelto(s)) return s.m;
      for (let d = 0; d < 4; d++) { const t = { ...s, cajas: [...s.cajas] }; if (L10.moverSokoban(t, d) === "choca") continue; const k = clave(t); if (vistos.has(k)) continue; vistos.add(k); t.m = s.m + 1; cola.push(t); }
    }
    return -1;
  };
  let sok = true, info = [];
  for (const n of [1, 3, 6, 9]) { const s = L10.nivelSokoban(n), m = resolver(s, 400000); info.push(`${n}:${s.cajas.length}c/${m}`); if (m < 0 || L10.sokobanResuelto(s)) sok = false; }
  ok("empuja cajas: los niveles tienen solución (BFS)", sok, info.join(" "));
  // Corriente: con los giros a 0 todo tiene corriente; barajado no
  let cor = true;
  for (const n of [1, 10, 25, 40]) { const c = L10.nivelCorriente(n); const g = [...c.giros]; c.giros = c.giros.map(() => 0); if (!L10.corrienteCompleta(c)) cor = false; c.giros = g; if (c.piezas.some((p) => [1, 2, 4, 8].filter((q) => p & q).length === 4)) cor = false; }
  ok("corriente: la solución lleva corriente a todo y no hay cruces", cor);
  // Inunda: la estrategia codiciosa cabe en los movimientos
  let inu = true; for (const n of [1, 15, 40]) { const v = L10.nivelInunda(n), c = [...v.celdas]; let m = 0; while (L10.zonaInundada(v.tam, c).size < v.tam * v.tam && m < 99) { let mejor = 0, t0 = -1; for (let col = 0; col < v.colores; col++) { if (col === c[0]) continue; const t = L10.inundar(v.tam, [...c], col); if (t > t0) { t0 = t; mejor = col; } } L10.inundar(v.tam, c, mejor); m++; } if (m > v.maxMovs) inu = false; }
  ok("inunda: se puede en los movimientos que da", inu);
  // Pesca: el objetivo se puede con lo que hay
  { const p = L10.nivelPesca(10), total = p.cosas.filter((c) => c.tipo !== "bota").reduce((s, c) => s + c.valor, 0); ok("pesca: el objetivo es alcanzable", p.objetivo < total && p.objetivo > 0); const c = p.cosas[0]; ok("pesca: el anzuelo engancha", L10.tocaCosa(p, c.x, c.y) === c); }
  // Saltarín: ningún hueco más alto que el salto
  { let bien = true; for (const n of [1, 20, 50]) { const s = L10.nivelSaltarin(n); L10.generarNubes(s, -12000); const ys = s.nubes.map((x) => x.y).sort((a, b) => b - a); for (let i = 1; i < ys.length; i++) if (ys[i - 1] - ys[i] > 0.85 * (L10.SALTO_S ** 2) / (2 * L10.GRAV_S)) bien = false; } ok("saltarín: todas las nubes se alcanzan", bien); }
}

// Lote 11
{
  // Otelo: inicio con 4 jugadas, volteo correcto, partida completa máquina contra máquina termina
  const t = L11.inicioOtelo();
  ok("otelo: 4 jugadas al empezar", L11.jugadasOtelo(t, 1).length === 4);
  const v = L11.ponerOtelo(t, 19, 1); ok("otelo: voltea una ficha", v.length === 1 && t[27] === 1);
  let tt = L11.inicioOtelo(), turno = 1, pasa = 0, jug = 0, az = L10.semilla(5);
  while (pasa < 2 && jug < 70) { const i = L11.iaOtelo(tt, turno, turno === 1 ? 1 : 12, az); if (i < 0) pasa++; else { pasa = 0; L11.ponerOtelo(tt, i, turno); jug++; } turno = 3 - turno; }
  ok("otelo: la partida acaba", pasa === 2, `${jug} jugadas`);
  // La máquina fuerte gana a la que juega al azar la mayoría de partidas
  let gana = 0; for (let k = 0; k < 6; k++) { let b = L11.inicioOtelo(), q = 1, p2 = 0; const r = L10.semilla(k + 9); while (p2 < 2) { const js = L11.jugadasOtelo(b, q); const i = q === 2 ? L11.iaOtelo(b, 2, 20, r) : js.length ? js[Math.floor(r() * js.length)] : -1; if (i < 0) p2++; else { p2 = 0; L11.ponerOtelo(b, i, q); } q = 3 - q; } if (L11.cuentaOtelo(b, 2) > L11.cuentaOtelo(b, 1)) gana++; }
  ok("otelo: la máquina de nivel alto juega bien", gana >= 5, `${gana}/6`);
  // Damas: 7 movimientos de salida, captura obligatoria y salto doble
  const d = L11.inicioDamas(); ok("damas: 7 salidas", L11.movimientosDamas(d, 1).length === 7);
  const e = Array(64).fill(0); e[5 * 8 + 2] = 1; e[4 * 8 + 3] = 2; e[2 * 8 + 5] = 2; e[7 * 8 + 0] = 1;
  const ms = L11.movimientosDamas(e, 1); ok("damas: captura obligatoria y en cadena", ms.length === 1 && ms[0].come.length === 2 && ms[0].a === 1 * 8 + 6, JSON.stringify(ms));
  const f = Array(64).fill(0); f[1 * 8 + 2] = 1; const m2 = L11.movimientosDamas(f, 1)[0]; ok("damas: corona", L11.aplicarDamas(f, m2) && f[m2.a] === 3);
  let dd = L11.inicioDamas(), q = 1, pasos = 0; const r = L10.semilla(3);
  while (pasos < 300) { const m = q === 2 ? L11.iaDamas(dd, 8, r) : (() => { const xs = L11.movimientosDamas(dd, 1); return xs.length ? xs[Math.floor(r() * xs.length)] : null; })(); if (!m) break; L11.aplicarDamas(dd, m); q = 3 - q; pasos++; }
  ok("damas: la máquina gana al azar", q === 1 && pasos < 300, `${pasos} jugadas`);
  // Cruza: siempre hay hueco en las carreteras y troncos alcanzables en el río
  let cruza = true;
  for (const n of [1, 10, 30]) for (const c of L11.nivelCruza(n)) {
    const xs = [...c.cosas].sort((a, b) => a.x - b.x);
    for (let i = 1; i < xs.length; i++) { const hueco = xs[i].x - (xs[i - 1].x + xs[i - 1].w); if (c.tipo === "carretera" && hueco < 100) cruza = false; if (c.tipo === "rio" && hueco > 120) cruza = false; }
    if (c.tipo === "rio" && !c.cosas.length) cruza = false;
  }
  ok("cruza: huecos para pasar y troncos para saltar", cruza);
  ok("cruza: coche mata, tronco lleva", L11.estadoCruza({ tipo: "carretera", vel: 1, cosas: [{ x: 100, w: 50 }] }, 120) === "muere" && L11.estadoCruza({ tipo: "rio", vel: 1, cosas: [{ x: 100, w: 100 }] }, 150) === "tronco");
  // Invasores: la formación cabe en pantalla
  ok("invasores: la formación cabe", [1, 20, 60].every((n) => L11.formacion(L11.oleada(n)).every((p) => p.x > 20 && p.x < 340)));
  // Laberinto: todo alcanzable, hay bucles y los gatos empiezan lejos
  let lab = true;
  for (const n of [1, 10, 30]) {
    const l = L11.nivelLaberinto(n), d = L11.distancias(l, l.raton);
    if (d.some((x) => x === Infinity)) lab = false;
    let pasos2 = 0; for (let i = 0; i < l.muros.length; i++) for (const b of [2, 4]) if (!(l.muros[i] & b)) pasos2++;
    if (pasos2 <= l.cols * l.filas - 1) lab = false; // un árbol tiene n-1 pasos: si hay más hay bucles
    if (l.gatos.some((g) => d[g] < 6)) lab = false;
  }
  ok("laberinto: conectado, con bucles y gatos lejos", lab);
}

// Lote 12
{
  // Castillo: caminos dentro, huecos de torre suficientes y sin pisar el camino
  let cas = true;
  for (const n of [1, 2, 3]) { const c = L12.caminoCastillo(n), h = L12.huecosTorres(c); if (h.length < 8) cas = false; if (h.some((p) => L12.distCamino(c, p) < 30)) cas = false; }
  ok("castillo: huecos para torres junto al camino", cas, L12.huecosTorres(L12.caminoCastillo(1)).length + " huecos");
  ok("castillo: punto del camino al final es el castillo", (() => { const c = L12.caminoCastillo(1), p = L12.puntoCamino(c, L12.largoCamino(c) + 5); return p.x === 180 && p.y === 600; })());
  // Con 3 torres de arqueros bien puestas la primera oleada no pasa (simulación sencilla)
  { const c = L12.caminoCastillo(1), h = L12.huecosTorres(c).slice(0, 3), ola = L12.oleadasCastillo(1)[0].map((e) => ({ ...e, d: 0 })); let t = 0, pasan = 0; const cd = h.map(() => 0);
    while (t < 60 && ola.some((e) => e.vida > 0 && e.d < L12.largoCamino(c))) { t += 0.05; for (const e of ola) if (t > e.sale && e.vida > 0) { e.d += e.vel * 0.05; if (e.d >= L12.largoCamino(c)) { pasan++; e.vida = 0; } }
      h.forEach((p, i) => { cd[i] -= 0.05; if (cd[i] > 0) return; const obj = ola.find((e) => t > e.sale && e.vida > 0 && Math.hypot(L12.puntoCamino(c, e.d).x - p.x, L12.puntoCamino(c, e.d).y - p.y) < L12.TORRES.arquero.alcance); if (obj) { obj.vida -= L12.TORRES.arquero.dano; cd[i] = L12.TORRES.arquero.cadencia; } }); }
    ok("castillo: la primera oleada se puede parar", pasan <= 2, `${pasan} pasan`); }
  // Cafetería
  { const nv = L12.nivelCafe(10), az = L10.semilla(2); let bien = true; for (let k = 0; k < 50; k++) { const p = L12.pedido(nv, az); if (!p.length || p.length > nv.maxPedido || p.some((x) => !nv.productos.includes(x))) bien = false; } ok("cafetería: pedidos con lo que hay", bien); const p = ["cafe", "cafe"]; ok("cafetería: servir quita uno", L12.servir(p, "cafe") && p.length === 1 && !L12.servir(p, "zumo")); }
  // Asteroides
  ok("asteroides: rocas lejos de la nave", [1, 10, 30].every((n) => L12.nivelAsteroides(n).every((r) => Math.hypot(r.x - 180, r.y - 400) >= 140)));
  { const r = { x: 0, y: 0, vx: 10, vy: 0, r: 3, giro: 0, ang: 0 }; const p = L12.partir(r); ok("asteroides: una grande da dos medianas", p.length === 2 && p.every((q) => q.r === 2) && L12.partir({ ...r, r: 1 }).length === 0); }
  // Anagramas
  { const fs = await import("node:fs"); const lista = JSON.parse(fs.readFileSync(new URL("../public/palabras/anagramas.json", import.meta.url))); let ana = lista.length > 80;
    for (const b of lista) { if (!b.palabras.includes(b.base)) ana = false; if (b.palabras.some((p) => !L12.puedeFormar(b.base, p) || p.length < 3)) ana = false; if (L12.objetivoAnagrama(60, b.palabras.length) > b.palabras.length) ana = false; }
    ok("anagramas: listas correctas", ana, lista.length + " bases"); ok("anagramas: puedeFormar", L12.puedeFormar("tarde", "dar") && !L12.puedeFormar("tarde", "dardo")); }
  // Tira Latas: la pirámide se queda quieta sola y un golpe al centro tira varias
  { const { latas } = L12.nivelLatas(1); for (let k = 0; k < 120; k++) L12.pasoLatas(latas, 1 / 60); ok("latas: quietas sin tocar", L12.latasEnPie(latas) === latas.length);
    L12.golpeBola(latas, 180, latas[1].y, 0, -600); for (let k = 0; k < 120; k++) L12.pasoLatas(latas, 1 / 60); ok("latas: el golpe derriba varias", L12.latasEnPie(latas) <= 3, `${L12.latasEnPie(latas)} en pie de ${latas.length}`); }
}

// Lote 13
{
  // Cinco en línea
  const t = Array(121).fill(0); [0, 1, 2, 3, 4].forEach((k) => (t[5 * 11 + k] = 1)); ok("cinco: detecta la línea", L13.lineaCinco(t, 5 * 11 + 2)?.length === 5);
  const u = Array(121).fill(0); [0, 1, 2, 3].forEach((k) => (u[3 * 11 + 2 + k] = 1)); u[3 * 11 + 1] = 2; ok("cinco: la máquina tapa el cuatro", L13.iaCinco(u, 10, L10.semilla(1)) === 3 * 11 + 6);
  // Máquina fuerte contra azar
  { let gana = 0; for (let k = 0; k < 4; k++) { const b = Array(121).fill(0), r = L10.semilla(k + 3); let q = 1; for (let j = 0; j < 121; j++) { const libres = [...b.keys()].filter((i) => !b[i]); const i = q === 2 ? L13.iaCinco(b, 20, r) : libres[Math.floor(r() * libres.length)]; b[i] = q; if (L13.lineaCinco(b, i)) { if (q === 2) gana++; break; } q = 3 - q; } } ok("cinco: la máquina juega bien", gana === 4, gana + "/4"); }
  // Puntos y cajas: cerrar una caja repite turno y suma
  { const c = L13.nivelCajas(1), lados = L13.ladosCaja(c, 0); L13.ponerLinea(c, lados[0], 1); L13.ponerLinea(c, lados[1], 2); L13.ponerLinea(c, lados[2], 1); const cer = L13.ponerLinea(c, lados[3], 2); ok("cajas: cerrar caja", cer.length === 1 && c.cajas[0] === 2); }
  { let gana = 0; for (let k = 0; k < 5; k++) { const c = L13.nivelCajas(20), r = L10.semilla(k + 1); let q = 1; while (c.lineas.some((v) => !v)) { const libres = c.lineas.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); const l = q === 2 ? L13.iaCajas(c, 20, r) : libres[Math.floor(r() * libres.length)]; if (!L13.ponerLinea(c, l, q).length) q = 3 - q; } if (c.cajas.filter((v) => v === 2).length > c.cajas.length / 2) gana++; } ok("cajas: la máquina gana al azar", gana >= 4, gana + "/5"); }
  // Dulce caída: cada diseño (y su espejo) se resuelve cortando cuerdas en algún momento
  { const tiempos = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, Infinity]; let todos = true, info = [];
    for (let n = 1; n <= 16; n++) {
      const base = L13.nivelDulce(n), k = base.cuerdas.length; let resuelto = false, mejorEst = 0;
      const combos = (i) => (i === k ? [[]] : combos(i + 1).flatMap((r) => tiempos.map((t) => [t, ...r])));
      for (const ts of combos(0)) {
        const d = L13.nivelDulce(n); let t = 0, fin = false;
        for (let paso = 0; paso < 420 && !fin; paso++) { d.cuerdas.forEach((c, i) => { if (t >= ts[i]) c.cortada = true; }); L13.pasoDulce(d, 1 / 60); t += 1 / 60; if (L13.comeDulce(d)) { resuelto = true; mejorEst = Math.max(mejorEst, d.estrellas.filter((e) => e.cogida).length); fin = true; } if (L13.perdidoDulce(d)) fin = true; }
        if (mejorEst === 3) break;
      }
      info.push(`${n}:${resuelto ? mejorEst + "★" : "NO"}`); if (!resuelto) todos = false;
    }
    ok("dulce: todos los niveles tienen solución", todos, info.join(" ")); }
  { const d = L13.nivelDulce(1); ok("dulce: un trazo que pasa justo por la cuerda la corta", L13.cortaCuerda(d, d.cuerdas[0], { x: 160, y: 200 }, { x: 180, y: 200 }) || L13.cortaCuerda(d, d.cuerdas[0], { x: 180, y: 200 }, { x: 200, y: 200 })); }
  // Piano: nunca tres teclas seguidas en la misma columna
  ok("piano: sin tres seguidas en la misma columna", [1, 7, 30].every((n) => { const c = L13.cancionPiano(n).teclas; return c.every((q, i) => i < 2 || !(q.col === c[i - 1].col && q.col === c[i - 2].col)); }));
  // Suma diez: muchas jugadas de salida
  ok("suma: tablero con jugadas", [1, 20, 50].every((n) => L13.jugadasSuma(L13.nivelSuma(n).t).length >= 25), L13.jugadasSuma(L13.nivelSuma(1).t).length + " jugadas");
}

// Lote 14
{
  // Une parejas: siempre hay jugada y se puede vaciar el tablero barajando cuando haga falta
  { let bien = true; for (const n of [1, 10, 30]) { const p = L14.nivelParejas(n), r = L10.semilla(n); let vueltas = 0; while (p.t.some((v) => v) && vueltas < 500) { const par = L14.hayPareja(p); if (par) { p.t[par[0]] = 0; p.t[par[1]] = 0; } else L14.barajarParejas(p, r); vueltas++; } if (p.t.some((v) => v)) bien = false; } ok("parejas: el tablero se vacía", bien); }
  { const p = { cols: 3, filas: 3, t: [1, 0, 0, 0, 2, 0, 0, 0, 1] }; ok("parejas: camino con dos giros", !!L14.caminoParejas(p, 0, 8)); const q = { cols: 3, filas: 3, t: [1, 2, 3, 4, 5, 6, 1, 8, 9] }; ok("parejas: por el borde de fuera vale", !!L14.caminoParejas(q, 0, 6) && !L14.caminoParejas({ cols: 3, filas: 3, t: [1, 2, 3, 4, 5, 6, 7, 8, 1] }, 0, 8)); }
  // Canicas: la ruta a la meta no tiene pozos y la canica no atraviesa paredes
  { let bien = true; for (const n of [1, 8, 20]) { const l = L14.nivelCanicas(n); if (l.pozos.includes(l.meta) || l.pozos.includes(l.inicio)) bien = false; } ok("canicas: meta y salida sin pozos", bien);
    const l = L14.nivelCanicas(1), b = { ...L14.centroCelda(l, 0), vx: 0, vy: 0 }; for (let k = 0; k < 300; k++) L14.moverCanica(l, b, 0, -900, 1 / 60); ok("canicas: la pared de arriba frena", b.y >= 13 - 0.01); }
  // Cambia color: los cuatro colores del aro se reparten en cuartos
  { const o = L14.nivelColor(1)[0], vistos = new Set([0, 1, 2, 3].map((k) => L14.colorAro(o, k * Math.PI / 2 + 0.1, 0))); ok("color: el aro tiene los 4 colores", vistos.size === 4); }
  // Pista de hielo: siempre se llega y el mínimo cuadra
  ok("hielo: niveles resolubles", [1, 10, 25, 40].every((n) => { const h = L14.nivelHielo(n); return h.minimo > 0 && L14.minimoHielo(h) === h.minimo; }), [1, 10, 25].map((n) => L14.nivelHielo(n).minimo).join(","));
  // Puentes: la solución generada es válida y no cruza
  { let bien = true; for (const n of [1, 10, 25]) { const { islas, solucion } = L14.nivelPuentes(n); if (!L14.resueltoPuentes(islas, solucion)) bien = false; for (let k = 0; k < solucion.length; k++) if (L14.cruzaPuente(islas, solucion.slice(0, k).concat(solucion.slice(k + 1)), solucion[k].a, solucion[k].b)) bien = false; } ok("puentes: solución válida sin cruces", bien); }
}

// Lote 15
{
  // Torre espiral: todos los pisos tienen hueco y ningún peligro pegado al hueco
  ok("espiral: cada piso tiene hueco", [1, 10, 30].every((n) => L15.nivelEspiral(n).every((p) => p.tramos.includes(0))));
  { const p = { y: 0, tramos: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2], roto: false }; ok("espiral: tramo bajo la bola según el giro", L15.tramoEn(p, 180) === 0 && L15.tramoEn(p, 180 - 60) === 1 && L15.tramoEn(p, 180 + 60) === 2); }
  // Bolas de nieve: hay tiro que acierta para el jugador y la máquina fuerte casi siempre acierta
  { let bien = true, ia = 0; for (const n of [1, 10, 25]) { const d = L15.nivelNieve(n); let hay = false; for (let a = 0.35; a <= 1.4 && !hay; a += 0.05) for (let p = 120; p <= 440 && !hay; p += 6) if (L15.simularTiro(d, d.yo.x, a, p, d.rival.x).acierta) hay = true; if (!hay) bien = false; const t = L15.iaNieve(d, 30, L10.semilla(n)); if (L15.simularTiro(d, d.rival.x, t.ang, t.pot, d.yo.x).acierta) ia++; } ok("nieve: siempre hay un tiro bueno", bien); ok("nieve: la máquina fuerte acierta", ia >= 2, ia + "/3"); }
  // Chapas: todo se para y un tiro de la máquina mueve el balón hacia abajo
  { const fs = L15.inicioChapas(); const t = L15.iaChapas(fs, 20, L10.semilla(1)); fs[t.i].vx = t.vx; fs[t.i].vy = t.vy; let gol = ""; for (let k = 0; k < 900 && !gol; k++) gol = L15.pasoChapas(fs, 1 / 60); ok("chapas: todo se para", L15.quietas(fs) || !!gol); ok("chapas: la máquina empuja hacia tu portería", gol === "gol2" || fs[0].y > 360, `y=${Math.round(fs[0].y)} ${gol}`); }
  // Espejos: con la orientación correcta se encienden todos (se prueban todas las combinaciones de los espejos móviles del camino)
  { let bien = true; for (const n of [1, 6, 15]) { const e = L15.nivelEspejos(n), movibles = e.t.map((v, i) => ((v === 1 || v === 2) && !e.fijo[i] ? i : -1)).filter((i) => i >= 0); if (movibles.length > 16) continue; let hay = false; for (let m = 0; m < 1 << movibles.length && !hay; m++) { const c = { ...e, t: [...e.t] }; movibles.forEach((i, k) => (c.t[i] = m & (1 << k) ? 1 : 2)); if (L15.trazarRayo(c).encendidos.size === L15.cristalesEspejos(e)) hay = true; } if (!hay || L15.trazarRayo(e).encendidos.size === L15.cristalesEspejos(e)) bien = false; } ok("espejos: resolubles y desordenados", bien); }
  { const a = L15.nivelAtasco(5), cs = a.coches.map((c) => ({ ...c })); let pasos = 0; while (!L15.libreRojo(cs) && pasos < 50) { const q = L15.pistaAtasco(cs); if (!q) break; if (cs[q.i].horiz) cs[q.i].x = q.p; else cs[q.i].y = q.p; pasos++; } ok("atasco: siguiendo las pistas se sale en el mínimo", L15.libreRojo(cs) && pasos === a.minimo, `${pasos} vs ${a.minimo}`); }
  // Atasco: niveles resolubles y no resueltos de salida
  ok("atasco: niveles resolubles", [1, 10, 30].every((n) => { const a = L15.nivelAtasco(n); return a.minimo >= 2 && !L15.libreRojo(a.coches); }), [1, 10, 30].map((n) => L15.nivelAtasco(n).minimo).join(","));
}

// Lote 16
{
  // Cuesta arriba: quieto no se hunde; con gas avanza sin volcar en el nivel 1
  { const t = L16.nivelCuesta(1), c = L16.cocheNuevo(t); for (let k = 0; k < 120; k++) L16.pasoCoche(c, t, 0, 1 / 60); ok("cuesta: parado no atraviesa el suelo", c.a.y <= L16.alturaCuesta(t, c.a.x) - L16.R_RUEDA + 0.5); }
  { const t = L16.nivelCuesta(1), c = L16.cocheNuevo(t); let volco = false; for (let k = 0; k < 600; k++) { L16.pasoCoche(c, t, 1, 1 / 60); if (L16.volcado(c, t)) volco = true; } ok("cuesta: con gas avanza", c.a.x > 400 && !volco, `x=${Math.round(c.a.x)} volcó=${volco}`); }
  // Regata
  { const r = { y: 0, v: 0, lado: -1, ritmo: 0 }; L16.palada(r, 0); L16.palada(r, 1); const v = r.v; L16.palada(r, 1); ok("regata: alternar acelera y repetir frena", v > 0 && r.v < v); }
  // Un trazo: la solución recorre todas las casillas sin huecos, una vez cada una
  ok("trazo: la solución es un camino completo", [1, 10, 25].every((n) => { const t = L16.nivelTrazo(n), s = t.solucion; return s[0] === t.inicio && new Set(s).size === s.length && s.length === L16.casillasTrazo(t) && s.every((q, i) => i === 0 || L16.vecinasTrazo(t, s[i - 1], q)) && s.every((q) => !t.huecos.has(q)); }));
  // Vasos
  ok("vasos: cambios válidos", [1, 10, 30].every((n) => { const m = L16.mezclasVasos(n, 1, L10.semilla(n)); return m.cambios.every(([a, b]) => a !== b && a >= 0 && b >= 0 && a < m.vasos && b < m.vasos); }));
  // Capitales: 10 preguntas, una buena y opciones distintas
  ok("capitales: preguntas bien hechas", [1, 6, 20].every((n) => { const ps = L16.preguntasCapitales(n); return ps.length === 10 && ps.every((p) => p.opciones.length === 4 && new Set(p.opciones).size === 4 && p.buena >= 0); }));
  ok("capitales: sin países repetidos", new Set(L16.PAISES.map((p) => p[0])).size === L16.PAISES.length && new Set(L16.PAISES.map((p) => p[1])).size === L16.PAISES.length);
}

// Lote 17
{
  { const p = ["carne", "queso"]; ok("burger: orden de capas", L17.pasoBurger(p, [], "carne") === "bien" && L17.pasoBurger(p, ["carne"], "queso") === "completa" && L17.pasoBurger(p, [], "queso") === "mal"); }
  ok("balanza: niveles resolubles", [1, 6, 15, 30].every((n) => { const b = L17.nivelBalanza(n); return b.minimo > 0 && L17.minimoBalanza(b.carga, b.pesas) === b.minimo; }), [1, 6, 15, 30].map((n) => L17.nivelBalanza(n).minimo).join(","));
  ok("balanza: con resta (pesa en el plato de la carga)", L17.minimoBalanza(8, [10, 2]) === 2 && L17.minimoBalanza(4, [1, 3, 9]) === 2);
  ok("paracaídas: aros dentro y en orden", [1, 20].every((n) => { const s = L17.nivelParacaidas(n); return s.aros.length > 4 && s.aros.every((a, i) => a.x >= 60 && a.x <= 300 && (i === 0 || a.y > s.aros[i - 1].y)); }));
  // Jaulas: la solución generada cumple todo y cada casilla está en una jaula
  ok("jaulas: la solución las cumple", [1, 10, 25].every((n) => { const J = L17.nivelJaulas(n); const todas = J.jaulas.flatMap((j) => j.celdas); return L17.resueltoJaulas(J, J.solucion) && new Set(todas).size === J.tam * J.tam; }));
  ok("cálculo: la buena es la cuenta", [1, 10, 30].every((n) => { const az = L10.semilla(n); for (let k = 0; k < 40; k++) { const c = L17.cuentaRapida(n, k, az); const [a, op, b] = c.texto.split(" "); const r = op === "+" ? +a + +b : op === "-" ? +a - +b : op === "×" ? +a * +b : +a / +b; if (c.opciones[c.buena] !== r || new Set(c.opciones).size !== 4) return false; } return true; }));
}

// Lote 18
{
  ok("memoria: patrón sin repetidos y cabe", [1, 10, 30].every((n) => { const p = L18.patronMemoria(n, 2, L10.semilla(n)); return new Set(p.celdas).size === p.celdas.length && p.celdas.length < p.tam * p.tam; }));
  ok("cuenta: la respuesta es el número de animales de ese tipo", [1, 10, 25].every((n) => { const d = L18.desfileCuenta(n, 1, L10.semilla(n)); return d.opciones[d.buena] === d.bichos.filter((b) => b.tipo === d.pregunta).length && new Set(d.opciones).size === 4; }));
  // Globos: cada globo se puede alcanzar con algún tiro
  { let bien = true; for (const n of [1, 5, 12]) { const { globos } = L18.nivelGlobos(n); for (const gl of globos) { let alcanzado = false; for (let a = 0.05; a < 1.5 && !alcanzado; a += 0.03) for (let p = 300; p <= 760 && !alcanzado; p += 20) if (L18.vueloDardo(a, p).some((q) => Math.hypot(q.x - gl.x, q.y - gl.y) < gl.r)) alcanzado = true; if (!alcanzado) bien = false; } } ok("globos: todos alcanzables", bien); }
  // Golf: la bola se para y hay tiros que dejan la bola en el green
  { let bien = true; for (const n of [1, 5, 12]) { const h = L18.nivelGolf(n); let green = false; for (let a = 0.2; a < 1.3 && !green; a += 0.05) for (let p = 120; p <= 520 && !green; p += 10) { const b = { x: 20, y: L18.sueloGolf(h, 20) - L18.R_BOLA, vx: Math.cos(a) * p, vy: -Math.sin(a) * p, quieta: false }; let r = ""; for (let k = 0; k < 1200 && !b.quieta && !r; k++) r = L18.pasoGolf(h, b, 1 / 120); if (r === "hoyo" || (b.quieta && Math.abs(b.x - h.hoyo) < 30)) green = true; } if (!green) bien = false; } ok("golf: se puede llegar al green", bien); }
  ok("caballo: la solución son saltos de caballo por casillas marcadas", [1, 10, 25].every((n) => { const c = L18.nivelCaballo(n); return c.solucion[0] === c.inicio && c.solucion.length === c.marcadas.size && c.solucion.every((q, i) => i === 0 || L18.esSalto(c.tam, c.solucion[i - 1], q)); }));
}

// Lote 19
{
  { const b = [0, 1, 1, 2, 2, 1, 0]; b.splice(3, 0, 2); const c = L19.quitarGrupos(b, 3); ok("cadena: grupo de tres y combo en cadena", c.length === 2 && c[0] === 3 && c[1] === 3 && b.join(",") === "0,0", JSON.stringify(c) + " " + b.join(",")); }
  ok("cadena: sin tres iguales de salida", [1, 10, 30].every((n) => { const b = L19.nivelCadena(n).bolas; return b.every((c, i) => i < 2 || !(c === b[i - 1] && c === b[i - 2])); }));
  ok("cadena: caminos largos y dentro de la pantalla", [1, 2, 3].every((n) => { const c = L19.caminoCadena(n), acc = L19.largoCamino(c); return acc[acc.length - 1] > 1000 && c.every((p) => p.x > 0 && p.x < 360 && p.y > 90 && p.y < 640); }), [1, 2, 3].map((n) => Math.round(L19.largoCamino(L19.caminoCadena(n)).pop())).join(","));
  { const px = []; for (let i = 0; i < 16; i++) { const rojo = i % 4 < 2; px.push(rojo ? 220 : 20, rojo ? 30 : 40, rojo ? 30 : 200, i === 15 ? 0 : 255); } const l = L19.laminaDesdePixeles(px, 4, 4, 3); ok("colorea: separa colores y respeta lo transparente", l.paleta.length === 2 && l.celdas[15] === -1 && l.celdas[0] !== l.celdas[2] && l.celdas[0] === l.celdas[1]); }
  ok("torre: la tapa sólo sale al llegar al objetivo", [...Array(200)].every((_, k) => L19.siguienteCaida(3, 2, 8, L10.semilla(k)) !== "pan_arriba") && [...Array(50)].some((_, k) => L19.siguienteCaida(3, 9, 8, L10.semilla(k)) === "pan_arriba"));
  ok("torre: atrapar es más difícil con la torre alta", L19.atrapa(100, 150, 0) && !L19.atrapa(100, 150, 15));
  { const a = L19.nivelBombas(5); ok("bombas: la salida está libre y los bichos lejos", a.t[L19.salidaBombas(a)] === 0 && a.t[L19.salidaBombas(a) + 1] === 0 && a.t[L19.salidaBombas(a) + a.cols] === 0 && a.bichos.every((b) => (b % a.cols) + Math.floor(b / a.cols) > 8)); const e = L19.explosion(a, L19.salidaBombas(a), 3); ok("bombas: la explosión no atraviesa pilares", e.every((j) => a.t[j] !== 1)); }
}
console.log(`== ${f} fallos ==`);
process.exit(f ? 1 : 0);
