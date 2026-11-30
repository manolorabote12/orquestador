"""El «bot» de las webs: abre la web en un movil y en un ordenador, recorre sus paginas y cuenta lo que falla.

	python3 revisar_web.py <carpeta_del_proyecto> <carpeta_de_fotos>

La web vive en <carpeta>/libre/ (index.html, estilos, scripts) y sus imagenes en <carpeta>/assets/libre/ (se
enlazan como ../assets/libre/<id>.png). Se sirve la carpeta entera en local y se abre /libre/index.html.

Imprime lineas que el Agente Estudio lee:
	[WEB_PAGINAS] n                       paginas recorridas
	[WEB_ERR] <pagina> <que>              fallo: error de JavaScript, recurso roto (404), sin viewport, se sale de lado
	[WEB_AVISO] <pagina> <que>            se nota: letra diminuta, botones pequenos, imagenes sin texto alternativo
	[WEB_OK] true|false
y deja una captura por pagina y tamano en la carpeta de fotos (movil_<pagina>_<tramo>.png, escritorio_<pagina>_<tramo>.png).
"""

import functools
import http.server
import json
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urljoin, urlparse

MOVIL = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "is_mobile": True, "has_touch": True}
ESCRITORIO = {"viewport": {"width": 1440, "height": 900}, "device_scale_factor": 1}
MAX_PAGINAS = 12
## Capturas por tramos del alto de la pantalla (una pagina larga entera seria una tira ilegible para el critico).
TRAMOS = {"movil": 4, "escritorio": 3}

## Medidas dentro de la pagina: lo que se sale de lado, letra pequena, botones pequenos, imagenes sin alt.
MEDIR = """() => {
	// En un movil Chrome «aleja» la pagina si algo es mas ancho: innerWidth crece. El ancho real es el de la pantalla.
	const vw = Math.min(window.innerWidth, screen.width || window.innerWidth);
	const fuera = document.documentElement.scrollWidth > vw + 2 || window.innerWidth > vw + 2;
	let diminuta = 0, pequenos = 0, sinAlt = 0;
	const ejemplosLetra = [], ejemplosBoton = [];
	for (const el of document.querySelectorAll('body *')) {
		const r = el.getBoundingClientRect();
		if (r.width === 0 || r.height === 0) continue;
		const cs = getComputedStyle(el);
		if (cs.visibility === 'hidden' || cs.display === 'none') continue;
		const texto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 2);
		if (texto && parseFloat(cs.fontSize) < 12) { diminuta++; if (ejemplosLetra.length < 3) ejemplosLetra.push(el.textContent.trim().slice(0, 30)); }
		// Enlaces dentro de un parrafo son texto corrido: no se piden de 32 px.
		if ((el.tagName === 'A' || el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') && (r.height < 32 || r.width < 32)
				&& !el.closest('p, li, td, figcaption')) {
			pequenos++; if (ejemplosBoton.length < 3) ejemplosBoton.push((el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30));
		}
		if (el.tagName === 'IMG' && !el.hasAttribute('alt')) sinAlt++;
	}
	const viewport = !!document.querySelector('meta[name=viewport]');
	const titulo = (document.title || '').trim();
	const idioma = document.documentElement.getAttribute('lang') || '';
	const enlaces = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
	return {fuera, diminuta, pequenos, sinAlt, viewport, titulo, idioma, enlaces, ejemplosLetra, ejemplosBoton};
}"""


class _Silencioso(http.server.SimpleHTTPRequestHandler):
	def log_message(self, *a):  # noqa: D401 - sin ruido en la salida
		pass


def _servir(raiz: Path) -> tuple[http.server.ThreadingHTTPServer, str]:
	srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_Silencioso, directory=str(raiz)))
	threading.Thread(target=srv.serve_forever, daemon=True).start()
	return srv, f"http://127.0.0.1:{srv.server_address[1]}"


def _nombre(url: str) -> str:
	ruta = (urlparse(url).path.rsplit("/libre/", 1)[-1] or "index.html").removesuffix(".html")
	return re.sub(r"[^a-z0-9]+", "_", ruta.lower()).strip("_")[:40] or "index"


