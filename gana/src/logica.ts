// Lógica sin pantalla de la app Gana (se prueba con Node: pruebas/logica.mjs).

export interface Movimiento { monedas: number; tipo: string; estado: string; libera_en: string | null; titulo: string | null; created_at: string }
export interface Retiro { id: number; monedas: number; cent: number; metodo: Metodo; marca: string | null; estado: string; nota: string | null; created_at: string }
export interface Proveedor { id: string; nombre: string; tipo: "ofertas" | "encuestas" }
export type Metodo = "paypal" | "banco" | "tarjeta";

export interface Estado {
  disponible: number; retenido: number; ganado: number;
  racha: number; diario_hecho: boolean; diario_hoy: number;
  codigo: string; invitado: boolean; invitados: number;
  anuncios_hoy: number; anuncios_dia: number; anuncio_monedas: number;
  monedas_por_euro: number; retiro_minimo: number; retiros_activos: boolean; bloqueado: boolean;
  proveedores: Proveedor[]; movimientos: Movimiento[]; retiros: Retiro[];
}

/** «1.234» (monedas, con puntos de miles). */
export function monedas(n: number): string {
  return Math.trunc(n).toLocaleString("es-ES");
}

/** «1,23 €» a partir de monedas, con el ratio fijo. */
export function euros(m: number, porEuro = 1000): string {
  return (Math.floor((m * 100) / porEuro) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

/** Cuánto le falta para el mínimo de retiro, de 0 a 1. */
export function progresoRetiro(e: Pick<Estado, "disponible" | "retiro_minimo">): number {
  return Math.max(0, Math.min(1, e.disponible / Math.max(1, e.retiro_minimo)));
}

/** Importes de retiro que se ofrecen (5, 10, 20, 50 €) que caben en el saldo. */
export const IMPORTES = [1, 2, 5, 10, 20, 50];
/** Cantidades que se pueden cobrar con lo que tienes (desde el mínimo del método elegido). */
export function importesRetiro(e: Pick<Estado, "disponible" | "retiro_minimo" | "monedas_por_euro">, minimo = e.retiro_minimo): number[] {
  return IMPORTES.map((x) => x * e.monedas_por_euro).filter((m) => m >= minimo && m <= e.disponible);
}
/** Mínimos por método (el servidor manda los suyos; estos son los de por defecto). */
export const MINIMOS: Record<Metodo, number> = { tarjeta: 1000, paypal: 2000, banco: 5000 };

/** Valida el destino antes de mandarlo (el servidor vuelve a comprobarlo). Devuelve el error o null. */
export function validarDestino(metodo: Metodo, destino: string): string | null {
  const d = destino.trim();
  if (metodo === "paypal") return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d) ? null : "Escribe el correo de tu cuenta de PayPal.";
  if (metodo === "banco") {
    const iban = d.replace(/\s+/g, "").toUpperCase();
    if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$/.test(iban)) return "Escribe tu IBAN completo (ES00 0000 …).";
    return ibanValido(iban) ? null : "Ese IBAN no es correcto: revisa los números.";
  }
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d) ? null : "Escribe el correo donde quieres recibir la tarjeta regalo.";
}

/** Comprobación del IBAN (módulo 97), para avisar antes de enviar uno mal escrito. */
export function ibanValido(iban: string): boolean {
  const s = (iban.slice(4) + iban.slice(0, 4)).toUpperCase();
  let resto = 0;
  for (const c of s) {
    const v = c >= "A" && c <= "Z" ? String(c.charCodeAt(0) - 55) : c;
    for (const d of v) resto = (resto * 10 + Number(d)) % 97;
  }
  return resto === 1;
}

/** Oculta el destino al enseñarlo (correo o IBAN). */
export function ocultar(destino: string): string {
  const d = destino.trim();
  if (d.includes("@")) { const [u, dom] = d.split("@"); return `${u.slice(0, 2)}•••@${dom}`; }
  const s = d.replace(/\s+/g, "");
  return `${s.slice(0, 4)} •••• ${s.slice(-4)}`;
}

