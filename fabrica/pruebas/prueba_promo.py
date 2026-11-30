"""Piloto de marketing de creaciones sin IA: plan falso (que pasa por el validador de verdad) y recursos hechos con
ffmpeg sobre material sintético. Comprueba el validador (redes, longitudes, recursos, promesas), los 2 clips verticales
por formato (vídeo, canción, cuento y web), el carrusel, la imagen cuadrada, la historia y el paquete.

	python -m pruebas.prueba_promo [carpeta_para_mirar]
"""

import json
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from director import llm  # noqa: E402
from marketing import promo_creacion as pc  # noqa: E402


def plan_bueno() -> dict:
	cal = []
	redes = ["instagram", "tiktok", "facebook", "x", "youtube_shorts", "instagram", "whatsapp_estados", "bluesky", "pinterest", "threads",
		"instagram", "tiktok"]
	formatos = ["carrusel", "clip", "imagen", "texto", "clip", "historia", "historia", "texto", "imagen", "texto", "clip", "clip"]
	recursos = {"clip": "clip_1", "carrusel": "carrusel", "imagen": "cuadrada", "historia": "historia", "texto": "ninguno"}
	for i, (r, f) in enumerate(zip(redes, formatos)):
		cal.append({"dia": i + 1 + (1 if i > 5 else 0), "red": r, "formato": f, "recurso": recursos[f] if not (f == "clip" and i > 6) else "clip_2",
			"texto": f"Publicación {i + 1}: el pan de masa madre tarda dos días y se nota. Ven a probarlo.", "hashtags": ["masamadre", "panaderia"],
			"hora": "19:30", "objetivo": "que lo vean"})
	return {"publico": "Vecinos del barrio de 25 a 55 años a los que les gusta el pan de verdad", "promesa": "Pan que se hace sin prisa y sabe a pan",
		"angulos": ["Dos días de paciencia", "El horno de leña", "Ven a probarlo"],
		"carrusel": ["¿Por qué nuestro pan tarda dos días?", "Masa madre viva desde hace veinte años", "Reposa toda la noche",
			"Horno de leña, como antes", "Te esperamos en la panadería Lua"],
		"bio": "Panadería de barrio. Masa madre, horno de leña y paciencia.", "llamada": "Ven a probarlo", "calendario": cal,
		"no_hacer": ["Prometer que es el mejor pan del mundo", "Publicar tres veces el mismo día", "Comprar seguidores"]}


def material(d: Path) -> dict:
	from PIL import Image, ImageDraw
	imgs = []
	for k, (w, h) in enumerate([(1328, 1328), (1080, 1920), (1440, 900), (390, 844)]):
		im = Image.new("RGB", (w, h), (40 + 50 * k, 90, 160 - 30 * k))
		dr = ImageDraw.Draw(im)
		dr.ellipse((w * 0.2, h * 0.2, w * 0.8, h * 0.8), fill=(240, 200, 90))
		r = d / f"img_{k}.png"
		im.save(r)
		imgs.append(r)
	vid = d / "video.mp4"
	subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=1920x1080:r=24:d=26", "-f", "lavfi", "-i",
		"sine=f=330:d=26", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", str(vid)], check=True)
	## Canción: tranquila al principio y fuerte del segundo 40 al 60 (el «estribillo»).
	aud = d / "cancion.mp3"
	subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=f=220:d=90", "-af",
		"volume='if(between(t,40,60),1.0,0.15)':eval=frame", str(aud)], check=True)
	return {"imgs": imgs, "video": vid, "audio": aud}


