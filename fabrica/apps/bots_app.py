"""Bots de uso de las apps: hacen lo que haria una persona (registrarse, crear, buscar, editar, entrar como otra persona)
siguiendo los recorridos que el Agente Estudio escribe en libre/bots.json, y avisan de lo que falla.

	python3 bots_app.py <carpeta_del_proyecto> <carpeta_de_fotos>

bots.json:
	{"recorridos": [
	  {"nombre": "Ana publica una receta", "pasos": [
	     {"sesion": "ana"},                                  entra como ana (la crea si no existe) y recarga
	     {"ir": "index.html"},                               abre una pagina de la app
	     {"pulsar": "text=Nueva receta"},                    pulsa (selector de Playwright: css, text=, role=...)
	     {"escribir": ["#titulo", "Tortilla de patatas"]},  rellena un campo
	     {"elegir": ["#categoria", "Cenas"]},                elige en un desplegable
	     {"subir": ["#foto", "foto.png"]},                   sube un archivo de ejemplo (foto.png, documento.pdf)
	     {"ver": "text=Tortilla de patatas"},                tiene que aparecer (5 s como mucho)
	     {"no_ver": "text=Error"},                           no tiene que estar
	     {"esperar": 500},                                   milisegundos (como mucho 3000)
	     {"captura": "receta_creada"},                       guarda una captura con ese nombre
	     {"sesion": null}                                    sale (sin cuenta)
	  ]}
	]}

Las apps se prueban en MODO LOCAL de orq.js (todo en el navegador, varias personas en el mismo navegador). Cada
recorrido empieza con los datos que dejaron los anteriores (en orden), asi se puede comprobar que lo que crea Ana lo
ve (o no lo ve) Beto. Contrasena de todas las cuentas de bots: prueba123.

Imprime:
	[APP_BOT] OK <recorrido>
	[APP_BOT] FALLO <recorrido> paso <n> <paso>: <motivo>
	[APP_ERR] <pagina> error de JavaScript: ...
	[APP_AVISO] ...
	[APP_OK] true|false
"""

import functools
import http.server
import json
import re
import shutil
import sys
import threading
from pathlib import Path

MOVIL = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "is_mobile": True, "has_touch": True}
CLAVE = "prueba123"
MAX_RECORRIDOS = 15
MAX_PASOS = 60
ORQ = Path(__file__).resolve().parent / "orq"


class _Callado(http.server.SimpleHTTPRequestHandler):
	def log_message(self, *a):
		pass


