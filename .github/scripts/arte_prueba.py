"""Prueba real del arte SIN la IA de texto: un plan fijo (lote) pintado en RunPod (Qwen-Image) con su pack de plataformas.

	ORQ_COMFY=runpod://<ep> python3 .github/scripts/arte_prueba.py lote.json carpeta
"""

import json
import os
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "fabrica"))

from arte.runpod import cliente as hacer_cliente  # noqa: E402
from director import llm  # noqa: E402
from lamina import estudio_arte as ea  # noqa: E402


def main() -> int:
	plan = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	if hasattr(cli, "timeout"):
		cli.timeout = 900.0
	motores = ea.motores_runpod(cli, llm.Gasto())
	motores.pop("revisar")
	r = ea.crear("", {}, out, motores, llm.Gasto(), plan=plan, avisar=lambda p, e, m: print(f"[{p}] {m}", flush=True))
	print(json.dumps({k: str(v) for k, v in (r.get("pack") or {}).items()}, ensure_ascii=False))
	return 0


if __name__ == "__main__":
	sys.exit(main())
