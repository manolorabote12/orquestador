// Idioma de la app: español (el original), inglés o francés. Los textos se escriben en español en todo el
// código y se traducen al vuelo en la página (textos, placeholder, aria-label y title) con los diccionarios
// (idioma-en*.ts, idioma-fr.ts), las frases con huecos (idioma-frases.ts) y unas reglas. Lo que falta en
// francés sale en inglés; lo que falta en los dos, en español.
import { EN as EN1 } from "./idioma-en";
import { EN2 } from "./idioma-en2";
import { EN3 } from "./idioma-en3";
import { EN4 } from "./idioma-en4";
import { FR } from "./idioma-fr";
import { FRASES } from "./idioma-frases";

const EN: Record<string, string> = { ...EN1, ...EN2, ...EN3, ...EN4 };

export type Idioma = "es" | "en" | "fr";
export const IDIOMAS: [Idioma, string][] = [["es", "Español"], ["en", "English"], ["fr", "Français"]];
const CLAVE = "orq_idioma";

export function idioma(): Idioma {
  let guardado: string | null = null;
  try { guardado = localStorage.getItem(CLAVE); } catch { /* sin almacenamiento */ }
  if (guardado === "es" || guardado === "en" || guardado === "fr") return guardado;
  const nav = ((typeof navigator !== "undefined" ? navigator.language : "es") || "es").toLowerCase().slice(0, 2);
  // Con el móvil en catalán, gallego o euskera, mejor español que inglés.
  if (["es", "ca", "gl", "eu"].includes(nav)) return "es";
  return nav === "fr" ? "fr" : "en";
}

export function ponerIdioma(i: Idioma): void {
  try { localStorage.setItem(CLAVE, i); } catch { /* sin almacenamiento */ }
}

