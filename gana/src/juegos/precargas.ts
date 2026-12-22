// Qué arte precarga cada juego. Se llama al abrir ese juego (no al arrancar la app) para no bajar 28 MB de golpe.
import type { DefJuego } from "./marco";
import { precargarCartas } from "./cartas";
import { juegoAhorcado, precargarAhorcado } from "./ahorcado";
import { juegoAnagramas, precargarAnagramas } from "./anagramas";
import { juegoAsteroides, precargarAsteroides } from "./asteroides";
import { juegoAtasco, precargarAtasco } from "./atasco";
import { juegoBalanza, precargarBalanza } from "./balanza";
import { juegoBaloncesto, precargarBaloncesto } from "./baloncesto";
import { juegoBillar, precargarBillar } from "./billar";
import { juegoBolas, precargarBolas } from "./bolas";
import { juegoBolos, precargarBolos } from "./bolos";
import { juegoBombas, precargarBombas } from "./bombas";
import { juegoBurbujas, precargarBurbujas } from "./burbujas";
import { juegoCaballo, precargarCaballo } from "./caballo";
import { juegoCadena, precargarCadena } from "./cadena";
import { juegoCafeteria, precargarCafeteria } from "./cafeteria";
import { juegoCajas, precargarCajas } from "./cajas";
import { juegoCalculo, precargarCalculo } from "./calculo";
import { juegoCambiaColor, precargarCambiaColor } from "./cambiacolor";
import { juegoCanicas, precargarCanicas } from "./canicas";
import { juegoCapitales, precargarCapitales } from "./capitales";
import { juegoCarrera, precargarCarrera } from "./carrera";
import { juegoCastillo, precargarCastillo } from "./castillo";
import { juegoChapas, precargarChapas } from "./chapas";
import { juegoCinco, precargarCinco } from "./cinco";
import { juegoColorea, precargarColorea } from "./colorea";
import { juegoSpider, juegoFreeCell } from "./columnas";
import { juegoConecta, precargarConecta } from "./conecta";
import { juegoCorredor, precargarCorredor } from "./corredor";
import { juegoCorriente, precargarCorriente } from "./corriente";
import { juegoCruza, precargarCruza } from "./cruza";
import { juegoCuchillos, precargarCuchillos } from "./cuchillos";
import { juegoCuenta, precargarCuenta } from "./cuenta";
import { juegoCuesta, precargarCuesta } from "./cuesta";
import { juegoDamas, precargarDamas } from "./damas";
import { juegoDardos, precargarDardos } from "./dardos";
import { juegoDesliza, precargarDesliza } from "./desliza";
import { juegoDulce, precargarDulce } from "./dulce";
import { juegoEspejos, precargarEspejos } from "./espejos";
import { juegoEspiral, precargarEspiral } from "./espiral";
import { juegoFlota, precargarFlota } from "./flota";
import { juegoFrutas, precargarFrutas } from "./frutas";
import { juegoFusion, precargarFusion } from "./fusion";
import { juegoGemas, precargarGemas } from "./gemas";
import { juegoGlobos, precargarGlobos } from "./globos";
import { juegoGolfCampo, precargarGolfCampo } from "./golfcampo";
import { juegoHamburguesas, precargarHamburguesas } from "./hamburguesas";
import { juegoHanoi, precargarHanoi } from "./hanoi";
import { juegoHielo, precargarHielo } from "./hielo";
import { juegoHockey, precargarHockey } from "./hockey";
import { juegoHorda, precargarHorda } from "./horda";
import { juegoInunda, precargarInunda } from "./inunda";
import { juegoInvasores, precargarInvasores } from "./invasores";
import { juegoJaulas, precargarJaulas } from "./jaulas";
import { juegoKakuro, precargarKakuro } from "./kakuro";
import { juegoLaberinto, precargarLaberinto } from "./laberinto";
import { juegoLadrillos, precargarLadrillos } from "./ladrillos";
import { juegoLatas, precargarLatas } from "./latas";
import { juegoLuces, precargarLuces } from "./luces";
import { juegoMahjong, precargarMahjong } from "./mahjong";
import { juegoMastermind, precargarMastermind } from "./mastermind";
import { juegoMemoria, precargarMemoria } from "./memoria";
import { juegoMinas, precargarMinas } from "./minas";
import { juegoMinigolf, precargarMinigolf } from "./minigolf";
import { juegoNieve, precargarNieve } from "./nieve";
import { juegoNonograma, precargarNono } from "./nonograma";
import { juegoOtelo, precargarOtelo } from "./otelo";
import { juegoPajaro, precargarPajaro } from "./pajaro";
import { juegoPalabra, precargarPalabra } from "./palabra";
import { juegoParacaidas, precargarParacaidas } from "./paracaidas";
import { juegoParejas, precargarParejas } from "./parejas";
import { juegoPenaltis, precargarPenaltis } from "./penaltis";
import { juegoPesca, precargarPesca } from "./pesca";
import { juegoPiano, precargarPiano } from "./piano";
import { juegoTriPeaks, juegoGolf, juegoPiramide } from "./picos";
import { juegoPiezas, precargarPiezas } from "./piezas";
import { juegoPinball, precargarPinball } from "./pinball";
import { juegoPingPong, precargarPingPong } from "./pingpong";
import { juegoPuentes, precargarPuentes } from "./puentes";
import { juegoPuntos, precargarPuntos } from "./puntos";
import { juegoRegata, precargarRegata } from "./regata";
import { juegoSaltarin, precargarSaltarin } from "./saltarin";
import { juegoSerpiente, precargarSerpiente } from "./serpiente";
import { juegoSimon, precargarSimon } from "./simon";
import { juegoSopa, precargarSopa } from "./sopa";
import { juegoSudoku, precargarSudoku } from "./sudoku";
import { juegoSuma, precargarSuma } from "./suma";
import { juegoTiro, precargarTiro } from "./tiro";
import { juegoTopos, precargarTopos } from "./topos";
import { juegoTorre, precargarTorre } from "./torre";
import { juegoTorreBurger, precargarTorreBurger } from "./torreburger";
import { juegoTrios, precargarTrios } from "./trios";
import { juegoUneParejas, precargarUneParejas } from "./uneparejas";
import { juegoUnir, precargarUnir } from "./unir";
import { juegoUnTrazo, precargarUnTrazo } from "./untrazo";
import { juegoVasos, precargarVasos } from "./vasos";