def revisar(carpeta: Path, fotos: Path) -> dict:
	from playwright.sync_api import sync_playwright
	fotos.mkdir(parents=True, exist_ok=True)
	for f in fotos.glob("*.png"):
		f.unlink()
	errores: list[str] = []
	avisos: list[str] = []
	srv, base = _servir(carpeta)
	inicio = f"{base}/libre/index.html"
	visitadas: list[str] = []
	try:
		with sync_playwright() as pw:
			nav = pw.chromium.launch()
			for tam, opciones in (("movil", MOVIL), ("escritorio", ESCRITORIO)):
				ctx = nav.new_context(**opciones)
				pendientes = [inicio]
				vistas: set[str] = set()
				while pendientes and len(vistas) < MAX_PAGINAS:
					url = pendientes.pop(0).split("#")[0]
					if url in vistas:
						continue
					vistas.add(url)
					pg = ctx.new_page()
					rotos: list[str] = []
					consola: list[str] = []
					## Los 404 ya salen como recurso roto: no repetirlos como error de consola.
					pg.on("console", lambda m, c=consola: c.append(m.text) if m.type == "error" and not m.text.startswith("Failed to load resource") else None)
					pg.on("pageerror", lambda e, c=consola: c.append(str(e)))
					pg.on("response", lambda r, rr=rotos: rr.append(f"{r.status} {urlparse(r.url).path}") if r.status >= 400 and r.url.startswith(base) else None)
					try:
						resp = pg.goto(url, wait_until="networkidle", timeout=20000)
					except Exception as e:  # noqa: BLE001
						errores.append(f"{_nombre(url)} no carga: {str(e)[:120]}")
						pg.close()
						continue
					if resp is None or resp.status >= 400:
						errores.append(f"{_nombre(url)} da {resp.status if resp else 'sin respuesta'}")
						pg.close()
						continue
					pg.wait_for_timeout(400)
					m = pg.evaluate(MEDIR)
					n = _nombre(url)
					if tam == "movil" and n not in visitadas:
						visitadas.append(n)
					for c in consola[:3]:
						errores.append(f"{n} ({tam}) error de JavaScript: {c[:160]}")
					for r in sorted(set(rotos))[:5]:
						errores.append(f"{n} recurso roto: {r}")
					if m["fuera"]:
						errores.append(f"{n} ({tam}) el contenido se sale por un lado (hay scroll horizontal)")
					if not m["viewport"]:
						errores.append(f"{n} sin <meta name=viewport>: en el movil se ve diminuta")
					if not m["titulo"]:
						avisos.append(f"{n} sin <title>")
					if not m["idioma"]:
						avisos.append(f"{n} sin lang en <html>")
					if m["diminuta"]:
						avisos.append(f"{n} ({tam}) {m['diminuta']} textos con letra de menos de 12 px (p. ej. {m['ejemplosLetra']})")
					if tam == "movil" and m["pequenos"]:
						avisos.append(f"{n} (movil) {m['pequenos']} enlaces o botones de menos de 32 px (p. ej. {m['ejemplosBoton']})")
					if m["sinAlt"]:
						avisos.append(f"{n} {m['sinAlt']} imagenes sin texto alternativo (alt)")
					alto = pg.evaluate("document.documentElement.scrollHeight")
					vw, vh = opciones["viewport"]["width"], opciones["viewport"]["height"]
					for k in range(min(TRAMOS[tam], max(1, -(-alto // vh)))):
						y = k * vh
						pg.screenshot(path=str(fotos / f"{tam}_{n}_{k + 1}.png"), full_page=True,
							clip={"x": 0, "y": y, "width": vw, "height": min(vh, alto - y)})
					for href in m["enlaces"]:
						if not href or href.startswith(("mailto:", "tel:", "javascript:")):
							continue
						destino = urljoin(url, href).split("#")[0]
						if destino.startswith(base + "/libre/") and destino.endswith((".html", "/")) and destino not in vistas:
							pendientes.append(destino if destino.endswith(".html") else destino + "index.html")
						elif destino.startswith(base) and not destino.startswith(base + "/libre/") and not destino.startswith(base + "/assets/"):
							errores.append(f"{n} enlace fuera de la web: {href}")
					pg.close()
				ctx.close()
			nav.close()
	finally:
		srv.shutdown()
	return {"paginas": visitadas, "errores": sorted(set(errores)), "avisos": sorted(set(avisos)), "ok": not errores and bool(visitadas)}


def main() -> int:
	if len(sys.argv) < 3:
		print(__doc__)
		return 2
	carpeta, fotos = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
	if not (carpeta / "libre" / "index.html").exists():
		print("[WEB_ERR] index falta libre/index.html")
		print("[WEB_OK] false")
		return 1
	r = revisar(carpeta, fotos)
	print(f"[WEB_PAGINAS] {len(r['paginas'])} {json.dumps(r['paginas'])}")
	for e in r["errores"][:25]:
		print(f"[WEB_ERR] {e}")
	for a in r["avisos"][:25]:
		print(f"[WEB_AVISO] {a}")
	print(f"[WEB_OK] {'true' if r['ok'] else 'false'}")
	return 0 if r["ok"] else 1


if __name__ == "__main__":
	sys.exit(main())
