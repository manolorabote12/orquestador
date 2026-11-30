class_name Busqueda
extends RefCounted
## Busqueda de jugadas para el bot de un juego de decisiones (tactico por turnos, cartas, puzle por turnos): prueba
## cada jugada en una COPIA del estado y mira varias jugadas por delante. Ganar antes vale mas que ganar despues (si no,
## el bot aplaza la victoria para siempre). Probado en Roseton (30 nov 2026), donde un bot de una sola jugada huia
## sin fin y otro sin preferencia por ganar ya no remataba nunca.
## Le pasas funciones de TU juego:
##   copiar(estado) -> estado nuevo independiente   jugadas(estado) -> Array   aplicar(estado, jugada) -> bool
##   valor(estado) -> float (mas alto = mejor para el jugador)   fin(estado) -> int (1 ganado, -1 perdido, 0 sigue)

const GANAR: float = 100000.0


## La mejor jugada desde «estado» mirando «profundidad» jugadas propias (2 basta casi siempre). null si no hay.
static func mejor(estado: Variant, copiar: Callable, jugadas: Callable, aplicar: Callable, valor: Callable, fin: Callable,
		profundidad: int = 2) -> Variant:
	var elegida: Variant = null
	var mejor_v: float = -INF
	for j: Variant in jugadas.call(estado):
		var c: Variant = copiar.call(estado)
		if not bool(aplicar.call(c, j)):
			continue
		var v: float = _valorar(c, copiar, jugadas, aplicar, valor, fin, profundidad - 1)
		if v > mejor_v:
			mejor_v = v
			elegida = j
	return elegida


static func _valorar(estado: Variant, copiar: Callable, jugadas: Callable, aplicar: Callable, valor: Callable, fin: Callable,
		resto: int) -> float:
	var f: int = int(fin.call(estado))
	if f != 0:
		## Ganar ya > ganar en la siguiente: cuanto mas resto queda, mas vale.
		return float(f) * GANAR * (1.0 + 0.01 * float(resto))
	var base: float = float(valor.call(estado))
	if resto <= 0:
		return base
	var mejor_v: float = base - 1.0
	for j: Variant in jugadas.call(estado):
		var c: Variant = copiar.call(estado)
		if bool(aplicar.call(c, j)):
			mejor_v = maxf(mejor_v, _valorar(c, copiar, jugadas, aplicar, valor, fin, resto - 1))
	return mejor_v


## «Prisa» de 0 a 1 segun los turnos: usala en tu valor() para que, si el combate se alarga, el bot acepte riesgos
## y lo cierre (como haria una persona). desde: turno en que empieza a crecer; hasta: turno en que llega a 1.
static func prisa(turno: int, desde: int = 14, hasta: int = 30) -> float:
	return clampf(float(turno - desde) / float(maxi(1, hasta - desde)), 0.0, 1.0)