def main() -> int:
	fallos: list[str] = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	rec = {"clip_1", "clip_2", "carrusel", "cuadrada", "historia"}
	bueno = plan_bueno()
	check("valida el bueno", pc.validar_plan(bueno, rec) == [], str(pc.validar_plan(bueno, rec)))
	malo = json.loads(json.dumps(bueno))
	malo["calendario"][0]["formato"] = "carrusel"
	malo["calendario"][0]["red"] = "tiktok"
	malo["calendario"][1]["recurso"] = "video_magico"
	malo["calendario"][3]["texto"] = "x" * 290
	malo["calendario"][4]["texto"] = "La app más descargada de España"
	malo["calendario"][5]["dia"] = malo["calendario"][6]["dia"]
	malo["calendario"][7]["hora"] = "7pm"
	malo["llamada"] = "Una llamada a la acción larguísima que no cabe en un botón"
	e = pc.validar_plan(malo, rec)
	for frag in ("no es sitio para un carrusel", "el recurso tiene que ser", "280 caracteres", "promesa", "una publicación por día", "HH:MM", "llamada"):
		check(f"rechaza: {frag}", any(frag in x for x in e), str(e))
	check("texto final con hashtags limpios", pc.texto_final({"texto": "Hola", "hashtags": ["#pan casero", "ñu"]}) == "Hola\n\n#pancasero #ñu")

	llm.con_router = lambda *a, **k: (plan_bueno(), "falso")
	mirar = Path(sys.argv[1]) if len(sys.argv) > 1 else None
	with tempfile.TemporaryDirectory() as t:
		d = Path(t)
		m = material(d)
		casos = {
			"video": ({"formato": "video", "titulo": "El pan que despierta al barrio", "resumen": "Vídeo de la panadería"},
				{"principal": m["imgs"][1], "imagenes": [m["imgs"][1]], "video": m["video"]}),
			"cancion": ({"formato": "cancion", "titulo": "Masa Madre", "resumen": "Rumba", "url": "https://example.com/masa"},
				{"principal": m["imgs"][0], "imagenes": [m["imgs"][0]], "audio": m["audio"]}),
			"libro": ({"formato": "libro", "titulo": "Lía y la nube que no quería llover", "resumen": "Cuento"},
				{"principal": m["imgs"][0], "imagenes": [m["imgs"][0], m["imgs"][1]], "video": m["video"]}),
			"web": ({"formato": "web", "titulo": "Panadería Lua", "resumen": "Web", "url": "https://manolorabote12.github.io/orquestador-web/s/panaderia-lua/"},
				{"principal": m["imgs"][2], "imagenes": [m["imgs"][3], m["imgs"][2], m["imgs"][3]]}),
		}
		for fmt, (c, a) in casos.items():
			pasos: list[str] = []
			r = pc.crear(c, a, d / fmt, llm.Gasto(), avisar=lambda p, e, msg: pasos.append(msg))
			ok_clips = True
			info = []
			for clip in r["clips"]:
				pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", str(clip)],
					capture_output=True, text=True)
				j = json.loads(pr.stdout)
				v = next(s for s in j["streams"] if s["codec_type"] == "video")
				dur = float(j["format"]["duration"])
				tiene_audio = any(s["codec_type"] == "audio" for s in j["streams"])
				info.append((v["width"], v["height"], round(dur, 1), tiene_audio))
				ok_clips &= v["width"] == 1080 and v["height"] == 1920 and 8 <= dur <= 22 and tiene_audio
			check(f"{fmt}: 2 clips verticales 1080x1920 de 8-22 s con sonido", len(r["clips"]) == 2 and ok_clips, str(info))
			from PIL import Image
			check(f"{fmt}: carrusel de 5 láminas 1080x1350", len(r["carrusel"]) == 5 and all(Image.open(x).size == (1080, 1350) for x in r["carrusel"]))
			check(f"{fmt}: cuadrada e historia", Image.open(r["cuadrada"]).size == (1080, 1080) and Image.open(r["historia"]).size == (1080, 1920))
			with zipfile.ZipFile(r["zip"]) as z:
				check(f"{fmt}: paquete completo", len(z.namelist()) == 11 and "calendario.md" in z.namelist(), str(z.namelist()))
			check(f"{fmt}: sin restos temporales", not (d / fmt / "_tmp").exists())
			if mirar:
				import shutil
				shutil.copytree(d / fmt, mirar / fmt, dirs_exist_ok=True)
		## La canción toma el tramo fuerte (40-60 s) como primer clip.
		ini = pc.ventanas_fuertes(m["audio"], 15.0, 2)
		check("canción: el clip sale del estribillo", 38 <= ini[0] <= 46 and abs(ini[1] - ini[0]) >= 15, str(ini))
		md = (d / "web" / "calendario.md").read_text(encoding="utf-8")
		check("calendario legible con días y textos", "Día 1:" in md and "#masamadre" in md and "Qué no hacer" in md)
	print("TODO BIEN" if not fallos else f"HAY FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
