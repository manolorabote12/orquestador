"""Prueba real de la receta «vídeo» SIN la IA de texto: un guion fijo (lote) producido de verdad en RunPod (Qwen-Image,
Wan 2.2, Qwen3-TTS y ACE-Step), con el bot oyente (Whisper) y el montaje completo. Para ver la calidad.

	ORQ_COMFY=runpod://<imagenes> ORQ_VOCES=runpod://<voces> python3 .github/scripts/video_prueba.py lote.json carpeta_salida
lote.json: el guion (mismo esquema que escribe la IA: titulo, escenas, voz, estilo_visual, musica, formato...)
"""

import json
import os
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "fabrica"
sys.path.insert(0, str(RAIZ))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from director import llm  # noqa: E402
from video import estudio_video as ev  # noqa: E402


def main() -> int:
	g = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	errores = ev.validar_guion(g, g.get("tramo", "medio"))
	if errores:
		print("Guion no valido:", errores)
		return 1
	ev.guionizar = lambda idea, entrevista, gasto, formato=None: dict(g, critica={"nota": "fija"})
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	voz = hacer_cliente(os.environ["ORQ_VOCES"])
	for c in (cli, voz):
		if hasattr(c, "timeout"):
			c.timeout = 900.0
	gasto = llm.Gasto()
	motores = ev.motores_runpod(cli, voz, gasto)
	motores.pop("revisar")  # sin saldo de texto: el revisor con ojos se prueba aparte
	inf: dict = {}
	try:
		r = ev.crear(g["titulo"], {}, out, motores, gasto, g.get("formato"),
			avisar=lambda paso, estado, mensaje: print(f"[{paso}] {mensaje}", flush=True))
		inf = {k: (str(v) if isinstance(v, Path) else v) for k, v in r.items()}
		shutil.rmtree(out / "trabajo" / "mudo.mp4", ignore_errors=True)
		for f in (out / "trabajo").glob("tramo_*.mp4"):
			f.unlink()
		for f in (out / "trabajo").glob("voz_*.wav"):
			f.unlink()
		(out / "trabajo" / "mezcla.wav").unlink(missing_ok=True)
		(out / "trabajo" / "mudo.mp4").unlink(missing_ok=True)
		ok = True
	except Exception as e:  # noqa: BLE001
		import traceback
		traceback.print_exc()
		inf["error"] = str(e)[:500]
		ok = False
	inf["usd_gpu"] = round(float(getattr(cli, "usd", 0.0)) + float(getattr(voz, "usd", 0.0)), 4)
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False, default=str)[:1500])
	return 0 if ok else 1


if __name__ == "__main__":
	sys.exit(main())
