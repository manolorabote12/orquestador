"""Llamada a Claude con salida estructurada (herramienta forzada) y coste real por llamada.

Router de modelos: primero el barato (Haiku). Si su respuesta no pasa la validacion, se le
devuelven los errores para que la corrija una vez; si aun asi falla, se escala al modelo
superior (Sonnet). Asi el caso normal cuesta centimos y el dificil sigue saliendo bien.
"""

import json
import re
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field

API_URL = os.environ.get("ANTHROPIC_API_URL", "https://api.anthropic.com/v1/messages")
MODELOS = [
	os.environ.get("ORQ_MODELO_BARATO", "claude-haiku-5-5"),
	os.environ.get("ORQ_MODELO_SUPERIOR", "claude-sonnet-5-5"),
]
## USD por millon de tokens (entrada, salida). Revisar en https://docs.claude.com (precios).
PRECIOS = {
	"claude-haiku-5-5": (0.10, 0.50),        ## hasta 100K tokens de entrada (los prompts de la fabrica no llegan)
	"claude-haiku-4-5-20251001": (1.0, 5.0),
	"claude-sonnet-5-5": (2.0, 10.0),
	"claude-opus-5-5": (4.0, 20.0),          ## precios oficiales (platform.claude.com/docs/en/about-claude/pricing, dic 2026)
}
PRECIO_DESCONOCIDO = (5.0, 25.0)
## Modelos que rechazan tool_choice forzado (se descubren solos al primer error 400).
SIN_FORZAR: set[str] = set()
## 13 dic (medido con CORTES): en esos modelos (Sonnet 5.5) una petición sin «thinking» piensa por su cuenta y el
## pensamiento se comía todo el max_tokens («bloques: thinking:10409» sin herramienta); se repetía con el doble y así la
## canción gastaba 0,59 $ de texto y el cómic 1,08 $. Para rellenar una herramienta se pide el pensamiento mínimo
## («between_tools», el que la documentación da para apagarlo). Si un modelo no lo admite, se apunta aquí y se quita.
SIN_PENSAR_RECHAZADO: set[str] = set()
CORTES: list[dict] = []


## Leer de la caché cuesta 0,05x en Opus y Sonnet 5.5 (0,1x en los demás). Haiku 5.5 cobra 5 veces más si la
## petición pasa de 100.000 tokens de entrada (contando la caché): el estudio barato resume antes de llegar.
CACHE_LECTURA = {"claude-opus-5-5": 0.05, "claude-sonnet-5-5": 0.05}
TRAMOS_LARGOS = {"claude-haiku-5-5": (100_000, 5.0)}


def coste(modelo: str, uso: dict) -> float:
	pi, po = PRECIOS.get(modelo, PRECIO_DESCONOCIDO)
	ent = int(uso.get("input_tokens", 0))
	cache_w = int(uso.get("cache_creation_input_tokens", 0))
	cache_r = int(uso.get("cache_read_input_tokens", 0))
	sal = int(uso.get("output_tokens", 0))
	umbral, mult = TRAMOS_LARGOS.get(modelo, (0, 1.0))
	if umbral and ent + cache_w + cache_r > umbral:
		pi, po = pi * mult, po * mult
	return (ent * pi + cache_w * pi * 1.25 + cache_r * pi * CACHE_LECTURA.get(modelo, 0.1) + sal * po) / 1e6


## 7 dic: si la cuenta de Anthropic se queda sin saldo, cada encargo fallaba al momento uno detrás de otro. Ahora se
## marca aquí y el trabajador pausa la fábrica (los encargos esperan en cola y se avisa para recargar).
SIN_SALDO = {"ahora": False}
TEXTO_SIN_SALDO = "La IA de la fábrica se ha quedado sin saldo"


class ErrorIA(Exception):
	pass


## Todos los Gasto creados en el encargo en curso (el trabajador lo vacia al empezar cada uno): asi el desglose
## final suma tambien los de las recetas y agentes que crean el suyo propio (7 dic).
TODOS: list = []


