"""Versión de PC en la fábrica sin Godot: un «Godot» falso que crea los ejecutables y un servidor falso.
Comprueba que se preparan los preajustes de escritorio, que salen los tres .zip (Windows, Linux y navegador) con su
contenido, que el de Linux es ejecutable, que se guarda con complete_pc_job y que si falla una exportación se
devuelven las tuercas.

	python -m pruebas.prueba_pc
"""

import argparse
import json
import stat
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

import cadena  # noqa: E402
import trabajador  # noqa: E402

PROYECTO = """; Engine configuration file.
config_version=5

[application]

config/name="Bigotes"
run/main_scene="res://kit/main.tscn"

[display]

window/size/viewport_width=1080
window/size/viewport_height=1920
"""
PRESETS = """[preset.0]

name="Android"
platform="Android"
runnable=true
include_filter="*.json, *.txt"
exclude_filter="qa/*"
export_path=""

[preset.0.options]

[preset.1]

name="Web"
platform="Web"
runnable=true
include_filter="*.json, *.txt"
exclude_filter="qa/*"
export_path=""

[preset.1.options]
"""


class SbFalso:
	def __init__(self, zip_proyecto: Path) -> None:
		self.zip = zip_proyecto
		self.subidos: dict[str, Path] = {}
		self.rpcs: list[tuple[str, dict]] = []
		self.url = "https://x.supabase.co"

	def bajar(self, ruta: str, destino: Path, bucket: str = "juegos") -> Path:
		destino.write_bytes(self.zip.read_bytes())
		return destino

	def subir(self, ruta: str, archivo: Path, bucket: str = "juegos", cache_s: int = 0) -> str:
		copia = Path(tempfile.mkdtemp()) / archivo.name
		copia.write_bytes(archivo.read_bytes())
		self.subidos[ruta] = copia
		return ruta

	def rpc(self, funcion: str, **params: object) -> object:
		self.rpcs.append((funcion, params))
		return True


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	llamadas: list[tuple] = []
	romper = {"preset": None}

	def godot_falso(proyecto: Path, *args: str, timeout: int = 1800, **k) -> subprocess.CompletedProcess:
		llamadas.append(args)
		if args and args[0] == "--export-release" and args[1] != romper["preset"]:
			destino = Path(args[2])
			destino.write_bytes(b"MZ" + b"\0" * 5000)
			if args[1] == "Web":
				for extra in ("index.pck", "index.wasm", "index.js"):
					(destino.parent / extra).write_bytes(b"\0" * 2000)
		return subprocess.CompletedProcess(args, 0, "", "error de prueba" if args and args[1:2] == (romper["preset"],) else "")
	cadena.godot = godot_falso

	with tempfile.TemporaryDirectory() as t:
		d = Path(t)
		juego = d / "juego"
		(juego / "fabrica").mkdir(parents=True)
		(juego / "qa").mkdir()
		(juego / "qa" / "bot.gd").write_text("extends Node\n", encoding="utf-8")
		(juego / "project.godot").write_text(PROYECTO, encoding="utf-8")
		(juego / "export_presets.cfg").write_text(PRESETS, encoding="utf-8")
		(juego / "fabrica" / "diseno.json").write_text(json.dumps({"titulo": "Bigotes: El Gato Ñinja"}), encoding="utf-8")
		zp = d / "bigotes_godot.zip"
		with zipfile.ZipFile(zp, "w") as z:
			for f in juego.rglob("*"):
				if f.is_file():
					z.write(f, f.relative_to(juego).as_posix())
		trabajador.cadena.KIT = d / "kit"
		(d / "kit" / "qa").mkdir(parents=True)
		for f in ("clip.gd", "clip.tscn", "capturas.gd", "capturas.tscn"):
			(d / "kit" / "qa" / f).write_text("", encoding="utf-8")
		trabajador.descomprimir_proyecto = lambda zipf, destino: zipfile.ZipFile(zipf).extractall(destino)
		trabajo = {"job_id": "j1", "user_id": "u1", "kind": "game_pc", "project_id": "p1", "project_version": 3,
			"project_files": {"proyecto": "u1/p1/v3/bigotes_godot.zip"}}
		sb = SbFalso(zp)
		trabajador.atender(sb, trabajo, argparse.Namespace())
		fin = [p for f, p in sb.rpcs if f == "complete_pc_job"]
		check("guarda con complete_pc_job", len(fin) == 1, str([f for f, _ in sb.rpcs]))
		archivos = fin[0]["p_files"] if fin else {}
		check("tres zip: windows, linux y navegador", all(k in archivos for k in ("windows", "linux", "web")), str(archivos))
		check("en la carpeta de la versión", all(str(archivos.get(k, "")).startswith("u1/p1/v3/pc/") for k in ("windows", "linux", "web")))
		check("nombre de archivo sin acentos ni símbolos", str(archivos.get("windows", "")).endswith("bigotes-el-gato-ninja-windows.zip"), str(archivos.get("windows")))
		exportados = [a[1] for a in llamadas if a and a[0] == "--export-release"]
		check("exporta con los tres preajustes", exportados == ["Windows Desktop", "Linux", "Web"], str(exportados))
		check("reimporta después de preparar", sum(1 for a in llamadas if a and a[0] == "--import") >= 2)
		if archivos:
			with zipfile.ZipFile(sb.subidos[archivos["windows"]]) as z:
				check("windows: el .exe dentro", z.namelist() == ["bigotes-el-gato-ninja.exe"], str(z.namelist()))
			with zipfile.ZipFile(sb.subidos[archivos["linux"]]) as z:
				info = z.getinfo("bigotes-el-gato-ninja.x86_64")
				check("linux: ejecutable (permiso x dentro del zip)", bool((info.external_attr >> 16) & stat.S_IXUSR))
			with zipfile.ZipFile(sb.subidos[archivos["web"]]) as z:
				check("navegador: index.html en la raíz y el resto", {"index.html", "index.pck", "index.wasm", "index.js"} <= set(z.namelist()), str(z.namelist()))
		check("anota los tamaños", set((archivos.get("mb") or {}).keys()) == {"windows", "linux", "web"})

		## Si una exportación falla, el trabajo falla y devuelve las tuercas.
		romper["preset"] = "Linux"
		sb2 = SbFalso(zp)
		trabajador.atender(sb2, dict(trabajo, job_id="j2"), argparse.Namespace())
		fallo = [p for f, p in sb2.rpcs if f == "fail_job"]
		check("si falla una exportación, devuelve las tuercas", len(fallo) == 1 and fallo[0]["p_refund"] is True and "Linux" in fallo[0]["p_error"],
			str(sb2.rpcs[-1:]))
		check("y no guarda nada a medias", not any(f == "complete_pc_job" for f, _ in sb2.rpcs))
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
