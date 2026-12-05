// Kit para redes (5 dic): la portada de cualquier creación (juego, canción, libro, cómic, vídeo, pódcast, arte...)
// compuesta en el tamaño exacto de cada plataforma, al momento y sin gastar: se hace en el propio móvil con un canvas.
// Fondo: la misma portada ampliada, desenfocada y oscurecida; delante, la portada entera (sin recortar) y el título.

export interface Plataforma {
  id: string;
  nombre: string;
  w: number;
  h: number;
}

export const PLATAFORMAS: Plataforma[] = [
  { id: "youtube_miniatura", nombre: "Miniatura de YouTube", w: 1280, h: 720 },
  { id: "vertical", nombre: "Historias, Reels, Shorts y TikTok", w: 1080, h: 1920 },
  { id: "instagram_post", nombre: "Post de Instagram", w: 1080, h: 1350 },
  { id: "cuadrada", nombre: "Cuadrada (Instagram, Facebook, WhatsApp)", w: 1080, h: 1080 },
  { id: "youtube_cabecera", nombre: "Cabecera de canal de YouTube", w: 2560, h: 1440 },
  { id: "x_cabecera", nombre: "Cabecera de X", w: 1500, h: 500 },
  { id: "linkedin_cabecera", nombre: "Cabecera de LinkedIn", w: 1584, h: 396 },
  { id: "facebook_portada", nombre: "Portada de Facebook", w: 1640, h: 624 },
  { id: "twitch_banner", nombre: "Banner de Twitch", w: 1200, h: 480 },
  { id: "pinterest", nombre: "Pin de Pinterest", w: 1000, h: 1500 },
];

/** Dónde va la portada y dónde el título en cada proporción (en fracciones del lienzo). Las cabeceras muy anchas dejan
 *  la portada a la izquierda y el título al lado; en YouTube la cabecera se recorta en el móvil: todo va en el centro. */
export function disposicion(w: number, h: number): { img: [number, number, number, number]; txt: [number, number, number]; alinear: CanvasTextAlign } {
  const r = w / h;
  if (w === 2560 && h === 1440) return { img: [0.33, 0.36, 0.11, 0.28], txt: [0.47, 0.5, 0.34], alinear: "left" };
  if (r >= 2.2) return { img: [0.08, 0.12, 0.2 / (r / 3), 0.76], txt: [0.08 + 0.2 / (r / 3) + 0.05, 0.5, 0.84 - 0.2 / (r / 3) - 0.05], alinear: "left" };
  if (r > 1.2) return { img: [0.05, 0.1, 0.45, 0.8], txt: [0.54, 0.5, 0.42], alinear: "left" };
  if (r < 0.8) return { img: [0.1, 0.12, 0.8, 0.5], txt: [0.5, 0.74, 0.84], alinear: "center" };
  return { img: [0.15, 0.08, 0.7, 0.62], txt: [0.5, 0.82, 0.84], alinear: "center" };
}

function cargar(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, mal) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => ok(im);
    im.onerror = () => mal(new Error("No se pudo cargar la portada"));
    im.src = url;
  });
}

function partir(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const p of texto.split(/\s+/)) {
    const prueba = (cur + " " + p).trim();
    if (ctx.measureText(prueba).width <= ancho || !cur) cur = prueba;
    else { out.push(cur); cur = p; }
  }
  return cur ? [...out, cur] : out;
}

export async function componer(urlPortada: string, titulo: string, sub: string, p: Plataforma, acento = "#e8b04b"): Promise<Blob> {
  const im = await cargar(urlPortada);
  const c = document.createElement("canvas");
  c.width = p.w;
  c.height = p.h;
  const ctx = c.getContext("2d")!;
  // Fondo: la portada cubriendo todo, desenfocada y oscura.
  const esc = Math.max(p.w / im.width, p.h / im.height) * 1.15;
  ctx.filter = `blur(${Math.round(Math.max(p.w, p.h) / 40)}px) brightness(0.45) saturate(1.2)`;
  ctx.drawImage(im, (p.w - im.width * esc) / 2, (p.h - im.height * esc) / 2, im.width * esc, im.height * esc);
  ctx.filter = "none";
  const d = disposicion(p.w, p.h);
  // La portada entera, con sombra y un filo del color del formato.
  const [fx, fy, fw, fh] = [d.img[0] * p.w, d.img[1] * p.h, d.img[2] * p.w, d.img[3] * p.h];
  const s = Math.min(fw / im.width, fh / im.height);
  const iw = im.width * s, ih = im.height * s;
  const ix = fx + (fw - iw) / 2, iy = fy + (fh - ih) / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = Math.round(Math.min(p.w, p.h) / 20);
  ctx.fillStyle = acento;
  const borde = Math.max(3, Math.round(Math.min(p.w, p.h) / 160));
  ctx.fillRect(ix - borde, iy - borde, iw + 2 * borde, ih + 2 * borde);
  ctx.restore();
  ctx.drawImage(im, ix, iy, iw, ih);
  // Título grande (hasta 3 líneas) y, debajo, la línea pequeña del color del formato.
  const [tx, ty, tw] = [d.txt[0] * p.w, d.txt[1] * p.h, d.txt[2] * p.w];
  let tam = Math.round(Math.min(p.h * (p.w / p.h >= 2.2 ? 0.2 : 0.11), p.w * 0.11));
  ctx.textAlign = d.alinear;
  ctx.textBaseline = "alphabetic";
  let lineas: string[] = [];
  for (; tam > 14; tam -= 2) {
    ctx.font = `800 ${tam}px "Big Shoulders Stencil Display", "Arial Narrow", Impact, sans-serif`;
    lineas = partir(ctx, titulo.toUpperCase(), tw);
    if (lineas.length <= 3 && lineas.every((l) => ctx.measureText(l).width <= tw)) break;
  }
  const alto = lineas.length * tam * 1.02 + (sub ? tam * 0.55 : 0);
  let y = ty - alto / 2 + tam * 0.85;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,0.7)";
  ctx.shadowBlur = tam / 6;
  for (const l of lineas) {
    ctx.fillText(l, tx, y);
    y += tam * 1.02;
  }
  if (sub) {
    ctx.font = `600 ${Math.round(tam * 0.36)}px "Atkinson Hyperlegible", system-ui, sans-serif`;
    ctx.fillStyle = acento;
    ctx.fillText(sub, tx, y - tam * 0.35);
  }
  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo crear la imagen"))), "image/jpeg", 0.92));
}
