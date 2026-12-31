extends Node3D
# Apagon: mundo, reglas y noche. Los textos y los numeros viven en datos.json.

const CAP_GEN := 8.0
const DIA := 210.0
const NOCHE := 100.0
const LADO_BASE := 17.0
const LADO_ZONA := 24.0
const GUARDADO := "user://apagon.json"

var D := {}
var st := {}
var modo := "titulo"  # titulo, base, zona, muerto
var zona := {}
var reloj := 0.0
var noche := false
var por_salir: Array = []
var sig_bicho := 0.0
var bichos: Array = []
var obras: Array = []
var sitios: Array = []
var estorbos: Array = []
var tapan: Array = []
var gente: Array = []
var hilos: Array = []
var jug := {}
var carga := 0.0
var tope := 8.0
var calor := 0.0
var saltado := false
var rearme := 0.0
var ruido := 0.0
var ghost := {}
var usando = null
var uso_t := 0.0
var mirar := Vector2(0, 1)
var mov := Vector2.ZERO
var pide_pegar := false
var pide_usar := false
var temblor := 0.0
var lento := 0.0
var mensaje := ""
var mensaje_t := 0.0
var charla: Array = []
var charla_t := 0.0
var numeros: Array = []
var mercader := {}
var viaje := {}
var asedio := false
var modelos := {}
var mundo: Node3D
var cam: Camera3D
var sol: DirectionalLight3D
var amb: Environment
var sombreador: Shader
var linea_sh: ShaderMaterial
var son := {}
var musica: AudioStreamPlayer
var motor: AudioStreamPlayer
var ui: Control
var bot = null
var rng := RandomNumberGenerator.new()


func _ready() -> void:
	rng.randomize()
	D = JSON.parse_string(FileAccess.get_file_as_string("res://datos.json"))
	sombreador = load("res://cartoon.gdshader")
	mundo = Node3D.new()
	add_child(mundo)
	_ambiente()
	_sonidos()
	var capa := CanvasLayer.new()
	add_child(capa)
	ui = load("res://interfaz.gd").new()
	ui.j = self
	capa.add_child(ui)
	nueva()
	modo = "titulo"
	montar_base()
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--bot"):
			bot = load("res://bot.gd").new()
			bot.j = self
			add_child(bot)


func nueva() -> void:
	st = {"dia": 1, "hora": 0.0, "caja": {"chatarra": 10, "madera": 8, "cable": 3, "bombilla": 1, "lata": 2, "agua": 2, "venda": 1}, "bolsa": {},
		"vida": 100.0, "hambre": 90.0, "sed": 90.0, "gas": 70.0, "gen": 300.0, "arma": "a_llave", "armas": ["a_llave"], "traje": [], "obras": [],
		"gente": [], "mision": 0, "viajes": 0, "noches": 0, "vistos": {}, "bajas": {}, "radio": {}, "perdida": {}, "dificil": 1.0, "xp": 0, "nivel": 1, "puntos": 0, "ramas": [], "energia": 100.0, "energia_t": 0.0, "asedios": 0, "asediado": 0, "gasolina": 0, "semilla": rng.randi() % 99999, "total": 0}


func guardar() -> void:
	st.obras = []
	for o in obras:
		if o.t != "c_generador":
			st.obras.append({"t": o.t, "x": o.p.x, "y": o.p.y, "g": o.giro, "hp": o.hp, "on": o.on})
	st.hora = reloj
	var f := FileAccess.open(GUARDADO, FileAccess.WRITE)
	f.store_string(JSON.stringify(st))


func hay_partida() -> bool:
	return FileAccess.file_exists(GUARDADO)


func empezar(sigue: bool) -> void:
	nueva()
	if sigue and hay_partida():
		var x = JSON.parse_string(FileAccess.get_file_as_string(GUARDADO))
		if x is Dictionary:
			st.merge(x, true)
	modo = "base"
	reloj = st.hora
	noche = false
	montar_base()
	radio("inicio")
	pista("dia")


# ---------------------------------------------------------------- mundo

func _ambiente() -> void:
	amb = Environment.new()
	amb.background_mode = Environment.BG_COLOR
	amb.background_color = Color("#0b0d14")
	amb.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	amb.fog_enabled = true
	amb.fog_density = 0.008
	amb.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we := WorldEnvironment.new()
	we.environment = amb
	add_child(we)
	sol = DirectionalLight3D.new()
	sol.shadow_enabled = true
	sol.directional_shadow_max_distance = 45.0
	sol.rotation_degrees = Vector3(-52, 38, 0)
	add_child(sol)
	cam = Camera3D.new()
	cam.fov = 38
	cam.far = 90
	add_child(cam)
	linea_sh = ShaderMaterial.new()
	linea_sh.shader = sombreador


func _sonidos() -> void:
	for f in ResourceLoader.list_directory("res://son"):
		var n := f.get_basename()
		var s = load("res://son/" + f)
		if n in ["zumbido", "viento"] and s is AudioStreamWAV:
			s.loop_mode = AudioStreamWAV.LOOP_FORWARD
			s.loop_end = int(s.get_length() * s.mix_rate)
		if s is AudioStreamOggVorbis:
			s.loop = true
		son[n] = s
	musica = AudioStreamPlayer.new()
	musica.volume_db = -10
	add_child(musica)
	motor = AudioStreamPlayer.new()
	add_child(motor)
	if son.has("zumbido"):
		motor.stream = son.zumbido
	for i in 10:
		var a := AudioStreamPlayer.new()
		a.name = "S%d" % i
		add_child(a)


func suena(n: String, db := -4.0, tono := 1.0) -> void:
	if not son.has(n):
		return
	for i in 10:
		var a: AudioStreamPlayer = get_node("S%d" % i)
		if not a.playing:
			a.stream = son[n]
			a.volume_db = db
			a.pitch_scale = tono * rng.randf_range(0.93, 1.07)
			a.play()
			return


func pista(n: String) -> void:
	if son.has("m_" + n) and musica.stream != son["m_" + n]:
		musica.stream = son["m_" + n]
		musica.play()


func material(tex: Texture2D, brillo := 0.0) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = sombreador
	m.set_shader_parameter("tex", tex)
	m.set_shader_parameter("brillo", brillo)
	return m


func pieza(id: String, alto: float, brillo := 0.8) -> Dictionary:
	# Carga un modelo, lo escala a su altura y le pone el material propio.
	var n := Node3D.new()
	var ruta := "res://m/%s.glb" % id
	var r := {"n": n, "mats": [], "anim": null, "id": id, "alto": alto}
	if not ResourceLoader.exists(ruta):
		return r
	if not modelos.has(id):
		modelos[id] = load(ruta)
	var e: Node3D = modelos[id].instantiate()
	n.add_child(e)
	for mi in e.find_children("*", "MeshInstance3D", true, false):
		var viejo = mi.get_active_material(0)
		var t: Texture2D = viejo.albedo_texture if viejo is BaseMaterial3D else null
		var mt := material(t, brillo)
		mi.material_override = mt
		r.mats.append(mt)
	e.scale = Vector3.ONE * alto
	var an := e.find_children("*", "AnimationPlayer", true, false)
	if an.size() > 0:
		r.anim = an[0]
		for x in ["quieto", "anda", "corre", "recoge"]:
			if r.anim.has_animation(x):
				r.anim.get_animation(x).loop_mode = Animation.LOOP_LINEAR
	return r


func anima(q: Dictionary, a: String, vel := 1.0, ya := false) -> void:
	if q.anim == null or not q.anim.has_animation(a):
		return
	if q.anim.current_animation != a or ya:
		q.anim.play(a, 0.15)
		if ya:
			q.anim.seek(0.0)
	q.anim.speed_scale = vel


func pon(q: Dictionary, p: Vector2, giro := 0.0) -> void:
	q.n.position = Vector3(p.x, 0, p.y)
	q.n.rotation.y = giro
	if q.n.get_parent() == null:
		mundo.add_child(q.n)


func limpia() -> void:
	for c in mundo.get_children():
		c.queue_free()
	bichos.clear()
	obras.clear()
	sitios.clear()
	estorbos.clear()
	tapan.clear()
	gente.clear()
	hilos.clear()
	numeros.clear()
	usando = null
	ghost = {}


