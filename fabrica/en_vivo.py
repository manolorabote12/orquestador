"""Creación en vivo (5 dic): lo que las recetas enseñan mientras crean y la pausa para pedir un cambio.

	mostrar(avisar, paso, mensaje, foto=ruta | texto=str): la app lo ve al momento (foto o texto para leer).
	consultar(preguntar, resumen) -> cambios pedidos o None (si nadie contesta, la receta sigue sola).
Las recetas funcionan igual sin esto (pruebas, guiones de RunPod): un avisar de 3 argumentos o preguntar=None.
"""

CLAVE_CAMBIOS = "Cambios que pide el cliente tras ver el primer borrador (obligatorio aplicarlos)"


def mostrar(avisar, paso: str, mensaje: str, foto=None, texto: str | None = None, titulo: str | None = None) -> None:
	try:
		avisar(paso, "info", mensaje, foto=foto, texto=texto, titulo_texto=titulo)
	except TypeError:
		avisar(paso, "info", mensaje)


def consultar(preguntar, resumen: str) -> str | None:
	if not preguntar:
		return None
	try:
		r = preguntar(resumen)
	except Exception:  # noqa: BLE001 - si la pausa falla, se sigue como si nadie hubiera contestado
		return None
	r = (r or "").strip()
	return r or None


def con_cambios(entrevista: dict, cambios: str) -> dict:
	return {**entrevista, CLAVE_CAMBIOS: cambios[:600]}
