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
		## Pack de plataformas: cada tamaño exacto, sin repintar lo que ya tiene la proporción del ganador.
		hechas = []
		def dib2(prompt, w, h, s):
			hechas.append((w, h))
			return dibujar(prompt, w, h, s)
		p3 = dict(POSTER, orientacion="horizontal", solo_pantalla=True, plataformas=ea.plataformas_de({"para": "Pack para todas las redes"}))
		r3 = ea.crear("miniatura", {}, d / "pack", {"dibujar": dib2}, llm.Gasto(), plan=p3)
		for k, ruta in r3["pack"].items():
			_, pw, ph = ea.PLATAFORMAS[k]
			if Image.open(ruta).size != (pw, ph):
				fallos.append(f"{k}: {Image.open(ruta).size} en vez de {pw}x{ph}")
		if len(r3["pack"]) != 11 or "impresion" in r3:
			fallos.append(f"pack: {len(r3['pack'])} tamaños, impresión {'impresion' in r3}")
		if len(hechas) - 4 > 9:
			fallos.append(f"repinta de más: {len(hechas) - 4} imágenes extra")
		## Con crítico: un tamaño con el texto mal escrito se repinta con otra semilla; se queda el bueno.
		semillas = []
		def dib3(prompt, w, h, s):
			semillas.append((w, h, s))
			if "logo" not in prompt.lower():
				fallos.append("el prompt del pack no prohíbe logos")
			return dibujar(prompt, w, h, s)
		notas_pack = iter([9, 9, 9, 9] + [3, 8] * 20)
		ea.crear("miniatura", {}, d / "pack2", {"dibujar": dib3, "revisar": lambda img, q: {"nota": next(notas_pack)}}, llm.Gasto(),
			plan=dict(p3, plataformas=["x_cabecera"]))
		extra = semillas[4:]
		if len(extra) != 2 or extra[0][2] == extra[1][2]:
			fallos.append(f"no repite el tamaño con el texto mal: {extra}")
		if ea.plataformas_de({"p": "Cuadrada (Instagram, Facebook, WhatsApp)"}) != ["cuadrada"]:
			fallos.append(f"nombre exacto mal leído: {ea.plataformas_de({'p': 'Cuadrada (Instagram, Facebook, WhatsApp)'})}")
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
