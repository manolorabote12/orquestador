"""Prueba del pódcast (5 dic) sin GPU ni IA: guion fijo, voces de tonos, sintonía de ruido rosa.

	python3 pruebas/prueba_podcast.py
"""

import io
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

from director import llm  # noqa: E402
from podcast import estudio_podcast as ep  # noqa: E402

GUION = {"titulo": "Pan y paciencia", "idioma": "es", "notas": "Hablamos de por qué el pan de masa madre tarda dos días.",
	"musica": "lofi acoustic guitar", "portada": "a loaf of bread and two microphones",
	"presentadores": [{"nombre": "Lucía", "rol": "guía", "voz": "warm female voice, 30s, bright and friendly"},
		{"nombre": "Andrés", "rol": "pregunta", "voz": "deep male voice, 40s, calm and curious"}],
	"bloques": [{"titulo": "El gancho", "lineas": [{"quien": "Lucía", "texto": "¿Sabías que el mejor pan del barrio tarda dos días en hacerse?"},
		{"quien": "Andrés", "texto": "¿Dos días? Yo pensaba que se hacía en una mañana."}]},
		{"titulo": "La masa madre", "lineas": [{"quien": "Lucía", "texto": "La masa madre es harina y agua que fermentan despacio con levaduras salvajes."},
			{"quien": "Andrés", "texto": "O sea, que el secreto es esperar."}, {"quien": "Lucía", "texto": "Exacto. Esperar y no tener prisa."}]}]}


def tono(f: float, seg: float) -> bytes:
	t = np.arange(int(24000 * seg)) / 24000
	a = (0.3 * np.sin(2 * np.pi * f * t)).astype(np.float32)
	b = io.BytesIO()
	with wave.open(b, "wb") as w:
		w.setnchannels(1)
		w.setsampwidth(2)
		w.setframerate(24000)
		w.writeframes((a * 32767).astype(np.int16).tobytes())
	return b.getvalue()


def main() -> int:
	fallos = []
	if ep.validar_guion(GUION, "corto") == []:
		fallos.append("un guion de 50 palabras no llega a 3 minutos: debería rechazarse")
	errs = ep.validar_guion(GUION, "corto")
	if not any("palabras" in e for e in errs) or any("quien" in e for e in errs):
		fallos.append(f"validación rara: {errs}")
	if ep.duracion_de({"d": "10-15 min"}) != "largo" or ep.duracion_de({}) != "corto":
		fallos.append("duracion_de")
	refs = {}
	clonadas = []

	def disenar(texto, voz, idioma):
		refs[voz] = tono(220 if "female" in voz else 110, 2.0)
		return refs[voz]

	def clonar(texto, ref, idioma):
		clonadas.append(ref)
		return tono(220 if ref == refs[GUION["presentadores"][0]["voz"]] else 110, 0.12 * len(texto.split()) + 0.4)

	motores = {"disenar": disenar, "clonar": clonar, "transcriptor": lambda ruta, idioma: {"texto": ""},
		"musicar": lambda e, s, sem: (np.random.default_rng(1).standard_normal((48000 * s, 2)) * 0.05).astype(np.float32),
		"dibujar": lambda p, w, h, s: Image.new("RGB", (w, h), (200, 120, 60))}
	with tempfile.TemporaryDirectory() as d:
		r = ep.crear("pan", {}, Path(d), motores, llm.Gasto(), guion=GUION)
		if len(refs) != 2:
			fallos.append("una voz diseñada por presentador")
		if len(clonadas) < 5 or len(set(clonadas)) != 2:
			fallos.append("cada línea se clona desde la muestra de su presentador")
		if not 14 <= r["duracion"] <= 40:
			fallos.append(f"duración rara: {r['duracion']}")
		if [c["titulo"] for c in r["capitulos"]] != ["El gancho", "La masa madre"] or r["capitulos"][0]["ini"] < 7:
			fallos.append(f"capítulos: {r['capitulos']}")
		if Image.open(r["portada"]).size != (3000, 3000):
			fallos.append("portada de 3000 px")
		lufs = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(r["audio"]), "-af", "loudnorm=print_format=summary", "-f", "null", "-"],
			capture_output=True, text=True).stderr
		w = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(r["video"])],
			capture_output=True, text=True).stdout.strip()
		if w != "1920,1080":
			fallos.append(f"vídeo {w}")
		notas = Path(r["notas"]).read_text()
		if "0:08 La masa madre" not in notas and "La masa madre" not in notas:
			fallos.append("notas sin capítulos")
		if "Lucía:" not in Path(r["transcripcion"]).read_text():
			fallos.append("transcripción sin quién habla")
		del lufs
	print("\n".join(fallos) or "TODO BIEN")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
