"""Subir creaciones a YouTube sin YouTube: servidor y YouTube falsos. Comprueba título, descripción (con la letra en
las canciones), etiquetas, categoría, #Shorts en los vídeos verticales cortos, privacidad y que si YouTube falla
se cierra el trabajo sin cobrar.

	python -m pruebas.prueba_youtube
"""

import argparse
import json
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

import trabajador  # noqa: E402
from marketing import youtube  # noqa: E402


class SbFalso:
	def __init__(self, archivos: dict[str, bytes]) -> None:
		self.archivos = archivos
		self.rpcs: list[tuple[str, dict]] = []

	def bajar(self, ruta: str, destino: Path, bucket: str = "juegos") -> Path:
		destino.write_bytes(self.archivos[ruta])
		return destino

	def rpc(self, funcion: str, **params: object) -> object:
		self.rpcs.append((funcion, params))
		return "refresh-falso" if funcion == "youtube_token" else True


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	subidas: list[dict] = []
	youtube.acceso = lambda refresh: "token"

	def subir(token, video, titulo, descripcion, etiquetas, privacidad, categoria="20", idioma="es"):
		if titulo.startswith("ROMPER"):
			raise youtube.ErrorYoutube("YouTube ha llegado al limite de subidas de hoy; prueba manana")
		subidas.append({"titulo": titulo, "descripcion": descripcion, "etiquetas": etiquetas, "privacidad": privacidad,
			"categoria": categoria, "idioma": idioma, "bytes": video.stat().st_size})
		return f"vid{len(subidas)}"
	youtube.subir = subir

	cancion = {"titulo": "Masa Madre", "resumen": "Una rumba para la panadería", "idioma": "es", "estilo": "rumba, flamenco guitar",
		"letra": "[Verse]\nAmasa que amasa\n\n[Chorus]\nMasa madre, masa madre\n"}
	video = {"titulo": "El pan que despierta al barrio", "descripcion": "Un amanecer en la panadería.", "hashtags": ["panaderia", "masamadre"], "idioma": "es"}
	sb = SbFalso({"v.mp4": b"\0" * 5000, "fm.json": json.dumps(cancion).encode(), "fv.json": json.dumps(video).encode()})
	base = {"user_id": "u1", "kind": "creacion_youtube", "project_id": "p1"}
	trabajador.atender(sb, {**base, "job_id": "j1", "detail": {"privacidad": "publico", "titulo": "Masa Madre"},
		"project_files": {"formato": "cancion", "video": "v.mp4", "ficha_musica": "fm.json"}}, argparse.Namespace())
	trabajador.atender(sb, {**base, "job_id": "j2", "detail": {"privacidad": "oculto"},
		"project_files": {"formato": "video", "video": "v.mp4", "ficha_video": "fv.json", "orientacion": "vertical", "duracion": 27}}, argparse.Namespace())
	check("dos subidas", len(subidas) == 2, str(len(subidas)))
	c, v = subidas[0], subidas[1]
	check("canción: título con «vídeo con letra», categoría música, pública", c["titulo"] == "Masa Madre (vídeo con letra)" and c["categoria"] == "10"
		and c["privacidad"] == "publico", str(c))
	check("canción: la letra en la descripción, sin las marcas [Chorus]", "Masa madre, masa madre" in c["descripcion"] and "[Chorus]" not in c["descripcion"],
		c["descripcion"])
	check("canción: no usa el estilo de ACE-Step como etiquetas", c["etiquetas"] == [], str(c["etiquetas"]))
	check("vídeo vertical corto: #Shorts, oculto, con hashtags", v["titulo"].endswith("#Shorts") and v["privacidad"] == "oculto"
		and v["etiquetas"] == ["panaderia", "masamadre"], str(v))
	check("declara que está hecho con IA", all("IA" in x["descripcion"] for x in subidas))
	fin = [p for f, p in sb.rpcs if f == "complete_youtube_job"]
	check("guarda id, enlace y privacidad", len(fin) == 2 and fin[0]["p_files"]["url"] == "https://youtu.be/vid1"
		and fin[1]["p_files"]["url"] == "https://youtube.com/shorts/vid2", str(fin))
	## YouTube falla (cuota): el trabajo se cierra sin cobrar.
	sb2 = SbFalso({"v.mp4": b"\0" * 10, "fv.json": json.dumps({**video, "titulo": "ROMPER"}).encode()})
	trabajador.atender(sb2, {**base, "job_id": "j3", "detail": {}, "project_files": {"formato": "video", "video": "v.mp4", "ficha_video": "fv.json"}},
		argparse.Namespace())
	fallo = [p for f, p in sb2.rpcs if f == "fail_job"]
	check("si YouTube falla, se cierra y avisa del motivo", len(fallo) == 1 and "limite" in fallo[0]["p_error"] and fallo[0]["p_refund"] is True, str(sb2.rpcs))
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
