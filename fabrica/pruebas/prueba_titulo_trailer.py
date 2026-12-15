"""15 dic: el título de la ficha es el que se ve en el juego, y el tráiler arranca con el protagonista real y el nombre.

	python pruebas/prueba_titulo_trailer.py   (sin IA ni GPU)"""

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from PIL import Image, ImageDraw  # noqa: E402

from libre import titulo  # noqa: E402
from play import trailer  # noqa: E402


def main() -> int:
	with tempfile.TemporaryDirectory() as td:
		p = Path(td)
		(p / "escenas").mkdir()
		(p / "addons" / "orqkit").mkdir(parents=True)
		## Gata Ramen: la ficha decía una cosa y la pantalla de inicio otra (con salto de línea en el rótulo).
		(p / "escenas" / "menu.tscn").write_text('[node name="Menu" type="Control"]\n[node name="Titulo" type="Label" parent="."]\n'
			'text = "Ramen de\nMedianoche"\n[node name="Jugar" type="Button" parent="."]\ntext = "Jugar"\n', encoding="utf-8")
		(p / "addons" / "orqkit" / "x.tscn").write_text('[node name="Title"]\ntext = "OrqKit"\n', encoding="utf-8")
		(p / "juego.gd").write_text('extends Node\nfunc _ready():\n\t$Puntos.text = "0"\n', encoding="utf-8")
		assert titulo.candidatos(p) == ["Ramen de Medianoche"], titulo.candidatos(p)
		assert titulo.elegir(p, "Gata Ramen: Turno de Noche") == "Ramen de Medianoche"
		assert titulo.elegir(p, "RAMEN DE MEDIANOCHE") == "RAMEN DE MEDIANOCHE"
		vacio = p / "vacio"
		vacio.mkdir()
		assert titulo.elegir(vacio, "Mi título") == "Mi título"
		## Variable con el nombre en un script.
		(p / "datos.gd").write_text('const TITULO := "Ramen de Medianoche"\n', encoding="utf-8")
		assert titulo.en_pantalla(p) == "Ramen de Medianoche"

		## Tráiler: el protagonista (el de la ficha, o el que más animaciones tiene) entra y aparece el título.
		anim = p / "assets" / "libre" / "anim"
		anim.mkdir(parents=True)
		hoja = Image.new("RGBA", (1024, 256), (0, 0, 0, 0))
		d = ImageDraw.Draw(hoja)
		for k in range(4):
			d.ellipse((k * 256 + 70, 60, k * 256 + 190, 230), fill=(230, 120, 40, 255))
		for n in ("gata_idle", "gata_run", "gata_hurt"):
			hoja.save(anim / f"{n}.png")
		flaco = Image.new("RGBA", (512, 256), (0, 0, 0, 0))
		for k in range(2):
			ImageDraw.Draw(flaco).rectangle((k * 256 + 110, 40, k * 256 + 150, 240), fill=(90, 90, 200, 255))
		flaco.save(anim / "cliente_idle.png")
		assert len(trailer._protagonista(p, "")) == 4
		assert trailer._protagonista(p, "un cliente con prisa")[0].size[0] <= 45
		fondo = Image.new("RGB", (1080, 1920), (30, 60, 50))
		out = trailer._componer_inicio([fondo] * 32, p, "Ramen de Medianoche", 1080, 1920, 16, p / "inicio", "la gata")
		fotos = sorted(out.glob("c*.jpg"))
		assert len(fotos) == 32
		ultima = Image.open(fotos[-1]).convert("RGB")
		## El sprite naranja está en el centro, y el título (claro) abajo.
		assert ultima.getpixel((540, int(1920 * 0.80) - 80))[0] > 180, ultima.getpixel((540, int(1920 * 0.80) - 80))
		assert ultima.crop((100, int(1920 * 0.83), 330, int(1920 * 0.83) + 110)).convert("L").getextrema()[1] > 200
		## Al principio el título aún no se ve.
		primera = Image.open(fotos[0]).convert("RGB")
		assert primera.crop((100, int(1920 * 0.83), 330, int(1920 * 0.83) + 110)).convert("L").getextrema()[1] < 120
		## Sin animaciones: solo el fondo y el título (no falla).
		sin = p / "sin"
		sin.mkdir()
		trailer._componer_inicio([fondo] * 4, sin, "X", 1080, 1920, 16, p / "inicio2")
	print("TODO BIEN")
	return 0


if __name__ == "__main__":
	sys.exit(main())
