// Los juegos propios de PlayPaga, en el orden en que salen en la app.
export * from "./j2048";
export * as gemas from "./gemas-logica";
export { precargarGemas } from "./gemas";
export * from "./bloques";
export * from "./solitario";
import { juego2048 } from "./j2048";
import { juegoGemas } from "./gemas";
import { juegoBloques } from "./bloques";
import { juegoSolitario } from "./solitario";
import type { DefJuego } from "./marco";
export const JUEGOS: DefJuego[] = [juegoGemas, juegoSolitario, juegoBloques, juego2048];
