"""Prueba real del videoclip SIN la IA de texto: una canción del repo (lote: audio, letra, titulo), un plan fijo y los
planos pintados y animados de verdad en RunPod (Qwen-Image y Wan 2.2), con Whisper para los tiempos de la letra.

	ORQ_COMFY=runpod://<endpoint> python3 .github/scripts/videoclip_prueba.py lote.json carpeta_salida
lote.json: {"audio": "app/public/demo/cancion.mp3", "letra": "app/public/demo/letra.txt", "titulo", "idioma", "formato", "plan": {...}}
"""

import json
import os
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "fabrica"))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from cancion import estudio_cancion as ec  # noqa: E402
from cancion import videoclip as vc  # noqa: E402


def main() -> int:
	lote = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	audio = REPO / lote["audio"]
	letra = (REPO / lote["letra"]).read_text(encoding="utf-8")
	errores = vc.validar_plan(lote["plan"])
	if errores:
		print("Plan no valido:", errores)
		return 1
	t0 = time.time()
	oido = ec.transcribir(audio, lote.get("idioma", "es"))
	lineas = ec.lineas_con_tiempos(letra, oido["palabras"])
	print(f"{len(lineas)} lineas con tiempos", flush=True)
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	if hasattr(cli, "timeout"):
		cli.timeout = 900.0
	inf = vc.crear({"titulo": lote["titulo"], "letra": letra}, lineas, audio, ec._duracion(audio), out, vc.motores_runpod(cli), lote["plan"],
		lote.get("formato", "horizontal"), lote.get("letra_en_pantalla", True), avisar=lambda p, e, m: print(f"[{p}] {m}", flush=True))
	inf = {"planos": inf["planos"], "cortes": inf["cortes"], "segundos": round(time.time() - t0)}
	(out / "informe.json").write_text(json.dumps(inf, indent=1), encoding="utf-8")
	print(json.dumps(inf))
	return 0


if __name__ == "__main__":
	sys.exit(main())