/** Reglas del inglés para textos que llevan números o nombres: [patrón, cómo queda]. */
const REGLAS_EN: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^(.+?) \((\d+)\)$/, (m) => `${en(m[1])} (${m[2]})`],
  [/^(.+?) (\d+)$/, (m) => (EN[m[1]] ? `${EN[m[1]]} ${m[2]}` : m[0])],
  [/^Tu tema para (.+)$/, (m) => `Your theme for ${en(m[1])}`],
  [/^Probar una partida de (.+)$/, (m) => `Play a sample of ${en(m[1])}`],
  [/^Jugar a (.+)$/, (m) => `Play ${en(m[1])}`],
  [/^Ver los (\d+) tipos de juego$/, (m) => `See all ${m[1]} game types`],
  [/^≈ 1 juego$/, () => "≈ 1 game"],
  [/^› (.+)$/, (m) => `› ${en(m[1])}`],
  [/^Niveles listos \((\d+) rehechos? por el analizador\)$/, (m) => `Levels ready (${m[1]} remade by the analyzer)`],
  [/^Arte listo: (\d+) imágenes \((\d+) rehechas? por el control de calidad\)$/, (m) => `Art ready: ${m[1]} images (${m[2]} redone by quality control)`],
  [/^Rehaciendo niveles que el bot no supera: (.+)$/, (m) => `Remaking levels the bot can't beat: ${m[1]}`],
  [/^«(.+)»: (.+) contra (\d+) tipos? de enemigo$/, (m) => `«${m[1]}»: ${m[2]} vs ${m[3]} enemy type${m[3] === "1" ? "" : "s"}`],
  [/^ganado en total (.+)$/, (m) => `earned in total ${m[1]}`],
  [/^Este mes, (\d+) anuncios vistos en tus juegos\. Se reparte a principios del mes siguiente\.$/, (m) => `This month, ${m[1]} ads watched in your games. Paid out at the start of next month.`],
  [/^· Anuncios del mes pasado: (\d+)$/, (m) => `· Ads last month: ${m[1]}`],
  [/^Empieza con una plantilla de éxito$/, () => "Start from a proven template"],
  [/^O elige un tipo de juego$/, () => "Or pick a game type"],
  [/^Al superar el nivel (\d+)$/, (m) => `After beating level ${m[1]}`],
  [/^Día (\d+)$/, (m) => `Day ${m[1]}`],
  [/^(.+)\. (.+): (.+)\.$/, (m) => m[0]],
  [/^Pon que redirija a: (.+)$/, (m) => `Set it to redirect to: ${m[1]}`],
  [/^Si no, sigo sola en (\d+:\d\d)$/, (m) => `Otherwise I'll carry on in ${m[1]}`],
  [/^Apunto tu cambio: «(.+)»$/, (m) => `Noted your change: «${m[1]}»`],
  [/^Variante (\d+) de (\d+)(.*)$/, (m) => `Variant ${m[1]} of ${m[2]}${m[3].replace("nota", "score")}`],
  [/^Escena (\d+): (.+)$/, (m) => `Scene ${m[1]}: ${m[2]}`],
  [/^Plano (\d+) de (\d+) \((.+)\)$/, (m) => `Shot ${m[1]} of ${m[2]} (${m[3]})`],
  [/^Página (\d+) lista$/, (m) => `Page ${m[1]} ready`],
  [/^Página (\d+) de (\d+)$/, (m) => `Page ${m[1]} of ${m[2]}`],
  [/^Guion: (\d+) escenas$/, (m) => `Script: ${m[1]} scenes`],
  [/^(\d+) de (\d+) probadores$/, (m) => `${m[1]} of ${m[2]} testers`],
  [/^(\d+) de (\d+) probadores · le faltan (\d+)$/, (m) => `${m[1]} of ${m[2]} testers · ${m[3]} to go`],
  [/^(\d+) puntos$/, (m) => `${m[1]} points`],
  [/^(\d+) activos$/, (m) => `${m[1]} active`],
  [/^(\d+) tuercas$/, (m) => `${m[1]} bolts`],
  [/^Ver (\d+) más$/, (m) => `See ${m[1]} more`],
  [/^Un juego con plantilla cuesta (\d+) tuercas; a medida, (\d+)\. (?:Te llega para (\d+)\.|Aún no te llega para uno\.)$/, (m) => `A template game costs ${m[1]} bolts; a custom one, ${m[2]}. ` + (m[3] ? `You can afford ${m[3]}.` : "You can't afford one yet.")],
  [/^Puede usar la IA (\d+) veces más .*$/, (m) => `It can use AI ${m[1]} more times (each step that reads, summarizes or writes with AI uses one).`],
  [/^Elegir · (.+)\/(mes|año)$/, (m) => `Choose · ${m[1]}/${m[2] === "mes" ? "month" : "year"}`],
  [/^Pasar a Pro · (.+)\/(mes|año)$/, (m) => `Upgrade to Pro · ${m[1]}/${m[2] === "mes" ? "month" : "year"}`],
  [/^([\d.]+) tuercas cada mes \(≈ (\d+) juegos?\)$/, (m) => `${m[1].replace(".", ",")} bolts every month (≈ ${m[2]} game${m[2] === "1" ? "" : "s"})`],
  [/^\+(\d+) % de tuercas en cada pack$/, (m) => `+${m[1]}% bolts on every pack`],
  [/^Tienes el plan (Taller Pro|Taller)\. (?:Tus próximas tuercas llegan el (.+)\.)?$/, (m) => `You have the ${m[1] === "Taller Pro" ? "Workshop Pro" : "Workshop"} plan.` + (m[2] ? ` Your next bolts arrive on ${en(m[2])}.` : "")],
  [/^Las tuercas del plan se acumulan hasta (\d+) meses\..*$/, (m) => `Plan bolts stack up to ${m[1]} months. It renews automatically; cancel anytime in Google Play and it stays active until the end of the paid period.`],
  [/^≈ (\d+) juegos$/, (m) => `≈ ${m[1]} games`],
  [/^versión (\d+)$/, (m) => `version ${m[1]}`],
  [/^(\d+) versión(es)?$/, (m) => `${m[1]} version${m[1] === "1" ? "" : "s"}`],
  [/^(\d+) de (\d+) pasos hechos$/, (m) => `${m[1]} of ${m[2]} steps done`],
  [/^Prueba (\d+) juegos? más y tu campaña saldrá aquí$/, (m) => `Test ${m[1]} more game${m[1] === "1" ? "" : "s"} and your campaign will show here`],
  [/^Te faltan (\d+) tuercas\. Consíguelas en la pestaña Tuercas\.$/, (m) => `You need ${m[1]} more bolts. Get them in the Bolts tab.`],
  [/^Un juego completo cuesta (\d+) tuercas\. (.*)$/, (m) => `A full game costs ${m[1]} bolts.` + (m[2].startsWith("Aún") ? " You don't have enough for one yet." : "")],
  [/^Activar · (\d+) tuercas \((\d+) mensajes\)$/, (m) => `Activate · ${m[1]} bolts (${m[2]} messages)`],
  [/^Crear 3 vídeos con IA · (\d+) tuercas$/, (m) => `Make 3 AI videos · ${m[1]} bolts`],
  [/^Así lo verá (.+)$/, (m) => `How ${m[1]} will see it`],
  [/^Clase creada: código (.+)$/, (m) => `Class created: code ${m[1]}`],
  [/^Idea: (.+)$/, (m) => `Idea: ${m[1]}`],
  [/^¡Listo! «(.+)» ha superado todas las pruebas\. Descárgalo y juega\.$/, (m) => `Done! «${m[1]}» passed every test. Download it and play.`],
  [/^Has invitado a (\d+) personas?; (\d+) ya ha fabricado su juego \(\+(\d+) tuercas\)\.$/, (m) => `You've invited ${m[1]} people; ${m[2]} already made their game (+${m[3]} bolts).`],
  [/^Crear un juego de «(.+)»$/, (m) => `Make a «${m[1]}» game`],
  [/^hazlo único, originalidad (\d+)%$/, (m) => `make it unique, originality ${m[1]}%`],
  [/^hazlo único$/, () => "make it unique"],
  [/^Banner: (.+)\. Intersticial: (.+)\.( Anuncio al volver a la app\.)?$/, (m) => `Banner: ${en(m[1])}. Interstitial: ${m[2].replace(/^cada nivel/, "every level").replace(/^cada (\d+) niveles/, "every $1 levels").replace(/como mucho (\d+) por sesión/, "at most $1 per session")}.${m[3] ? " Ad when returning to the app." : ""}`],
  [/^Anuncios con premio: (.+)\.$/, (m) => `Rewarded ads: ${m[1].split(", ").map(en).join(", ")}.`],
  [/^Bloques que necesitas en AdMob: (.+)\.$/, (m) => `Units you need in AdMob: ${m[1].replace("Intersticial", "Interstitial").replace("Bonificado", "Rewarded").replace("Apertura de app", "App open")}.`],
  [/^Compras que destaca: (.+)\.$/, (m) => `Featured purchases: ${m[1].replace(/Sin anuncios/g, "No ads").replace(/monedas/g, "coins").replace(/Pase premium/g, "Premium pass").replace(/Pack de inicio/g, "Starter pack").replace(/ \+ sin anuncios/g, " + no ads")}.`],
  [/^de (.+)\.$/, (m) => `by ${m[1]}.`],
  [/^Qué grabar: (.+)$/, (m) => `What to film: ${en(m[1])}`],
  [/^(\d+)\/día$/, (m) => `${m[1]}/day`],
  [/^al mes \(lo más probable: (.+)\)$/, (m) => `per month (most likely: ${m[1]})`],
  [/^Para unos (.+) al mes harían falta unas (\d+) descargas al día\.$/, (m) => `About ${m[2]} downloads a day would bring in around ${m[1]} a month.`],
  [/^· nivel (\d+) · (.+)$/, (m) => `· level ${m[1]} · ${m[2]}`],
  [/^(\d+) juegos · (\d+) partidas · (\d+) me gusta$/, (m) => `${m[1]} games · ${m[2]} plays · ${m[3]} likes`],
  [/^Faltan (\d+) puntos para (.+)$/, (m) => `${m[1]} points to ${en(m[2])}`],
  [/^Te faltan (\d+) puntos para (.+?)\. .*$/, (m) => `${m[1]} more points to ${en(m[2])}. Your games, plays, likes, remixes and challenges all count.`],
  [/^(\d+) pts$/, (m) => `${m[1]} pts`],
  [/^quedan (.+)$/, (m) => `${m[1]} left`],
  [/^Recomendado: (.+)$/, (m) => `Recommended: ${en(m[1])}`],
  [/^Para (.+)$/, (m) => (EN["Para " + m[1]] ? EN["Para " + m[1]] : m[0])],
];

