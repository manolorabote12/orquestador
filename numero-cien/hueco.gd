class_name Hueco
extends Actor
## Soldado de porcelana: acecha, avisa y ataca de dos formas.
var j: Node2D
var vida := 7
var espera := 0.8
var hizo := {}
var ultimo := -1
var ultimo_ven := -1
var casa := 0.0
var visto := false
var aguante := 0.0

func paso(dt: float) -> void:
	reloj += dt
	espera -= dt
	aguante -= dt
	var o: Heroina = j.hero
	var d := o.pos.x - pos.x
	var l := absf(d)
	var antes := t
	var r := avanza(dt)
	if not visto and l < 3.6 and absf(o.pos.y - pos.y) < 1.6:
		visto = true
		espera = 0.45
	match clip:
		"h_quieto", "h_anda":
			v.x = 0.0
			if visto and not o.muerta:
				mira = signf(d) if l > 0.08 else mira
				var mismo := absf(o.pos.y - pos.y) < 0.75
				if espera <= 0.0 and mismo and l < 0.95 and j.turno(self): ataca("h_zarpazo")
				elif espera <= 0.0 and mismo and l > 1.15 and l < 2.25 and j.turno(self) and randf() < 0.045: ataca("h_embiste")
				elif l > 0.78 and j.hay_suelo(pos + Vector2(mira * 0.35, 0)):
					pon("h_anda", 0.0, 1.25)
					v.x = mira * 0.95 * 1.25
				else: pon("h_quieto")
			else: pon("h_quieto")
		"h_zarpazo", "h_embiste":
			v.x = r.x / maxf(dt, 0.0001) * mira * h.esc
			if not j.hay_suelo(pos + Vector2(mira * 0.30, 0)) and suelo: v.x = 0.0
			garras(antes, t)
			if clip == "h_embiste":
				pos.y += r.y * h.esc
				if t > 0.95 and not hizo.has("cae"):
					hizo["cae"] = true
					j.suena("caida", -6.0, 0.08)
					j.fx.polvo(pos + Vector2(mira * 0.2, 0), 9, Vector2(mira * 0.6, 0.35), 0.042, 1.2)
					j.sacude(5.0)
			if acabo():
				pon("h_quieto")
				espera = randf_range(0.75, 1.5)
				if clip == "h_embiste": espera += 0.2
		"h_dano":
			v.x = move_toward(v.x, 0.0, dt * 9.0)
			if acabo():
				pon("h_quieto")
				espera = randf_range(0.0, 0.35)
		"h_aire":
			v.y -= 13.0 * dt
			v.x = move_toward(v.x, 0.0, dt * 1.2)
			if v.y < 0.0 and pos.y <= j.alto_suelo(pos):
				pos.y = j.alto_suelo(pos)
				v.y = 0.0
				j.fx.polvo(pos, 8, Vector2(0, 0.3), 0.04, 1.3)
				j.suena("caida", -9.0, 0.1)
				pon("h_dano", 0.10, 0.9, true)
	pos.x += v.x * dt
	## cuerpos que no se meten uno dentro de otro
	if clip != "h_aire" and not o.muerta and o.clip != "esquiva" and absf(o.pos.y - pos.y) < 0.7 and l < 0.44:
		var s := -signf(d) if l > 0.01 else -mira
		var q := pos + Vector2(s * minf(0.44 - l, dt * 2.6), 0)
		if hay_bajo(q): pos = q
	pos.y += (v.y * dt if clip == "h_aire" else 0.0)
	estela = estela.filter(func(q): return reloj - q[0] < 0.13)

func ataca(n: String) -> void:
	hizo.clear()
	pon(n, 0.0, 1.0, true)
	j.suena("aviso", -11.0, 0.1)
	j.fx.brillo(self, n == "h_embiste")

func garras(a: float, b: float) -> void:
	var ven := 0
	if clip == "h_zarpazo":
		if t > 0.535 and t < 0.65: ven = 1
		elif t > 0.825 and t < 0.93: ven = 2
	elif t > 0.64 and t < 1.0: ven = 3
	if ven == 0: return
	if not hizo.has(ven):
		hizo[ven] = true
		j.suena("garra", -6.0, 0.1)
	for q in puntos(a, b):
		## q[1] = garra derecha, q[2] = garra izquierda
		var g: Vector2 = q[1] if ven == 1 else q[2]
		estela.append([reloj - (b - q[0]), g, g.lerp(pos + Vector2(0, 0.62), 0.30), 1.0, q[0], ven])
		var o: Heroina = j.hero
		var c := o.pos + Vector2(0, 0.34 if o.clip == "esquiva" else 0.48)
		var e := g - c
		if absf(e.x) < 0.27 and absf(e.y) < 0.50 or ven == 3 and absf(pos.x + mira * 0.2 - c.x) < 0.34 and absf(pos.y + 0.45 - c.y) < 0.55:
			if not hizo.has("dio%d" % ven):
				if j.hiere_hero(signf(c.x - pos.x) if absf(c.x - pos.x) > 0.02 else mira): hizo["dio%d" % ven] = true

func herir(w: Array, dir: float) -> void:
	vida -= w[1]
	blanco = 1.35
	visto = true
	if vida <= 0: return
	if w[0] in [2, 4] or clip == "h_aire":
		pon("h_aire", 0.0, 1.0, true)
		v = Vector2(dir * (0.9 if w[0] != 4 else 2.0), {2: 3.5, 3: 1.5, 4: 3.0, 1: 2.2, 5: 2.0}[w[0]])
		mira = -dir
	elif clip == "h_embiste" and t > 0.5 and t < 1.0 or clip == "h_zarpazo" and t > 0.40 and t < 0.95 and w[0] != 4: return
	else:
		pon("h_dano", 0.0, 1.0, true)
		v.x = dir * w[2]
		mira = -dir
	estela.clear()

func hay_bajo(q: Vector2) -> bool: return j.hay_suelo(q) or not j.hay_suelo(pos)
