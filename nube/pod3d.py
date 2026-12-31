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
					if n in ("ContainerConfig", "CreateGpuConfig", "Mounts", "PodRestartPolicy", "Cloud"):
						print("ESQUEMA", n, json.dumps(e)[:7000])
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


ARRANQUE = r"""
set -x
(sleep 3000; kill 1) &
cd /workspace 2>/dev/null || { mkdir -p /workspace; cd /workspace; }
mkdir -p /tmp/log; exec > >(tee /tmp/log/arranque.txt) 2>&1
(cd /tmp/log && python3 -m http.server 8000 >/dev/null 2>&1) &
git clone -q --depth 1 --branch v0.36.0 https://github.com/Comfy-Org/ComfyUI.git c || git clone -q --depth 1 --branch v0.36.0 https://github.com/comfyanonymous/ComfyUI.git c
cd c
B=https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main
baja() { mkdir -p models/$1; curl -sSfL --retry 4 -o models/$1/$(basename $2) $2 && echo "MODELO $(basename $2)" || echo "FALLO $2"; }
baja diffusion_models $B/diffusion_models/trellis_2_int8_convrot.safetensors &
baja vae $B/vae/trellis_2_shape_vae_bf16.safetensors &
baja vae $B/vae/trellis_2_texture_vae_bf16.safetensors &
baja clip_vision $B/clip_vision/dino_v3_vit_l.safetensors &
baja background_removal https://huggingface.co/Comfy-Org/BiRefNet/resolve/main/background_removal/birefnet.safetensors &
P=$!
python3 -m pip freeze | grep -E "^torch(vision|audio)?==" > /tmp/fijo.txt
python3 -m pip install -q --break-system-packages -c /tmp/fijo.txt -r requirements.txt || python3 -m pip install -q --break-system-packages -r requirements.txt
while ! { [ -f models/vae/trellis_2_texture_vae_bf16.safetensors ] && [ -z "$(jobs -r | grep baja)" ]; }; do sleep 2; done
python3 main.py --listen 0.0.0.0 --port 8188
"""


def crear(salta: int = 0) -> dict:
	from datetime import datetime, timedelta, timezone
	from desplegar import REST, ErrorRunPod, pedir
	fallo = ""
	## La 3090 es la que mejor arranca; tras cada maquina muerta se empieza por la siguiente de la lista, no por la misma.
	todas = [("COMMUNITY", "NVIDIA GeForce RTX 3090"), ("SECURE", "NVIDIA RTX A5000"), ("SECURE", "NVIDIA GeForce RTX 3090"), ("COMMUNITY", "NVIDIA GeForce RTX 4090"), ("SECURE", "NVIDIA RTX A6000"), ("SECURE", "NVIDIA GeForce RTX 4090"), ("SECURE", "NVIDIA L4")]
	for nube, g in todas[salta:] + todas[:salta]:
		if True:
			cuerpo = {"name": "orq-esqueletos", "image": "runpod/pytorch:1.0.2-cu1281-torch280-ubuntu2404", "cloud": nube, "disk": 60, "ports": ["8188/http", "8000/http"],
				"args": 'bash -c "echo $ARRANQUE | base64 -d > /tmp/a.sh && bash /tmp/a.sh"', "env": {"ARRANQUE": base64.b64encode(ARRANQUE.encode()).decode()},
				"gpu": {"id": g, "count": 1, "minCudaVersion": "12.8", "minRamPerGpu": 24},
				"stopAt": (datetime.now(timezone.utc) + timedelta(minutes=60)).strftime("%Y-%m-%dT%H:%M:%SZ"), "restarts": {"policy": "NEVER", "terminateOnExit": True}}
			try:
				p = pedir("POST", REST + "/pods", cuerpo)
				p = p.get("pod", p)
				print("pod", p.get("id"), nube, g, p.get("cost"), "$/h", flush=True)
				return p
			except ErrorRunPod as e:
				fallo = str(e)
				print("sin hueco:", nube, g, fallo[-260:], flush=True)
	raise SystemExit("No hay GPU libre: " + fallo[-300:])


def subir(base: str, ruta: Path) -> str:
	l = "----orq" + str(int(time.time()))
	cuerpo = (f'--{l}\r\nContent-Disposition: form-data; name="image"; filename="{ruta.name}"\r\nContent-Type: image/png\r\n\r\n').encode() + ruta.read_bytes() + \
		(f'\r\n--{l}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n--{l}--\r\n').encode()
	return http("POST", base + "/upload/image", cuerpo, {"Content-Type": "multipart/form-data; boundary=" + l})["name"]