/** Reglas del francés: las que más se ven. Lo que no esté aquí pasa a las del inglés. */
const pl = (n: string) => (n === "1" ? "" : "s");
const REGLAS_FR: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^(.+?) \((\d+)\)$/, (m) => (FR[m[1]] ? `${FR[m[1]]} (${m[2]})` : m[0])],
  [/^(.+?) (\d+)$/, (m) => (FR[m[1]] ? `${FR[m[1]]} ${m[2]}` : m[0])],
  [/^› (.+)$/, (m) => `› ${fr(m[1])}`],
  [/^Tu tema para (.+)$/, (m) => `Ton thème pour ${fr(m[1])}`],
  [/^Probar una partida de (.+)$/, (m) => `Essayer une partie de ${fr(m[1])}`],
  [/^Jugar a (.+)$/, (m) => `Jouer à ${fr(m[1])}`],
  [/^≈ (\d+) juegos?$/, (m) => `≈ ${m[1]} jeu${m[1] === "1" ? "" : "x"}`],
  [/^Al superar el nivel (\d+)$/, (m) => `Après le niveau ${m[1]}`],
  [/^Día (\d+)$/, (m) => `Jour ${m[1]}`],
  [/^Si no, sigo sola en (\d+:\d\d)$/, (m) => `Sinon, je continue dans ${m[1]}`],
  [/^Apunto tu cambio: «(.+)»$/, (m) => `C'est noté : « ${m[1]} »`],
  [/^Variante (\d+) de (\d+)(.*)$/, (m) => `Variante ${m[1]} sur ${m[2]}${m[3].replace("nota", "note")}`],
  [/^Escena (\d+): (.+)$/, (m) => `Scène ${m[1]} : ${m[2]}`],
  [/^Plano (\d+) de (\d+) \((.+)\)$/, (m) => `Plan ${m[1]} sur ${m[2]} (${m[3]})`],
  [/^Página (\d+) lista$/, (m) => `Page ${m[1]} prête`],
  [/^Página (\d+) de (\d+)$/, (m) => `Page ${m[1]} sur ${m[2]}`],
  [/^Guion: (\d+) escenas$/, (m) => `Scénario : ${m[1]} scènes`],
  [/^(\d+) de (\d+) probadores$/, (m) => `${m[1]} testeurs sur ${m[2]}`],
  [/^(\d+) de (\d+) probadores · le faltan (\d+)$/, (m) => `${m[1]} testeurs sur ${m[2]} · encore ${m[3]}`],
  [/^(\d+) puntos$/, (m) => `${m[1]} points`],
  [/^(\d+) activos$/, (m) => `${m[1]} actifs`],
  [/^([\d.]+) tuercas?$/, (m) => `${m[1]} boulon${pl(m[1])}`],
  [/^Ver (\d+) más$/, (m) => `En voir ${m[1]} de plus`],
  [/^Elegir · (.+)\/(mes|año)$/, (m) => `Choisir · ${m[1]}/${m[2] === "mes" ? "mois" : "an"}`],
  [/^Pasar a Pro · (.+)\/(mes|año)$/, (m) => `Passer à Pro · ${m[1]}/${m[2] === "mes" ? "mois" : "an"}`],
  [/^([\d.]+) tuercas cada mes \(≈ (\d+) juegos?\)$/, (m) => `${m[1].replace(".", " ")} boulons par mois (≈ ${m[2]} jeu${m[2] === "1" ? "" : "x"})`],
  [/^\+(\d+) % de tuercas en cada pack$/, (m) => `+${m[1]} % de boulons sur chaque pack`],
  [/^Tienes el plan (Taller Pro|Taller)\. (?:Tus próximas tuercas llegan el (.+)\.)?$/, (m) => `Tu as le forfait ${m[1] === "Taller Pro" ? "Atelier Pro" : "Atelier"}.` + (m[2] ? ` Tes prochains boulons arrivent le ${fr(m[2])}.` : "")],
  [/^Las tuercas del plan se acumulan hasta (\d+) meses\..*$/, (m) => `Les boulons du forfait se cumulent jusqu'à ${m[1]} mois. Renouvellement automatique ; annulable à tout moment dans Google Play, il reste actif jusqu'à la fin de la période payée.`],
  [/^versión (\d+)$/, (m) => `version ${m[1]}`],
  [/^(\d+) versión(es)?$/, (m) => `${m[1]} version${pl(m[1])}`],
  [/^(\d+) de (\d+) pasos hechos$/, (m) => `${m[1]} étapes faites sur ${m[2]}`],
  [/^Te faltan (\d+) tuercas\. Consíguelas en la pestaña Tuercas\.$/, (m) => `Il te manque ${m[1]} boulons. Trouves-en dans l'onglet Boulons.`],
  [/^Un juego completo cuesta (\d+) tuercas\. (.*)$/, (m) => `Un jeu complet coûte ${m[1]} boulons.` + (m[2].startsWith("Aún") ? " Tu n'en as pas encore assez." : "")],
  [/^Activar · (\d+) tuercas \((\d+) mensajes\)$/, (m) => `Activer · ${m[1]} boulons (${m[2]} messages)`],
  [/^Crear 3 vídeos con IA · (\d+) tuercas$/, (m) => `Créer 3 vidéos avec l'IA · ${m[1]} boulons`],
  [/^Así lo verá (.+)$/, (m) => `Ce que verra ${m[1]}`],
  [/^Clase creada: código (.+)$/, (m) => `Classe créée : code ${m[1]}`],
  [/^Idea: (.+)$/, (m) => `Idée : ${m[1]}`],
  [/^¡Listo! «(.+)» ha superado todas las pruebas\. Descárgalo y juega\.$/, (m) => `C'est prêt ! « ${m[1]} » a passé tous les tests. Télécharge-le et joue.`],
  [/^Crear un juego de «(.+)»$/, (m) => `Créer un jeu « ${m[1]} »`],
  [/^hazlo único(?:, originalidad (\d+)%)?$/, (m) => "rends-le unique" + (m[1] ? `, originalité ${m[1]} %` : "")],
  [/^Qué grabar: (.+)$/, (m) => `Quoi filmer : ${fr(m[1])}`],
  [/^(\d+)\/día$/, (m) => `${m[1]}/jour`],
  [/^al mes \(lo más probable: (.+)\)$/, (m) => `par mois (le plus probable : ${m[1]})`],
  [/^Para unos (.+) al mes harían falta unas (\d+) descargas al día\.$/, (m) => `Pour environ ${m[1]} par mois, il faudrait ${m[2]} téléchargements par jour.`],
  [/^(\d+) juegos · (\d+) partidas · (\d+) me gusta$/, (m) => `${m[1]} jeux · ${m[2]} parties · ${m[3]} j'aime`],
  [/^Faltan (\d+) puntos para (.+)$/, (m) => `Encore ${m[1]} points pour ${fr(m[2])}`],
  [/^Te faltan (\d+) puntos para (.+?)\. .*$/, (m) => `Encore ${m[1]} points pour ${fr(m[2])}. Tes jeux, parties, j'aime, remix et défis comptent tous.`],
  [/^quedan (.+)$/, (m) => `reste ${m[1]}`],
  [/^Recomendado: (.+)$/, (m) => `Conseillé : ${fr(m[1])}`],
];

