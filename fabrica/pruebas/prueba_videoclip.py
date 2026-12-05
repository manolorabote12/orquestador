"""Prueba del videoclip (5 dic) sin GPU: motores falsos, una canción de 40 s con su letra sincronizada.

	python3 pruebas/prueba_videoclip.py
"""

import subprocess
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from PIL import Image  # noqa: E402

from cancion import videoclip as vc  # noqa: E402

LETRA = """[verse]
Huele a pan la calle cuando sale el sol
la ventana abierta y en la mesa el reloj
[chorus]
Masa madre, despierta conmigo
que la mañana se hace de trigo
[verse]
Cruje la corteza como un aplauso
el barrio se asoma y nadie va despacio
[chorus]
Masa madre, despierta conmigo
que la mañana se hace de trigo
[outro]
pan de domingo, pan de siempre"""

PLAN = {"concepto": "Un barrio que despierta con el pan", "estilo": "warm golden hour cinematic photography, 35mm film, soft grain",
	"protagonista": "an elderly baker woman with grey bun and flour-dusted apron",
	"planos": {"intro": ["empty street at dawn, slow push in"], "verse": ["bakery window with steam", "PROTA kneading dough", "neighbours walking"],
		"chorus": ["golden bread coming out of the oven", "flour flying in sunbeams"], "outro": ["bread on a table at sunset"]}}


def main() -> int:
	fallos = []
	cantadas = [l for l in LETRA.splitlines() if l and not l.startswith("[")]
	lineas = [{"texto": t, "ini": 4.0 + 3.2 * i, "fin": 4.0 + 3.2 * i + 2.8} for i, t in enumerate(cantadas)]
	tipos = vc.secciones_de_lineas(LETRA, lineas)
	if tipos != ["verse", "verse", "chorus", "chorus", "verse", "verse", "chorus", "chorus", "outro"]:
		fallos.append(f"secciones: {tipos}")
	total = 40.0
	tramos = vc.asignar(vc.linea_tiempo(lineas, tipos, total), PLAN["planos"])
	if abs(sum(t["dur"] for t in tramos) - total) > 0.05:
		fallos.append(f"los tramos no cubren la canción: {sum(t['dur'] for t in tramos)}")
	if any(t["dur"] > vc.MAX_TRAMO + 0.01 or t["dur"] < 1.0 for t in tramos):
		fallos.append(f"tramo fuera de medida: {[t['dur'] for t in tramos]}")
	coros = [t["plano"] for t in tramos if t["tipo"] == "chorus"]
	if not coros or coros[0] != "chorus:0":
		fallos.append(f"el estribillo no empieza por su primer plano: {coros}")
	if tramos[0]["tipo"] != "intro":
		fallos.append("no empieza con la intro")

	llamadas = {"dibujar": 0, "animar": 0}

	def dibujar(prompt, w, h, s):
		llamadas["dibujar"] += 1
		if "No text" not in prompt or "PROTA" in prompt:
			fallos.append(f"prompt sin estilo o con la marca PROTA: {prompt[:80]}")
		if ("elderly baker" in prompt) != ("kneading" in prompt):
			fallos.append(f"el protagonista solo sale donde lo marca el plan: {prompt[:80]}")
		return Image.new("RGB", (w, h), (s * 7 % 255, 120, 90))

	def animar(img, prompt, w, h, s):
		llamadas["animar"] += 1
		return [img.resize((w, h)).rotate(k) for k in range(0, 20, 2)]

	with tempfile.TemporaryDirectory() as d:
		d = Path(d)
		audio = d / "cancion.mp3"
		subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", f"sine=frequency=440:duration={total}", "-q:a", "5", str(audio)], check=True)
		r = vc.crear({"titulo": "Masa Madre", "letra": LETRA}, lineas, audio, total, d / "sal", {"dibujar": dibujar, "animar": animar}, PLAN)
		unicos = len({t["plano"] for t in tramos})
		if llamadas["dibujar"] != unicos or llamadas["animar"] != unicos:
			fallos.append(f"cada plano se pinta una vez: {llamadas} para {unicos}")
		dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(r["video"])],
			capture_output=True, text=True).stdout or 0)
		if abs(dur - total) > 0.6:
			fallos.append(f"duración del videoclip {dur} (canción {total})")
		w = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0",
			str(r["video"])], capture_output=True, text=True).stdout.strip()
		if w != "1920,1080":
			fallos.append(f"tamaño {w}")
	ass = vc._ass_karaoke(lineas, "Masa Madre", 1920, 1080)
	if ",,{\\fad(400,400)}Masa Madre" not in ass:
		fallos.append("el título del karaoke lleva el efecto en la columna equivocada")
	print("\n".join(fallos) or "TODO BIEN")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
