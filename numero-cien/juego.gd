extends Node2D
## La Numero Cien, prueba jugable: una sala que cambia, seis huecos y tu propio cadaver.
const U := 390.0
const PISO := 26.0
const LIM := Vector2(-2.6, 25.2)
const SALAS := [
	{"s": [[-4, 7.6], [9.0, 15.0], [16.5, 27]], "p": [[4.2, 5.7, 1.0], [10.6, 12.1, 1.0], [12.9, 14.4, 1.95], [18.6, 20.1, 1.0]], "e": [3.4, 6.3, 10.4, 13.4, 18.2, 21.6]},
	{"s": [[-4, 5.6], [7.0, 12.4], [13.8, 27]], "p": [[2.0, 3.5, 1.05], [8.4, 9.9, 1.0], [15.4, 16.9, 1.0], [17.6, 19.1, 1.95], [19.8, 21.3, 1.0]], "e": [3.2, 8.2, 11.2, 15.6, 18.4, 21.8]},
	{"s": [[-4, 9.4], [10.9, 18.2], [19.6, 27]], "p": [[3.0, 4.5, 1.0], [5.2, 6.7, 1.95], [12.4, 13.9, 1.0], [15.0, 16.5, 1.0]], "e": [3.8, 7.6, 12.0, 14.6, 17.0, 21.4]},
]
var hs: Hojas
var hh: Hojas
var mundo: Node2D
var fx: Fx
var hud: Hud
var hero: Heroina
var cadaver: Heroina
var cad_vivo := false
var cad_lleva := 0
var cad_t := 0.0
var cad_plan := ""
var cad_golpe := 0
var enem: Array[Hueco] = []
var estado := "titulo"
var sala := 0
var vuelta := 0
var pulsa := {}
var pausa := 0.0
var cam := Vector2(0.6, 0.5)
var zoom := 1.0
var golpe_z := 0.0
var sac := 0.0
var reloj := 0.0
var crono := 0.0
var muertes := 0
var bajas := 0
var fin_t := 0.0
var aviso := ""
var aviso_t := 0.0
var avisos := []
var negro := 1.0
var impacto := 0
var impacto_ult := -99.0
var rect_imp: ColorRect
var turno_t := 0.0
var c_fondo: Capa
var c_suelo: Capa
var c_est: Capa
var t_fondo: Texture2D
var t_suelo: Texture2D
var t_plat: Texture2D
var sons := {}
var voces: Array[AudioStreamPlayer] = []
var voz := 0
var bot := false
var registro := {}

class Capa extends Node2D:
	var f: Callable
	func _draw() -> void: f.call(self)

func capa(f: Callable, pad: Node, z: int) -> Capa:
	var c := Capa.new()
	c.f = f
	c.z_index = z
	pad.add_child(c)
	return c

func _ready() -> void:
	bot = "--bot" in OS.get_cmdline_user_args()
	randomize()
	hs = Hojas.leer("seg", 11, 1.0)
	hh = Hojas.leer("hue", 4, 1.06)
	t_fondo = load("res://arte/fondo.jpg")
	t_suelo = load("res://arte/suelo.png")
	t_plat = load("res://arte/plat.png")
	texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
	c_fondo = capa(pinta_fondo, self, -10)
	mundo = Node2D.new()
	add_child(mundo)
	c_suelo = capa(pinta_suelo, mundo, -5)
	c_est = capa(pinta_estelas, mundo, 2)
	fx = Fx.new()
	fx.j = self
	fx.z_index = 4
	mundo.add_child(fx)
	var ci := CanvasLayer.new()
	ci.layer = 2
	add_child(ci)
	rect_imp = ColorRect.new()
	rect_imp.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect_imp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var m := ShaderMaterial.new()
	m.shader = load("res://impacto.gdshader")
	rect_imp.material = m
	rect_imp.visible = false
	ci.add_child(rect_imp)
	var ch := CanvasLayer.new()
	ch.layer = 5
	add_child(ch)
	hud = Hud.new()
	hud.j = self
	ch.add_child(hud)
	for n in ["tajo0", "tajo1", "tajo2", "golpe0", "golpe1", "golpe2", "cristal0", "cristal1", "campana", "campanita", "salto", "caida", "paso0", "paso1", "paso2", "garra", "aviso", "herida"]: sons[n] = load("res://son/%s.wav" % n)
	for i in 14:
		var a := AudioStreamPlayer.new()
		add_child(a)
		voces.append(a)
	var am := AudioStreamPlayer.new()
	var w: AudioStreamWAV = load("res://son/ambiente.wav")
	w.loop_mode = AudioStreamWAV.LOOP_FORWARD
	w.loop_end = int(w.get_length() * w.mix_rate)
	am.stream = w
	am.volume_db = -17.0
	add_child(am)
	am.play()
	monta()
	if bot: empieza()

