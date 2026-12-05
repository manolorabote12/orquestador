"""El oficio de cada tipo de web y de app: que la app y la fábrica hablan de los mismos tipos y que la guía sale bien."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from web import tipos  # noqa: E402

fallos = []
ts = (Path(__file__).resolve().parents[2] / "app" / "src" / "vistas" / "crear.ts").read_text(encoding="utf-8")
for fmt, tabla in (("web", tipos.TIPOS_WEB), ("app", tipos.TIPOS_APP)):
	m = re.search(r"TIPOS_" + fmt.upper() + r" = \[(.*?)\];", ts, re.S)
	if not m:
		fallos.append(f"crear.ts no tiene TIPOS_{fmt.upper()}")
		continue
	en_app = re.findall(r'"([^"]+)"', m.group(1))
	if set(en_app) != set(tabla):
		fallos.append(f"{fmt}: la app y la fábrica no tienen los mismos tipos: {set(en_app) ^ set(tabla)}")
g = tipos.guia("web", {"tipo": "Tienda online", "idiomas": "Español, Inglés", "extras": "Galería"})
for trozo in ("Carrito", "IDIOMAS: es, en", "GALERÍA"):
	if trozo not in g:
		fallos.append(f"guía de tienda sin «{trozo}»")
if "Finanzas personales" not in tipos.guia("app", {}, "una app para controlar mis gastos del mes"):
	fallos.append("no deduce el tipo de la idea")
if tipos.guia("app", {}, "algo rarísimo") != "":
	fallos.append("guía sin nada que decir debería ir vacía")
if "IDIOMA: todos los textos en el idioma «en»" not in tipos.guia("web", {"idiomas": "Inglés"}):
	fallos.append("un solo idioma distinto del español")
if "GAMIFICACIÓN" not in tipos.guia("app", {"extras": "Gamificación (puntos, rachas, logros)"}):
	fallos.append("gamificación")
print("FALLOS:", fallos if fallos else "TODO BIEN")
sys.exit(1 if fallos else 0)
