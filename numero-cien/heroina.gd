class_name Heroina
extends Actor
## La Segadora: la misma clase sirve para el jugador y para su cadaver.
const VEL := 2.9
const V0 := 7.7
const G_SUBE := 22.0
const G_BAJA := 31.0
const ATAQUES := ["golpe1", "golpe2", "golpe3", "aereo"]
var j: Node2D
var mando := {"x": 0.0, "salto": false, "salto_suelta": false, "ataque": false, "esquiva": false}
var b_salto := 0.0
var b_ataque := 0.0
var b_esquiva := 0.0
var coyote := 0.0
var invul := 0.0
var espera_esq := 0.0
var esq_aire := true
var ritmo := 1.0
var vida := 5
var vida_max := 5
var dano_extra := 0
var golpe_id := 0
var bando := 0
var muerta := false
var paso_n := 0
var ultimo_suelo := Vector2.ZERO
var hizo := {}

func atacando() -> bool:
	return clip in ATAQUES

func ventana() -> Array:
	## [inicio, fin, dano, empuje] del tramo que corta en este momento, o vacio.
	match clip:
		"golpe1":
			if t > 0.225 and t < 0.36: return [1, 1, 2.2]
		"golpe2":
			if t > 0.065 and t < 0.20: return [2, 1, 2.0]
		"golpe3":
			if t > 0.26 and t < 0.60: return [3, 1, 1.2]
			if t > 0.70 and t < 0.84: return [4, 2, 4.0]
		"aereo":
			if t > 0.125 and t < 0.27: return [5, 1, 2.0]
	return []

func lanza(n: String, t0: float, vel: float) -> void:
	pon(n, t0, vel, true)
	golpe_id += 1
	hizo.clear()
	b_ataque = 0.0
	if bando == 0 or absf(mando.x) > 0.3:
		if absf(mando.x) > 0.3: mira = signf(mando.x)

func paso(dt: float) -> void:
	reloj += dt
	invul = maxf(0.0, invul - dt)
	espera_esq -= dt
	b_salto -= dt; b_ataque -= dt; b_esquiva -= dt; coyote -= dt
	if mando.salto: b_salto = 0.13
	if mando.ataque: b_ataque = 0.26
	if mando.esquiva: b_esquiva = 0.16
	var antes := t
	var clip_antes := clip
	var r := avanza(dt * (ritmo if atacando() else 1.0))
	var x: float = mando.x if absf(mando.x) > 0.22 else 0.0
	if muerta:
		v.x = move_toward(v.x, 0.0, dt * 12.0)
	elif clip == "dano":
		v.x = move_toward(v.x, 0.0, dt * 9.0)
		if acabo(): pon("reposo")
	elif clip == "esquiva":
		v = Vector2(r.x / maxf(dt, 0.0001) * mira * 1.25, 0.0)
		if t > 0.27 and b_ataque > 0.0 and suelo: lanza("golpe1", 0.05, 1.9)
		elif t > 0.24 and b_salto > 0.0 and suelo: salta()
		elif t > 0.29 and (absf(x) > 0.0 or not suelo) or acabo(): pon("reposo" if suelo else "baja")
	elif atacando():
		ataca(r, x, dt)
	else:
		libre(x, dt)
	## gravedad
	if clip != "esquiva" and not (clip == "golpe3" and t > 0.22 and t < 0.765):
		if not suelo:
			v.y -= (G_SUBE if v.y > 0.0 else G_BAJA) * dt
			v.y = maxf(v.y, -10.5)
	elif clip == "golpe3":
		v.y = 0.0
	if mando.salto_suelta and v.y > 2.8 and not atacando(): v.y = 2.8
	mueve(dt, r)
	if clip in ATAQUES and clip == clip_antes: cortes(antes, t)
	estela = estela.filter(func(q): return reloj - q[0] < 0.17)
	if clip == "carrera":
		var n := int(t / dur() * 2.0 + 0.2)
		if n != paso_n:
			paso_n = n
			j.suena("paso%d" % (randi() % 3), -13.0, 0.12)
			j.fx.polvo(pos + Vector2(mira * 0.12, 0), 3, Vector2(-mira * 0.9, 0.35), 0.026)

func libre(x: float, dt: float) -> void:
	if suelo: coyote = 0.10; esq_aire = true
	if b_esquiva > 0.0 and espera_esq <= 0.0 and (suelo or esq_aire):
		if absf(x) > 0.0: mira = signf(x)
		b_esquiva = 0.0
		espera_esq = 0.55
		esq_aire = suelo
		pon("esquiva", 0.0, 1.0, true)
		invul = maxf(invul, 0.27)
		v.y = 0.0
		j.suena("tajo0", -11.0, 0.15)
		if suelo: j.fx.polvo(pos, 7, Vector2(-mira * 1.3, 0.35), 0.036)
		return
	if b_ataque > 0.0:
		if suelo: lanza("golpe1", 0.05, 1.9)
		else:
			lanza("aereo", 0.03, 1.35)
			v.y = maxf(v.y, 1.2)
		return
	if b_salto > 0.0 and coyote > 0.0:
		salta()
		return
	var obj := x * VEL * (1.0 if bando == 0 else 0.8)
	v.x = move_toward(v.x, obj, dt * (34.0 if suelo else 21.0))
	if absf(x) > 0.0: mira = signf(x)
	if suelo:
		if absf(x) > 0.0: pon("carrera", 0.0, clampf(absf(v.x) / 2.75, 0.55, 1.15))
		elif clip in ["vuelta1", "vuelta2", "cae"]:
			if acabo(): pon("reposo")
		elif clip != "reposo": pon("reposo")
	else:
		if v.y > 0.0:
			pon("sube", 0.0, 0.0)
			t = clampf((V0 - v.y) / V0, 0.0, 1.0) * 0.36
		else:
			pon("baja", 0.0, 0.0)
			t = clampf(-v.y / 8.0, 0.0, 1.0) * 0.40

