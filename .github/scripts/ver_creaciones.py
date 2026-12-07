"""Baja lo que la fábrica entregó en los últimos encargos (para revisarlo a mano) y saca capturas de webs y apps.

	python3 .github/scripts/ver_creaciones.py <desde ISO> <carpeta_salida>

Necesita SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Solo baja lo ligero de cada formato (nada de vídeos de más de 60 MB).
"""
import json
import os
import sys
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

URL = os.environ["SUPABASE_URL"].rstrip("/")
K = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
H = {"apikey": K, "Authorization": "Bearer " + K, "User-Agent": "Orquestador/1.0"}
CLAVES = ("sitio", "portada", "miniatura", "audio", "pdf", "letra", "guion", "texto_post", "hoja_marca", "variantes", "paginas_img", "video", "icono", "capturas")


def pedir(ruta: str) -> bytes:
	with urllib.request.urlopen(urllib.request.Request(URL + ruta, headers=H), timeout=300) as r:
		return r.read()


def bajar(ruta: str, destino: Path) -> None:
	destino.parent.mkdir(parents=True, exist_ok=True)
	destino.write_bytes(pedir("/storage/v1/object/juegos/" + urllib.parse.quote(ruta)))


def main() -> int:
	desde, sal = sys.argv[1], Path(sys.argv[2])
	q = urllib.parse.urlencode({"select": "id,status,detail,project_id,provider_cost_usd", "created_at": f"gte.{desde}", "status": "eq.done", "order": "created_at"})
	trabajos = json.loads(pedir(f"/rest/v1/jobs?{q}"))
	resumen = []
	for t in trabajos:
		if not t.get("project_id"):
			continue
		p = json.loads(pedir(f"/rest/v1/projects?select=title,files&id=eq.{t['project_id']}"))[0]
		f = p["files"] or {}
		modo = (t.get("detail") or {}).get("modo") or "juego"
		d = sal / f"{modo}_{t['id'][:8]}"
		bajados = []
		for k in CLAVES:
			v = f.get(k)
			for i, ruta in enumerate(v if isinstance(v, list) else [v] if isinstance(v, str) else []):
				if not isinstance(ruta, str) or not ruta:
					continue
				if k == "video" and modo not in ("video",):
					continue
				nombre = f"{k}{'_' + str(i + 1) if isinstance(v, list) else ''}{Path(ruta).suffix}"
				try:
					bajar(ruta, d / nombre)
					if (d / nombre).stat().st_size > 60_000_000:
						(d / nombre).unlink()
						continue
					bajados.append(nombre)
				except Exception as e:  # noqa: BLE001
					print(f"  no pude bajar {ruta}: {e}")
				if k in ("variantes", "paginas_img", "capturas") and i >= 7:
					break
		if (d / "sitio.zip").exists():
			with zipfile.ZipFile(d / "sitio.zip") as z:
				z.extractall(d / "sitio")
		resumen.append({"modo": modo, "titulo": p["title"], "coste": t.get("provider_cost_usd"), "carpeta": d.name, "archivos": bajados})
		print(f"{modo}: {p['title']} -> {len(bajados)} archivos")
	(sal / "resumen.json").write_text(json.dumps(resumen, indent=1, ensure_ascii=False), encoding="utf-8")
	return 0


if __name__ == "__main__":
	sys.exit(main())
