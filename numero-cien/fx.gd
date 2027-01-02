class_name Fx
extends Node2D
## Efectos planos con contorno: polvo, chispas, esquirlas, trozos, ondas y avisos.
const U := 390.0
var j: Node2D
var l := []        # particulas
var tro := []      # trozos del enemigo roto
var chi := []      # estrellas de impacto
var ond := []
var ani := []      # anillos de campana y brillos de aviso
var gri := []
var alm := []

func p(q: Vector2) -> Vector2: return Vector2(q.x * U, -q.y * U)

func polvo(q: Vector2, n: int, v: Vector2, r: float, ab := 0.35) -> void:
	for i in n:
		l.append({"k": 0, "q": q + Vector2(randf_range(-0.05, 0.05), randf_range(0, 0.02)), "v": Vector2(v.x * randf_range(0.3, 1.2) + randfn(0, ab), v.y * randf_range(0.2, 1.3)), "r": r * randf_range(0.6, 1.25), "t": 0.0, "d": randf_range(0.28, 0.55), "s": randf() * 6.0})

func chispas(q: Vector2, n: int, a: float, ab: float, v: float, fria := false) -> void:
	for i in n:
		var g := a + randfn(0, ab)
		l.append({"k": 1, "q": q, "v": Vector2.from_angle(g) * v * randf_range(0.35, 1.2), "t": 0.0, "d": randf_range(0.12, 0.34), "r": randf_range(1.6, 4.2), "b": randf() < 0.6, "f": fria})

func esquirlas(q: Vector2, n: int, v: float) -> void:
	for i in n:
		l.append({"k": 2, "q": q + Vector2(randfn(0, 0.07), randfn(0, 0.1)), "v": Vector2.from_angle(randf_range(0.1, 3.0)) * v * randf_range(0.3, 1.2), "t": 0.0, "d": randf_range(0.5, 1.1), "r": randf_range(0.007, 0.022), "a": randf() * 6.0, "w": randfn(0, 14)})

func estrella(q: Vector2, a: float, f: float, fria := false) -> void: chi.append([q, a, f, 0.0, fria])
func brillo(a: Actor, grande: bool) -> void: ani.append([a, 0.0, 0.36, 2 if grande else 1])
func anillo(q: Vector2) -> void: ani.append([q, 0.0, 0.7, 0])
func onda(q: Vector2, fria := false) -> void: ond.append([q, 0.0, fria])

func alma(q: Vector2, fin: Node2D, n: int) -> void:
	for i in n: alm.append([q + Vector2(randfn(0, 0.15), randfn(0, 0.25)), Vector2(randfn(0, 1.4), randf_range(0.4, 2.2)), 0.0, fin])

func rompe(a: Actor, dir: float, fuerza: float) -> void:
	## Parte el fotograma actual en una rejilla irregular y lanza cada trozo.
	var f := a.marco()
	var k := 1.0 / 330.0
	var nx := 5
	var ny := 8
	var g := []
	for y in ny + 1:
		var fila := []
		for x in nx + 1:
			fila.append(Vector2((x + (randf_range(-0.3, 0.3) if x > 0 and x < nx else 0.0)) / nx, (y + (randf_range(-0.3, 0.3) if y > 0 and y < ny else 0.0)) / ny))
		g.append(fila)
	var tx: Texture2D = a.h.pag[int(f[0])]
	var ts := tx.get_size()
	for y in ny:
		for x in nx:
			for lado in 2:
				var c: Array = [g[y][x], g[y][x + 1], g[y + 1][x + 1]] if lado == 0 else [g[y][x], g[y + 1][x + 1], g[y + 1][x]]
				var m: Vector2 = (c[0] + c[1] + c[2]) / 3.0
				var pts := PackedVector2Array()
				var uvs := PackedVector2Array()
				for q in c:
					pts.append(Vector2((q.x - m.x) * f[3] * a.mira, (q.y - m.y) * f[4]) * k * U)
					uvs.append(Vector2(f[1] + q.x * f[3], f[2] + q.y * f[4]) / ts)
				var w := a.pos + Vector2((f[5] + m.x * f[3]) * a.mira * k, -(f[6] + m.y * f[4]) * k)
				var e := (w - a.pos - Vector2(-dir * 0.15, 0.35)).normalized() * randf_range(0.7, 2.2) * fuerza
				tro.append({"p": pts, "u": uvs, "x": tx, "q": w, "v": e + Vector2(dir * 1.0 * fuerza + randfn(0, 0.3), randf_range(0.4, 1.7)), "a": 0.0, "w": randfn(0, 8), "t": 0.0})

