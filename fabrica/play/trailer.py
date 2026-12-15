"""Trailer automatico (24 nov 2026) para los juegos a medida: un slideshow con zoom lento de las mismas
capturas de la ficha de Google Play (ya llevan el titular quemado encima), mas un cartel final, musica de
fondo si el juego tiene (assets/libre/musica/menu.ogg) y cortes secos entre escenas. Cero IA: solo ffmpeg y
Pillow, el mismo material que ya genera kit_tienda.

	generar(proyecto, titulo, capturas, destino, horizontal=False) -> Path | None

capturas: las imagenes que ya devolvio kit_tienda.generar()["capturas"] (si estan vacias, no hay trailer).
"""

import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from . import kit_tienda

SEG_ESCENA = 2.2
SEG_CIERRE = 2.6
FPS = 30


class ErrorTrailer(Exception):
	pass


def _ffmpeg() -> str:
	f = shutil.which("ffmpeg")
	if not f:
		raise ErrorTrailer("Falta ffmpeg en el PATH")
	return f


def _cartel_cierre(titulo: str, w: int, h: int, dst: Path) -> Path:
	"""Cartel final oscuro con el titulo y una llamada a la accion generica (sin nombre de tienda: el
	juego puede acabar publicandose mas tarde de lo que se genero el trailer)."""
	im = Image.new("RGB", (w, h), (10, 8, 14))
	d = ImageDraw.Draw(im)
	f1 = kit_tienda._fuente("cinzel700.ttf", 92 if w < h else 110)
	while d.textlength(titulo, font=f1) > w * 0.86 and f1.size > 40:
		f1 = kit_tienda._fuente("cinzel700.ttf", f1.size - 6)
	f2 = kit_tienda._fuente("nunito600.ttf", 46 if w < h else 52)
	cta = "Ya disponible"
	alto_bloque = f1.size + 26 + f2.size
	y0 = (h - alto_bloque) / 2
	d.text(((w - d.textlength(titulo, font=f1)) / 2, y0), titulo, font=f1, fill=kit_tienda.COLOR,
		stroke_width=5, stroke_fill=(10, 6, 4))
	d.text(((w - d.textlength(cta, font=f2)) / 2, y0 + f1.size + 26), cta, font=f2, fill=(235, 228, 215),
		stroke_width=3, stroke_fill=(10, 6, 4))
	dst.parent.mkdir(parents=True, exist_ok=True)
	im.save(dst, quality=92)
	return dst


def _escena(ffmpeg: str, img: Path, w: int, h: int, segundos: float, zoom_final: float, tmp: Path) -> Path:
	clip = tmp / (img.stem + "_clip.mp4")
	frames = int(segundos * FPS)
	r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-loop", "1", "-i", str(img), "-t", f"{segundos:.2f}",
		"-vf", f"scale={w * 2}:{h * 2}:flags=lanczos,zoompan=z='min(zoom+{(zoom_final - 1) / frames:.6f},{zoom_final})':"
			f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={w}x{h}:fps={FPS},format=yuv420p",
		"-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-an", str(clip)], capture_output=True, text=True)
	if r.returncode != 0 or not clip.exists():
		raise ErrorTrailer(f"ffmpeg (escena {img.name}): {r.stderr[-500:]}")
	return clip


def generar(proyecto: Path, titulo: str, capturas: list[Path], destino: Path, horizontal: bool = False) -> Path | None:
	if not capturas:
		return None
	ffmpeg = _ffmpeg()
	w, h = (1920, 1080) if horizontal else (1080, 1920)
	destino.mkdir(parents=True, exist_ok=True)
	with tempfile.TemporaryDirectory(prefix="orq_trailer_") as td:
		tmp = Path(td)
		clips = [_escena(ffmpeg, f, w, h, SEG_ESCENA, 1.08, tmp) for f in capturas[:6]]
		cierre_img = _cartel_cierre(titulo, w, h, tmp / "cierre.jpg")
		clips.append(_escena(ffmpeg, cierre_img, w, h, SEG_CIERRE, 1.015, tmp))
		lista = tmp / "lista.txt"
		lista.write_text("".join(f"file '{c.as_posix()}'\n" for c in clips), encoding="utf-8")
		mudo = tmp / "mudo.mp4"
		r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lista),
			"-c", "copy", str(mudo)], capture_output=True, text=True)
		if r.returncode != 0 or not mudo.exists():
			raise ErrorTrailer(f"ffmpeg (concat): {r.stderr[-500:]}")
		musica = proyecto / "assets" / "libre" / "musica" / "menu.ogg"
		final = destino / "trailer.mp4"
		duracion = SEG_ESCENA * (len(clips) - 1) + SEG_CIERRE
		if musica.exists():
			r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(mudo), "-stream_loop", "-1", "-i", str(musica),
				"-filter_complex", f"[1:a]atrim=0:{duracion:.2f},afade=t=out:st={max(0, duracion - 1.2):.2f}:d=1.2,volume=0.75[a]",
				"-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-shortest", str(final)],
				capture_output=True, text=True)
		else:
			r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(mudo), "-c", "copy", str(final)],
				capture_output=True, text=True)
		if r.returncode != 0 or not final.exists():
			raise ErrorTrailer(f"ffmpeg (musica/salida): {r.stderr[-500:]}")
		return final