func suelo(tex: String, lado: float, tinte: Color) -> void:
	# Dos suelos mezclados con manchas de ruido: ningun trozo se repite igual.
	var paso := 8.0
	var n := int(ceil((lado + 14.0) * 2.0 / paso))
	var malla := PlaneMesh.new()
	malla.size = Vector2(paso, paso)
	var m := ShaderMaterial.new()
	m.shader = load("res://suelo.gdshader")
	m.set_shader_parameter("uno", load("res://t/%s.jpg" % tex))
	m.set_shader_parameter("dos", load("res://t/%s.jpg" % ("t_hierba" if tex == "t_tierra" else "t_tierra")))
	m.set_shader_parameter("tinte", tinte)
	m.set_shader_parameter("mezcla", 0.5 if tex == "t_tierra" else 0.34)
	m.set_shader_parameter("lado", lado)
	m.set_shader_parameter("semilla", Vector2(int(st.semilla) % 97, int(st.semilla) % 61))
	for i in n:
		for k in n:
			var mi := MeshInstance3D.new()
			mi.mesh = malla
			mi.material_override = m
			mi.position = Vector3((i - n / 2.0 + 0.5) * paso, 0, (k - n / 2.0 + 0.5) * paso)
			mundo.add_child(mi)


func decora(id: String, p: Vector2, alto: float, r: float, giro := 0.0) -> Dictionary:
	var q := pieza(id, alto, 0.25)
	pon(q, p, giro)
	if alto > 2.0:
		tapan.append({"p": p, "alto": alto, "mats": q.mats, "v": 0.0, "r": maxf(r, alto * 0.34)})
	if r > 0.0:
		estorbos.append({"p": p, "r": r})
	return q


func haz_jugador(p: Vector2) -> void:
	jug = pieza("h_electricista", 1.85, 0.7)
	jug.p = p
	jug.v = Vector2.ZERO
	jug.cd = 0.0
	jug.dolor = 0.0
	jug.golpe = 0.0
	pon(jug, p)
	var f := SpotLight3D.new()
	f.position = Vector3(0, 1.75, 0.25)
	f.rotation_degrees = Vector3(-24, 180, 0)
	f.spot_range = 11.0
	f.spot_angle = 34.0
	f.light_color = Color("#ffe2a8")
	f.light_energy = 0.0
	jug.n.add_child(f)
	jug.luz = f
	var a := OmniLight3D.new()
	a.position = Vector3(0, 2.2, 0)
	a.omni_range = 7.0
	a.light_color = Color("#b9b39c")
	a.light_energy = 0.0
	jug.n.add_child(a)
	jug.halo = a
	jug.mano = null
	_arma_en_mano()


func _arma_en_mano() -> void:
	var esq := []
	if jug.n.get_child_count() > 0:
		esq = jug.n.find_children("*", "Skeleton3D", true, false)
	if esq.is_empty():
		return
	if jug.mano != null:
		jug.mano.queue_free()
	var b := BoneAttachment3D.new()
	esq[0].add_child(b)
	b.bone_name = "RightHand"
	var largo := {"a_llave": 0.42, "a_hacha": 0.5, "a_lanza": 0.95, "a_escopeta": 0.45, "a_rayo": 0.55}
	var q := pieza(st.arma, largo.get(st.arma, 0.45), 1.4)
	b.add_child(q.n)
	# Las armas vienen de pie, con el mango abajo; se agarran por el tercio inferior.
	q.n.rotation_degrees = Vector3(90, 0, 0) if st.arma in ["a_escopeta", "a_rayo"] else Vector3(65, 0, 0)
	q.n.position = Vector3(0, 0.04, 0.0)
	jug.mano = b


func montar_base() -> void:
	limpia()
	zona = {}
	suelo("t_tierra", LADO_BASE, Color(0.85, 0.85, 0.9))
	var r2 := RandomNumberGenerator.new()
	r2.seed = 77
	decora("c_refugio", Vector2(-5.5, -5.5), 4.2, 2.1, 0.6)
	for i in 26:
		var a := TAU * i / 26.0 + r2.randf_range(-0.08, 0.08)
		var d := LADO_BASE + r2.randf_range(1.5, 5.0)
		var id: String = ["c_arbol", "c_arbol", "c_coche", "c_farola", "c_casa", "c_arbol", "c_contenedor"][r2.randi() % 7]
		var al: float = {"c_arbol": 4.8, "c_coche": 1.6, "c_farola": 3.6, "c_casa": 6.5, "c_contenedor": 1.5}[id]
		decora(id, Vector2(cos(a), sin(a)) * (d + (3.0 if id == "c_casa" else 0.0)), al, 0.0, r2.randf() * TAU)
	decora("c_torre_alta", Vector2(-15, -17), 13.0, 1.5, 0.4)
	for x in [["c_furgon", -8.5, 2.5, 2.3, 1.5, 2.1], ["c_caja", -3.2, -6.4, 0.9, 0.5, 0.3], ["c_caja", -2.4, -6.9, 0.8, 0.5, 1.0], ["c_contenedor", -8.6, -3.4, 1.5, 0.9, 1.6], ["c_farola", 9.5, -9.0, 3.6, 0.3, 2.2], ["c_coche", 11.0, 8.5, 1.6, 1.3, 0.7], ["c_arbol", 10.5, -3.0, 4.6, 0.5, 0.2], ["c_arbol", -11.0, 9.5, 5.0, 0.5, 1.9]]:
		decora(x[0], Vector2(x[1], x[2]), x[3], x[4], x[5])
	sitios.append({"t": "dormir", "p": Vector2(-5.5, -5.5), "r": 3.2, "s": 1.2, "hecho": false})
	nueva_obra("c_generador", Vector2.ZERO, 0.3, st.gen, true)
	for o in st.obras:
		nueva_obra(o.t, Vector2(o.x, o.y), o.g, o.hp, o.on)
	for g in st.gente:
		_pon_gente(g)
	haz_jugador(Vector2(1.5, 3.0))
	for k in st.bolsa.keys():
		st.caja[k] = int(st.caja.get(k, 0)) + int(st.bolsa[k])
	st.bolsa = {}
	if tiene("c_comercio") and mercader.is_empty():
		_trae_mercader()
	red()


func tiene(t: String) -> int:
	var n := 0
	for o in obras:
		if o.t == t:
			n += 1
	return n


func nueva_obra(t: String, p: Vector2, giro: float, hp := -1.0, on := true) -> Dictionary:
	var d: Dictionary = D.obras.get(t, {"n": "Generador", "kw": 0, "hp": 300, "r": 1.1, "alto": 1.9})
	var o := pieza(t, d.alto, 0.5)
	o.t = t
	o.p = p
	o.giro = giro
	o.hpmax = float(d.hp) * (1.25 if pk("villa1") and t != "c_generador" else 1.0)
	o.hp = o.hpmax if hp < 0.0 else hp
	o.on = on
	o.luzok = false
	o.con = false
	o.cd = 0.0
	o.d = d
	o.golpe = 0.0
	pon(o, p, giro)
	var color := {"c_foco": Color("#ffd27a"), "c_generador": Color("#ff9a3c"), "c_torreta": Color("#6fd6ff"), "c_huerto": Color("#c66bff"), "c_enfermeria": Color("#b8ffd8"),
		"c_forja": Color("#ff7a2a"), "c_cabana": Color("#ffb75c"), "c_comercio": Color("#ffc46b"), "c_taller": Color("#ffc46b")}
	o.foco = null
	if color.has(t):
		var l := OmniLight3D.new()
		l.light_color = color[t]
		l.omni_range = 8.0 if t == "c_foco" else 4.5
		l.omni_attenuation = 0.8
		l.position.y = float(d.alto) + (0.8 if t == "c_foco" else 0.3)
		o.n.add_child(l)
		o.foco = l
	if o.alto > 2.0 and t != "c_poste":
		tapan.append({"p": p, "alto": o.alto, "mats": o.mats, "v": 0.0, "r": maxf(d.r, 1.0)})
	obras.append(o)
	return o


func gen() -> Dictionary:
	for o in obras:
		if o.t == "c_generador":
			return o
	return {}


func red() -> void:
	# Quien esta conectado: se salta de aparato en aparato, y los postes llegan mas lejos.
	for h in hilos:
		h.queue_free()
	hilos.clear()
	tope = CAP_GEN + (2.0 if pk("luz1") else 0.0) + (5.0 if pk("luz5") else 0.0) + 5.0 * tiene("c_bateria") + 3.0 * tiene("c_molino")
	var cola := []
	for o in obras:
		o.con = o.t == "c_generador"
		if o.con:
			cola.append(o)
	while not cola.is_empty():
		var a: Dictionary = cola.pop_front()
		for b in obras:
			if b.con or not (b.d.kw > 0 or b.t in ["c_poste", "c_bateria", "c_molino", "c_cabana", "c_comercio", "c_taller"]):
				continue
			var lim := 9.0 if "c_poste" in [a.t, b.t] else 5.5
			if a.p.distance_to(b.p) <= lim:
				b.con = true
				cola.append(b)
				_hilo(a, b)


