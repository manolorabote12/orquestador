"""Libro de la demo (5 dic): «La farera de la niebla» maquetado con la receta de verdad (fabrica/libro/estudio_obra.py),
con el relato de farera.json y la portada pintada en RunPod (lote obra_arte_assets).

	python3 app/tienda/demo_obra/hacer.py portada.png   ->  app/public/demo/obra/{libro.pdf, libro.epub, portada.jpg, cubierta_imprenta.pdf, texto.txt}
"""

import json
import shutil
import sys
import tempfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
REPO = AQUI.parents[2]
sys.path.insert(0, str(REPO / "fabrica"))

from PIL import Image  # noqa: E402

from director import llm  # noqa: E402
from libro import estudio_obra as eo  # noqa: E402


def main() -> int:
	datos = json.loads((AQUI / "farera.json").read_text(encoding="utf-8"))
	portada = Image.open(sys.argv[1]).convert("RGB")
	salida = REPO / "app" / "public" / "demo" / "obra"
	salida.mkdir(parents=True, exist_ok=True)
	with tempfile.TemporaryDirectory() as d:
		r = eo.crear("demo", {}, Path(d), {"dibujar": lambda prompt, w, h, s: portada.resize((w, h))}, llm.Gasto(),
			plan=dict(datos["plan"], extension="corto"), textos=datos["textos"], autor="Orquestador")
		for k, nombre in (("pdf", "libro.pdf"), ("epub", "libro.epub"), ("portada", "portada.jpg"), ("cubierta_imprenta", "cubierta_imprenta.pdf"), ("texto", "texto.txt")):
			shutil.copy(r[k], salida / nombre)
		print(r["paginas"], "páginas,", r["palabras"], "palabras")
	return 0


if __name__ == "__main__":
	sys.exit(main())