## ------------------------------------------------------------------ tráiler profesional (15 dic)
## Incluido en el juego completo: un inicio animado con IA a partir del arte del propio juego (Wan, ~5 céntimos el plano
## en nuestras GPU), partida REAL grabada (Google Play no admite tráileres que prometan lo que el juego no es) y el
## cierre con el título y la música del juego. Sin GPU, el inicio es la portada con zoom lento; si no se puede grabar la
## partida, se vuelve al tráiler de capturas.

## 15 dic (prueba real con Gata Ramen): con el fondo de la calle vacía, Wan se inventó dos mujeres que entraban al
## puesto. Nada de personas nuevas: solo cámara y ambiente (un tráiler no puede enseñar lo que el juego no tiene).
PROMPT_INICIO = ("slow cinematic camera push-in, only ambient motion: lights flicker and sway softly, smoke and subtle "
	"particles drift in the air; nobody enters or leaves the scene, no new people or characters appear; anything already "
	"in the picture only breathes or moves very slightly; keep the exact same art style and colors")
NEGATIVO_INICIO = ("static, frozen, text, letters, watermark, logo, blurry, low quality, deformed, morphing, flicker, people, "
	"person, human, man, woman, girl, boy, crowd, new character, walking person, face appearing")


def _a_mp4(ffmpeg: str, entrada: list[str], w: int, h: int, segundos: float, salida: Path, vf_extra: str = "") -> Path:
	"""Normaliza cualquier entrada a w x h, 30 fps, yuv420p (rellena con la propia imagen desenfocada si no encaja)."""
	vf = (f"{vf_extra}split[a][b];[a]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},boxblur=24:2,"
		f"eq=brightness=-0.12[f];[b]scale={w}:{h}:force_original_aspect_ratio=decrease[c];[f][c]overlay=(W-w)/2:(H-h)/2,"
		f"fps={FPS},format=yuv420p")
	r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", *entrada, "-t", f"{segundos:.2f}",
		"-filter_complex", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-an", str(salida)],
		capture_output=True, text=True)
	if r.returncode != 0 or not salida.exists():
		raise ErrorTrailer(f"ffmpeg (normalizar {salida.name}): {r.stderr[-400:]}")
	return salida