func _hilo(a: Dictionary, b: Dictionary) -> void:
	var p0 := Vector3(a.p.x, a.d.alto * 0.92, a.p.y)
	var p1 := Vector3(b.p.x, b.d.alto * 0.92, b.p.y)
	var im := ImmediateMesh.new()
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	var lado := (p1 - p0).cross(Vector3.UP).normalized() * 0.035
	for i in 9:
		var u := i / 8.0
		var p := p0.lerp(p1, u) + Vector3.DOWN * sin(u * PI) * 0.45
		im.surface_add_vertex(p + lado + Vector3.UP * 0.02)
		im.surface_add_vertex(p - lado - Vector3.UP * 0.02)
	im.surface_end()
	var m := StandardMaterial3D.new()
	m.albedo_color = Color("#0a0a0c")
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var mi := MeshInstance3D.new()
	mi.mesh = im
	mi.material_override = m
	mundo.add_child(mi)
	hilos.append(mi)


func montar_zona(z: Dictionary) -> void:
	limpia()
	zona = z
	modo = "zona"
	st.semilla = int(st.semilla) + 1
	var r := RandomNumberGenerator.new()
	r.seed = hash(str(st.semilla) + str(z.id))
	suelo(z.suelo, LADO_ZONA, Color(0.9, 0.9, 0.9))
	var altos := {"c_casa": 6.5, "c_bloque": 8.5, "c_cabana": 3.6, "c_enfermeria": 2.8, "c_taller": 3.6, "c_torre_alta": 11.0, "c_noria": 8.0, "c_comercio": 2.8, "c_forja": 2.8,
		"c_coche": 1.6, "c_contenedor": 1.5, "c_caja": 0.9, "c_farola": 3.6, "c_arbol": 4.6, "c_furgon": 2.3, "c_bateria": 1.2, "c_deposito": 3.0}
	var radios := {"c_casa": 2.6, "c_bloque": 2.8, "c_cabana": 1.8, "c_enfermeria": 1.6, "c_taller": 1.8, "c_torre_alta": 1.4, "c_noria": 2.4, "c_comercio": 1.7, "c_forja": 1.4,
		"c_coche": 1.2, "c_contenedor": 0.9, "c_caja": 0.5, "c_farola": 0.25, "c_arbol": 0.45, "c_furgon": 1.4, "c_bateria": 0.7, "c_deposito": 1.0}
	var puestos: Array = []
	var pon_uno := func(id: String, sep: float) -> void:
		for intento in 30:
			var p := Vector2(r.randf_range(-LADO_ZONA + 3, LADO_ZONA - 3), r.randf_range(-LADO_ZONA + 3, LADO_ZONA - 6))
			var libre := p.distance_to(Vector2(0, LADO_ZONA - 3)) > 5.0
			for q in puestos:
				if q.p.distance_to(p) < q.r + radios[id] + sep:
					libre = false
					break
			if not libre:
				continue
			decora(id, p, altos[id], radios[id], PI / 2.0 * (r.randi() % 4) + r.randf_range(-0.15, 0.15))
			puestos.append({"p": p, "r": radios[id]})
			if id != "c_farola":
				sitios.append({"t": "botin", "id": id, "p": p, "r": radios[id] + 1.1, "s": 0.8 if id == "c_arbol" else (2.2 if radios[id] > 1.5 else 1.3), "hecho": false})
			return
	for i in 9:
		pon_uno.call(z.casas[r.randi() % z.casas.size()], 1.6)
	for i in 26:
		pon_uno.call(z.cosas[r.randi() % z.cosas.size()], 0.6)
	# Trastos pequenos que no se registran: dan vida y no estorban.
	for i in 40:
		var q := Vector2(r.randf_range(-LADO_ZONA, LADO_ZONA), r.randf_range(-LADO_ZONA, LADO_ZONA))
		var cual: Array = [["c_caja", 0.7], ["c_contenedor", 1.2], ["c_caja", 0.6], ["c_arbol", 1.5], ["c_arbol", 2.2]][r.randi() % 5]
		var tapa := false
		for w in puestos:
			tapa = tapa or w.p.distance_to(q) < w.r + 0.5
		if not tapa and q.distance_to(Vector2(0, LADO_ZONA - 3)) > 3.0:
			var qd := decora(cual[0], q, cual[1], 0.0, r.randf() * TAU)
			if cual[0] != "c_arbol":
				qd.n.rotation.z = r.randf_range(-0.5, 0.5)
	for i in 34:
		var a := TAU * i / 34.0
		decora(["c_arbol", "c_casa", "c_arbol", "c_bloque"][i % 4] if z.id != "bosque" else "c_arbol", Vector2(cos(a), sin(a)) * (LADO_ZONA + 5.0 + r.randf() * 3.0), 6.0, 0.0, r.randf() * TAU)
	# La salida se ve: dos focos encendidos y un charco de luz.
	sitios.append({"t": "salida", "p": Vector2(0, LADO_ZONA - 3), "r": 3.2, "s": 0.0, "hecho": false})
	for x in [-2.6, 2.6]:
		decora("c_foco", Vector2(x, LADO_ZONA - 2.0), 2.6, 0.4, PI)
	var fl := OmniLight3D.new()
	fl.light_color = Color("#ffd27a")
	fl.light_energy = 5.0
	fl.omni_range = 7.0
	fl.position = Vector3(0, 2.6, LADO_ZONA - 3)
	mundo.add_child(fl)
	if st.perdida.get("zona", "") == z.id:
		var q := decora("c_caja", Vector2(2.5, LADO_ZONA - 7), 0.9, 0.0)
		sitios.append({"t": "mochila", "p": Vector2(2.5, LADO_ZONA - 7), "r": 1.6, "s": 0.8, "hecho": false, "q": q})
	if r.randf() < (0.9 if z.id == "hospital" else 0.5) and st.gente.size() < tiene_plazas():
		var p2 := Vector2(r.randf_range(-15, 15), r.randf_range(-19, -4))
		var cara: String = ["h_ingeniera", "h_viejo", "h_guardia"][st.gente.size() % 3]
		var h := pieza(cara, 1.75, 0.5)
		pon(h, p2)
		anima(h, "quieto")
		sitios.append({"t": "rescate", "p": p2, "r": 1.9, "s": 2.0, "hecho": false, "q": h})
	for i in 4 + mini(st.dia, 9):
		var p3 := Vector2(r.randf_range(-20, 20), r.randf_range(-20, 10))
		nuevo_bicho(z.bichos[r.randi() % z.bichos.size()], p3, true)
	haz_jugador(Vector2(0, LADO_ZONA - 6.5))
	aviso(z.n)
	pista("noche")


func tiene_plazas() -> int:
	var n := 0
	for o in st.obras:
		if o.t == "c_cabana":
			n += 3 if pk("villa4") else 2
	return n


func coste_viaje(z: Dictionary) -> Dictionary:
	var d := Vector2(z.pos[0], z.pos[1] * 0.56).distance_to(Vector2(D.casa[0], D.casa[1] * 0.56))
	if "c_moto" in st.traje:
		d *= 0.6
	return {"andar": int(12.0 + d * 90.0), "energia": int(6.0 + d * 50.0)}


func viajar(z: Dictionary, corre := false) -> void:
	var c := coste_viaje(z)
	if corre and st.energia < c.energia:
		return
	if not noche:
		guardar()
	else:
		guardar_obras_vivas()
	if corre:
		st.energia -= c.energia
	soltar_obra()
	viaje = {"z": z, "t": 0.0, "dura": 1.4 if corre else 3.0, "reloj": 4.0 if corre else float(c.andar)}
	modo = "viaje"
	mov = Vector2.ZERO


func sigue_viaje(dt: float) -> void:
	var paso: float = viaje.reloj * dt / viaje.dura
	viaje.t += dt / viaje.dura
	reloj += paso
	st.hambre = maxf(1.0, st.hambre - paso * 0.12)
	st.sed = maxf(1.0, st.sed - paso * 0.15)
	if viaje.t >= 1.0:
		var z: Dictionary = viaje.z
		viaje = {}
		montar_zona(z)
		guarda_vista()


func guarda_vista() -> void:
	cam.position = Vector3.ZERO


func volver() -> void:
	st.viajes = int(st.viajes) + 1
	modo = "base"
	montar_base()
	if reloj < DIA - 25.0:
		reloj = minf(reloj + 12.0, DIA - 25.0)
	if noche and toca_asedio():
		empieza_asedio()
	else:
		aviso("base")
		pista("noche" if noche else "dia")
	if not noche:
		guardar()
	mision()


# ---------------------------------------------------------------- gente y mercader

func _pon_gente(g: Dictionary) -> void:
	var a := float(hash(g.n) % 628) / 100.0
	var h := pieza(g.get("cara", "h_ingeniera"), 1.72, 0.5)
	h.p = Vector2(cos(a), sin(a)) * 5.0
	h.meta = h.p
	h.g = g
	h.cd = 0.0
	pon(h, h.p)
	gente.append(h)