@dataclass
class Gasto:
	llamadas: list[dict] = field(default_factory=list)

	def __post_init__(self) -> None:
		TODOS.append(self)

	@property
	def usd(self) -> float:
		return round(sum(c["usd"] for c in self.llamadas), 5)

	def desglose(self) -> dict:
		"""Donde se fue el dinero de texto: por modelo y por tarea (nota), de mas a menos (7 dic)."""
		por_modelo: dict[str, float] = {}
		por_nota: dict[str, float] = {}
		for c in self.llamadas:
			por_modelo[c["modelo"]] = por_modelo.get(c["modelo"], 0.0) + c["usd"]
			n = str(c.get("nota") or "?")[:40]
			por_nota[n] = por_nota.get(n, 0.0) + c["usd"]
		orden = lambda d: {k: round(v, 4) for k, v in sorted(d.items(), key=lambda kv: -kv[1])}
		return {"modelos": orden(por_modelo), "tareas": dict(list(orden(por_nota).items())[:12]),
			"llamadas": len(self.llamadas), "tokens_entrada": sum(c["entrada"] for c in self.llamadas),
			"tokens_salida": sum(c["salida"] for c in self.llamadas),
			## 8 dic: en qué se va el texto, en dólares: leer de la cache, escribir la cache (lo nuevo de cada turno y lo
			## que se reescribe al resumir o cambiar de modelo), entrada sin cache y lo que escribe la IA.
			"usd_partes": self._partes(),
			## Las 5 llamadas que mas escribieron (para ver si algo escribe de mas o se repite).
			"mas_salida": [{k: c.get(k) for k in ("nota", "modelo", "entrada", "salida", "usd")}
				for c in sorted(self.llamadas, key=lambda c: -c["salida"])[:5]],
			## 13 dic: respuestas cortadas por el limite (una cancion escribia 8.000-14.000 tokens): que trae cada una.
			"cortes": CORTES[-6:]}

	def _partes(self) -> dict:
		r = {"leer_cache": 0.0, "escribir_cache": 0.0, "entrada": 0.0, "salida": 0.0}
		for c in self.llamadas:
			pi, po = PRECIOS.get(c["modelo"], PRECIO_DESCONOCIDO)
			r["leer_cache"] += c.get("cache_r", 0) * pi * CACHE_LECTURA.get(c["modelo"], 0.1) / 1e6
			r["escribir_cache"] += c.get("cache_w", 0) * pi * 1.25 / 1e6
			r["entrada"] += c.get("nueva", 0) * pi / 1e6
			r["salida"] += c["salida"] * po / 1e6
		return {k: round(v, 3) for k, v in r.items()}

	def anotar(self, modelo: str, uso: dict, segundos: float, nota: str) -> None:
		usd = coste(modelo, uso)
		ent = int(uso.get("input_tokens", 0))
		cache_w = int(uso.get("cache_creation_input_tokens", 0))
		cache_r = int(uso.get("cache_read_input_tokens", 0))
		sal = int(uso.get("output_tokens", 0))
		self.llamadas.append({"modelo": modelo, "entrada": ent + cache_w + cache_r, "salida": sal,
			"usd": round(usd, 5), "segundos": round(segundos, 1), "nota": nota, "nueva": ent, "cache_w": cache_w, "cache_r": cache_r})


def clave() -> str:
	return os.environ.get("ANTHROPIC_API_KEY", "")


