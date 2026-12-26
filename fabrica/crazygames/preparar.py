"""Version de un juego para CrazyGames: copia el proyecto, lo adapta, lo exporta y deja un zip para subir.

	python fabrica/crazygames/preparar.py <proyecto_godot> <carpeta_salida> [--godot godot]

El proyecto original no se toca (de el sale la version de Android). En la copia:
1 - Preajuste «CrazyGames»: marca crazygames, SDK v3 en la cabecera, sin hilos.
2 - game.json: fuera compras, promocion cruzada, valoracion y enlaces a tiendas (el portal no los admite).
3 - Imagenes en WebP con perdida.
4 - Comprueba los limites: 250 MB, 1500 archivos, 50 MB (20 MB para la portada del movil).
"""

import argparse
import gzip
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

SDK = "https://sdk.crazygames.com/crazygames-sdk-v3.js"
CABECERA = f'<script src="{SDK}"></script><style>body{{-webkit-user-select:none;user-select:none}}</style>'
MB = 1024 * 1024


def poner_preset(texto: str) -> str:
	"""Anade el preajuste CrazyGames como copia del Web. Si ya esta, no cambia nada."""
	if re.search(r'^name="CrazyGames"', texto, re.M):
		return texto
	m = re.search(r'^\[preset\.(\d+)\]\s*\nname="Web"\s*$|^\[preset\.(\d+)\]\s*\n\s*\nname="Web"\s*$', texto, re.M)
	if not m:
		raise SystemExit("El proyecto no tiene el preajuste Web")
	n = m.group(1) or m.group(2)
	bloques = re.split(r"(?=^\[preset\.\d+(?:\.options)?\]\s*$)", texto, flags=re.M)
	nuevo = max(int(x) for x in re.findall(r"^\[preset\.(\d+)\]", texto, re.M)) + 1
	copia = "".join(b.rstrip("\n") + "\n\n" for b in bloques if b.startswith((f"[preset.{n}]", f"[preset.{n}.options]")))
	copia = copia.replace(f"[preset.{n}", f"[preset.{nuevo}")
	cabecera = CABECERA.replace('"', '\\"')
	for clave, valor in (("name", '"CrazyGames"'), ("custom_features", '"crazygames"'), ("runnable", "false"),
			("export_path", '"build/crazygames/index.html"'), ("variant/thread_support", "false"), ("html/head_include", f'"{cabecera}"')):
		copia, veces = re.subn(rf"^{re.escape(clave)}=.*$", lambda _m: f"{clave}={valor}", copia, flags=re.M)
		if veces != 1:
			raise SystemExit(f"El preajuste Web no tiene {clave}")
	return texto.rstrip("\n") + "\n\n" + copia


def quitar_sobrantes(proyecto: Path, cfg: dict) -> None:
	"""Diccionarios de los juegos de palabras en un juego que no los usa."""
	if "libre" in cfg:
		shutil.rmtree(proyecto / "kit" / "words" / "dicts", ignore_errors=True)


def adaptar_config(cfg: dict) -> dict:
	cfg = dict(cfg)
	for k in ("cross", "share_url", "prize"):
		cfg.pop(k, None)
	cfg["iap"] = False
	cfg["rate"] = False
	return cfg


def aligerar(proyecto: Path) -> int:
	"""Importa las imagenes grandes en WebP con perdida: a la vista igual y varias veces menos peso."""
	n = 0
	for imp in (proyecto / "assets").rglob("*.import"):
		original = imp.with_suffix("")
		if not original.exists() or original.stat().st_size < 60_000:
			continue
		t = imp.read_text(encoding="utf-8")
		if "compress/mode=0" in t:
			t = t.replace("compress/mode=0", "compress/mode=1")
			imp.write_text(re.sub(r"^compress/lossy_quality=.*$", "compress/lossy_quality=0.85", t, flags=re.M), encoding="utf-8")
			n += 1
	return n


## Pide index.wasm e index.pck en su version comprimida y los descomprime el navegador.
## Van como .bin (no .gz) para que ningun servidor los descomprima por su cuenta.
DESCOMPRIMIR = """<script>(function(){var f=window.fetch;window.fetch=function(u,o){
var s=String(u&&u.url||u),m=s.match(/index\\.(wasm|pck)(\\?|$)/);if(!m)return f.apply(this,arguments);
return f(s.replace('index.'+m[1],'index.'+m[1]+'.bin'),o).then(function(r){if(!r.ok)return r;
return new Response(r.body.pipeThrough(new DecompressionStream('gzip')),{status:200,headers:{'Content-Type':m[1]==='wasm'?'application/wasm':'application/octet-stream'}});});};})();</script>
"""


