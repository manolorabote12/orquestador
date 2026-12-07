"""Receta «cuento» sin IA ni GPU: escritor y editor falsos, dibujos de colores, «Qwen-Image-Edit» que tiñe la ficha,
voz que pita. Comprueba la reescritura por el editor, que las páginas con personaje salen de su ficha, la repetición
de la ilustración que suspende el revisor, el PDF (pantalla e imprenta con sangrado y >= 24 páginas pares), el EPUB,
la portada de tienda y la narración (audiolibro + vídeo-cuento).

	python -m pruebas.prueba_libro
"""

import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from director import llm  # noqa: E402
from libro import estudio_libro as el  # noqa: E402
from pruebas.prueba_video import tono  # noqa: E402

CUENTO = {"titulo": "Lía y la nube que no quería llover", "edad": "3-6 años", "idioma": "es",
	"dedicatoria": "Para todas las niñas y niños que miran al cielo.",
	"sinopsis": "En el pueblo de Lía no llueve desde hace semanas. Una nube tímida tiene miedo de dejar caer su agua. ¿La ayudará Lía a ser valiente?",
	"palabras_clave": ["cuento infantil", "nubes", "valentía", "amistad", "lluvia", "pueblo", "3 a 6 años"],
	"estilo_visual": "soft watercolor children's book illustration, warm pastel palette, gentle paper texture",
	"portada": "Lia, a little girl, looks up smiling at a small shy cloud with a face, golden fields, open sky at the top",
	"personajes": [
		{"nombre": "Lía", "descripcion": "a six year old girl with curly dark brown hair in two puffs, round glasses, yellow raincoat and red boots"},
		{"nombre": "Nimbo", "descripcion": "a small fluffy white cloud with rosy cheeks, big shy blue eyes and a tiny smile, floating"}],
	"paginas": [{"texto": t, "ilustracion": f"{il}, wide view of the village and the dry golden fields around", "personajes": pj} for t, il, pj in [
		("En el pueblo de Lía hacía tanto calor que hasta los girasoles agachaban la cabeza.", "dry village with drooping sunflowers under a hot sun", []),
		("Lía miraba el cielo cada mañana con sus botas rojas puestas, por si acaso.", "Lia sitting on a fence looking at the sky", ["Lía"]),
		("Un día vio una nube pequeñita escondida detrás de la montaña.", "Lia pointing at a tiny cloud hiding behind a mountain", ["Lía", "Nimbo"]),
		("—¿Por qué no llueves? —preguntó Lía. —Me da miedo —susurró la nube—. ¿Y si mi agua no sirve para nada?", "Lia talking to the shy cloud", ["Nimbo", "Lía"]),
		("Lía le enseñó los girasoles tristes, el río seco y a los patos sin charcos.", "Lia showing the cloud the dry river and sad ducks", ["Lía", "Nimbo"]),
		("—Tu agua es justo lo que falta —le dijo—. Prueba con una gota, solo una.", "Lia holding out her hand under the cloud", ["Lía", "Nimbo"]),
		("La nube cerró los ojos, respiró hondo y dejó caer una gota. Plic.", "a single raindrop falling on Lia's glasses", ["Nimbo", "Lía"]),
		("Plic, plic, plic. Los girasoles levantaron la cabeza y los patos aplaudieron con las alas.", "rain over the fields, sunflowers rising, happy ducks", ["Nimbo"]),
		("Desde entonces, cuando hace calor, Lía se pone las botas rojas y saluda a su amiga del cielo.", "Lia jumping in puddles waving at the smiling cloud", ["Lía", "Nimbo"]),
	]]}


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	check("valida el bueno", el.validar_cuento(CUENTO) == [], str(el.validar_cuento(CUENTO)))
	malo = json.loads(json.dumps(CUENTO))
	malo["paginas"] = malo["paginas"][:3]
	malo["paginas"][0]["personajes"] = ["Pepe"]
	malo["personajes"][0]["descripcion"] = "a girl"
	e = el.validar_cuento(malo)
	check("rechaza pocas páginas, personaje inventado y descripción pobre", len(e) >= 3, str(e))

	llamadas = {"router": 0}

	def router(sistema, usuario, herramienta, validar, gasto, primero_superior=False, max_tokens=8000):
		llamadas["router"] += 1
		if llamadas["router"] == 2:
			assert "Un editor leyó" in usuario
		return json.loads(json.dumps(CUENTO)), "falso"
	llm.con_router = router
	llm.llamar_herramienta = lambda *a, **k: {"nota": 7, "problemas": ["la página 5 repite la 4"]}

	from PIL import Image
	hechos = {"dibujar": [], "editar": []}

	def dibujar(prompt, ancho, alto, semilla):
		hechos["dibujar"].append(prompt)
		return Image.new("RGB", (ancho, alto), (semilla * 47 % 255, semilla * 91 % 255, 180))

	def editar(ref, nombre, prompt, semilla):
		hechos["editar"].append((nombre, prompt))
		return Image.blend(ref.convert("RGB"), Image.new("RGB", ref.size, (semilla % 255, 120, 60)), 0.5)

	revisiones = {"n": 0}

	def revisar(img, pedido, ref):
		revisiones["n"] += 1
		return {"nota": 4, "problema": "Lía tiene el pelo liso"} if "pointing at a tiny cloud" in pedido and revisiones["n"] == 4 else {"nota": 9}

	def transcriptor(ruta, idioma):
		i = int(ruta.stem.split("_")[1])
		return {"texto": CUENTO["paginas"][i]["texto"]}

	pasos: list[str] = []
	with tempfile.TemporaryDirectory() as d:
		inf = el.crear("cuento de una nube que no quiere llover", {"Edad": "3-6 años"}, Path(d) / "cuento",
			{"dibujar": dibujar, "editar": editar, "revisar": revisar, "hablar": lambda t, v, i: tono(len(t.split()) / 2.6),
			"transcriptor": transcriptor, "musicar": None}, llm.Gasto(), avisar=lambda p, e, m: pasos.append(f"{p}:{m}"), autor="Daniel")
		check("reescribe mientras el editor no llega al objetivo", llamadas["router"] >= 2)
		check("una ficha por personaje (y la página sin personajes, de cero)", len(hechos["dibujar"]) == 3, str(len(hechos["dibujar"])))
		check("páginas con personaje salen de su ficha", len(hechos["editar"]) == 10 and all(n.endswith("personaje_0.png") or n.endswith("personaje_1.png") for n, _ in hechos["editar"]),
			str([n for n, _ in hechos["editar"]]))
		check("la página 4 sale de la ficha de Nimbo (primero en la lista)", any(n.endswith("personaje_1.png") and "Lia talking" in p for n, p in hechos["editar"]))
		check("el prompt pide mantener al personaje", all("keep exactly the same" in p for _, p in hechos["editar"]))
		check("repite la ilustración que suspende el revisor", sum(1 for _, p in hechos["editar"] if "pointing at a tiny cloud" in p) == 2)
		from pypdf import PdfReader
		pdf = PdfReader(str(inf["pdf"]))
		imp = PdfReader(str(inf["pdf_imprenta"]))
		check("PDF de pantalla: portadilla, créditos, dedicatoria, 9 páginas y fin", len(pdf.pages) == 13, str(len(pdf.pages)))
		w, h = float(imp.pages[0].mediabox.width), float(imp.pages[0].mediabox.height)
		check("imprenta 8,75 x 11,25 pulgadas (con sangrado)", abs(w - 630) < 0.5 and abs(h - 810) < 0.5, f"{w}x{h}")
		check("imprenta: al menos 24 páginas y pares", len(imp.pages) >= 24 and len(imp.pages) % 2 == 0, str(len(imp.pages)))
		texto = pdf.pages[4].extract_text()
		check("el texto del cuento está en el PDF", "botas rojas" in texto, texto[:120])
		fuentes = str(pdf.pages[5]["/Resources"]["/Font"])
		check("fuente Lora incrustada", "Lora" in json.dumps(str({k: v.get_object() for k, v in pdf.pages[5]["/Resources"]["/Font"].items()})), fuentes)
		with zipfile.ZipFile(inf["epub"]) as z:
			nombres = z.namelist()
			check("EPUB: mimetype primero y sin comprimir", nombres[0] == "mimetype" and z.getinfo("mimetype").compress_type == zipfile.ZIP_STORED)
			check("EPUB: 9 ilustraciones y portada", sum(1 for n in nombres if re.match(r"OEBPS/p\d\d\.jpg$", n)) == 9 and "OEBPS/portada.jpg" in nombres)
			check("EPUB: texto escapado", "&lt;" not in z.read("OEBPS/p03.xhtml").decode() and "—¿Por qué" in z.read("OEBPS/p03.xhtml").decode())
		check("portada de tienda 1600x2560", Image.open(inf["portada"]).size == (1600, 2560))
		cub = PdfReader(str(inf["cubierta_imprenta"]))
		ancho_esperado = (2 * 0.125 + 2 * 8.5 + len(imp.pages) * el.LOMO_POR_PAGINA_IN) * 72
		cw, ch = float(cub.pages[0].mediabox.width), float(cub.pages[0].mediabox.height)
		check("cubierta KDP: contraportada + lomo + portada con sangrado", len(cub.pages) == 1 and abs(cw - ancho_esperado) < 0.5 and abs(ch - 11.25 * 72) < 0.5,
			f"{cw}x{ch} (esperado {ancho_esperado:.1f})")
		check("audiolibro MP3", inf["audio"] and Path(inf["audio"]).stat().st_size > 10000)
		r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(inf["video"])], capture_output=True, text=True)
		check("vídeo-cuento 1920x1080", r.stdout.strip().startswith("1920,1080"), r.stdout)
		ficha = json.loads(Path(inf["ficha"]).read_text(encoding="utf-8"))
		check("ficha con autor, palabras clave y aviso de IA", ficha["autor"] == "Daniel" and len(ficha["palabras_clave"]) == 7 and ficha["hecho_con_ia"])
		## Cambios (7 dic): fuente -> texto de una página a mano y otra ilustración; se vuelve a montar (con narración).
		otro = Path(d) / "otro"
		c2 = el.cargar_fuente(inf["fuente"], otro / "trabajo")
		check("fuente del cuento con imágenes", c2["titulo"] == CUENTO["titulo"] and (otro / "trabajo" / "pagina_00.png").exists()
			and (otro / "trabajo" / "personaje_0.png").exists())
		c3, hecho = el.ajustar(c2, otro / "trabajo", {"textos": [{"i": 0, "texto": "Había una vez una nube nueva."}],
			"ilustracion": {"i": 1, "instruccion": "al atardecer"}}, {"dibujar": dibujar, "editar": editar}, llm.Gasto())
		check("ajustar: texto y otra ilustración", c3["paginas"][0]["texto"] == "Había una vez una nube nueva." and len(hecho) == 2, str(hecho))
		transcriptor_nuevo = lambda ruta, idioma: {"texto": c3["paginas"][int(ruta.stem.split("_")[1])]["texto"]}  # noqa: E731
		inf2 = el.montar(c3, otro / "trabajo", otro, {"hablar": lambda t, v, i: tono(len(t.split()) / 2.6), "transcriptor": transcriptor_nuevo, "musicar": None})
		check("cuento rehecho con el texto nuevo y narración", "Había una vez una nube nueva." in Path(inf2["texto"]).read_text(encoding="utf-8")
			and inf2.get("audio") is not None)
		import shutil
		for k in ("pdf", "pdf_imprenta", "portada", "epub", "cubierta_imprenta"):
			shutil.copy(inf[k], f"/tmp/claude-0/prueba_{Path(inf[k]).name}")
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
