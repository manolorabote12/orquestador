"""Prueba real de la receta «cuento» SIN la IA de texto: un cuento fijo (lote) ilustrado de verdad en RunPod
(Qwen-Image + Qwen-Image-Edit), narrado con Qwen3-TTS y comprobado por Whisper, con la maquetación completa.

	ORQ_COMFY=runpod://<imagenes> ORQ_VOCES=runpod://<voces> python3 .github/scripts/libro_prueba.py lote.json carpeta_salida
"""

import json
import os
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "fabrica"
sys.path.insert(0, str(RAIZ))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from director import llm  # noqa: E402
from libro import estudio_libro as el  # noqa: E402


def main() -> int:
	c = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	errores = el.validar_cuento(c)
	if errores:
		print("Cuento no valido:", errores)
		return 1
	el.escribir = lambda idea, entrevista, gasto: dict(c, critica={"nota": "fija"})
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	voz = hacer_cliente(os.environ["ORQ_VOCES"])
	for x in (cli, voz):
		if hasattr(x, "timeout"):
			x.timeout = 900.0
	gasto = llm.Gasto()
	motores = el.motores_runpod(cli, voz, gasto)
	motores.pop("revisar")
	inf: dict = {}
	ok = False
	try:
		r = el.crear(c["titulo"], {}, out, motores, gasto, autor="Orquestador",
			avisar=lambda paso, estado, mensaje: print(f"[{paso}] {mensaje}", flush=True))
		inf = {k: (str(v) if isinstance(v, Path) else v) for k, v in r.items()}
		for patron in ("tramo_*.mp4", "voz_*.wav", "lamina_*.png", "mezcla.wav", "mudo.mp4"):
			for f in (out / "trabajo").glob(patron):
				f.unlink()
		ok = True
	except Exception as e:  # noqa: BLE001
		import traceback
		traceback.print_exc()
		inf["error"] = str(e)[:500]
	inf["usd_gpu"] = round(float(getattr(cli, "usd", 0.0)) + float(getattr(voz, "usd", 0.0)), 4)
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False, default=str)[:1500])
	return 0 if ok else 1


if __name__ == "__main__":
	sys.exit(main())
