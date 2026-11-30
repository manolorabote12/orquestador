"""Vista previa en un archivo (web/vista.py): la app de notas de prueba funciona dentro de un marco aislado, sin
acceso al almacenamiento de la pagina que la abre, y los enlaces entre paginas avisan al marco.

	python -m pruebas.prueba_vista
"""

import json
import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from apps import estudio_app  # noqa: E402
from pruebas.prueba_estudio_app import APP_JS, CSS, INDEX  # noqa: E402
from web import vista  # noqa: E402

ANFITRION = """<!doctype html><meta charset="utf-8"><body><iframe id="m" sandbox="allow-scripts allow-forms" style="width:390px;height:700px"></iframe>
<script>
localStorage.setItem('secreto-del-orquestador', 'sesion');
window.mensajes = [];
window.addEventListener('message', (e) => { window.mensajes.push(e.data); if (e.data && e.data.orqVista) poner(e.data.orqVista); });
function poner(p) { document.getElementById('m').srcdoc = window.VISTA.paginas[p]; }
</script></body>"""


def main() -> int:
	from playwright.sync_api import sync_playwright
	fallos = []

	def check(n: str, ok: bool, d: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + n + ("" if ok else f"  ({d})"))
		if not ok:
			fallos.append(n)

	with tempfile.TemporaryDirectory() as t:
		p = Path(t) / "app"
		estudio_app.preparar(p, "Notas Lua")
		(p / "libre" / "index.html").write_text(INDEX.replace('<button id="salir">Salir</button>', '<button id="salir">Salir</button><a id="ayuda-enlace" href="ayuda.html">Ayuda</a>'), encoding="utf-8")
		(p / "libre" / "ayuda.html").write_text('<!doctype html><html lang="es"><body><h1>Ayuda</h1><a id="volver" href="./index.html">Volver</a></body></html>', encoding="utf-8")
		(p / "libre" / "app.js").write_text(APP_JS, encoding="utf-8")
		(p / "libre" / "styles.css").write_text(CSS + "\nh1{background:url(fondo.png)}", encoding="utf-8")
		from PIL import Image
		Image.new("RGB", (2400, 400), (200, 100, 50)).save(p / "libre" / "fondo.png")
		cfg = json.loads((p / "libre" / "orq" / "config.json").read_text())
		cfg["esquema"] = {"colecciones": {"notas": {"leer": "propios", "escribir": "propios"}}}
		(p / "libre" / "orq" / "config.json").write_text(json.dumps(cfg))
		dest = estudio_app.publicar(p, {"url": "https://x.supabase.co", "clave": "pub", "app_id": "11111111-1111-1111-1111-111111111111"})
		v = vista.empaquetar(dest)
		check("paginas", set(v["paginas"]) == {"index.html", "ayuda.html", "orq/admin.html"}, str(list(v["paginas"])))
		ix = v["paginas"]["index.html"]
		check("sin archivos externos", 'src="app.js"' not in ix and 'href="styles.css"' not in ix and "data:image/webp" in ix)
		check("la vista no lleva la nube", "x.supabase.co" not in ix)
		with sync_playwright() as pw:
			nav = pw.chromium.launch()
			pg = nav.new_page()
			errores: list[str] = []
			pg.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
			import functools, http.server, threading
			(Path(t) / "host").mkdir()
			(Path(t) / "host" / "index.html").write_text(ANFITRION, encoding="utf-8")

			class Callado(http.server.SimpleHTTPRequestHandler):
				def log_message(self, *a):
					pass
			srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Callado, directory=str(Path(t) / "host")))
			threading.Thread(target=srv.serve_forever, daemon=True).start()
			pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/index.html")
			pg.evaluate("v => { window.VISTA = v; poner('index.html'); }", v)
			marco = pg.frame_locator("#m")
			marco.locator("#correo").fill("ana@x.es")
			marco.locator("#clave").fill("secreto1")
			marco.locator("#registrarse").click()
			marco.locator("text=Tus notas").wait_for(timeout=5000)
			marco.locator("#texto").fill("Comprar harina")
			marco.locator("#guardar").click()
			marco.locator("text=Comprar harina").wait_for(timeout=5000)
			check("la app funciona en el marco (registro y nota)", True)
			fr = pg.frames[1]
			fuga = fr.evaluate("() => { try { return localStorage.getItem('secreto-del-orquestador'); } catch (e) { return 'bloqueado'; } }")
			check("el marco no ve el almacenamiento de la app", fuga == "bloqueado", str(fuga))
			marco.locator("#ayuda-enlace").click()
			marco.locator("h1:has-text('Ayuda')").wait_for(timeout=5000)
			marco.locator("#volver").click()
			marco.locator("#registrarse").wait_for(timeout=5000)
			check("los enlaces cambian de pagina", any(m.get("orqVista") == "ayuda.html" for m in pg.evaluate("window.mensajes")))
			check("sin errores de JavaScript", not [e for e in errores if "localStorage" not in e and "sandbox" not in e.lower()], str(errores[:3]))
			nav.close()
			srv.shutdown()
	print("TODO BIEN" if not fallos else f"FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
