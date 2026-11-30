"""Herramientas nuevas del Agente Estudio (30 nov 2026), sin IA ni GPU:

- probar('recorrer') devuelve hojas de contacto y mirar amplia una zona a tamano real;
- retocar limpia el halo de una figura, la recorta y la reduce;
- diagnostico ejecuta una escena zz_ propia y devuelve lo que imprime (y los zz_ se borran al terminar);
- hito apunta en el diario y el resumen de la conversacion lo conserva;
- criticar es obligatorio antes de terminar y los problemas graves lo impiden;
- el experto (modelo grande) entra cuando se pide y luego vuelve el de siempre.

	python -m pruebas.prueba_estudio_ojos
"""

import io
import json
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from director import llm  # noqa: E402
from libre import agente  # noqa: E402
from pruebas.prueba_estudio_directo import BOT_GD, MAIN_GD, TSCN, ImagenFalsa  # noqa: E402

DIAG_GD = """extends Node


func _ready() -> void:
	for i: int in 3:
		print("PASO ", i, " estado=", i * 2)
	get_tree().quit()
"""
DIAG_TSCN = """[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://libre/zz_diag.gd" id="1"]

[node name="Diag" type="Node"]
script = ExtResource("1")
"""


def _uso(i: int, herramienta: str, **args) -> dict:
	return {"type": "tool_use", "id": f"u{i}", "name": herramienta, "input": args}