func _trae_mercader() -> void:
	var ks: Array = D.objetos.keys()
	ks.erase("nucleo")
	mercader = {"tratos": []}
	for i in 4:
		var a: String = ks[rng.randi() % ks.size()]
		var b: String = ks[rng.randi() % ks.size()]
		if a != b:
			mercader.tratos.append({"pide": a, "np": rng.randi_range(3, 6), "da": b, "nd": rng.randi_range(2, 5)})


# ---------------------------------------------------------------- bichos

func nuevo_bicho(t: String, p: Vector2, dormido := false) -> Dictionary:
	var d: Dictionary = D.bichos[t]
	var b := pieza(t, d.alto, 2.2)
	var fuerza := 0.8 + 0.05 * (int(st.dia) - 1)
	b.t = t
	b.d = d
	b.p = p
	b.hp = d.hp * fuerza
	b.hpmax = b.hp
	b.cd = rng.randf()
	b.quema = 0.0
	b.golpe = 0.0
	b.emp = Vector2.ZERO
	b.fase = rng.randf() * 6.0
	b.dormido = dormido
	b.muere = 0.0
	b.v = d.v * rng.randf_range(0.88, 1.12)
	b.r = clampf(d.alto * 0.26, 0.3, 1.2)
	b.escala = rng.randf_range(0.92, 1.1)
	b.n.scale = Vector3.ONE * b.escala
	for m in b.mats:
		m.set_shader_parameter("alto", 1.0)
		if not t.begins_with("m_"):
			m.set_shader_parameter("paso", 0.0 if d.has("vuela") else 0.09)
			m.set_shader_parameter("aleteo", 0.45 if t in ["b_polilla", "b_cuervo"] else 0.0)
	pon(b, p, rng.randf() * TAU)
	bichos.append(b)
	st.vistos[t] = true
	return b


func iluminado(p: Vector2) -> bool:
	for o in obras:
		if o.t == "c_foco" and o.luzok and o.p.distance_to(p) < (7.8 if pk("luz2") else 6.2):
			return true
	return false


func mover_bichos(dt: float) -> void:
	var g := gen()
	for b in bichos.duplicate():
		if b.muere > 0.0:
			b.muere += dt * 1.6
			for m in b.mats:
				m.set_shader_parameter("disuelve", b.muere - 0.1)
			if b.muere > 1.1:
				b.n.queue_free()
				bichos.erase(b)
			continue
		b.cd -= dt
		b.golpe = maxf(0.0, b.golpe - dt * 6.0)
		var d: Dictionary = b.d
		var al_jug: float = b.p.distance_to(jug.p)
		if b.dormido:
			var oye := 2.2 if b.t == "b_mimico" else (6.5 if jug.v.length() > 2.0 else 3.5)
			if al_jug < oye or ruido > 0.0 and al_jug < ruido:
				b.dormido = false
				suena("grito1" if rng.randf() < 0.5 else "grito2", -8)
			anima(b, "quieto")
			_pinta_bicho(b, dt, 0.0)
			continue
		# A por quien va: obras, generador o jugador.
		var meta: Vector2 = jug.p
		var presa = null
		if modo == "base" and st.vida > 0.0:
			if d.has("obra") or al_jug > 7.0:
				var mejor := 1e9
				for o in obras:
					var peso := 1.0
					if d.has("obra") and o.d.kw > 0:
						peso = 0.55
					if o.t == "c_generador":
						peso = 0.75
					if b.p.distance_to(o.p) * peso < mejor and (o.t != "c_muro" or not d.has("vuela")):
						mejor = b.p.distance_to(o.p) * peso
						presa = o
				if presa != null:
					meta = presa.p
		var luz := iluminado(b.p)
		var vel: float = b.v
		if luz and d.luz > 0.0:
			vel *= 0.5
			_dana(b, 7.0 * d.luz * dt, Vector2.ZERO, false)
			if b.muere > 0.0:
				continue
		elif b.t == "m_susurro":
			vel *= 1.25
		var dir: Vector2 = meta - b.p
		var dist := dir.length()
		dir = dir.normalized()
		var alcance: float = b.r + (0.55 if presa == null else float(presa.d.r)) + 0.35
		if d.has("lejos"):
			alcance = 6.0
		# Lo que estorba el paso se rompe.
		if not d.has("vuela"):
			for o in obras:
				if o.p.distance_to(b.p) < float(o.d.r) + b.r + 0.3 and (o.p - b.p).normalized().dot(dir) > 0.4 and (presa == null or o.p != presa.p):
					presa = o
					dist = 0.0
					break
			for o in obras:
				if o.t == "c_valla" and o.luzok and o.p.distance_to(b.p) < 0.9 + b.r + 0.25:
					b.quema += dt
					if b.quema > 0.5:
						b.quema = 0.0
						chispa(o.p, b.p, 1.0)
						suena("zap", -12)
						_dana(b, 9.0 * (1.35 if pk("luz4") else 1.0), (b.p - o.p).normalized() * 2.0, true)
		if b.muere > 0.0:
			continue
		if dist > alcance:
			var aparta := Vector2.ZERO
			for c in bichos:
				if c.n != b.n and c.p.distance_squared_to(b.p) < (c.r + b.r) * (c.r + b.r):
					aparta += (b.p - c.p).normalized()
			b.p += (dir + aparta * 0.6).limit_length(1.0) * vel * dt
			anima(b, "corre" if vel > 2.6 else "anda", clampf(vel / (3.2 if vel > 2.6 else 1.4), 0.6, 1.8))
			_pinta_bicho(b, dt, vel)
		else:
			if b.cd <= 0.0:
				b.cd = 1.25
				anima(b, "ataca", 1.3, true)
				if d.has("peta"):
					_explota(b)
					continue
				if presa == null:
					if al_jug < alcance + 0.4:
						herir(d.dano, b)
						if d.has("lejos"):
							chispa(b.p, jug.p, 1.2, Color("#b06bff"))
				else:
					_rompe(presa, d.dano)
			_pinta_bicho(b, dt, 0.0)
		b.p += b.emp * dt
		b.emp = b.emp.lerp(Vector2.ZERO, dt * 8.0)
		if not d.has("vuela"):
			b.p = _saca(b.p, b.r * 0.8)
		var ang := atan2(dir.x, dir.y)
		b.n.rotation.y = lerp_angle(b.n.rotation.y, ang, dt * 8.0)
	if not g.is_empty() and g.hp <= 0.0 and modo == "base":
		caer(true)


func _pinta_bicho(b: Dictionary, dt: float, vel: float) -> void:
	b.fase += dt * (2.0 + vel * 4.0)
	var y := 0.0
	if b.d.has("vuela"):
		y = 1.0 + sin(b.fase * 0.6) * 0.25
	b.n.position = Vector3(b.p.x, y, b.p.y)
	var s: float = 1.0 + b.golpe * 0.12
	b.n.scale = Vector3(s, 2.0 - s, s) * b.escala
	for m in b.mats:
		m.set_shader_parameter("fase", b.fase * (3.0 if b.t in ["b_polilla", "b_cuervo"] else 1.0))
		m.set_shader_parameter("golpe", b.golpe)


func _dana(b: Dictionary, n: float, empuje: Vector2, ver: bool) -> void:
	if b.muere > 0.0:
		return
	b.hp -= n
	b.dormido = false
	if ver:
		b.golpe = 1.0
		b.emp += empuje / maxf(0.6, b.r * 1.6)
		numeros.append({"p": b.n.position + Vector3(0, b.d.alto, 0), "t": str(int(round(n))), "v": 1.0, "c": Color("#ffe08a")})
	if b.hp <= 0.0:
		b.muere = 0.01
		suena("muere", -9, 1.2 if b.d.alto < 1.5 else 0.8)
		st.bajas[b.t] = int(st.bajas.get(b.t, 0)) + 1
		st.total = int(st.total) + 1
		xp(b.hpmax / 7.0)
		if b.d.has("jefe") or rng.randf() < 0.14:
			gana("nucleo", 5 if b.d.has("jefe") else 1)
		if b.d.has("jefe"):
			lento = 1.0
			temblor = 0.8
		if b.d.has("peta"):
			_explota(b)
		mision()


func _explota(b: Dictionary) -> void:
	b.muere = maxf(b.muere, 0.3)
	b.hp = 0.0
	temblor = maxf(temblor, 0.35)
	suena("plomos", -6, 1.6)
	for i in 6:
		chispa(b.p, b.p + Vector2.from_angle(TAU * i / 6.0) * 2.2, 0.8, Color("#ff7a4a"))
	if b.p.distance_to(jug.p) < 2.4:
		herir(b.d.dano, b)
	for o in obras.duplicate():
		if o.p.distance_to(b.p) < 2.6:
			_rompe(o, b.d.dano * 1.4)


