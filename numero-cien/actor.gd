class_name Actor
extends Node2D
## Cuerpo de un personaje: posicion en unidades del mundo (1 = su altura), clip actual y su estela.
const U := 390.0
var h: Hojas
var clip := ""
var t := 0.0
var vel_clip := 1.0
var pos := Vector2.ZERO   # x derecha, y hacia arriba
var v := Vector2.ZERO
var mira := 1.0
var suelo := true
var blanco := 0.0
var estira := Vector2.ONE
var estela := []          # [tiempo, punta, medio, fuerza]
var reloj := 0.0
var transp := 1.0
var tiembla := 0.0
var mat: ShaderMaterial

func _init(hojas: Hojas) -> void:
	h = hojas
	mat = ShaderMaterial.new()
	mat.shader = load("res://actor.gdshader")
	material = mat

func pon(n: String, t0 := 0.0, vel := 1.0, fuerza := false) -> void:
	if clip == n and not fuerza:
		vel_clip = vel
		return
	clip = n
	t = t0
	vel_clip = vel

func dur() -> float:
	return h.clips[clip]["d"]

func acabo() -> bool:
	return not h.clips[clip]["b"] and t >= dur()

func avanza(dt: float) -> Vector2:
	## Devuelve lo que se desplaza la raiz del clip en este paso.
	var a := h.raiz(clip, t)
	t += dt * vel_clip
	if h.clips[clip]["b"]:
		t = fmod(t, dur())
		return Vector2.ZERO
	t = minf(t, dur())
	return h.raiz(clip, t) - a

func puntos(a: float, b: float) -> Array:
	## Muestras de la estela del clip entre dos tiempos, ya en el mundo.
	var o := []
	var e = h.clips[clip]["e"]
	if e == null:
		return o
	var k := h.esc / 1.0
	for q in e:
		if q[0] > a and q[0] <= b:
			o.append([q[0], pos + Vector2(q[1] * mira, q[2]) * k, pos + Vector2(q[3] * mira, q[4]) * k])
	return o

func _process(dt: float) -> void:
	blanco = maxf(0.0, blanco - dt * 11.0)
	estira = estira.lerp(Vector2.ONE, 1.0 - exp(-dt * 13.0))
	tiembla = maxf(0.0, tiembla - dt * 5.0)
	position = Vector2(pos.x * U, -pos.y * U) + Vector2(sin(reloj * 90.0) * 7.0 * tiembla, 0)
	mat.set_shader_parameter("blanco", clampf(blanco, 0.0, 1.0))
	queue_redraw()

func marco() -> Array:
	var c: Dictionary = h.clips[clip]
	var n: int = c["f"].size()
	var i := int(t * c["fps"] + 0.001)
	return c["f"][i % n if c["b"] else mini(i, n - 1)]

func _draw() -> void:
	if clip == "":
		return
	var f := marco()
	var k := U / 330.0
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(mira * k * estira.x, k * estira.y))
	draw_texture_rect_region(h.pag[int(f[0])], Rect2(f[5], f[6], f[3], f[4]), Rect2(f[1], f[2], f[3], f[4]), Color(1, 1, 1, transp))