def llamar_herramienta(modelo: str, sistema: str, mensajes: list[dict], herramienta: dict,
		gasto: Gasto, nota: str, max_tokens: int = 3000, reintentos: int = 3) -> dict:
	"""1 - Una llamada forzando la herramienta. Devuelve el 'input' que la IA rellena."""
	if not clave():
		raise ErrorIA("Falta ANTHROPIC_API_KEY (o usa el modo --simulado)")
	cuerpo = {
		"model": modelo,
		"max_tokens": max_tokens,
		"system": [{"type": "text", "text": sistema, "cache_control": {"type": "ephemeral"}}],
		"tools": [herramienta],
		"tool_choice": {"type": "tool", "name": herramienta["name"]},
		"messages": mensajes,
	}
	datos = json.dumps(cuerpo).encode("utf-8")
	ultimo = ""
	for intento in range(reintentos):
		if modelo in SIN_FORZAR and cuerpo["tool_choice"]["type"] != "auto":
			## Algunos modelos nuevos no admiten forzar la herramienta: se pide con palabras.
			cuerpo["tool_choice"] = {"type": "auto"}
			cuerpo["system"] = [{**cuerpo["system"][0], "text": sistema + "\n\nResponde SIEMPRE llamando a la herramienta "
				+ herramienta["name"] + ", sin texto aparte."}]
			if modelo not in SIN_PENSAR_RECHAZADO:
				cuerpo["thinking"] = {"type": "between_tools"}
			datos = json.dumps(cuerpo).encode("utf-8")
		req = urllib.request.Request(API_URL, data=datos, method="POST", headers={
			"x-api-key": clave(), "anthropic-version": "2023-06-01", "content-type": "application/json",
		})
		t0 = time.time()
		try:
			## Las respuestas largas (el guion de un cómic, 8.000 tokens) tardan más de 2 minutos: el plazo crece con
			## lo que se pide (6 dic: el cómic se cortaba con «The read operation timed out»).
			with urllib.request.urlopen(req, timeout=max(120, 60 + max_tokens * 0.04)) as r:
				resp = json.loads(r.read().decode("utf-8"))
		except urllib.error.HTTPError as e:
			ultimo = f"HTTP {e.code}: {e.read().decode('utf-8', 'replace')[:300]}"
			if e.code == 400 and "credit balance" in ultimo:
				SIN_SALDO["ahora"] = True
				raise ErrorIA(TEXTO_SIN_SALDO) from e
			if e.code == 400 and "tool_choice" in ultimo and modelo not in SIN_FORZAR and intento < reintentos - 1:
				SIN_FORZAR.add(modelo)
				continue
			if e.code == 400 and "thinking" in ultimo and "thinking" in cuerpo and intento < reintentos - 1:
				SIN_PENSAR_RECHAZADO.add(modelo)
				cuerpo.pop("thinking", None)
				datos = json.dumps(cuerpo).encode("utf-8")
				continue
			## 2 - Saturacion o limite: se espera y se reintenta. Otros errores no se reintentan.
			if e.code in (429, 500, 502, 503, 529) and intento < reintentos - 1:
				time.sleep(2.0 * (intento + 1))
				continue
			raise ErrorIA(ultimo) from e
		except (urllib.error.URLError, TimeoutError) as e:
			ultimo = str(e)
			if intento < reintentos - 1:
				time.sleep(2.0 * (intento + 1))
				continue
			raise ErrorIA("No se pudo contactar con la IA: " + ultimo) from e
		gasto.anotar(modelo, resp.get("usage", {}), time.time() - t0, nota)
		if resp.get("stop_reason") == "refusal":
			raise ErrorIA("La IA ha rechazado la peticion")
		## Respuesta cortada por el limite: la herramienta llega a medias (12 nov: disenos de ~2.700
		## tokens contra un limite de 3.000). Se repite con el doble de espacio.
		if resp.get("stop_reason") == "max_tokens":
			bloques = resp.get("content", []) or []
			muestra = ""
			for b in bloques:
				if b.get("type") == "text":
					muestra = "texto: " + str(b.get("text", ""))[-300:]
				elif b.get("type") == "tool_use":
					muestra = "herramienta: " + json.dumps(b.get("input", {}), ensure_ascii=False)[-300:]
			CORTES.append({"nota": nota, "modelo": modelo, "max": cuerpo["max_tokens"], "forzada": cuerpo["tool_choice"]["type"] != "auto",
				"bloques": [f"{b.get('type')}:{len(json.dumps(b, ensure_ascii=False))}" for b in bloques][:6], "final": muestra})
		if resp.get("stop_reason") == "max_tokens" and cuerpo["max_tokens"] < 32000 and intento < reintentos - 1:
			cuerpo["max_tokens"] = min(32000, cuerpo["max_tokens"] * 2)
			datos = json.dumps(cuerpo).encode("utf-8")
			ultimo = "respuesta cortada por el limite de tokens"
			continue
		for bloque in resp.get("content", []):
			if bloque.get("type") == "tool_use" and bloque.get("name") == herramienta["name"]:
				return reubicar(reparar_entrada(bloque.get("input", {})), herramienta.get("input_schema", {}))
		ultimo = "La IA no uso la herramienta"
	raise ErrorIA(ultimo)


_PARAM = re.compile(r'<parameter name="([^"]+)">(.*?)(?=</parameter>|<parameter name="|$)', re.S)


