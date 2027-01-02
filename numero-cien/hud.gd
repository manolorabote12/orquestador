class_name Hud
extends Control
## Vida, mandos tactiles y carteles.
var j: Node2D
var tx := {}
var letra: Font
var dedo_mov := -1
var ori := Vector2.ZERO
var palanca := Vector2.ZERO
var pul := {}        # dedo -> boton
var apretado := {"ataque": 0.0, "salto": 0.0, "esquiva": 0.0}
var tactil := false
var vida_vista := 5.0
var golpe := 0.0

func _ready() -> void:
	set_anchors_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	letra = load("res://arte/letra.ttf")
	for n in ["ataque", "salto", "esquiva", "marco", "vida", "vacia", "alma"]: tx[n] = load("res://arte/i_%s.png" % n)
	tactil = DisplayServer.is_touchscreen_available() or "--tactil" in OS.get_cmdline_user_args()

func sitios() -> Dictionary:
	var s := size
	return {"ataque": [s - Vector2(205, 200), 104.0], "salto": [s - Vector2(420, 128), 80.0], "esquiva": [s - Vector2(178, 412), 74.0]}

func botones_panel() -> Array:
	var c := size / 2.0
	match j.estado:
		"elige": return [["absorber", Rect2(c.x - 430, c.y + 40, 400, 190)], ["liberar", Rect2(c.x + 30, c.y + 40, 400, 190)]]
		"fin": return [["otra", Rect2(c.x - 200, c.y + 130, 400, 96)]]
	return []

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		tactil = true
		var q: Vector2 = get_global_transform_with_canvas().affine_inverse() * e.position
		if e.pressed: toca(e.index, q)
		else: suelta(e.index)
	elif e is InputEventScreenDrag and e.index == dedo_mov:
		palanca = (get_global_transform_with_canvas().affine_inverse() * e.position - ori)
		if palanca.length() > 92.0:
			ori += palanca - palanca.limit_length(92.0)
			palanca = palanca.limit_length(92.0)
	elif e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and e.pressed and j.estado != "juego": toca(-5, e.position)

func toca(i: int, q: Vector2) -> void:
	if j.estado == "titulo":
		j.empieza()
		return
	for b in botones_panel():
		if b[1].has_point(q):
			j.elige(b[0])
			return
	if j.estado != "juego": return
	if q.x < size.x * 0.45:
		dedo_mov = i
		ori = q
		palanca = Vector2.ZERO
		return
	var mejor := ""
	var d := 1.0
	var s := sitios()
	for n in s:
		var x: float = q.distance_to(s[n][0]) / (s[n][1] * 1.55)
		if x < d: d = x; mejor = n
	if mejor != "":
		pul[i] = mejor
		apretado[mejor] = 1.0
		j.pulsa[mejor] = true
		if OS.has_feature("mobile"): Input.vibrate_handheld(12)

func suelta(i: int) -> void:
	if i == dedo_mov: dedo_mov = -1; palanca = Vector2.ZERO
	if pul.has(i):
		if pul[i] == "salto": j.pulsa["salto_suelta"] = true
		pul.erase(i)

func eje() -> float:
	var x := palanca.x / 92.0
	return 0.0 if absf(x) < 0.20 else signf(x) * minf(1.0, absf(x) * 1.5)

func _process(dt: float) -> void:
	size = get_viewport_rect().size
	for n in apretado: apretado[n] = maxf(0.0 if not n in pul.values() else 0.6, apretado[n] - dt * 5.0)
	golpe = maxf(0.0, golpe - dt * 2.5)
	queue_redraw()

func texto(s: String, c: Vector2, t: int, col := Color(0.93, 0.91, 0.87), cen := true) -> void:
	var w := letra.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, t).x
	var q := c - Vector2(w / 2.0 if cen else 0.0, -t * 0.35)
	draw_string_outline(letra, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, t, maxi(4, t / 6), Color(0.02, 0.01, 0.02, col.a * 0.9))
	draw_string(letra, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, t, col)

func icono(n: String, c: Vector2, lado: float, col := Color.WHITE) -> void:
	var z: Vector2 = tx[n].get_size()
	z *= lado / maxf(z.x, z.y)
	draw_texture_rect(tx[n], Rect2(c - z / 2.0, z), false, col)