func grieta(q: Vector2) -> void:
	var o := []
	for a in [-0.03, 0.04, PI - 0.03, PI + 0.05, 0.6, 2.4]:
		var z := q
		var s := PackedVector2Array([p(z) + Vector2(0, 2)])
		for i in 6:
			z.x += cos(a) * randf_range(0.05, 0.11) * (1.0 if absf(sin(a)) < 0.2 else 0.5)
			s.append(p(z) + Vector2(0, 2 + (randfn(0, 2.0) if absf(sin(a)) < 0.2 else (i + 1) * 5.5 * randf_range(0.7, 1.3))))
		o.append(s)
	gri.append([o, 0.0])

func paso(dt: float) -> void:
	for e in l:
		e.t += dt
		if e.k == 0:
			e.v.x *= exp(-dt * 4.5)
			e.v.y = e.v.y * exp(-dt * 3.0) + 0.12 * dt
		elif e.k == 1: e.v = e.v * exp(-dt * 5.0) + Vector2(0, -3.0 * dt)
		else:
			e.v.y -= 7.0 * dt
			e.a += e.w * dt
		e.q += e.v * dt
		if e.k == 2:
			var s: float = j.alto_suelo(e.q)
			if e.q.y < s + 0.01 and e.v.y < 0.0 and e.q.y > s - 0.2:
				e.q.y = s + 0.01
				e.v = Vector2(e.v.x * 0.5, -e.v.y * 0.35)
	l = l.filter(func(e): return e.t < e.d)
	for e in tro:
		e.t += dt
		e.v.y -= 8.5 * dt
		var y0: float = e.q.y
		e.q += e.v * dt
		e.a += e.w * dt
		var s: float = j.alto_suelo(Vector2(e.q.x, y0))
		if e.q.y < s + 0.02 and y0 >= s - 0.15 and e.v.y < 0.0:
			e.q.y = s + 0.02
			e.v = Vector2(e.v.x * 0.5, -e.v.y * 0.3)
			e.w *= 0.4
	tro = tro.filter(func(e): return e.t < 1.9)
	for c in chi: c[3] += dt
	chi = chi.filter(func(c): return c[3] < 0.16)
	for o in ond: o[1] += dt
	ond = ond.filter(func(o): return o[1] < 0.5)
	for a in ani: a[1] += dt
	ani = ani.filter(func(a): return a[1] < a[2] and (a[3] == 0 or is_instance_valid(a[0])))
	for g in gri: g[1] += dt
	gri = gri.filter(func(g): return g[1] < 5.0)
	for a in alm:
		a[2] += dt
		if not is_instance_valid(a[3]): continue
		var d: Vector2 = a[3].pos + Vector2(0, 0.5) - a[0]
		a[1] = a[1].lerp(d.normalized() * (2.0 + a[2] * 9.0), 1.0 - exp(-dt * (1.0 + a[2] * 9.0)))
		a[0] += a[1] * dt
	alm = alm.filter(func(a): return a[2] < 1.6 and is_instance_valid(a[3]) and (a[2] < 0.3 or a[0].distance_to(a[3].pos + Vector2(0, 0.5)) > 0.14))
	queue_redraw()

func bola(c: Vector2, r: float, s: float, col: Color) -> void:
	var o := PackedVector2Array()
	for i in 16:
		var a := TAU * i / 16.0
		o.append(c + Vector2.from_angle(a) * r * (1.0 + 0.13 * sin(a * 3.0 + s) + 0.08 * sin(a * 5.0 + s * 2.0)))
	draw_colored_polygon(o, col)