def _desde_parametros(texto: str) -> object:
	"""'\n<parameter name="a">1</parameter><parameter name="b">x' -> {"a": 1, "b": "x"} (o el texto si no)."""
	if '<parameter name="' not in texto:
		return texto
	out: dict = {}
	for nombre, valor in _PARAM.findall(texto):
		v = valor.strip()
		try:
			out[nombre] = json.loads(v)
		except ValueError:
			out[nombre] = v
	return out or texto


def reparar_entrada(x: object) -> object:
	"""13 nov: con esquemas grandes Sonnet a veces escribe los objetos anidados como texto con etiquetas
	<parameter name="..."> (o como JSON en texto). Se reconstruyen antes de validar: si no, el diseno
	fallaba entero, se pagaba una correccion y a veces acababa en el modelo barato."""
	if isinstance(x, dict):
		return {k: reparar_entrada(v) for k, v in x.items()}
	if isinstance(x, list):
		return [reparar_entrada(v) for v in x]
	if isinstance(x, str):
		t = x.strip()
		if t.startswith("<parameter") or t.startswith("\n<parameter"):
			return reparar_entrada(_desde_parametros(t))
		if (t.startswith("{") and t.endswith("}")) or (t.startswith("[") and t.endswith("]")):
			try:
				return reparar_entrada(json.loads(t))
			except ValueError:
				return x
	return x


def reubicar(x: object, esquema: dict) -> object:
	"""Campos que se salieron a la raiz (13 nov: «tempo», «victoria», «nombre_plural»... junto a «titulo»):
	si un campo desconocido es propio de uno solo de los objetos del esquema, vuelve a su sitio."""
	props = esquema.get("properties") if isinstance(esquema, dict) else None
	if not isinstance(x, dict) or not isinstance(props, dict) or esquema.get("additionalProperties") is not False:
		return x
	for k in [k for k in x if k not in props]:
		duenos = [p for p, sub in props.items() if isinstance(sub, dict) and k in (sub.get("properties") or {})]
		if len(duenos) == 1:
			d = duenos[0]
			if not isinstance(x.get(d), dict):
				x[d] = {}
			x[d].setdefault(k, x[k])
			del x[k]
	return x


## Errores de validacion de cada modelo en la ultima llamada a con_router (para el informe: el 12 nov
## el reino tipo Kingshot salio como RPG porque Sonnet fallo dos veces y nadie supo por que).
ULTIMOS_ERRORES: list[str] = []


def con_router(sistema: str, usuario: str, herramienta: dict, validar, gasto: Gasto, primero_superior: bool = False,
		max_tokens: int = 8000) -> tuple[dict, str]:
	"""3 - Barato -> correccion con errores -> modelo superior. validar(dict) -> lista de errores.
	primero_superior: el modelo bueno primero (y el barato de reserva). Para el DISENO del juego: es la
	decision que mas pesa (genero, mundo, personajes, niveles) y cuesta centimos frente al arte."""
	errores_previos: list[str] = []
	ULTIMOS_ERRORES.clear()
	if primero_superior and _pasado("duro"):
		primero_superior = False
	for modelo in (list(reversed(MODELOS)) if primero_superior else MODELOS):
		mensajes = [{"role": "user", "content": usuario}]
		datos = llamar_herramienta(modelo, sistema, mensajes, herramienta, gasto, "diseno", max_tokens=max_tokens)
		errores = validar(datos)
		if not errores:
			return datos, modelo
		mensajes += [
			{"role": "assistant", "content": [{"type": "tool_use", "id": "t1", "name": herramienta["name"], "input": datos}]},
			{"role": "user", "content": [{"type": "tool_result", "tool_use_id": "t1", "is_error": True,
				"content": "El diseno no es valido. Corrige SOLO esto y vuelve a llamar a la herramienta:\n- " + "\n- ".join(errores[:12])}]},
		]
		ULTIMOS_ERRORES.extend(f"{modelo}: {e}" for e in errores[:4])
		datos = llamar_herramienta(modelo, sistema, mensajes, herramienta, gasto, "correccion", max_tokens=max_tokens)
		errores = validar(datos)
		if not errores:
			return datos, modelo
		ULTIMOS_ERRORES.extend(f"{modelo} (corregido): {e}" for e in errores[:4])
		errores_previos = errores
	raise ErrorIA("El diseno sigue sin ser valido: " + "; ".join(errores_previos[:5]))