/** Frases con huecos. Si la parte fija es corta («{1} de {2}»), los huecos solo pueden ser números: así no se
 *  traduce sin querer el título o el texto de una persona. */
const FRASES_RE = FRASES.map(([es, en1, fr1]) => {
  const corta = es.replace(/\{\d\}/g, "").replace(/[^\p{L}]/gu, "").length < 8;
  const orden: string[] = [];
  const re = es.split(/(\{\d\})/).map((x) => {
    if (/^\{\d\}$/.test(x)) { orden.push(x); return corta ? "([\\d.,]+)" : "(.*?)"; }
    return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }).join("");
  return { re: new RegExp(`^${re}$`), orden, en: en1, fr: fr1 };
});

/** Varias frases pegadas («La prueba cuesta 120. Te llega para 12.»): solo si se conocen todas. */
function pegadas(s: string, i: "en" | "fr"): string | null {
  const partes = s.split(/(?<=[.!?]) (?=[A-ZÁÉÍÓÚÑ¿¡«])/);
  if (partes.length < 2) return null;
  const r = partes.map((p) => (i === "fr" ? fr : en)(p));
  return r.every((x, k) => x !== partes[k]) ? r.join(" ") : null;
}

function frase(s: string, i: "en" | "fr"): string | null {
  for (const f of FRASES_RE) {
    const m = s.match(f.re);
    if (!m) continue;
    return f.orden.reduce((r, hueco, k) => r.replace(hueco, () => (i === "fr" ? fr : en)(m[k + 1])), f[i]);
  }
  return null;
}

