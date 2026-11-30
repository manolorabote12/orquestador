"""Vuelve a escuchar las tomas de una prueba de canción (rama dibujos) con varios ajustes de Whisper, sin gastar GPU.

	python3 .github/scripts/escuchar_prueba.py lote.json carpeta_con_tomas
"""

import json
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "fabrica"
sys.path.insert(0, str(RAIZ))

from cancion import estudio_cancion as ec  # noqa: E402

c = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
for wav in sorted(Path(sys.argv[2]).glob("toma_*.wav")):
	for modelo, vad in (("small", False), ("medium", False)):
		t0 = time.time()
		o = ec.transcribir(wav, c["idioma"], modelo, vad)
		print(f"{wav.name} {modelo} vad={vad}: wer={ec.wer(c['letra'], o['texto']):.2f} ({time.time() - t0:.0f} s) | {o['texto'][:400]}", flush=True)