func _draw() -> void:
	for g in gri:
		var b := maxf(0.0, 1.0 - g[1] / 1.1)
		var al := clampf((5.0 - g[1]) * 1.2, 0, 1)
		for s in g[0]:
			draw_polyline(s, Color(0.03, 0.02, 0.03, al), 5.0, true)
			draw_polyline(s, Color(0.95 * b + 0.05, 0.10 * b + 0.02, 0.16 * b + 0.03, al), 2.0, true)
	for e in tro:
		var k := clampf((1.9 - e.t) / 0.45, 0.02, 1.0)
		draw_set_transform(p(e.q), -e.a, Vector2(k, k))
		draw_polygon(e.p, PackedColorArray([Color.WHITE]), e.u, e.x)
	draw_set_transform(Vector2.ZERO)
	for o in ond:
		var u: float = o[1] / 0.5
		var c := p(o[0])
		var r := U * (0.25 + 1.5 * (1.0 - pow(1.0 - u, 2.5)))
		for m in 2:
			var g := U * 0.10 * (1.0 if m == 0 else 0.45) * (1.0 - u)
			var q := PackedVector2Array()
			for i in 33:
				var a := PI + PI * i / 32.0
				q.append(c + Vector2(r * cos(a), r * 0.13 * sin(a)))
			for i in range(32, -1, -1):
				var a := PI + PI * i / 32.0
				var w := g * sqrt(sin(PI * i / 32.0)) + 1.0
				q.append(c + Vector2((r - w) * cos(a), (r * 0.13 - w) * sin(a)))
			var col := Color(1, 0.9, 0.9) if m == 1 else (Color(0.1, 0.8, 0.75) if o[2] else Color(0.95, 0.12, 0.2))
			for i in 32: draw_primitive(PackedVector2Array([q[i], q[i + 1], q[64 - i], q[65 - i]]), PackedColorArray([Color(col, pow(1.0 - u, 1.4))]), PackedVector2Array())
	for e in l:
		var u: float = e.t / e.d
		var c := p(e.q)
		if e.k == 0:
			var r: float = e.r * U * (0.55 + 0.9 * sqrt(u)) * (1.0 - maxf(0.0, u - 0.55) / 0.45)
			if r > 1.2:
				bola(c + Vector2(0, -r * 0.5), r, e.s, Color(0.38, 0.37, 0.41, 0.85))
				bola(c + Vector2(-r * 0.15, -r * 0.66), r * 0.72, e.s + 1.0, Color(0.60, 0.58, 0.64, 0.9))
		elif e.k == 1:
			var v := Vector2(e.v.x, -e.v.y) * U * 0.030
			var n: Vector2 = v.orthogonal().normalized() * e.r * (1.0 - u)
			draw_primitive(PackedVector2Array([c + v, c + n, c - v * 0.9, c - n]), PackedColorArray([Color(1, 0.95, 0.92) if e.b else (Color(0.25, 0.95, 0.9) if e.f else Color(1, 0.25, 0.28))]), PackedVector2Array())
		else:
			var r: float = e.r * U * (1.0 - 0.3 * u)
			var q := PackedVector2Array([c + Vector2.from_angle(e.a) * r, c + Vector2.from_angle(e.a + 2.0) * r * 0.8, c + Vector2.from_angle(e.a + 3.7) * r * 1.1])
			draw_primitive(q, PackedColorArray([Color(0.90, 0.88, 0.90)]), PackedVector2Array())
	for a in alm:
		var c := p(a[0])
		bola(c, 13.0, a[2] * 9.0, Color(0.75, 0.05, 0.10, 0.75))
		bola(c, 6.5, a[2] * 11.0, Color(1, 0.75, 0.7))
	for c in chi:
		var u: float = c[3] / 0.16
		var o := p(c[0])
		var largo: float = U * 0.62 * c[2] * (0.55 + 0.6 * u)
		var gro: float = U * 0.050 * c[2] * pow(1.0 - u, 1.3)
		for q in [[0.0, 1.0], [PI, 0.85], [PI / 2, 0.38], [-PI / 2, 0.42], [0.5, 0.3], [-2.6, 0.33]]:
			var w: Vector2 = Vector2.from_angle(-c[1] + q[0])
			var n: Vector2 = w.orthogonal()
			for m in 2:
				var x := 1.55 if m == 0 else 1.0
				draw_primitive(PackedVector2Array([o + n * gro * x, o + w * largo * q[1] * (1.12 if m == 0 else 1.0), o - n * gro * x, o - w * gro * x]), PackedColorArray([(Color(0.05, 0.6, 0.6) if c[4] else Color(0.85, 0.07, 0.14)) if m == 0 else Color(1, 0.97, 0.95)]), PackedVector2Array())
	for a in ani:
		var u: float = a[1] / a[2]
		if a[3] == 0:
			for k in 2:
				var w := u - 0.16 * k
				if w > 0.0: draw_arc(p(a[0]), U * (0.08 + 1.0 * w), 0, TAU, 48, Color(0.95, 0.78, 0.45, (1.0 - w) * 0.8), 4.0 * (1.0 - w) + 0.5, true)
		else:
			## destello del aviso: donde esta la mascara del enemigo
			var q: Actor = a[0]
			var c := p(q.pos + Vector2(0.20 * q.mira, 0.90 if a[3] == 1 else 0.66))
			var s: float = sin(PI * u) * (1.0 if a[3] == 1 else 1.35)
			var col := Color(1, 0.30, 0.25) if a[3] == 2 else Color(1, 0.93, 0.85)
			for k in 2:
				var d: Vector2 = Vector2(74, 0) * s if k == 0 else Vector2(0, 46) * s
				var n: Vector2 = d.orthogonal().normalized() * 6.0 * s
				draw_primitive(PackedVector2Array([c + d, c + n, c - d, c - n]), PackedColorArray([col]), PackedVector2Array())
