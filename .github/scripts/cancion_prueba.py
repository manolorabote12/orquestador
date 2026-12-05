"""Prueba real de la receta «canción» SIN la IA de texto: una letra fija (lote) cantada en ACE-Step (RunPod), el bot
oyente con Whisper de verdad, máster, portada provisional y vídeo con la letra. Para oír la calidad de la voz.

	ORQ_COMFY=runpod://<endpoint> python3 .github/scripts/cancion_prueba.py lote.json carpeta_salida
lote.json: {"titulo", "letra", "etiquetas", "bpm", "tonalidad", "idioma", "segundos"}
"""

import json
import os
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "fabrica"
sys.path.insert(0, str(RAIZ))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from cancion import estudio_cancion as ec  # noqa: E402


def main() -> int:
	lote = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	## Varios géneros de una vez (5 dic): {"canciones": [{...}, ...]} -> una carpeta por canción.
	if "canciones" in lote:
		fallos = 0
		for i, c in enumerate(lote["canciones"]):
			fallos += una(c, Path(sys.argv[2]) / f"{i + 1:02d}_{c.get('id', 'cancion')}")
		return 1 if fallos == len(lote["canciones"]) else 0
	return una(lote, Path(sys.argv[2]))


def una(c: dict, out: Path) -> int:
	out.mkdir(parents=True, exist_ok=True)
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	if hasattr(cli, "timeout"):
		cli.timeout = 900.0
	flujo = json.loads((RAIZ / "plantillas" / "runpod" / "musica_acestep.json").read_text(encoding="utf-8"))
	inf: dict = {}
	try:
		audio, oido, tomas = ec.cantar(c, cli, flujo, out, 5151)
		inf["tomas"] = tomas
		inf["oido"] = oido["texto"]
		cruda = ec.guardar_wav(audio, out / "cruda.wav")
		master = ec.masterizar(cruda, out, c["titulo"])
		from PIL import Image
		tapa = ec.portada(Image.new("RGB", (1024, 1024), (120, 60, 140)), c["titulo"], out / "portada.jpg")
		lineas = ec.lineas_con_tiempos(c["letra"], oido["palabras"])
		ec.video_letra(master["mp3"], tapa, lineas, c["titulo"], out / "video_letra.mp4")
		inf["lineas_sincronizadas"] = len(lineas)
		(out / "cruda.wav").unlink(missing_ok=True)
		for f in out.glob("toma_*.wav"):
			f.unlink()
		master["wav"].unlink(missing_ok=True)
		ok = True
	except Exception as e:  # noqa: BLE001
		inf["error"] = str(e)[:500]
		inf["tomas"] = getattr(e, "informe", None)
		ok = False
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False)[:1500])
	return 0 if ok else 1


if __name__ == "__main__":
	sys.exit(main())
