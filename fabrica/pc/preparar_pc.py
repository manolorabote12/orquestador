"""Prepara un juego hecho para movil para exportarlo a ordenador (Windows, Linux y web en el navegador).

	python3 preparar_pc.py <carpeta_del_proyecto> "<titulo>"

- Anade los preajustes «Windows Desktop» y «Linux» (con el pck dentro del ejecutable) si no estan, copiando los
  filtros de archivos del preajuste de Android para que entre lo mismo (json, diccionarios) y no entre lo de QA.
- Ventana de escritorio con el tamano que cabe en una pantalla de 1080 px (los verticales a 540x960, los
  horizontales a 1280x720), redimensionable; el raton ya hace de dedo (emulate_touch_from_mouse en el kit).
- Compresion de texturas de escritorio activada (por si alguna textura usa VRAM).
- Excluye las escenas de diagnostico zz_ del Agente Estudio.
"""

import re
import sys
from pathlib import Path

ESCRITORIO = """
[preset.{n}]

name="{nombre}"
platform="{plataforma}"
runnable=true
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter="{incluir}"
exclude_filter="{excluir}"
export_path=""
patches=PackedStringArray()
encryption_include_filters=""
encryption_exclude_filters=""
seed=0
encrypt_pck=false
encrypt_directory=false
script_export_mode=2

[preset.{n}.options]

custom_template/debug=""
custom_template/release=""
debug/export_console_wrapper=0
binary_format/embed_pck=true
texture_format/s3tc_bptc=true
texture_format/etc2_astc=false
binary_format/architecture="x86_64"
{extra}"""


def _ajuste(txt: str, seccion: str, clave: str, valor: str) -> str:
	"""Pone clave=valor dentro de [seccion] (la crea si no existe)."""
	linea = f"{clave}={valor}"
	if re.search(rf"^{re.escape(clave)}=.*$", txt, re.M):
		return re.sub(rf"^{re.escape(clave)}=.*$", linea, txt, count=1, flags=re.M)
	if f"[{seccion}]" in txt:
		return txt.replace(f"[{seccion}]\n", f"[{seccion}]\n\n{linea}\n", 1).replace("\n\n\n", "\n\n")
	return txt.rstrip("\n") + f"\n\n[{seccion}]\n\n{linea}\n"


def preparar(carpeta: Path, titulo: str) -> list[str]:
	hecho: list[str] = []
	ep = carpeta / "export_presets.cfg"
	txt = ep.read_text(encoding="utf-8")
	incluir = (re.search(r'^include_filter="([^"]*)"', txt, re.M) or [None, "*.json"])[1]
	excluir = (re.search(r'^exclude_filter="([^"]*)"', txt, re.M) or [None, "qa/*, fabrica/*"])[1]
	if "zz_" not in excluir:
		excluir = (excluir + ", " if excluir else "") + "libre/zz_*"
	n = max([int(x) for x in re.findall(r"^\[preset\.(\d+)\]", txt, re.M)] + [-1]) + 1
	titulo_seguro = titulo.replace('"', "'")
	for nombre, plataforma, extra in (
		("Windows Desktop", "Windows Desktop", f'codesign/enable=false\napplication/modify_resources=false\napplication/product_name="{titulo_seguro}"\n'),
		("Linux", "Linux", ""),
	):
		if re.search(rf'^name="{re.escape(nombre)}"', txt, re.M):
			continue
		txt = txt.rstrip("\n") + "\n" + ESCRITORIO.format(n=n, nombre=nombre, plataforma=plataforma, incluir=incluir,
			excluir=excluir, extra=extra)
		hecho.append(f"preajuste {nombre}")
		n += 1
	ep.write_text(txt, encoding="utf-8")

	pg = carpeta / "project.godot"
	p = pg.read_text(encoding="utf-8")
	ancho = int((re.search(r"^window/size/viewport_width=(\d+)", p, re.M) or [None, "720"])[1])
	alto = int((re.search(r"^window/size/viewport_height=(\d+)", p, re.M) or [None, "1280"])[1])
	## Que quepa en una pantalla de 1080 px de alto con la barra de tareas.
	k = min(1.0, 960 / alto) if alto > ancho else min(1.0, 1280 / ancho)
	p = _ajuste(p, "display", "window/size/window_width_override", str(round(ancho * k)))
	p = _ajuste(p, "display", "window/size/window_height_override", str(round(alto * k)))
	p = _ajuste(p, "display", "window/size/resizable", "true")
	p = _ajuste(p, "rendering", "textures/vram_compression/import_s3tc_bptc", "true")
	p = re.sub(r'^config/name="[^"]*"', f'config/name="{titulo_seguro}"', p, count=1, flags=re.M)
	pg.write_text(p, encoding="utf-8")
	hecho.append(f"ventana {round(ancho * k)}x{round(alto * k)}")
	return hecho


if __name__ == "__main__":
	if len(sys.argv) < 3:
		print(__doc__)
		sys.exit(2)
	print("Preparado para PC:", ", ".join(preparar(Path(sys.argv[1]), sys.argv[2])))
