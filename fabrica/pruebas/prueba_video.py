"""Receta «vídeo» sin IA ni GPU: guionista y director falsos, imágenes de colores, «Wan» que mueve un degradado,
«Qwen3-TTS» que pita, «Whisper» falso. Comprueba la reescritura por la crítica, la repetición de imagen por el revisor,
la otra toma de voz si no se entiende, el zoom lento si falla el movimiento, la duración, el volumen y los subtítulos.

	python -m pruebas.prueba_video
"""

import io
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from cancion import estudio_cancion as ec  # noqa: E402
from director import llm  # noqa: E402
from video import estudio_video as ev  # noqa: E402

GUION = {"titulo": "El pan que despierta al barrio", "resumen": "Cómo se hace el pan de masa madre en una panadería de barrio.",
	"descripcion": "Un amanecer en la panadería Lua. Masa madre, horno de leña y paciencia.", "hashtags": ["panaderia", "masamadre", "pan"],
	"formato": "vertical", "idioma": "es", "voz": "warm female voice, 30s, friendly, clear diction",
	"estilo_visual": "cinematic photo, 35mm, warm morning light", "musica": "acoustic guitar, soft, warm, morning, 90 BPM",
	"escenas": [
		{"texto": "¿Sabes por qué este pan tarda dos días en hacerse?", "imagen": "close up of a rustic sourdough loaf on a wooden table, flour dust, morning light",
			"movimiento": "slow push in, flour dust floating"},
		{"texto": "Todo empieza con una masa madre que lleva viva más de veinte años, alimentada cada mañana.", "imagen": "baker hands feeding a sourdough starter in a glass jar, bakery kitchen",
			"movimiento": "hands stir gently, slow pan"},
		{"texto": "Luego la masa descansa toda la noche, y el horno de leña hace el resto.", "imagen": "wood fired oven with glowing embers and loaves inside, warm orange light",
			"movimiento": "flames flicker, gentle push in"},
		{"texto": "Ven a probarlo recién hecho. Te esperamos en la panadería Lua.", "imagen": "small neighborhood bakery storefront at dawn with warm light inside, people waiting",
			"movimiento": "slow pan right, people move slightly"},
	]}


