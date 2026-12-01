"""Vídeo promocional de Orquestador con todos los formatos (1 dic), vertical 1080x1920, ~32 s.

	npm run build:demo && python3 tienda/capturas.py es && python3 tienda/video_formatos.py [es|en]
	-> tienda/video/formatos_es.mp4 (y formatos_en.mp4)

Se monta con material de verdad: las 8 capturas de la ficha (tienda/capturas), trozos reales hechos en RunPod (el vídeo de
la panadería, la portada de «Masa Madre» y las páginas del cómic de Lía, que están en la demo) y, de música, el estribillo
de «Masa Madre» (hecha con la propia fábrica: es nuestra). Para la ficha de Google Play (vía YouTube), TikTok, Shorts y Reels.
"""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

APP = Path(__file__).resolve().parents[1]
DEMO = APP / "public" / "demo"
CAPTURAS = APP / "tienda" / "capturas"
SALIDA = APP / "tienda" / "video"
W, H, FPS = 1080, 1920, 30
FONDO = (15, 42, 74)
LATON = (246, 207, 122)
CLARO = (232, 240, 250)

TEXTOS = {
	"es": {"intro": ("¿Qué creamos hoy?", "Descríbelo. La IA lo hace."), "real": "Hecho de verdad con Orquestador",
		"cierre": ("Orquestador", "Juegos, apps, webs, canciones, vídeos, cuentos y cómics con IA", "Gratis en Google Play")},
	"en": {"intro": ("What shall we create?", "Describe it. AI makes it."), "real": "Really made with Orquestador",
		"cierre": ("Orquestador", "Games, apps, websites, songs, videos, storybooks and comics with AI", "Free on Google Play")},
}


def fuente_marca(px: int):
	ttf = Path(tempfile.gettempdir()) / "orq_marca.ttf"
	if not ttf.exists():
		from fontTools.ttLib import TTFont
		f = TTFont(APP / "marca" / "big-shoulders-800.woff2")
		f.flavor = None
		f.save(ttf)
	return ImageFont.truetype(str(ttf), px)


def fuente_texto(px: int):
	for c in (APP.parent / "fabrica" / "marketing" / "fuentes" / "Poppins-Bold.ttf", Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")):
		if c.exists():
			return ImageFont.truetype(str(c), px)
	return ImageFont.load_default()


def ff(args: list[str]) -> None:
	r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
	if r.returncode != 0:
		raise SystemExit(f"ffmpeg: {r.stderr[-500:]}")


def fondo_marca() -> Image.Image:
	im = Image.new("RGB", (W, H), FONDO)
	d = ImageDraw.Draw(im)
	for x in range(0, W, 54):
		d.line([(x, 0), (x, H)], fill=(27, 54, 86), width=2)
	for y in range(0, H, 54):
		d.line([(0, y), (W, y)], fill=(27, 54, 86), width=2)
	return im


def centrado(d, texto: str, f, y: int, color, ancho: int = W - 140) -> int:
	lineas, cur = [], ""
	for p in texto.split():
		pr = (cur + " " + p).strip()
		if d.textlength(pr, font=f) <= ancho or not cur:
			cur = pr
		else:
			lineas.append(cur)
			cur = p
	lineas += [cur] if cur else []
	for ln in lineas:
		d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=color)
		y += int(f.size * 1.18)
	return y


