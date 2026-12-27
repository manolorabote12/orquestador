"""Videoclip con historia y personajes fijos, por pasos (27 dic, «Carmelo»): cada paso es un lote aparte para poder
mirar el resultado antes de pagar el siguiente.

	{"paso": "cancion", ...}  tomas cantadas + palabras con tiempos de cada una
	{"paso": "fichas",  "estilo", "personajes": {id: descripcion}}  una ficha por personaje (Qwen-Image)
	{"paso": "planos",  "estilo", "fichas": carpeta, "personajes", "planos": [{"id", "quienes": [ids], "prompt"}]}  (klein con ficha)
	{"paso": "animar",  "planos": [{"id", "imagen", "prompt", "fotogramas"}]}  clips mp4 (Wan 2.2)

	ORQ_COMFY=runpod://<endpoint> python3 .github/scripts/clip_historia.py lote.json carpeta_salida
"""

import io
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "fabrica"))

from PIL import Image  # noqa: E402

from arte.runpod import TopeGPU, cliente as hacer_cliente  # noqa: E402

PLANTILLAS = REPO / "fabrica" / "plantillas" / "runpod"


def flujo(nombre: str) -> dict:
	return json.loads((PLANTILLAS / nombre).read_text(encoding="utf-8"))


def cancion(l: dict, out: Path, cli, inf: dict) -> None:
	from arte import musica_ia
	from cancion import estudio_cancion as ec
	for i in range(int(l.get("tomas", 3))):
		s = int(l.get("semilla", 5151)) + 7919 * i
		a = musica_ia.decodificar(cli.generar(flujo("musica_acestep.json"), ec.valores_cancion(l, s))[0])
		wav = ec.guardar_wav(a, Path(tempfile.mkdtemp()) / f"toma_{i + 1}.wav")
		oido = ec.transcribir(wav, "es")
		subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-b:a", "320k", str(out / f"toma_{i + 1}.mp3")], check=True)
		w = round(ec.wer(l["letra"], oido["texto"]), 3)
		(out / f"toma_{i + 1}.json").write_text(json.dumps(oido, ensure_ascii=False), encoding="utf-8")
		inf["piezas"][f"toma_{i + 1}"] = {"wer": w, "problemas": musica_ia.revisar(a, float(l["segundos"]) * 0.85)}
		print(f"toma {i + 1}: wer {w}", flush=True)


def fichas(l: dict, out: Path, cli, inf: dict) -> None:
	for k, (pid, desc) in enumerate(l["personajes"].items()):
		p = f"{l['estilo']}. Full body character design of {desc}. Standing, front three-quarter view, centered, plain white background, no text."
		d = cli.generar(flujo("crear_qwen.json"), {"PROMPT": p, "SEED": int(l.get("semilla", 77)) + 7 * k, "ANCHO": 1024, "ALTO": 1024})[0]
		Image.open(io.BytesIO(d)).convert("RGB").save(out / f"{pid}.png")
		inf["piezas"][pid] = 1


def planos(l: dict, out: Path, cli, inf: dict) -> None:
	from comic.estudio_comic import con_lienzo
	f = {p: Image.open(REPO / l["fichas"] / f"{p}.png").convert("RGB") for p in l["personajes"]}
	for k, pl in enumerate(l["planos"]):
		q = pl.get("quienes") or []
		s = int(pl.get("semilla", 300 + 31 * k))
		if q:
			hoja = Image.new("RGB", (1024 * len(q), 1024), (255, 255, 255))
			for i, p in enumerate(q):
				hoja.paste(f[p].resize((1024, 1024)), (1024 * i, 0))
			nombre = "hoja_" + "_".join(q) + ".png"
			b = io.BytesIO()
			hoja.save(b, "PNG")
			cli.subir_imagen(nombre, b.getvalue())
			lado = ["on the left", "in the middle", "on the right"] if len(q) == 3 else ["on the left", "on the right"]
			quien = " ".join((f"The character {lado[i]} of the reference is" if len(q) > 1 else "The character in the reference is")
				+ f" {p.upper()}: {l['personajes'][p]}." for i, p in enumerate(q))
			t = f"New scene: {pl['prompt']}. {quien} Keep exactly the same faces, colors, hair and clothes. {l['estilo']}. Full bleed scene with a complete detailed background, no white background, no text, no letters."
			d = cli.generar(con_lienzo(flujo("editar_klein.json"), 1280, 736), {"PROMPT": t, "SEED": s, "REF1": nombre,
				"Escala 1 MP": {"megapixels": 1.0, "upscale_method": "lanczos"}})[0]
		else:
			d = cli.generar(flujo("crear_qwen.json"), {"PROMPT": f"{pl['prompt']}. {l['estilo']}. No text, no letters.", "SEED": s, "ANCHO": 1280, "ALTO": 736})[0]
		Image.open(io.BytesIO(d)).convert("RGB").save(out / f"{pl['id']}.jpg", quality=95)
		inf["piezas"][pl["id"]] = s
		print(pl["id"], flush=True)


def animar(l: dict, out: Path, cli, inf: dict) -> None:
	from arte import animar as an
	from video.estudio_video import NEGATIVO_VIDEO
	for k, pl in enumerate(l["planos"]):
		s = int(pl.get("semilla", 900 + 31 * k))
		b = io.BytesIO()
		Image.open(REPO / pl["imagen"]).convert("RGB").resize((832, 480), Image.LANCZOS).save(b, "PNG")
		nombre = f"{pl['id']}_{s}.png"
		cli.subir_imagen(nombre, b.getvalue())
		v = cli.generar(flujo("animar_wan.json"), {"PROMPT": f"{pl['prompt']}. {l['estilo']}", "NEGATIVO": {"text": NEGATIVO_VIDEO + ", realistic, 3d render"},
			"SEED": s, "REF1": nombre, "ANCHO": {"width": 832, "height": 480, "length": int(pl.get("fotogramas", 65))},
			"SALIDA": {"lossless": False, "quality": 92}})[0]
		tmp = Path(tempfile.mkdtemp())
		fr = an.frames_webp(v)
		for i, im in enumerate(fr):
			im.convert("RGB").save(tmp / f"{i:04d}.png")
		subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", "16", "-i", str(tmp / "%04d.png"), "-c:v", "libx264", "-crf", "12",
			"-pix_fmt", "yuv420p", str(out / f"{pl['id']}.mp4")], check=True)
		inf["piezas"][pl["id"]] = {"fotogramas": len(fr), "usd_acumulado": round(cli.usd, 3)}
		print(pl["id"], round(cli.usd, 3), flush=True)


def main() -> int:
	l = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	cli.timeout = 900.0
	inf: dict = {"piezas": {}}
	try:
		{"cancion": cancion, "fichas": fichas, "planos": planos, "animar": animar}[l["paso"]](l, out, cli, inf)
	except TopeGPU as e:
		inf["tope"] = str(e)
	except Exception as e:  # noqa: BLE001 - lo hecho hasta aquí se sube igual
		inf["error"] = str(e)[:500]
	inf["usd"] = round(cli.usd, 4)
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False))
	return 0 if inf["piezas"] else 1


if __name__ == "__main__":
	sys.exit(main())