func _rompe(o: Dictionary, n: float) -> void:
	o.hp -= n * float(st.dificil) * 0.75
	o.golpe = 1.0
	suena("golpe", -10, 0.8)
	if o.hp <= 0.0 and o.t != "c_generador":
		temblor = maxf(temblor, 0.3)
		suena("plomos", -8)
		o.n.queue_free()
		obras.erase(o)
		red()


func herir(n: float, b: Dictionary) -> void:
	if st.vida <= 0.0 or jug.dolor > 0.0:
		return
	var f := float(st.dificil) * 0.65
	if "casco" in st.traje:
		f *= 0.8
	if "chaleco" in st.traje:
		f *= 0.7
	st.vida -= n * f
	jug.dolor = 0.45
	temblor = maxf(temblor, 0.25)
	jug.v += (jug.p - b.p).normalized() * 5.0
	suena("dano", -5)
	usando = null
	if st.vida <= 0.0:
		caer(false)


func caer(fundido: bool) -> void:
	if modo == "muerto":
		return
	st.vida = 0.0
	anima(jug, "cae", 1.0, true)
	if modo == "zona":
		st.perdida = {"zona": zona.id, "c": st.bolsa.duplicate()}
		st.bolsa = {}
	ui.motivo = "generador" if fundido else ("zona" if modo == "zona" else "noche")
	modo = "muerto"
	lento = 1.2
	musica.stop()


func levantarse() -> void:
	st.vida = 60.0
	st.hambre = maxf(st.hambre, 40.0)
	st.sed = maxf(st.sed, 40.0)
	st.gen = 300.0
	if noche:
		amanecer(false)
	guardar_obras_vivas()
	modo = "base"
	montar_base()
	if noche:
		noche = false
	reloj = minf(reloj, DIA * 0.4)
	pista("dia")
	guardar()


func guardar_obras_vivas() -> void:
	if zona.is_empty():
		st.obras = []
		for o in obras:
			if o.t != "c_generador":
				st.obras.append({"t": o.t, "x": o.p.x, "y": o.p.y, "g": o.giro, "hp": maxf(o.hp, o.hpmax * 0.4), "on": o.on})


# ---------------------------------------------------------------- efectos

func chispa(a: Vector2, b: Vector2, h: float, color := Color("#9fe8ff")) -> void:
	var im := ImmediateMesh.new()
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	var p0 := Vector3(a.x, h, a.y)
	var p1 := Vector3(b.x, h * 0.8, b.y)
	var lado := (p1 - p0).cross(cam.global_basis.z).normalized()
	for i in 9:
		var u := i / 8.0
		var p := p0.lerp(p1, u) + (Vector3(rng.randf_range(-1, 1), rng.randf_range(-1, 1), rng.randf_range(-1, 1)) * 0.28 if i % 8 != 0 else Vector3.ZERO)
		im.surface_add_vertex(p + lado * 0.06)
		im.surface_add_vertex(p - lado * 0.06)
	im.surface_end()
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_color = color
	var mi := MeshInstance3D.new()
	mi.mesh = im
	mi.material_override = m
	mundo.add_child(mi)
	var tw := create_tween()
	tw.tween_property(m, "albedo_color:a", 0.0, 0.18)
	tw.tween_callback(mi.queue_free)


func aviso(t: String) -> void:
	mensaje = t
	mensaje_t = 2.6


func radio(k: String) -> void:
	if st.radio.has(k) or not D.radio.has(k):
		return
	st.radio[k] = true
	charla = D.radio[k].duplicate()
	charla_t = 0.0


# ---------------------------------------------------------------- objetos

func pk(id: String) -> bool:
	return id in st.ramas


func vida_max() -> float:
	return 120.0 if pk("lucha2") else 100.0


func energia_max() -> float:
	return 125.0 if pk("vida4") else 100.0


func pila(k: String) -> int:
	return int(D.pila.get(k, 20))


func huecos_total() -> int:
	return 16 + (10 if "c_moto" in st.traje else 0) + (4 if pk("vida1") else 0) + (8 if pk("vida5") else 0)


func huecos_usados() -> int:
	var n := 0
	for k in st.bolsa:
		n += ceili(int(st.bolsa[k]) / float(pila(k)))
	return n


func cabe_en_bolsa(k: String) -> int:
	# Lo que queda en el monton empezado mas los huecos vacios.
	var hay := int(st.bolsa.get(k, 0))
	var resto := ceili(hay / float(pila(k))) * pila(k) - hay
	return resto + maxi(0, huecos_total() - huecos_usados()) * pila(k)


func hueco() -> int:
	return huecos_total() - huecos_usados()


func falta_xp() -> int:
	return int(50.0 * pow(float(st.nivel), 1.4))


func xp(n: float) -> void:
	st.xp = int(st.xp) + maxi(1, int(round(n * (1.5 if noche else 1.0))))
	while int(st.xp) >= falta_xp():
		st.xp = int(st.xp) - falta_xp()
		st.nivel = int(st.nivel) + 1
		st.puntos = int(st.puntos) + 1
		aviso("nivel")
		suena("amanece", -4, 1.3)


func aprende(id: String) -> void:
	if int(st.puntos) <= 0 or pk(id):
		return
	for q in D.ramas:
		for i in q.nodos.size():
			if q.nodos[i].id == id and (i == 0 or pk(q.nodos[i - 1].id)):
				st.puntos = int(st.puntos) - 1
				st.ramas.append(id)
				suena("arranca", -4, 1.4)
				if modo == "base":
					red()
					if not noche:
						guardar()


func gana(k: String, n: int) -> void:
	if modo == "zona":
		n = mini(n, cabe_en_bolsa(k))
		if n <= 0:
			aviso("llena")
			return
		st.bolsa[k] = int(st.bolsa.get(k, 0)) + n
	else:
		st.caja[k] = int(st.caja.get(k, 0)) + n
	if k == "gasolina":
		st.gasolina = int(st.gasolina) + n
	var alza := 0.0
	for q in numeros:
		alza += 0.55 if q.has("i") and q.v > 0.9 else 0.0
	numeros.append({"p": Vector3(jug.p.x, 2.4 + alza, jug.p.y), "t": "+%d %s" % [n, D.objetos[k]], "v": 1.6, "c": Color("#bfe6b0"), "i": k})


func cuanto(k: String) -> int:
	return int(st.caja.get(k, 0)) + int(st.bolsa.get(k, 0))


func puede(c: Dictionary) -> bool:
	for k in c:
		if cuanto(k) < int(c[k]):
			return false
	return true


func paga(c: Dictionary) -> void:
	for k in c:
		var n := int(c[k])
		var de := mini(n, int(st.bolsa.get(k, 0)))
		if de > 0:
			st.bolsa[k] -= de
		st.caja[k] = int(st.caja.get(k, 0)) - (n - de)


func hacer(id: String) -> void:
	var h: Dictionary = D.hechos[id]
	if not puede(h.c) or (h.has("pide") and tiene(h.pide) == 0):
		return
	if (h.has("arma") and id in st.armas) or (h.has("traje") and id in st.traje):
		return
	paga(h.c)
	suena("construir", -5)
	if h.has("arma"):
		st.armas.append(id)
		equipa(id)
	elif h.has("traje"):
		st.traje.append(id)
	else:
		for k in h.da:
			gana(k, int(h.da[k]))
	mision()


func equipa(id: String) -> void:
	st.arma = id
	_arma_en_mano()


func consume(k: String) -> void:
	if cuanto(k) <= 0:
		return
	paga({k: 1})
	match k:
		"venda":
			st.vida = minf(vida_max(), st.vida + 40.0)
		"lata":
			st.hambre = minf(100.0, st.hambre + 35.0)
		"agua":
			st.sed = minf(100.0, st.sed + 40.0)
		"guiso":
			st.hambre = 100.0
			st.vida = minf(vida_max(), st.vida + 25.0)


# ---------------------------------------------------------------- construir

func coste(t: String) -> Dictionary:
	var c := {}
	for k in D.obras[t].c:
		c[k] = maxi(1, int(ceil(float(D.obras[t].c[k]) * (0.8 if pk("villa5") else 1.0))))
	return c


func elegir_obra(t: String) -> void:
	if not puede(coste(t)):
		return
	soltar_obra()
	ghost = pieza(t, D.obras[t].alto, 1.0)
	ghost.t = t
	ghost.giro = 0.0
	mundo.add_child(ghost.n)


func soltar_obra() -> void:
	if not ghost.is_empty():
		ghost.n.queue_free()
	ghost = {}


func sitio_ghost() -> Vector2:
	var p: Vector2 = jug.p + mirar * 2.4
	return Vector2(snappedf(p.x, 0.5), snappedf(p.y, 0.5))