func salta() -> void:
	v.y = V0
	suelo = false
	b_salto = 0.0
	coyote = 0.0
	estira = Vector2(0.86, 1.15)
	pon("sube", 0.0, 0.0, true)
	j.suena("salto", -9.0, 0.08)
	j.fx.polvo(pos, 6, Vector2(0, 0.35), 0.034)

func ataca(r: Vector2, x: float, dt: float) -> void:
	match clip:
		"golpe1":
			if t > 0.20: vel_clip = 1.0
			v.x = (2.1 * mira if t > 0.19 and t < 0.30 else move_toward(v.x, 0.0, dt * 26.0))
			if t > 0.34 and b_ataque > 0.0: lanza("golpe2", 0.0, 1.05)
			elif t > 0.44: sale("vuelta1", x)
			elif t > 0.335: corta_accion()
		"golpe2":
			v.x = (1.5 * mira if t < 0.14 else move_toward(v.x, 0.0, dt * 22.0))
			if t > 0.17 and b_ataque > 0.0: lanza("golpe3", 0.0, 1.32)
			elif acabo(): sale("vuelta2", x)
			elif t > 0.18: corta_accion()
		"golpe3":
			if t < 0.24: vel_clip = 1.32
			elif t < 0.66: vel_clip = 1.12
			else: vel_clip = 1.0
			v.x = r.x / maxf(dt, 0.0001) * mira * (1.5 if t < 0.77 else 1.0)
			if t > 0.755 and not hizo.has("suelo"):
				hizo["suelo"] = true
				if pos.y < 0.02 + j.alto_suelo(pos): j.golpe_suelo(self)
			if t > 1.08: corta_accion()
			if t > 1.08 and absf(x) > 0.0 or acabo(): sale("reposo", x)
			elif t > 1.08 and b_ataque > 0.0: lanza("golpe1", 0.05, 1.9)
		"aereo":
			v.x = move_toward(v.x, x * VEL, dt * 14.0)
			if suelo: pon("cae", 0.0, 1.5, true)
			elif acabo(): pon("baja")
	if clip in ATAQUES:
		var cu := {"golpe1": 0.19, "golpe2": 0.04, "golpe3": 0.25, "aereo": 0.10}
		if t > cu[clip] and not hizo.has("son"):
			hizo["son"] = true
			j.suena("tajo%d" % {"golpe1": 0, "golpe2": 1, "golpe3": 1, "aereo": 0}[clip], -5.0, 0.07)
		if clip == "golpe3" and t > 0.67 and not hizo.has("son2"):
			hizo["son2"] = true
			j.suena("tajo2", -3.0, 0.05)

func corta_accion() -> void:
	if b_esquiva > 0.0 and espera_esq <= 0.0 or b_salto > 0.0 and suelo:
		pon("reposo")
		coyote = 0.1
		libre(mando.x, 0.0)

func sale(n: String, x: float) -> void:
	pon(n if absf(x) < 0.22 else "carrera", 0.0, 1.25)

func mueve(dt: float, r: Vector2) -> void:
	var ant := pos
	pos += v * dt
	if clip == "golpe3" and t > 0.20 and t < 0.80: pos.y += r.y
	var s: float = j.piso(ant, pos, v.y)
	var estaba := suelo
	if clip == "golpe3" and t > 0.24 and t < 0.755:
		suelo = false
	elif v.y <= 0.01 and s > -99.0 and pos.y <= s + 0.012:
		pos.y = s
		if not estaba and v.y < -2.0 and not atacando() and clip != "esquiva" and not muerta:
			j.suena("caida", -12.0 if v.y > -8.0 else -7.0, 0.08)
			j.fx.polvo(pos, 7, Vector2(0, 0.3), 0.036, 1.3)
			estira = Vector2(1.14, 0.84)
			if clip != "dano": pon("cae", 0.07, 1.7, true)
		v.y = 0.0
		suelo = true
	elif clip == "golpe3" and t <= 0.80 and estaba and t < 0.24:
		suelo = true
	else:
		suelo = false
	pos.x = clampf(pos.x, j.LIM.x, j.LIM.y)
	if suelo and j.seguro(pos): ultimo_suelo = pos

func cortes(a: float, b: float) -> void:
	var w := ventana()
	for q in puntos(a, b):
		var f := 0.0
		if not estela.is_empty():
			var u = estela[-1]
			f = clampf((q[1].distance_to(u[1]) / maxf(0.001, (q[0] - u[4]) if u[5] == clip else 1.0) - 4.5) / 4.0, 0.0, 1.0)
		var viva: bool = not w.is_empty() or clip == "golpe3" and t > 0.24 and t < 0.85
		estela.append([reloj - (b - q[0]) / maxf(0.2, vel_clip * ritmo), q[1], q[2], f if viva else 0.0, q[0], clip])
		if not w.is_empty(): j.corta(self, w, q[2], q[1])

func herir(dir: float, n := 1) -> bool:
	if invul > 0.0 or muerta: return false
	vida -= n
	mira = -dir
	invul = 1.15 if bando == 0 else 0.0
	blanco = 1.3
	v = Vector2(dir * 3.1, 2.2)
	suelo = false
	estela.clear()
	if vida <= 0:
		muerta = true
		v = Vector2(dir * 2.0, 1.6)
		pon("muerte", 0.0, 1.0, true)
	else: pon("dano", 0.0, 1.0, true)
	return true
