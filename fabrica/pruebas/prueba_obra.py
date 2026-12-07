"""Prueba de la receta «libro» (5 dic) sin IA ni GPU: un relato, un libro de recetas con ilustraciones y un poemario,
con planes y textos fijos. Comprueba el PDF 6 x 9, el índice, la cubierta con lomo, el EPUB y las marcas del texto.

	python3 pruebas/prueba_obra.py [carpeta_para_ver_los_pdf]
"""

import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from PIL import Image  # noqa: E402

from director import llm  # noqa: E402
from libro import estudio_obra as eo  # noqa: E402

PARRAFO = ("La niebla subía por el acantilado como un animal cansado y Marta la miraba desde la ventana del faro, con la taza "
	"de café enfriándose entre las manos. Había aprendido a leer el mar igual que otros leen un periódico: las olas largas "
	"anunciaban viento del norte, las cortas y nerviosas traían tormenta. —Esta noche no viene nadie —dijo en voz alta, "
	"aunque sabía que estaba sola. ")

RELATO = {"titulo": "La farera de la niebla", "tipo": "relato", "publico": "adultos", "tono": "íntimo", "idioma": "es", "ilustraciones": False,
	"dedicatoria": "A los que esperan una luz.", "portada": "a lonely lighthouse in thick fog at dusk", "estilo_visual": "moody oil painting",
	"sinopsis": "Una farera solitaria recibe una noche una visita que no esperaba.\nNada volverá a ser igual en la isla.",
	"palabras_clave": ["faro", "niebla", "isla"],
	"capitulos": [{"titulo": "La niebla", "resumen": "Marta vive sola en el faro y la niebla sube."},
		{"titulo": "La barca", "resumen": "Una barca aparece sin nadie dentro."}, {"titulo": "La luz", "resumen": "Marta decide encender la luz otra vez."}]}

RECETAS = {"titulo": "Pan de casa", "subtitulo": "Recetas de masa madre para principiantes", "tipo": "recetas", "publico": "todos", "tono": "cercano",
	"idioma": "es", "ilustraciones": True, "portada": "rustic sourdough bread on a table", "estilo_visual": "warm food photography",
	"sinopsis": "Todo lo que necesitas para hacer pan de verdad en casa.", "palabras_clave": ["pan", "masa madre"],
	"capitulos": [{"titulo": "Hogaza básica", "resumen": "La receta de siempre.", "ilustracion": "a round sourdough loaf, crusty, flour dusted"},
		{"titulo": "Pan de centeno", "resumen": "Más denso y sabroso.", "ilustracion": "dark rye bread sliced on a board"},
		{"titulo": "Focaccia", "resumen": "Con aceite y romero.", "ilustracion": "focaccia with rosemary and olive oil"}]}

RECETA_TXT = ("Una hogaza sencilla para empezar.\n\n## Ingredientes\n- 500 g de harina de trigo\n- 350 g de agua\n- 100 g de masa madre\n- 10 g de sal\n\n"
	"## Preparación\n1. Mezcla la harina y el agua y deja reposar una hora.\n2. Añade la masa madre y la sal.\n3. Pliega cada media hora durante tres horas.\n"
	"4. Forma la hogaza y fermenta en frío toda la noche.\n5. Hornea a 240 grados con vapor.\n\n" + PARRAFO * 2)

POEMAS = {"titulo": "Sal y viento", "tipo": "poesía", "publico": "adultos", "tono": "lírico", "idioma": "es", "ilustraciones": False,
	"portada": "waves under the moon", "estilo_visual": "ink wash", "sinopsis": "Poemas del mar.", "palabras_clave": ["mar"],
	"capitulos": [{"titulo": "Marea", "resumen": "La marea sube."}, {"titulo": "Gaviotas", "resumen": "Las gaviotas gritan."},
		{"titulo": "Orilla", "resumen": "La orilla guarda huellas."}]}
POEMA = "Sube la marea despacio\ncomo quien vuelve a casa\n\ny deja en la arena\nlo que el mar no se traga"