func suena(n: String, db := 0.0, var_t := 0.0) -> void:
	voz = (voz + 1) % voces.size()
	voces[voz].stream = sons[n]
	voces[voz].volume_db = db
	voces[voz].pitch_scale = 1.0 + randf_range(-var_t, var_t)
	voces[voz].play()

func nueva(bando: int) -> Heroina:
	var a := Heroina.new(hs)
	a.j = self
	a.bando = bando
	a.z_index = 3 if bando == 0 else 1
	mundo.add_child(a)
	a.pon("reposo")
	return a

func monta() -> void:
	## Coloca la sala: cada vez con una distribucion distinta.
	for e in enem: e.queue_free()
	enem.clear()
	var s: Dictionary = SALAS[sala]
	for x in s["e"]:
		var e := Hueco.new(hh)
		e.j = self
		e.pos = Vector2(x + randf_range(-0.3, 0.3), 0.0)
		e.pos.y = alto_suelo(e.pos + Vector2(0, 0.1))
		e.mira = -1.0
		e.vida = 7 + mini(vuelta, 5)
		mundo.add_child(e)
		e.pon("h_quieto", randf() * 1.5)
		enem.append(e)
	var vm := 5
	var de := 0
	if hero != null:
		vm = hero.vida_max
		de = hero.dano_extra
		hero.queue_free()
	hero = nueva(0)
	hero.vida_max = vm
	hero.vida = vm
	hero.dano_extra = de
	hero.pos = Vector2(-0.6, 0)
	hero.ultimo_suelo = hero.pos
	cam = Vector2(0.45, 0.55)
	c_suelo.queue_redraw()

func empieza() -> void:
	estado = "juego"
	suena("campana", -6.0)
	avisos = [["Ataca tres veces seguidas: la tercera parte el suelo", 4.5], ["Esquiva cuando brille la m\u00e1scara", 9.0]] if vuelta == 0 and muertes == 0 else []

# ---------------------------------------------------------------- suelo
func piso(a: Vector2, b: Vector2, vy: float) -> float:
	## Altura del suelo que se cruza al ir de a a b, o -100 si no hay.
	var m := -100.0
	if vy > 0.01: return m
	for s in SALAS[sala]["s"]:
		if b.x > s[0] - 0.06 and b.x < s[1] + 0.06 and a.y >= -0.10: m = maxf(m, 0.0)
	for p in SALAS[sala]["p"]:
		if b.x > p[0] - 0.05 and b.x < p[1] + 0.05 and a.y >= p[2] - 0.03 and b.y <= p[2] + 0.02: m = maxf(m, p[2])
	return m

func alto_suelo(q: Vector2) -> float:
	var m := -100.0
	for s in SALAS[sala]["s"]:
		if q.x > s[0] and q.x < s[1] and q.y > -0.12: m = 0.0
	for p in SALAS[sala]["p"]:
		if q.x > p[0] and q.x < p[1] and q.y >= p[2] - 0.05: m = maxf(m, p[2])
	return m

func hay_suelo(q: Vector2) -> bool: return absf(alto_suelo(q + Vector2(0, 0.03)) - q.y) < 0.1

func seguro(q: Vector2) -> bool: return hay_suelo(q + Vector2(0.3, 0)) and hay_suelo(q - Vector2(0.3, 0)) and q.y < 0.1

func turno(_e: Hueco) -> bool:
	if turno_t > 0.0: return false
	turno_t = 0.38
	return true

# ---------------------------------------------------------------- golpes
func sacude(f: float) -> void: sac = minf(38.0, sac + f)

