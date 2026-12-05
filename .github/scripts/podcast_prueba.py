"""Prueba real del pódcast SIN la IA de texto: un guion fijo (lote) grabado de verdad en RunPod (Qwen3-TTS diseña cada
voz, Chatterbox la clona en cada frase, ACE-Step la sintonía, Qwen-Image la portada) con Whisper comprobando las voces.

	ORQ_COMFY=runpod://<ep> ORQ_VOCES=runpod://<ep_voces> python3 .github/scripts/podcast_prueba.py lote.json carpeta
"""

import json
import os
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "fabrica"))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from director import llm  # noqa: E402
from podcast import estudio_podcast as ep  # noqa: E402


def main() -> int:
	g = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	voz = hacer_cliente(os.environ["ORQ_VOCES"])
	for c in (cli, voz):
		if hasattr(c, "timeout"):
			c.timeout = 900.0
	t0 = time.time()
	r = ep.crear("", {}, out, ep.motores_runpod(cli, voz, llm.Gasto()), llm.Gasto(), avisar=lambda p, e, m: print(f"[{p}] {m}", flush=True), guion=g)
	inf = {"duracion": round(r["duracion"], 1), "capitulos": r["capitulos"], "segundos": round(time.time() - t0)}
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False))
	return 0


if __name__ == "__main__":
	sys.exit(main())