func cabe(t: String, p: Vector2) -> bool:
	var r: float = D.obras[t].r
	if absf(p.x) > LADO_BASE - 1.0 or absf(p.y) > LADO_BASE - 1.0:
		return false
	for o in obras:
		var junta: float = 0.75 if (t in ["c_valla", "c_muro"] and o.t in ["c_valla", "c_muro"]) else 0.95
		if o.p.distance_to(p) < (float(o.d.r) + r) * junta:
			return false
	for e in estorbos:
		if e.p.distance_to(p) < e.r + r:
			return false
	return true


func confirma_obra() -> void:
	if ghost.is_empty():
		return
	var t: String = ghost.t
	var p := sitio_ghost()
	if not cabe(t, p) or not puede(coste(t)):
		suena("fallo", -6)
		return
	paga(coste(t))
	xp(10.0)
	nueva_obra(t, p, ghost.giro)
	suena("construir", -3)
	red()
	if t == "c_comercio":
		_trae_mercader()
	if not (t in ["c_valla", "c_muro"] and puede(coste(t))):
		soltar_obra()
	guardar()
	mision()


# ---------------------------------------------------------------- jugador

func _saca(p: Vector2, r: float) -> Vector2:
	for e in estorbos:
		var d: Vector2 = p - e.p
		var m: float = e.r + r
		if d.length_squared() < m * m and d.length() > 0.001:
			p = e.p + d.normalized() * m
	return p


func cerca():
	# Lo que se puede usar ahora mismo.
	var mejor = null
	var dm := 1e9
	for s in sitios:
		if s.hecho or (s.t == "dormir" and (not noche or asedio)):
			continue
		var d: float = s.p.distance_to(jug.p)
		if d < s.r + 0.5 and d < dm:
			dm = d
			mejor = s
	if modo == "base":
		for o in obras:
			var d2: float = o.p.distance_to(jug.p) - float(o.d.r)
			if d2 < 1.2 and d2 < dm:
				dm = d2
				mejor = o
	return mejor


func rotulo(s) -> String:
	if s == null:
		return ""
	if s.has("hpmax"):
		if s.hp < s.hpmax * 0.95 and not (s.t == "c_generador" and saltado):
			return "reparar"
		if s.t == "c_generador":
			return "rearmar" if saltado else ("repostar" if st.gas < 95.0 else "")
		if s.t == "c_comercio":
			return "comerciar"
		return ("apagar" if s.on else "encender") if s.d.kw > 0 else ""
	return s.t


func usar(dt: float) -> void:
	var s = cerca()
	var r := rotulo(s)
	if not pide_usar or r == "" or mov.length() > 0.3:
		usando = null
		uso_t = 0.0
		return
	if usando == null:
		usando = s
		uso_t = 0.0
		if s.has("hpmax") and r in ["apagar", "encender"]:
			s.on = not s.on
			suena("zap", -14, 1.4)
			pide_usar = false
			return
		if r == "comerciar":
			ui.panel = "trueque"
			pide_usar = false
			return
		if r == "salida":
			pide_usar = false
			volver()
			return
		suena("saquear" if r in ["botin", "mochila"] else "construir", -8)
	anima(jug, "recoge")
	uso_t += dt
	var dura: float = {"reparar": 1.0, "rearmar": 2.2, "repostar": 1.0}.get(r, s.get("s", 1.0))
	if uso_t < dura:
		return
	uso_t = 0.0
	usando = null
	match r:
		"reparar":
			if cuanto("chatarra") > 0:
				paga({"chatarra": 1})
				s.hp = minf(s.hpmax, s.hp + (180.0 if pk("villa2") else 90.0))
				suena("construir", -5)
			else:
				aviso("sin_chatarra")
				pide_usar = false
		"rearmar":
			saltado = false
			calor = 0.0
			suena("arranca", -2)
		"repostar":
			if cuanto("gasolina") > 0:
				paga({"gasolina": 1})
				st.gas = minf(100.0, st.gas + 45.0)
				suena("arranca", -8)
			else:
				aviso("sin_gasolina")
			pide_usar = false
		"dormir":
			pide_usar = false
			st.energia = minf(energia_max(), st.energia + 40.0)
			st.vida = vida_max()
			st.hambre = maxf(15.0, st.hambre - 12.0)
			st.sed = maxf(15.0, st.sed - 15.0)
			amanecer(true)
		"botin":
			s.hecho = true
			xp(5.0)
			_reparte(s)
		"mochila":
			s.hecho = true
			for k in st.perdida.get("c", {}):
				gana(k, int(st.perdida.c[k]))
			st.perdida = {}
			s.q.n.queue_free()
		"rescate":
			s.hecho = true
			var ofs: Array = D.oficios.keys()
			st.gente.append({"n": D.nombres[rng.randi() % D.nombres.size()], "o": ofs[st.gente.size() % ofs.size()], "cara": s.q.id})
			s.q.n.queue_free()
			aviso("rescatado")
			mision()


func _reparte(s: Dictionary) -> void:
	if s.id == "c_arbol":
		gana("madera", 6 if st.arma == "a_hacha" else 3)
		return
	# En el primer viaje sale seguro una garrafa.
	if not st.get("garrafa", false):
		st.garrafa = true
		gana("gasolina", 1)
	var veces := (3 if s.r > 2.6 else 2) + (2 if noche else 0)
	var bolsa: Dictionary = zona.botin
	var suma := 0.0
	for k in bolsa:
		suma += float(bolsa[k])
	for i in veces:
		var x := rng.randf() * suma
		for k in bolsa:
			x -= float(bolsa[k])
			if x <= 0.0:
				gana(k, rng.randi_range(2, 4) if k in ["chatarra", "madera"] else (rng.randi_range(1, 3) if k in ["cable", "cobre", "tela"] else rng.randi_range(1, 2)))
				break


func fuerza_jug() -> float:
	return (1.15 if pk("lucha1") else 1.0) * (1.2 if pk("lucha5") else 1.0)


func pegar() -> void:
	var a: Dictionary = D.armas[st.arma]
	if jug.cd > 0.0:
		return
	if a.has("bala"):
		if cuanto("municion") <= 0:
			aviso("sin_balas")
			jug.cd = 0.5
			return
		paga({"municion": 1})
	if a.has("rayo"):
		if st.gas < 2.0:
			return
		st.gas -= 1.0
	jug.cd = a.cd * (0.88 if pk("lucha3") else 1.0)
	jug.golpe = 0.3
	usando = null
	# Se apunta solo al mas cercano que quede al alcance.
	var blanco = null
	var dm := 1e9
	for b in bichos:
		var d: float = b.p.distance_to(jug.p) - b.r
		if b.muere <= 0.0 and d < a.alc and d < dm:
			dm = d
			blanco = b
	if blanco != null:
		mirar = (blanco.p - jug.p).normalized()
	anima(jug, "dispara" if a.has("bala") or a.has("rayo") else "ataca", 1.5, true)
	suena("disparo" if a.has("bala") else ("zap" if a.has("rayo") else "fallo"), -4)
	if a.has("bala"):
		ruido = 16.0
		temblor = maxf(temblor, 0.2)
		chispa(jug.p + mirar * 0.6, jug.p + mirar * 2.2, 1.2, Color("#ffc36b"))
	if a.has("rayo"):
		var de: Vector2 = jug.p
		var ya := []
		for i in 4:
			var sig = null
			var md := 8.0 if i == 0 else 4.5
			for b in bichos:
				if b.muere <= 0.0 and not ya.has(b.n) and b.p.distance_to(de) < md:
					md = b.p.distance_to(de)
					sig = b
			if sig == null:
				break
			chispa(de, sig.p, 1.2)
			ya.append(sig.n)
			de = sig.p
			_dana(sig, a.dano * fuerza_jug(), Vector2.ZERO, true)
		return
	await get_tree().create_timer(0.02 if a.has("bala") else 0.16).timeout
	var dio := false
	for b in bichos.duplicate():
		var v: Vector2 = b.p - jug.p
		if b.muere <= 0.0 and v.length() - b.r < a.alc and absf(mirar.angle_to(v)) < a.arco:
			var cr := rng.randf() < (0.24 if pk("lucha4") else 0.12)
			_dana(b, a.dano * fuerza_jug() * (2.0 if cr else 1.0) * rng.randf_range(0.9, 1.1), v.normalized() * 6.0, true)
			dio = true
			if b.t == "b_erizo" and D.armas[st.arma].alc < 2.5:
				herir(4.0, b)
	if dio:
		suena("golpe", -3)
		temblor = maxf(temblor, 0.12)
		lento = maxf(lento, 0.04)