def tarjeta(titulo: str, sub: str, extra: str, destino: Path) -> Path:
	im = fondo_marca()
	d = ImageDraw.Draw(im)
	icono = APP / "public" / "formatos" / "juego.webp"
	y = 560
	if (APP / "assets" / "icon-only.png").exists():
		ic = Image.open(APP / "assets" / "icon-only.png").convert("RGBA").resize((320, 320), Image.LANCZOS)
		im.paste(ic, ((W - 320) // 2, 320), ic)
		y = 700
	elif icono.exists():
		pass
	y = centrado(d, titulo, fuente_marca(150), y, CLARO)
	y = centrado(d, sub, fuente_texto(52), y + 40, LATON)
	if extra:
		centrado(d, extra, fuente_texto(46), y + 60, CLARO)
	im.save(destino)
	return destino


def lamina_real(img: Path, etiqueta: str, destino: Path, cuadrada: bool = False) -> Path:
	"""Material de verdad a pantalla completa sobre su propia imagen desenfocada, con una etiqueta abajo."""
	src = Image.open(img).convert("RGB")
	fondo = src.copy()
	esc = max(W / fondo.width, H / fondo.height)
	fondo = fondo.resize((int(fondo.width * esc) + 1, int(fondo.height * esc) + 1)).crop((0, 0, W, H)).filter(ImageFilter.GaussianBlur(40))
	fondo = Image.eval(fondo, lambda v: int(v * 0.45))
	src.thumbnail((W - 120, H - 520) if not cuadrada else (W - 120, W - 120), Image.LANCZOS)
	fondo.paste(src, ((W - src.width) // 2, (H - src.height) // 2 - 60))
	d = ImageDraw.Draw(fondo)
	f = fuente_texto(44)
	tw = d.textlength(etiqueta, font=f)
	d.rounded_rectangle(((W - tw) / 2 - 36, H - 330, (W + tw) / 2 + 36, H - 250), 40, fill=(0, 0, 0, 0), outline=LATON, width=4)
	d.text(((W - tw) / 2, H - 318), etiqueta, font=f, fill=LATON)
	fondo.save(destino)
	return destino


def tramo_imagen(img: Path, dur: float, destino: Path, acercar: bool = True) -> Path:
	n = int(dur * FPS)
	z = f"min(1+0.06*on/{n},1.06)" if acercar else f"max(1.06-0.06*on/{n},1.0)"
	ff(["-loop", "1", "-i", str(img), "-vf", f"scale={W * 2}:{H * 2},zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={W}x{H}:fps={FPS},setsar=1,format=yuv420p",
		"-frames:v", str(n), "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", str(destino)])
	return destino


def tramo_video(video: Path, ini: float, dur: float, etiqueta: str, destino: Path, tmp: Path) -> Path:
	marco = tmp / "etiqueta_video.png"
	capa = Image.new("RGBA", (W, H), (0, 0, 0, 0))
	d = ImageDraw.Draw(capa)
	f = fuente_texto(44)
	tw = d.textlength(etiqueta, font=f)
	d.rounded_rectangle(((W - tw) / 2 - 36, H - 330, (W + tw) / 2 + 36, H - 250), 40, fill=(0, 0, 0, 150), outline=LATON, width=4)
	d.text(((W - tw) / 2, H - 318), etiqueta, font=f, fill=LATON)
	capa.save(marco)
	ff(["-ss", str(ini), "-t", str(dur), "-i", str(video), "-i", str(marco), "-filter_complex",
		f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1[v];[v][1:v]overlay=0:0,format=yuv420p",
		"-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", str(destino)])
	return destino


def unir(tramos: list[tuple[Path, float]], destino: Path, fundido: float = 0.3) -> float:
	args: list[str] = []
	for t, _ in tramos:
		args += ["-i", str(t)]
	cad, prev, off = [], "[0:v]", 0.0
	for i in range(1, len(tramos)):
		off += tramos[i - 1][1] - fundido
		sal = f"[x{i}]" if i < len(tramos) - 1 else "[v]"
		cad.append(f"{prev}[{i}:v]xfade=transition=fade:duration={fundido}:offset={off:.3f}{sal}")
		prev = sal
	ff([*args, "-filter_complex", ";".join(cad), "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", str(destino)])
	return off + tramos[-1][1]


def main() -> int:
	idioma = sys.argv[1] if len(sys.argv) > 1 else "es"
	t = TEXTOS[idioma]
	caps = sorted((CAPTURAS if idioma == "es" else CAPTURAS / idioma).glob("0*.png"))
	if len(caps) < 8:
		raise SystemExit("Faltan capturas: python3 tienda/capturas.py " + idioma)
	tmp = Path(tempfile.mkdtemp(prefix="orq_promo_"))
	try:
		tramos: list[tuple[Path, float]] = []
		tramos.append((tramo_imagen(tarjeta(*t["intro"], "", tmp / "intro.png"), 2.4, tmp / "t_intro.mp4"), 2.4))
		## Capturas y, entre medias, el material de verdad de cada formato.
		orden = [(caps[0], 3.0), (caps[1], 2.6), (caps[2], 2.6), (caps[3], 2.4), (caps[4], 2.4)]
		for k, (c, dur) in enumerate(orden):
			tramos.append((tramo_imagen(c, dur, tmp / f"t_cap{k}.mp4", k % 2 == 0), dur))
		tramos.append((tramo_imagen(lamina_real(DEMO / "portada_cancion.jpg", t["real"], tmp / "r_cancion.png", True), 2.2, tmp / "t_cancion.mp4"), 2.2))
		tramos.append((tramo_imagen(caps[5], 2.4, tmp / "t_cap5.mp4"), 2.4))
		tramos.append((tramo_video(DEMO / "video.mp4", 1.5, 3.0, t["real"], tmp / "t_video.mp4", tmp), 3.0))
		tramos.append((tramo_imagen(caps[6], 2.4, tmp / "t_cap6.mp4", False), 2.4))
		for k in (1, 3):
			tramos.append((tramo_imagen(lamina_real(DEMO / "comic" / f"pagina_{k}.jpg", t["real"], tmp / f"r_comic{k}.png"), 1.8, tmp / f"t_comic{k}.mp4", k == 1), 1.8))
		tramos.append((tramo_imagen(caps[7], 2.6, tmp / "t_cap7.mp4"), 2.6))
		tramos.append((tramo_imagen(tarjeta(*t["cierre"], tmp / "cierre.png"), 3.2, tmp / "t_cierre.mp4", False), 3.2))
		mudo = tmp / "mudo.mp4"
		total = unir(tramos, mudo)
		## Música: el estribillo de «Masa Madre» (el tramo más fuerte), con entrada y salida suaves.
		sys.path.insert(0, str(APP.parent / "fabrica"))
		from marketing.promo_creacion import ventanas_fuertes
		ini = max(0.0, ventanas_fuertes(DEMO / "cancion.mp3", total, 1)[0])
		SALIDA.mkdir(parents=True, exist_ok=True)
		destino = SALIDA / f"formatos_{idioma}.mp4"
		ff(["-i", str(mudo), "-ss", f"{ini:.2f}", "-i", str(DEMO / "cancion.mp3"), "-filter_complex",
			f"[1:a]atrim=duration={total:.2f},afade=t=in:d=0.8,afade=t=out:st={total - 1.6:.2f}:d=1.6,loudnorm=I=-14:TP=-1.5[a]",
			"-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(destino)])
		print(destino, f"{total:.1f} s")
	finally:
		shutil.rmtree(tmp, ignore_errors=True)
	return 0


if __name__ == "__main__":
	sys.exit(main())