/** Texto de cada tipo de movimiento. */
export function nombreMovimiento(m: Movimiento): string {
  if (m.titulo) return m.titulo;
  return ({ oferta: "Oferta completada", encuesta: "Encuesta", anuncio: "Anuncio visto", juego: "Jugando", diario: "Racha diaria",
    referido: "Por tu invitado", mision: "Misión cumplida", propia: "Oferta PlayPaga", nivel: "Extra de tu nivel", retiro: "Retiro", retiro_devuelto: "Retiro devuelto", anulada: "Oferta anulada", ajuste: "Ajuste" } as Record<string, string>)[m.tipo] ?? m.tipo;
}

/** Errores del servidor en palabras de usuario. */
export function mensajeError(e: unknown): string {
  const t = e instanceof Error ? e.message : String(e ?? "");
  const tabla: [RegExp, string][] = [
    [/already_claimed/, "Ya has cogido la racha de hoy. Vuelve mañana."],
    [/withdrawals_closed/, "Los retiros se abren muy pronto. Tus monedas te esperan."],
    [/below_minimum/, "Aún no llegas al mínimo para retirar."],
    [/insufficient/, "No tienes tantas monedas disponibles."],
    [/account_too_new/, "Tu cuenta es muy nueva: podrás retirar en unos días."],
    [/pending_exists/, "Ya tienes un retiro en camino. Cuando llegue, puedes pedir otro."],
    [/bad_destination/, "Revisa los datos de pago."],
    [/blocked/, "Tu cuenta está en revisión. Escríbenos si crees que es un error."],
    [/bad_code/, "Ese código no existe."],
    [/own_code/, "Ese es tu propio código."],
    [/already_invited/, "Ya usaste un código de invitación."],
    [/too_late/, "El código de invitación solo se puede usar la primera semana."],
    [/same_device/, "No se puede usar un código de otra cuenta del mismo móvil."],
    [/not_completed/, "Todavía no está hecha. ¡Ya casi!"],
    [/already_done/, "Esta oferta ya la hiciste."],
    [/missing_proof/, "Escribe la prueba (tu usuario o un enlace)."],
    [/no_session/, "La partida se cerró. Vuelve a entrar al juego."],
    [/fetch|network|Failed to fetch/i, "Sin conexión. Inténtalo de nuevo."],
  ];
  return tabla.find(([r]) => r.test(t))?.[1] ?? "Algo ha fallado. Inténtalo de nuevo.";
}

