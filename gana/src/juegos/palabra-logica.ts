// Palabra Secreta (tipo Wordle en español): 6 intentos para adivinar una palabra de 5 letras. Verde = en su sitio,
// mostaza = está en otro sitio, gris = no está. Las repetidas se cuentan bien (una E de más sale gris).

export type Pista = "bien" | "esta" | "no";

/** Palabras que pueden salir de solución (comunes y sin tildes). Las que se aceptan como intento vienen del diccionario. */
export const SOLUCIONES: string[] = [
  "perro gatos cielo campo playa monte lucha fuego tigre llave mundo carta queso pluma barco viaje nieve noche verde dulce",
  "huevo leche arroz pollo fruta limon melon trigo mango pasta salsa sopas horno plato vasos mesas silla libro papel lapiz",
  "regla radio reloj piano arpas banda canto baile globo juego balon gorra botas falda manta ropas brazo dedos manos pecho",
  "mente sueño risas calor nubes rayos arena rosas tallo hojas ramas selva costa marea barca remos velas calle plaza torre",
  "techo pared suelo ramal patio vacas cerdo oveja burro mulas cabra zorro lobos raton ganso garza buhos loros perla plata",
  "cobre metal cinta clavo tabla marco brasa panes bollo tarta pasas peras jamon gamba pulpo nadar subir bajar abrir mirar",
  "ganar jugar sumar tocar coger dejar poner hacer decir venir salir mover soñar comer beber feliz bravo tonto listo lento",
  "debil chico corto largo ancho nuevo viejo joven claro sucio suave agrio pobre lleno vacio amigo novio padre madre primo",
  "nieto tropa grupo clase curso tarea color negro lunes enero marzo abril junio julio hotel museo circo feria banco avion",
  "coche carro patin canoa reina sabio heroe bruja enano sabor ruido grito susto broma poema verso letra frase texto tecla",
  "pizza tacos cafes",
].join(" ").split(" ");

/** Quita tildes y diéresis (la ñ se queda). */
export function normalizar(s: string): string {
  return s.toLowerCase().replace(/ñ/g, "\u0001").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0001/g, "ñ");
}

export function evaluar(intento: string, solucion: string): Pista[] {
  const r: Pista[] = Array(5).fill("no"), quedan: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (intento[i] === solucion[i]) r[i] = "bien";
    else quedan[solucion[i]] = (quedan[solucion[i]] ?? 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (r[i] === "bien") continue;
    if (quedan[intento[i]]) { r[i] = "esta"; quedan[intento[i]]--; }
  }
  return r;
}

/** La solución del nivel n: orden barajado fijo (todo el mundo tiene la misma palabra en el mismo nivel). */
export function solucionDe(n: number): string {
  const k = SOLUCIONES.length, paso = 97; // 97 y la longitud no tienen divisores comunes: recorre todas sin repetir
  return SOLUCIONES[((n - 1) * paso + 13) % k];
}

/** Estado de cada letra del teclado (lo mejor que se sabe de ella). */
export function teclado(intentos: string[], solucion: string): Record<string, Pista> {
  const t: Record<string, Pista> = {}, orden = { no: 0, esta: 1, bien: 2 };
  for (const p of intentos) evaluar(p, solucion).forEach((e, i) => { const l = p[i]; if (!t[l] || orden[e] > orden[t[l]]) t[l] = e; });
  return t;
}

export function estrellasDe(intentos: number): number { return intentos <= 3 ? 3 : intentos <= 5 ? 2 : 1; }
