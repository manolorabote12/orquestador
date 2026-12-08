"""APK de un juego que no cabe en el almacen (8 dic 2026). Supabase no guarda archivos de mas de 50 MB, asi que estos
APK se hacen en GitHub Actions y se dejan como descarga de una «release» del repositorio (enlace directo, sin limite).

	python fabrica/apk_grande.py preparar <project_id> <carpeta>   -> baja el proyecto (o su .pck) y deja un proyecto Godot
	python fabrica/apk_grande.py guardar <project_id> <url_apk>      -> apunta el enlace en files.apk del juego

Si el juego tiene proyecto guardado (files.proyecto) se exporta tal cual. Si solo queda el paquete jugable (files.web, un
.pck, como Capitana Manguera, que fallo al subir el APK antes de guardar el proyecto), se exporta el kit con el nombre y
el paquete del juego y luego se cambia su contenido por el del .pck (inyectar): un APK de Godot guarda el proyecto
exportado como archivos sueltos en assets/, los mismos que lleva el .pck. Asi el juego arranca con SU configuracion
(autoloads, clases con class_name, escena principal); cargar el .pck en tiempo de ejecucion no registra sus clases.

	python fabrica/apk_grande.py inyectar <juego.pck> <kit.apk> <salida_sin_firmar.apk>
Variables: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
"""

import json
import os
import re
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
KIT = RAIZ / "orqkit"

def _env(k: str) -> str:
	v = os.environ.get(k, "").strip()
	if not v:
		sys.exit(f"Falta {k}")
	return v


def _pedir(metodo: str, ruta: str, cuerpo: dict | None = None) -> bytes:
	url = _env("SUPABASE_URL").rstrip("/") + ruta
	clave = _env("SUPABASE_SERVICE_ROLE_KEY")
	req = urllib.request.Request(url, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None,
		headers={"apikey": clave, "Authorization": f"Bearer {clave}", "Content-Type": "application/json", "Prefer": "return=minimal"})
	with urllib.request.urlopen(req, timeout=600) as r:
		return r.read()


def proyecto(pid: str) -> dict:
	filas = json.loads(_pedir("GET", f"/rest/v1/projects?id=eq.{pid}&select=id,title,files,spec"))
	if not filas:
		sys.exit(f"No existe el juego {pid}")
	return filas[0]


def slug(titulo: str) -> str:
	t = titulo.lower()
	for a, b in zip("áéíóúüñ", "aeiouun"):
		t = t.replace(a, b)
	return re.sub(r"[^a-z0-9]+", "_", t).strip("_")[:24] or "juego"


def _horizontal(p: Path) -> None:
	pg = p / "project.godot"
	t = pg.read_text(encoding="utf-8")
	t = re.sub(r"window/size/viewport_width=\d+", "window/size/viewport_width=1280", t)
	t = re.sub(r"window/size/viewport_height=\d+", "window/size/viewport_height=720", t)
	if "window/handheld/orientation" in t:
		t = re.sub(r"window/handheld/orientation=\d+", "window/handheld/orientation=0", t)
	else:
		t = t.replace("[display]\n", "[display]\n\nwindow/handheld/orientation=0\n", 1)
	pg.write_text(t, encoding="utf-8")
	ep = p / "export_presets.cfg"
	ep.write_text(re.sub(r"screen/orientation=\d+", "screen/orientation=0", ep.read_text(encoding="utf-8")), encoding="utf-8")


def preparar(pid: str, carpeta: Path) -> None:
	pr = proyecto(pid)
	files = pr.get("files") or {}
	titulo = str(files.get("titulo") or pr.get("title") or "Mi juego")[:40]
	if carpeta.exists():
		shutil.rmtree(carpeta)
	tmp = carpeta.parent / "_descarga"
	tmp.mkdir(parents=True, exist_ok=True)
	if files.get("proyecto"):
		zf = tmp / "proyecto.zip"
		zf.write_bytes(_pedir("GET", f"/storage/v1/object/juegos/{files['proyecto']}"))
		with zipfile.ZipFile(zf) as z:
			z.extractall(carpeta)
	elif files.get("web"):
		shutil.copytree(KIT, carpeta, ignore=shutil.ignore_patterns(".godot", "build", "*.apk", "*.idsig"))
		(carpeta.parent / "juego.pck").write_bytes(_pedir("GET", f"/storage/v1/object/juegos/{files['web']}"))
		orient = str(((pr.get("spec") or {}).get("entrevista") or {}).get("orientacion", "")).lower()
		if "horizontal" in orient:
			_horizontal(carpeta)
	else:
		sys.exit("El juego no tiene proyecto ni paquete jugable guardado")
	## Nombre y paquete propios (el paquete fijo por juego: una version nueva se instala encima).
	pg = carpeta / "project.godot"
	pg.write_text(re.sub(r'config/name="[^"]*"', f'config/name="{titulo}"', pg.read_text(encoding="utf-8")), encoding="utf-8")
	ep = carpeta / "export_presets.cfg"
	t = ep.read_text(encoding="utf-8")
	t = re.sub(r'package/unique_name="[^"]*"', f'package/unique_name="com.orquestador.{slug(titulo).replace("_", "")}"', t)
	t = re.sub(r'package/name="[^"]*"', f'package/name="{titulo}"', t)
	ep.write_text(t.replace("package/signed=false", "package/signed=true"), encoding="utf-8")
	shutil.rmtree(tmp, ignore_errors=True)
	(carpeta.parent / "salida.json").write_text(json.dumps({"slug": slug(titulo), "titulo": titulo, "pck": not files.get("proyecto")}),
		encoding="utf-8")
	print(f"Proyecto listo: {titulo} ({'proyecto' if files.get('proyecto') else 'lanzador con .pck'})")