func corta(q: Heroina, w: Array, a: Vector2, b: Vector2) -> void:
	## Filo del arma entre a y b: toca a todo lo que cruce.
	if q.bando == 1:
		if q.hizo.has("h%d" % w[0]): return
		if cruza(a, b, hero.pos, 0.20, 0.0 if hero.clip != "esquiva" else -0.3):
			q.hizo["h%d" % w[0]] = true
			hiere_hero(signf(hero.pos.x - q.pos.x))
		return
	for e in enem:
		if e.vida <= 0 or q.hizo.has([w[0], e]): continue
		if cruza(a, b, e.pos, 0.26, 0.0):
			q.hizo[[w[0], e]] = true
			pega(e, w, q)
	if cadaver != null and cad_vivo and cadaver.vida > 0 and not q.hizo.has([w[0], cadaver]) and cruza(a, b, cadaver.pos, 0.24, 0.0):
		q.hizo[[w[0], cadaver]] = true
		pega_cadaver(w, q)

func cruza(a: Vector2, b: Vector2, o: Vector2, r: float, mas: float) -> bool:
	for i in 6:
		var q := a.lerp(b, i / 5.0) - o
		if absf(q.x) < r and q.y > -0.08 and q.y < 1.05 + mas: return true
	return false

func efecto_golpe(q: Vector2, dir: float, n: int, fria := false) -> void:
	var g := {1: -0.5, 2: 1.15, 3: -0.9, 4: -1.1, 5: -0.9}
	var a: float = g[n] if dir > 0.0 else PI - g[n]
	fx.estrella(q, a, {1: 0.95, 2: 1.1, 3: 0.9, 4: 1.7, 5: 1.0}[n], fria)
	fx.chispas(q, 18 if n != 4 else 34, a, 0.55, 4.4 if n != 4 else 5.6, fria)
	fx.esquirlas(q, 9 if n != 4 else 20, 1.6 if n != 4 else 2.4)
	pausa = maxf(pausa, {1: 0.060, 2: 0.075, 3: 0.045, 4: 0.13, 5: 0.065}[n])
	sacude({1: 7.0, 2: 9.0, 3: 6.0, 4: 22.0, 5: 8.0}[n])
	golpe_z = maxf(golpe_z, {1: 0.022, 2: 0.03, 3: 0.02, 4: 0.07, 5: 0.025}[n])
	suena("golpe%d" % {1: 0, 2: 1, 3: 0, 4: 2, 5: 1}[n], {4: 1.0}.get(n, -3.0), 0.06)
	suena("cristal0", -10.0, 0.18)
	if OS.has_feature("mobile"): Input.vibrate_handheld({4: 55}.get(n, 22))

func pega(e: Hueco, w: Array, q: Heroina) -> void:
	var dir := signf(e.pos.x - q.pos.x)
	if dir == 0.0: dir = q.mira
	var w2 := [w[0], w[1] + q.dano_extra, w[2]]
	e.herir(w2, dir)
	efecto_golpe(e.pos + Vector2(-dir * 0.07, 0.56), dir, w[0])
	e.tiembla = 1.0
	if w[0] == 5: q.v.y = maxf(q.v.y, 2.6)
	registro["golpes"] = registro.get("golpes", 0) + 1
	if e.vida <= 0: mata(e, dir, w[0])

func mata(e: Hueco, dir: float, n: int) -> void:
	bajas += 1
	fx.rompe(e, dir, 1.25 if n == 4 else 0.9)
	fx.esquirlas(e.pos + Vector2(0, 0.5), 22, 2.6)
	fx.alma(e.pos + Vector2(0, 0.5), hero, 5)
	suena("cristal1", -2.0, 0.08)
	pausa = maxf(pausa, 0.10)
	enem.erase(e)
	e.queue_free()
	if (n == 4 or enem.is_empty()) and reloj - impacto_ult > 5.0:
		impacto = 4
		impacto_ult = reloj

func golpe_suelo(q: Heroina) -> void:
	var c := q.pos + Vector2(q.mira * 0.62, 0)
	c.y = alto_suelo(c + Vector2(0, 0.1))
	if c.y < -50.0: return
	fx.onda(c, q.bando == 1)
	fx.grieta(c)
	fx.anillo(c + Vector2(q.mira * 0.22, 0.16))
	for d in [-1.0, 1.0]:
		for i in 6: fx.polvo(c + Vector2(d * i * 0.08, 0), 2, Vector2(d * (1.0 + 0.35 * i), 0.5 - 0.06 * i), 0.066 - 0.006 * i, 0.12)
	sacude(15.0)
	golpe_z = maxf(golpe_z, 0.045)
	suena("campana", -4.0 if q.bando == 0 else -9.0, 0.0)
	suena("golpe2", -6.0, 0.05)
	if q.bando == 0:
		for e in enem.duplicate():
			if not q.hizo.has([4, e]) and absf(e.pos.x - c.x) < 0.62 and absf(e.pos.y - c.y) < 0.9:
				q.hizo[[4, e]] = true
				pega(e, [4, 2, 4.0], q)

