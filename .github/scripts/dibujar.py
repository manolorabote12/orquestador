"""Dibujar por prompting (15 nov, «lo hacemos con RunPod y prompting»): un lote de piezas con sus
prompts en el endpoint de imagenes, para probar arte (interfaz, mapas, retratos) sin fabricar nada.

	ORQ_COMFY=runpod://<endpoint> python3 .github/scripts/dibujar.py lote.json carpeta_salida

lote.json: {"estilo": "texto de estilo comun", "chroma": "#FF00FF"?, "piezas": [
	{"id": "fondo", "prompt": "...", "ancho": 864, "alto": 1536, "motor": "qwen"|"zimage", "recorte": false, "semilla": 7}]}
recorte=true: se pide sobre el croma y se quita el fondo (piezas sueltas: iconos, marcos...).
"referencia": "<id de una pieza anterior del lote>" la pinta EDITANDO esa pieza (FLUX.2 klein; "editor": "qwen" para
Qwen-Image-Edit si esta en el volumen) en vez de crearla de cero: el mismo personaje u objeto en otra pose, otro
color o otra escena sin que cambie de diseno. Es lo que hace coherente un juego entero (29 nov).
Salida: <id>.png por pieza e informe.json (coste y fallos). Lo usa animaciones.yml (accion dibujar).
"""

import io
import json
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "fabrica"
sys.path.insert(0, str(RAIZ))

from PIL import Image  # noqa: E402

from arte import post  # noqa: E402
from arte.runpod import TopeGPU, cliente as hacer_cliente  # noqa: E402
import os  # noqa: E402


def main() -> int:
	lote = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
	out = Path(sys.argv[2])
	out.mkdir(parents=True, exist_ok=True)
	cli = hacer_cliente(os.environ["ORQ_COMFY"])
	if hasattr(cli, "timeout"):
		cli.timeout = 600.0
	flujos = {m: json.loads((RAIZ / "plantillas" / "runpod" / f"crear_{m}.json").read_text(encoding="utf-8")) for m in ("qwen", "zimage")}
	editores = {m: json.loads((RAIZ / "plantillas" / "runpod" / f"editar_{m}.json").read_text(encoding="utf-8")) for m in ("klein", "qwen")}
	crudos: dict[str, bytes] = {}  # imagen tal cual salio (con su croma): es la referencia de sus variaciones
	chroma_hex = str(lote.get("chroma", "#FF00FF")).upper()
	chroma = tuple(int(chroma_hex[i:i + 2], 16) for i in (1, 3, 5))
	nombre_chroma = {"#FF00FF": "pure magenta", "#00FF00": "pure green"}.get(chroma_hex, chroma_hex)
	inf: dict = {"piezas": {}, "fallos": {}}
	t0 = time.time()
	for i, p in enumerate(lote["piezas"]):
		## Cada pieza puede llevar su propio estilo (los iconos sin el paisaje del fondo: si no, salen con escena).
		est = str(p.get("estilo", lote.get("estilo", "")))
		prompt = (est + ". " if est else "") + str(p["prompt"])
		if p.get("recorte"):
			prompt += f", isolated, centered, on a plain solid flat {nombre_chroma} background, no shadow, no text"
		ref = p.get("referencia")
		if ref and ref not in crudos:
			inf["fallos"][p["id"]] = f"referencia «{ref}» no pintada antes en el lote"
			continue
		semilla = int(p.get("semilla", 1000 + 37 * i))
		img, resto, repintes, parar = None, 9.0, 0, False
		## 29 nov: una pieza recortada que sale con restos de fondo (el «magenta» pintado granate o rosa con
		## manchas) se repinta con otra semilla hasta 2 veces y se queda la mas limpia.
		for intento in range(3 if p.get("recorte") else 1):
			sem = (semilla + 7919 * intento) % 100000
			try:
				if ref:
					subida = cli.subir_imagen(f"{ref}_ref.png", crudos[ref])
					datos = cli.generar(editores[str(p.get("editor", "klein"))], {"PROMPT": prompt, "SEED": sem, "REF1": subida})[0]
				else:
					datos = cli.generar(flujos[str(p.get("motor", "qwen"))], {"PROMPT": prompt, "SEED": sem,
						"ANCHO": int(p.get("ancho", 1024)), "ALTO": int(p.get("alto", 1024))})[0]
			except TopeGPU as e:
				inf["fallos"][p["id"]] = str(e)
				parar = True
				break
			except Exception as e:  # noqa: BLE001 - una pieza que falla no para las demas
				inf["fallos"][p["id"]] = str(e)[:300]
				break
			cand = Image.open(io.BytesIO(datos)).convert("RGBA")
			r = 0.0
			if p.get("recorte"):
				cand = post.limpiar_magenta(post.quitar_fondo_borde(post.quitar_fondo(cand, chroma)))
				r = post.resto_fondo(cand)
				bb = post.caja(cand)
				if bb:
					cand = cand.crop(bb)
			if r < resto:
				img, resto = cand, r
				crudos[p["id"]] = datos
			if r <= post.RESTO_MAXIMO:
				break
			repintes += 1
		if parar and img is None:
			break
		if img is None:
			continue
		inf["fallos"].pop(p["id"], None)
		img.save(out / f"{p['id']}.png")
		inf["piezas"][p["id"]] = {"tam": list(img.size), **({"referencia": ref} if ref else {}),
			**({"repintes": repintes, "resto": round(resto, 3)} if repintes else {})}
		print(f"[dibujar] {p['id']}: {img.size}", flush=True)
	inf["segundos"] = round(time.time() - t0, 1)
	inf["usd"] = round(float(getattr(cli, "usd", 0.0)), 4)
	(out / "informe.json").write_text(json.dumps(inf, indent=1, ensure_ascii=False), encoding="utf-8")
	print(json.dumps(inf, ensure_ascii=False))
	return 0 if inf["piezas"] else 1


if __name__ == "__main__":
	sys.exit(main())