def comprimir(web: Path) -> None:
	for nombre in ("index.wasm", "index.pck"):
		p = web / nombre
		(web / (nombre + ".bin")).write_bytes(gzip.compress(p.read_bytes(), 9))
		p.unlink()
	h = web / "index.html"
	t = h.read_text(encoding="utf-8")
	h.write_text(t.replace('<script src="index.js">', DESCOMPRIMIR + '<script src="index.js">', 1), encoding="utf-8")


def revisar(web: Path) -> tuple[list[str], list[str]]:
	"""(errores, avisos) segun los limites de CrazyGames."""
	archivos = [p for p in web.rglob("*") if p.is_file()]
	total = sum(p.stat().st_size for p in archivos)
	errores, avisos = [], []
	if not (web / "index.html").exists():
		errores.append("Falta index.html")
	elif SDK not in (web / "index.html").read_text(encoding="utf-8"):
		errores.append("index.html no carga el SDK de CrazyGames")
	if total > 250 * MB or len(archivos) > 1500:
		errores.append(f"Demasiado grande: {total / MB:.0f} MB y {len(archivos)} archivos (maximo 250 MB y 1500)")
	## Godot descarga todo antes de empezar: la descarga inicial es el total.
	if total > 50 * MB:
		errores.append(f"Descarga inicial de {total / MB:.1f} MB (maximo 50)")
	elif total > 20 * MB:
		avisos.append(f"Descarga inicial de {total / MB:.1f} MB: vale, pero no entra en la portada del movil (20 MB)")
	return errores, avisos


def main() -> int:
	ap = argparse.ArgumentParser()
	ap.add_argument("proyecto", type=Path)
	ap.add_argument("salida", type=Path)
	ap.add_argument("--godot", default=os.environ.get("GODOT", "godot"))
	a = ap.parse_args()
	if not (a.proyecto / "kit" / "ads_crazygames.gd").exists():
		print("Este juego se hizo con un kit anterior, sin CrazyGames: hay que ponerle el kit nuevo antes.")
		return 1
	copia, web = a.salida / "proyecto", a.salida / "web"
	for d in (copia, web):
		shutil.rmtree(d, ignore_errors=True)
	shutil.copytree(a.proyecto, copia, ignore=shutil.ignore_patterns("build", ".git"))
	web.mkdir(parents=True)
	ep = copia / "export_presets.cfg"
	ep.write_text(poner_preset(ep.read_text(encoding="utf-8")), encoding="utf-8")
	gj = copia / "game.json"
	cfg = json.loads(gj.read_text(encoding="utf-8"))
	gj.write_text(json.dumps(adaptar_config(cfg), ensure_ascii=False, indent=1), encoding="utf-8")
	quitar_sobrantes(copia, cfg)
	base = [a.godot, "--headless", "--path", str(copia)]
	## Primero se importa (las imagenes nuevas no tienen aun su .import), luego se aligera y se repite.
	subprocess.run(base + ["--import"], capture_output=True, text=True, timeout=1800)
	print(f"{aligerar(copia)} imagenes comprimidas")
	subprocess.run(base + ["--import"], capture_output=True, text=True, timeout=1800)
	r = subprocess.run(base + ["--export-release", "CrazyGames", str((web / "index.html").resolve())], capture_output=True, text=True, timeout=1800)
	registro = r.stdout + r.stderr
	(a.salida / "exportar.log").write_text(registro, encoding="utf-8")
	if (web / "index.pck").exists():
		comprimir(web)
	errores, avisos = revisar(web)
	if r.returncode != 0:
		errores.append("Godot no pudo exportar (ver exportar.log)")
	errores += sorted({l.strip() for l in registro.splitlines() if "SCRIPT ERROR" in l or "Parse Error" in l})
	for t in avisos:
		print("AVISO:", t)
	for t in errores:
		print("ERROR:", t)
	if errores:
		return 1
	destino = a.salida / "crazygames.zip"
	with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
		for p in sorted(web.rglob("*")):
			if p.is_file():
				z.write(p, p.relative_to(web))
	print(f"Listo: {destino} ({sum(p.stat().st_size for p in web.rglob('*') if p.is_file()) / MB:.1f} MB de descarga)")
	return 0


if __name__ == "__main__":
	sys.exit(main())