func hiere_hero(dir: float) -> bool:
	if estado != "juego" or not hero.herir(dir): return false
	pausa = 0.13
	sacude(20.0)
	golpe_z = 0.05
	hud.golpe = 1.0
	suena("herida", -1.0, 0.05)
	fx.estrella(hero.pos + Vector2(0, 0.55), 0.3 if dir > 0 else PI - 0.3, 1.2)
	fx.chispas(hero.pos + Vector2(0, 0.55), 20, 0.4 if dir > 0 else PI - 0.4, 0.7, 4.0)
	if OS.has_feature("mobile"): Input.vibrate_handheld(90)
	registro["heridas"] = registro.get("heridas", 0) + 1
	if hero.vida <= 0:
		estado = "muerte"
		fin_t = 0.0
		pausa = 0.28
		muertes += 1
		suena("campana", -3.0)
	return true

# ---------------------------------------------------------------- cadaver
func deja_cadaver(x: float, de: int) -> void:
	if cadaver != null: cadaver.queue_free()
	cadaver = nueva(1)
	var q := Vector2(clampf(x, 2.2, LIM.y - 1.0), 0.05)
	for i in 60:
		if seguro(q * Vector2(1, 0)): break
		q.x += 0.1
	cadaver.pos = Vector2(q.x, 0)
	cadaver.mira = -1.0
	cadaver.vida_max = 9 + 2 * de
	cadaver.vida = cadaver.vida_max
	cadaver.ritmo = 0.74
	cadaver.mat.set_shader_parameter("muerto", 1.0)
	cadaver.pon("muerte", 1.5, 0.0, true)
	cad_vivo = false
	cad_lleva = de
	cad_plan = ""
	cad_golpe = 0

func pega_cadaver(w: Array, q: Heroina) -> void:
	var dir := signf(cadaver.pos.x - q.pos.x)
	if dir == 0.0: dir = q.mira
	cadaver.vida -= w[1] + q.dano_extra
	cad_golpe += w[1]
	cadaver.blanco = 1.3
	cadaver.tiembla = 1.0
	efecto_golpe(cadaver.pos + Vector2(-dir * 0.06, 0.56), dir, w[0], true)
	if cadaver.vida <= 0:
		cadaver.muerta = true
		cad_vivo = false
		cadaver.estela.clear()
		cadaver.pon("muerte", 0.0, 1.0, true)
		cadaver.v = Vector2(dir * 1.5, 0)
		cad_t = 0.0
		pausa = 0.22
		suena("campana", -2.0)
		if reloj - impacto_ult > 5.0: impacto = 4; impacto_ult = reloj
	elif cad_golpe >= 3 or w[0] == 4:
		cad_golpe = 0
		cadaver.vida += 1
		cadaver.herir(dir, 1)
		cadaver.invul = 0.0
		cad_plan = "huye"
		cad_t = 0.0

func piensa_cadaver(dt: float) -> void:
	var c := cadaver
	c.mando = {"x": 0.0, "salto": false, "salto_suelta": false, "ataque": false, "esquiva": false}
	cad_t += dt
	var d := hero.pos.x - c.pos.x
	if not cad_vivo:
		if c.muerta:
			if cad_t > 1.0 and estado == "juego": estado = "elige"
			return
		if absf(d) < 2.3 and c.vel_clip == 0.0 and estado == "juego":
			c.vel_clip = -1.5
			suena("campana", -6.0, 0.0)
			aviso = "Tu cad\u00e1ver se levanta con tus armas"
			aviso_t = 3.0
		if c.vel_clip < 0.0 and c.t <= 0.02:
			cad_vivo = true
			c.pon("reposo")
			cad_plan = "acerca"
			cad_t = 0.0
		return
	if c.atacando() or c.clip in ["dano", "esquiva"]:
		if c.clip == "golpe1" and c.t > 0.3 and absf(d) < 1.15 or c.clip == "golpe2" and absf(d) < 1.0 and cad_golpe == 0 and muertes % 2 == 0: c.mando.ataque = true
		return
	match cad_plan:
		"huye":
			if cad_t < 0.1: c.mando.x = -signf(d); c.mando.esquiva = true
			elif cad_t > 0.5: cad_plan = "acerca"; cad_t = 0.0
		"acerca":
			if absf(d) > 0.82: c.mando.x = signf(d)
			else: cad_plan = "mide"; cad_t = randf_range(-0.35, 0.0)
			if not hay_suelo(c.pos + Vector2(signf(d) * 0.55, 0)) and c.suelo: c.mando.salto = true
		"mide":
			c.mira = signf(d)
			if cad_t > 0.12:
				if absf(d) < 1.05:
					c.mando.ataque = true
					fx.brillo(c, false)
					suena("aviso", -12.0, 0.05)
					cad_plan = "espera"
				else: cad_plan = "acerca"
				cad_t = 0.0
		"espera":
			if cad_t > randf_range(0.7, 1.1): cad_plan = "acerca" if randf() < 0.65 else "huye"; cad_t = 0.0