def modelar(refs: list[str]) -> int:
	from desplegar import REST, pedir
	import urllib.parse
	salida = RAIZ / "app" / "public" / "rig"
	salida.mkdir(parents=True, exist_ok=True)
	limite = float(os.environ.get("ORQ_ARTE_APP_USD") or 0.5)
	pod, t0, bien = crear(), time.time(), 0
	precio = float(pod.get("cost") or 0.9)
	base, diario = (f"https://{pod['id']}-{p}.proxy.runpod.net" for p in (8188, 8000))
	usd = lambda: (time.time() - t0) / 3600 * precio  # noqa: E731
	try:
		visto = ""
		muertos = 0
		t1 = time.time()
		while True:
			## A veces la maquina muere al nacer: si el pod ya no existe o no dice nada en 6 minutos, se pide otro.
			vivo = True
			if time.time() - t1 > 40:
				try:
					pedir("GET", REST + "/pods/" + pod["id"])
				except Exception as e:  # noqa: BLE001
					vivo = "404" not in str(e)
			if (not vivo or (not visto and time.time() - t1 > 360) or time.time() - t1 > 800) and muertos < 3:
				muertos += 1
				print("pod muerto o mudo, otro:", pod["id"], int(time.time() - t1), "s", flush=True)
				if vivo:
					pedir("DELETE", REST + "/pods/" + pod["id"])
				pod, t1, visto = crear(muertos), time.time(), ""
				precio = max(precio, float(pod.get("cost") or 0.9))
				base, diario = (f"https://{pod['id']}-{p}.proxy.runpod.net" for p in (8188, 8000))
			if usd() > limite or time.time() - t0 > 2100:
				raise RuntimeError("el pod no arranca a tiempo")
			try:
				http("GET", base + "/system_stats", espera=15)
				break
			except Exception:  # noqa: BLE001
				try:
					log = http("GET", diario + "/arranque.txt", crudo=True, espera=15).decode("utf-8", "replace")
					if log[-300:] != visto:
						visto = log[-300:]
						print(int(time.time() - t0), "s ...", visto.replace("\n", " | "), flush=True)
				except Exception:  # noqa: BLE001
					pass
				time.sleep(12)
		print("ComfyUI listo a los", int(time.time() - t0), "s", flush=True)
		plantilla = (RAIZ / "fabrica" / "plantillas" / "runpod" / ("trellis2_ligero.json" if refs[0].startswith("t3_") else "trellis2_glb.json")).read_text()
		for r in refs:
			if usd() > limite:
				print("tope de gasto")
				break
			wf = json.loads(plantilla)
			wf["1"]["inputs"]["image"] = subir(base, RAIZ / "fabrica" / "pruebas" / "rig" / (r + ".png"))
			try:
				pid = http("POST", base + "/prompt", {"prompt": wf})["prompt_id"]
			except urllib.error.HTTPError as e:
				print("RECHAZADO", e.read()[:3000].decode("utf-8", "replace"))
				break
			while True:
				time.sleep(5)
				h = http("GET", base + "/history/" + pid).get(pid)
				if h:
					break
				if usd() > limite:
					break
			if not h or h.get("status", {}).get("status_str") == "error":
				print("FALLO", r, json.dumps((h or {}).get("status", {}))[-1800:])
				continue
			for sal in h["outputs"].values():
				for lista_ in sal.values():
					for f in lista_ if isinstance(lista_, list) else []:
						if isinstance(f, dict) and f.get("filename"):
							b = http("GET", base + "/view?" + urllib.parse.urlencode({"filename": f["filename"], "subfolder": f.get("subfolder", ""), "type": f.get("type", "output")}), crudo=True, espera=180)
							(salida / (r + Path(f["filename"]).suffix)).write_bytes(b)
							bien += f["filename"].endswith(".glb")
			print(r, int(time.time() - t0), "s", round(usd(), 4), "$", flush=True)
	except Exception as e:  # noqa: BLE001
		print("ERROR", type(e).__name__, str(e)[:600])
		try:
			print(http("GET", diario + "/arranque.txt", crudo=True, espera=20).decode("utf-8", "replace")[-6000:])
		except Exception:  # noqa: BLE001
			pass
	finally:
		for _ in range(5):
			try:
				pedir("DELETE", REST + "/pods/" + pod["id"])
				print("pod borrado; gasto", round(usd(), 4), "$")
				break
			except Exception as e:  # noqa: BLE001
				print("BORRANDO", str(e)[:200])
				time.sleep(5)
	return 0 if bien else 1


if __name__ == "__main__":
	if sys.argv[1] == "sonda":
		sonda()
	elif sys.argv[1].startswith("cierra"):
		# cierra,id1,id2: borra solo esos pods y dice cuales siguen vivos.
		from desplegar import REST, lista, pedir
		for i in sys.argv[1].split(",")[1:]:
			try:
				print("cierro", i, pedir("DELETE", REST + "/pods/" + i))
			except Exception as e:  # noqa: BLE001
				print("ya no estaba", i, str(e)[:80])
		print("VIVOS", [(p["id"], p.get("name")) for p in lista("/pods")])
	elif sys.argv[1] == "limpiar":
		from desplegar import REST, lista, pedir
		for p in lista("/pods"):
			if p.get("name") == "orq-esqueletos":
				print("borro", p["id"], pedir("DELETE", REST + "/pods/" + p["id"]))
	else:
		sys.exit(modelar(sys.argv[1].split(",")))
