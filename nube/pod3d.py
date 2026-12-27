"""Modelos 3D de personajes con TRELLIS.2 en un pod temporal de RunPod (no toca los endpoints de la fabrica).

	python nube/pod3d.py sonda            mira como se crean pods con la API actual y cuanto cuestan (no gasta)
	python nube/pod3d.py ref1,ref2,...    fabrica/pruebas/rig/<ref>.png -> app/public/rig/<ref>.glb

El pod se borra siempre al acabar, aunque algo falle. Tope: ORQ_ARTE_APP_USD dolares (tiempo x precio por hora).
"""

import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
RAIZ = Path(__file__).resolve().parents[1]
GQL = "https://api.runpod.io/graphql"
UA = "Orquestador/1.0 (+https://github.com)"


def http(metodo: str, url: str, cuerpo=None, cab=None, crudo=False, espera=60):
	datos = cuerpo if isinstance(cuerpo, (bytes, type(None))) else json.dumps(cuerpo).encode()
	req = urllib.request.Request(url, method=metodo, data=datos, headers={"User-Agent": UA, "Content-Type": "application/json", **(cab or {})})
	with urllib.request.urlopen(req, timeout=espera) as r:
		b = r.read()
	return b if crudo else (json.loads(b) if b.strip() else {})


def gql(consulta: str, variables=None):
	r = http("POST", GQL, {"query": consulta, "variables": variables or {}}, {"Authorization": "Bearer " + os.environ["RUNPOD_API_KEY"]})
	if r.get("errors"):
		raise RuntimeError(json.dumps(r["errors"])[:900])
	return r["data"]


def sonda() -> None:
	aut = {"Authorization": "Bearer " + os.environ["RUNPOD_API_KEY"]}
	for u in ("https://api.runpod.io/v2/openapi.json", "https://api.runpod.io/v2/pods"):
		try:
			b = http("GET", u, None, aut, crudo=True)
			print(u, len(b))
			if "openapi" in u:
				d = json.loads(b)
				print(json.dumps(d["paths"].get("/pods") or d["paths"].get("/v2/pods"))[:3000])
				for n, e in d.get("components", {}).get("schemas", {}).items():
					if "pod" in n.lower() and ("create" in n.lower() or "input" in n.lower() or "request" in n.lower()):
						print("ESQUEMA", n, json.dumps(e)[:6000])
			else:
				print(b[:600])
		except urllib.error.HTTPError as e:
			print(u, e.code, e.read()[:300])
	try:
		d = gql("query { gpuTypes { id memoryInGb communityPrice securePrice communitySpotPrice } myself { clientBalance } }")
		print("SALDO", d["myself"])
		for g in d["gpuTypes"]:
			if 24 <= (g["memoryInGb"] or 0) <= 48:
				print(g)
	except Exception as e:  # noqa: BLE001
		print("graphql", type(e).__name__, str(e)[:600])


if __name__ == "__main__":
	if sys.argv[1] == "sonda":
		sonda()