def _ejemplos(carpeta: Path) -> dict[str, Path]:
	from PIL import Image, ImageDraw
	carpeta.mkdir(parents=True, exist_ok=True)
	foto = carpeta / "foto.png"
	im = Image.new("RGB", (640, 480), (214, 160, 92))
	d = ImageDraw.Draw(im)
	d.ellipse((180, 110, 460, 370), fill=(240, 205, 120))
	im.save(foto)
	pdf = carpeta / "documento.pdf"
	pdf.write_bytes(b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj "
		b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n")
	return {"foto.png": foto, "documento.pdf": pdf}


SESION = """async (nombre) => {
	const orq = await Orq.iniciar();
	await orq.salir();
	if (!nombre) return null;
	const correo = nombre.toLowerCase().replace(/[^a-z0-9]+/g, '') + '@prueba.es';
	try { await orq.entrar(correo, '%s'); } catch (e) { await orq.registrarse(correo, '%s', nombre[0].toUpperCase() + nombre.slice(1)); }
	return orq.usuario && orq.usuario.rol;
}""" % (CLAVE, CLAVE)


def _texto_paso(p: dict) -> str:
	return json.dumps(p, ensure_ascii=False)[:120]


def probar(carpeta: Path, fotos: Path) -> dict:
	from playwright.sync_api import sync_playwright
	fotos.mkdir(parents=True, exist_ok=True)
	for f in fotos.glob("bot_*.png"):
		f.unlink()
	res = {"recorridos": [], "errores": [], "avisos": [], "ok": False}
	fb = carpeta / "libre" / "bots.json"
	if not fb.exists():
		res["errores"].append("falta libre/bots.json con los recorridos de los bots")
		return res
	try:
		recorridos = json.loads(fb.read_text(encoding="utf-8")).get("recorridos", [])
	except ValueError as e:
		res["errores"].append(f"bots.json no es JSON valido: {e}")
		return res
	if not isinstance(recorridos, list) or not recorridos:
		res["errores"].append("bots.json no tiene recorridos")
		return res
	personas = {p.get("sesion") for r in recorridos if isinstance(r, dict) for p in r.get("pasos", []) if isinstance(p, dict) and p.get("sesion")}
	if len(recorridos) < 3:
		res["avisos"].append("hay menos de 3 recorridos: prueba cada funcion importante de la app")
	if len(personas) < 2:
		res["avisos"].append("los bots usan menos de 2 personas: comprueba que lo privado de una no lo ve otra")
	ejemplos = _ejemplos(carpeta / "build" / "bots_ejemplos")
	## La app se sirve con orq.js recien copiado (que el agente no lo pueda tocar) y en modo local.
	orq_dest = carpeta / "libre" / "orq"
	for f in ("orq.js", "supabase.js", "admin.html"):
		if (ORQ / f).exists():
			orq_dest.mkdir(parents=True, exist_ok=True)
			shutil.copy(ORQ / f, orq_dest / f)
	cfg = orq_dest / "config.json"
	if cfg.exists():
		try:
			c = json.loads(cfg.read_text(encoding="utf-8"))
			if c.get("url"):
				c.pop("url", None)
				c.pop("clave", None)
				cfg.write_text(json.dumps(c, ensure_ascii=False, indent=1), encoding="utf-8")
		except ValueError:
			res["errores"].append("orq/config.json no es JSON valido")
	srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_Callado, directory=str(carpeta)))
	threading.Thread(target=srv.serve_forever, daemon=True).start()
	base = f"http://127.0.0.1:{srv.server_address[1]}/libre/"
	try:
		with sync_playwright() as pw:
			nav = pw.chromium.launch()
			ctx = nav.new_context(**MOVIL)
			ctx.set_default_timeout(5000)
			pg = ctx.new_page()
			errores_js: list[str] = []
			pg.on("pageerror", lambda e: errores_js.append(str(e)))
			pg.on("console", lambda m: errores_js.append(m.text) if m.type == "error" and not m.text.startswith("Failed to load resource") else None)
			pg.goto(base + "index.html", wait_until="networkidle")
			for i, r in enumerate(recorridos[:MAX_RECORRIDOS]):
				nombre = str(r.get("nombre") or f"recorrido {i + 1}")[:80]
				clave = re.sub(r"[^a-z0-9]+", "_", nombre.lower()).strip("_")[:30] or str(i)
				fallo = ""
				n_err = len(errores_js)
				for j, p in enumerate((r.get("pasos") or [])[:MAX_PASOS]):
					try:
						if not isinstance(p, dict) or len(p) != 1:
							raise ValueError("cada paso es un objeto con una sola accion")
						(accion, v), = p.items()
						if accion == "sesion":
							if pg.url == "about:blank" or "/libre/" not in pg.url:
								pg.goto(base + "index.html", wait_until="networkidle")
							pg.evaluate(SESION, v)
							pg.reload(wait_until="networkidle")
						elif accion == "ir":
							destino = str(v).lstrip("/")
							if destino.startswith(("http:", "https:", "..")):
								raise ValueError("solo paginas de la app")
							pg.goto(base + destino, wait_until="networkidle")
						elif accion == "pulsar":
							pg.locator(str(v)).first.click()
							pg.wait_for_timeout(250)
						elif accion == "escribir":
							pg.locator(str(v[0])).first.fill(str(v[1]))
						elif accion == "elegir":
							pg.locator(str(v[0])).first.select_option(str(v[1]))
						elif accion == "subir":
							if str(v[1]) not in ejemplos:
								raise ValueError("archivos de ejemplo: " + ", ".join(ejemplos))
							pg.locator(str(v[0])).first.set_input_files(str(ejemplos[str(v[1])]))
						elif accion == "ver":
							pg.locator(str(v)).first.wait_for(state="visible")
						elif accion == "no_ver":
							pg.wait_for_timeout(300)
							if pg.locator(str(v)).first.is_visible():
								raise ValueError("se ve y no deberia")
						elif accion == "esperar":
							pg.wait_for_timeout(max(0, min(3000, int(v))))
						elif accion == "captura":
							n = re.sub(r"[^a-z0-9_]+", "_", str(v).lower())[:30]
							pg.screenshot(path=str(fotos / f"bot_{n}.png"))
						else:
							raise ValueError(f"accion desconocida «{accion}»")
					except Exception as e:  # noqa: BLE001
						msg = str(e).split("\n")[0][:220]
						fallo = f"paso {j + 1} {_texto_paso(p)}: {msg}"
						try:
							pg.screenshot(path=str(fotos / f"bot_fallo_{clave}.png"))
						except Exception:  # noqa: BLE001
							pass
						break
				nuevos = errores_js[n_err:]
				if not fallo and nuevos:
					fallo = f"error de JavaScript: {nuevos[0][:200]}"
				res["recorridos"].append({"nombre": nombre, "ok": not fallo, "fallo": fallo})
			ctx.close()
			nav.close()
	finally:
		srv.shutdown()
	res["ok"] = bool(res["recorridos"]) and all(x["ok"] for x in res["recorridos"]) and not res["errores"]
	return res


def main() -> int:
	if len(sys.argv) < 3:
		print(__doc__)
		return 2
	r = probar(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())
	for x in r["recorridos"]:
		print(f"[APP_BOT] OK {x['nombre']}" if x["ok"] else f"[APP_BOT] FALLO {x['nombre']} {x['fallo']}")
	for e in r["errores"]:
		print(f"[APP_ERR] {e}")
	for a in r["avisos"]:
		print(f"[APP_AVISO] {a}")
	print(f"[APP_OK] {'true' if r['ok'] else 'false'}")
	return 0 if r["ok"] else 1


if __name__ == "__main__":
	sys.exit(main())
