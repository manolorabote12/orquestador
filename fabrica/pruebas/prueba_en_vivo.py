"""Creación en vivo: vistas previas subidas, texto para leer y la pausa para pedir cambios (sin red)."""
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cadena  # noqa: E402
import trabajador as t  # noqa: E402
from en_vivo import con_cambios, consultar, mostrar  # noqa: E402
from PIL import Image  # noqa: E402


class SbFalso:
	def __init__(self, respuestas):
		self.subidos, self.respuestas = [], list(respuestas)

	def subir(self, ruta, archivo, **k):
		self.subidos.append((ruta, Path(archivo).read_bytes()[:40]))
		return "https://x/" + ruta

	def rpc(self, f, **k):
		assert f == "leer_respuesta"
		return self.respuestas.pop(0) if self.respuestas else None


eventos = []
cadena.oyentes.append(eventos.append)
t.time.sleep = lambda s: None
tmp = Path(tempfile.mkdtemp())
Image.new("RGB", (1200, 800), (200, 10, 10)).save(tmp / "a.png")

sb = SbFalso([None, "  más alegre  "])
v = t.EnVivo(sb, "u1", "j1", tmp)
v.avisar("arte", "info", "Escena 1", foto=tmp / "a.png")
assert eventos[-1]["foto"].startswith("https://x/u1/j1/vivo/") and eventos[-1]["foto"].endswith(".jpg"), eventos[-1]
assert Image.open(tmp / "_vivo" / "001.jpg").size[0] == 640
v.avisar("diseno", "info", "Letra", texto="Hola\nmundo", titulo_texto="Leer la letra")
assert eventos[-1]["leer"].endswith(".txt") and eventos[-1]["leer_titulo"] == "Leer la letra"
assert eventos[-1]["paso"] == "diseno" and "foto" not in eventos[-1]
# Pausa: el usuario pide un cambio a la segunda consulta.
assert v.preguntar("borrador") == "más alegre"
assert any(e["paso"] == "espera" and e.get("espera") for e in eventos)
# Seguir sin cambios.
v2 = t.EnVivo(SbFalso([t.SEGUIR]), "u1", "j2", tmp)
assert v2.preguntar("x") is None
# Nadie contesta: sigue sola al acabar el plazo.
reloj = iter([0, 0] + [10 ** 6] * 5)
t.time.time = lambda: next(reloj)
assert t.EnVivo(SbFalso([]), "u1", "j3", tmp).preguntar("x") is None
assert eventos[-1]["mensaje"].startswith("Sigo adelante")
# Las recetas sin modo en vivo siguen funcionando: avisar de 3 argumentos.
viejos = []
mostrar(lambda p, e, m: viejos.append(m), "arte", "solo texto", foto="x.png")
assert viejos == ["solo texto"]
assert consultar(None, "x") is None and consultar(lambda r: "  ", "x") is None and consultar(lambda r: 1 / 0, "x") is None
assert consultar(lambda r: " otra cosa ", "x") == "otra cosa"
assert "otra" in str(con_cambios({"a": "b"}, "otra"))
print("TODO BIEN")