func mover_jugador(dt: float) -> void:
	jug.cd -= dt
	jug.dolor = maxf(0.0, jug.dolor - dt)
	jug.golpe -= dt
	var vel := 4.75 if pk("vida3") else 4.4
	if st.hambre <= 0.0 or st.sed <= 0.0:
		vel = 3.2
	var quiero := mov.limit_length(1.0) * vel
	if usando != null:
		quiero = Vector2.ZERO
	jug.v = jug.v.lerp(quiero, minf(1.0, dt * 11.0))
	jug.p += jug.v * dt
	jug.p = _saca(jug.p, 0.4)
	for o in obras:
		var m: float = float(o.d.r) * 0.75 + 0.35
		if o.p.distance_to(jug.p) < m and o.t != "c_valla":
			jug.p = o.p + (jug.p - o.p).normalized() * m
	var lim := (LADO_BASE if modo == "base" else LADO_ZONA)
	jug.p = jug.p.clamp(Vector2(-lim, -lim), Vector2(lim, lim))
	if mov.length() > 0.15 and jug.golpe <= 0.0:
		mirar = mov.normalized()
	jug.n.position = Vector3(jug.p.x, 0, jug.p.y)
	jug.n.rotation.y = lerp_angle(jug.n.rotation.y, atan2(mirar.x, mirar.y), dt * 14.0)
	if jug.golpe <= 0.0 and usando == null:
		if jug.v.length() > 2.6:
			anima(jug, "corre", jug.v.length() / 3.9)
		elif jug.v.length() > 0.4:
			anima(jug, "anda", jug.v.length() / 1.5)
		else:
			anima(jug, "quieto")
	for m in jug.mats:
		m.set_shader_parameter("golpe", 0.7 if jug.dolor > 0.3 else 0.0)
	if pide_pegar:
		pegar()


# ---------------------------------------------------------------- red electrica y paso del tiempo

func corriente(dt: float) -> void:
	carga = 0.0
	var hay: bool = st.gas > 0.0 and not saltado
	for o in obras:
		if o.d.kw > 0 and o.on and o.con:
			carga += float(o.d.kw)
	if noche or carga > 0.0:
		st.gas = maxf(0.0, st.gas - dt * (0.05 + maxf(0.0, carga - 3.0 * tiene("c_molino")) * 0.028) * (1.0 if noche else 0.25) * (0.75 if pk("luz3") else 1.0))
	if hay and carga > tope:
		calor += dt * (0.1 + (carga - tope) * 0.07)
		if calor >= 1.0:
			saltado = true
			hay = false
			suena("plomos", 2)
			temblor = 0.4
			aviso("plomos")
	else:
		calor = maxf(0.0, calor - dt * 0.2)
	var parpadeo := 1.0
	if calor > 0.4 or st.gas < 12.0:
		parpadeo = 0.45 + 0.55 * float(rng.randf() > calor * 0.5)
	for o in obras:
		o.golpe = maxf(0.0, o.golpe - dt * 5.0)
		o.luzok = hay and o.con and o.on
		for m in o.mats:
			m.set_shader_parameter("golpe", o.golpe * 0.5)
			m.set_shader_parameter("brillo", (1.8 if o.luzok else 0.0))
		if o.foco != null:
			var e := (5.0 if o.t == "c_foco" else 2.0) if o.luzok else 0.0
			o.foco.light_energy = lerpf(o.foco.light_energy, e * parpadeo * (1.0 if noche or modo == "titulo" else 0.12), minf(1.0, dt * 14.0))
		if o.t == "c_torreta" and o.luzok:
			o.cd -= dt
			if o.cd <= 0.0:
				var mejor = null
				var dm := 7.5
				for b in bichos:
					if b.muere <= 0.0 and b.p.distance_to(o.p) < dm:
						dm = b.p.distance_to(o.p)
						mejor = b
				if mejor != null:
					o.cd = 0.85
					chispa(o.p, mejor.p, 1.9)
					suena("zap", -8)
					_dana(mejor, 15.0 * (1.35 if pk("luz4") else 1.0), (mejor.p - o.p).normalized() * 2.0, true)
		if o.t == "c_enfermeria" and o.luzok and o.p.distance_to(jug.p) < 3.0:
			st.vida = minf(vida_max(), st.vida + dt * 3.0)
	motor.volume_db = lerpf(motor.volume_db, (-20.0 + minf(carga, 16.0) * 0.6) if hay and modo == "base" else -70.0, dt * 4.0)
	if not motor.playing and motor.stream != null:
		motor.play()


func tiempo(dt: float) -> void:
	reloj += dt
	st.hambre = maxf(0.0, st.hambre - dt * 0.2 * (0.75 if pk("vida2") else 1.0))
	st.sed = maxf(0.0, st.sed - dt * 0.26 * (0.75 if pk("vida2") else 1.0))
	if st.hambre <= 0.0 or st.sed <= 0.0:
		st.vida -= dt * 0.8
		if st.vida <= 0.0:
			caer(false)
	elif st.hambre > 50.0 and st.sed > 50.0:
		st.vida = minf(vida_max(), st.vida + dt * 0.35)
	if not noche and reloj >= DIA:
		anochecer()
	elif noche:
		if modo == "zona":
			sig_bicho -= dt
			if sig_bicho <= 0.0:
				sig_bicho = 3.0
				var a := rng.randf() * TAU
				nuevo_bicho(zona.bichos[rng.randi() % zona.bichos.size()], jug.p + Vector2(cos(a), sin(a)) * 13.0)
		else:
			sig_bicho -= dt
			if sig_bicho <= 0.0 and not por_salir.is_empty():
				# El ruido del motor trae mas y mas deprisa.
				var total := NOCHE * 0.72 / float(maxi(1, int(st.get("oleada", 10))))
				sig_bicho = total * rng.randf_range(0.5, 1.4) / (1.0 + carga * 0.03)
				var a2 := float(st.get("lado", 0.0)) + rng.randf_range(-1.1, 1.1)
				var t: String = por_salir.pop_front()
				nuevo_bicho(t, Vector2(cos(a2), sin(a2)) * (LADO_BASE + 6.0))
				if D.bichos[t].has("jefe"):
					aviso("jefe:" + t)
					suena("alarma", 0)
					temblor = 0.6
		if modo == "base" and not asedio:
			# Noche tranquila: pasa sola, y durmiendo se salta.
			pass
		if reloj >= DIA + NOCHE and (modo == "zona" or (por_salir.is_empty() and _vivos() == 0) or reloj > DIA + NOCHE + 60.0):
			amanecer(true)


func _vivos() -> int:
	var n := 0
	for b in bichos:
		if b.muere <= 0.0:
			n += 1
	return n


func plan_noche(k: int) -> Array:
	var ns: Array = D.noches
	var x: Dictionary = ns[mini(k, ns.size()) - 1] if k <= ns.size() else ns[4 + (k % 6)]
	var n: int = int(int(x.n) * 1.6) + maxi(0, k - ns.size()) * 6
	var r: Array = []
	for i in n:
		# Los primeros del grupo salen mas; los raros, poco a poco.
		var w: int = mini(int(floor(pow(rng.randf(), 1.5) * x.g.size())), x.g.size() - 1)
		r.append(x.g[w])
	if x.has("jefe"):
		r.insert(int(r.size() * 0.6), x.jefe)
	return r


func faltan_dias() -> int:
	# Dias que quedan para el asedio; 0 es esta noche.
	return (5 - int(st.dia) % 5) % 5


func toca_asedio() -> bool:
	return faltan_dias() == 0 and int(st.asediado) != int(st.dia)


func empieza_asedio() -> void:
	asedio = true
	st.asediado = int(st.dia)
	por_salir = plan_noche(int(st.dia) / 5)
	st.oleada = por_salir.size()
	st.lado = rng.randf() * TAU
	reloj = DIA
	sig_bicho = 5.0
	suena("alarma", 0)
	aviso("asedio")
	pista("asalto")


func anochecer() -> void:
	noche = true
	reloj = maxf(reloj, DIA)
	sig_bicho = 5.0
	if toca_asedio():
		if modo == "base":
			empieza_asedio()
		else:
			aviso("asedio_fuera")
			suena("alarma", 0)
		return
	suena("alarma", -2)
	aviso("noche")
	pista("noche")
	if int(st.dia) == 1:
		radio("noche1")


