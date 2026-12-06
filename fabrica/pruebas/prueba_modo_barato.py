"""Modo barato: el grande planifica una vez, el pequeño construye con el plan, y el contador cobra bien cada modelo."""
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "director"))
import llm  # noqa: E402
from libre import agente  # noqa: E402
from web import estudio_web  # noqa: E402

fallos = []
## Precios: Sonnet lee caché a 0,05x; Haiku por encima de 100k cobra 5x.
c1 = llm.coste("claude-sonnet-5-5", {"cache_read_input_tokens": 1_000_000})
if abs(c1 - 0.10) > 1e-9:
	fallos.append(f"caché de Sonnet 5.5: {c1}")
if abs(llm.coste("claude-opus-5-5", {"output_tokens": 1_000_000}) - 20.0) > 1e-9:
	fallos.append("salida de Opus 5.5 no es 20 $/M")
corto = llm.coste("claude-haiku-5-5", {"input_tokens": 90_000, "output_tokens": 1000})
largo = llm.coste("claude-haiku-5-5", {"input_tokens": 110_000, "output_tokens": 1000})
if not (abs(corto - (0.009 + 0.0005)) < 1e-9 and abs(largo - (0.055 + 0.0025)) < 1e-9):
	fallos.append(f"tramos de Haiku: {corto} {largo}")

agente.MODO_BARATO = True
llamadas = []


def texto_falso(sistema, texto, gasto, modelo, max_tokens=4000):
	llamadas.append(("plan", modelo, sistema, texto))
	gasto.anotar(modelo, {"input_tokens": 9000, "output_tokens": 2500}, 1.0, "plan_maestro")
	return {"content": [{"type": "text", "text": "1. Tienda de cerámica para turistas. 2. Paleta #8a5a3c..."}]}


def llamar_falso(mensajes, gasto, modelo=None, sistema=None, herramientas=None):
	llamadas.append(("turno", modelo or agente.MODELO, mensajes[0]["content"]))
	return {"content": [{"type": "text", "text": "pienso"}], "usage": {}}


agente._llamar_texto = texto_falso
agente._llamar = llamar_falso
with tempfile.TemporaryDirectory() as d:
	c = Path(d)
	estudio_web.preparar(c)
	e = estudio_web.EstudioWeb(c, "Tienda online de cerámica artesana", "Barro Lento", 3.0, c / "inf", entrevista={"tipo": "Tienda online"})
	if not (e.barato and e.modelo == agente.MODELO_BARATO and e.contexto_max < 100_000):
		fallos.append(f"no entra en modo barato: {e.barato} {e.modelo} {e.contexto_max}")
	e.max_turnos = 1
	inf = e.ejecutar()
	plan = [x for x in llamadas if x[0] == "plan"]
	turnos = [x for x in llamadas if x[0] == "turno"]
	if len(plan) != 1 or plan[0][1] != agente.MODELO_EXPERTO or "Tienda online" not in plan[0][3]:
		fallos.append("el plan maestro no lo hace el grande con el encargo")
	if not turnos or turnos[0][1] != agente.MODELO_BARATO or not any("PLAN MAESTRO" in str(b.get("text", "")) for b in turnos[0][2]):
		fallos.append("el constructor no es el pequeño o no recibe el plan")
	if not inf.get("barato") or inf.get("usd", 0) <= 0:
		fallos.append(f"informe: {inf.get('barato')} {inf.get('usd')}")
	## Pro nunca va en barato.
	if estudio_web.EstudioWeb(c, "x" * 20, "x", 3.0, c / "i2", pro=True).barato:
		fallos.append("el Estudio Pro no debe ir en modo barato")
print("FALLOS:", fallos if fallos else "TODO BIEN")
sys.exit(1 if fallos else 0)