func elige(b: String) -> void:
	match b:
		"absorber":
			hero.dano_extra += 1 + cad_lleva
			fx.alma(cadaver.pos + Vector2(0, 0.4), hero, 22)
			fin_cadaver("Su fuerza es tuya")
		"liberar":
			hero.vida_max = mini(8, hero.vida_max + 1)
			hero.dano_extra += cad_lleva
			hero.vida = hero.vida_max
			fin_cadaver("Recuerdas una campana, y a alguien que te esperaba")
		"otra":
			vuelta += 1
			sala = (sala + 1 + randi() % 2) % SALAS.size()
			crono = 0.0
			negro = 1.0
			monta()
			empieza()

func fin_cadaver(s: String) -> void:
	fx.rompe(cadaver, hero.mira, 0.5)
	fx.onda(cadaver.pos, true)
	suena("cristal1", -4.0)
	suena("campanita", -4.0)
	cadaver.queue_free()
	cadaver = null
	aviso = s
	aviso_t = 3.2
	estado = "juego"

# ---------------------------------------------------------------- bucle
func lee_mando() -> void:
	var m := {"x": hud.eje(), "salto": pulsa.get("salto", false), "salto_suelta": pulsa.get("salto_suelta", false), "ataque": pulsa.get("ataque", false), "esquiva": pulsa.get("esquiva", false)}
	pulsa.clear()
	if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT): m.x = -1.0
	if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT): m.x = 1.0
	var gx := Input.get_joy_axis(0, JOY_AXIS_LEFT_X)
	if absf(gx) > 0.25: m.x = gx
	if Input.is_joy_button_pressed(0, JOY_BUTTON_DPAD_LEFT): m.x = -1.0
	if Input.is_joy_button_pressed(0, JOY_BUTTON_DPAD_RIGHT): m.x = 1.0
	if bot: piensa_bot(m)
	hero.mando = m

func _unhandled_input(e: InputEvent) -> void:
	var n := ""
	if e is InputEventKey and not e.echo:
		match e.physical_keycode:
			KEY_SPACE, KEY_K, KEY_W, KEY_UP: n = "salto"
			KEY_J, KEY_X: n = "ataque"
			KEY_L, KEY_SHIFT, KEY_C: n = "esquiva"
			KEY_ENTER:
				if e.pressed and estado == "titulo": empieza()
	elif e is InputEventJoypadButton:
		match e.button_index:
			JOY_BUTTON_A: n = "salto"
			JOY_BUTTON_X: n = "ataque"
			JOY_BUTTON_B, JOY_BUTTON_RIGHT_SHOULDER: n = "esquiva"
		if e.pressed and estado == "titulo": empieza(); return
		if e.pressed and estado == "elige" and n in ["salto", "ataque"]: elige("liberar" if n == "salto" else "absorber"); return
		if e.pressed and estado == "fin": elige("otra"); return
	if n == "": return
	if e.pressed: pulsa[n] = true
	elif n == "salto": pulsa["salto_suelta"] = true

