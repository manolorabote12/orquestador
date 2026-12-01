"""Recorre «Juego de PC» en la demo (npm run build:demo): elige Juego de PC en «¿Qué creamos hoy?», fabrica un juego,
lo abre, va a Compartir → «En el ordenador», encarga Windows y Linux, y comprueba las tres descargas.

	python3 tienda/probar_pc.py <carpeta_capturas>
"""

import functools
import http.server
import sys
import threading
from pathlib import Path

APP = Path(__file__).resolve().parents[1]


class _Callado(http.server.SimpleHTTPRequestHandler):
	def log_message(self, *a):
		pass


def main() -> int:
	from playwright.sync_api import sync_playwright
	sal = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/capturas_pc")
	sal.mkdir(parents=True, exist_ok=True)
	srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_Callado, directory=str(APP / "dist-demo")))
	threading.Thread(target=srv.serve_forever, daemon=True).start()
	fallos: list[str] = []
	errores: list[str] = []
	try:
		with sync_playwright() as p:
			b = p.chromium.launch()
			pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="es-ES")
			pg.on("pageerror", lambda e: errores.append(str(e)))
			pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
			pg.wait_for_timeout(1000)
			pg.fill("input[type=email]", "demo@demo.com")
			pg.get_by_role("button", name="Enviarme el código").click()
			pg.wait_for_timeout(900)
			pg.fill("input.code-input", "123456")
			pg.keyboard.press("Enter")
			pg.wait_for_timeout(1500)
			otro = pg.locator("button.btn-brass")
			if pg.locator(".fmt-fila").count() == 0 and otro.count():
				otro.first.click()
				pg.wait_for_timeout(800)
			## 1 - «Juego de PC» ya no es «Pronto»: abre el taller de juegos con su explicación.
			pc = pg.locator("button.fmt[data-fmt=pc]")
			if pc.locator(".fmt-sello").count():
				fallos.append("Juego de PC sigue saliendo como «Pronto»")
			pc.click()
			pg.wait_for_timeout(500)
			if not pg.locator("textarea[aria-label='Tu idea']").is_visible():
				fallos.append("al elegir Juego de PC no aparece el taller de juegos")
			if "En el ordenador" not in pg.locator("body").inner_text():
				fallos.append("Chispa no explica dónde sale la versión de PC")
			pg.screenshot(path=str(sal / "1_juego_pc.png"))
			## 2 - Fabricar un juego en la demo.
			rapido = pg.locator("button.chip", has_text="Rápido con plantilla")
			if rapido.count():
				rapido.first.click()
			pg.locator("textarea[aria-label='Tu idea']").fill("un gato ninja rápido que salta por tejados de noche y aplasta ratas robot")
			pg.locator("button.btn-brass", has_text="Fabricar").first.click()
			pg.wait_for_timeout(1200)
			for t in ["Confirmar", "Sí", "Fabricar por"]:
				l = pg.get_by_role("button", name=t)
				if l.count():
					l.first.click()
					break
			pg.wait_for_timeout(40000)
			pg.locator("button.tab[data-vista=juegos]").click()
			pg.wait_for_timeout(1200)
			pg.get_by_text("Bigotes Veloces").first.click()
			pg.wait_for_timeout(1500)
			## 3 - Compartir → En el ordenador → Preparar Windows y Linux.
			pg.get_by_role("tab", name="Compartir").click()
			pg.wait_for_timeout(600)
			sec = pg.locator(".seccion-pc")
			sec.scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "2_antes.png"))
			sec.locator("button", has_text="Preparar Windows y Linux").click()
			pg.locator(".seccion-pc .chip", has_text="Windows").wait_for(timeout=20000)
			pg.wait_for_timeout(500)
			pg.locator(".seccion-pc").scroll_into_view_if_needed()
			pg.screenshot(path=str(sal / "3_lista.png"))
			chips = pg.locator(".seccion-pc .chips").first.inner_text()
			for s in ("Windows · 38 MB", "Linux · 36 MB", "Navegador · 12 MB"):
				if s not in chips:
					fallos.append(f"falta la descarga «{s}» ({chips!r})")
			if pg.locator(".seccion-pc button", has_text="Preparar Windows y Linux").count():
				fallos.append("sigue ofreciendo prepararla cuando ya está al día")
			pg.evaluate("() => { window.__abiertos = []; window.open = (u) => { window.__abiertos.push(String(u)); return null; }; }")
			pg.locator(".seccion-pc .chip", has_text="Windows").click()
			pg.wait_for_timeout(500)
			abiertos = pg.evaluate("() => window.__abiertos")
			if not abiertos or not abiertos[0].endswith("demo/pc/juego-windows.zip"):
				fallos.append(f"la descarga de Windows abre {abiertos}")
			b.close()
	finally:
		srv.shutdown()
	for e in errores:
		print("ERROR JS", e)
	for f in fallos:
		print("FALLO", f)
	print("TODO BIEN" if not fallos and not errores else "HAY FALLOS")
	return 0 if not fallos and not errores else 1


if __name__ == "__main__":
	sys.exit(main())
