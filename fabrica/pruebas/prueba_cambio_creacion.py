"""Cambio en una web o app entregada: se restaura su fuente (o, en las antiguas, el sitio publicado) para cambiarla."""
import sys
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import trabajador as t  # noqa: E402

fallos = []


class SbFalso:
	def __init__(self, zips):
		self.zips = zips

	def bajar(self, ruta, destino):
		Path(destino).write_bytes(self.zips[ruta])
		return Path(destino)


def zip_de(archivos: dict) -> bytes:
	with tempfile.TemporaryDirectory() as d:
		z = Path(d) / "a.zip"
		with zipfile.ZipFile(z, "w") as zf:
			for n, c in archivos.items():
				zf.writestr(n, c)
		return z.read_bytes()


with tempfile.TemporaryDirectory() as d:
	tmp = Path(d)
	## Con fuente (las nuevas).
	sb = SbFalso({"u/p/v1/fuente.zip": zip_de({"libre/index.html": '<img src="../assets/libre/a.png">', "assets/libre/a.png": "PNG"})})
	t._restaurar_fuente(sb, {"fuente": "u/p/v1/fuente.zip"}, tmp / "w", tmp, "web")
	if not ((tmp / "w/libre/index.html").exists() and (tmp / "w/assets/libre/a.png").exists() and (tmp / "w/build").is_dir()):
		fallos.append("no restaura la fuente")
	## Sin fuente (antiguas): desde el sitio publicado, con las rutas de vuelta a ../assets/.
	sb = SbFalso({"u/p/v1/s.zip": zip_de({"index.html": '<img src="assets/libre/a.png"><link href="estilo.css">', "assets/libre/a.png": "PNG",
		"orq/config.json": '{"app_id": "vatio"}'})})
	t._restaurar_fuente(sb, {"sitio": "u/p/v1/s.zip"}, tmp / "a", tmp, "app")
	html = (tmp / "a/libre/index.html").read_text()
	if 'src="../assets/libre/a.png"' not in html or not (tmp / "a/assets/libre/a.png").exists():
		fallos.append(f"sitio antiguo mal restaurado: {html}")
	if '"vatio"' not in (tmp / "a/libre/orq/config.json").read_text() or not (tmp / "a/libre/orq/orq.js").exists():
		fallos.append("la app pierde su config (app_id) o no recupera orq.js")
	try:
		t._restaurar_fuente(SbFalso({}), {}, tmp / "n", tmp, "web")
		fallos.append("sin archivos debería fallar con un mensaje claro")
	except t.cadena.ErrorCadena:
		pass
print("FALLOS:", fallos if fallos else "TODO BIEN")
sys.exit(1 if fallos else 0)