def tono(segundos: float, f: float = 220.0) -> bytes:
	t = np.arange(int(segundos * 24000)) / 24000
	a = (0.4 * np.sin(2 * np.pi * f * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t))).astype(np.float32)
	b = io.BytesIO()
	with wave.open(b, "wb") as w:
		w.setnchannels(1)
		w.setsampwidth(2)
		w.setframerate(24000)
		w.writeframes((a * 32767).astype(np.int16).tobytes())
	return b.getvalue()


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	check("valida el bueno", ev.validar_guion(GUION) == [], str(ev.validar_guion(GUION)))
	malo = {**GUION, "formato": "cuadrado", "escenas": [{"texto": "hola 2", "imagen": "cat", "movimiento": ""}]}
	e = ev.validar_guion(malo)
	check("rechaza pocas escenas, cifras, imagen pobre, sin movimiento y formato raro", len(e) >= 5, str(e))
	check("subtítulos en trozos cortos", all(len(t.split()) <= 7 for t in ev.trozos(GUION["escenas"][1]["texto"])), str(ev.trozos(GUION["escenas"][1]["texto"])))
	check("los trozos no pierden palabras", " ".join(ev.trozos(GUION["escenas"][1]["texto"])) == GUION["escenas"][1]["texto"])
	durs = ev.duraciones([{"dur": 2.0}, {"dur": 4.0}, {"dur": 3.0}])
	check("duraciones: mínimo 3 s, respiro y cierre", durs == [3.3, 4.8, 5.0], str(durs))
	check("inicios con fundido cruzado", ev.inicios([3.0, 4.0, 5.0]) == [0.0, 2.65, 6.3], str(ev.inicios([3.0, 4.0, 5.0])))

	## Guionista: primera versión con nota 7 -> se reescribe con la crítica.
	llamadas = {"router": 0, "critica": 0, "ojo": 0}

	def router(sistema, usuario, herramienta, validar, gasto, primero_superior=False, max_tokens=8000):
		llamadas["router"] += 1
		if llamadas["router"] == 2:
			assert "Un director revisó" in usuario
		return json.loads(json.dumps(GUION)), "falso"

	def herramienta(modelo, sistema, mensajes, h, gasto, nota, max_tokens=3000, reintentos=3):
		llamadas["critica"] += 1
		return {"nota": 7, "problemas": ["la escena 3 no enseña el horno"]}
	llm.con_router, llm.llamar_herramienta = router, herramienta

	## Motores falsos.
	from PIL import Image
	dibujos: list[int] = []

	def dibujar(prompt, ancho, alto, semilla):
		dibujos.append(semilla)
		c = (semilla * 47 % 255, semilla * 91 % 255, semilla * 13 % 255)
		return Image.new("RGB", (ancho, alto), c)

	def animar(img, prompt, ancho, alto, semilla):
		if "flames" in prompt:
			raise RuntimeError("GPU sin memoria")
		base = np.array(img.convert("RGB").resize((ancho, alto)), dtype=np.float32)
		return [Image.fromarray(np.clip(base * (0.7 + 0.3 * k / 80), 0, 255).astype(np.uint8)) for k in range(ev.CLIP_FRAMES)]

	hablados: list[str] = []

	def hablar(texto, voz, idioma):
		hablados.append(texto)
		return tono(len(texto.split()) / 2.6)

	def transcriptor(ruta, idioma):
		i, toma = int(ruta.stem.split("_")[1]), int(ruta.stem.split("_")[2])
		if i == 1 and toma == 1:
			return {"texto": "algo que no se parece en nada"}
		return {"texto": GUION["escenas"][i]["texto"]}

	def revisar(img, escena):
		llamadas["ojo"] += 1
		return {"nota": 3, "problema": "manos deformes"} if "starter" in escena["imagen"] and llamadas["ojo"] == 2 else {"nota": 8}

	def musicar(etiquetas, segundos, semilla):
		n = int(segundos * ev.SR)
		ruido = np.random.default_rng(1).normal(0, 0.1, (n, 2)).astype(np.float32)
		return ruido

	pasos: list[str] = []
	vivos: list[dict] = []
	preguntas: list[str] = []
	with tempfile.TemporaryDirectory() as d:
		inf = ev.crear("vídeo para mi panadería de masa madre", {"Para qué red": "Reels"}, Path(d) / "video",
			{"dibujar": dibujar, "animar": animar, "hablar": hablar, "transcriptor": transcriptor, "revisar": revisar, "musicar": musicar},
			llm.Gasto(), avisar=lambda p, e, m, **k: (pasos.append(f"{p}:{e}:{m}"), vivos.append(k)), preguntar=lambda r: preguntas.append(r))
		check("en vivo: pregunta con el guion y lo deja leer", len(preguntas) == 1 and any(k.get("texto") for k in vivos))
		check("en vivo: una foto por escena", sum(1 for k in vivos if k.get("foto")) == len(inf["escenas"]), str(len(vivos)))
		check("reescribe mientras el director no llega al objetivo (y se queda la mejor)", llamadas["router"] >= 2)
		check("repite la imagen que el revisor suspende", len(dibujos) == 5, str(dibujos))
		check("otra toma de voz si no se entiende", len(hablados) == 5 and inf["escenas"][1]["toma_voz"] == 2, str(inf["escenas"]))
		check("escena sin movimiento va con zoom", [e["animada"] for e in inf["escenas"]] == [True, True, False, True], str(inf["escenas"]))
		check("avisa de la escena sin movimiento", any("zoom lento" in p for p in pasos))
		v = inf["video"]
		r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate", "-of", "json", str(v)],
			capture_output=True, text=True)
		st = {s["codec_type"]: s for s in json.loads(r.stdout)["streams"]}
		check("vídeo vertical 1080x1920 H.264", st.get("video", {}).get("width") == 1080 and st["video"]["height"] == 1920 and st["video"]["codec_name"] == "h264", str(st))
		check("audio AAC", st.get("audio", {}).get("codec_name") == "aac")
		total = ev.inicios([e["dur"] for e in inf["escenas"]])[-1] + inf["escenas"][-1]["dur"]
		check("dura lo que suman las escenas", abs(inf["duracion"] - total) < 0.6, f"{inf['duracion']} vs {total}")
		r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(v), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True)
		lufs = float([ln for ln in r.stderr.splitlines() if ln.strip().startswith("I:")][-1].split()[1])
		check("volumen de redes (-14 LUFS ±1.5)", abs(lufs + 14) <= 1.5, str(lufs))
		ass = Path(inf["subtitulos"]).read_text(encoding="utf-8")
		check("subtítulos con toda la voz", all(w in ass for w in ("¿Sabes por qué", "panadería Lua")) and ass.count("Dialogue:") >= 8)
		mini = Image.open(inf["miniatura"])
		check("miniatura vertical", mini.size == (1080, 1920), str(mini.size))
		ficha = json.loads(Path(inf["ficha"]).read_text(encoding="utf-8"))
		check("ficha con «hecho con IA» y hashtags", ficha["hecho_con_ia"] and ficha["hashtags"] and ficha["formato"] == "vertical")
		## Fotograma a mitad de la escena 2 (animada, no negra).
		fr = Path(d) / "f.png"
		subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "5", "-i", str(v), "-frames:v", "1", str(fr)], check=True)
		check("se ve imagen (no negro)", np.array(Image.open(fr)).mean() > 20)
		import shutil
		shutil.copy(v, "/tmp/claude-0/prueba_video.mp4")
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
