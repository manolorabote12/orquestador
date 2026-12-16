"""Limpieza del almacén (16 dic): borra los archivos de «juegos» que ningún proyecto usa (intentos fallidos y versiones
viejas). Los elige la base de datos (almacen_huerfanos), con al menos N días de antigüedad.

	python fabrica/limpiar_almacen.py [--dias 7] [--mirar]
"""

import json
import os
import sys
import urllib.request


def _pedir(metodo: str, ruta: str, cuerpo: dict | None = None) -> object:
	base = os.environ["SUPABASE_URL"].rstrip("/")
	clave = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
	req = urllib.request.Request(base + ruta, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None,
		headers={"apikey": clave, "Authorization": f"Bearer {clave}", "Content-Type": "application/json"})
	with urllib.request.urlopen(req, timeout=120) as r:
		t = r.read()
	return json.loads(t) if t else None


def main() -> int:
	dias = int(sys.argv[sys.argv.index("--dias") + 1]) if "--dias" in sys.argv else 7
	mirar = "--mirar" in sys.argv
	total_n, total_b = 0, 0
	for _ in range(50):
		filas = _pedir("POST", "/rest/v1/rpc/almacen_huerfanos", {"p_dias": dias, "p_limite": 500}) or []
		if not filas:
			break
		nombres = [f["nombre"] for f in filas]
		b = sum(int(f.get("bytes") or 0) for f in filas)
		if mirar:
			for f in filas[:40]:
				print(f"  {f['nombre']}  ({int(f.get('bytes') or 0) / 1e6:.1f} MB)")
			total_n, total_b = len(filas), b
			break
		_pedir("DELETE", "/storage/v1/object/juegos", {"prefixes": nombres})
		total_n += len(nombres)
		total_b += b
		print(f"Borrados {len(nombres)} archivos ({b / 1e6:.0f} MB)", flush=True)
	print(f"{'Se borrarían' if mirar else 'Borrados en total'}: {total_n} archivos, {total_b / 1e9:.2f} GB")
	return 0


if __name__ == "__main__":
	sys.exit(main())