## Pulir con crítica (7 dic): antes se reescribía UNA vez si la crítica bajaba de 8 y la reescritura no se volvía a
## mirar. Ahora se critica cada versión, se reescribe hasta «rondas» veces mientras no llegue al objetivo y se entrega
## la que mejor nota sacó (la reescritura no siempre mejora).
OBJETIVO_CRITICA = float(os.environ.get("ORQ_OBJETIVO_CRITICA", "8.5"))
## 13 dic: una sola reescritura. En las pruebas la segunda casi nunca sube la nota (canción 7,0 → 6,8; cuento 7,5 → 7,5) y
## costaba 2-4 minutos de espera y su dinero en cada creación.
RONDAS_CRITICA = int(os.environ.get("ORQ_RONDAS_CRITICA", "1"))


## Lo que dijeron los críticos en este encargo (el trabajador lo guarda en el proyecto: con datos reales se mejoran
## los prompts de los generadores). Un proceso hace un encargo cada vez.
CRITICAS: list[dict] = []


## Presupuesto de texto del encargo (7 dic): una novela larga gastó 2,76 $ pagando 120 tuercas. Con lo pagado se fija un
## tope: pasado el «blando» ya no se pule (se entrega la mejor versión que haya) y pasado el «duro» se escribe con el
## modelo barato. Nunca se corta un encargo pagado: solo se gasta con más cabeza. None = sin tope (pruebas, muestras).
TOPE: dict = {"blando": None, "duro": None}


def gastado() -> float:
	return sum(g.usd for g in TODOS)


def _pasado(clave: str) -> bool:
	v = TOPE.get(clave)
	return v is not None and gastado() >= v


## Creación en vivo (7 dic): quien quiera enterarse de las revisiones (el trabajador las enseña en la app mientras crea).
VIVO: dict = {"oir": None}


def _contar(mensaje: str) -> None:
	f = VIVO.get("oir")
	if f:
		try:
			f(mensaje)
		except Exception:  # noqa: BLE001 - contarlo nunca para la creación
			pass


def _problema(crit: dict) -> str:
	ps = [str(p).strip() for p in (crit.get("problemas") or []) if str(p).strip()]
	return (ps[0][:140] + ("…" if len(ps[0]) > 140 else "")) if ps else ""


def pulir(primera: dict, criticar, reescribir, objetivo: float | None = None, rondas: int | None = None) -> dict:
	"""criticar(x) -> {"nota", "problemas"}; reescribir(x, critica) -> x2. Devuelve la mejor versión, con «critica» (la
	suya) y «critica_previa» (la primera) si es una reescritura."""
	objetivo = OBJETIVO_CRITICA if objetivo is None else objetivo
	rondas = RONDAS_CRITICA if rondas is None else rondas
	if _pasado("blando"):
		return primera
	x = primera
	crit = criticar(x) or {}
	primera_crit = crit
	mejor, nota_mejor = x, float(crit.get("nota", 0) or 0)
	x["critica"] = crit
	CRITICAS.append({"nota": crit.get("nota"), "problemas": [str(p)[:200] for p in (crit.get("problemas") or [])[:8]]})
	if crit.get("nota") is not None:
		pr = _problema(crit)
		_contar(f"Un crítico lo revisa: {nota_mejor:.1f}/10" + (f". Lo mejoro: {pr}" if nota_mejor < objetivo and pr and rondas else ". Listo para seguir"))
	for _ in range(max(0, rondas)):
		if float(crit.get("nota", 0) or 0) >= objetivo or not crit.get("problemas"):
			break
		try:
			x = reescribir(x, crit)
		except ErrorIA:
			break
		crit = criticar(x) or {}
		CRITICAS.append({"nota": crit.get("nota"), "problemas": [str(p)[:200] for p in (crit.get("problemas") or [])[:8]]})
		x["critica"] = crit
		x["critica_previa"] = primera_crit
		nota = float(crit.get("nota", 0) or 0)
		mejoro = nota > nota_mejor
		_contar(f"Versión mejorada: {nota:.1f}/10" if mejoro else f"La nueva versión no mejora ({nota:.1f}/10): me quedo con la mejor")
		if nota >= nota_mejor:
			mejor, nota_mejor = x, nota
		## Si la reescritura no subio la nota, otra ronda igual no la sube: se para y se ahorra (7 dic).
		if not mejoro:
			break
	return mejor