func amanecer(viva: bool) -> void:
	if asedio and viva:
		st.asedios = int(st.asedios) + 1
		xp(60.0)
	elif viva and modo == "zona" and toca_asedio():
		# Nadie defendio la base: lo paga la base.
		st.asediado = int(st.dia)
		for o in st.obras:
			o.hp = float(o.hp) * 0.55
		aviso("sin_defensa")
	asedio = false
	noche = false
	reloj = 0.0
	por_salir = []
	for b in bichos:
		if b.muere <= 0.0:
			b.muere = 0.01
	if viva:
		st.noches = int(st.noches) + 1
	st.dia = int(st.dia) + 1
	var fuera := modo == "zona"
	var suma := func(k: String, n: int) -> void:
		st.caja[k] = int(st.caja.get(k, 0)) + n
	for o in (st.obras if fuera else obras):
		match o.t:
			"c_solar":
				st.gas = minf(100.0, st.gas + 18.0)
			"c_deposito":
				suma.call("agua", 3)
			"c_huerto":
				suma.call("lata", 3)
	var tur := 2 if pk("villa3") else 1
	for g in st.gente:
		match g.o:
			"chatarrero":
				suma.call("chatarra", 4 * tur)
				suma.call("cable", 2 * tur)
			"hortelano":
				suma.call("lata", 2 * tur)
				suma.call("agua", 2 * tur)
	mercader = {}
	if viva:
		suena("amanece", 0)
		if mensaje != "sin_defensa" or mensaje_t <= 0.0:
			aviso("amanece")
		if tiene("c_comercio"):
			_trae_mercader()
		pista("dia" if modo == "base" else "noche")
		radio("dia%d" % int(st.dia))
		st.gen = 300.0
		if not fuera:
			gen().hp = 300.0
			guardar()
		mision()


func mision() -> void:
	while int(st.mision) < D.misiones.size():
		var m: Dictionary = D.misiones[int(st.mision)]
		var n := 0
		match m.k:
			"viajes":
				n = int(st.viajes)
			"asedio":
				n = int(st.asedios)
			"gasolina":
				n = int(st.gasolina) if modo == "base" else 0
			"gente":
				n = st.gente.size()
			"moto":
				n = int("c_moto" in st.traje)
			_:
				n = int(st.bajas.get(m.k, 0)) if m.k.substr(0, 2) in ["b_", "m_"] else (tiene(m.k) if modo == "base" else 0)
		if n < int(m.n):
			return
		st.mision = int(st.mision) + 1
		aviso("mision:" + m.t)
		for k in ["chatarra", "madera", "cobre"]:
			st.caja[k] = int(st.caja.get(k, 0)) + 3


func mover_gente(dt: float) -> void:
	for h in gente:
		h.cd -= dt
		var v: Vector2 = h.meta - h.p
		if noche and h.g.o == "guardia":
			h.meta = h.p
			if h.cd <= 0.0:
				var mejor = null
				var dm := 9.0
				for b in bichos:
					if b.muere <= 0.0 and b.p.distance_to(h.p) < dm:
						dm = b.p.distance_to(h.p)
						mejor = b
				if mejor != null:
					h.cd = 1.3
					h.n.rotation.y = atan2(mejor.p.x - h.p.x, mejor.p.y - h.p.y)
					anima(h, "dispara", 1.4, true)
					suena("disparo", -14, 1.3)
					chispa(h.p, mejor.p, 1.2, Color("#ffc36b"))
					_dana(mejor, 14.0, Vector2.ZERO, true)
			continue
		if h.g.o == "mecanico" and h.cd <= 0.0:
			h.cd = 1.0
			var roto = null
			for o in obras:
				if o.hp < o.hpmax * 0.9 and (roto == null or o.hp / o.hpmax < roto.hp / roto.hpmax):
					roto = o
			if roto != null:
				h.meta = roto.p + (h.p - roto.p).normalized() * (float(roto.d.r) + 0.7)
				if h.p.distance_to(roto.p) < float(roto.d.r) + 1.3:
					roto.hp = minf(roto.hpmax, roto.hp + 8.0)
		if v.length() > 0.25:
			h.p += v.normalized() * 1.6 * dt
			h.p = _saca(h.p, 0.4)
			h.n.position = Vector3(h.p.x, 0, h.p.y)
			h.n.rotation.y = lerp_angle(h.n.rotation.y, atan2(v.x, v.y), dt * 6.0)
			anima(h, "anda")
		else:
			anima(h, "quieto")
		if h.cd <= 0.0 and h.g.o != "mecanico":
			h.cd = rng.randf_range(4.0, 9.0)
			h.meta = Vector2(rng.randf_range(-7, 7), rng.randf_range(-7, 7))


# ---------------------------------------------------------------- bucle

func _recarga_energia() -> void:
	# Se recarga sola, tambien con el juego cerrado: un punto cada dos minutos.
	var t := Time.get_unix_time_from_system()
	if st.energia_t <= 0.0 or t < st.energia_t:
		st.energia_t = t
	var n := floorf((t - st.energia_t) / 120.0)
	if n > 0.0:
		st.energia = maxf(st.energia, minf(energia_max(), st.energia + n))
		st.energia_t += n * 120.0


func _process(dt0: float) -> void:
	_recarga_energia()
	var dt := minf(dt0, 0.05)
	if lento > 0.0:
		lento -= dt
		dt *= 0.15
	mensaje_t -= dt0
	charla_t += dt0
	temblor = maxf(0.0, temblor - dt0 * 1.6)
	ruido = maxf(0.0, ruido - dt * 30.0)
	for n in numeros.duplicate():
		n.v -= dt0 * 1.4
		n.p.y += dt0 * 1.1
		if n.v <= 0.0:
			numeros.erase(n)
	var quieto: bool = ui.panel != "" and modo in ["base", "zona"]
	if not quieto:
		if modo in ["base", "zona"]:
			usar(dt)
			if modo in ["base", "zona"]:
				mover_jugador(dt)
				mover_bichos(dt)
				mover_gente(dt)
				if modo != "muerto":
					corriente(dt)
					tiempo(dt)
		elif modo == "viaje":
			sigue_viaje(dt0)
		elif modo == "titulo":
			corriente(dt)
			anima(jug, "quieto")
	if not ghost.is_empty():
		var p := sitio_ghost()
		pon(ghost, p, ghost.giro)
		for m in ghost.mats:
			m.set_shader_parameter("tinte", Color(0.5, 1.6, 0.7) if cabe(ghost.t, p) else Color(1.8, 0.4, 0.4))
	_cielo(dt0)
	_camara(dt0)


func _cielo(dt: float) -> void:
	# Tarde: naranja. Noche: casi negro, para que mande la electricidad.
	var u := 1.0 if noche or modo == "titulo" else smoothstep(DIA * 0.72, DIA, reloj)
	var base := Color(zona.get("cielo", "#7f8894"))
	var c := base.lerp(Color("#6b3a2a"), sin(u * PI) * 0.7).lerp(Color("#05060c"), u)
	amb.background_color = amb.background_color.lerp(c, dt * 2.0)
	amb.fog_light_color = amb.background_color
	amb.ambient_light_color = Color("#7f95a0").lerp(Color("#2a3570"), u)
	amb.ambient_light_energy = lerpf(0.34, 0.3, u)
	sol.light_color = Color("#d5e0dc").lerp(Color("#ff8a4a"), sin(u * PI)).lerp(Color("#5a78d8"), u)
	sol.light_energy = lerpf(0.5, 0.1, u)
	if jug.has("luz"):
		jug.luz.light_energy = lerpf(0.0, 9.0, u)
		jug.halo.light_energy = lerpf(0.0, 2.2, u)


func _destapa(dt: float) -> void:
	# Lo alto que queda entre la camara y el personaje se vuelve de trama.
	for t in tapan:
		var dz: float = t.p.y - jug.p.y
		var si: bool = modo != "titulo" and dz > -t.r * 0.5 and dz < t.r + t.alto * 0.85 and absf(t.p.x - jug.p.x) < t.r + 0.9
		var v := move_toward(float(t.v), 0.72 if si else 0.0, dt * 3.5)
		if v != t.v:
			t.v = v
			for m in t.mats:
				m.set_shader_parameter("hueco", v)


func _camara(dt: float) -> void:
	_destapa(dt)
	var c := Vector3(jug.p.x, 0.8, jug.p.y) + Vector3(mirar.x, 0, mirar.y) * 0.8
	var lejos := Vector3(0, 12.2, 9.6)
	if modo == "titulo":
		c = Vector3(0, 1.0, 0)
		var a := Time.get_ticks_msec() * 0.00005
		lejos = Vector3(sin(a) * 13.0, 8.0, cos(a) * 13.0)
	if cam.position == Vector3.ZERO:
		cam.position = c + lejos
	cam.position = cam.position.lerp(c + lejos, minf(1.0, dt * 6.0))
	cam.look_at(cam.position - lejos)
	cam.h_offset = rng.randf_range(-1, 1) * temblor * 0.35
	cam.v_offset = rng.randf_range(-1, 1) * temblor * 0.35


func _notification(q: int) -> void:
	if q in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_CLOSE_REQUEST] and modo == "base" and not noche:
		guardar()
