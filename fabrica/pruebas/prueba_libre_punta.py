"""Juego libre de punta a punta (8 dic 2026), sin IA, sin GPU y sin Godot.

1 - Arte en tanda: encargar_arte pinta varias piezas en paralelo (una como variacion de otra de la misma tanda),
    avisa con una hoja de contactos y terminar espera a que acabe.
2 - Lo que necesita publicar y promocionar un juego libre: diseno.json (diseno_libre), la violencia declarada,
    el resumen para los guiones de redes y la ficha de Google Play hecha con las fotos de recorrer.

	python -m pruebas.prueba_libre_punta
"""

import io
import json
import sys
import tempfile
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

import cadena  # noqa: E402
from libre import agente  # noqa: E402

fallos: list[str] = []


def comprobar(nombre: str, ok: bool) -> None:
	print(("OK   " if ok else "FALLO") + " " + nombre)
	if not ok:
		fallos.append(nombre)


class ImagenLenta:
	"""Pinta en 0,3 s (para ver que va en paralelo) y apunta cuantas a la vez."""
	def __init__(self) -> None:
		import threading
		self.a_la_vez = 0
		self.maximo = 0
		self.cerrojo = threading.Lock()
		self.subidas: dict = {}

	def subir_imagen(self, nombre, contenido):
		self.subidas[nombre] = contenido
		return nombre

	def generar(self, flujo, valores):
		from PIL import Image
		with self.cerrojo:
			self.a_la_vez += 1
			self.maximo = max(self.maximo, self.a_la_vez)
		time.sleep(0.3)
		with self.cerrojo:
			self.a_la_vez -= 1
		b = io.BytesIO()
		Image.new("RGB", (int(valores.get("ANCHO", 512)), int(valores.get("ALTO", 512))), (90, 150, 90)).save(b, "PNG")
		return [b.getvalue()]


def arte_en_tanda() -> None:
	eventos: list[dict] = []
	cadena.oyentes.append(eventos.append)
	try:
		with tempfile.TemporaryDirectory() as t:
			p = Path(t) / "juego"
			agente.preparar(p, "Mi juego", "un juego de prueba")
			e = agente.Estudio(p, "un juego de prueba", "Mi juego", 5.0, [], Path(t) / "estudio",
				subir=lambda local, nombre: f"u/j/{nombre}")
			cli = ImagenLenta()
			e.cli_img = cli
			t0 = time.time()
			r = e.t_encargar_arte([{"id": "heroe", "prompt": "a hero"}, {"id": "zombi", "prompt": "a zombie"},
				{"id": "fondo", "prompt": "a road", "ancho": 512, "alto": 896}, {"id": "heroe_corre", "prompt": "running", "referencia": "heroe"}],
				estilo="painterly")
			comprobar("encargar_arte vuelve al momento (no espera a la GPU)", time.time() - t0 < 0.25 and "Encargadas 4" in r)
			comprobar("terminar no deja entregar con arte a medio pintar", "queda arte" in e.t_terminar("r", {"metafora": "x"}))
			e._esperar_arte(30)
			comprobar("las piezas se pintan a la vez", cli.maximo >= 2)
			comprobar("las 4 piezas estan en assets/libre", all((p / "assets" / "libre" / f"{n}.png").exists()
				for n in ("heroe", "zombi", "fondo", "heroe_corre")))
			comprobar("la variacion parte de la pieza de la misma tanda", "heroe_ref.png" in cli.subidas)
			aviso = e._aviso_arte()
			comprobar("aviso con texto y una sola hoja de contactos", len(aviso) == 2 and aviso[0]["type"] == "text"
				and "ARTE LISTO" in aviso[0]["text"] and aviso[1]["type"] == "image")
			comprobar("cada pieza no se avisa dos veces", e._aviso_arte() == [])
			comprobar("la app ve cada pieza con su foto", sum(1 for x in eventos if x.get("paso") == "arte" and x.get("foto")) == 4)
			comprobar("el estilo queda fijado", e.estilo_arte == "painterly")
			comprobar("encargar_arte esta entre las herramientas del juego", any(h["name"] == "encargar_arte" for h in agente.HERRAMIENTAS))
	finally:
		cadena.oyentes.remove(eventos.append)