def main() -> int:
	fallos = []
	ver = Path(sys.argv[1]) if len(sys.argv) > 1 else None
	largo = {**RELATO, "capitulos": [dict(c, resumen=c["resumen"] + " Lo cuenta con calma, con detalles del faro, del mar y de lo que siente.") for c in RELATO["capitulos"]]}
	if eo.validar_plan(largo, "corto"):
		fallos.append(f"plan válido rechazado: {eo.validar_plan(largo, 'corto')}")
	if not eo.validar_plan({**RELATO, "capitulos": RELATO["capitulos"][:1]}, "corto"):
		fallos.append("un plan de 1 capítulo no debería valer")
	if eo.extension({"largo": "Novela corta (larga)"}) != "largo" or eo.extension({}) != "medio":
		fallos.append("extension mal")
	b = eo.bloques(RECETA_TXT, False)
	tipos = [t for t, _ in b]
	if tipos.count("ul") != 4 or tipos.count("ol") != 5 or tipos.count("h") != 2:
		fallos.append(f"marcas mal leídas: {tipos}")
	if eo.bloques(POEMA, True) != [("verso", "Sube la marea despacio\ncomo quien vuelve a casa"), ("verso", "y deja en la arena\nlo que el mar no se traga")]:
		fallos.append(f"estrofas mal: {eo.bloques(POEMA, True)}")

	def dibujar(prompt, w, h, s):
		if "no text" not in prompt.lower():
			fallos.append("prompt sin «no text»")
		return Image.new("RGB", (w, h), (90 + s % 120, 70, 50))

	with tempfile.TemporaryDirectory() as d:
		d = Path(d)
		for nombre, plan, textos in (("relato", RELATO, [PARRAFO * 30] * 3), ("recetas", RECETAS, [RECETA_TXT] * 3), ("poemas", POEMAS, [POEMA] * 3)):
			r = eo.crear("prueba", {}, d / nombre, {"dibujar": dibujar}, llm.Gasto(), plan=dict(plan, extension="corto"), textos=textos, autor="Daniel")
			for k in ("pdf", "cubierta_imprenta", "epub", "portada"):
				if not Path(r[k]).exists() or Path(r[k]).stat().st_size < 1000:
					fallos.append(f"{nombre}: falta {k}")
			from pypdf import PdfReader
			pdf = PdfReader(str(r["pdf"]))
			w, h = float(pdf.pages[0].mediabox.width), float(pdf.pages[0].mediabox.height)
			if (round(w), round(h)) != (432, 648):
				fallos.append(f"{nombre}: página {w}x{h}, no 6x9")
			todo = "\n".join(pg.extract_text() or "" for pg in pdf.pages)
			if "Índice" not in todo or plan["capitulos"][2]["titulo"] not in todo:
				fallos.append(f"{nombre}: sin índice o sin capítulos")
			if nombre == "relato" and r["paginas"] < 20:
				fallos.append(f"relato con solo {r['paginas']} páginas")
			with zipfile.ZipFile(r["epub"]) as z:
				nombres = z.namelist()
				if z.read("mimetype") != b"application/epub+zip" or "OEBPS/cap02.xhtml" not in nombres:
					fallos.append(f"{nombre}: EPUB mal formado")
				if nombre == "recetas":
					cap = z.read("OEBPS/cap00.xhtml").decode()
					if "<ul>" not in cap or "<ol>" not in cap or "<h2>Ingredientes</h2>" not in cap or "c00.jpg" not in nombres[-3] + "".join(nombres):
						fallos.append("recetas: el EPUB no lleva listas, subtítulos o ilustración")
			cub = PdfReader(str(r["cubierta_imprenta"])).pages[0].mediabox
			esperado = (0.125 * 2 + 6 * 2 + r["paginas"] * (eo.LOMO_COLOR if plan.get("ilustraciones") else eo.LOMO_BN)) * 72
			if abs(float(cub.width) - esperado) > 1.5:
				fallos.append(f"{nombre}: cubierta de {float(cub.width)} pt, esperaba {esperado:.1f}")
			if ver:
				ver.mkdir(parents=True, exist_ok=True)
				for k in ("pdf", "cubierta_imprenta", "epub"):
					(ver / f"{nombre}_{Path(r[k]).name}").write_bytes(Path(r[k]).read_bytes())
		## Cambios (7 dic): fuente guardada -> editar un capítulo a mano, otra portada y volver a maquetar.
		r = eo.crear("prueba", {}, d / "base", {"dibujar": dibujar}, llm.Gasto(), plan=dict(RELATO, extension="corto"), textos=[PARRAFO * 30] * 3)
		p2, t2 = eo.cargar_fuente(r["fuente"], d / "otra" / "trabajo")
		if len(t2) != 3 or p2["titulo"] != RELATO["titulo"] or not (d / "otra" / "trabajo" / "portada.png").exists():
			fallos.append("la fuente no guarda plan, textos o portada")
		p3, t3, hecho = eo.ajustar(p2, t2, d / "otra" / "trabajo", {"textos": [{"i": 1, "titulo": "Capítulo nuevo", "texto": "Texto cambiado a mano. " * 200}],
			"datos": {"titulo": "Otro título"}, "portada": {"instruccion": "más oscura"}}, {"dibujar": dibujar}, llm.Gasto())
		if t3[1].split(".")[0] != "Texto cambiado a mano" or p3["capitulos"][1]["titulo"] != "Capítulo nuevo" or p3["titulo"] != "Otro título" or len(hecho) != 3:
			fallos.append(f"ajustar no aplicó los cambios: {hecho}")
		r2 = eo.montar(p3, t3, d / "otra" / "trabajo", d / "otra")
		if "Capítulo nuevo" not in Path(r2["texto"]).read_text(encoding="utf-8"):
			fallos.append("el libro rehecho no lleva el capítulo editado")
		## Libros de antes de guardar la fuente: del texto completo y los títulos.
		txt = Path(r["texto"]).read_text(encoding="utf-8")
		p4, t4 = eo.fuente_de_texto(txt, [c["titulo"] for c in RELATO["capitulos"]], {"titulo": RELATO["titulo"]})
		if len(t4) != 3 or t4[0].strip()[:40] != (PARRAFO * 30).strip()[:40]:
			fallos.append("no se reconstruye un libro viejo desde su texto")
	print("\n".join(fallos) or "TODO BIEN")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