/** Cifras y fechas sueltas: «12 partidas», «Pedir 4,37 €», «· 23 dic». */
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const MESES_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MESES_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
function cifras(s: string, i: "en" | "fr"): string | null {
  let m = s.match(/^([\d.]+) partidas?$/);
  if (m) return `${m[1]} ${i === "fr" ? "partie" : "play"}${m[1] === "1" ? "" : "s"}`;
  m = s.match(/^Pedir ([\d.,]+\s€)$/);
  if (m) return `${i === "fr" ? "Demander" : "Request"} ${m[1]}`;
  m = s.match(/^(· )?(\d{1,2}) (ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)$/);
  if (m) return `${m[1] ?? ""}${m[2]} ${(i === "fr" ? MESES_FR : MESES_EN)[MESES.indexOf(m[3] === "sep" ? "sept" : m[3])]}`;
  m = s.match(/^(\d{1,2}) de (ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*$/);
  if (m) return `${m[1]} ${(i === "fr" ? MESES_FR : MESES_EN)[MESES.indexOf(m[2] === "sep" ? "sept" : m[2])]}`;
  return null;
}

/** «Ej.: ...» (ejemplos dentro de las casillas) y «Pregunta: otro» (etiqueta de «otra respuesta»). */
function envuelto(s: string, i: "en" | "fr"): string | null {
  const tr = i === "fr" ? fr : en;
  if (s.startsWith("Ej.: ")) { const r = tr(s.slice(5)); return r === s.slice(5) ? null : (i === "fr" ? "Ex. : " : "E.g.: ") + r; }
  if (s.endsWith(" (opcional)")) { const b = s.slice(0, -11), r = tr(b); return r === b ? null : r + (i === "fr" ? " (facultatif)" : " (optional)"); }
  if (s.endsWith(": otro")) { const b = s.slice(0, -6), r = tr(b); return r === b ? null : r + (i === "fr" ? " : autre" : ": other"); }
  return null;
}

function porReglas(s: string, reglas: [RegExp, (m: RegExpMatchArray) => string][]): string | null {
  for (const [re, f] of reglas) {
    const m = s.match(re);
    if (!m) continue;
    const r = f(m);
    if (r !== s) return r;
  }
  return null;
}

function en(s: string): string {
  return EN[s] ?? envuelto(s, "en") ?? cifras(s, "en") ?? porReglas(s, REGLAS_EN) ?? pegadas(s, "en") ?? frase(s, "en") ?? s;
}

function fr(s: string): string {
  return FR[s] ?? envuelto(s, "fr") ?? cifras(s, "fr") ?? porReglas(s, REGLAS_FR) ?? pegadas(s, "fr") ?? frase(s, "fr") ?? en(s);
}

let activo: Idioma | null = null;
const t = (s: string): string => { activo ??= idioma(); return activo === "fr" ? fr(s) : en(s); };

/** Traduce un texto (con sus espacios de alrededor). */
export function traducirTexto(s: string): string {
  const limpio = s.trim();
  if (!limpio) return s;
  const r = t(limpio);
  return r === limpio ? s : s.replace(limpio, r);
}

const ATRIBUTOS = ["placeholder", "aria-label", "title"];

function traducirNodo(n: Node): void {
  // translate="no": nombres de idioma y lo que tenga que quedarse como está.
  if ((n.nodeType === Node.ELEMENT_NODE ? (n as Element) : n.parentElement)?.closest('[translate="no"]')) return;
  if (n.nodeType === Node.TEXT_NODE) {
    const v = n.nodeValue ?? "";
    const r = traducirTexto(v);
    if (r !== v) n.nodeValue = r;
    return;
  }
  if (n.nodeType !== Node.ELEMENT_NODE) return;
  const el = n as Element;
  if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
  for (const a of ATRIBUTOS) {
    const v = el.getAttribute(a);
    if (v) {
      const r = traducirTexto(v);
      if (r !== v) el.setAttribute(a, r);
    }
  }
  // El texto que escribe la persona no se toca.
  if (el.tagName === "TEXTAREA") return;
  for (const c of Array.from(el.childNodes)) traducirNodo(c);
}

/** En inglés o francés, traduce la página y todo lo que se añada después. */
export function iniciarIdioma(): void {
  const i = idioma();
  document.documentElement.lang = i;
  if (i === "es") return;
  traducirNodo(document.body);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "characterData") traducirNodo(m.target);
      else if (m.type === "attributes") traducirNodo(m.target);
      else for (const n of Array.from(m.addedNodes)) traducirNodo(n);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUTOS });
}
