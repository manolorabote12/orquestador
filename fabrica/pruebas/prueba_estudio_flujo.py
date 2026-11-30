"""Receta «automatizacion» sin IA (guion falso): flujo mal -> rechazado; flujo bien -> pruebas en seco -> entrega.

	python -m pruebas.prueba_estudio_flujo
"""

import sys
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from flujos import estudio_flujo  # noqa: E402
from libre import agente  # noqa: E402

BUENO = {"nombre": "Contestar el formulario", "descripcion": "Responde al momento a quien escribe y te avisa",
	"disparador": {"tipo": "formulario", "campos": [{"nombre": "correo", "tipo": "email"}, {"nombre": "mensaje", "tipo": "texto"}]},
	"pasos": [
		{"tipo": "parar", "si": {"valor": "{{disparador.mensaje}}", "vacio": True}, "motivo": "mensaje vacio"},
		{"id": "clasif", "tipo": "ia", "pregunta": "Clasifica: {{disparador.mensaje}}", "formato": "json", "ejemplo": {"tipo": "duda", "respuesta": ""}},
		{"tipo": "correo", "para": "{{disparador.correo}}", "asunto": "Gracias por escribirnos", "texto": "{{clasif.respuesta}}"},
		{"tipo": "guardar", "coleccion": "contactos", "datos": {"correo": "{{disparador.correo}}", "tipo": "{{clasif.tipo}}"}},
	]}


def _uso(i: int, herramienta: str, **args) -> dict:
	return {"type": "tool_use", "id": f"f{i}", "name": herramienta, "input": args}


GUION = [
	[_uso(1, "flujo", definicion={"nombre": "x", "disparador": {"tipo": "hora", "cron": "* * * * *"}, "pasos": [{"tipo": "ia"}]})],
	[_uso(2, "flujo", definicion={**BUENO, "pasos": BUENO["pasos"] + [{"tipo": "guardar", "coleccion": "inventada", "datos": {}}]})],
	[_uso(3, "flujo", definicion=BUENO)],
	[_uso(4, "probar", disparador={"correo": "ana@x.es", "mensaje": "¿Abrís el domingo?"})],
	[_uso(5, "terminar", resumen="x", huella={})],
	[_uso(6, "probar", disparador={"correo": "beto@x.es", "mensaje": ""})],
	[_uso(7, "terminar", titulo="Contestar el formulario", resumen="Contesta a quien escribe en tu formulario", huella={"tipo": "formulario"})],
]


def main() -> int:
	fallos: list[str] = []

	def check(nombre: str, ok: bool, detalle: str = "") -> None:
		print(("  OK    " if ok else "  FALLO ") + nombre + (f"  ({detalle})" if detalle and not ok else ""))
		if not ok:
			fallos.append(nombre)

	turno = {"n": 0}
	res: list = []

	def llamar(mensajes, gasto, modelo=None, sistema=None, herramientas=None):
		if len(mensajes) > 1 and isinstance(mensajes[-1]["content"], list):
			res.append(" ".join(str(r.get("content")) for r in mensajes[-1]["content"]))
		r = GUION[min(turno["n"], len(GUION) - 1)]
		turno["n"] += 1
		return {"content": r, "stop_reason": "tool_use"}

	agente._llamar = llamar
	with tempfile.TemporaryDirectory() as t:
		e = estudio_flujo.EstudioFlujo(Path(t) / "f", "cuando alguien escriba en mi formulario, contestale y apuntalo", "x", 1.0,
			Path(t) / "inf", colecciones=["contactos"])
		inf = e.ejecutar()
	check("rechaza cron cada minuto y paso sin pregunta", "NO guardado" in res[0] and "cron" in res[0] and "pregunta" in res[0], res[0][:300])
	check("rechaza colecciones que no tiene", "inventada" in res[1] and "NO guardado" in res[1], res[1][:200])
	check("guarda el bueno", "Guardado y valido" in res[2], res[2][:200])
	check("prueba en seco: correo a quien escribio", "Resultado: BIEN" in res[3] and "ana@x.es" in res[3] and "Gracias por escribirnos" in res[3], res[3][:900])
	check("pide un segundo caso antes de terminar", "dos disparadores" in res[4], res[4][:200])
	check("el caso raro para a tiempo", "parado: mensaje vacio" in res[5], res[5][:400])
	check("entrega", inf["ok"], str(inf)[:300])
	print("TODO BIEN" if not fallos else f"FALLOS: {fallos}")
	return 0 if not fallos else 1


if __name__ == "__main__":
	sys.exit(main())