def leer_pck(ruta: Path) -> dict[str, bytes]:
	"""Archivos de un .pck de Godot 4 (formatos 2 y 3, sin cifrar): {ruta relativa: contenido}."""
	import struct
	datos = ruta.read_bytes()
	if datos[:4] != b"GDPC":
		## .pck pegado al final de un ejecutable: la firma va en los ultimos 12 bytes.
		raise ValueError("No es un .pck de Godot (falta GDPC al principio)")
	ver, mayor, menor, parche, banderas, base = struct.unpack_from("<IIIIIQ", datos, 4)
	pos = 4 + 4 * 5 + 8
	if banderas & 1:
		raise ValueError("El .pck esta cifrado")
	if ver >= 3:
		(dir_off,) = struct.unpack_from("<Q", datos, pos)
		pos = dir_off
	else:
		pos += 16 * 4
	(n,) = struct.unpack_from("<I", datos, pos)
	pos += 4
	relativo = bool(banderas & 2)
	out: dict[str, bytes] = {}
	for _ in range(n):
		(largo,) = struct.unpack_from("<I", datos, pos)
		pos += 4
		nombre = datos[pos:pos + largo].rstrip(b"\0").decode("utf-8")
		pos += largo
		off, tam = struct.unpack_from("<QQ", datos, pos)
		pos += 16 + 16
		flags = 0
		if ver >= 2:
			(flags,) = struct.unpack_from("<I", datos, pos)
			pos += 4
		if flags & 2:
			continue
		if flags & 1:
			raise ValueError(f"Archivo cifrado en el .pck: {nombre}")
		ini = off + (base if relativo else 0)
		out[nombre.removeprefix("res://")] = datos[ini:ini + tam]
	print(f"pck v{ver} (Godot {mayor}.{menor}.{parche}): {len(out)} archivos")
	return out


def inyectar(pck: Path, apk_kit: Path, salida: Path) -> None:
	"""APK del kit con el contenido del .pck en assets/ (lo que tenga el .pck manda). Sale sin firmar ni alinear."""
	with zipfile.ZipFile(apk_kit) as z:
		nombres = z.namelist()
	print("assets del kit:", [n for n in nombres if n.startswith("assets/")][:12], "...")
	## Si la plantilla guarda el proyecto como un .pck dentro de assets/, se cambia ese .pck entero por el del juego.
	pcks = [n for n in nombres if n.startswith("assets/") and n.endswith(".pck")]
	if pcks:
		nuevos = {pcks[0]: pck.read_bytes()}
	else:
		if "assets/project.binary" not in nombres:
			raise SystemExit("La plantilla de Android no guarda el proyecto en assets/ como se esperaba: " + ", ".join(nombres[:30]))
		nuevos = {"assets/" + k: v for k, v in leer_pck(pck).items()}
	with zipfile.ZipFile(apk_kit) as zin, zipfile.ZipFile(salida, "w") as zout:
		for it in zin.infolist():
			if it.filename.startswith("META-INF/") or it.filename in nuevos:
				continue
			zout.writestr(it, zin.read(it.filename))
		for nombre, contenido in sorted(nuevos.items()):
			zi = zipfile.ZipInfo(nombre, date_time=(2026, 12, 8, 0, 0, 0))
			## Godot lee de assets/ con el AssetManager: sin comprimir, como los exporta el editor.
			zi.compress_type = zipfile.ZIP_STORED
			zout.writestr(zi, contenido)
	print(f"APK sin firmar: {salida} ({salida.stat().st_size // 1048576} MB, {len(nuevos)} archivos del juego)")


def guardar(pid: str, url: str) -> None:
	pr = proyecto(pid)
	files = dict(pr.get("files") or {})
	files["apk"] = url
	files.pop("apk_grande_mb", None)
	_pedir("PATCH", f"/rest/v1/projects?id=eq.{pid}", {"files": files})
	print(f"APK apuntado en el juego: {url}")


if __name__ == "__main__":
	if len(sys.argv) < 4 or sys.argv[1] not in ("preparar", "guardar", "inyectar"):
		sys.exit(__doc__)
	if sys.argv[1] == "preparar":
		preparar(sys.argv[2], Path(sys.argv[3]).resolve())
	elif sys.argv[1] == "inyectar":
		inyectar(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
	else:
		guardar(sys.argv[2], sys.argv[3])