def main() -> int:
	fallos: list[str] = []

	def check(nombre: str, ok: bool, detalle: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + nombre + (f"  ({detalle})" if detalle and not ok else ""))
		if not ok:
			fallos.append(nombre)

	from PIL import Image
	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "juego"
		agente.preparar(p, "Ojos", "un juego de tocar")
		e = agente.Estudio(p, "un juego de tocar", "Ojos", 5.0, [], Path(t) / "estudio")
		e.cli_img = ImagenFalsa()
		for ruta, txt in (("res://libre/main.gd", MAIN_GD), ("res://libre/main.tscn", TSCN), ("res://libre/bot.gd", BOT_GD),
				("res://libre/zz_diag.gd", DIAG_GD), ("res://libre/zz_diag.tscn", DIAG_TSCN)):
			e.t_escribir(ruta, txt)
		## Fondo y una figura con halo granate alrededor (lo tipico de la IA de imagen).
		(p / "assets" / "libre").mkdir(parents=True, exist_ok=True)
		Image.new("RGB", (512, 896), (90, 150, 90)).save(p / "assets" / "libre" / "fondo.png")
		fig = Image.new("RGBA", (400, 400), (0, 0, 0, 0))
		from PIL import ImageDraw
		d = ImageDraw.Draw(fig)
		d.ellipse((40, 40, 360, 360), fill=(110, 30, 40, 255))  # halo
		d.rectangle((95, 80, 305, 330), fill=(240, 220, 60, 255))  # la figura (el halo asoma alrededor)
		fig.save(p / "assets" / "libre" / "heroe.png")

		r = e.t_probar("todo")
		imagenes = [x for x in r if x.get("type") == "image"]
		check("probar('todo') pasa limpio", bool(e.ultimo_todo) and all(e.ultimo_todo.values()), json.dumps(e.ultimo_todo))
		check("recorrer devuelve hojas de contacto", 1 <= len(imagenes) <= 3, f"{len(imagenes)} imagenes")
		foto = sorted((p / "build" / "libre_fotos").glob("*.png"))[0].name
		m = e.t_mirar(foto, 0.25, 0.25, 0.5, 0.3)
		check("mirar amplia una zona", isinstance(m, list) and any(x.get("type") == "image" for x in m), str(m)[:120])
		check("mirar rechaza una foto que no existe", isinstance(e.t_mirar("no_existe.png"), str))

		## Sin rembg (como en un equipo sin el): el metodo de respaldo por color. Con rembg el resultado depende del
		## modelo, y un disco liso tambien puede parecerle un objeto.
		sys.modules["rembg"] = None
		try:
			rt = e.t_retocar("heroe", "limpiar_fondo")
		finally:
			del sys.modules["rembg"]
		im = Image.open(p / "assets" / "libre" / "heroe.png").convert("RGBA")
		check("retocar limpia el halo", isinstance(rt, list) and im.getpixel((60, 200))[3] == 0 and im.getpixel((200, 200))[3] == 255,
			f"halo={im.getpixel((60, 200))} figura={im.getpixel((200, 200))}")
		e.t_retocar("heroe", "recortar")
		im = Image.open(p / "assets" / "libre" / "heroe.png")
		check("retocar recorta a la caja", max(im.size) <= 260, str(im.size))
		e.t_retocar("heroe", "reducir", lado=64)
		im = Image.open(p / "assets" / "libre" / "heroe.png")
		check("retocar reduce", max(im.size) == 64, str(im.size))

		dg = e.t_diagnostico("res://libre/zz_diag.tscn")
		check("diagnostico devuelve lo que imprime", "PASO 2 estado=4" in dg, dg[-200:])
		check("diagnostico solo acepta zz_ de libre", "tiene que ser" in e.t_diagnostico("res://libre/main.tscn"))

		e.t_hito("Lo jugable", "bucle de tocar con bot; falta el pulido")
		mensajes = [{"role": "user", "content": [{"type": "text", "text": "catalogo"}]}]
		for i in range(10):
			mensajes.append({"role": "assistant", "content": [_uso(i, "leer", ruta="res://libre/main.gd")]})
			mensajes.append({"role": "user", "content": [{"type": "tool_result", "tool_use_id": f"u{i}", "content": [{"type": "text", "text": "x" * 50}]}]})
		e._compactar(mensajes)
		resumen = " ".join(c.get("text", "") for c in mensajes[0]["content"])
		check("el resumen conserva el diario y los archivos", "Lo jugable" in resumen and "libre/main.gd" in resumen, resumen[:200])
		check("tras el resumen la conversacion alterna bien", mensajes[1]["role"] == "assistant" and len(mensajes) <= 10, str(len(mensajes)))

		## Critico: sin clave no es obligatorio; con clave (falsa) si, y un grave impide terminar.
		huella = {"metafora": "pradera", "navegacion": "una", "estructura": "contador", "estetica": "pintada", "mecanica": "tocar"}
		viejo_clave = llm.clave
		llm.clave = lambda: "falsa"
		respuestas = [{"nota": 5, "resumen": "flojo", "problemas": [{"pantalla": foto, "gravedad": "grave", "que": "texto cortado", "arreglo": "bajar letra"}]},
			{"nota": 8, "resumen": "bien", "problemas": [{"pantalla": foto, "gravedad": "leve", "que": "detalle", "arreglo": "-"}]}]
		agente._criticar_llamada = lambda fotos, contexto, gasto: respuestas.pop(0)
		try:
			check("sin critica no se puede terminar", "criticar" in e.t_terminar("r", huella))
			e.t_criticar()
			check("con un grave no se puede terminar", "graves" in e.t_terminar("r", huella))
			txt = e.t_criticar()
			check("la segunda critica limpia deja terminar", "8/10" in txt and "Apuntado" not in e.t_terminar("r", huella) and e.fin is not None)
			check("los zz_ se borran al terminar", not list((p / "libre").glob("zz_*")))
		finally:
			llm.clave = viejo_clave

		## Experto: entra unos turnos y luego vuelve el modelo de siempre.
		e2 = agente.Estudio(p, "idea", "t", 5.0, [], Path(t) / "e2")
		modelos: list = []

		def llamar(mensajes, gasto, modelo=None):
			modelos.append(modelo)
			if len(modelos) == 1:
				return {"content": [{"type": "text", "text": "pruebo"}, _uso(1, "hito", nombre="h", resumen="r")], "stop_reason": "tool_use"}
			return {"content": [_uso(len(modelos), "hito", nombre="h", resumen="r")], "stop_reason": "tool_use"}
		agente._llamar = llamar
		e2._llamar_experto("prueba")
		e2.max_turnos = agente.TURNOS_EXPERTO + 2
		e2.ejecutar()
		check("el experto lleva sus turnos y luego vuelve el de siempre",
			modelos[:agente.TURNOS_EXPERTO] == [agente.MODELO_EXPERTO] * agente.TURNOS_EXPERTO and modelos[-1] is None, str(modelos))

	print("FALLOS:\n- " + "\n- ".join(fallos) if fallos else "TODO BIEN")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