func _physics_process(dt: float) -> void:
	reloj += dt
	turno_t -= dt
	aviso_t -= dt
	negro = move_toward(negro, 1.0 if estado == "muerte" and fin_t > 1.5 else 0.0, dt * 1.8)
	rect_imp.visible = impacto > 0
	hero.mat.set_shader_parameter("negro", 1.0 if impacto > 0 else 0.0)
	if impacto > 0: impacto -= 1
	if estado in ["titulo", "elige", "fin"]:
		if estado == "titulo" or estado == "fin": hero.mando.x = 0.0; hero.paso(dt)
		fx.paso(dt)
		camara(dt)
		if bot and estado != "titulo": hud_bot(dt)
		return
	if pausa > 0.0:
		pausa -= dt
		## los botones pulsados durante la pausa no se pierden
		if pulsa.get("ataque", false): hero.b_ataque = 0.26
		if pulsa.get("esquiva", false): hero.b_esquiva = 0.2
		if pulsa.get("salto", false): hero.b_salto = 0.16
		pulsa.clear()
		fx.paso(dt * 0.12)
		for c in fx.chi: c[3] += dt * 0.4
		camara(dt)
		return
	if estado == "juego": crono += dt
	for a in avisos:
		if crono > a[1]: aviso = a[0]; aviso_t = 3.4; avisos.erase(a); break
	lee_mando()
	if estado == "muerte":
		hero.mando = {"x": 0.0, "salto": false, "salto_suelta": false, "ataque": false, "esquiva": false}
		fin_t += dt
		if fin_t > 2.3: renace()
	hero.paso(dt)
	if cadaver != null:
		piensa_cadaver(dt)
		if cad_vivo or cadaver.muerta: cadaver.paso(dt)
		else: cadaver.t = clampf(cadaver.t + dt * cadaver.vel_clip, 0.0, 1.5)
		if cadaver != null and cadaver.pos.y < -2.5:
			cadaver.pos = Vector2(cadaver.ultimo_suelo.x, 0.4)
			cadaver.v = Vector2.ZERO
	for e in enem.duplicate():
		e.paso(dt)
		if e.pos.y < -2.5: mata(e, 1.0, 1)
	if hero.pos.y < -1.9 and estado == "juego":
		hero.invul = 0.0
		hiere_hero(1.0)
		if estado == "juego":
			hero.pos = hero.ultimo_suelo
			hero.v = Vector2.ZERO
			hero.suelo = true
			negro = 0.85
	fx.paso(dt)
	if estado == "juego" and enem.is_empty() and cadaver == null:
		fin_t += dt
		if fin_t > 1.8:
			estado = "fin"
			fin_t = 0.0
			suena("campana", -3.0)
	elif estado == "juego": fin_t = 0.0
	camara(dt)

func renace() -> void:
	var x := hero.ultimo_suelo.x
	var de := hero.dano_extra
	hero.dano_extra = 0
	sala = (sala + 1 + randi() % 2) % SALAS.size()
	fin_t = 0.0
	monta()
	deja_cadaver(x, de)
	estado = "juego"
	aviso = "El piso ha cambiado. Tu cad\u00e1ver sigue aqu\u00ed"
	aviso_t = 3.6

func camara(dt: float) -> void:
	var o := Vector2(hero.pos.x + hero.mira * 0.38 + hero.v.x * 0.10, 0.62 + maxf(0.0, hero.pos.y) * 0.55)
	if estado == "titulo": o = Vector2(hero.pos.x + 1.15, 0.55)
	o.x = clampf(o.x, LIM.x + 1.4, LIM.y - 1.2)
	cam.x = lerpf(cam.x, o.x, 1.0 - exp(-dt * 5.0))
	cam.y = lerpf(cam.y, o.y, 1.0 - exp(-dt * 4.5))
	var z := 1.0
	if estado == "titulo" or estado == "elige": z = 1.16
	if estado == "muerte": z = 1.18
	if cadaver != null and cad_vivo: z = 1.04
	zoom = lerpf(zoom, z, 1.0 - exp(-dt * 3.0))
	sac *= exp(-dt * 7.5)
	golpe_z *= exp(-dt * 9.0)
	var t := get_viewport_rect().size
	var k := zoom * (1.0 + golpe_z) * t.y / 900.0
	mundo.scale = Vector2(k, k)
	mundo.position = Vector2(t.x / 2.0 - cam.x * U * k, t.y * 0.56 + cam.y * U * k) + Vector2(sin(reloj * 97.0), cos(reloj * 83.0)) * sac
	c_fondo.queue_redraw()
	c_est.queue_redraw()