/** Huella del dispositivo (hash): con el id del sistema en el móvil, o una aleatoria guardada en la web. */
export async function huella(base: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gana:" + base));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------------ avisos (notificaciones locales)

export interface Aviso { id: number; titulo: string; cuerpo: string; en: Date }
const aLas = (base: Date, dias: number, hora: number, min = 0): Date => { const d = new Date(base); d.setDate(d.getDate() + dias); d.setHours(hora, min, 0, 0); return d; };

/** Avisos que tocan desde «ahora» con el estado actual. Pocos y útiles: cofre listo, racha en peligro, evento y
 *  un recordatorio si lleva días sin entrar. Sin cifras inventadas ni «puede que ganes»: todo es lo que ya tiene. */
export function planAvisos(e: Pick<Estado, "diario_hecho" | "racha" | "disponible" | "retiro_minimo" | "monedas_por_euro">,
  ahora: Date, evento?: { nombre: string; desde: string } | null): Aviso[] {
  const out: Aviso[] = [];
  const futuro = (d: Date) => d.getTime() > ahora.getTime() + 60e3;
  // 1. Cofre: mañana a las 10 si ya lo abrió; si no, hoy a las 10 o a las 19, lo primero que quede por delante
  const cofre = e.diario_hecho ? aLas(ahora, 1, 10) : [aLas(ahora, 0, 10), aLas(ahora, 0, 19), aLas(ahora, 1, 10)].find(futuro)!;
  out.push({ id: 1, titulo: "Tu cofre de hoy está listo", cuerpo: e.racha >= 2 ? `Ábrelo y sigue tu racha de ${e.racha} días.` : "Ábrelo: monedas gratis cada día.", en: cofre });
  // 2. Racha en peligro: la noche del día en que se perdería
  if (e.racha >= 2) {
    const noche = aLas(ahora, e.diario_hecho ? 1 : 0, 20, 30);
    if (futuro(noche)) out.push({ id: 2, titulo: `¡Tu racha de ${e.racha} días se apaga!`, cuerpo: "Abre el cofre antes de medianoche para no perderla.", en: noche });
  }
  // 3. Evento que aún no ha empezado
  if (evento) {
    // Las primeras 10 de la mañana DESPUÉS de que empiece (en Canarias la medianoche peninsular aún es el día anterior)
    const inicio = new Date(evento.desde), ini = new Date(inicio); ini.setHours(10, 0, 0, 0);
    if (ini.getTime() < inicio.getTime()) ini.setDate(ini.getDate() + 1);
    if (futuro(ini)) out.push({ id: 3, titulo: `Empieza ${evento.nombre} en PlayPaga`, cuerpo: "Premios extra por nivel y por minuto jugado. ¡Entra a verlo!", en: ini });
  }
  // 4. Si no vuelve en 3 días: lo que le falta para cobrar (o que ya puede)
  const falta = Math.max(0, e.retiro_minimo - e.disponible);
  out.push({ id: 4, titulo: falta ? `Te faltan ${monedas(falta)} monedas para cobrar` : "Ya puedes cobrar tu dinero",
    cuerpo: falta ? `Tienes ${euros(e.disponible, e.monedas_por_euro)}. Unas partidas y lo tienes.` : `Tienes ${euros(e.disponible, e.monedas_por_euro)} esperando.`, en: aLas(ahora, 3, 18) });
  return out;
}

// ------------------------------------------------------------------ el cofre que habla

export type Pose = "hola" | "celebrando" | "sorprendido" | "triste" | "brillo";
/** Frases del cofre según cómo vas. Todo verdad y sin presión: lo que tienes, lo que te falta, qué hacer ahora. */
export function frasesCofre(e: Pick<Estado, "diario_hecho" | "racha" | "disponible" | "retenido" | "retiro_minimo" | "monedas_por_euro" | "anuncios_hoy" | "anuncios_dia" | "invitados">,
  hora: number): { texto: string; pose: Pose }[] {
  const f: { texto: string; pose: Pose }[] = [];
  const falta = Math.max(0, e.retiro_minimo - e.disponible);
  if (!e.diario_hecho) f.push({ texto: e.racha >= 2 ? `¡No pierdas tu racha de ${e.racha} días! Ábreme.` : "¡Ábreme! Hoy llevo monedas dentro.", pose: "sorprendido" });
  if (!falta) f.push({ texto: `¡Ya puedes cobrar ${euros(e.disponible, e.monedas_por_euro)}!`, pose: "celebrando" });
  else if (falta <= e.retiro_minimo * 0.2) f.push({ texto: `¡Casi! Te faltan ${monedas(falta)} monedas para cobrar.`, pose: "brillo" });
  else f.push({ texto: `Llevas ${euros(e.disponible, e.monedas_por_euro)}. Cada nivel que superas suma.`, pose: "hola" });
  if (e.retenido > 0) f.push({ texto: `Tienes ${monedas(e.retenido)} en camino. Llegan solas en unos días.`, pose: "brillo" });
  if (e.anuncios_hoy < e.anuncios_dia) f.push({ texto: "Mira un anuncio en Jugar y ganas monedas al momento.", pose: "hola" });
  if (e.racha >= 7) f.push({ texto: `¡${e.racha} días seguidos! Así cada minuto paga más.`, pose: "celebrando" });
  if (!e.invitados) f.push({ texto: "Invita a un amigo: cuando juegue de verdad, te llevas un premio.", pose: "hola" });
  if (hora >= 23 || hora < 6) f.push({ texto: "Es tarde... ¡mañana tu cofre estará listo!", pose: "triste" });
  f.push({ texto: "Superar el nivel 5 de un juego pega su cromo en tu álbum.", pose: "brillo" });
  return f;
}