def _recortar(img: Path, ancho: int, alto: int, dst: Path) -> Path:
	"""Recorte centrado al formato del vídeo (la portada suele ser apaisada y el tráiler vertical): sin deformar."""
	im = Image.open(img).convert("RGB")
	ratio = ancho / alto
	if im.width / im.height > ratio:
		nw = int(im.height * ratio)
		im = im.crop(((im.width - nw) // 2, 0, (im.width - nw) // 2 + nw, im.height))
	else:
		nh = int(im.width / ratio)
		im = im.crop((0, (im.height - nh) // 2, im.width, (im.height - nh) // 2 + nh))
	im.resize((ancho, alto), Image.LANCZOS).save(dst, quality=92)
	return dst


def _cierre_con_icono(proyecto: Path, titulo: str, w: int, h: int, dst: Path) -> Path:
	"""El cartel final con el icono del juego encima del título."""
	_cartel_cierre(titulo, w, h, dst)
	icono = proyecto / "icon.png"
	if icono.exists():
		base = Image.open(dst).convert("RGB")
		ic = Image.open(icono).convert("RGBA").resize((int(min(w, h) * 0.26),) * 2, Image.LANCZOS)
		mascara = Image.new("L", ic.size, 0)
		ImageDraw.Draw(mascara).rounded_rectangle((0, 0, ic.width - 1, ic.height - 1), int(ic.width * 0.22), fill=255)
		base.paste(ic, ((w - ic.width) // 2, int(h * 0.5 - ic.height - 140)), mascara)
		base.save(dst, quality=92)
	return dst


def plano_ia(cli, portada: Path, horizontal: bool, tmp: Path) -> Path | None:
	"""Anima la ilustración del juego (Wan image-to-video) y la deja en un mp4 suelto; None si no se puede."""
	import json as _json
	import io

	from arte import animar as an
	raiz = Path(__file__).resolve().parent.parent
	wan = _json.loads((raiz / "plantillas" / "runpod" / "animar_wan.json").read_text(encoding="utf-8"))
	ancho, alto = (832, 480) if horizontal else (480, 832)
	b = io.BytesIO()
	Image.open(_recortar(portada, ancho, alto, tmp / "ia_ref.png")).save(b, "PNG")
	nombre = f"trailer_{portada.stem}.png"
	cli.subir_imagen(nombre, b.getvalue())
	vid = cli.generar(wan, {"PROMPT": PROMPT_INICIO, "NEGATIVO": {"text": NEGATIVO_INICIO}, "SEED": 7, "REF1": nombre,
		"ANCHO": {"width": ancho, "height": alto, "length": 81}, "SALIDA": {"lossless": False, "quality": 92}})[0]
	frames = an.frames_webp(vid)
	if len(frames) < 20:
		return None
	carpeta = tmp / "ia"
	carpeta.mkdir(exist_ok=True)
	for i, f in enumerate(frames):
		f.save(carpeta / f"f{i:03d}.png")
	return carpeta


def _ilustracion(proyecto: Path) -> Path | None:
	"""La mejor ilustración del juego para el inicio: la portada apaisada si la hay; si no, el fondo o escena más grande
	(en los juegos verticales el fondo suele ser vertical). Nunca piezas de interfaz ni sprites sueltos.
	15 dic: en Gata Ramen no había portada apaisada y el tráiler empezaba directamente en la partida."""
	fotos = sorted((proyecto / "build" / "libre_fotos").glob("*.png"))
	mejor = kit_tienda._portada(proyecto, [])
	if mejor is not None:
		return mejor
	preferidos = ("portada", "titulo", "title", "fondo", "background", "escena", "scene", "calle", "menu", "bg")
	fuera = ("boton", "button", "panel", "icono", "icon", "hud", "barra", "marco", "frame")
	cands = []
	for f in (proyecto / "assets" / "libre").glob("*.png"):
		n = f.stem.lower()
		if any(x in n for x in fuera):
			continue
		try:
			with Image.open(f) as im:
				if min(im.size) < 600 or im.mode == "RGBA" and im.getextrema()[3][0] < 250:
					continue
				cands.append((any(x in n for x in preferidos), im.width * im.height, f))
		except OSError:
			continue
	if cands:
		return max(cands)[2]
	return fotos[0] if fotos else None


def _llenar(im: Image.Image, w: int, h: int) -> Image.Image:
	"""Escala y recorta al centro para llenar w x h (el plano de Wan sale a 480x832)."""
	im = im.convert("RGB")
	e = max(w / im.width, h / im.height)
	im = im.resize((int(im.width * e + 0.5), int(im.height * e + 0.5)), Image.LANCZOS)
	return im.crop(((im.width - w) // 2, (im.height - h) // 2, (im.width - w) // 2 + w, (im.height - h) // 2 + h))


def _protagonista(proyecto: Path, nombre: str = "") -> list[Image.Image]:
	"""Los fotogramas de la animación de reposo (o de correr) del protagonista, recortados a su silueta; [] si no hay.
	Las hojas de animar son tiras de fotogramas de 256 px (assets/libre/anim/<nombre>_<anim>.png)."""
	carpeta = proyecto / "assets" / "libre" / "anim"
	if not carpeta.exists():
		return []
	hojas: dict[str, dict[str, Path]] = {}
	for f in carpeta.glob("*.png"):
		base, _, anim = f.stem.rpartition("_")
		if base:
			hojas.setdefault(base, {})[anim] = f
	if not hojas:
		return []
	clave = re.sub(r"[^a-z0-9]+", "_", nombre.lower()).strip("_")
	## El nombrado en la ficha si coincide; si no, el que tiene más animaciones (el protagonista siempre las tiene todas).
	elegido = next((b for b in hojas if clave and (b in clave or clave in b)), None) or max(hojas, key=lambda b: (len(hojas[b]), b))
	anims = hojas[elegido]
	hoja_p = anims.get("idle") or anims.get("run") or next(iter(anims.values()))
	hoja = Image.open(hoja_p).convert("RGBA")
	n = max(1, hoja.width // max(1, hoja.height))
	lado = hoja.width // n
	frames = [hoja.crop((i * lado, 0, (i + 1) * lado, hoja.height)) for i in range(n)]
	caja = None
	for fr in frames:
		b = fr.getbbox()
		if b:
			caja = b if caja is None else (min(caja[0], b[0]), min(caja[1], b[1]), max(caja[2], b[2]), max(caja[3], b[3]))
	return [fr.crop(caja) for fr in frames] if caja else []


def _componer_inicio(bases: list[Image.Image], proyecto: Path, titulo: str, w: int, h: int, fps: int, carpeta: Path,
		protagonista: str = "") -> Path:
	"""El plano de inicio terminado: la ilustración (animada o con zoom) + el protagonista DEL JUEGO en primer plano,
	moviéndose con su propia animación, y el título apareciendo. Así el tráiler arranca presentando al personaje y el
	nombre, sin que la IA de vídeo tenga que inventárselo (Wan deforma a los personajes; aquí se pega el sprite real)."""
	carpeta.mkdir(parents=True, exist_ok=True)
	sprite = _protagonista(proyecto, protagonista)
	if sprite:
		alto_obj = int(h * (0.30 if h > w else 0.42))
		esc = alto_obj / sprite[0].height
		sprite = [fr.resize((max(1, int(fr.width * esc)), alto_obj), Image.NEAREST if fr.height < 96 else Image.LANCZOS) for fr in sprite]
	f1 = kit_tienda._fuente("cinzel700.ttf", 104 if w < h else 120)
	medidor = ImageDraw.Draw(Image.new("RGB", (8, 8)))
	while medidor.textlength(titulo, font=f1) > w * 0.86 and f1.size > 44:
		f1 = kit_tienda._fuente("cinzel700.ttf", f1.size - 6)
	for i, base in enumerate(bases):
		im = base.convert("RGB").resize((w, h), Image.LANCZOS) if base.size != (w, h) else base.convert("RGB")
		t = i / fps
		## Viñeta abajo para que el personaje y el título destaquen sobre cualquier fondo.
		sombra = Image.new("L", (w, h), 0)
		ImageDraw.Draw(sombra).rectangle((0, int(h * 0.55), w, h), fill=150)
		from PIL import ImageFilter
		sombra = sombra.filter(ImageFilter.GaussianBlur(h // 14))
		im = Image.composite(Image.new("RGB", (w, h), (8, 6, 4)), im, sombra)
		if sprite:
			fr = sprite[int(t * 8) % len(sprite)]
			## Entra deslizándose desde abajo en el primer medio segundo y luego respira.
			entrada = min(1.0, t / 0.5)
			y = int(h * 0.80 - fr.height + (1 - entrada) ** 2 * h * 0.25)
			x = (w - fr.width) // 2
			piso = Image.new("RGBA", (fr.width, max(8, fr.height // 10)), (0, 0, 0, 0))
			ImageDraw.Draw(piso).ellipse((0, 0, piso.width - 1, piso.height - 1), fill=(0, 0, 0, 110))
			im.paste(piso, (x, int(h * 0.80) - piso.height // 2), piso)
			im.paste(fr, (x, y), fr)
		if titulo:
			alfa = max(0.0, min(1.0, (t - 0.6) / 0.6))
			if alfa > 0:
				capa = Image.new("RGBA", (w, h), (0, 0, 0, 0))
				d = ImageDraw.Draw(capa)
				ty = int(h * (0.83 if h > w else 0.84))
				d.text(((w - d.textlength(titulo, font=f1)) / 2, ty), titulo, font=f1,
					fill=(*kit_tienda.COLOR, int(255 * alfa)), stroke_width=5, stroke_fill=(10, 6, 4, int(255 * alfa)))
				im = Image.alpha_composite(im.convert("RGBA"), capa).convert("RGB")
		im.save(carpeta / f"c{i:03d}.jpg", quality=90)
	return carpeta


def generar_pro(proyecto: Path, titulo: str, capturas: list[Path], destino: Path, horizontal: bool = False,
		cli=None, segundos_partida: float = 11.0, protagonista: str = "") -> Path | None:
	ffmpeg = _ffmpeg()
	w, h = (1920, 1080) if horizontal else (1080, 1920)
	destino.mkdir(parents=True, exist_ok=True)
	with tempfile.TemporaryDirectory(prefix="orq_trailer_pro_") as td:
		tmp = Path(td)
		## 1 - partida real grabada (si no se puede, el tráiler de siempre).
		try:
			from marketing import montaje
			avi, datos = montaje.grabar(proyecto, tmp, segundos_partida + 8.0)
			inicio = max(float(datos.get("saltar", 0.5)), montaje.mejor_ventana(datos) - 1.0)
		except Exception as e:  # noqa: BLE001
			print(f"[trailer] sin partida grabada ({e}); tráiler de capturas", flush=True)
			return generar(proyecto, titulo, capturas, destino, horizontal)
		partes: list[Path] = []
		## 2 - inicio: plano animado con IA del arte del juego; si no, la portada con zoom lento.
		portada = _ilustracion(proyecto)
		if portada is not None:
			hecho = False
			if cli is not None:
				try:
					carpeta = plano_ia(cli, portada, horizontal, tmp)
					if carpeta:
						## Solo los 3 primeros segundos: cuanto más dura el plano, más se inventa Wan (en la prueba, una
						## silueta asomaba al final).
						fotos = sorted(carpeta.glob("f*.png"))[:48]
						bases = [_llenar(Image.open(f), w, h) for f in fotos]
						hecha = _componer_inicio(bases, proyecto, titulo, w, h, 16, tmp / "inicio", protagonista)
						partes.append(_a_mp4(ffmpeg, ["-framerate", "16", "-i", str(hecha / "c%03d.jpg")], w, h, 3.0, tmp / "p0.mp4"))
						hecho = True
				except Exception as e:  # noqa: BLE001
					print(f"[trailer] plano IA: {e}", flush=True)
			if not hecho:
				## Sin GPU: la portada con un zoom lento hecho a mano, con el mismo protagonista y título encima.
				base = Image.open(_recortar(portada, w, h, tmp / "portada_rec.jpg")).convert("RGB")
				bases = []
				for i in range(int(3.2 * 16)):
					z = 1 + 0.10 * i / (3.2 * 16)
					cw, ch = int(w / z), int(h / z)
					bases.append(base.crop(((w - cw) // 2, (h - ch) // 2, (w - cw) // 2 + cw, (h - ch) // 2 + ch)).resize((w, h)))
				hecha = _componer_inicio(bases, proyecto, titulo, w, h, 16, tmp / "inicio", protagonista)
				partes.append(_a_mp4(ffmpeg, ["-framerate", "16", "-i", str(hecha / "c%03d.jpg")], w, h, 3.2, tmp / "p0.mp4"))
		## 3 - la partida, con un fundido corto de entrada.
		partes.append(_a_mp4(ffmpeg, ["-ss", f"{inicio:.2f}", "-i", str(avi)], w, h, segundos_partida, tmp / "p1.mp4"))
		## 4 - cierre.
		partes.append(_escena(ffmpeg, _cierre_con_icono(proyecto, titulo, w, h, tmp / "cierre.jpg"), w, h, SEG_CIERRE, 1.015, tmp))
		lista = tmp / "lista.txt"
		lista.write_text("".join(f"file '{c.as_posix()}'\n" for c in partes), encoding="utf-8")
		mudo = tmp / "mudo.mp4"
		r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lista),
			"-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", str(FPS), str(mudo)],
			capture_output=True, text=True)
		if r.returncode != 0 or not mudo.exists():
			raise ErrorTrailer(f"ffmpeg (concat pro): {r.stderr[-500:]}")
		final = destino / "trailer.mp4"
		duracion = float(subprocess.run([shutil.which("ffprobe") or "ffprobe", "-v", "error", "-show_entries", "format=duration",
			"-of", "csv=p=0", str(mudo)], capture_output=True, text=True).stdout.strip() or 20)
		musica = next((m for m in (proyecto / "assets" / "libre" / "musica").glob("*.ogg") if m.stem in ("juego", "menu")), None) \
			if (proyecto / "assets" / "libre" / "musica").exists() else None
		if musica:
			r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(mudo), "-stream_loop", "-1", "-i", str(musica),
				"-filter_complex", f"[1:a]atrim=0:{duracion:.2f},afade=t=in:d=0.6,afade=t=out:st={max(0, duracion - 1.5):.2f}:d=1.5,volume=0.8[a]",
				"-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-shortest", str(final)],
				capture_output=True, text=True)
		else:
			r = subprocess.run([ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(mudo), "-c", "copy", str(final)],
				capture_output=True, text=True)
		if r.returncode != 0 or not final.exists():
			raise ErrorTrailer(f"ffmpeg (música pro): {r.stderr[-500:]}")
		return final
