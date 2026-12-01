"""Prueba real de la receta «cómic» SIN la IA de texto: un guion fijo (lote) dibujado de verdad en RunPod
(Qwen-Image para fichas y viñetas sin personaje, FLUX.2 klein desde la ficha), rotulado y maquetado.

	ORQ_COMFY=runpod://<imagenes> python3 .github/scripts/comic_prueba.py lote.json carpeta_salida
"""

import json
import os
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "fabrica"
sys.path.insert(0, str(RAIZ))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from comic import estudio_comic as ec  # noqa: E402
from director import llm  # noqa: E402


def main() -> int:
	c = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	errores = ec.validar_comic(c)
	if errores:
		print("Guion no valido:", errores)
		return 1
	ec.escribir = lambda idea, entrevista, gasto: dict(c, critica={"nota": "fija"})
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	if hasattr(cli, "timeout"):
		cli.timeout = 900.0
	gasto = llm.Gasto()
	motores = ec.motores_runpod(cli, gasto)
	motores.pop("revisar")
	inf: dict = {}
	ok = False
	try:
		r = ec.crear(c["titulo"], {}, out, motores, gasto, autor="Orquestador",
			avisar=lambda paso, estado, mensaje: print(f"[{paso}] {mensaje}", flush=True))
		inf = {k: (str(v) if isinstance(v, Path) else v) for k, v in r.items() if k != "paginas_img"}
		ok = True
	except Exception as e:  # noqa: BLE001
		import traceback
		traceback.print_exc()
		inf["error"] = str(e)[:500]
	inf["usd_gpu"] = round(float(getattr(cli, "usd", 0.0)), 4)
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False, default=str), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False, default=str)[:1500])
	return 0 if ok else 1


if __name__ == "__main__":
	sys.exit(main())
