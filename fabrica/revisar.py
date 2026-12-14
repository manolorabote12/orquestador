"""Revisar una creación con ojos (14 dic): baja lo que se entregó y deja capturas para mirarlas.

Lo lanza el flujo «Revisar creación» (.github/workflows/revisar.yml). Sirve para comprobar de verdad cómo ha quedado un
juego, una web o una app (no solo la nota del crítico) y mejorar la fábrica con lo que se ve.

	python3 fabrica/revisar.py descargar <projects.id> <carpeta>   -> deja <carpeta>/tipo.txt = juego | sitio
	python3 fabrica/revisar.py sitio <carpeta_sitio> <salida>      -> capturas de una web o app (móvil y ordenador)
	python3 fabrica/revisar.py guardar <projects.id> <capturas>     -> hojas de contactos a la tabla privada «revisiones»
"""

from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import apk_grande  # noqa: E402


def descargar(pid: str, carpeta: Path) -> str:
	files = apk_grande.proyecto(pid).get("files") or {}
	carpeta.mkdir(parents=True, exist_ok=True)
	if files.get("formato") in ("web", "app") and files.get("sitio"):
		z = carpeta / "sitio.zip"
		z.write_bytes(apk_grande._pedir("GET", f"/storage/v1/object/juegos/{files['sitio']}"))
		with zipfile.ZipFile(z) as zf:
			zf.extractall(carpeta / "sitio")
		tipo = "sitio"
	else:
		apk_grande.preparar(pid, carpeta / "juego")
		tipo = "juego"
	## La ficha de Google Play y el tráiler: es lo primero que ve quien encuentra el juego en la tienda.
	extra = carpeta / "extra"
	for clave, nombre in (("ficha", "ficha.zip"), ("trailer", "trailer.mp4")):
		ruta = files.get(clave)
		if isinstance(ruta, str) and ruta:
			try:
				extra.mkdir(exist_ok=True)
				(extra / nombre).write_bytes(apk_grande._pedir("GET", f"/storage/v1/object/juegos/{ruta}"))
			except Exception as e:  # noqa: BLE001
				print(f"aviso: no se pudo bajar {clave}: {e}")
	(carpeta / "tipo.txt").write_text(tipo)
	(carpeta / "files.json").write_text(json.dumps({k: v for k, v in files.items() if k not in ("esquema",)}, ensure_ascii=False, indent=1)[:20000])
	return tipo


def sitio(carpeta: Path, salida: Path) -> None:
	"""Capturas de la portada y de cada enlace o botón de navegación, en móvil y en ordenador."""
	import http.server
	import socketserver
	import threading
	from functools import partial

	from playwright.sync_api import sync_playwright

	raiz = carpeta
	index = next(iter(sorted(carpeta.rglob("index.html"), key=lambda p: len(p.parts))), None)
	if index:
		raiz = index.parent
	salida.mkdir(parents=True, exist_ok=True)
	srv = socketserver.TCPServer(("127.0.0.1", 0), partial(http.server.SimpleHTTPRequestHandler, directory=str(raiz)))
	threading.Thread(target=srv.serve_forever, daemon=True).start()
	url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
	errores: list[str] = []
	with sync_playwright() as p:
		b = p.chromium.launch()
		for nombre, vista in (("movil", {"width": 390, "height": 844}), ("ordenador", {"width": 1366, "height": 860})):
			pg = b.new_page(viewport=vista, device_scale_factor=1)
			pg.on("pageerror", lambda e: errores.append(str(e)[:200]))
			pg.goto(url, wait_until="networkidle")
			pg.wait_for_timeout(800)
			pg.screenshot(path=str(salida / f"{nombre}_0_portada.png"), full_page=True)
			## Navegación: hasta 5 botones o enlaces internos distintos.
			vistos = 0
			botones = pg.locator("nav a, nav button, [role=tab], .tab, .tabbar button, header a[href^='#']").locator("visible=true")
			for i in range(min(botones.count(), 5)):
				try:
					el = botones.nth(i)
					texto = (el.inner_text(timeout=1000) or f"boton{i}").strip()[:20]
					el.click(timeout=2000)
					pg.wait_for_timeout(700)
					vistos += 1
					pg.screenshot(path=str(salida / f"{nombre}_{vistos}_{''.join(c for c in texto if c.isalnum())[:16] or i}.png"), full_page=nombre == "ordenador")
				except Exception as e:  # noqa: BLE001
					errores.append(f"{nombre} navegar {i}: {str(e)[:120]}")
			pg.close()
		b.close()
	srv.shutdown()
	(salida / "errores.txt").write_text("\n".join(errores) or "sin errores")


def guardar(pid: str, carpeta: Path) -> None:
	"""Hojas de contactos (JPEG pequeños) a la tabla privada «revisiones»: una por grupo de capturas."""
	import base64
	import io

	from PIL import Image

	grupos: dict[str, list[Path]] = {}
	for f in sorted(carpeta.rglob("*.png")):
		clave = f.parent.name if f.parent != carpeta else f.name.split("_")[0]
		grupos.setdefault(clave, []).append(f)
	notas = ""
	for n in ("errores.txt",):
		if (carpeta / n).exists():
			notas += (carpeta / n).read_text()[:4000]
	if not grupos:
		grupos["vacio"] = []
	for nombre, fotos in grupos.items():
		fotos = fotos[:12]
		ancho = 360
		miniaturas = []
		for f in fotos:
			im = Image.open(f).convert("RGB")
			im.thumbnail((ancho, 1400))
			miniaturas.append(im)
		cols = 4 if len(miniaturas) > 4 else max(1, len(miniaturas))
		filas = [miniaturas[i:i + cols] for i in range(0, len(miniaturas), cols)] or [[]]
		alto = sum(max((m.height for m in fila), default=10) for fila in filas)
		hoja = Image.new("RGB", (ancho * cols, max(alto, 10)), (20, 20, 20))
		y = 0
		for fila in filas:
			for j, m in enumerate(fila):
				hoja.paste(m, (j * ancho, y))
			y += max((m.height for m in fila), default=10)
		buf = io.BytesIO()
		hoja.save(buf, "JPEG", quality=72)
		b64 = base64.b64encode(buf.getvalue()).decode()
		apk_grande._pedir("POST", "/rest/v1/revisiones", {"proyecto": pid, "nombre": nombre[:80], "jpg_b64": b64,
			"notas": (notas + "\n" + ", ".join(f.name for f in fotos))[:20000]})
		print(f"guardada {nombre}: {len(fotos)} capturas, {len(b64) // 1024} KB")


if __name__ == "__main__":
	if len(sys.argv) < 4 or sys.argv[1] not in ("descargar", "sitio", "guardar"):
		sys.exit(__doc__)
	if sys.argv[1] == "guardar":
		guardar(sys.argv[2], Path(sys.argv[3]))
	elif sys.argv[1] == "descargar":
		print(descargar(sys.argv[2], Path(sys.argv[3])))
	else:
		sitio(Path(sys.argv[2]), Path(sys.argv[3]))