def medidor_de_jugo() -> None:
	quieto = {"animados": 0, "particulas": 0, "fondo_mueve": False, "mueven": 0, "efectos": {}, "sonidos": ["click"], "musica": False}
	vivo = {"animados": 3, "particulas": 2, "fondo_mueve": True, "mueven": 9, "efectos": {"shake": 4, "flash": 9, "burst": 3},
		"sonidos": ["disparo", "golpe", "coin", "powerup"], "musica": True}
	comprobar("una imagen fija no pasa el medidor", len(agente.faltas_jugo(quieto)) >= 5)
	comprobar("un juego con vida pasa el medidor", agente.faltas_jugo(vivo) == [])
	comprobar("la prueba rapida exige menos (sin animar ni musica)", agente.faltas_jugo({**vivo, "animados": 0, "musica": False}, True) == [])
	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "juego"
		agente.preparar(p, "Mi juego", "x")
		e = agente.Estudio(p, "x", "Mi juego", 5.0, [], Path(t) / "estudio")
		e.ultimo_todo = {k: True for k in e.pruebas_necesarias}
		e.jugo = quieto
		r1 = e.t_terminar("r", {"metafora": "x"})
		r2 = e.t_terminar("r", {"metafora": "x"})
		comprobar("terminar rechaza un juego sin vida y dice que falta", "sin vida" in r1 and "animar" in r1 and "sin vida" in r2)
		e.jugo = vivo
		comprobar("con vida, el medidor ya no frena terminar", "sin vida" not in e.t_terminar("r", {"metafora": "x"}))
	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "juego"
		agente.preparar(p, "Mi juego", "x")
		e = agente.Estudio(p, "x", "Mi juego", 0.0, [], Path(t) / "estudio")
		e.max_turnos = 0
		e.ultimo_todo = {k: True for k in e.pruebas_necesarias}
		e.t_probar = lambda que: e.ultimo_todo
		e.cambio = "un cambio"
		comprobar("sin presupuesto y con todo limpio, el cambio se entrega igual", e.ejecutar().get("ok") is True)
		comprobar("sonidos esta entre las herramientas", any(h["name"] == "sonidos" for h in agente.HERRAMIENTAS))


def publicar_y_promocionar() -> None:
	import trabajador
	from marketing import guion
	from play import cuestionarios, publicador
	from PIL import Image
	inf = {"resumen": "Lidera un ejercito de robots por una carretera lunar.", "tienda": {"lema": "¡Suma robots y arrasa!",
		"titulares": ["Elige puerta", "Rompe cajas", "Jefe final"]},
		"ficha": {"genero": "runner de hordas", "protagonista": "Capitana Vega", "enemigos": ["zombi espacial"],
			"coleccionable": "robots", "violencia": "fantasia", "infantil": False, "titulo_en": "Moon Horde", "lema_en": "Add robots, smash zombies!"}}
	d = trabajador.diseno_libre("Horda Lunar", inf, {"publico": "adolescentes y adultos"})
	comprobar("diseno libre marcado y con los campos que leen publicar y redes", d["libre"] and d["titulo"] == "Horda Lunar"
		and d["heroe"]["nombre"] == "Capitana Vega" and d["coleccionable"]["nombre_plural"] == "robots" and d["publico"] == "general")
	comprobar("juego para ninos si la entrevista lo dice", trabajador.diseno_libre("X", {}, {"publico": "niños de 6 años"})["publico"] == "infantil")
	comprobar("violencia la que declara el estudio", cuestionarios.violencia(d) == "fantasia"
		and cuestionarios.violencia({**d, "violencia": "no"}) == "no")
	res = json.loads(guion.resumen_juego(d))
	comprobar("los guiones de redes cuentan el juego libre", res["genero"] == "runner de hordas" and "robots" in res["de_que_va"])
	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "juego"
		(p / "fabrica").mkdir(parents=True)
		(p / "build" / "libre_fotos").mkdir(parents=True)
		(p / "fabrica" / "diseno.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
		for i, c in enumerate([(200, 60, 60), (60, 200, 60), (60, 60, 200), (200, 200, 60)]):
			from PIL import ImageDraw
			im = Image.new("RGB", (720, 1280), c)
			dib = ImageDraw.Draw(im)
			for k in range(0, 1280, 160):
				dib.rectangle((40, k, 680, k + 80), fill=(255 - c[0], 255 - c[1], 255 - c[2]))
			im.save(p / "build" / "libre_fotos" / f"{i + 1:02d}_pantalla.png")
		Image.new("RGBA", (300, 300), (250, 120, 30, 255)).save(p / "icon.png")
		f = publicador.ficha_libre(p, d)
		c = Path(f["carpeta"])
		textos = json.loads((c / "textos.json").read_text(encoding="utf-8"))
		comprobar("ficha sin problemas", not f["problemas"])
		comprobar("ficha con textos en espanol e ingles", textos["es"]["corta"].startswith("¡Suma") and textos["en"]["titulo"] == "Moon Horde")
		comprobar("ficha con icono 512, destacado 1024x500 y capturas PNG", Image.open(c / "icono_512.png").size == (512, 512)
			and Image.open(c / "destacado_1024x500.png").size == (1024, 500) and len(list((c / "capturas").glob("*.png"))) >= 2
			and len(list((c / "capturas_en").glob("*.png"))) >= 2)


def main() -> int:
	arte_en_tanda()
	medidor_de_jugo()
	publicar_y_promocionar()
	print("FALLOS:\n- " + "\n- ".join(fallos) if fallos else "TODO BIEN")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
