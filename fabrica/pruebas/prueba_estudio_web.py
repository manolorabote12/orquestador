"""Receta «web» del Agente Estudio, sin IA ni GPU (guion de llamadas falso):

- escribe una web que se sale por un lado y con un recurso roto: probar lo ve y terminar se niega;
- la arregla (con una imagen de dibujar enlazada como ../assets/libre/): probar sale limpio, con capturas de movil y
  escritorio por tramos, y terminar entrega;
- publicar deja la web lista para subir con las rutas de las imagenes cambiadas;
- no se puede escribir fuera de libre/ ni con extensiones de juego.

	python -m pruebas.prueba_estudio_web
"""

import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from libre import agente  # noqa: E402
from pruebas.prueba_estudio_directo import ImagenFalsa  # noqa: E402
from web import estudio_web  # noqa: E402

MALA = """<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Panaderia Lua</title><link rel="stylesheet" href="styles.css"></head>
<body><div style="width:900px">Demasiado ancho</div><img src="../assets/libre/no_existe.png" alt="pan"></body></html>"""

BUENA = """<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Panaderia Lua · Pan de masa madre en Vigo</title><meta name="description" content="Pan de masa madre hecho cada manana.">
<link rel="stylesheet" href="styles.css"></head>
<body><header><h1>Panaderia Lua</h1><p>Pan de masa madre, cada manana.</p><a class="boton" href="contacto.html">Escribenos</a></header>
<main><img src="../assets/libre/portada.png" alt="Hogazas recien hechas" width="800" height="500">
""" + "".join(f"<section><h2>Bloque {i}</h2><p>Texto de prueba con letra grande y comoda para leer en el movil.</p></section>" for i in range(12)) + """
</main><footer><a class="boton" href="contacto.html">Escribenos</a></footer></body></html>"""

CONTACTO = """<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Contacto · Panaderia Lua</title><link rel="stylesheet" href="styles.css"></head>
<body><main><h1>Contacto</h1><p>Escribenos y te lo contamos.</p><a class="boton" href="index.html">Volver</a></main></body></html>"""

CSS = """body{font:18px/1.6 Georgia,serif;margin:0;padding:24px;background:#f6efe3;color:#2b1d12}
img{max-width:100%;height:auto;display:block}
.boton{display:inline-block;padding:14px 22px;min-height:48px;box-sizing:border-box;background:#7a3b12;color:#fff;border-radius:8px}
section{padding:40px 0}"""


def _uso(i: int, herramienta: str, **args) -> dict:
	return {"type": "tool_use", "id": f"w{i}", "name": herramienta, "input": args}


GUION = [
	[_uso(1, "escribir", ruta="res://libre/index.html", contenido=MALA), _uso(2, "escribir", ruta="res://libre/styles.css", contenido=CSS)],
	[_uso(3, "probar", que="todo")],
	[_uso(4, "terminar", resumen="web", huella={"estilo": "x"})],
	[_uso(5, "escribir", ruta="res://libre/juego.gd", contenido="extends Node")],
	[_uso(6, "dibujar", id="portada", prompt="hogazas de pan sobre madera", ancho=800, alto=500)],
	[_uso(7, "escribir", ruta="res://libre/index.html", contenido=BUENA), _uso(8, "escribir", ruta="res://libre/contacto.html", contenido=CONTACTO)],
	[_uso(9, "probar", que="todo")],
	[_uso(10, "terminar", titulo="Panaderia Lua", resumen="Web de la panaderia", huella={"estilo": "artesano", "paleta": "harina y tostado"})],
]


def main() -> int:
	fallos: list[str] = []

	def check(nombre: str, ok: bool, detalle: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + nombre + (f"  ({detalle})" if detalle and not ok else ""))
		if not ok:
			fallos.append(nombre)

	turno = {"n": 0}
	resultados: list = []

	def llamar(mensajes, gasto, modelo=None, sistema=None, herramientas=None):
		check("usa el sistema y las herramientas de webs", sistema is estudio_web.SISTEMA_WEB and herramientas is estudio_web.HERRAMIENTAS_WEB)
		if len(mensajes) > 1 and isinstance(mensajes[-1]["content"], list):
			resultados.append(mensajes[-1]["content"])
		r = GUION[min(turno["n"], len(GUION) - 1)]
		turno["n"] += 1
		return {"content": r, "stop_reason": "tool_use"}

	agente._llamar = llamar
	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "web"
		estudio_web.preparar(p)
		e = estudio_web.EstudioWeb(p, "web para mi panaderia de masa madre en Vigo", "Panaderia Lua", 3.0, Path(t) / "inf")
		e.cli_img = ImagenFalsa()
		inf = e.ejecutar()

		def texto(i: int) -> str:
			return " ".join(b.get("text", "") for r in resultados[i] for c in [r.get("content")] for b in (c if isinstance(c, list) else [{"text": str(c)}]) if isinstance(b, dict))

		t_prueba1 = texto(1)
		check("probar ve el scroll horizontal", "se sale por un lado" in t_prueba1, t_prueba1[:300])
		check("probar ve el recurso roto", "recurso roto" in t_prueba1 and "no_existe" in t_prueba1)
		check("terminar se niega con la web mal", "Todavia no" in texto(2), texto(2)[:200])
		check("no deja escribir .gd", "solo se escribe" in texto(3), texto(3)[:200])
		t_prueba2 = texto(6)
		check("probar limpio con la web arreglada", "== web: BIEN" in t_prueba2, t_prueba2[:600])
		fotos = sorted(f.name for f in (p / "build" / "libre_fotos").glob("*.png"))
		check("capturas por tramos en movil y escritorio", "movil_index_4.png" in fotos and "escritorio_contacto_1.png" in fotos
			and "movil_index_5.png" not in fotos, str(fotos))
		hojas = [b for r in resultados[6] for b in (r.get("content") or []) if isinstance(b, dict) and b.get("type") == "image"]
		check("devuelve hojas de contacto", len(hojas) >= 2, str(len(hojas)))
		mir = e.t_mirar(fotos[0], 0, 0, 0.5, 0.5)
		check("mirar amplia un tramo", isinstance(mir, list) and any(b.get("type") == "image" for b in mir))
		check("entrega", inf["ok"] and inf.get("titulo") == "Panaderia Lua", str(inf)[:300])
		dest = estudio_web.publicar(p)
		html = (dest / "index.html").read_text(encoding="utf-8")
		check("publicar cambia las rutas de imagenes", 'src="assets/libre/portada.png"' in html and "../assets/" not in html)
		check("publicar copia las imagenes", (dest / "assets" / "libre" / "portada.png").exists())
	print("TODO BIEN" if not fallos else f"FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
