"""Los encargos de libro, cuento y cómic por el trabajador, de punta a punta y sin IA, GPU ni servidor (7 dic).

Las recetas van con motores falsos y un Supabase de mentira que guarda lo que se sube. Comprueba que cada encargo se
completa con sus archivos (también la fuente para cambiarlo después) y que un cambio («ajuste») sobre lo entregado sale
como versión nueva. Lo escribí después de que un archivo del libro acabara subiéndose en el cuento (y lo habría roto).

	python3 pruebas/prueba_atender_creaciones.py
"""

import argparse
import json
import shutil
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
sys.path.insert(0, str(RAIZ / "pruebas"))

import trabajador as tr  # noqa: E402
from director import llm  # noqa: E402

fallos: list[str] = []


def check(nombre: str, ok: bool, extra: str = "") -> None:
	print(("  OK    " if ok else "  FALLO ") + nombre + (f"  ({extra})" if extra and not ok else ""))
	if not ok:
		fallos.append(nombre)


class SupaFalso:
	def __init__(self, almacen: Path) -> None:
		self.almacen = almacen
		self.rpcs: list[tuple[str, dict]] = []

	def rpc(self, funcion: str, **p):
		self.rpcs.append((funcion, p))
		return True

	def subir(self, ruta: str, archivo: Path, bucket: str = "juegos", cache_s: int = 0) -> str:
		destino = self.almacen / ruta
		destino.parent.mkdir(parents=True, exist_ok=True)
		shutil.copy(archivo, destino)
		return ruta

	def bajar(self, ruta: str, destino: Path, bucket: str = "juegos") -> Path:
		destino.parent.mkdir(parents=True, exist_ok=True)
		shutil.copy(self.almacen / ruta, destino)
		return destino

	def listar(self, prefijo: str, bucket: str = "juegos", limite: int = 200) -> list[dict]:
		d = self.almacen / prefijo
		return [{"name": f.name} for f in sorted(d.iterdir())] if d.exists() else []

	def completado(self) -> dict | None:
		for f, p in reversed(self.rpcs):
			if f in ("complete_game_job", "complete_change_job"):
				return {"funcion": f, **p}
			if f == "fail_job":
				return {"funcion": f, **p}
		return None


def main() -> int:
	from PIL import Image
	import prueba_comic as pc
	import prueba_libro as pl
	import prueba_obra as po
	from comic import estudio_comic as ec
	from libro import estudio_libro as el
	from libro import estudio_obra as eo
	from video import estudio_video as ev

	def dibujar(prompt, w, h, s):
		return Image.new("RGB", (w, h), (s * 37 % 200 + 40, 110, 170))

	def editar(ref, nombre, prompt, s, w=None, h=None):
		return ref.convert("RGB").resize((w or ref.width, h or ref.height))

	motores = {"dibujar": dibujar, "editar": editar, "hablar": lambda t, v, i: pl.tono(len(t.split()) / 2.6), "musicar": None,
		"transcriptor": lambda ruta, idioma: {"texto": ""}}
	## Nada de servidores: cliente de imágenes vacío y los motores de cada receta, los falsos.
	import arte.runpod
	arte.runpod.cliente = lambda *a, **k: None
	ev.motores_runpod = lambda *a, **k: dict(motores)
	el.motores_runpod = lambda *a, **k: dict(motores)
	ec.motores_runpod = lambda *a, **k: dict(motores)
	tr.EnVivo._subir = lambda self, archivo: str(archivo)
	tr.gpu_lista = lambda opciones: ""
	ev.MAX_WER_VOZ = 1.0
	opciones = argparse.Namespace(comfy="")

	def router(sistema, usuario, herramienta, validar, gasto, **k):
		n = herramienta["name"]
		if n == "cuento":
			return json.loads(json.dumps(pl.CUENTO)), "f"
		if n == "comic":
			return json.loads(json.dumps(pc.COMIC)), "f"
		if n == "plan":
			return dict(json.loads(json.dumps(po.RELATO)), extension="corto"), "f"
		if n == "capitulo":
			return {"texto": po.PARRAFO * 20}, "f"
		raise AssertionError(f"herramienta inesperada {n}")
	llm.con_router = router
	llm.llamar_herramienta = lambda *a, **k: {"nota": 9, "problemas": []}
	el.narrar = lambda c, carpeta, motores, avisar, trabajo, semilla: {}

	with tempfile.TemporaryDirectory() as t:
		sb = SupaFalso(Path(t) / "almacen")
		for modo, atender, entrevista, claves in (
			("obra", tr.atender_obra, {"largo": "Corto (3-6 capítulos)"}, ("pdf", "epub", "fuente", "capitulos_libro")),
			("libro", tr.atender_libro, {"edad": "3-6 años"}, ("pdf", "epub", "fuente", "cuento_json")),
			("comic", tr.atender_comic, {"largo": "Corto (4 páginas)"}, ("pdf", "cbz", "fuente", "guion_comic", "paginas_img"))):
			job = f"job-{modo}"
			trabajo = {"job_id": job, "user_id": "u1", "idea": f"una idea de {modo} para probar", "kind": "game",
				"detail": {"modo": modo, "entrevista": entrevista}}
			atender(sb, trabajo, opciones)
			r = sb.completado() or {}
			archivos = r.get("p_files") or {}
			check(f"{modo}: encargo completo con sus archivos", r.get("funcion") == "complete_game_job" and all(archivos.get(k) for k in claves),
				f"{r.get('funcion')} {r.get('p_error', '')} faltan {[k for k in claves if not archivos.get(k)]}")
			if r.get("funcion") != "complete_game_job":
				continue
			ajuste = {"obra": {"textos": [{"i": 0, "texto": "Texto nuevo del capítulo. " * 40}]},
				"libro": {"textos": [{"i": 0, "texto": "Una página nueva."}]},
				"comic": {"textos": [{"p": 0, "v": 2, "dialogos": ["¡Nuevo!"]}]}}[modo]
			cambio = {"job_id": f"{job}-2", "user_id": "u1", "idea": "x", "kind": "game", "project_id": f"p-{modo}", "project_files": archivos,
				"project_version": 1, "detail": {"modo": modo, "entrevista": entrevista, "cambio": "Cambios en la app", "ajuste": ajuste}}
			atender(sb, cambio, opciones)
			r2 = sb.completado() or {}
			check(f"{modo}: cambio en la app como versión 2", r2.get("funcion") == "complete_change_job" and r2.get("p_version") == 2
				and all((r2.get("p_files") or {}).get(k) for k in claves), f"{r2.get('funcion')} {r2.get('p_error', '')}")
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 1 if fallos else 0


if __name__ == "__main__":
	sys.exit(main())