func _draw() -> void:
	var h: Heroina = j.hero
	if h == null: return
	if j.estado in ["juego", "muerte", "elige"]:
		for i in h.vida_max:
			var c := Vector2(74 + i * 74, 70)
			var roto := i >= h.vida
			var s := 64.0 * (1.0 + (0.35 * golpe if i == h.vida else 0.0))
			icono("vacia" if roto else "vida", c, s, Color(1, 1, 1, 0.75 if roto else 1.0))
		for i in h.dano_extra: icono("alma", Vector2(70 + i * 46, 138), 46)
		if j.cadaver != null and j.cadaver.vida > 0 and j.cad_vivo:
			var w := 620.0
			var q := Vector2(size.x / 2.0 - w / 2.0, 62)
			texto("Tu cad\u00e1ver", Vector2(size.x / 2.0, 36), 30, Color(0.55, 0.95, 0.9))
			draw_rect(Rect2(q - Vector2(4, 4), Vector2(w + 8, 20)), Color(0.02, 0.02, 0.03, 0.9))
			draw_rect(Rect2(q, Vector2(w * j.cadaver.vida / float(j.cadaver.vida_max), 12)), Color(0.18, 0.80, 0.75))
	if j.estado == "juego" and tactil:
		if dedo_mov != -1:
			icono("marco", ori, 250, Color(1, 1, 1, 0.55))
			draw_circle(ori + Vector2(palanca.x, palanca.y * 0.4), 38, Color(0.9, 0.87, 0.82, 0.75))
		else: icono("marco", Vector2(210, size.y - 200), 230, Color(1, 1, 1, 0.28))
		var s := sitios()
		for n in s:
			var c: Vector2 = s[n][0]
			var r: float = s[n][1] * (1.0 - 0.10 * apretado[n])
			draw_circle(c, r * 0.80, Color(0.04 + 0.5 * apretado[n], 0.03, 0.05, 0.62))
			icono("marco", c, r * 2.7, Color(1, 1, 1, 0.92))
			icono(n, c, r * 1.25, Color(1, 1, 1, 0.97) if n != "salto" else Color(2.1, 2.1, 2.3, 0.97))
	var c := size / 2.0
	match j.estado:
		"titulo":
			draw_rect(Rect2(Vector2.ZERO, size), Color(0.01, 0.01, 0.02, 0.55))
			texto("LA N\u00daMERO CIEN", c + Vector2(size.x * 0.10, -60), 100)
			texto("Piso 1 \u00b7 La catedral en ruinas", c + Vector2(size.x * 0.10, 30), 36, Color(0.86, 0.30, 0.32))
			texto("Toca para empezar", c + Vector2(size.x * 0.10, 150), 32, Color(0.9, 0.88, 0.84, 0.6 + 0.4 * sin(j.reloj * 3.0)))
		"elige":
			draw_rect(Rect2(Vector2.ZERO, size), Color(0.01, 0.01, 0.02, 0.62))
			texto("Te has vencido a ti misma", c + Vector2(0, -150), 54)
			texto("\u00bfQu\u00e9 haces con ella?", c + Vector2(0, -80), 32, Color(0.8, 0.78, 0.76))
			for b in botones_panel():
				var si: bool = b[0] == "absorber"
				panel(b[1], Color(0.80, 0.10, 0.16) if si else Color(0.20, 0.72, 0.68))
				var m: Vector2 = b[1].get_center()
				icono("alma" if si else "vida", Vector2(b[1].position.x + 78, m.y), 104)
				texto("Absorber" if si else "Liberar", Vector2(m.x + 50, m.y - 26), 42)
				texto("Golpeas m\u00e1s fuerte" if si else "Un coraz\u00f3n m\u00e1s", Vector2(m.x + 50, m.y + 30), 25, Color(0.82, 0.8, 0.78))
		"fin":
			draw_rect(Rect2(Vector2.ZERO, size), Color(0.01, 0.01, 0.02, 0.62))
			texto("PISO SUPERADO", c + Vector2(0, -130), 78)
			texto("Tiempo %d:%02d   \u00b7   Muertes %d   \u00b7   Enemigos %d" % [int(j.crono) / 60, int(j.crono) % 60, j.muertes, j.bajas], c + Vector2(0, -30), 34, Color(0.85, 0.83, 0.8))
			texto("El piso ya ha cambiado", c + Vector2(0, 40), 28, Color(0.86, 0.30, 0.32))
			for b in botones_panel():
				panel(b[1], Color(0.80, 0.10, 0.16))
				texto("Volver a entrar", b[1].get_center(), 38)
	if j.aviso_t > 0.0 and j.estado == "juego": texto(j.aviso, Vector2(c.x, size.y * 0.24), 34, Color(0.93, 0.91, 0.87, minf(1.0, j.aviso_t)))
	if j.negro > 0.0: draw_rect(Rect2(Vector2.ZERO, size), Color(0.01, 0.0, 0.01, j.negro))

func panel(r: Rect2, col: Color) -> void:
	draw_rect(r, Color(0.05, 0.045, 0.06, 0.94))
	draw_rect(r.grow(-7), Color(col, 0.16))
	draw_rect(r, Color(0.52, 0.42, 0.26), false, 5.0)
	draw_rect(r.grow(-7), Color(col, 0.9), false, 2.0)