func _process(_dt: float) -> void:
	if hero.invul > 0.0 and hero.bando == 0 and hero.clip != "esquiva" and not hero.muerta: hero.transp = 0.45 if int(reloj * 22.0) % 2 == 0 else 1.0
	else: hero.transp = 1.0

# ---------------------------------------------------------------- dibujo del mundo
func pinta_fondo(c: Capa) -> void:
	var t := get_viewport_rect().size
	var z := t_fondo.get_size()
	var k := t.y / 900.0 * 1.02 * (1.0 + (zoom - 1.0) * 0.35)
	var u := (cam.x - LIM.x) / (LIM.y - LIM.x)
	var x := -u * (z.x * k - t.x) + sin(reloj * 97.0) * sac * 0.3
	var y := -(z.y * k - t.y) * 0.82 + (cam.y - 0.6) * 62.0 * k + cos(reloj * 83.0) * sac * 0.3
	c.draw_texture_rect(t_fondo, Rect2(Vector2(x, minf(0.0, y)), z * k), false)
	for i in 26:
		var a := fposmod(sin(i * 91.7) * 43758.5, 1.0)
		var b := fposmod(sin(i * 37.3) * 24634.6, 1.0)
		var q := Vector2(fposmod(a * t.x * 1.3 - reloj * (12.0 + 26.0 * b) - cam.x * U * 0.5 * (0.5 + b), t.x * 1.1), fposmod(b * t.y - reloj * (8.0 + 15.0 * a), t.y * 0.95))
		c.draw_circle(q, 2.0 + 2.5 * a, Color(0.95, 0.22, 0.25, 0.25 + 0.25 * sin(reloj * 2.0 + i)))

func pinta_suelo(c: Capa) -> void:
	var z := t_suelo.get_size()
	for s in SALAS[sala]["s"]:
		var r := Rect2(s[0] * U, -PISO, (s[1] - s[0]) * U, z.y)
		c.draw_texture_rect_region(t_suelo, r, Rect2(s[0] * U, 0, r.size.x, z.y))
		c.draw_rect(Rect2(r.position.x, z.y - PISO - 1, r.size.x, 900), Color(0.012, 0.012, 0.016))
		c.draw_line(r.position, r.position + Vector2(r.size.x, 0), Color(0.02, 0.02, 0.03), 4.0)
		for b in 2:
			var x: float = r.position.x if b == 0 else r.end.x
			var d := 1.0 if b == 0 else -1.0
			c.draw_line(Vector2(x, -PISO - 2), Vector2(x, 1200), Color(0.02, 0.02, 0.03), 7.0)
			for i in 7: c.draw_rect(Rect2(minf(x, x + d * 16.0 * (7 - i)), -PISO, 16.0 * (7 - i), 1200), Color(0.01, 0.01, 0.015, 0.11))
	for p in SALAS[sala]["p"]:
		c.draw_texture_rect(t_plat, Rect2(p[0] * U - 8, -p[2] * U - PISO * 0.8, (p[1] - p[0]) * U + 16, t_plat.get_size().y * 0.92), false)

func sombra(c: Node2D, a: Actor, r: float) -> void:
	var s := alto_suelo(a.pos + Vector2(0, 0.05))
	if s < -50.0: return
	var d := clampf(a.pos.y - s, 0.0, 1.5)
	var q := PackedVector2Array()
	for i in 20: q.append(Vector2(a.pos.x * U, -s * U + 4.0) + Vector2(cos(TAU * i / 20.0) * r, sin(TAU * i / 20.0) * r * 0.13) * U * (1.0 - d * 0.35))
	c.draw_colored_polygon(q, Color(0.01, 0.01, 0.02, 0.5 * (1.0 - d * 0.5)))

func pinta_estelas(c: Capa) -> void:
	sombra(c, hero, 0.21)
	for e in enem:
		sombra(c, e, 0.24)
		for k in [1, 2, 3]: estela(c, e.estela.filter(func(q): return q[5] == k), e.reloj, 0.11, Color(0.35, 0.02, 0.05), Color(0.78, 0.10, 0.14), Color(0.98, 0.93, 0.88), 1.0)
	if cadaver != null:
		sombra(c, cadaver, 0.21)
		estela(c, cadaver.estela, cadaver.reloj, 0.14, Color(0.01, 0.16, 0.19), Color(0.06, 0.62, 0.62), Color(0.88, 1.0, 0.98), 0.62, tope_de(cadaver))
	estela(c, hero.estela, hero.reloj, 0.125, Color(0.45, 0.02, 0.08), Color(0.92, 0.10, 0.18), Color(1, 0.96, 0.95), 0.62, tope_de(hero))

