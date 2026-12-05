"""Prueba de la receta «arte» (5 dic) sin IA ni GPU: un póster con texto y un logo transparente, con planes fijos.

	python3 pruebas/prueba_arte.py
"""

import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from PIL import Image, ImageDraw  # noqa: E402

from director import llm  # noqa: E402
from lamina import estudio_arte as ea  # noqa: E402

LARGO = "a detailed composition with a clear subject, strong lighting, rich palette and careful texture work in the requested style"
POSTER = {"titulo": "Fiesta del pan", "tipo": "póster", "orientacion": "vertical", "texto": "FIESTA DEL PAN", "transparente": False,
	"variantes": [f"poster variant {i}: {LARGO}, title \"FIESTA DEL PAN\" at the top" for i in range(4)]}
LOGO = {"titulo": "Logo Lua", "tipo": "logo", "orientacion": "cuadrada", "texto": "LUA", "transparente": True,
	"variantes": [f"logo variant {i}: {LARGO}, isolated on a plain solid flat magenta background, no shadow" for i in range(4)]}


def main() -> int:
	fallos = []
	if ea.validar(POSTER) or ea.validar(LOGO):
		fallos.append(f"planes válidos rechazados: {ea.validar(POSTER)} {ea.validar(LOGO)}")
	if not ea.validar({**LOGO, "variantes": [v.replace("magenta", "white") for v in LOGO["variantes"]]}):
		fallos.append("un logo transparente sin magenta debería rechazarse")

	def dibujar(prompt, w, h, s):
		if "magenta" in prompt:
			im = Image.new("RGB", (w, h), (255, 0, 255))
			ImageDraw.Draw(im).ellipse((w * 0.3, h * 0.3, w * 0.7, h * 0.7), fill=(30, 90, 160))
			return im
		return Image.new("RGB", (w, h), (40 + s % 150, 80, 120))

	notas = iter([5, 9, 7, 3, 6, 6, 6, 6])
	with tempfile.TemporaryDirectory() as d:
		d = Path(d)
		r = ea.crear("póster", {}, d / "poster", {"dibujar": dibujar, "revisar": lambda img, p: {"nota": next(notas)}}, llm.Gasto(), plan=POSTER, papel="A3")
		if len(r["variantes"]) != 4:
			fallos.append("no hay 4 variantes")
		import json
		ficha = json.loads(Path(r["ficha"]).read_text())
		if ficha["notas"] != [9, 7, 5, 3]:
			fallos.append(f"la mejor no va primero: {ficha['notas']}")
		im = Image.open(r["impresion"])
		if im.size != (3508, 4961):
			fallos.append(f"A3 a 300 ppp debería ser 3508x4961: {im.size}")
		from pypdf import PdfReader
		mb = PdfReader(str(r["pdf"])).pages[0].mediabox
		if abs(float(mb.width) - 29.7 / 2.54 * 72) > 1 or abs(float(mb.height) - 42 / 2.54 * 72) > 1:
			fallos.append(f"PDF de tamaño {mb.width}x{mb.height}")
		r2 = ea.crear("logo", {}, d / "logo", {"dibujar": dibujar}, llm.Gasto(), plan=LOGO)
		t = Image.open(r2["transparente"])
		if t.mode != "RGBA" or t.getpixel((5, 5))[3] != 0 or t.getpixel((1024, 1024))[3] != 255:
			fallos.append("el logo no quedó con el fondo transparente")
		if "impresion" in r2:
			fallos.append("un logo no lleva lámina de impresión")
	print("\n".join(fallos) or "TODO BIEN")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
