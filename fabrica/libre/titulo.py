"""El título que se ve DENTRO del juego (15 dic).

Con Gata Ramen el estudio llamó al juego «Gata Ramen: Turno de Noche» en la ficha, pero la pantalla de inicio decía
«Ramen de Medianoche»: Google Play rechaza o confunde cuando el nombre de la ficha no es el del juego. Aquí se busca el
texto del título en las escenas y scripts del propio juego para que ficha, icono, tráiler y juego digan lo mismo."""

import re
from pathlib import Path

## Nodos o variables que suelen llevar el título en la pantalla de inicio.
_NOMBRE = re.compile(r"(?i)^(titulo|título|title|logo|nombre_juego|game_?title|titulo_juego|cabecera)\d*$")
_GD = re.compile(r'(?i)\$?"?%?([A-Za-z_][\w/]*)"?\.text\s*=\s*(?:tr\()?"((?:[^"\\]|\\.)+)"')
_FUERA = ("addons", ".godot", "orqkit", "build", "fabrica")


def _limpio(t: str) -> str:
	t = t.replace("\\n", " ").replace("\\\"", '"')
	t = re.sub(r"\[/?[a-z_]+[^\]]*\]", "", t)  ## bbcode
	return re.sub(r"\s+", " ", t).strip()


def _valido(t: str) -> bool:
	return 2 <= len(t) <= 40 and not re.search(r"(?i)[{}%$]|\.\.\.|^\d+$|^(jugar|play|empezar|start|menu|menú|ajustes|opciones)$", t)


def candidatos(proyecto: Path) -> list[str]:
	"""Los textos con pinta de título, el más probable primero (escenas de menú/inicio antes que el resto)."""
	puntos: dict[str, int] = {}

	def apuntar(t: str, peso: int) -> None:
		t = _limpio(t)
		if _valido(t):
			puntos[t] = puntos.get(t, 0) + peso

	for f in sorted(list(proyecto.rglob("*.tscn")) + list(proyecto.rglob("*.gd"))):
		rel = f.relative_to(proyecto).parts
		if any(p in _FUERA for p in rel[:-1]):
			continue
		extra = 2 if re.search(r"(?i)menu|inicio|title|titulo|portada|main", f.stem) else 0
		try:
			lineas = f.read_text(encoding="utf-8", errors="ignore").splitlines()
		except OSError:
			continue
		if f.suffix == ".tscn":
			nodo = ""
			## Los textos con salto de línea real ocupan varias líneas del .tscn: se juntan antes de mirar.
			texto = "\n".join(lineas)
			for m in re.finditer(r'^\[node name="([^"]+)"|^text = "((?:[^"\\]|\\.)*)"', texto, re.M):
				if m.group(1) is not None:
					nodo = m.group(1)
				elif _NOMBRE.match(nodo):
					apuntar(m.group(2), 5 + extra)
		else:
			for ln in lineas:
				m = _GD.search(ln)
				if m and _NOMBRE.match(m.group(1).split("/")[-1]):
					apuntar(m.group(2), 4 + extra)
				m2 = re.match(r'(?i)^\s*(?:const|var)\s+(titulo|title|game_title|nombre_juego|titulo_juego)\s*(?::\s*\w+)?\s*:?=\s*"((?:[^"\\]|\\.)+)"', ln)
				if m2:
					apuntar(m2.group(2), 4 + extra)
	return [t for t, _ in sorted(puntos.items(), key=lambda kv: -kv[1])]


def en_pantalla(proyecto: Path) -> str | None:
	c = candidatos(proyecto)
	return c[0] if c else None


def elegir(proyecto: Path, informado: str) -> str:
	"""El título final: el que se ve en el juego si lo hay; si no, el informado. Si el informado aparece tal cual en el
	juego (p. ej. en un rótulo), se respeta."""
	visto = en_pantalla(proyecto)
	if not visto:
		return informado
	norm = lambda s: re.sub(r"[^a-z0-9áéíóúñü]+", "", s.lower())  # noqa: E731
	if informado and norm(informado) and (norm(informado) == norm(visto) or norm(informado) in {norm(c) for c in candidatos(proyecto)}):
		return informado
	return visto
