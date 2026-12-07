"""Cómics largos (7 dic) sin IA ni GPU: grapa, manga (de derecha a izquierda), álbum europeo y webtoon vertical.

Comprueba que el formato se lee de la entrevista, que el guion largo sale de una escaleta y se escribe por tramos de
seis páginas (cada tramo con la escaleta y el final del anterior), el tamaño de página de cada formato, la rejilla de
nueve viñetas, que el manga empieza arriba a la derecha y que el webtoon sale en trozos iguales de 1080 x 1920.

	python3 pruebas/prueba_comic_largo.py
"""

import json
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
sys.path.insert(0, str(RAIZ / "pruebas"))

from comic import estudio_comic as ec  # noqa: E402
from director import llm  # noqa: E402
from prueba_comic import COMIC  # noqa: E402

fallos: list[str] = []


def check(nombre: str, ok: bool, extra: str = "") -> None:
	print(("  OK    " if ok else "  FALLO ") + nombre + (f"  ({extra})" if extra and not ok else ""))
	if not ok:
		fallos.append(nombre)


def pagina(n_vin: int) -> dict:
	base = [v for p in COMIC["paginas"] for v in p["vinetas"]]
	return {"vinetas": [json.loads(json.dumps(base[k % len(base)])) for k in range(n_vin)]}


def main() -> int:
	from PIL import Image
	check("formato desde la entrevista", [ec.modo_de({"largo": x}) for x in ("Grapa (24 páginas)", "Manga (20 páginas)",
		"Álbum europeo (48 páginas)", "Webtoon (vertical para el móvil)", "Corto (4 páginas)")] == ["grapa", "manga", "album", "webtoon", "clasico"])
	ec.usar_modo("album")
	hs = ec.huecos(9)
	check("álbum: página grande y 9 viñetas sin salirse", ec.tam_pagina(False) == (2550, 3375) and len(hs) == 9
		and all(0 < x0 < x1 <= 2550 and 0 < y0 < y1 <= 3375 for x0, y0, x1, y1 in hs))
	ec.usar_modo("manga")
	h4 = ec.huecos(4)
	check("manga: 5 x 7,5 y la primera viñeta arriba a la derecha", ec.tam_pagina(False) == (1500, 2250) and h4[0][0] > h4[1][0])
	ec.usar_modo("clasico")

	## Guion largo: escaleta + tramos de 6 páginas.
	pedidos: list[str] = []

	def router(sistema, usuario, herramienta, validar, gasto, **k):
		pedidos.append(herramienta["name"])
		if herramienta["name"] == "escaleta":
			x = {k2: COMIC[k2] for k2 in ("titulo", "idioma", "publico", "sinopsis", "palabras_clave", "estilo_visual", "portada", "personajes")}
			x["paginas"] = [f"Página {i + 1}: pasa algo" for i in range(24)]
		else:
			import re
			a, b = map(int, re.search(r"SOLO las páginas (\d+) a (\d+)", usuario).groups())
			if a > 1:
				assert "Así acabó la página" in usuario
			x = {"paginas": [pagina(5) for _ in range(b - a + 1)]}
		errores = validar(x)
		assert not errores, errores
		return x, "falso"
	llm.con_router = router
	llm.llamar_herramienta = lambda *a, **k: {"nota": 9, "problemas": []}
	c = ec.escribir("un cómic de misterio largo", {"largo": "Grapa (24 páginas)"}, llm.Gasto())
	check("grapa: escaleta y 4 tramos de 6 páginas", pedidos == ["escaleta"] + ["paginas"] * 4 and len(c["paginas"]) == 24 and c["modo"] == "grapa", str(pedidos))
	check("validar un tramo con viñetas de más avisa", ec.validar_comic({"paginas": [pagina(9)]}, "grapa", personajes=COMIC["personajes"], n_paginas=1) != [])

	## Webtoon de punta a punta con dibujos falsos.
	def dibujar(prompt, ancho, alto, semilla):
		return Image.new("RGB", (ancho, alto), (semilla * 31 % 200 + 40, 120, 180))

	def editar(ref, nombre, prompt, semilla, ancho=None, alto=None):
		return ref.convert("RGB").resize((ancho, alto))

	tira = {k2: COMIC[k2] for k2 in ("titulo", "idioma", "publico", "sinopsis", "palabras_clave", "estilo_visual", "portada", "personajes")}
	tira.update(modo="webtoon", paginas=[pagina(4) for _ in range(8)])
	ec.escribir = lambda *a, **k: json.loads(json.dumps(tira))
	with tempfile.TemporaryDirectory() as t:
		inf = ec.crear("webtoon", {"largo": "Webtoon (vertical para el móvil)"}, Path(t) / "w", {"dibujar": dibujar, "editar": editar}, llm.Gasto())
		tamanos = {Image.open(p).size for p in inf["paginas_img"]}
		check("webtoon: trozos de 1080 x 1920", tamanos == {(1080, 1920)} and len(inf["paginas_img"]) >= 8, str(tamanos))
		check("webtoon: sin PDF de imprenta", inf.get("pdf_imprenta") is None)
		ficha = json.loads(Path(inf["ficha"]).read_text(encoding="utf-8"))
		check("ficha con el formato", ficha["modo"] == "webtoon" and "Webtoon" in ficha["formato"])
		c2 = ec.cargar_fuente(inf["fuente"], Path(t) / "otro" / "trabajo")
		check("la fuente guarda el formato", c2.get("modo") == "webtoon")
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
