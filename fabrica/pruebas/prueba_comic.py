"""Receta «cómic» sin IA ni GPU: guionista y editor falsos, dibujos de colores con la forma pedida y un «klein» que
respeta la forma de la referencia. Comprueba el validador, la reescritura por el editor, que las viñetas con personaje
salen de su ficha y con la forma de su hueco, el rotulado (bocadillos dentro de la viñeta), las páginas a 300 ppp,
el PDF, el CBZ, el EPUB de diseño fijo, la portada y la ficha.

	python -m pruebas.prueba_comic [carpeta_para_mirar]
"""

import json
import re
import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from comic import estudio_comic as ec  # noqa: E402
from director import llm  # noqa: E402

LIA = "a ten year old girl with curly dark brown hair in two puffs, round glasses, yellow raincoat and red boots"
NIMBO = "a small fluffy white cloud with rosy cheeks, big shy blue eyes and a tiny smile, floating in the air"


def v(il, pj, dialogos=(), cartela="", ono=""):
	return {"ilustracion": il + ", warm afternoon light, detailed background", "personajes": list(pj),
		"dialogos": [{"quien": q, "texto": t, "tipo": tipo} for q, t, tipo in dialogos], "cartela": cartela, "onomatopeya": ono}


COMIC = {"titulo": "Lía y el Ladrón de Nubes", "idioma": "es", "publico": "niños de 7 a 12 años",
	"sinopsis": "Alguien se está llevando las nubes del pueblo. Lía y Nimbo investigan.",
	"palabras_clave": ["cómic infantil", "misterio", "nubes", "amistad", "aventura", "detectives", "humor"],
	"estilo_visual": "clean line european comic art, flat bright colors, bold ink outlines",
	"portada": "Lia with a magnifying glass and Nimbo the cloud peeking over her shoulder, village rooftops",
	"personajes": [{"nombre": "Lía", "descripcion": LIA}, {"nombre": "Nimbo", "descripcion": NIMBO}],
	"paginas": [
		{"vinetas": [
			v("wide shot of a sunny village with no clouds in the sky, people fanning themselves", [], cartela="En Villasol hace tres semanas que no hay ni una nube."),
			v("Lia looks up at the empty sky with a frown, hands on hips", ["Lía"], [("Lía", "Aquí pasa algo raro. ¡Las nubes no se van solas!", "dialogo")]),
			v("Nimbo the cloud trembling behind a chimney", ["Nimbo"], [("Nimbo", "Psst... ¿Me buscabas?", "dialogo")]),
		]},
		{"vinetas": [
			v("Lia on the left surprised, Nimbo on the right waving shyly", ["Lía", "Nimbo"], [("Lía", "¡Una nube! ¿Dónde están las demás?", "grito"), ("Nimbo", "Se las llevó un globo gigante...", "dialogo")]),
			v("close-up of Lia thinking, finger on her chin", ["Lía"], [("Lía", "Un globo gigante... ¡el de la feria!", "pensamiento")]),
			v("Lia running down a street with Nimbo floating above her", ["Lía", "Nimbo"], ono="¡ZAS!"),
			v("a huge striped hot air balloon full of trapped clouds behind a fairground", [], cartela="Mientras tanto, en la feria..."),
		]},
		{"vinetas": [
			v("Lia on the left pointing at the balloon, Nimbo on the right hiding his eyes", ["Lía", "Nimbo"], [("Lía", "¡Ahí están!", "grito")]),
			v("Lia untying the balloon ropes with determination", ["Lía"], ono="¡CLIC!"),
			v("dozens of happy clouds escaping into the sky", ["Nimbo"], [("Nimbo", "¡Somos libres!", "grito")]),
			v("rain falling on the village, people dancing with umbrellas", [], ono="¡PLIC, PLOC!"),
			v("Lia and Nimbo on a rooftop watching the rain, smiling", ["Lía", "Nimbo"], [("Nimbo", "Gracias, Lía.", "dialogo"), ("Lía", "Para eso están las amigas.", "dialogo")]),
		]},
		{"vinetas": [
			v("a fairground worker scratching his head looking at the empty balloon", [], [("Lía", "Nada", "dialogo")][:0], cartela="Al día siguiente..."),
			v("Lia on the left holding an ice cream, Nimbo on the right making a tiny rain shower on a flower", ["Lía", "Nimbo"]),
			v("Nimbo winking at the reader", ["Nimbo"], [("Nimbo", "¿El próximo caso? ¡Quién sabe!", "dialogo")]),
		]},
	]}


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	check("valida el bueno", ec.validar_comic(COMIC) == [], str(ec.validar_comic(COMIC)))
	malo = json.loads(json.dumps(COMIC))
	malo["paginas"] = malo["paginas"][:2]
	malo["paginas"][0]["vinetas"][1]["dialogos"][0]["texto"] = " ".join(["palabra"] * 22)
	malo["paginas"][0]["vinetas"][2]["dialogos"][0]["quien"] = "Lía"
	malo["paginas"][1]["vinetas"] = malo["paginas"][1]["vinetas"][:2]
	malo["paginas"][1]["vinetas"][0]["dialogos"] *= 2
	e = ec.validar_comic(malo)
	for frag in ("entre 4 y 8 páginas", "que no sale en la viñeta", "de 3 a 6 viñetas"):
		check(f"rechaza: {frag}", any(frag in x for x in e), str(e))
	## Los textos largos se arreglan solos (no tumban el cómic): bocadillo recortado y como mucho 3 por viñeta.
	check("arregla un bocadillo largo", ec.palabras(malo["paginas"][0]["vinetas"][1]["dialogos"][0]["texto"]) <= 18 and not any("como mucho 18" in x for x in e))
	check("deja como mucho 3 bocadillos", len(malo["paginas"][1]["vinetas"][0]["dialogos"]) <= 3 and not any("como mucho 3 bocadillos" in x for x in e))
	hs = ec.huecos(5)
	check("rejilla de 5: dentro de la página y sin solaparse", all(0 < x0 < x1 <= ec.tam_pagina(False)[0] and 0 < y0 < y1 for x0, y0, x1, y1 in hs)
		and not any(a[0] < b[2] and a[2] > b[0] and a[1] < b[3] and a[3] > b[1] for k, a in enumerate(hs) for b in hs[k + 1:]))
	w, h = ec.lienzo_ia(1800, 900)
	import json as _j
	wf = ec.con_lienzo(_j.loads((RAIZ / "plantillas" / "runpod" / "editar_klein.json").read_text(encoding="utf-8")), 1840, 928)
	lienzos = [n["inputs"] for n in wf.values() if n.get("_meta", {}).get("title") in ("Lienzo", "Pasos")]
	check("klein: lienzo y pasos con el tamaño de la viñeta", len(lienzos) == 2 and all(x["width"] == 1840 and x["height"] == 928 for x in lienzos), str(lienzos))
	check("lienzo para la IA con la forma de la viñeta", w % 16 == 0 and h % 16 == 0 and abs(w / h - 2) < 0.05 and 1.5e6 < w * h < 1.9e6, f"{w}x{h}")

	llamadas = {"router": 0}

	def router(sistema, usuario, herramienta, validar, gasto, primero_superior=False, max_tokens=8000):
		llamadas["router"] += 1
		if llamadas["router"] == 2:
			assert "Un editor leyó" in usuario
		return json.loads(json.dumps(COMIC)), "falso"
	llm.con_router = router
	llm.llamar_herramienta = lambda *a, **k: {"nota": 7, "problemas": ["la página 2 se queda corta"]}

	from PIL import Image, ImageDraw
	hechos = {"dibujar": [], "editar": []}

	def dibujar(prompt, ancho, alto, semilla):
		hechos["dibujar"].append((prompt, ancho, alto))
		im = Image.new("RGB", (ancho, alto), (semilla * 47 % 200 + 40, 150, 200))
		ImageDraw.Draw(im).ellipse((ancho * .3, alto * .4, ancho * .7, alto * .95), fill=(240, 200, 90))
		return im

	def editar(ref, nombre, prompt, semilla, ancho=None, alto=None):
		hechos["editar"].append((nombre, prompt, (ancho, alto)))
		im = ref.convert("RGB").resize((ancho, alto))
		ImageDraw.Draw(im).rectangle((0, 0, im.width, im.height // 4), fill=(120, 190, 240))
		return im

	revisiones = {"n": 0}

	def revisar(img, pedido, ref):
		revisiones["n"] += 1
		return {"nota": 4, "problema": "Lía sin gafas"} if "frown" in pedido and revisiones["n"] < 6 else {"nota": 9}

	mirar = Path(sys.argv[1]) if len(sys.argv) > 1 else None
	with tempfile.TemporaryDirectory() as t:
		d = Path(t)
		inf = ec.crear("un cómic de misterio con Lía y una nube", {"Público": "niños de 7 a 12 años"}, d / "comic",
			{"dibujar": dibujar, "editar": editar, "revisar": revisar}, llm.Gasto(), autor="Daniel")
		check("reescribe mientras el editor no llega al objetivo", llamadas["router"] >= 2)
		n_vin = sum(len(p["vinetas"]) for p in COMIC["paginas"])
		con_pj = sum(1 for p in COMIC["paginas"] for x in p["vinetas"] if x["personajes"])
		## Fichas (2) + viñetas sin personaje; con personaje (y la portada) salen de la ficha.
		check("fichas y viñetas sin personaje con el dibujante", len(hechos["dibujar"]) == 2 + (n_vin - con_pj), str(len(hechos["dibujar"])))
		check("viñetas con personaje (y la portada) desde la ficha", len(hechos["editar"]) == con_pj + 1 + 1, str(len(hechos["editar"])))
		check("dos personajes: izquierda y derecha en el prompt", any("Lía is on the left side and Nimbo is on the right side" in p for _, p, _ in hechos["editar"]))
		check("dos personajes: la referencia es la hoja con los dos", any(n.endswith("_p0_1.png") and "two different characters" in p for n, p, _ in hechos["editar"])
, str({n for n, _, _ in hechos["editar"]}))
		check("pide aire arriba para los bocadillos", any("top quarter" in p for _, p, _ in hechos["editar"]))
		check("nunca pide texto en la imagen y todo para todos los públicos", all("No text" in p and "fully clothed" in p for _, p, _ in hechos["editar"]))
		formas = [s[0] / s[1] for _, p, s in hechos["editar"] if "Comic book cover" not in p]
		check("nombres de referencia sin acentos ni símbolos (RunPod los rechaza)", all(re.fullmatch(r"[a-z0-9_]+\.png", n) for n, _, _ in hechos["editar"]),
			str({n for n, _, _ in hechos["editar"]}))
		check("se pide cada viñeta con su forma (no siempre cuadrada)", len({round(f, 1) for f in formas}) >= 2, str(sorted({round(f, 2) for f in formas})))
		check("repite la viñeta que suspende el revisor", sum(1 for _, p, _ in hechos["editar"] if "frown" in p) == 2)
		pags = inf["paginas_img"]
		check("4 páginas a 300 ppp (1988 x 3075)", len(pags) == 4 and all(Image.open(p).size == (1988, 3075) for p in pags), str([Image.open(p).size for p in pags]))
		## Los bocadillos son blancos con borde negro: tiene que haber blanco puro dentro de la primera viñeta con diálogo.
		p1 = Image.open(pags[0]).convert("RGB")
		x0, y0, x1, y1 = ec.huecos(3)[1]
		zona = p1.crop((x0 + 10, y0 + 10, x1 - 10, y0 + (y1 - y0) // 2))
		blancos = sum(1 for px_ in zona.getdata() if px_[0] > 245 and px_[1] > 245 and px_[2] > 245)
		check("hay bocadillo dentro de la viñeta", blancos > 4000, str(blancos))
		from pypdf import PdfReader
		r = PdfReader(str(inf["pdf"]))
		w_pt, h_pt = float(r.pages[0].mediabox.width), float(r.pages[0].mediabox.height)
		check("PDF: portada + 4 páginas a 6,625 x 10,25\"", len(r.pages) == 5 and abs(w_pt - 477) < 1 and abs(h_pt - 738) < 1, f"{len(r.pages)} {w_pt}x{h_pt}")
		check("sin PDF de imprenta con menos de 20 páginas", inf["pdf_imprenta"] is None)
		with zipfile.ZipFile(inf["cbz"]) as z:
			nombres = z.namelist()
			check("CBZ: portada, páginas en orden y ComicInfo", nombres[:5] == ["000.jpg", "001.jpg", "002.jpg", "003.jpg", "004.jpg"] and "ComicInfo.xml" in nombres)
			check("CBZ: título con tilde bien escrito", "Lía y el Ladrón de Nubes" in z.read("ComicInfo.xml").decode("utf-8"))
		with zipfile.ZipFile(inf["epub"]) as z:
			opf = z.read("OEBPS/comic.opf").decode()
			check("EPUB de diseño fijo con 5 páginas", "pre-paginated" in opf and len(re.findall(r'itemref idref="p\d+"', opf)) == 5 and z.namelist()[0] == "mimetype")
		check("portada de tienda 1600x2560", Image.open(inf["portada"]).size == (1600, 2560))
		ficha = json.loads(Path(inf["ficha"]).read_text(encoding="utf-8"))
		check("ficha: autor, viñetas y aviso de IA", ficha["autor"] == "Daniel" and ficha["vinetas"] == n_vin and ficha["hecho_con_ia"])
		## Cambios (7 dic): fuente guardada -> corregir un bocadillo a mano y redibujar una viñeta.
		c2 = ec.cargar_fuente(inf["fuente"], d / "otro" / "trabajo")
		check("fuente con guion e imágenes", c2["titulo"] == COMIC["titulo"] and (d / "otro" / "trabajo" / "v_00_0.png").exists()
			and (d / "otro" / "trabajo" / "personaje_0.png").exists())
		c3, hecho = ec.ajustar(c2, d / "otro" / "trabajo", {"textos": [{"p": 0, "v": 2, "dialogos": ["¡Texto nuevo!"]}],
			"ilustracion": {"p": 0, "v": 1, "instruccion": "de noche"}}, {"dibujar": dibujar, "editar": editar}, llm.Gasto())
		check("ajustar: bocadillo y viñeta", c3["paginas"][0]["vinetas"][2]["dialogos"][0]["texto"] == "¡Texto nuevo!" and len(hecho) == 2, str(hecho))
		inf2 = ec.montar(c3, d / "otro" / "trabajo", d / "otro")
		check("cómic rehecho con sus páginas", len(inf2["paginas_img"]) == len(COMIC["paginas"]) and Path(inf2["cbz"]).exists())
		if mirar:
			import shutil
			mirar.mkdir(parents=True, exist_ok=True)
			for p in pags:
				shutil.copy(p, mirar / p.name)
			shutil.copy(inf["portada"], mirar / "portada.jpg")
	## Con 20 páginas o más, sale la versión de imprenta (con sangrado, >= 24 y par).
	largo = json.loads(json.dumps(COMIC))
	largo["paginas"] = (COMIC["paginas"] * 5)[:20]
	ec.validar_comic = lambda c: []
	llm.con_router = lambda *a, **k: (json.loads(json.dumps(largo)), "f")
	llm.llamar_herramienta = lambda *a, **k: {"nota": 9, "problemas": []}
	with tempfile.TemporaryDirectory() as t:
		inf = ec.crear("largo", {}, Path(t) / "c", {"dibujar": dibujar, "editar": editar}, llm.Gasto())
		from pypdf import PdfReader
		r = PdfReader(str(inf["pdf_imprenta"]))
		w_pt = float(r.pages[0].mediabox.width)
		check("imprenta: 24 páginas pares con sangrado", len(r.pages) == 24 and abs(w_pt - 6.875 * 72) < 1, f"{len(r.pages)} {w_pt}")
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
