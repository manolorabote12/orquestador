"""Retoques a mano de una web o app ya entregada (7 dic): textos, datos de contacto y fotos, sin IA y gratis.

La app manda lo que el dueno cambio («de» -> «a») y las fotos nuevas que subio. Aqui se aplica sobre la fuente
(libre/ y assets/) y despues el trabajador rehace la vista, el sitio y la fuente como version nueva.

	aplicar(carpeta, textos=[{"de": "...", "a": "..."}], fotos=[(Path("assets/x.webp"), Path("/tmp/subida.jpg"))])
"""

from __future__ import annotations

import html
import json
from pathlib import Path

TEXTO = (".html", ".js", ".json", ".webmanifest", ".txt")
MAX_TEXTOS = 80
MAX_LARGO = 600


def _variantes(texto: str) -> list[str]:
	"""Como puede estar escrito el mismo texto en la fuente: tal cual, escapado para HTML o dentro de JSON/JS."""
	v = [texto, html.escape(texto, quote=False), html.escape(texto, quote=True), json.dumps(texto, ensure_ascii=False)[1:-1]]
	out: list[str] = []
	for x in v:
		if x and x not in out:
			out.append(x)
	return out


def _escribir_como(original: str, plantilla: str, nuevo: str, sufijo: str = ".html") -> str:
	"""El texto nuevo con el mismo escapado que tenia el viejo en la fuente (y nunca rompiendo un JS o un JSON)."""
	if sufijo in (".js", ".json", ".webmanifest"):
		x = json.dumps(nuevo, ensure_ascii=False)[1:-1]
		return x.replace("'", "\\'").replace("`", "\\`") if sufijo == ".js" else x
	if plantilla == original:
		return html.escape(nuevo, quote=False) if any(c in nuevo for c in "<>") else nuevo
	if plantilla == html.escape(original, quote=False):
		return html.escape(nuevo, quote=False)
	if plantilla == html.escape(original, quote=True):
		return html.escape(nuevo, quote=True)
	return json.dumps(nuevo, ensure_ascii=False)[1:-1]


def aplicar_textos(carpeta: Path, textos: list[dict]) -> dict:
	"""Cambia cada texto en todos los archivos de texto de libre/. Devuelve {hechos, no_encontrados}."""
	limpios = []
	for t in textos[:MAX_TEXTOS]:
		de, a = str(t.get("de") or "").strip(), str(t.get("a") or "").strip()
		if de and de != a and len(de) <= MAX_LARGO and len(a) <= MAX_LARGO:
			limpios.append((de, a))
	## Los mas largos primero: si un texto contiene a otro, se cambia el grande entero.
	limpios.sort(key=lambda x: -len(x[0]))
	archivos = [f for f in sorted((carpeta / "libre").rglob("*")) if f.is_file() and f.suffix.lower() in TEXTO]
	contenidos = {f: f.read_text(encoding="utf-8", errors="replace") for f in archivos}
	hechos: list[str] = []
	no: list[str] = []
	for de, a in limpios:
		n = 0
		for f, txt in contenidos.items():
			for v in _variantes(de):
				if v in txt:
					veces = txt.count(v)
					txt = txt.replace(v, _escribir_como(de, v, a, f.suffix.lower()))
					n += veces
			contenidos[f] = txt
		(hechos if n else no).append(de[:80])
	for f, txt in contenidos.items():
		f.write_text(txt, encoding="utf-8")
	return {"hechos": hechos, "no_encontrados": no}


def aplicar_foto(carpeta: Path, ruta: str, subida: Path) -> bool:
	"""Pone la foto nueva en lugar de assets/<...>: mismo nombre, formato y tamano (recortada al mismo encuadre)."""
	from PIL import Image, ImageOps

	rel = ruta.replace("\\", "/").lstrip("/")
	if rel.startswith("../"):
		rel = rel[3:]
	if not rel.startswith("assets/") or ".." in rel:
		return False
	destino = (carpeta / rel).resolve()
	if not str(destino).startswith(str((carpeta / "assets").resolve())) or not destino.is_file():
		return False
	with Image.open(destino) as vieja:
		tam = vieja.size
	with Image.open(subida) as nueva:
		nueva = ImageOps.exif_transpose(nueva).convert("RGB")
		nueva = ImageOps.fit(nueva, tam, Image.LANCZOS)
		formato = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}.get(destino.suffix.lower(), "WEBP")
		nueva.save(destino, formato, **({"quality": 86} if formato in ("JPEG", "WEBP") else {}))
	return True


def aplicar(carpeta: Path, textos: list[dict], fotos: list[tuple[str, Path]]) -> dict:
	inf = aplicar_textos(carpeta, textos)
	inf["fotos"] = [r for r, f in fotos if aplicar_foto(carpeta, r, f)]
	return inf