func tope_de(a: Actor) -> float:
	## Suelo bajo el personaje, solo si esta cerca: la estela no lo atraviesa.
	var y := alto_suelo(a.pos + Vector2(0, 0.05))
	return y if a.pos.y - y < 0.75 else -100.0

func estela(c: Capa, l: Array, ahora: float, dura: float, c1: Color, c2: Color, c3: Color, ancho: float, tope := -100.0) -> void:
	## Media luna de tinta: tres bandas, con la cola afilada.
	## solo el ultimo tajo seguido: nunca une dos golpes distintos
	var v := []
	for i in range(l.size() - 1, -1, -1):
		var q = l[i]
		if q[3] <= 0.05 or ahora - q[0] >= dura or (not v.is_empty() and q[5] != v[-1][5]):
			if v.is_empty(): continue
			break
		v.append(q)
	v.reverse()
	var n: int = v.size()
	if n < 4: return
	var pu := PackedVector2Array()
	var di := PackedVector2Array()
	for i in n:
		var q = v[i]
		var e: float = clampf((ahora - q[0]) / dura, 0.0, 1.0)
		var w: float = pow(sin(PI * pow(clampf((1.0 - e) * 0.93 + 0.07, 0.0, 1.0), 0.75)), 0.8) * ancho * q[3] * pow(clampf(i / (0.55 * n), 0.0, 1.0), 0.7)
		pu.append(Vector2(q[1].x, -q[1].y) * U)
		if tope > -50.0: pu[i].y = minf(pu[i].y, -tope * U + 9.0)
		di.append(Vector2(q[2].x - q[1].x, -(q[2].y - q[1].y)) * U * w)
	for b in [[1.25, Color(c2, 0.16)], [1.0, Color(c1, 0.82)], [0.66, c2], [0.30, c3]]:
		for i in n - 1:
			if di[i].length_squared() + di[i + 1].length_squared() < 4.0: continue
			c.draw_primitive(PackedVector2Array([pu[i], pu[i + 1], pu[i + 1] + di[i + 1] * b[0], pu[i] + di[i] * b[0]]), PackedColorArray([b[1]]), PackedVector2Array())

# ---------------------------------------------------------------- bot de pruebas
var b_t := 0.0
func piensa_bot(m: Dictionary) -> void:
	m.x = 0.0
	if "--quieto" in OS.get_cmdline_user_args() and muertes < 1:
		if hero.pos.x < SALAS[sala]["e"][0] - 1.2 and hero.vida == 5: m.x = 1.0
		return
	b_t -= 1.0 / 60.0
	var o: Actor = null
	var d := 99.0
	for e in enem:
		var x := absf(e.pos.x - hero.pos.x) + absf(e.pos.y - hero.pos.y) * 0.5
		if x < d: d = x; o = e
	if cadaver != null and not cadaver.muerta and absf(cadaver.pos.x - hero.pos.x) < d: o = cadaver; d = absf(cadaver.pos.x - hero.pos.x)
	if o == null: return
	var s := signf(o.pos.x - hero.pos.x)
	var peligro := o.clip == "h_zarpazo" and o.t > 0.44 and o.t < 0.56 or o.clip == "h_embiste" and o.t > 0.58 and o.t < 0.75 or o.clip == "golpe1" and o.t > 0.10 and o.t < 0.2
	if peligro and d < 1.9 and b_t <= 0.0 and randf() < (0.8 if muertes > 0 else 0.25):
		m.esquiva = true
		m.x = s
		b_t = 0.4
		return
	if d > 0.72: m.x = s
	elif Engine.get_physics_frames() % 7 == 0: m.ataque = true
	if hero.suelo and not hay_suelo(hero.pos + Vector2(s * 0.35, 0)) and hero.pos.y < 0.1 and absf(m.x) > 0.0: m.salto = true
	if randf() < 0.004: m.salto = true

func hud_bot(dt: float) -> void:
	b_t -= dt
	if b_t < -1.2:
		b_t = 0.5
		if estado == "elige": elige("liberar" if randf() < 0.5 else "absorber")
		elif estado == "fin": registro["pisos"] = registro.get("pisos", 0) + 1; elige("otra")