export const PRECARGA = new Map<DefJuego, () => void>([
  [juegoAhorcado, () => { precargarAhorcado(); }],
  [juegoAnagramas, () => { precargarAnagramas(); }],
  [juegoAsteroides, () => { precargarAsteroides(); }],
  [juegoAtasco, () => { precargarAtasco(); }],
  [juegoBalanza, () => { precargarBalanza(); }],
  [juegoBaloncesto, () => { precargarBaloncesto(); }],
  [juegoBillar, () => { precargarBillar(); }],
  [juegoBolas, () => { precargarBolas(); }],
  [juegoBolos, () => { precargarBolos(); }],
  [juegoBombas, () => { precargarBombas(); }],
  [juegoBurbujas, () => { precargarBurbujas(); }],
  [juegoCaballo, () => { precargarCaballo(); }],
  [juegoCadena, () => { precargarCadena(); }],
  [juegoCafeteria, () => { precargarCafeteria(); }],
  [juegoCajas, () => { precargarCajas(); }],
  [juegoCalculo, () => { precargarCalculo(); }],
  [juegoCambiaColor, () => { precargarCambiaColor(); }],
  [juegoCanicas, () => { precargarCanicas(); }],
  [juegoCapitales, () => { precargarCapitales(); }],
  [juegoCarrera, () => { precargarCarrera(); }],
  [juegoCastillo, () => { precargarCastillo(); }],
  [juegoChapas, () => { precargarChapas(); }],
  [juegoCinco, () => { precargarCinco(); }],
  [juegoColorea, () => { precargarColorea(); }],
  [juegoSpider, () => { precargarCartas(); }],
  [juegoFreeCell, () => { precargarCartas(); }],
  [juegoConecta, () => { precargarConecta(); }],
  [juegoCorredor, () => { precargarCorredor(); }],
  [juegoCorriente, () => { precargarCorriente(); }],
  [juegoCruza, () => { precargarCruza(); }],
  [juegoCuchillos, () => { precargarCuchillos(); }],
  [juegoCuenta, () => { precargarCuenta(); }],
  [juegoCuesta, () => { precargarCuesta(); }],
  [juegoDamas, () => { precargarDamas(); }],
  [juegoDardos, () => { precargarDardos(); }],
  [juegoDesliza, () => { precargarDesliza(); }],
  [juegoDulce, () => { precargarDulce(); }],
  [juegoEspejos, () => { precargarEspejos(); }],
  [juegoEspiral, () => { precargarEspiral(); }],
  [juegoFlota, () => { precargarFlota(); }],
  [juegoFrutas, () => { precargarFrutas(); }],
  [juegoFusion, () => { precargarFusion(); }],
  [juegoGemas, () => { precargarGemas(); }],
  [juegoGlobos, () => { precargarGlobos(); }],
  [juegoGolfCampo, () => { precargarGolfCampo(); }],
  [juegoHamburguesas, () => { precargarHamburguesas(); }],
  [juegoHanoi, () => { precargarHanoi(); }],
  [juegoHielo, () => { precargarHielo(); }],
  [juegoHockey, () => { precargarHockey(); }],
  [juegoHorda, () => { precargarHorda(); }],
  [juegoInunda, () => { precargarInunda(); }],
  [juegoInvasores, () => { precargarInvasores(); }],
  [juegoJaulas, () => { precargarJaulas(); }],
  [juegoKakuro, () => { precargarKakuro(); }],
  [juegoLaberinto, () => { precargarLaberinto(); }],
  [juegoLadrillos, () => { precargarLadrillos(); }],
  [juegoLatas, () => { precargarLatas(); }],
  [juegoLuces, () => { precargarLuces(); }],
  [juegoMahjong, () => { precargarMahjong(); }],
  [juegoMastermind, () => { precargarMastermind(); }],
  [juegoMemoria, () => { precargarMemoria(); }],
  [juegoMinas, () => { precargarMinas(); }],
  [juegoMinigolf, () => { precargarMinigolf(); }],
  [juegoNieve, () => { precargarNieve(); }],
  [juegoNonograma, () => { precargarNono(); }],
  [juegoOtelo, () => { precargarOtelo(); }],
  [juegoPajaro, () => { precargarPajaro(); }],
  [juegoPalabra, () => { precargarPalabra(); }],
  [juegoParacaidas, () => { precargarParacaidas(); }],
  [juegoParejas, () => { precargarParejas(); }],
  [juegoPenaltis, () => { precargarPenaltis(); }],
  [juegoPesca, () => { precargarPesca(); }],
  [juegoPiano, () => { precargarPiano(); }],
  [juegoTriPeaks, () => { precargarCartas(); }],
  [juegoGolf, () => { precargarCartas(); }],
  [juegoPiramide, () => { precargarCartas(); }],
  [juegoPiezas, () => { precargarPiezas(); }],
  [juegoPinball, () => { precargarPinball(); }],
  [juegoPingPong, () => { precargarPingPong(); }],
  [juegoPuentes, () => { precargarPuentes(); }],
  [juegoPuntos, () => { precargarPuntos(); }],
  [juegoRegata, () => { precargarRegata(); }],
  [juegoSaltarin, () => { precargarSaltarin(); }],
  [juegoSerpiente, () => { precargarSerpiente(); }],
  [juegoSimon, () => { precargarSimon(); }],
  [juegoSopa, () => { precargarSopa(); }],
  [juegoSudoku, () => { precargarSudoku(); }],
  [juegoSuma, () => { precargarSuma(); }],
  [juegoTiro, () => { precargarTiro(); }],
  [juegoTopos, () => { precargarTopos(); }],
  [juegoTorre, () => { precargarTorre(); }],
  [juegoTorreBurger, () => { precargarTorreBurger(); }],
  [juegoTrios, () => { precargarTrios(); }],
  [juegoUneParejas, () => { precargarUneParejas(); }],
  [juegoUnir, () => { precargarUnir(); }],
  [juegoUnTrazo, () => { precargarUnTrazo(); }],
  [juegoVasos, () => { precargarVasos(); }],
]);
