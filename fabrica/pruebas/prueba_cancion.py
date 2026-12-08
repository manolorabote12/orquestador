"""Receta «canción» sin IA ni GPU: compositor y crítico falsos, «ACE-Step» que devuelve un tono, «Whisper» falso.
Comprueba la elección de toma por inteligibilidad, el máster (-14 LUFS), la portada 3000x3000 y el vídeo con letra.

	python -m pruebas.prueba_cancion
"""

import io
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from cancion import estudio_cancion as ec  # noqa: E402
from director import llm  # noqa: E402

LETRA = """[verse]
Huele a pan la calle cuando sale el sol
la ventana abierta y en la mesa el reloj
mi abuela canta bajo mientras amasa
y la harina vuela por toda la casa
[chorus]
Masa madre, despierta conmigo
que la mañana se hace de trigo
masa madre, calor de mi gente
pan de domingo, pan de siempre
[verse]
Cruje la corteza como un aplauso
el barrio se asoma, nadie va despacio
[chorus]
Masa madre, despierta conmigo
que la mañana se hace de trigo
masa madre, calor de mi gente
pan de domingo, pan de siempre"""

CANCION = {"titulo": "Masa Madre", "letra": LETRA, "etiquetas": "flamenco pop, spanish guitar, cajon, handclaps, female vocals, warm, joyful, radio-ready mix",
	"bpm": 104, "tonalidad": "A minor", "idioma": "es", "segundos": 90, "portada": "warm bakery at dawn, golden bread, flour in the air",
	"resumen": "Una canción alegre sobre el pan de la abuela."}


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	check("valida la buena", ec.validar_cancion(CANCION) == [], str(ec.validar_cancion(CANCION)))
	mala = {**CANCION, "letra": "[verse]\nhola 2 (eco)\n"}
	e = ec.validar_cancion(mala)
	check("rechaza sin estribillo, corta, cifras y paréntesis", len(e) >= 4, str(e))
	check("wer identico = 0", ec.wer(LETRA, LETRA.replace("[verse]", "").replace("[chorus]", "")) == 0)
	check("wer sin acentos ni mayusculas", ec.wer("Mañana CANTARÉ", "manana cantare") == 0)
	check("wer distinto alto", ec.wer(LETRA, "nada que ver con esto") > 0.9)

	## Compositor: primera versión con nota 6 -> se reescribe con la crítica.
	llamadas = {"router": 0, "critica": 0}

	def router(sistema, usuario, herramienta, validar, gasto, primero_superior=False, max_tokens=8000):
		llamadas["router"] += 1
		if llamadas["router"] == 2:
			assert "Un productor revisó" in usuario
		return dict(CANCION), "falso"

	def herramienta(modelo, sistema, mensajes, h, gasto, nota, max_tokens=3000, reintentos=3):
		llamadas["critica"] += 1
		return {"nota": 6, "problemas": ["el segundo verso es corto"]}
	llm.con_router, llm.llamar_herramienta = router, herramienta
	c = ec.componer("una canción para la panadería de mi abuela", {}, llm.Gasto())
	check("reescribe mientras la crítica no llega al objetivo", llamadas["router"] >= 2 and c.get("critica_previa", {}).get("nota") == 6)

	## Motor de música falso: toma 1 en silencio, toma 2 con «voz», toma 3 nunca llega (la 2 se entiende muy bien).
	class Ace:
		def __init__(self):
			self.n = 0
			self.valores = []

		def generar(self, flujo, valores):
			self.n += 1
			self.valores.append(valores)
			seg = valores["DURACION"]
			t = np.arange(int(seg * 44100)) / 44100
			a = (np.zeros_like(t) if self.n == 1 else 0.3 * np.sin(2 * np.pi * 220 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * t))).astype(np.float32)
			r = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", "44100", "-ac", "1", "-i", "pipe:0", "-f", "flac", "pipe:1"],
				input=a.tobytes(), capture_output=True)
			return [r.stdout]

	def oido(ruta, idioma):
		lineas = [l for l in LETRA.splitlines() if l and not l.startswith("[")]
		palabras, tt = [], 1.0
		for l in lineas:
			for w in l.split():
				palabras.append({"p": w, "ini": round(tt, 2), "fin": round(tt + 0.35, 2)})
				tt += 0.4
			tt += 0.8
		return {"texto": " ".join(lineas), "palabras": palabras}

	from PIL import Image

	def dibujar(prompt):
		return Image.new("RGB", (1328, 1328), (200, 140, 70))

	avisos, preguntas = [], []
	with tempfile.TemporaryDirectory() as t:
		ace = Ace()
		inf = ec.crear("una canción para la panadería de mi abuela", {"genero": "flamenco pop"}, Path(t), ace, {}, dibujar, llm.Gasto(),
			avisar=lambda p, e, m, **k: avisos.append((m, k)), transcriptor=oido, preguntar=lambda r: preguntas.append(r))
		check("en vivo: enseña la letra para leer y pregunta", len(preguntas) == 1 and any(k.get("texto") and "[verse]" in k["texto"] for _, k in avisos))
		check("en vivo: enseña la portada", any(k.get("foto") for _, k in avisos))
		check("descarta la toma en silencio y para en la buena", ace.n == 2 and inf["tomas"]["elegida"] == 2, json.dumps(inf["tomas"])[:300])
		check("la letra y el idioma van al motor", ace.valores[0]["MUSICA"]["lyrics"].startswith("[verse]") and ace.valores[0]["MUSICA"]["language"] == "es")
		check("semillas distintas por toma", ace.valores[0]["SEED"] != ace.valores[1]["SEED"])
		r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(inf["mp3"]), "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True)
		lufs = float(json.loads(re.findall(r"\{[^{}]*\}", r.stderr)[-1])["input_i"])
		check("máster cerca de -14 LUFS", -15.5 < lufs < -12.5, str(lufs))
		check("mp3 y wav", inf["mp3"].exists() and inf["wav"].exists() and inf["mp3"].suffix == ".mp3")
		im = Image.open(inf["portada"])
		check("portada 3000x3000", im.size == (3000, 3000))
		check("letra sincronizada (14 líneas)", inf["lineas_sincronizadas"] == 14, str(inf["lineas_sincronizadas"]))
		pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "json", str(inf["video"])], capture_output=True, text=True)
		s = json.loads(pr.stdout)["streams"]
		check("vídeo 1920x1080 con audio", any(x.get("width") == 1920 and x.get("height") == 1080 for x in s) and any(x["codec_type"] == "audio" for x in s), pr.stdout[:200])
		ficha = json.loads(Path(inf["ficha"]).read_text())
		check("ficha con «hecho con IA»", ficha["hecho_con_ia"] and ficha["titulo"] == "Masa Madre")
		check("cuenta los pasos a la app", any("bot oyente" in a for a, _ in avisos), str(avisos))
		## Cambios (7 dic): solo el título -> no se vuelve a cantar; otro estilo -> se canta con las etiquetas nuevas.
		c, arte = ec.cargar_fuente(inf["fuente"], Path(t) / "otra")
		check("fuente con la canción y la portada sin texto", c["titulo"] == "Masa Madre" and arte.size == (1328, 1328))
		c2, arte2, cantar, hecho = ec.ajustar(c, {"datos": {"titulo": "Pan de Abuela"}}, llm.Gasto())
		antes = ace.n
		g = ec.grabar_y_montar(c2, Path(t) / "otra", ace, {}, None if cantar else inf["mp3"], lambda *a, **k: None, oido)
		inf2 = ec.terminar(c2, Path(t) / "otra", arte2 or arte, g)
		check("solo el título: sin volver a cantar y con el título nuevo", not cantar and ace.n == antes and json.loads(Path(inf2["ficha"]).read_text())["titulo"] == "Pan de Abuela")
		llm.llamar_herramienta = lambda *a, **k: {"etiquetas": "rock, electric guitar, male vocals", "bpm": 120, "tonalidad": "E minor"}
		c3, _, cantar3, hecho3 = ec.ajustar(c, {"estilo": {"instruccion": "más rockera con voz de hombre"}}, llm.Gasto())
		ec.grabar_y_montar(c3, Path(t) / "otra3", ace, {}, None, lambda *a, **k: None, oido)
		check("otro estilo: se vuelve a cantar con las etiquetas nuevas", cantar3 and ace.valores[-1]["MUSICA"]["tags"].startswith("rock") and ace.valores[-1]["MUSICA"]["bpm"] == 120)
	print("TODO BIEN" if not fallos else f"FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
