extends Node3D
# Apagon: mundo, reglas y noche. Los textos y los numeros viven en datos.json.

const CAP_GEN := 8.0
const DIA := 210.0
const NOCHE := 100.0
const LADO_BASE := 27.0
const LADO_ZONA := 44.0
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
var casa := {}
var guardada := {}
var muros: Array = []
var amigos: Array = []
var paso_p := -1
var escena: Array = []
var escena_t := 0.0
var escena_fin := Callable()
var animados: Array = []
var clima := "claro"
var clima_t := 30.0
var llueve: MultiMeshInstance3D
var luces: Array = []
var luces_t := 0.0
var lejanos: Array = []
var lejanos_t := 0.0
var obrando := false
var cam_obra := Vector2.ZERO
var zoom_obra := 1.0
var elegida = null
var causa := ""
var cierre := ""
var avisado := {}
var marca := {}
var plano_vp: SubViewport
var plano_cam: Camera3D
var plano := {"c": Vector2.ZERO, "l": 60.0}
var plano_t := -1
var llueve_m: ShaderMaterial
var rayo_t := 4.0
var fogonazo := 0.0
var viento := 0.25
var viento_dado := 0.25
var al_viento: Array = []
var hojas: Array = []
var anim_t := 0.0
var pasos_t := 0.0
var tinta: Shader
var asedio := false
var saltar_prologo := false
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
var ambiente: AudioStreamPlayer
var ui: Control
var pueblo: Node
var ola := {}
var mancha: CylinderMesh
var modo_nuevo := "normal"
var tumbado := 0.0
var bot = null
var rng := RandomNumberGenerator.new()


func _ready() -> void:
	rng.randomize()
	if FileAccess.file_exists("user://rastro.txt"):
		cierre = FileAccess.get_file_as_string("user://rastro.txt")
	rastro("")
	D = JSON.parse_string(FileAccess.get_file_as_string("res://datos.json"))
	sombreador = load("res://cartoon.gdshader")
	tinta = load("res://tinta.gdshader")
	mundo = Node3D.new()
	add_child(mundo)
	_ambiente()
	_sonidos()
	var cine := CanvasLayer.new()
	cine.layer = 0
	add_child(cine)
	var velo := ColorRect.new()
	velo.set_anchors_preset(Control.PRESET_FULL_RECT)
	velo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	velo.material = ShaderMaterial.new()
	velo.material.shader = load("res://pelicula.gdshader")
	cine.add_child(velo)
	var capa := CanvasLayer.new()
	capa.layer = 1
	add_child(capa)
	pueblo = load("res://pueblo.gd").new()
	pueblo.j = self
	add_child(pueblo)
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
	st = {"dia": 1, "hora": 0.0, "caja": {"chatarra": 10, "madera": 8, "cable": 3, "bombilla": 1, "lata": 3, "agua": 3, "venda": 1, "fibra": 6, "piedra": 6}, "bolsa": {},
		"vida": 100.0, "hambre": 90.0, "sed": 90.0, "gas": 70.0, "gen": 300.0, "arma": "a_llave", "armas": ["a_llave"], "traje": [], "obras": [],
		"gente": [], "mision": 0, "viajes": 0, "noches": 0, "vistos": {}, "bajas": {}, "radio": {}, "perdida": {}, "dificil": 1.0, "xp": 0, "nivel": 1, "puntos": 0, "ramas": [], "energia": 100.0, "energia_t": 0.0, "asedios": 0, "asediado": 0, "gasolina": 0, "v": 5, "modo": "normal", "ruinas": [], "llega": [], "muertos": [], "diario": [], "nid": 0, "oid": 0, "orgullo": 0, "premio": [], "cara": "h_electricista", "sabe": [], "gasto": {}, "rareza": {}, "van": [], "lobo": {}, "fama": 0, "encargo": 0, "dentro": 0, "zonas": {}, "villa_dia": 0, "villa_compras": [], "prologo": false, "semilla": rng.randi() % 99999, "total": 0}


func rastro(t: String) -> void:
	# Apunta por donde va el juego. Si se cierra solo, la portada lo ensena al volver a abrir.
	var f := FileAccess.open("user://rastro.txt", FileAccess.WRITE)
	if f != null:
		f.store_string(t)
		f.close()


func _notification(q: int) -> void:
	if q in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_CLOSE_REQUEST, NOTIFICATION_WM_GO_BACK_REQUEST, NOTIFICATION_PREDELETE]:
		rastro("")
		if q in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_CLOSE_REQUEST] and modo == "base" and not noche and not st.is_empty():
			guardar()
	elif q == NOTIFICATION_APPLICATION_RESUMED and modo in ["base", "zona"]:
		rastro("jugando en " + str(zona.get("n", "la base")))


func guardar() -> void:
	st.obras = []
	for o in obras:
		if o.t != "c_generador":
			st.obras.append(_plana(o, 0.0))
	st.hora = reloj
	var f := FileAccess.open(GUARDADO, FileAccess.WRITE)
	f.store_string(JSON.stringify(st))


func hay_partida() -> bool:
	return FileAccess.file_exists(GUARDADO)


func empezar(sigue: bool) -> void:
	nueva()
	st.modo = modo_nuevo
	st.dificil = float(pueblo.modo().dano)
	if sigue and hay_partida():
		var x = JSON.parse_string(FileAccess.get_file_as_string(GUARDADO))
		if x is Dictionary:
			st.merge(x, true)
			if int(x.get("v", 0)) < 5:
				# Partida de una version anterior: las misiones se vuelven a repasar solas.
				st.mision = 0
				st.v = 5
				st.prologo = true
	guardada = {}
	casa = {}
	noche = false
	if not st.prologo and not saltar_prologo:
		prologo()
		return
	empieza_base()


func empieza_base() -> void:
	paso_p = -1
	casa = {}
	st.prologo = true
	modo = "base"
	reloj = st.hora
	noche = false
	montar_base()
	radio("inicio")
	pista("dia")
	guardar()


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
	get_viewport().mesh_lod_threshold = 4.5
	sol = DirectionalLight3D.new()
	sol.shadow_enabled = true
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sol.directional_shadow_max_distance = 30.0
	sol.rotation_degrees = Vector3(-52, 38, 0)
	add_child(sol)
	cam = Camera3D.new()
	cam.fov = 38
	cam.far = 90
	add_child(cam)
	# Lluvia y nieve: una sola malla repetida que sigue a la camara; el movimiento lo hace la grafica.
	llueve = MultiMeshInstance3D.new()
	llueve.multimesh = MultiMesh.new()
	llueve.multimesh.transform_format = MultiMesh.TRANSFORM_3D
	var gota := QuadMesh.new()
	gota.size = Vector2(1, 1)
	llueve.multimesh.mesh = gota
	llueve.multimesh.instance_count = 420
	var rg := RandomNumberGenerator.new()
	for i in 420:
		llueve.multimesh.set_instance_transform(i, Transform3D(Basis(), Vector3(rg.randf(), rg.randf(), rg.randf())))
	llueve_m = ShaderMaterial.new()
	llueve_m.shader = load("res://lluvia.gdshader")
	llueve.material_override = llueve_m
	llueve.custom_aabb = AABB(Vector3(-40, -5, -40), Vector3(80, 40, 80))
	llueve.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	llueve.visible = false
	llueve.layers = 2
	add_child(llueve)
	linea_sh = ShaderMaterial.new()
	linea_sh.shader = sombreador


func _sonidos() -> void:
	for f in ResourceLoader.list_directory("res://son"):
		var n := f.get_basename()
		var s = load("res://son/" + f)
		if n in ["zumbido", "viento", "lluvia"] and s is AudioStreamWAV:
			s.loop_mode = AudioStreamWAV.LOOP_FORWARD
			s.loop_end = int(s.get_length() * s.mix_rate)
		if s is AudioStreamOggVorbis:
			s.loop = true
		son[n] = s
	musica = AudioStreamPlayer.new()
	musica.volume_db = -10
	add_child(musica)
	ambiente = AudioStreamPlayer.new()
	ambiente.volume_db = -60.0
	add_child(ambiente)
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
		var tn := ShaderMaterial.new()
		tn.shader = tinta
		tn.set_shader_parameter("grosor", 3.2 if id.substr(0, 2) in ["h_", "m_", "b_"] else 2.4)
		mt.next_pass = tn
		mi.material_override = mt
		if id.substr(0, 2) in ["h_", "m_", "b_"]:
			mi.layers = 2
		r.mats.append(mt)
		r.mats.append(tn)
	e.scale = Vector3.ONE * alto
	if id == "c_estatua":
		e.position.y = -0.07 * alto
	var an := e.find_children("*", "AnimationPlayer", true, false)
	if an.size() > 0:
		r.anim = an[0]
		r.anim.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		animados.append(r.anim)
		for x in ["quieto", "anda", "corre", "recoge"]:
			if r.anim.has_animation(x):
				r.anim.get_animation(x).loop_mode = Animation.LOOP_LINEAR
	return r


func _sombra_redonda(q: Dictionary, r: float) -> void:
	# Con mucha gente en pantalla, la sombra es una mancha de tinta: cuesta casi nada.
	for mi in q.n.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if mancha == null:
		mancha = CylinderMesh.new()
		mancha.top_radius = 1.0
		mancha.bottom_radius = 1.0
		mancha.height = 0.004
		mancha.radial_segments = 14
		mancha.rings = 0
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color = Color(0.02, 0.02, 0.04, 0.42)
		mancha.material = m
	var s := MeshInstance3D.new()
	s.mesh = mancha
	s.scale = Vector3(r, 1.0, r * 0.85)
	s.position.y = 0.02
	s.layers = 2
	s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	q.n.add_child(s)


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
	lejanos.clear()
	marca = {}
	obrando = false
	elegida = null
	gente.clear()
	if pueblo != null:
		pueblo.cuerpos.clear()
	tumbado = 0.0
	hilos.clear()
	numeros.clear()
	muros.clear()
	amigos.clear()
	usando = null
	ghost = {}


func suelo(tex: String, lado: float, tinte: Color, via := 0) -> void:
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
	m.set_shader_parameter("via", via)
	m.set_shader_parameter("calzada", load("res://t/%s.jpg" % ("t_asfalto" if via == 1 else "t_tierra")))
	m.set_shader_parameter("acera", load("res://t/t_acera.jpg"))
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
	if id in ["c_arbol", "c_pino", "c_bandera", "c_seco", "c_sauce", "c_abedul", "c_manzano", "c_mata", "c_arbusto"]:
		for m in q.mats:
			m.set_shader_parameter("mece", 1.0)
			m.set_shader_parameter("viento", viento_dado)
			al_viento.append(weakref(m))
	if alto > 2.0:
		tapan.append({"p": p, "alto": alto, "mats": q.mats, "v": 0.0, "r": maxf(r, alto * 0.34)})
	lejanos.append({"n": q.n, "p": p, "r": alto * 0.7})
	if r > 0.0:
		estorbos.append({"p": p, "r": r, "n": q.n})
	return q


func haz_jugador(p: Vector2) -> void:
	jug = pieza(str(st.get("cara", "h_electricista")), 1.85, 0.7)
	jug.n.set_meta("jugador", true)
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
	luces.append(a)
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
	var largo := {"a_llave": 0.42, "a_hacha": 0.5, "a_lanza": 0.95, "a_escopeta": 0.45, "a_rayo": 0.55, "a_bate": 0.48, "a_ballesta": 0.42, "a_motosierra": 0.5}
	var q := pieza(st.arma, largo.get(st.arma, 0.45), 1.4)
	b.add_child(q.n)
	# Las armas vienen de pie, con el mango abajo; se agarran por el tercio inferior.
	q.n.rotation_degrees = Vector3(90, 0, 0) if st.arma in ["a_escopeta", "a_rayo", "a_ballesta", "a_motosierra"] else Vector3(65, 0, 0)
	q.n.position = Vector3(0, 0.04, 0.0)
	jug.mano = b


func montar_base() -> void:
	limpia()
	zona = {}
	suelo("t_tierra", LADO_BASE, Color(0.85, 0.85, 0.9))
	var r2 := RandomNumberGenerator.new()
	r2.seed = 77
	decora("c_refugio", Vector2(-5.5, -5.5), 4.2, 2.1, 0.6)
	for i in 40:
		var a := TAU * i / 40.0 + r2.randf_range(-0.06, 0.06)
		var d := LADO_BASE * 1.25 + r2.randf_range(1.5, 6.0)
		decora(["c_sauce", "c_pino", "c_abedul", "c_casa", "c_seco"][r2.randi() % 5], Vector2(cos(a), sin(a)) * d, r2.randf_range(4.6, 6.4), 0.0, r2.randf() * TAU)
	decora("c_torre_alta", Vector2(-22, -27), 13.0, 1.5, 0.4)
	for x in [["c_furgon", -8.5, 2.5, 2.3, 1.5, 2.1], ["c_caja", -3.2, -6.4, 0.9, 0.5, 0.3], ["c_caja", -2.4, -6.9, 0.8, 0.5, 1.0], ["c_contenedor", -8.6, -3.4, 1.5, 0.9, 1.6], ["c_coche", 17.0, 12.5, 1.6, 1.3, 0.7], ["c_autobus", -19.5, 10.0, 2.9, 2.2, 1.2]]:
		decora(x[0], Vector2(x[1], x[2]), x[3], x[4], x[5])
	# Alrededor de la base crece de todo; lo cortado tarda dos dias en volver.
	if int(st.get("tala_dia", 0)) + 2 <= int(st.dia):
		st.tala_dia = int(st.dia)
		st.tala = []
	var lista := ["c_arbol", "c_abedul", "c_mata", "c_sauce", "c_mata", "c_piedra", "c_arbusto", "c_pino", "c_mata", "c_tronco", "c_manzano", "c_seco", "c_piedra", "c_setas"]
	for i in 62:
		var p := Vector2.from_angle(r2.randf() * TAU) * r2.randf_range(12.0, 27.0)
		var libre := p.distance_to(Vector2(-22, -27)) > 3.0
		for e in estorbos:
			libre = libre and e.p.distance_to(p) > e.r + 1.3
		for o in st.obras:
			libre = libre and Vector2(o.x, o.y).distance_to(p) > float(D.obras.get(o.t, {"r": 1.0}).r) + 1.0
		var gi := r2.randf() * TAU
		if libre and not float(i) in st.get("tala", []) and not i in st.get("tala", []):
			recurso(lista[i % lista.size()], p, gi, i)
	sitios.append({"t": "dormir", "p": Vector2(-5.5, -5.5), "r": 3.2, "s": 1.2, "hecho": false})
	siembra(LADO_BASE, ["d_hierba", "d_seca", "d_piedras", "d_flor", "d_huesos", "d_ojos", "d_tocon"], 150, 77)
	nueva_obra("c_generador", Vector2.ZERO, 0.3, st.gen, true)
	for o in st.obras:
		var oo := nueva_obra(o.t, Vector2(o.x, o.y), o.g, o.hp, o.on, int(o.get("nv", 1)), int(o.get("id", 0)))
		oo.alm = int(o.get("alm", 0))
		oo.av = float(o.get("av", 0.0))
	for r in st.ruinas:
		_ruina(r)
	pueblo.monta()
	haz_jugador(Vector2(1.5, 3.0))
	if not st.lobo.is_empty() and tiene("c_cama_perro"):
		for o in obras:
			if o.t == "c_cama_perro":
				var lb := decora("b_lobo_montura", o.p + Vector2(0, 1.9), 1.5, 0.0, 0.4)
				anima(lb, "quieto")
	for k in st.bolsa.keys():
		st.caja[k] = int(st.caja.get(k, 0)) + int(st.bolsa[k])
	st.bolsa = {}
	if tiene("c_comercio") and mercader.is_empty():
		_trae_mercader()
	red()
	if not noche:
		for i in 5:
			nuevo_bicho(["b_conejo", "b_gallina", "b_conejo", "b_ciervo2", "b_gallina"][i], Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(14.0, 22.0))
	foto_mapa()


func tiene(t: String) -> int:
	var n := 0
	for o in obras:
		if o.t == t:
			n += 1
	return n


func suma_nv(t: String) -> float:
	# Cada nivel por encima del primero cuenta la mitad.
	var n := 0.0
	for o in obras:
		if o.t == t:
			n += 1.0 + 0.5 * (o.nv - 1)
	return n


func animo() -> int:
	var n := 0
	for o in (obras if zona.is_empty() else st.obras):
		n += int(D.obras.get(o.t, {}).get("animo", 0))
	return n


func coste_nivel(o: Dictionary) -> Dictionary:
	var c := {}
	var f := 1.25 * pow(1.65, o.nv - 1)
	for k in D.obras[o.t].c:
		c[k] = int(ceil(float(D.obras[o.t].c[k]) * f))
	if o.nv >= 3:
		c["acero"] = int(c.get("acero", 0)) + 2 * (o.nv - 1)
	elif o.nv >= 2:
		c["cristal"] = int(c.get("cristal", 0)) + 2
	if o.t == "c_ayuntamiento" and o.nv >= 2:
		c["plano"] = o.nv - 1
	return c


func nivel_ayto() -> int:
	var n := 0
	for o in (obras if zona.is_empty() else st.obras):
		if o.t == "c_ayuntamiento":
			n = maxi(n, int(o.get("nv", 1)))
	return n


func nivel_max(o: Dictionary) -> int:
	# Nada pasa del nivel que permite el ayuntamiento.
	if o.t == "c_generador" or o.d.get("g", "") == "adorno" or o.d.has("suelo"):
		return 1
	return 6 if o.t == "c_ayuntamiento" else mini(6, 2 + nivel_ayto())


func mejorable():
	# La construccion que se tiene delante, si admite otro nivel.
	if modo != "base" or noche or obrando:
		return null
	var o = cerca()
	if o == null or not o.has("hpmax") or o.nv >= nivel_max(o):
		return null
	return o


func mejora(o = null) -> void:
	if o == null:
		o = mejorable()
	if o == null or o.nv >= nivel_max(o) or not puede(coste_nivel(o)):
		suena("fallo", -8)
		return
	paga(coste_nivel(o))
	_sube_obra(o)


func _sube_obra(o: Dictionary) -> void:
	var p: Vector2 = o.p
	var t: String = o.t
	var nv: int = o.nv + 1
	var g: float = o.giro
	var on: bool = o.on
	o.n.queue_free()
	obras.erase(o)
	tapan = tapan.filter(func(e): return e.p != p)
	var n2 := nueva_obra(t, p, g, -1.0, on, nv, int(o.id))
	n2.alm = o.alm
	_brota(n2)
	if elegida == o:
		elegida = n2
	st.nv2 = 1
	xp(20.0 * nv)
	suena("construir", -2)
	aviso("mejora")
	red()
	guardar()
	mision()


func nueva_obra(t: String, p: Vector2, giro: float, hp := -1.0, on := true, nv := 1, id := 0) -> Dictionary:
	var d: Dictionary = D.obras.get(t, {"n": "Generador", "kw": 0, "hp": 300, "r": 1.1, "alto": 1.9})
	var o := pieza(t, float(d.alto) * (1.0 + 0.07 * (nv - 1)), 0.5)
	o.nv = nv
	o.t = t
	if id <= 0:
		st.oid = int(st.get("oid", 0)) + 1
		id = int(st.oid)
	o.id = id
	st.oid = maxi(int(st.get("oid", 0)), id)
	o.alm = 0
	o.av = 0.0
	o.arde = 0.0
	o.p = p
	o.giro = giro
	o.hpmax = float(d.hp) * (1.25 if pk("villa1") and t != "c_generador" else 1.0) * (1.0 + 0.6 * (nv - 1))
	o.hp = o.hpmax if hp < 0.0 else hp
	o.on = on
	o.luzok = false
	o.con = false
	o.cd = 0.0
	o.d = d
	o.golpe = 0.0
	pon(o, p, giro)
	var color := {"c_foco": Color("#ffd27a"), "c_generador": Color("#ff9a3c"), "c_torreta": Color("#6fd6ff"), "c_huerto": Color("#c66bff"), "c_enfermeria": Color("#b8ffd8"),
		"c_forja": Color("#ff7a2a"), "c_cabana": Color("#ffb75c"), "c_comercio": Color("#ffc46b"), "c_taller": Color("#ffc46b"), "c_farolillo": Color("#ffa94a"), "c_mesa_plano": Color("#9fd0ff"), "c_reactor": Color("#a6e84a"), "c_noria": Color("#ffc46b"), "c_fundicion": Color("#ff7a2a"), "c_taberna": Color("#ffb75c"), "c_casona": Color("#ffb75c"), "c_ayuntamiento": Color("#ffd27a"), "c_tesla": Color("#6fd6ff"), "c_hoguera": Color("#ff8a3a"), "c_llamas": Color("#ff8a3a")}
	o.foco = null
	if color.has(t):
		var l := OmniLight3D.new()
		luces.append(l)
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


func _brota(o: Dictionary) -> void:
	# La obra sale del suelo a golpes, con polvo.
	o.n.scale = Vector3(1.15, 0.15, 1.15)
	var tw := create_tween()
	tw.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(o.n, "scale", Vector3.ONE, 0.55)
	temblor = maxf(temblor, 0.12)


func _ruina(r: Dictionary) -> void:
	var p := Vector2(r.x, r.y)
	var q := decora("c_ladrillos", p, 0.8, 0.0, float(r.g))
	sitios.append({"t": "ruina", "p": p, "r": 1.6, "s": 1.4, "hecho": false, "q": q, "ru": r})


func coste_ruina(r: Dictionary) -> Dictionary:
	var f := maxf(0.1, float(pueblo.modo().rehacer)) * pow(1.5, int(r.nv) - 1)
	var c := {}
	for k in D.obras[r.t].c:
		c[k] = maxi(1, int(ceil(float(D.obras[r.t].c[k]) * f)))
	return c


func rehace(s: Dictionary) -> bool:
	var c := coste_ruina(s.ru)
	if not puede(c):
		return false
	paga(c)
	s.hecho = true
	s.q.n.queue_free()
	st.ruinas.erase(s.ru)
	var nv := int(s.ru.nv)
	if pueblo.modo().id == "dificil":
		nv = maxi(1, nv - 1)
	_brota(nueva_obra(s.ru.t, s.p, float(s.ru.g), -1.0, true, nv, int(s.ru.get("id", 0))))
	suena("construir", -2)
	red()
	return true


func rehace_todo() -> void:
	for s in sitios.duplicate():
		if s.t == "ruina" and not s.hecho:
			rehace(s)
	guardar()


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
	tope = CAP_GEN + (2.0 if pk("luz1") else 0.0) + (5.0 if pk("luz5") else 0.0) + 5.0 * suma_nv("c_bateria") + 3.0 * suma_nv("c_molino") + 15.0 * suma_nv("c_reactor")
	var cola := []
	for o in obras:
		o.con = o.t == "c_generador"
		if o.con:
			cola.append(o)
	while not cola.is_empty():
		var a: Dictionary = cola.pop_front()
		for b in obras:
			if b.con or not (b.d.kw > 0 or b.t in ["c_poste", "c_bateria", "c_molino", "c_reactor", "c_cabana", "c_comercio", "c_taller", "c_farolillo", "c_mesa_plano"]):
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
	casa = {}
	guardada = {}
	modo = "zona"
	if not st.zonas.has(z.id):
		st.zonas[z.id] = true
		xp(30.0)
	st.semilla = int(st.semilla) + 1
	var r := RandomNumberGenerator.new()
	r.seed = hash(str(st.semilla) + str(z.id))
	suelo(z.suelo, LADO_ZONA, Color(0.9, 0.9, 0.9), int(z.get("via", 0)))
	var altos := {"c_casa": 6.5, "c_bloque": 8.5, "c_cabana": 3.6, "c_enfermeria": 2.8, "c_taller": 3.6, "c_torre_alta": 11.0, "c_noria": 8.0, "c_comercio": 2.8, "c_forja": 2.8,
		"c_coche": 1.6, "c_contenedor": 1.5, "c_caja": 0.9, "c_farola": 3.6, "c_arbol": 4.6, "c_furgon": 2.3, "c_bateria": 1.2, "c_deposito": 3.0, "c_surtidor": 1.9, "c_pino": 5.6, "c_roca": 2.4, "c_mina": 4.4, "c_vagoneta": 1.4, "c_tanque": 2.5, "c_maquina": 2.2, "c_bidon": 1.2, "c_torre_nuclear": 11.0, "c_reactor": 3.6, "c_farolillo": 1.7, "c_huerto": 1.2, "c_autobus": 2.9, "c_camion": 2.6, "c_tienda": 1.9, "c_iglesia": 7.5, "c_ayuntamiento": 9.0, "c_columpio": 2.3, "c_nido": 2.0, "c_caja_fuerte": 1.3, "c_hoguera": 0.8, "c_barca": 0.9, "c_pozo": 2.3}
	var radios := {"c_casa": 2.6, "c_bloque": 2.8, "c_cabana": 1.8, "c_enfermeria": 1.6, "c_taller": 1.8, "c_torre_alta": 1.4, "c_noria": 2.4, "c_comercio": 1.7, "c_forja": 1.4,
		"c_coche": 1.2, "c_contenedor": 0.9, "c_caja": 0.5, "c_farola": 0.25, "c_arbol": 0.45, "c_furgon": 1.4, "c_bateria": 0.7, "c_deposito": 1.0, "c_surtidor": 0.6, "c_pino": 0.45, "c_roca": 1.3, "c_mina": 2.6, "c_vagoneta": 0.9, "c_tanque": 0.8, "c_maquina": 1.1, "c_bidon": 0.5, "c_torre_nuclear": 3.6, "c_reactor": 1.8, "c_farolillo": 0.3, "c_huerto": 1.0, "c_autobus": 2.2, "c_camion": 1.9, "c_tienda": 1.4, "c_iglesia": 3.2, "c_ayuntamiento": 3.4, "c_columpio": 1.5, "c_nido": 1.2, "c_caja_fuerte": 0.7, "c_hoguera": 0.6, "c_barca": 1.3, "c_pozo": 1.1}
	for k in RECURSOS:
		altos[k] = RECURSOS[k].al
		radios[k] = maxf(0.4, RECURSOS[k].r)
	var puestos: Array = []
	var pon_uno := func(id: String, sep: float) -> void:
		for intento in 30:
			var p := Vector2(r.randf_range(-LADO_ZONA + 3, LADO_ZONA - 3), r.randf_range(-LADO_ZONA + 3, LADO_ZONA - 9))
			var libre := p.distance_to(Vector2(0, LADO_ZONA - 3)) > 5.0
			if int(z.get("via", 0)) == 2 and absf(p.x - sin(p.y * 0.24) * 3.0) < 1.6 + radios[id]:
				libre = false
			if int(z.get("via", 0)) == 1 and id != "c_coche" and id != "c_furgon" and minf(absf(fposmod(p.x + 15.0, 30.0) - 15.0), absf(fposmod(p.y + 19.0, 30.0) - 15.0)) < 3.4:
				libre = false
			for q in puestos:
				if q.p.distance_to(p) < q.r + radios[id] + sep:
					libre = false
					break
			if not libre:
				continue
			if RECURSOS.has(id):
				recurso(id, p, r.randf() * TAU)
			else:
				decora(id, p, altos[id], radios[id], PI / 2.0 * (r.randi() % 4) + r.randf_range(-0.15, 0.15))
			puestos.append({"p": p, "r": radios[id]})
			if id != "c_farola":
				if RECURSOS.has(id):
					return
				var abre: bool = id in ["c_casa", "c_bloque", "c_cabana", "c_mina", "c_enfermeria"] and sitios.filter(func(q): return q.t == "entrar").size() < 10
				sitios.append({"t": "entrar" if abre else "botin", "id": id, "p": p, "r": radios[id] + 1.1, "s": 0.8 if id == "c_arbol" else (2.2 if radios[id] > 1.5 else 1.3), "hecho": false})
			return
	if z.has("pueblo"):
		_montar_pueblo(z, r, puestos, altos, radios)
		return
	if int(z.get("via", 0)) == 1:
		_manzanas(z, r, puestos, altos, radios)
	else:
		for i in 15:
			pon_uno.call(z.casas[r.randi() % z.casas.size()], 1.6)
	# Sitios con historia: campamentos, nidos, cajas fuertes, vehiculos grandes.
	for k in z.get("raros", []):
		_lugar(k, r, puestos, pon_uno)
	for i in 54:
		pon_uno.call(z.cosas[r.randi() % z.cosas.size()], 0.6)
	for i in int(z.get("n_rec", 60)):
		pon_uno.call(z.recursos[r.randi() % z.recursos.size()], 0.5)
	# Trastos pequenos que no se registran: dan vida y no estorban.
	for i in 60:
		var q := Vector2(r.randf_range(-LADO_ZONA, LADO_ZONA), r.randf_range(-LADO_ZONA, LADO_ZONA))
		var cual: Array = [["c_caja", 0.7], ["c_basura", 0.8], ["c_ladrillos", 0.6], ["c_basura", 0.9], ["c_caja", 0.5]][r.randi() % 5] if int(z.get("via", 0)) == 1 else [["c_tocon", 0.6], ["c_arbol", 1.8], ["c_pino", 2.2], ["c_huesos", 0.6], ["c_piedritas", 0.5]][r.randi() % 5]
		var tapa := false
		for w in puestos:
			tapa = tapa or w.p.distance_to(q) < w.r + 0.5
		if not tapa and q.distance_to(Vector2(0, LADO_ZONA - 3)) > 3.0:
			var qd := decora(cual[0], q, cual[1], 0.0, r.randf() * TAU)
			if cual[0] == "c_caja":
				qd.n.rotation.z = r.randf_range(-0.3, 0.3)
	for i in 64:
		var a := TAU * i / 64.0
		var fo: Array = z.get("fondo", ["c_arbol", "c_casa", "c_arbol", "c_bloque"])
		decora(fo[i % fo.size()], (Vector2(cos(a), sin(a)) * LADO_ZONA * 1.5).clamp(Vector2(-LADO_ZONA - 4, -LADO_ZONA - 4), Vector2(LADO_ZONA + 4, LADO_ZONA + 4)) + Vector2(r.randf_range(-1.5, 1.5), r.randf_range(-1.5, 1.5)), 6.0, 0.0, r.randf() * TAU)
	# La salida se ve: dos focos encendidos y un charco de luz.
	sitios.append({"t": "salida", "p": Vector2(0, LADO_ZONA - 3), "r": 3.2, "s": 0.0, "hecho": false})
	for x in [-2.6, 2.6]:
		decora("c_foco", Vector2(x, LADO_ZONA - 2.0), 2.6, 0.4, PI)
	var fl := OmniLight3D.new()
	luces.append(fl)
	fl.light_color = Color("#ffd27a")
	fl.light_energy = 5.0
	fl.omni_range = 7.0
	fl.position = Vector3(0, 2.6, LADO_ZONA - 3)
	mundo.add_child(fl)
	if st.perdida.get("zona", "") == z.id:
		var q := decora("c_caja", Vector2(2.5, LADO_ZONA - 7), 0.9, 0.0)
		sitios.append({"t": "mochila", "p": Vector2(2.5, LADO_ZONA - 7), "r": 1.6, "s": 0.8, "hecho": false, "q": q})
	if r.randf() < (0.9 if z.id == "hospital" else 0.5) and st.gente.size() < tiene_plazas():
		var p2 := Vector2(r.randf_range(-30, 30), r.randf_range(-36, -4))
		var cara: String = ["h_ingeniera", "h_viejo", "h_guardia"][st.gente.size() % 3]
		var h := pieza(cara, 1.75, 0.5)
		pon(h, p2)
		anima(h, "quieto")
		sitios.append({"t": "rescate", "p": p2, "r": 1.9, "s": 2.0, "hecho": false, "q": h})
	for i in 15 + mini(st.dia, 12):
		var p3 := Vector2(r.randf_range(-40, 40), r.randf_range(-40, 24))
		nuevo_bicho(z.bichos[r.randi() % z.bichos.size()], p3, true)
	siembra(LADO_ZONA, z.get("flora", ["d_hierba", "d_papeles", "d_piedras", "d_ladrillos"]), 330, r.seed)
	for k in z.get("caza", []):
		nuevo_bicho(k, Vector2(r.randf_range(-36, 36), r.randf_range(-38, 26)))
	cambia_clima()
	if z.has("jefe") and int(st.bajas.get(z.jefe, 0)) == 0:
		nuevo_bicho(z.jefe, Vector2(0, -30), true)
	if z.has("lobo") and st.lobo.is_empty():
		var pl := Vector2(r.randf_range(-26, 26), r.randf_range(-34, -14))
		var lq := pieza("b_lobo_montura", 1.5, 0.5)
		pon(lq, pl)
		sitios.append({"t": "lobo", "p": pl, "r": 2.0, "s": 2.0, "hecho": false, "q": lq})
	haz_jugador(Vector2(0, LADO_ZONA - 6.5))
	_trae_amigos()
	foto_mapa()
	radio(str(z.id))
	rastro("jugando en " + str(z.n))
	aviso(z.n)
	pista("noche")


func _manzanas(z: Dictionary, r: RandomNumberGenerator, puestos: Array, altos: Dictionary, radios: Dictionary) -> void:
	# Dos calles en cruz con los edificios alineados y mirando a la acera.
	var huecos := []
	for x in [-39.6, -20.4, -9.6, 9.6, 20.4, 39.6]:
		for y in [-43.0, -24.6, -13.0, 5.4, 16.6, 35.2]:
			# Cada casa mira a su calle mas cercana.
			huecos.append([x, y, 0 if y in [-43.0, -13.0, 16.6] else (1 if x in [-39.6, -9.6, 20.4] else -1)])
	for h in huecos:
		if r.randf() < 0.22:
			# Solar vacio: un trozo de verde o un vehiculo abandonado.
			recurso(z.recursos[r.randi() % z.recursos.size()], Vector2(h[0], h[1]), r.randf() * TAU)
			continue
		var id: String = z.casas[r.randi() % z.casas.size()]
		var p := Vector2(h[0], h[1]) + Vector2(r.randf_range(-0.4, 0.4), r.randf_range(-0.4, 0.4))
		decora(id, p, altos[id], radios[id], PI / 2.0 * h[2] + r.randf_range(-0.05, 0.05))
		puestos.append({"p": p, "r": radios[id]})
		var abre: bool = id in ["c_casa", "c_bloque", "c_cabana", "c_mina", "c_enfermeria"] and (r.randf() < 0.5 or sitios.filter(func(q): return q.t == "entrar").size() < 4)
		sitios.append({"t": "entrar" if abre else "botin", "id": id, "p": p, "r": radios[id] + 1.1, "s": 2.2, "hecho": false})
	var k := 0
	var faros := []
	for x in [-30.0, 0.0, 30.0]:
		for y in [-27.0, -13.0, 3.0, 17.0, 33.0]:
			faros.append([x + (4.3 if int(y) % 4 == 1 else -4.3), y])
	for f in faros:
		var q := Vector2(f[0], f[1])
		decora("c_farola", q, 3.8, 0.25, PI / 2.0 if q.x < 0.0 else -PI / 2.0)
		puestos.append({"p": q, "r": 0.4})
		k += 1
		if k % 3 == 1:
			# Alguna farola aguanta encendida: se ve de lejos y da un respiro.
			var l := OmniLight3D.new()
			luces.append(l)
			l.light_color = Color("#ffd27a")
			l.light_energy = 2.4
			l.omni_range = 6.0
			l.position = Vector3(q.x, 3.4, q.y)
			mundo.add_child(l)


# Lo que da la tierra. t: como se saca; n: golpes; da: por golpe; sale: con que herramienta cunde el doble.
const RECURSOS := {
	"c_arbol": {"t": "talar", "al": 4.8, "r": 0.45, "n": 4, "da": {"madera": 2}, "con": "a_hacha"},
	"c_pino": {"t": "talar", "al": 5.6, "r": 0.45, "n": 4, "da": {"madera": 2}, "con": "a_hacha"},
	"c_sauce": {"t": "talar", "al": 4.4, "r": 0.5, "n": 4, "da": {"madera": 2}, "con": "a_hacha"},
	"c_abedul": {"t": "talar", "al": 5.2, "r": 0.4, "n": 4, "da": {"madera": 2}, "con": "a_hacha"},
	"c_seco": {"t": "talar", "al": 4.0, "r": 0.4, "n": 2, "da": {"madera": 2}, "con": "a_hacha"},
	"c_manzano": {"t": "coger", "al": 3.4, "r": 0.5, "n": 1, "da": {"manzana": 4}, "luego": "c_arbol"},
	"c_tronco": {"t": "talar", "al": 1.0, "r": 0.8, "n": 2, "da": {"madera": 3}, "con": "a_hacha"},
	"c_mata": {"t": "coger", "al": 1.0, "r": 0.0, "n": 1, "da": {"fibra": 3}},
	"c_arbusto": {"t": "coger", "al": 0.95, "r": 0.5, "n": 1, "da": {"bayas": 4, "fibra": 1}},
	"c_setas": {"t": "coger", "al": 0.7, "r": 0.0, "n": 1, "da": {"seta": 2}},
	"c_piedra": {"t": "picar", "al": 1.1, "r": 0.7, "n": 3, "da": {"piedra": 2}, "con": "a_pico"},
	"c_roca": {"t": "picar", "al": 2.2, "r": 1.1, "n": 5, "da": {"piedra": 2}, "con": "a_pico"},
	"c_hierro": {"t": "picar", "al": 1.4, "r": 0.8, "n": 4, "da": {"hierro": 1, "cobre": 1}, "con": "a_pico"},
	"c_cristales": {"t": "picar", "al": 1.3, "r": 0.6, "n": 2, "da": {"cristal": 1}, "con": "a_pico"}}


func recurso(id: String, p: Vector2, giro := 0.0, ind := -1) -> void:
	var d: Dictionary = RECURSOS[id]
	var q := decora(id, p, d.al * (0.88 + 0.24 * absf(sin(p.x * 3.1 + p.y))), d.r, giro)
	sitios.append({"t": d.t, "id": id, "p": p, "r": d.r + 0.95, "s": 0.35 if d.t == "coger" else 0.55, "hecho": false, "n": int(d.n), "q": q, "ind": ind, "rec": d})


func _golpea_recurso(s: Dictionary) -> void:
	# Un golpe: suelta algo, tiembla y, al ultimo, se cae o desaparece.
	var d: Dictionary = s.rec
	var doble: bool = st.arma == d.get("con", "-") or (d.get("con", "") == "a_hacha" and st.arma == "a_motosierra")
	for k in d.da:
		gana(k, int(d.da[k]) * (2 if doble else 1))
	if d.has("con") and doble:
		gasta_arma()
	suena({"talar": "golpe", "picar": "golpe"}.get(d.t, "saquear"), -7, {"talar": 0.8, "picar": 1.5}.get(d.t, 1.3))
	s.n = int(s.n) - 1
	var n: Node3D = s.q.n
	if int(s.n) > 0:
		temblor = maxf(temblor, 0.08)
		var tw := create_tween()
		tw.tween_property(n, "rotation:z", 0.09, 0.05)
		tw.tween_property(n, "rotation:z", -0.06, 0.07)
		tw.tween_property(n, "rotation:z", 0.0, 0.08)
		return
	s.hecho = true
	xp(3.0)
	st.recogido = int(st.get("recogido", 0)) + 1
	if int(s.ind) >= 0:
		if not st.has("tala"):
			st.tala = []
			st.tala_dia = int(st.dia)
		st.tala.append(int(s.ind))
	estorbos = estorbos.filter(func(e): return e.get("n") != n)
	tapan = tapan.filter(func(e): return e.p != s.p)
	var tf := create_tween()
	if d.has("luego"):
		# El frutal se queda pelado, pero sigue dando lena.
		n.queue_free()
		tf.kill()
		recurso(d.luego, s.p, 0.3, int(s.ind))
	elif d.al > 3.0:
		var lado := signf(s.p.x - jug.p.x + 0.01)
		tf.set_ease(Tween.EASE_IN).set_trans(Tween.TRANS_QUAD)
		tf.tween_property(n, "rotation:z", -lado * 1.5, 0.7)
		tf.tween_callback(func(): suena("construir", -3, 0.6); temblor = maxf(temblor, 0.25))
		tf.tween_property(n, "scale", Vector3.ONE * 0.01, 0.35).set_delay(0.35)
		tf.tween_callback(n.queue_free)
		decora("c_tocon", s.p, 0.55, 0.0, 0.5)
	else:
		tf.tween_property(n, "scale", Vector3.ONE * 0.01, 0.18)
		tf.tween_callback(n.queue_free)
	mision()


func _lugar(k: String, r: RandomNumberGenerator, puestos: Array, pon_uno: Callable) -> void:
	# Busca un claro y monta ahi una escena entera, no un objeto suelto.
	var p := Vector2.ZERO
	var ok := false
	for i in 60:
		p = Vector2(r.randf_range(-LADO_ZONA + 7, LADO_ZONA - 7), r.randf_range(-LADO_ZONA + 7, LADO_ZONA - 14))
		ok = puestos.all(func(q): return q.p.distance_to(p) > q.r + 4.2)
		if int(zona.get("via", 0)) == 1:
			ok = ok and minf(absf(fposmod(p.x + 15.0, 30.0) - 15.0), absf(fposmod(p.y + 19.0, 30.0) - 15.0)) > 5.5 or (k in ["autobus", "camion"] and i > 40)
		if ok:
			break
	if not ok:
		return
	puestos.append({"p": p, "r": 3.6})
	var cosa := func(id: String, o: Vector2, al: float, ra: float, g: float, t := "", s := 1.3) -> Dictionary:
		var q := decora(id, p + o, al, ra, g)
		if t != "":
			sitios.append({"t": t, "id": id, "p": p + o, "r": ra + 1.1, "s": s, "hecho": false, "q": q})
		return q
	match k:
		"campamento":
			cosa.call("c_hoguera", Vector2.ZERO, 0.8, 0.5, 0.0)
			cosa.call("c_tienda", Vector2(-2.4, -1.2), 1.9, 1.3, 0.7, "botin")
			cosa.call("c_tienda", Vector2(2.3, -1.6), 1.9, 1.3, -0.6, "botin")
			cosa.call("c_tronco", Vector2(0.2, 1.9), 0.8, 0.6, 0.0)
			cosa.call("c_caja", Vector2(-1.2, 1.4), 0.8, 0.4, 0.3, "botin")
			nuevo_bicho(zona.bichos[0], p + Vector2(1.0, 0.9), true)
			nuevo_bicho(zona.bichos[-1], p + Vector2(-1.0, -2.6), true)
		"nido":
			cosa.call("c_nido", Vector2.ZERO, 2.0, 1.2, r.randf() * TAU, "nido", 2.4)
			for i in 4:
				nuevo_bicho(zona.bichos[r.randi() % zona.bichos.size()], p + Vector2.from_angle(i * 1.57) * 2.6, true)
		"caja_fuerte":
			cosa.call("c_caja_fuerte", Vector2.ZERO, 1.3, 0.7, r.randf_range(-0.4, 0.4), "fuerte", 4.5)
			cosa.call("c_huesos", Vector2(1.3, 0.8), 0.6, 0.0, 1.0)
			nuevo_bicho(zona.bichos[r.randi() % zona.bichos.size()], p + Vector2(-1.9, 0.9), true)
		"autobus":
			cosa.call("c_autobus", Vector2.ZERO, 2.9, 2.2, r.randf() * TAU, "botin", 2.4)
			nuevo_bicho(zona.bichos[0], p + Vector2(0, 3.1), true)
		"camion":
			cosa.call("c_camion", Vector2.ZERO, 2.5, 1.9, r.randf() * TAU, "botin", 2.4)
			cosa.call("c_caja", Vector2(2.6, 0.9), 0.9, 0.5, 0.5, "botin")
			cosa.call("c_caja", Vector2(2.0, 1.9), 0.8, 0.5, 1.5, "botin")
		"iglesia":
			cosa.call("c_iglesia", Vector2.ZERO, 7.5, 3.0, 0.0, "entrar")
			for i in 6:
				cosa.call("c_tumba", Vector2(-3.4 + 1.35 * i, 3.9 + 0.5 * (i % 2)), 1.0, 0.3, r.randf_range(-0.3, 0.3))
		"ayuntamiento":
			cosa.call("c_ayuntamiento", Vector2(0, -0.6), 9.0, 3.4, 0.0, "entrar")
			cosa.call("c_farola", Vector2(-3.6, 3.0), 3.6, 0.3, 0.0)
			cosa.call("c_farola", Vector2(3.6, 3.0), 3.6, 0.3, 0.0)
		"parque":
			cosa.call("c_columpio", Vector2.ZERO, 2.3, 1.4, 0.3)
			cosa.call("c_basura", Vector2(2.2, 1.0), 0.8, 0.4, 0.0, "botin")
			recurso("c_manzano", p + Vector2(-3.0, -1.4))
			recurso("c_arbusto", p + Vector2(2.9, -1.8))
			nuevo_bicho("b_gallina", p + Vector2(0.4, 2.4))
		"huerta":
			for i in 5:
				recurso("c_manzano", p + Vector2(-3.2 + 1.9 * (i % 3) * 1.6, -1.7 + 3.4 * (i / 3)))
			cosa.call("c_calabaza", Vector2(0.4, 0.0), 0.7, 0.4, 0.3, "botin")


func _montar_pueblo(z: Dictionary, r: RandomNumberGenerator, puestos: Array, altos: Dictionary, radios: Dictionary) -> void:
	# Villa Candil: plaza con luces, casas alrededor y gente que no muerde.
	var luz := func(p: Vector2, e: float, al: float) -> void:
		var l := OmniLight3D.new()
		luces.append(l)
		l.light_color = Color("#ffb75c")
		l.light_energy = e
		l.omni_range = al
		l.position = Vector3(p.x, 2.4, p.y)
		mundo.add_child(l)
	decora("c_estatua", Vector2(0, -2), 3.0, 1.3)
	for i in 9:
		var a := PI + PI * i / 8.0
		var id: String = ["c_cabana", "c_casa", "c_cabana"][i % 3]
		decora(id, Vector2(cos(a) * 15.0, sin(a) * 13.0 + 1.0), altos[id], radios[id], -a + PI / 2.0)
	for x in [[-12, 9], [12, 9], [-16, 3], [16, 3]]:
		decora("c_huerto", Vector2(x[0], x[1]), 1.2, 1.0, r.randf())
	for i in 8:
		var a2 := TAU * i / 8.0 + 0.2
		var p := Vector2(cos(a2), sin(a2)) * 7.5 + Vector2(0, -1)
		decora("c_farolillo", p, 1.8, 0.3)
		if i % 2 == 0:
			luz.call(p, 2.6, 7.0)
	for i in 30:
		var b := PI * 1.06 * i / 29.0 + PI * 0.97
		decora("c_empalizada", Vector2(cos(b), sin(b)) * 22.0, 1.6, 1.0, -b + PI / 2.0)
	decora("c_comercio", Vector2(-7, -5), 2.8, 1.7, 0.5)
	luz.call(Vector2(-6, -3), 3.0, 6.0)
	var t := pieza("h_tendera", 1.75, 0.5)
	pon(t, Vector2(-6.0, -2.9), 0.4)
	anima(t, "quieto")
	sitios.append({"t": "tienda", "p": Vector2(-6.0, -2.9), "r": 2.0, "s": 0.2, "hecho": false})
	var v := pieza("h_viejo", 1.75, 0.5)
	pon(v, Vector2(5.5, -3.5), -0.5)
	anima(v, "quieto")
	sitios.append({"t": "encargo", "p": Vector2(5.5, -3.5), "r": 2.0, "s": 0.2, "hecho": false})
	if int(st.villa_dia) != int(st.dia):
		var h := pieza(["h_guardia", "h_ingeniera"][int(st.dia) % 2], 1.75, 0.5)
		pon(h, Vector2(1.0, 4.0), 0.0)
		anima(h, "quieto")
		sitios.append({"t": "recluta", "p": Vector2(1.0, 4.0), "r": 1.9, "s": 1.0, "hecho": false, "q": h})
	# Alrededores de la villa: huertos, pozo y campo para recolectar.
	decora("c_pozo", Vector2(-3.5, 9.5), 2.4, 1.0, 0.4)
	decora("c_iglesia", Vector2(0, -31), 8.0, 3.2, 0.0)
	var r3 := RandomNumberGenerator.new()
	r3.seed = int(st.dia) + 400
	for i in 70:
		var q := Vector2(r3.randf_range(-41, 41), r3.randf_range(-41, 40))
		var li := q.length() > 25.0 and absf(q.x - sin(q.y * 0.24) * 3.0) > 2.6
		for e in estorbos:
			li = li and e.p.distance_to(q) > e.r + 1.2
		if li:
			recurso(z.recursos[r3.randi() % z.recursos.size()], q, r3.randf() * TAU)
	for k in z.get("caza", []):
		nuevo_bicho(k, Vector2(r3.randf_range(-36, 36), r3.randf_range(-36, 36)))
	siembra(LADO_ZONA, z.flora, 300, 5)
	cambia_clima()
	sitios.append({"t": "salida", "p": Vector2(0, LADO_ZONA - 3), "r": 3.2, "s": 0.0, "hecho": false})
	luz.call(Vector2(0, LADO_ZONA - 3), 5.0, 7.0)
	haz_jugador(Vector2(0, LADO_ZONA - 6.5))
	_trae_amigos()
	foto_mapa()
	aviso(z.n)
	pista("dia")
	radio("villa")
	mision()


# ---------------------------------------------------------------- interiores

func _caja_muro(a: Vector2, b: Vector2, al: float, mat: Material) -> void:
	var g := 0.14
	var q := Rect2(a, b - a).abs().grow(g)
	muros.append(q)
	var m := BoxMesh.new()
	m.size = Vector3(q.size.x, al, q.size.y)
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.material_override = mat
	mi.position = Vector3(q.get_center().x, al / 2.0, q.get_center().y)
	mundo.add_child(mi)


func hacer_casa(tipo: String, nx: int, ny: int, semilla: int) -> void:
	# Cuartos en rejilla unidos por puertas: siempre se puede llegar a todos.
	var d: Dictionary = D.dentro[tipo]
	var r := RandomNumberGenerator.new()
	r.seed = semilla
	var an := 7.0
	var la := 6.0
	casa = {"tipo": tipo, "nx": nx, "ny": ny, "an": an, "la": la, "puertas": {}, "lim": Rect2(0, 0, nx * an, ny * la)}
	var su := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = casa.lim.size
	su.mesh = pm
	var ms := ShaderMaterial.new()
	ms.shader = load("res://suelo.gdshader")
	for k in ["uno", "dos"]:
		ms.set_shader_parameter(k, load("res://t/%s.jpg" % d.suelo))
	ms.set_shader_parameter("lado", 200.0)
	su.material_override = ms
	su.position = Vector3(casa.lim.size.x / 2.0, 0, casa.lim.size.y / 2.0)
	mundo.add_child(su)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://pared.gdshader")
	mat.set_shader_parameter("tex", load("res://t/%s.jpg" % ("t_roca" if tipo == "mina" else "t_pared")))
	mat.set_shader_parameter("tinte", Color(d.pared))
	# Arbol de puertas desde el cuarto de entrada.
	var ent := (ny - 1) * nx + nx / 2
	casa.entrada = ent
	var vistos := [ent]
	var union_ := func(a: int, b: int) -> void:
		casa.puertas[Vector2i(mini(a, b), maxi(a, b))] = true
	while vistos.size() < nx * ny:
		var a: int = vistos[r.randi() % vistos.size()]
		var v := _vecinos(a).filter(func(q): return not q in vistos)
		if v.is_empty():
			continue
		var b: int = v[r.randi() % v.size()]
		union_.call(a, b)
		vistos.append(b)
	casa.fondo = vistos[-1]
	for a in nx * ny:
		for b in _vecinos(a):
			if b > a and r.randf() < 0.22:
				union_.call(a, b)
	var AL := 1.75
	for i in nx * ny:
		var o := Vector2((i % nx) * an, (i / nx) * la)
		# Pared de arriba y de la izquierda de cada cuarto; las de fuera, aparte.
		if i >= nx:
			var c: bool = casa.puertas.has(Vector2i(i - nx, i))
			if c:
				_caja_muro(o, o + Vector2(an / 2.0 - 0.95, 0), AL, mat)
				_caja_muro(o + Vector2(an / 2.0 + 0.95, 0), o + Vector2(an, 0), AL, mat)
			else:
				_caja_muro(o, o + Vector2(an, 0), AL, mat)
		if i % nx > 0:
			if casa.puertas.has(Vector2i(i - 1, i)):
				_caja_muro(o, o + Vector2(0, la / 2.0 - 0.95), AL, mat)
				_caja_muro(o + Vector2(0, la / 2.0 + 0.95), o + Vector2(0, la), AL, mat)
			else:
				_caja_muro(o, o + Vector2(0, la), AL, mat)
	var L: Vector2 = casa.lim.size
	_caja_muro(Vector2.ZERO, Vector2(L.x, 0), 2.6, mat)
	_caja_muro(Vector2.ZERO, Vector2(0, L.y), 2.2, mat)
	_caja_muro(Vector2(L.x, 0), L, 2.2, mat)
	var ex: float = (ent % nx + 0.5) * an
	_caja_muro(Vector2(0, L.y), Vector2(ex - 1.0, L.y), 0.5, mat)
	_caja_muro(Vector2(ex + 1.0, L.y), L, 0.5, mat)
	casa.salida = Vector2(ex, L.y - 0.5)


func _vecinos(a: int) -> Array:
	var v := []
	if a % int(casa.nx) > 0:
		v.append(a - 1)
	if a % int(casa.nx) < int(casa.nx) - 1:
		v.append(a + 1)
	if a >= int(casa.nx):
		v.append(a - int(casa.nx))
	if a < int(casa.nx) * (int(casa.ny) - 1):
		v.append(a + int(casa.nx))
	return v


func cuarto(p: Vector2) -> int:
	return clampi(int(p.x / casa.an), 0, casa.nx - 1) + clampi(int(p.y / casa.la), 0, casa.ny - 1) * int(casa.nx)


func centro(c: int) -> Vector2:
	return Vector2((c % int(casa.nx) + 0.5) * casa.an, (c / int(casa.nx) + 0.5) * casa.la)


func rumbo(de: Vector2, a: Vector2) -> Vector2:
	# Dentro de las casas se busca camino de verdad entre paredes y muebles.
	if casa.is_empty() or de.distance_to(a) < 0.6:
		return a
	if not casa.has("red"):
		_red_casa()
	var g: AStarGrid2D = casa.red
	var c := func(p: Vector2) -> Vector2i:
		return Vector2i((p / 0.35).floor()).clamp(Vector2i.ZERO, g.region.size - Vector2i.ONE)
	var ini: Vector2i = c.call(de)
	if g.is_point_solid(ini):
		# Pegado a un mueble: se sale por la casilla libre mas cercana que acerque a la meta.
		var mejor := 1e9
		var sal := ini
		for x in range(-2, 3):
			for y in range(-2, 3):
				var q := ini + Vector2i(x, y)
				if g.region.has_point(q) and not g.is_point_solid(q):
					var co := g.get_point_position(q)
					var v := co.distance_to(de) * 3.0 + co.distance_to(a)
					if v < mejor:
						mejor = v
						sal = q
		ini = sal
	var ca := g.get_point_path(ini, c.call(a), true)
	if ca.size() > 0 and ca[0].distance_to(de) > 0.3 and g.is_point_solid(c.call(de)):
		return de + (ca[0] - de).normalized() * 0.7
	for q in ca:
		if q.distance_to(de) > 0.6:
			return q
	return a


func _red_casa() -> void:
	var g := AStarGrid2D.new()
	g.region = Rect2i(Vector2i.ZERO, Vector2i((casa.lim.size / 0.35).ceil()))
	g.cell_size = Vector2(0.35, 0.35)
	g.offset = Vector2(0.175, 0.175)
	g.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	g.update()
	for x in g.region.size.x:
		for y in g.region.size.y:
			var p := (Vector2(x, y) + Vector2(0.5, 0.5)) * 0.35
			var tapa := false
			for q in muros:
				tapa = tapa or q.grow(0.26).has_point(p)
			for e in estorbos:
				tapa = tapa or e.p.distance_to(p) < e.r + 0.24
			g.set_point_solid(Vector2i(x, y), tapa)
	casa.red = g


func mueble(id: String, p: Vector2, giro: float, botin := {}) -> Dictionary:
	var al: float = {"c_mesa": 1.0, "c_silla": 1.05, "c_cama": 1.0, "c_armario": 2.0, "c_nevera": 1.8, "c_sofa": 1.0, "c_estante": 1.9, "c_camilla": 1.1, "c_vagoneta": 1.3, "c_roca": 1.5, "c_caja": 0.8, "c_tanque": 2.2, "c_maquina": 1.8, "c_bidon": 1.1, "c_cuadro": 1.8, "c_farolillo": 1.6, "c_reactor": 2.4, "c_cocina": 1.8, "c_mesa_plano": 1.2, "c_bateria": 1.0}.get(id, 1.0)
	var ra: float = {"c_mesa": 0.85, "c_silla": 0.35, "c_cama": 0.95, "c_armario": 0.6, "c_nevera": 0.5, "c_sofa": 0.85, "c_estante": 0.6, "c_camilla": 0.8, "c_vagoneta": 0.8, "c_roca": 0.8, "c_tanque": 0.6, "c_maquina": 0.8, "c_bidon": 0.4, "c_cuadro": 0.5, "c_farolillo": 0.25, "c_reactor": 1.1, "c_cocina": 0.7, "c_mesa_plano": 0.7, "c_bateria": 0.6}.get(id, 0.45)
	var q := decora(id, p, al, ra, giro)
	if not botin.is_empty():
		sitios.append({"t": "botin", "id": id, "p": p, "r": ra + 0.9, "s": 1.0, "hecho": false, "botin": botin})
	return q


func amuebla(o: Vector2, tema: Array, botin: Dictionary, r: RandomNumberGenerator, puerta: bool) -> void:
	# Cada cuarto tiene su tema. Los sitios van pegados a las paredes y dejan libres las puertas y el centro.
	var sitio := [Vector2(-2.6, -2.1), Vector2(2.6, -2.1), Vector2(-2.6, 1.7), Vector2(2.6, 1.7), Vector2(-1.55, -2.2), Vector2(1.55, -2.2)]
	for i in tema.size():
		var id: String = tema[i]
		if id == "" or i >= sitio.size() + 1:
			continue
		var p: Vector2 = o + (sitio[i] if i < sitio.size() else Vector2(0, -0.2))
		var giro: float = [0.0, 0.0, PI / 2.0, -PI / 2.0, 0.0, 0.0, 0.0][i]
		if puerta and i == 6:
			continue
		mueble(id, p, giro + r.randf_range(-0.08, 0.08), botin if r.randf() < 0.7 and not id in ["c_silla", "c_roca", "c_farolillo"] else {})
		var brilla: Dictionary = {"c_tanque": "#5dffb0", "c_vagoneta": "#5fe0e6", "c_bidon": "#b6ff4a", "c_reactor": "#a6e84a", "c_farolillo": "#ffb75c", "c_mesa": "#ffc67a", "c_maquina": "#7fd6ff"}
		if brilla.has(id) and i in [0, 1, 6]:
			var l := OmniLight3D.new()
			luces.append(l)
			l.light_color = Color(brilla[id])
			l.light_energy = 1.5
			l.omni_range = 4.2
			l.position = Vector3(p.x, 1.9, p.y)
			mundo.add_child(l)
	if zona.get("dentro", "") in ["casa", ""] and casa.tipo == "casa" or casa.tipo == "hospital":
		# Alfombra: un rectangulo de color con borde de tinta.
		for k in 2:
			var q := QuadMesh.new()
			q.size = Vector2(3.0, 2.0) - Vector2(0.14, 0.14) * k
			var m := StandardMaterial3D.new()
			m.albedo_color = Color("#0d0b0e") if k == 0 else Color(["#7d2f2a", "#2f5d5f", "#8a6a34", "#4a3a5e"][r.randi() % 4])
			m.roughness = 1.0
			var mi := MeshInstance3D.new()
			mi.mesh = q
			mi.material_override = m
			mi.rotation_degrees.x = -90
			mi.position = Vector3(o.x, 0.012 + 0.006 * k, o.y + 0.3)
			mundo.add_child(mi)


func entrar(s: Dictionary) -> void:
	rastro("entrando en %s de %s (preparando)" % [s.id, zona.n])
	s.hecho = true
	st.dentro = int(st.dentro) + 1
	xp(12.0)
	guardada = {"mundo": mundo, "bichos": bichos, "sitios": sitios, "estorbos": estorbos, "tapan": tapan, "lejanos": lejanos, "p": jug.p}
	mundo.visible = false
	mundo = Node3D.new()
	add_child(mundo)
	bichos = []
	sitios = []
	estorbos = []
	tapan = []
	lejanos = []
	marca = {}
	muros = []
	amigos = []
	numeros = []
	usando = null
	var tipo: String = zona.get("dentro", "casa")
	if s.id == "c_mina":
		tipo = "mina"
	elif s.id == "c_enfermeria":
		tipo = "hospital"
	var r := RandomNumberGenerator.new()
	r.seed = hash(str(st.semilla) + str(s.p))
	hacer_casa(tipo, 2 if s.id == "c_cabana" else 3, 2 if s.id in ["c_cabana", "c_casa"] else 3, r.seed)
	var d: Dictionary = D.dentro[tipo]
	var orden: Array = d.cuartos.duplicate()
	for c in int(casa.nx) * int(casa.ny):
		var o := centro(c)
		amuebla(o, orden[(c + r.seed % 7) % orden.size()], d.botin, r, c == casa.entrada)
		if c != casa.entrada and r.randf() < 0.72 + 0.06 * int(zona.dif):
			nuevo_bicho(zona.bichos[r.randi() % zona.bichos.size()], o, r.randf() < 0.7)
	# Lo bueno, siempre en el cuarto mas escondido.
	var pc := centro(casa.fondo)
	decora("c_caja", pc, 1.0, 0.5, 0.4)
	var lc := OmniLight3D.new()
	luces.append(lc)
	lc.light_color = Color("#ffb52e")
	lc.light_energy = 1.6
	lc.omni_range = 3.4
	lc.position = Vector3(pc.x, 1.5, pc.y)
	mundo.add_child(lc)
	sitios.append({"t": "cofre", "p": pc, "r": 1.5, "s": 1.8, "hecho": false})
	sitios.append({"t": "fuera", "p": casa.salida, "r": 1.1, "s": 0.0, "hecho": false})
	haz_jugador(casa.salida - Vector2(0, 1.2))
	mirar = Vector2(0, -1)
	_trae_amigos()
	guarda_vista()
	foto_mapa()
	suena("puerta", -4)
	rastro("dentro de %s en %s (primer dibujo)" % [s.id, zona.n])
	_rastro_luego("dentro de %s en %s" % [s.id, zona.n])
	mision()


func _rastro_luego(t: String) -> void:
	await get_tree().create_timer(1.5).timeout
	rastro(t)


func salir_casa() -> void:
	rastro("saliendo de una casa en %s" % zona.get("n", ""))
	mundo.queue_free()
	mundo = guardada.mundo
	mundo.visible = true
	bichos = guardada.bichos
	sitios = guardada.sitios
	estorbos = guardada.estorbos
	tapan = guardada.tapan
	lejanos = guardada.lejanos
	marca = {}
	muros = []
	amigos = []
	numeros = []
	casa = {}
	for c in mundo.get_children():
		if c.has_meta("jugador") or c.has_meta("amigo"):
			c.queue_free()
	haz_jugador(guardada.p)
	guardada = {}
	_trae_amigos()
	guarda_vista()
	foto_mapa()


func _cofre() -> void:
	gana("plano", 1 + int(rng.randf() < 0.35))
	gana("cristal" if int(zona.dif) >= 3 else "bateria", 1 + int(int(zona.dif) >= 3))
	if rng.randf() < 0.22 + 0.05 * int(zona.dif):
		# De vez en cuando, un arma con historia.
		var ks: Array = ["a_bate", "a_hacha", "a_escopeta"] + (["a_lanza", "a_ballesta"] if int(zona.dif) >= 3 else [])
		var id: String = ks[rng.randi() % ks.size()]
		var ra := 1 + int(rng.randf() < 0.35) + int(rng.randf() < 0.1)
		if not id in st.armas:
			st.armas.append(id)
			st.rareza[id] = ra
			st.gasto.erase(id)
		else:
			st.rareza[id] = maxi(ra, int(st.rareza.get(id, 0)))
			st.gasto.erase(id)
		equipa(id)
		aviso("arma:" + id)


# ---------------------------------------------------------------- la noche del apagon

func prologo() -> void:
	limpia()
	modo = "zona"
	zona = {"id": "prologo", "n": "Casa", "bichos": ["m_apagado"], "botin": {"lata": 1}, "cielo": "#20242c", "dif": 0}
	hacer_casa("casa", 3, 2, 9)
	# Casa fija: salon abajo en medio, cocina a la izquierda, trastero arriba a la derecha.
	casa.puertas = casa.puertas
	paso_p = 0
	var s := centro(casa.entrada)
	mueble("c_mesa", s + Vector2(0, -0.4), 0.0)
	mueble("c_silla", s + Vector2(-1.35, -0.4), PI / 2.0)
	mueble("c_silla", s + Vector2(1.35, -0.4), -PI / 2.0)
	mueble("c_sofa", s + Vector2(-2.3, 1.9), PI / 2.0)
	for c in int(casa.nx) * int(casa.ny):
		if c != casa.entrada and c != casa.fondo:
			var q := centro(c)
			mueble(["c_cama", "c_nevera", "c_armario", "c_estante"][c % 4], q + Vector2(-2.2, -1.9), 0.0)
			mueble(["c_armario", "c_estante", "c_cama", "c_sofa"][c % 4], q + Vector2(2.1, -1.8), 0.0)
	casa.cuadro = centro(casa.fondo) + Vector2(-2.1, -2.2)
	mueble("c_cuadro", casa.cuadro, 0.0)
	mueble("c_estante", centro(casa.fondo) + Vector2(2.4, -1.9), 0.0)
	var l := OmniLight3D.new()
	luces.append(l)
	l.light_color = Color("#ffc67a")
	l.light_energy = 5.5
	l.omni_range = 12.0
	l.position = Vector3(s.x, 3.2, s.y)
	mundo.add_child(l)
	casa.lampara = l
	casa.fam = []
	for x in [["h_clara", 1.7, Vector2(1.9, -0.9), -1.4], ["h_leo", 1.15, Vector2(-1.9, -0.9), 1.4]]:
		var h := pieza(x[0], x[1], 0.5)
		pon(h, s + x[2], x[3])
		anima(h, "quieto")
		casa.fam.append(h)
	haz_jugador(casa.salida - Vector2(0, 1.0))
	mirar = Vector2(0, -1)
	sitios.append({"t": "sentarse", "p": s + Vector2(0, 0.7), "r": 1.3, "s": 0.8, "hecho": false})
	guarda_vista()
	pista("dia")
	cuenta("cena", func() -> void: pass)


func cuenta(k: String, fin: Callable) -> void:
	# Vinetas a pantalla completa; se pasan tocando.
	escena = D.escenas[k].duplicate()
	escena_t = 0.0
	escena_fin = fin


func pasa_escena() -> void:
	if escena.is_empty():
		return
	escena.pop_front()
	escena_t = 0.0
	if escena.is_empty() and escena_fin.is_valid():
		var f := escena_fin
		escena_fin = Callable()
		f.call()


func di(t: Array) -> void:
	charla = t.duplicate()
	charla_t = 0.0


func sigue_prologo(dt: float) -> void:
	match paso_p:
		1:
			if charla.is_empty():
				# La lampara se muere a tirones.
				casa.t = float(casa.get("t", 0.0)) + dt
				casa.lampara.light_energy = 5.5 * float(rng.randf() > casa.t * 0.45)
				if casa.t > 2.0:
					casa.lampara.light_energy = 0.0
					paso_p = 2
					suena("plomos", 2)
					temblor = 0.4
					pista("noche")
					di(["Leo: ¡Papá, se ha ido! ¿Lo arreglas tú?", "Clara: Serán los plomos. Ve al cuadro, anda. Nosotros no nos movemos de aquí."])
					sitios.append({"t": "plomos_casa", "p": casa.cuadro, "r": 1.4, "s": 2.2, "hecho": false})
		3:
			casa.t = float(casa.get("t2", 0.0)) + dt
			casa.t2 = casa.t
			if casa.t2 > 0.9 and not casa.has("grito"):
				casa.grito = true
				casa.lampara.light_energy = 0.0
				suena("grito1", 0)
				temblor = 0.6
				for h in casa.fam:
					h.n.visible = false
				di(["Clara: ¡No abras la…!", "…", "¿Clara? ¿Leo?"])
				paso_p = 4
		4:
			if charla.is_empty() and cuarto(jug.p) == casa.entrada:
				paso_p = 5
				jug.v = Vector2.ZERO
				cuenta("vacio", func() -> void:
					nuevo_bicho("m_apagado", casa.salida - Vector2(0, 0.3))
					bichos[-1].hp = 40.0
					bichos[-1].hpmax = 40.0
					bichos[-1].v = 1.3
					suena("grito2", -2))
		5:
			if not bichos.is_empty() and bichos.all(func(b): return b.muere > 0.0):
				paso_p = 6
				sitios.append({"t": "botin", "id": "c_sofa", "p": centro(casa.entrada) + Vector2(-2.3, 1.9), "r": 1.8, "s": 1.0, "hecho": false, "botin": {"venda": 1}, "fijo": {"venda": 2, "lata": 2}})
				sitios.append({"t": "fuera", "p": casa.salida, "r": 1.1, "s": 0.0, "hecho": false})
				di(["Tenía tu cara de cansado y el pijama del vecino del tercero.", "Coge lo que puedas y sal a buscarlos."])


func acaba_prologo() -> void:
	paso_p = 7
	cuenta("despues", func() -> void:
		var b: Dictionary = st.bolsa
		st.bolsa = {}
		for k in b:
			st.caja[k] = int(st.caja.get(k, 0)) + int(b[k])
		st.vida = 100.0
		st.hora = 0.0
		empieza_base())


# ---------------------------------------------------------------- los que van contigo

func _trae_amigos() -> void:
	if modo != "zona" or paso_p >= 0:
		return
	var i := 0
	for n in st.van:
		for g in st.gente:
			if g.n == n and int(g.get("herido", 0)) < int(st.dia):
				_un_amigo(g, i)
				i += 1
	if not st.lobo.is_empty() and int(st.lobo.get("herido", 0)) < int(st.dia):
		_un_amigo(st.lobo, i)


func _un_amigo(g: Dictionary, i: int) -> void:
	var lobo: bool = g.has("lobo")
	var a := pieza("b_lobo_montura" if lobo else g.get("cara", "h_ingeniera"), 1.4 if lobo else 1.72, 0.6)
	a.g = g
	a.lobo = lobo
	a.p = jug.p + Vector2(-1.2 + 2.4 * (i % 2), 0.8 + 0.6 * (i / 2))
	if not casa.is_empty():
		a.p = jug.p + Vector2(-0.6 + 1.2 * (i % 2), 0.0)
	a.hpmax = 70.0 + 15.0 * int(g.get("nv", 1))
	a.hp = a.hpmax
	a.cd = 0.0
	a.golpe = 0.0
	a.i = i
	pon(a, a.p)
	a.n.set_meta("amigo", true)
	amigos.append(a)


func mover_amigos(dt: float) -> void:
	for a in amigos.duplicate():
		a.cd -= dt
		a.golpe = maxf(0.0, a.golpe - dt * 4.0)
		var lej: bool = not a.lobo and a.g.o == "guardia"
		var alc := 7.0 if lej else 1.7
		var presa = null
		var dm := 8.0
		for b in bichos:
			if b.muere <= 0.0 and not b.dormido and b.p.distance_to(a.p) < dm and (casa.is_empty() or cuarto(b.p) == cuarto(a.p)):
				dm = b.p.distance_to(a.p)
				presa = b
		var meta: Vector2 = jug.p - mirar * (1.5 + 0.5 * a.i) + mirar.orthogonal() * (0.9 if a.i % 2 == 0 else -0.9)
		if presa != null and jug.p.distance_to(a.p) < 9.0:
			meta = presa.p
			if dm - presa.r < alc:
				meta = a.p
				a.n.rotation.y = lerp_angle(a.n.rotation.y, atan2(presa.p.x - a.p.x, presa.p.y - a.p.y), dt * 10.0)
				if a.cd <= 0.0:
					a.cd = 1.2 if lej else 0.9
					anima(a, "dispara" if lej else "ataca", 1.4, true)
					var da := (13.0 if lej else 17.0) * (1.0 + 0.15 * (int(a.g.get("nv", 1)) - 1))
					if lej:
						chispa(a.p, presa.p, 1.2, Color("#ffc36b"))
						suena("disparo", -14, 1.3)
					else:
						suena("golpe", -10, 1.1)
					_dana(presa, da, (presa.p - a.p).normalized() * 3.0, true)
					if presa.muere > 0.0:
						a.g.xp = int(a.g.get("xp", 0)) + 1
						if int(a.g.xp) >= 5 * int(a.g.get("nv", 1)):
							a.g.xp = 0
							a.g.nv = int(a.g.get("nv", 1)) + 1
							a.hpmax += 15.0
							a.hp = a.hpmax
							aviso("amigo_nivel")
		var v: Vector2 = rumbo(a.p, meta) - a.p
		if a.p.distance_to(jug.p) > 14.0 and casa.is_empty():
			a.p = jug.p - mirar * 1.5
		if v.length() > 0.35 and a.cd < 0.7:
			var vel := clampf(meta.distance_to(a.p) * 2.0, 1.5, 4.9)
			a.p = _saca(a.p + v.normalized() * vel * dt, 0.35)
			a.n.rotation.y = lerp_angle(a.n.rotation.y, atan2(v.x, v.y), dt * 10.0)
			anima(a, "corre" if vel > 2.6 else "anda", vel / (3.6 if vel > 2.6 else 1.5))
		elif a.cd < 0.4:
			anima(a, "quieto")
		a.n.position = Vector3(a.p.x, 0, a.p.y)
		for m in a.mats:
			m.set_shader_parameter("golpe", a.golpe * 0.7)
			if a.lobo:
				m.set_shader_parameter("paso", 0.09 if v.length() > 0.35 else 0.0)
				m.set_shader_parameter("fase", Time.get_ticks_msec() * 0.012)
		if a.hp <= 0.0:
			a.g.herido = int(st.dia)
			aviso("caido:" + str(a.g.n))
			a.n.queue_free()
			amigos.erase(a)


func lleva(n: String) -> void:
	if n in st.van:
		st.van.erase(n)
	elif st.van.size() < 2:
		st.van.append(n)


func tiene_plazas() -> int:
	return pueblo.tope()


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
	if zona.get("pueblo", 0):
		st.villa_dia = int(st.villa_dia)
	if not zona.has("pueblo"):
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
	pueblo._pon(pueblo.completa(g), Vector2(rng.randf_range(-3, 3), 12))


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
	var fuerza := minf(2.6, 0.8 + 0.05 * (int(st.dia) - 1))
	b.t = t
	b.d = d
	b.p = p
	b.hp = d.hp * fuerza * (1.0 if d.has("manso") else float(pueblo.modo().vida))
	b.hpmax = b.hp
	b.cd = rng.randf()
	b.quema = 0.0
	b.golpe = 0.0
	b.emp = Vector2.ZERO
	b.fase = rng.randf() * 6.0
	b.dormido = dormido
	b.muere = 0.0
	b.v = d.v * rng.randf_range(0.88, 1.12)
	b.hace = "ve"
	b.ht = rng.randf_range(0.6, 2.2)
	b.sen = 1.0 if rng.randf() < 0.5 else -1.0
	b.r = clampf(d.alto * 0.26, 0.3, 1.2)
	if modo == "base":
		_sombra_redonda(b, b.r * 1.5)
	b.escala = rng.randf_range(0.92, 1.1)
	b.n.scale = Vector3.ONE * b.escala
	for m in b.mats:
		m.set_shader_parameter("alto", 1.0)
		if not t.begins_with("m_"):
			m.set_shader_parameter("paso", 0.0 if d.has("vuela") else 0.17)
			m.set_shader_parameter("aleteo", 0.45 if t in ["b_polilla", "b_cuervo"] else 0.0)
	pon(b, p, rng.randf() * TAU)
	bichos.append(b)
	st.vistos[t] = true
	return b


func iluminado(p: Vector2) -> bool:
	for o in obras:
		if o.t == "c_foco" and o.luzok and o.p.distance_to(p) < (7.8 if pk("luz2") else 6.2) + 0.9 * (o.nv - 1):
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
		var al_jug: float = b.p.distance_to(jug.p) + (99.0 if tumbado > 0.0 else 0.0)
		if b.dormido and al_jug > 20.0:
			b.n.visible = plano_t >= 0
			continue
		b.n.visible = al_jug < 32.0
		if d.has("manso") and not b.has("bravo"):
			_animal(b, dt, al_jug)
			continue
		if b.dormido:
			var oye := 2.2 if b.t == "b_mimico" else (6.5 if jug.v.length() > 2.0 else 3.5)
			if not casa.is_empty() and cuarto(b.p) != cuarto(jug.p):
				oye = 0.0
			if al_jug < oye or ruido > 0.0 and al_jug < ruido:
				b.dormido = false
				suena("risa" if b.t.begins_with("m_") and rng.randf() < 0.3 else ("grito1" if rng.randf() < 0.5 else "grito2"), -8)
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
					if b.p.distance_to(o.p) * peso < mejor and (not o.t in MUROS or not d.has("vuela")):
						mejor = b.p.distance_to(o.p) * peso
						presa = o
				if presa != null:
					meta = presa.p
		var amigo = null
		var gentio: Array = pueblo.cuerpos if modo == "base" else amigos
		if presa != null and not d.has("obra"):
			for a in gentio:
				if a.hp > 0.0 and a.n.visible and a.get("y", 0.0) < 0.5 and a.p.distance_squared_to(b.p) < 9.0:
					presa = null
					break
		if presa == null:
			for a in gentio:
				if a.hp <= 0.0 or a.get("y", 0.0) > 0.5 or a.n.scale.x < 0.5:
					continue
				if a.p.distance_to(b.p) < al_jug * (1.0 if modo == "base" else 0.8) and (amigo == null or a.p.distance_to(b.p) < amigo.p.distance_to(b.p)):
					amigo = a
			if amigo != null:
				meta = amigo.p
				al_jug = amigo.p.distance_to(b.p)
		for o in obras:
			if o.d.has("suelo") and not d.has("vuela") and o.p.distance_to(b.p) < float(o.d.r) + b.r * 0.5:
				if o.t == "c_bomba":
					_revienta(o.p, 90.0)
					_rompe(o, 999.0)
				else:
					_dana(b, 26.0 * o.nv * dt, Vector2.ZERO, false)
					o.hp -= 6.0 * dt
					if o.hp <= 0.0:
						_rompe(o, 1.0)
				break
		if b.muere > 0.0:
			continue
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
		if not casa.is_empty() and not d.has("vuela"):
			dir = rumbo(b.p, meta) - b.p
		dir = dir.normalized()
		if presa == null:
			var plan := _caracter(b, dir, dist, dt)
			dir = plan[0]
			vel *= plan[1]
		var alcance: float = b.r + (0.55 if presa == null else float(presa.d.r)) + 0.35
		if d.has("lejos"):
			alcance = 6.0
		if clima == "niebla" and casa.is_empty():
			vel *= 1.12
		# Lo que estorba el paso se rompe.
		if not d.has("vuela"):
			for o in obras:
				if not o.d.has("suelo") and o.p.distance_to(b.p) < float(o.d.r) + b.r + 0.3 and (o.p - b.p).normalized().dot(dir) > 0.4 and (presa == null or o.p != presa.p):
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
						_dana(b, 9.0 * (1.35 if pk("luz4") else 1.0) * (1.0 + 0.5 * (o.nv - 1)), (b.p - o.p).normalized() * 2.0, true)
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
		elif b.hace in ["rodea", "tiembla", "huye"]:
			b.p += dir * vel * dt
			anima(b, "anda", 1.0)
			_pinta_bicho(b, dt, vel)
		else:
			if b.cd <= 0.0:
				b.cd = 1.25
				anima(b, "ataca", 1.3, true)
				if d.has("peta"):
					_explota(b)
					continue
				if presa == null and amigo != null:
					amigo.hp -= float(d.dano) * 0.7 * (float(st.dificil) if modo == "base" else 1.0)
					amigo.golpe = 1.0
					suena("dano", -12, 1.2)
				elif presa == null:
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


func _animal(b: Dictionary, dt: float, dj: float) -> void:
	# Pace, mira alrededor y sale corriendo si te oye o le das. El jabali, en vez de huir, embiste.
	b.ht -= dt
	var vel := 0.0
	var dir := Vector2.ZERO
	if b.hp < b.hpmax and b.d.has("embiste"):
		b.bravo = true
		suena("grito1", -6, 0.7)
		return
	var oye := 3.2 if jug.v.length() < 2.6 else 5.5
	if dj < oye or b.hp < b.hpmax and dj < 11.0:
		b.hace = "huye"
		b.ht = 1.4
		b.dir = (b.p - jug.p).normalized().rotated(0.5 * float(b.sen))
	elif b.ht <= 0.0:
		b.hace = "pasea" if b.hace != "pasea" and rng.randf() < 0.6 else "pace"
		b.ht = rng.randf_range(1.2, 3.6)
		b.dir = Vector2.from_angle(rng.randf() * TAU)
		b.sen = -b.sen
	if b.hace == "huye":
		vel = b.v * (1.0 + 0.25 * sin(b.fase))
		dir = b.dir
	elif b.hace == "pasea":
		vel = 0.8
		dir = b.dir
	var lim := (LADO_BASE if modo == "base" else LADO_ZONA) - 1.0
	b.p += dir * vel * dt + b.emp * dt
	if absf(b.p.x) > lim or absf(b.p.y) > lim:
		b.p = b.p.clamp(Vector2(-lim, -lim), Vector2(lim, lim))
		b.dir = -b.p.normalized().rotated(rng.randf_range(-1.0, 1.0))
	b.emp = b.emp.lerp(Vector2.ZERO, dt * 8.0)
	b.p = _saca(b.p, b.r * 0.8)
	_pinta_bicho(b, dt, vel)
	if vel > 1.5:
		b.n.position.y += absf(sin(b.fase * 0.5)) * 0.22
	if dir != Vector2.ZERO:
		b.n.rotation.y = lerp_angle(b.n.rotation.y, atan2(dir.x, dir.y), dt * 9.0)


func _caracter(b: Dictionary, dir: Vector2, dist: float, dt: float) -> Array:
	# Cada criatura decide que hace durante un rato: por eso no se sabe por donde van a venir.
	b.ht -= dt
	var ia: Array = b.d.get("ia", [])
	if ia.is_empty() or b.d.has("lejos"):
		return [dir, 1.0]
	if "estatua" in ia:
		# Solo se mueve cuando no lo miras. Y entonces corre.
		var ve: bool = dist < 11.0 and mirar.dot((b.p - jug.p).normalized()) > 0.55
		b.hace = "ve"
		return [dir, 0.0 if ve else 1.55]
	if b.ht <= 0.0:
		var q: String = ia[rng.randi() % ia.size()]
		if b.hace == "tiembla":
			b.hace = "carga"
			b.ht = 0.65
			b.dir = dir
			suena("grito2" if b.d.alto > 1.8 else "grito1", -10, 1.25)
		elif q == "carga" and dist < 7.0 and dist > 2.2:
			b.hace = "tiembla"
			b.ht = 0.45
		elif q == "rodea" and dist < 8.0:
			b.hace = "rodea"
			b.ht = rng.randf_range(0.8, 2.2)
			b.sen = -b.sen
		elif q == "cobarde" and b.hp < b.hpmax * 0.6:
			b.hace = "huye"
			b.ht = 1.2
		elif q == "tirones":
			b.hace = "para" if rng.randf() < 0.35 else "tiron"
			b.ht = rng.randf_range(0.2, 0.8)
		elif q == "salta" and dist > 2.5 and dist < 11.0:
			b.hace = "ve"
			b.ht = rng.randf_range(1.6, 3.0)
			var np: Vector2 = jug.p + Vector2.from_angle(rng.randf() * TAU) * 2.6
			if casa.is_empty() or cuarto(np) == cuarto(jug.p) and casa.lim.grow(-0.6).has_point(np):
				chispa(b.p, np, 1.3, Color("#b7f5ff"))
				suena("zap", -8, 0.7)
				b.p = np
		else:
			b.hace = "ve"
			b.ht = rng.randf_range(0.6, 1.8)
	match b.hace:
		"tiembla":
			return [Vector2(rng.randf_range(-1, 1), rng.randf_range(-1, 1)), 0.5]
		"carga":
			return [b.dir, 2.7]
		"rodea":
			var lado := dir.orthogonal() * float(b.sen)
			return [(lado + dir * clampf((dist - 4.0) * 0.4, -0.7, 0.7)).normalized(), 1.0]
		"huye":
			return [-dir, 1.3]
		"para":
			return [dir, 0.05]
		"tiron":
			return [dir.rotated(0.5 * float(b.sen)), 1.9]
	return [dir, 1.0]


func _revienta(p: Vector2, n: float) -> void:
	temblor = maxf(temblor, 0.5)
	ruido = 14.0
	suena("disparo", 0, 0.6)
	suena("plomos", -4, 1.4)
	for i in 9:
		chispa(p, p + Vector2.from_angle(TAU * i / 9.0) * 3.0, 0.7, Color("#ffa24a"))
	var l := OmniLight3D.new()
	luces.append(l)
	l.light_color = Color("#ff9a3c")
	l.light_energy = 9.0
	l.omni_range = 9.0
	l.position = Vector3(p.x, 1.2, p.y)
	mundo.add_child(l)
	var tw := create_tween()
	tw.tween_property(l, "light_energy", 0.0, 0.5)
	tw.tween_callback(l.queue_free)
	for b in bichos.duplicate():
		if b.muere <= 0.0 and b.p.distance_to(p) < 3.2 + b.r:
			_dana(b, n, (b.p - p).normalized() * 6.0, true)


func lanza() -> void:
	if cuanto("molotov") <= 0 or jug.cd > 0.0:
		return
	paga({"molotov": 1})
	jug.cd = 0.7
	jug.golpe = 0.35
	anima(jug, "ataca", 1.4, true)
	var meta: Vector2 = jug.p + mirar * 4.5
	var dm := 9.0
	for b in bichos:
		if b.muere <= 0.0 and not b.dormido and b.p.distance_to(jug.p) < dm:
			dm = b.p.distance_to(jug.p)
			meta = b.p
	chispa(jug.p, meta, 1.6, Color("#ffc36b"))
	await get_tree().create_timer(0.3).timeout
	_revienta(meta, 70.0)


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
		for k in b.d.get("suelta", {}):
			gana(k, int(b.d.suelta[k]))
		if b.d.has("manso"):
			st.caza = int(st.get("caza", 0)) + 1
		elif paso_p < 0 and (b.d.has("jefe") or rng.randf() < 0.14):
			gana("nucleo", 5 if b.d.has("jefe") else 1)
		if b.d.has("jefe"):
			gana("plano", 3)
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
	if o.hp <= 0.0 and o.t == "c_reactor" and not o.has("ya"):
		o.ya = true
		_revienta(o.p, 160.0)
	if o.hp <= 0.0 and o.t != "c_generador" and o in obras:
		temblor = maxf(temblor, 0.3)
		suena("plomos", -8)
		if float(pueblo.modo().rehacer) > 0.0 and not o.d.has("suelo"):
			var r := {"t": o.t, "x": o.p.x, "y": o.p.y, "g": o.giro, "nv": o.nv, "id": int(o.id)}
			st.ruinas.append(r)
			_ruina(r)
		tapan = tapan.filter(func(e): return e.p != o.p)
		o.n.queue_free()
		obras.erase(o)
		red()


func herir(n: float, b: Dictionary) -> void:
	if st.vida <= 0.0 or jug.dolor > 0.0 or tumbado > 0.0:
		return
	var f := float(st.dificil) * 0.65
	if "casco" in st.traje:
		f *= 0.8
	if "chaleco" in st.traje:
		f *= 0.7
	if "botas" in st.traje:
		f *= 0.92
	if "traje" in st.traje:
		f *= 0.85
	if paso_p >= 0:
		f *= 0.4
	st.vida -= n * f
	if paso_p >= 0:
		st.vida = maxf(st.vida, 15.0)
	jug.dolor = 0.45
	temblor = maxf(temblor, 0.25)
	jug.v += (jug.p - b.p).normalized() * 5.0
	suena("dano", -5)
	usando = null
	if st.vida <= 0.0:
		causa = "bicho:" + str(b.t) if b.has("t") else "rayo"
		caer(false)


func caer(fundido: bool) -> void:
	if modo == "muerto":
		return
	if asedio and not fundido and modo == "base" and pueblo.modo().id != "total" and pueblo.cuerpos.any(func(h): return h.hp > 0.0 and int(h.g.puesto) > 0):
		# Los tuyos te arrastran dentro: pierdes un rato, no la noche.
		st.vida = 1.0
		tumbado = 9.0
		anima(jug, "cae", 1.0, true)
		aviso("tumbado")
		return
	st.vida = 0.0
	anima(jug, "cae", 1.0, true)
	if modo == "zona":
		st.perdida = {"zona": zona.id, "c": st.bolsa.duplicate()}
		st.bolsa = {}
	if fundido:
		causa = ""
	ui.motivo = "generador" if fundido else ("zona" if modo == "zona" else "noche")
	modo = "muerto"
	lento = 1.2
	musica.stop()


func levantarse() -> void:
	if pueblo.modo().id == "total":
		# Apagon total: sigue otro vecino; si no queda nadie, se acabo.
		var g: Dictionary = pueblo.heredero()
		if g.is_empty():
			DirAccess.remove_absolute(ProjectSettings.globalize_path(GUARDADO))
			noche = false
			asedio = false
			guardada = {}
			casa = {}
			modo = "titulo"
			nueva()
			montar_base()
			pista("dia")
			return
		st.muertos.append(str(st.get("nombre", "El electricista")))
		st.nombre = g.n
		st.cara = g.cara
		pueblo.quita(g)
		pueblo.diario("heredero", [g.n])
		st.arma = "a_llave"
		st.armas = ["a_llave"]
		st.traje = []
	if not guardada.is_empty():
		mundo.queue_free()
		mundo = guardada.mundo
		mundo.visible = true
		guardada = {}
	casa = {}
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
				st.obras.append(_plana(o, 0.4))


func _plana(o: Dictionary, minimo: float) -> Dictionary:
	return {"t": o.t, "x": o.p.x, "y": o.p.y, "g": o.giro, "hp": maxf(o.hp, o.hpmax * minimo), "on": o.on, "nv": o.nv, "id": int(o.id), "alm": int(o.get("alm", 0)), "av": float(o.get("av", 0.0))}


# ---------------------------------------------------------------- efectos

func chispa(a: Vector2, b: Vector2, h: float, color := Color("#9fe8ff"), recto := false) -> void:
	var im := ImmediateMesh.new()
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	var p0 := Vector3(a.x, h, a.y)
	var p1 := Vector3(b.x, h * 0.8, b.y)
	var lado := (p1 - p0).cross(cam.global_basis.z).normalized()
	for i in 9:
		var u := i / 8.0
		var p := p0.lerp(p1, u) + (Vector3(rng.randf_range(-1, 1), rng.randf_range(-1, 1), rng.randf_range(-1, 1)) * 0.28 if i % 8 != 0 and not recto else Vector3.ZERO)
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
	return 16 + (3 * int(st.lobo.has("n"))) + (10 if "c_moto" in st.traje else 0) + (4 if pk("vida1") else 0) + (8 if pk("vida5") else 0)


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
	if not puede(h.c) or (h.has("pide") and tiene(h.pide) == 0) or not sabe(id):
		return
	if (h.has("arma") and id in st.armas) or (h.has("traje") and id in st.traje):
		return
	paga(h.c)
	suena("construir", -5)
	if h.has("arma"):
		st.armas.append(id)
		st.gasto.erase(id)
		# La calidad sale al azar; en la forja, mejor.
		var x := rng.randf() + (0.16 if tiene("c_forja") else 0.0)
		st.rareza[id] = 3 if x > 1.08 else (2 if x > 0.93 else (1 if x > 0.66 else 0))
		equipa(id)
		if int(st.rareza[id]) > 0:
			aviso("arma:" + id)
	elif h.has("traje"):
		st.traje.append(id)
	else:
		for k in h.da:
			gana(k, int(h.da[k]))
	mision()


func sabe(id: String) -> bool:
	var d: Dictionary = D.obras.get(id, D.hechos.get(id, {}))
	return not d.has("pl") or id in st.sabe


func investiga(id: String) -> void:
	var n := int(D.obras.get(id, D.hechos.get(id, {})).get("pl", 0))
	if sabe(id) or tiene("c_mesa_plano") == 0 or cuanto("plano") < n:
		suena("fallo", -8)
		return
	paga({"plano": n})
	st.sabe.append(id)
	xp(25.0)
	suena("arranca", -6, 1.5)
	guardar()
	mision()


func usos(id: String) -> float:
	# Lo que le queda al arma, de 0 a 1. La llave inglesa no se rompe.
	if not D.armas[id].has("usos"):
		return 1.0
	return 1.0 - float(st.gasto.get(id, 0)) / (float(D.armas[id].usos) * (1.0 + 0.25 * int(st.rareza.get(id, 0))))


func gasta_arma() -> void:
	if not D.armas[st.arma].has("usos"):
		return
	st.gasto[st.arma] = int(st.gasto.get(st.arma, 0)) + 1
	if usos(st.arma) <= 0.0:
		var id: String = st.arma
		st.armas.erase(id)
		st.gasto.erase(id)
		st.rareza.erase(id)
		suena("plomos", -4, 1.5)
		aviso("rota:" + id)
		equipa("a_llave")


func arregla(id: String) -> void:
	if usos(id) < 0.98 and cuanto("chatarra") >= 4:
		paga({"chatarra": 4})
		st.gasto[id] = maxi(0, int(st.gasto.get(id, 0)) - int(float(D.armas[id].usos) * 0.4))
		suena("construir", -5)


func dano_arma() -> float:
	return float(D.armas[st.arma].dano) * float(D.rareza[int(st.rareza.get(st.arma, 0))].m)


func equipa(id: String) -> void:
	st.arma = id
	_arma_en_mano()


# hambre, sed, vida
const COMIDA := {"venda": [0, 0, 40], "lata": [35, 0, 0], "agua": [0, 40, 0], "guiso": [100, 15, 25], "bayas": [7, 6, 0], "manzana": [13, 9, 0], "seta": [9, 2, 0], "carne": [14, 0, -12], "asado": [48, 0, 12], "zumo": [8, 60, 8], "huevo": [16, 0, 2]}


func consume(k: String) -> void:
	if cuanto(k) <= 0:
		return
	paga({k: 1})
	var e: Array = COMIDA[k]
	st.hambre = clampf(st.hambre + e[0], 0.0, 100.0)
	st.sed = clampf(st.sed + e[1], 0.0, 100.0)
	st.vida = clampf(st.vida + e[2], 1.0, vida_max())
	suena("saquear", -8, 1.5)
	numeros.append({"p": Vector3(jug.p.x, 2.4, jug.p.y), "t": D.objetos[k], "v": 1.4, "c": Color("#bfe6b0"), "i": k})


func mejor_comida(k: int, sin_malo := true) -> String:
	# Lo que mas llena de lo que se lleva encima: 0 hambre, 1 sed.
	var r := ""
	for c in COMIDA:
		if cuanto(c) > 0 and COMIDA[c][k] > 0 and (not sin_malo or COMIDA[c][2] >= 0) and (r == "" or COMIDA[c][k] > COMIDA[r][k]):
			r = c
	return r


func _marca_rayo() -> void:
	# Un corro de chispas dice donde va a caer: da tiempo a apartarse.
	var p: Vector2 = jug.p + Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(0.0, 10.0)
	var o = null
	if modo == "base" and not obras.is_empty() and rng.randf() < 0.35:
		o = obras[rng.randi() % obras.size()]
		p = o.p
	var q := MeshInstance3D.new()
	var t := TorusMesh.new()
	t.inner_radius = 1.45
	t.outer_radius = 1.6
	t.rings = 24
	t.ring_segments = 4
	q.mesh = t
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color("#ffe27a")
	q.material_override = m
	q.position = Vector3(p.x, 0.06, p.y)
	q.layers = 2
	mundo.add_child(q)
	var tw := create_tween()
	tw.tween_property(q, "scale", Vector3(0.25, 1, 0.25), 1.3)
	suena("zap", -10, 1.6)
	marca = {"p": p, "n": q, "o": o}


# ---------------------------------------------------------------- construir

func coste(t: String) -> Dictionary:
	var c := {}
	for k in D.obras[t].c:
		c[k] = maxi(1, int(ceil(float(D.obras[t].c[k]) * (0.8 if pk("villa5") else 1.0))))
	return c


func abre_obra() -> void:
	if modo != "base" or jug.is_empty():
		return
	obrando = true
	elegida = null
	cam_obra = jug.p
	zoom_obra = 1.15
	mov = Vector2.ZERO


func cierra_obra() -> void:
	soltar_obra()
	elegida = null
	obrando = false
	if modo == "base":
		foto_mapa()
		if not noche:
			guardar()


func elegir_obra(t: String) -> void:
	if not puede(coste(t)) or not sabe(t) or int(D.obras[t].get("ay", 0)) > nivel_ayto() or (t == "c_ayuntamiento" and tiene(t) > 0):
		suena("fallo", -8)
		return
	var g: float = ghost.giro if not ghost.is_empty() else 0.0
	soltar_obra()
	elegida = null
	if not obrando:
		abre_obra()
	_fantasma(t, g, _hueco_cerca(t, cam_obra))


func _fantasma(t: String, g: float, p: Vector2) -> void:
	ghost = pieza(t, D.obras[t].alto, 1.0)
	ghost.t = t
	ghost.giro = g
	ghost.p = p
	ghost.de = null
	mundo.add_child(ghost.n)


func _hueco_cerca(t: String, c: Vector2) -> Vector2:
	c = Vector2(snappedf(c.x, 0.5), snappedf(c.y, 0.5))
	for k in 60:
		var q := c + Vector2.from_angle(k * 2.4) * 0.45 * sqrt(float(k)) * 1.6
		q = Vector2(snappedf(q.x, 0.5), snappedf(q.y, 0.5))
		if cabe(t, q):
			return q
	return c


func mueve_ghost(p: Vector2) -> void:
	if ghost.is_empty():
		return
	var l := LADO_BASE - 1.0
	p = p.clamp(Vector2(-l, -l), Vector2(l, l))
	ghost.p = Vector2(snappedf(p.x, 0.5), snappedf(p.y, 0.5))


func suelo_en(q: Vector2) -> Vector2:
	# Que punto del suelo hay debajo del dedo.
	var o := cam.project_ray_origin(q)
	var d := cam.project_ray_normal(q)
	var u := -o.y / minf(d.y, -0.01)
	return Vector2(o.x + d.x * u, o.z + d.z * u)


func obra_en(p: Vector2):
	var mejor = null
	var dm := 1e9
	for o in obras:
		var d: float = minf(o.p.distance_to(p), o.p.distance_to(p + Vector2(0, float(o.d.alto) * 0.45))) - float(o.d.r)
		if d < 0.7 and d < dm:
			dm = d
			mejor = o
	return mejor


func coge_obra() -> void:
	# Levantar lo construido para llevarlo a otro sitio, sin gastar nada.
	if elegida == null or elegida.t == "c_generador":
		return
	var o: Dictionary = elegida
	elegida = null
	o.n.visible = false
	obras.erase(o)
	tapan = tapan.filter(func(e): return e.p != o.p)
	_fantasma(o.t, o.giro, o.p)
	ghost.de = o
	red()


func gira_obra() -> void:
	if not ghost.is_empty():
		ghost.giro += PI / 4.0
	elif elegida != null:
		elegida.giro += PI / 4.0
		pon(elegida, elegida.p, elegida.giro)
	suena("golpe", -18, 1.6)


func vende_obra() -> void:
	if elegida == null or elegida.t == "c_generador":
		return
	for k in D.obras[elegida.t].c:
		gana(k, maxi(1, int(D.obras[elegida.t].c[k]) / 2))
	tapan = tapan.filter(func(e): return e.p != elegida.p)
	for g in pueblo.en(elegida):
		g.puesto = 0
	elegida.n.queue_free()
	obras.erase(elegida)
	elegida = null
	suena("plomos", -10, 1.3)
	red()


func soltar_obra() -> void:
	if not ghost.is_empty():
		ghost.n.queue_free()
		if ghost.get("de") != null:
			var o: Dictionary = ghost.de
			o.n.visible = true
			obras.append(o)
			red()
	ghost = {}


func sitio_ghost() -> Vector2:
	return ghost.p


func conecta(t: String, p: Vector2) -> bool:
	# Si al ponerlo ahi le llegaria la corriente.
	for o in obras:
		if o.con and o.p.distance_to(p) <= (9.0 if "c_poste" in [o.t, t] else 5.5):
			return true
	return false


const MUROS := ["c_valla", "c_muro", "c_empalizada", "c_puerta", "c_muralla", "c_portalon"]


func cabe(t: String, p: Vector2) -> bool:
	var r: float = D.obras[t].r
	if absf(p.x) > LADO_BASE - 1.0 or absf(p.y) > LADO_BASE - 1.0:
		return false
	for o in obras:
		var junta: float = 0.75 if (t in MUROS and o.t in MUROS) else 0.95
		if o.p.distance_to(p) < (float(o.d.r) + r) * junta:
			return false
	for e in estorbos:
		if e.p.distance_to(p) < e.r + r * 0.9:
			return false
	return p.distance_to(jug.p) > r * 0.6 + 0.2


func confirma_obra() -> void:
	if ghost.is_empty():
		return
	var t: String = ghost.t
	var p: Vector2 = ghost.p
	if ghost.de != null:
		if not cabe(t, p):
			suena("fallo", -6)
			return
		var o: Dictionary = ghost.de
		o.p = p
		o.giro = ghost.giro
		o.n.visible = true
		pon(o, p, o.giro)
		obras.append(o)
		if o.alto > 2.0 and t != "c_poste":
			tapan.append({"p": p, "alto": o.alto, "mats": o.mats, "v": 0.0, "r": maxf(o.d.r, 1.0)})
		ghost.de = null
		soltar_obra()
		suena("construir", -3)
		red()
		return
	if not cabe(t, p) or not puede(coste(t)):
		suena("fallo", -6)
		return
	paga(coste(t))
	xp(10.0)
	var g: float = ghost.giro
	_brota(nueva_obra(t, p, g))
	suena("construir", -3)
	temblor = maxf(temblor, 0.12)
	red()
	if t == "c_comercio":
		_trae_mercader()
	soltar_obra()
	if t in MUROS and puede(coste(t)):
		# Las murallas siguen solas en linea: se confirma y ya esta la siguiente.
		var paso := Vector2(cos(g), -sin(g)) * float(D.obras[t].r) * 1.9
		var q := p + paso
		if not cabe(t, Vector2(snappedf(q.x, 0.5), snappedf(q.y, 0.5))):
			q = p - paso
		_fantasma(t, g, Vector2(snappedf(q.x, 0.5), snappedf(q.y, 0.5)))
	guardar()
	mision()


# ---------------------------------------------------------------- jugador

func _saca(p: Vector2, r: float) -> Vector2:
	for e in estorbos:
		var d: Vector2 = p - e.p
		var m: float = e.r + r
		if d.length_squared() < m * m and d.length() > 0.001:
			p = e.p + d.normalized() * m
	for q in muros:
		if q.grow(r).has_point(p):
			# Sale por el lado mas cercano.
			var g: Rect2 = q.grow(r)
			var a := [p.x - g.position.x, g.end.x - p.x, p.y - g.position.y, g.end.y - p.y]
			var k: int = a.find(a.min())
			match k:
				0: p.x = g.position.x
				1: p.x = g.end.x
				2: p.y = g.position.y
				3: p.y = g.end.y
	return p


func cerca():
	# Lo que se puede usar ahora mismo.
	var mejor = null
	var dm := 1e9
	for s in sitios:
		if s.hecho or (asedio and s.t in ["talar", "picar", "coger", "ruina"]) or (s.t == "dormir" and (not noche or asedio)) or (not casa.is_empty() and cuarto(s.p) != cuarto(jug.p)):
			continue
		var d: float = s.p.distance_to(jug.p)
		if d < s.r + 0.5 and d < dm:
			dm = d
			mejor = s
	if modo == "base":
		for h in pueblo.cuerpos:
			if h.g.est != "" and h.p.distance_to(jug.p) < 2.0:
				return {"t": "calmar", "p": h.p, "r": 2.0, "s": 1.6, "h": h, "hecho": false}
		for o in obras:
			if o.d.has("suelo") and o.hp >= o.hpmax * 0.95:
				continue
			var d2: float = o.p.distance_to(jug.p) - float(o.d.r)
			# Ver un edificio es lo ultimo: antes va dormir, apagar fuegos, reparar o recoger.
			var pe := 6.0 if d2 < 1.2 and rotulo(o) in ["abrir", "encender", "apagar", ""] else 0.0
			if d2 < 1.2 and d2 + pe < dm:
				dm = d2 + pe
				mejor = o
	return mejor


func rotulo(s) -> String:
	if s == null:
		return ""
	if s.has("hpmax"):
		if float(s.get("arde", 0.0)) > 0.0:
			return "sofocar"
		if s.hp < s.hpmax * 0.95 and not (s.t == "c_generador" and saltado):
			return "reparar"
		if s.t == "c_generador":
			return "rearmar" if saltado else ("repostar" if st.gas < 95.0 else "")
		if s.t == "c_comercio":
			return "comerciar"
		if s.t == "c_mesa_plano":
			return "investigar"
		if s.d.has("prod") and int(s.get("alm", 0)) > 0:
			return "recoger_taller"
		if s.d.has("prod") or s.d.has("puesto") or s.t in ["c_ayuntamiento", "c_cuartel", "c_casona", "c_taberna"]:
			return "abrir"
		return ("apagar" if s.on else "encender") if s.d.kw > 0 and not asedio else ""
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
		if r == "recoger_taller":
			pueblo.recoge(s)
			pide_usar = false
			return
		if r == "abrir":
			ui.abre_obra(s)
			pide_usar = false
			return
		if r == "comerciar":
			ui.panel = "trueque"
			pide_usar = false
			return
		if r == "investigar":
			ui.panel = "planos"
			pide_usar = false
			return
		if r in ["tienda", "encargo"]:
			ui.panel = r
			pide_usar = false
			return
		if r == "salida":
			pide_usar = false
			volver()
			return
		if r == "entrar":
			pide_usar = false
			entrar(s)
			return
		if r == "fuera":
			pide_usar = false
			if paso_p >= 0:
				acaba_prologo()
			else:
				salir_casa()
			return
		suena("saquear" if r in ["botin", "mochila"] else "construir", -8)
	if r in ["talar", "picar"]:
		if uso_t == 0.0:
			anima(jug, "ataca", 1.5, true)
		mirar = (s.p - jug.p).normalized()
	else:
		anima(jug, "recoge")
	uso_t += dt
	var dura: float = {"sofocar": 1.2, "reparar": 1.0, "rearmar": 2.2, "repostar": 1.0}.get(r, s.get("s", 1.0))
	if uso_t < dura:
		return
	uso_t = 0.0
	usando = null
	match r:
		"sofocar":
			if cuanto("agua") > 0:
				paga({"agua": 1})
				s.arde = 0.0
				suena("saquear", 0, 0.6)
				xp(6.0)
			else:
				aviso("sin_agua")
				pide_usar = false
		"calmar":
			if s.h.g.est != "":
				pueblo.calma(s.h.g)
			pide_usar = false
		"ruina":
			if not rehace(s):
				aviso("falta_rehacer")
				pide_usar = false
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
		"talar", "picar", "coger":
			_golpea_recurso(s)
		"nido":
			s.hecho = true
			_revienta(s.p, 40.0)
			s.q.n.queue_free()
			xp(30.0)
			gana("nucleo", 1)
			gana("cobre", 4)
			st.nidos = int(st.get("nidos", 0)) + 1
			aviso("nido_fuera")
		"fuerte":
			s.hecho = true
			xp(25.0)
			ruido = 16.0
			_cofre()
			gana("municion", 6)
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
		"cofre":
			s.hecho = true
			xp(20.0)
			_cofre()
		"sentarse":
			s.hecho = true
			paso_p = 1
			di(["Clara: Menos mal. Se enfría la sopa.", "Leo: ¿Hoy has bajado al sótano ese? ¿El de la palanca?", "Clara: Leo, deja a papá cenar. ¿Estás bien? Tienes mala cara."])
		"plomos_casa":
			s.hecho = true
			suena("arranca", 0)
			casa.lampara.light_energy = 6.0
			paso_p = 3
		"recluta":
			if cuanto("lata") < 4 or cuanto("agua") < 4:
				aviso("falta_comida")
				pide_usar = false
			elif st.gente.size() >= tiene_plazas():
				aviso("sin_plaza")
				pide_usar = false
			else:
				paga({"lata": 4, "agua": 4})
				s.hecho = true
				st.villa_dia = int(st.dia)
				_nuevo_vecino(s.q.id)
				s.q.n.queue_free()
		"lobo":
			if cuanto("lata") < 3:
				aviso("lobo_hambre")
				pide_usar = false
			else:
				paga({"lata": 3})
				s.hecho = true
				st.lobo = {"n": "Voltio", "lobo": 1, "o": "lobo", "nv": 1, "xp": 0}
				s.q.n.queue_free()
				_un_amigo(st.lobo, amigos.size())
				aviso("lobo_si")
				suena("aullido", 0)
		"rescate":
			s.hecho = true
			_nuevo_vecino(s.q.id)
			s.q.n.queue_free()


func _nuevo_vecino(cara: String) -> void:
	var g: Dictionary = pueblo.inventa()
	if D.caras.has(cara):
		g.cara = cara
		var nn: Array = D["nombres_f" if int(D.caras[cara][0]) == 1 else "nombres_m"].filter(func(n): return st.gente.all(func(x): return x.n != n))
		if not nn.is_empty():
			g.n = nn[rng.randi() % nn.size()]
		g.o = D.caras[cara][1][0]
	pueblo.entra(g)
	aviso("rescatado")


func compra(i: int) -> void:
	var t: Array = D.tienda_villa[i]
	if puede({t[0]: t[1]}):
		paga({t[0]: t[1]})
		gana(t[2], int(t[3]))
		suena("golpe", -14, 1.6)


func entrega() -> void:
	var e: Dictionary = D.encargos[int(st.encargo) % D.encargos.size()]
	if not puede(e.c):
		return
	paga(e.c)
	for k in e.da:
		gana(k, int(e.da[k]))
	st.encargo = int(st.encargo) + 1
	st.fama = int(st.fama) + 1
	xp(45.0)
	suena("amanece", -4)
	if int(st.fama) == 3:
		aviso("alianza")
	mision()


func _reparte(s: Dictionary) -> void:
	if s.has("fijo"):
		for k in s.fijo:
			gana(k, int(s.fijo[k]))
		return
	# En el primer viaje sale seguro una garrafa.
	if not st.get("garrafa", false) and paso_p < 0:
		st.garrafa = true
		gana("gasolina", 1)
	var veces := (3 if s.r > 2.6 else 2) + (2 if noche else 0) - int(s.has("botin"))
	var bolsa: Dictionary = s.get("botin", zona.botin)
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
		if cuanto(a.bala) <= 0:
			aviso("sin_balas")
			jug.cd = 0.5
			return
		paga({a.bala: 1})
	if a.has("rayo"):
		if st.gas < 2.0:
			return
		st.gas -= 1.0
	if a.has("bebe"):
		if st.gas < 1.0:
			aviso("sin_gasolina")
			jug.cd = 0.5
			return
		st.gas -= float(a.bebe)
	if a.has("rayo") or a.has("bala"):
		gasta_arma()
	if a.has("bebe"):
		suena("motosierra", -8)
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
	suena("fallo" if a.has("calla") else "disparo" if a.has("bala") else ("zap" if a.has("rayo") else "fallo"), -4)
	if a.has("calla"):
		chispa(jug.p + mirar * 0.6, jug.p + mirar * minf(dm + 0.5, 8.0), 1.2, Color("#d8c9a8"))
	elif a.has("bala"):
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
			_dana(sig, dano_arma() * fuerza_jug(), Vector2.ZERO, true)
		return
	await get_tree().create_timer(0.02 if a.has("bala") else 0.16).timeout
	var dio := false
	for b in bichos.duplicate():
		var v: Vector2 = b.p - jug.p
		if b.muere <= 0.0 and v.length() - b.r < a.alc and absf(mirar.angle_to(v)) < a.arco and (not a.has("calla") or not dio):
			var cr := rng.randf() < (0.24 if pk("lucha4") else 0.12)
			_dana(b, dano_arma() * fuerza_jug() * (2.0 if cr else 1.0) * rng.randf_range(0.9, 1.1), v.normalized() * 6.0, true)
			dio = true
			if b.t == "b_erizo" and D.armas[st.arma].alc < 2.5:
				herir(4.0, b)
	if dio:
		if not a.has("bala"):
			gasta_arma()
		suena("golpe", -3)
		temblor = maxf(temblor, 0.12)
		lento = maxf(lento, 0.04)


func mover_jugador(dt: float) -> void:
	if tumbado > 0.0:
		tumbado -= dt
		jug.cd = 0.3
		if tumbado <= 0.0:
			jug.p = Vector2(-5.5, -1.8)
			st.vida = vida_max() * 0.5
			jug.dolor = 1.5
			jug.n.position = Vector3(jug.p.x, 0, jug.p.y)
		return
	jug.cd -= dt
	jug.dolor = maxf(0.0, jug.dolor - dt)
	jug.golpe -= dt
	var vel := (4.75 if pk("vida3") else 4.4) * (1.06 if "botas" in st.traje else 1.0) * (0.85 if not casa.is_empty() else 1.0)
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
		if o.p.distance_to(jug.p) < m and o.t != "c_valla" and not o.d.has("suelo") and not o.d.has("pasa"):
			jug.p = o.p + (jug.p - o.p).normalized() * m
	var lim := (LADO_BASE if modo == "base" else LADO_ZONA)
	if casa.is_empty():
		jug.p = jug.p.clamp(Vector2(-lim, -lim), Vector2(lim, lim))
	else:
		jug.p = jug.p.clamp(casa.lim.position + Vector2(0.4, 0.4), casa.lim.end - Vector2(0.4, 0.3))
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
	var hay: bool = (st.gas > 0.0 or tiene("c_reactor") > 0) and not saltado
	for o in obras:
		if o.d.kw > 0 and o.on and o.con:
			carga += float(o.d.kw)
	if noche or carga > 0.0:
		st.gas = maxf(0.0, st.gas - dt * (0.05 + maxf(0.0, carga - 3.0 * suma_nv("c_molino") - 15.0 * suma_nv("c_reactor")) * 0.028) * (1.0 if noche else 0.25) * (0.75 if pk("luz3") else 1.0))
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
				var dm: float = 7.5 + 1.0 * (o.nv - 1)
				for b in bichos:
					if b.muere <= 0.0 and not b.d.has("manso") and b.p.distance_to(o.p) < dm:
						dm = b.p.distance_to(o.p)
						mejor = b
				if mejor != null:
					o.cd = 0.85
					chispa(o.p, mejor.p, 1.9)
					suena("zap", -8)
					_dana(mejor, 15.0 * (1.35 if pk("luz4") else 1.0) * (1.0 + 0.5 * (o.nv - 1)), (mejor.p - o.p).normalized() * 2.0, true)
		if o.d.has("tiro") and (float(o.d.kw) <= 0.0 or o.luzok):
			o.cd -= dt
			if o.cd <= 0.0:
				_dispara(o)
		if o.t == "c_enfermeria" and o.luzok and o.p.distance_to(jug.p) < 3.0:
			st.vida = minf(vida_max(), st.vida + dt * 3.0)
	motor.volume_db = lerpf(motor.volume_db, (-20.0 + minf(carga, 16.0) * 0.6) if hay and modo == "base" else -70.0, dt * 4.0)
	if not motor.playing and motor.stream != null:
		motor.play()


func _dispara(o: Dictionary) -> void:
	# Torres y torretas: cada una tira a su manera.
	o.cd = 0.22
	var d: Dictionary = o.d
	var alc: float = float(d.alcance) + 0.6 * (o.nv - 1)
	var bl = null
	var dm := alc
	for b in bichos:
		if b.muere <= 0.0 and not b.d.has("manso") and not b.dormido:
			var de: float = b.p.distance_to(o.p)
			if de < dm and de > float(d.get("min", 0.0)):
				dm = de
				bl = b
	if bl == null:
		return
	var f := 1.0
	if d.has("puesto"):
		f = 0.45
		for g in pueblo.en(o):
			if pueblo.sano(g) and g.est == "":
				f += 0.55 * pueblo.punteria(g)
	o.cd = float(d.cada) / f
	var n: float = float(d.tiro) * (1.0 + 0.4 * (o.nv - 1)) * (1.35 if d.kw > 0 and pk("luz4") else 1.0)
	o.n.rotation.y = lerp_angle(o.n.rotation.y, atan2(bl.p.x - o.p.x, bl.p.y - o.p.y), 0.6) if o.t in ["c_clavos", "c_llamas", "c_mortero", "c_ballesta"] else o.n.rotation.y
	var boca: float = float(d.alto) * 0.8
	if d.has("area"):
		suena("disparo", -6, 0.55)
		temblor = maxf(temblor, 0.1)
		_bomba(o.p, bl.p, n, float(d.area))
	elif d.has("llama"):
		var dir: Vector2 = (bl.p - o.p).normalized()
		for i in 2:
			chispa(o.p + dir * 0.6, o.p + dir.rotated(rng.randf_range(-0.3, 0.3)) * alc, boca, Color("#ff9a3c"))
		for b in bichos.duplicate():
			if b.muere <= 0.0 and not b.d.has("manso") and b.p.distance_to(o.p) < alc and dir.dot((b.p - o.p).normalized()) > 0.7:
				_dana(b, n, dir * 0.6, rng.randf() < 0.3)
	elif d.has("cadena"):
		suena("zap", 0, 0.7)
		var de: Vector2 = o.p
		var ya := []
		for i in int(d.cadena):
			chispa(de, bl.p, boca if i == 0 else 1.0)
			_dana(bl, n * pow(0.85, i), Vector2.ZERO, true)
			ya.append(bl)
			de = bl.p
			bl = null
			var cer := 4.5
			for b in bichos:
				if b.muere <= 0.0 and not b in ya and not b.d.has("manso") and b.p.distance_to(de) < cer:
					cer = b.p.distance_to(de)
					bl = b
			if bl == null:
				break
	else:
		chispa(o.p, bl.p, boca, Color("#ffd98a") if o.t == "c_clavos" else Color("#f4e3b8"), true)
		suena("golpe", -18 if o.t == "c_clavos" else -12, 2.2 if o.t == "c_clavos" else 1.8)
		_dana(bl, n, (bl.p - o.p).normalized() * (0.8 if o.t == "c_clavos" else 2.5), o.t != "c_clavos" or rng.randf() < 0.25)


func _bomba(a: Vector2, b: Vector2, n: float, area: float) -> void:
	# Una bola que sube, cae y revienta.
	var q := MeshInstance3D.new()
	var e := SphereMesh.new()
	e.radius = 0.24
	e.height = 0.48
	e.radial_segments = 10
	e.rings = 6
	q.mesh = e
	var m := StandardMaterial3D.new()
	m.albedo_color = Color("#141216")
	q.material_override = m
	q.layers = 2
	mundo.add_child(q)
	var tw := create_tween()
	tw.tween_method(func(u: float):
		if is_instance_valid(q):
			var p := a.lerp(b, u)
			q.position = Vector3(p.x, 1.4 + sin(u * PI) * 6.5, p.y), 0.0, 1.0, 0.75)
	tw.tween_callback(func():
		if not is_instance_valid(q):
			return
		q.queue_free()
		suena("disparo", -5, 0.75)
		for i in 7:
			chispa(b, b + Vector2.from_angle(TAU * i / 7.0) * area, 0.6, Color("#ffa24a"))
		for w in bichos.duplicate():
			if w.muere <= 0.0 and not w.d.has("manso") and w.p.distance_to(b) < area + w.r:
				_dana(w, n, (w.p - b).normalized() * 5.0, true))


func tiempo(dt: float) -> void:
	if paso_p >= 0:
		return
	reloj += dt
	_avisa_cuerpo(dt)
	st.hambre = maxf(0.0, st.hambre - dt * 0.2 * (0.75 if pk("vida2") else 1.0))
	st.sed = maxf(0.0, st.sed - dt * 0.26 * (0.75 if pk("vida2") else 1.0))
	if st.hambre <= 0.0 or st.sed <= 0.0:
		st.vida -= dt * 0.55
		if st.vida <= 0.0:
			causa = "sed" if st.sed <= 0.0 else "hambre"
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
				if zona.has("pueblo"):
					pass
				elif casa.is_empty():
					nuevo_bicho(zona.bichos[rng.randi() % zona.bichos.size()], jug.p + Vector2(cos(a), sin(a)) * 13.0)
				elif _vivos() < 6:
					sig_bicho = 9.0
					nuevo_bicho(zona.bichos[rng.randi() % zona.bichos.size()], centro(casa.entrada if cuarto(jug.p) != casa.entrada else casa.fondo))
		elif asedio:
			_asedio(dt)
			return
		if modo == "base":
			# Noche tranquila: pasa sola, y durmiendo se salta.
			pass
		if reloj >= DIA + NOCHE:
			amanecer(true)


func _avisa_cuerpo(_dt: float) -> void:
	# Avisa con tiempo, tres veces, antes de que el hambre o la sed hagan dano.
	for k in ["hambre", "sed"]:
		for u in [30, 12, 0]:
			var id := "%s%d" % [k, u]
			if float(st[k]) <= float(u) + 0.01:
				if not avisado.has(id):
					avisado[id] = true
					aviso(id)
					suena("fallo", -4, 0.7)
			elif float(st[k]) > float(u) + 8.0:
				avisado.erase(id)
	if st.vida < 28.0 and not avisado.has("vida"):
		avisado.vida = true
		aviso("vida_baja")
		suena("alarma", -10)
	elif st.vida > 45.0:
		avisado.erase("vida")


func _vivos() -> int:
	var n := 0
	for b in bichos:
		if b.muere <= 0.0 and not b.d.has("manso"):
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
	por_salir = []
	ola = {"i": -1, "t": 24.0, "olas": planea_olas(maxi(1, int(st.dia) / 5)), "lados": []}
	ola.lados = ola.olas[0].lados
	st.lado = ola.lados[0]
	reloj = DIA
	pueblo.despierta()
	if int(st.fama) >= 3:
		# La villa cumple su palabra: dos guardias vienen a defender.
		for i in 2:
			_pon_gente({"n": "Aliado %d" % (i + 1), "o": "guardia", "cara": "h_guardia"})
	suena("alarma", 0)
	aviso("asedio")
	pista("asalto")


func planea_olas(k: int) -> Array:
	var ns: Array = D.noches
	var x: Dictionary = ns[mini(k, ns.size()) - 1] if k <= ns.size() else ns[4 + (k % 6)]
	var tot := 3 + mini(4, k / 2) + int(pueblo.modo().id in ["dificil", "total"])
	var base: float = float(x.n) * 1.5 * float(pueblo.modo().num) * (1.0 + 0.02 * st.gente.size()) + maxi(0, k - ns.size()) * 5.0
	var r := []
	var eje := rng.randf() * TAU
	for i in tot:
		var l := []
		for w in int(ceil(base * (0.32 + 0.22 * i))):
			l.append(x.g[mini(int(floor(pow(rng.randf(), 1.5 - 0.12 * i) * x.g.size())), x.g.size() - 1)])
		if i == tot - 1:
			l.insert(l.size() / 2, "!" + str(x.jefe))
		elif k >= 3 and i == tot / 2:
			l.append("+" + str(x.g[-1]))
		var lados := []
		for w in clampi(1 + int(i > 0) * int(k >= 2) + int(k >= 4 and i > 1) + int(k >= 7 and i > 2), 1, 4):
			lados.append(fposmod(eje + w * TAU / 3.0 + rng.randf_range(-0.4, 0.4) + i * 1.1, TAU))
		r.append({"l": l, "lados": lados})
	return r


func _asedio(dt: float) -> void:
	var o: Dictionary = ola
	reloj = DIA + NOCHE * 0.9 * maxf(0.0, o.i) / o.olas.size()
	if o.t > 0.0:
		o.t -= dt
		if o.t <= 0.0:
			o.i += 1
			por_salir = o.olas[o.i].l.duplicate()
			o.lados = o.olas[o.i].lados
			o.ini = por_salir.size()
			o.pasa = 0.0
			st.lado = o.lados[0]
			sig_bicho = 0.4
			aviso("ola:%d:%d" % [o.i + 1, o.olas.size()])
			suena("alarma" if o.i == o.olas.size() - 1 else "aullido", 0)
		return
	o.pasa += dt
	sig_bicho -= dt
	if sig_bicho <= 0.0 and not por_salir.is_empty() and _vivos() < 30:
		# Salen en grupos, cada uno por uno de los lados anunciados.
		sig_bicho = rng.randf_range(0.25, 0.9)
		if rng.randf() < 0.15:
			sig_bicho = 2.6
		var t: String = por_salir.pop_front()
		var a: float = o.lados[rng.randi() % o.lados.size()] + rng.randf_range(-0.28, 0.28)
		var p := Vector2(cos(a), sin(a)) * 25.0
		if t[0] in ["!", "+"]:
			_grande(t.substr(1), p, t[0] == "!")
		else:
			nuevo_bicho(t, p)
	var v := _vivos()
	if por_salir.is_empty() and (v == 0 or (v <= 3 and o.pasa > 45.0) or o.pasa > 120.0):
		if o.i >= o.olas.size() - 1:
			if v == 0 or o.pasa > 160.0:
				amanecer(true)
		else:
			o.t = 11.0
			o.lados = o.olas[o.i + 1].lados
			st.lado = o.lados[0]
			suena("construir", -4, 1.5)


func _grande(t: String, p: Vector2, jefe: bool) -> void:
	# El jefe de la noche: la misma criatura, enorme y con nombre propio.
	var b := nuevo_bicho(t, p)
	var ya: bool = b.d.has("jefe")
	b.d = b.d.duplicate()
	var f := 1.0 if ya else (1.75 if jefe else 1.35)
	b.escala *= f
	b.n.scale = Vector3.ONE * b.escala
	b.d.alto = float(b.d.alto) * f
	b.d.dano = float(b.d.dano) * (1.0 if ya else (1.9 if jefe else 1.4))
	b.hp *= 1.0 if ya else (9.0 if jefe else 3.5)
	b.hp *= 1.0 + 0.03 * st.gente.size()
	b.hpmax = b.hp
	b.v *= 0.82
	b.r *= f
	if jefe:
		b.d.jefe = 1
		if not ya:
			b.d.n = str(b.d.n) + " gigante"
		aviso("jefe:" + t)
		temblor = 0.6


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
		st.orgullo = 4
		pueblo.diario("asedio", [int(st.asedios)])
		var ps: Array = range(D.premios.size())
		ps.shuffle()
		st.premio = ps.slice(0, 3)
		ui.panel = "premio"
	elif viva and modo == "zona" and toca_asedio():
		# Nadie defendio la base: lo paga la base.
		st.asediado = int(st.dia)
		for o in st.obras:
			o.hp = float(o.hp) * (0.8 if st.gente.any(func(g): return pueblo.defensa(pueblo.obra_id(int(g.puesto))) if int(g.puesto) > 0 and not pueblo.obra_id(int(g.puesto)).is_empty() else false) else 0.5)
		aviso("sin_defensa")
	asedio = false
	noche = false
	reloj = 0.0
	por_salir = []
	for b in bichos:
		if b.muere <= 0.0 and not b.d.has("manso"):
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
				suma.call("agua", 2 + int(o.get("nv", 1)))
			"c_huerto":
				suma.call("lata", 2 + int(o.get("nv", 1)))
			"c_secadero":
				var se := mini(int(st.caja.get("carne", 0)), 3 + int(o.get("nv", 1)))
				suma.call("carne", -se)
				suma.call("asado", se)
			"c_pozo":
				suma.call("agua", 4 + 2 * int(o.get("nv", 1)))
			"c_gallinero":
				suma.call("huevo", 2 + int(o.get("nv", 1)))
	pueblo.dia_nuevo()
	if not fuera:
		pueblo.despierta()
	mercader = {}
	if viva:
		suena("amanece", 0)
		if not st.llega.is_empty() and ui.panel == "" and not fuera:
			ui.panel = "llegan"
		if mensaje != "sin_defensa" or mensaje_t <= 0.0:
			aviso("amanece")
		if tiene("c_comercio"):
			_trae_mercader()
		pista("dia" if modo == "base" else "noche")
		radio("dia%d" % int(st.dia))
		if int(st.dia) == 11:
			cuenta("verdad", Callable())
		st.gen = 300.0
		if not fuera:
			gen().hp = 300.0
			guardar()
		mision()


func mision() -> void:
	if paso_p >= 0:
		return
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
			"trabaja":
				n = st.gente.filter(func(g): return pueblo.obra_id(int(g.get("puesto", 0))).get("t", "") != "" and D.obras[pueblo.obra_id(int(g.puesto)).t].has("prod")).size()
			"defiende":
				n = st.gente.filter(func(g): return pueblo.obra_id(int(g.get("puesto", 0))).get("t", "") != "" and pueblo.defensa(pueblo.obra_id(int(g.puesto)))).size()
			"ayto":
				n = nivel_ayto()
			"hacha":
				n = int("a_hacha" in st.armas)
			"dentro", "encargo", "nv2", "recogido":
				n = int(st.get(m.k, 0))
			"sabe":
				n = st.sabe.size()
			"moto":
				n = int("c_moto" in st.traje)
			_ when m.k.begins_with("z_"):
				n = int(st.zonas.has(m.k.substr(2)))
			_:
				n = int(st.bajas.get(m.k, 0)) if m.k.substr(0, 2) in ["b_", "m_"] else (tiene(m.k) if modo == "base" else 0)
		if n < int(m.n):
			return
		st.mision = int(st.mision) + 1
		aviso("mision:" + m.t)
		for k in ["chatarra", "madera", "cobre"]:
			st.caja[k] = int(st.caja.get(k, 0)) + 3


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
	anim_t += dt
	if anim_t > 1.0 / 15.0:
		# Los personajes se mueven a saltos, como dibujados a mano.
		var vivos := []
		for an in animados:
			if is_instance_valid(an) and an.is_inside_tree():
				vivos.append(an)
				an.advance(anim_t)
			elif is_instance_valid(an):
				vivos.append(an)
		animados = vivos
		anim_t = 0.0
	escena_t += dt0
	var quieto: bool = (ui.panel != "" and modo in ["base", "zona"]) or (obrando and not asedio) or not escena.is_empty()
	if not quieto:
		if modo in ["base", "zona"]:
			usar(dt)
			if modo in ["base", "zona"]:
				mover_jugador(dt)
				mover_bichos(dt)
				if modo == "base":
					pueblo.mueve(dt)
				elif modo == "zona":
					pueblo._produce(dt)
				mover_amigos(dt)
				if paso_p >= 0:
					sigue_prologo(dt)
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
		ghost.n.position.y = 0.12 + 0.06 * sin(Time.get_ticks_msec() * 0.006)
		for m in ghost.mats:
			m.set_shader_parameter("tinte", Color(0.5, 1.6, 0.7) if cabe(ghost.t, p) else Color(1.8, 0.4, 0.4))
	_cielo(dt0)
	_camara(dt0)
	_cerca_y_lejos(dt0)


func premia(i: int) -> void:
	# Se elige una de las tres recompensas del asedio.
	if i >= st.premio.size():
		return
	var p: Dictionary = D.premios[int(st.premio[i])]
	st.premio = []
	for k in p.c:
		st.caja[k] = int(st.caja.get(k, 0)) + int(p.c[k])
	if p.has("cura"):
		for g in st.gente:
			g.herido = 0
		pueblo.despierta()
	for w in int(p.get("gente", 0)):
		st.llega.append(pueblo.inventa())
	if p.has("sube"):
		var l: Array = obras.filter(func(o): return o.d.get("g", "") == "defensa" and o.nv < 6 and not o.d.has("suelo"))
		if not l.is_empty():
			_sube_obra(l[rng.randi() % l.size()])
	suena("amanece", 0, 1.2)
	guardar()


func _cerca_y_lejos(dt: float) -> void:
	# El movil solo aguanta unas pocas luces a la vez: se encienden las seis mas cercanas al centro de la vista.
	luces_t -= dt
	var eje: Vector2 = cam_obra if obrando else jug.p
	if luces_t <= 0.0:
		luces_t = 0.2
		var q := []
		for l in luces:
			if is_instance_valid(l) and not l.is_queued_for_deletion():
				q.append(l)
		luces = q
		var orden := []
		for l in luces:
			var en: bool = l.is_inside_tree() and mundo.is_ancestor_of(l)
			var g: Vector3 = l.global_position if en else Vector3(999, 0, 999)
			orden.append([Vector2(g.x, g.z).distance_squared_to(eje) if en and l.light_energy > 0.02 else 1e9, l])
		orden.sort_custom(func(a, b): return a[0] < b[0])
		for i in orden.size():
			orden[i][1].visible = i < 6 and orden[i][0] < 500.0
	if plano_t >= 0:
		plano_t -= 1
		if plano_t == 3:
			plano_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
		return
	lejanos_t -= dt
	if lejanos_t <= 0.0:
		lejanos_t = 0.25
		var lim := 21.0 * (maxf(1.0, zoom_obra) if obrando else (1.35 if asedio else 1.0))
		for x in lejanos:
			if is_instance_valid(x.n):
				x.n.visible = modo == "titulo" or x.p.distance_squared_to(eje) < (lim + x.r) * (lim + x.r)


func foto_mapa() -> void:
	# El minimapa es una foto del propio mundo visto desde arriba.
	if plano_vp == null:
		plano_vp = SubViewport.new()
		plano_vp.size = Vector2i(1024, 1024)
		plano_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
		plano_vp.positional_shadow_atlas_size = 0
		add_child(plano_vp)
		plano_vp.world_3d = get_viewport().find_world_3d()
		plano_cam = Camera3D.new()
		plano_cam.projection = Camera3D.PROJECTION_ORTHOGONAL
		plano_cam.cull_mask = 1
		plano_cam.far = 90.0
		var e := Environment.new()
		e.background_mode = Environment.BG_COLOR
		e.background_color = Color("#0c0d11")
		e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
		e.ambient_light_color = Color("#fff4dc")
		e.ambient_light_energy = 0.75
		plano_cam.environment = e
		plano_vp.add_child(plano_cam)
	if casa.is_empty():
		plano.c = Vector2.ZERO
		plano.l = 2.0 * ((LADO_BASE if modo != "zona" else LADO_ZONA) + 5.0)
	else:
		plano.c = casa.lim.get_center()
		plano.l = maxf(casa.lim.size.x, casa.lim.size.y) + 2.0
	plano_cam.size = plano.l
	plano_cam.position = Vector3(plano.c.x, 50, plano.c.y)
	plano_cam.rotation_degrees = Vector3(-90, 0, 0)
	for x in lejanos:
		if is_instance_valid(x.n):
			x.n.visible = true
	plano_t = 4


func en_plano(p: Vector2) -> Vector2:
	# De metros a fraccion del dibujo del mapa.
	return (p - plano.c) / plano.l + Vector2(0.5, 0.5)


func cambia_clima(c := "") -> void:
	var antes := clima
	if c == "":
		var ps: Array = zona.get("climas", ["claro", "claro", "niebla", "lluvia", "tormenta"])
		c = ps[rng.randi() % ps.size()]
	clima = c
	clima_t = rng.randf_range(35.0, 85.0)
	var nieva := clima in ["nieve", "ventisca"]
	var agua := clima in ["lluvia", "tormenta", "acida"]
	llueve_m.set_shader_parameter("nieve", 1.0 if nieva else 0.0)
	llueve_m.set_shader_parameter("color", {"acida": Color(0.62, 0.9, 0.25, 0.55), "nieve": Color(0.95, 0.97, 1.0, 0.9), "ventisca": Color(0.95, 0.97, 1.0, 0.9)}.get(clima, Color(0.78, 0.86, 0.92, 0.6)))
	llueve_m.set_shader_parameter("sesgo", {"ventisca": 1.6, "tormenta": 0.55}.get(clima, 0.18))
	llueve.multimesh.visible_instance_count = {"tormenta": 420, "ventisca": 420, "nieve": 240}.get(clima, 300)
	llueve.set_meta("cae", nieva or agua)
	if antes != clima and modo in ["base", "zona"] and casa.is_empty():
		aviso("clima:" + clima)


func _el_tiempo(dt: float) -> void:
	clima_t -= dt
	if clima_t <= 0.0:
		cambia_clima()
	var fuera := casa.is_empty() and modo in ["base", "zona", "titulo"]
	llueve.visible = fuera and llueve.get_meta("cae", false)
	llueve.position = Vector3(cam.position.x, 0, cam.position.z - 8.0)
	llueve_m.set_shader_parameter("centro", llueve.position)
	viento = move_toward(viento, {"tormenta": 1.0, "ventisca": 1.2, "lluvia": 0.5}.get(clima, 0.25), dt * 0.3)
	amb.fog_density = move_toward(amb.fog_density, ({"niebla": 0.045, "ventisca": 0.034, "tormenta": 0.016, "acida": 0.02}.get(clima, 0.008)) if fuera else 0.004, dt * 0.012)
	fogonazo = maxf(0.0, fogonazo - dt * 3.5)
	# Lluvia o viento de fondo; dentro de las casas se oye apagado.
	var son_a: String = "lluvia" if clima in ["lluvia", "tormenta", "acida"] else ("viento" if clima in ["ventisca", "nieve", "niebla"] or noche else "")
	if son_a != "" and son.has(son_a) and ambiente.stream != son[son_a]:
		ambiente.stream = son[son_a]
		ambiente.play()
	ambiente.volume_db = move_toward(ambiente.volume_db, (-60.0 if son_a == "" or not modo in ["base", "zona"] else (-15.0 if fuera else -27.0)), dt * 14.0)
	if not fuera or modo == "titulo" or clima != "tormenta":
		return
	rayo_t -= dt
	if rayo_t < 1.3 and marca.is_empty():
		_marca_rayo()
	if rayo_t > 0.0:
		return
	# Cae un rayo cerca. En la base busca el metal: si da en el generador, regala corriente.
	rayo_t = rng.randf_range(5.0, 13.0)
	var p: Vector2 = marca.p
	if is_instance_valid(marca.n):
		marca.n.queue_free()
	if marca.o != null and marca.o.t in ["c_generador", "c_bateria", "c_poste", "c_torreta"]:
		st.gas = minf(100.0, st.gas + 12.0)
		aviso("rayo_bueno")
	marca = {}
	fogonazo = 1.0
	temblor = maxf(temblor, 0.4)
	suena("zap", -4, 0.5)
	suena("trueno", 2)
	var im := ImmediateMesh.new()
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLE_STRIP)
	for i in 12:
		var q := Vector3(p.x, i * 1.6, p.y) + (Vector3(rng.randf_range(-0.7, 0.7), 0, rng.randf_range(-0.4, 0.4)) if i > 0 else Vector3.ZERO)
		im.surface_add_vertex(q + Vector3(0.13, 0, 0))
		im.surface_add_vertex(q - Vector3(0.13, 0, 0))
	im.surface_end()
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color("#fff6c9")
	var mi := MeshInstance3D.new()
	mi.mesh = im
	mi.material_override = m
	mundo.add_child(mi)
	var tw := create_tween()
	tw.tween_property(m, "albedo_color:a", 0.0, 0.35)
	tw.tween_callback(mi.queue_free)
	for b in bichos.duplicate():
		if b.muere <= 0.0 and b.p.distance_to(p) < 2.6:
			_dana(b, 60.0, Vector2.ZERO, true)
	if jug.p.distance_to(p) < 1.6:
		herir(14.0, {"p": p})


# Que modelo pequeno hace de cada detalle del suelo, su altura y su tinte.
const FLORA := {"d_hierba": ["f_mata", 0.55, "#ffffff"], "d_seca": ["f_mata", 0.5, "#c9a86a"], "d_piedras": ["f_piedritas", 0.28, "#ffffff"], "d_flor": ["f_flor", 0.6, "#ffffff"], "d_huesos": ["f_huesos", 0.42, "#ffffff"],
	"d_ojos": ["f_arbusto_ojos", 0.7, "#ffffff"], "d_tocon": ["f_tocon", 0.55, "#ffffff"], "d_helecho": ["f_helecho", 0.7, "#ffffff"], "d_setas": ["f_setas", 0.45, "#ffffff"], "d_setas2": ["f_setas2", 0.7, "#ffffff"],
	"d_zarza": ["f_cactus", 0.8, "#ffffff"], "d_calabaza": ["f_calabaza", 0.55, "#ffffff"], "d_tumba": ["f_tumba", 0.95, "#ffffff"], "d_ladrillos": ["f_ladrillos", 0.35, "#ffffff"], "d_cristal": ["f_cristales", 0.7, "#ffffff"], "d_nieve": ["f_piedritas", 0.4, "#e8f2ff"]}


func siembra(lado: float, tipos: Array, n: int, semilla: int) -> void:
	# Detalles con volumen, repetidos por trozos de mapa para dibujar solo lo que se ve.
	var r2 := RandomNumberGenerator.new()
	r2.seed = semilla
	for t in tipos:
		if t in ["d_papeles", "d_hojas"]:
			_tirados(t, lado, n / 3, r2)
			continue
		var f: Array = FLORA.get(t, [])
		if f.is_empty() or not ResourceLoader.exists("res://m/%s.glb" % f[0]):
			continue
		if not modelos.has(f[0]):
			modelos[f[0]] = load("res://m/%s.glb" % f[0])
		var e: Node3D = modelos[f[0]].instantiate()
		var mi0: MeshInstance3D = e.find_children("*", "MeshInstance3D", true, false)[0]
		var malla: Mesh = mi0.mesh
		var mt := material(mi0.get_active_material(0).albedo_texture, 1.2 if t in ["d_setas2", "d_cristal", "d_ojos"] else 0.0)
		mt.set_shader_parameter("tinte", Color(f[2]))
		mt.set_shader_parameter("mece", 1.2 if t in ["d_hierba", "d_seca", "d_flor", "d_helecho", "d_zarza"] else 0.0)
		var tn := ShaderMaterial.new()
		tn.shader = tinta
		tn.set_shader_parameter("grosor", 1.9)
		tn.set_shader_parameter("mece", 1.2 if t in ["d_hierba", "d_seca", "d_flor", "d_helecho", "d_zarza"] else 0.0)
		mt.next_pass = tn
		for m in [mt, tn]:
			m.set_shader_parameter("viento", viento_dado)
			al_viento.append(weakref(m))
		e.free()
		var trozos := {}
		var cu: int = n if t in ["d_hierba", "d_seca", "d_nieve"] else (n / 2 if t == "d_piedras" else maxi(5, n / 8))
		for i in cu:
			var p := Vector2(r2.randf_range(-lado - 5, lado + 5), r2.randf_range(-lado - 6, lado + 4))
			var mal := false
			for k in 3:
				mal = estorbos.any(func(q): return q.p.distance_squared_to(p) < (q.r + 0.35) * (q.r + 0.35))
				if int(zona.get("via", 0)) == 1 and not t in ["d_piedras", "d_ladrillos", "d_huesos"]:
					mal = mal or minf(absf(fposmod(p.x + 15.0, 30.0) - 15.0), absf(fposmod(p.y + 19.0, 30.0) - 15.0)) < 5.1
				if not mal:
					break
				p = Vector2(r2.randf_range(-lado - 5, lado + 5), r2.randf_range(-lado - 6, lado + 4))
			if mal:
				continue
			var c := Vector2i((p / 15.0).floor())
			if not trozos.has(c):
				trozos[c] = []
			var es := float(f[1]) * r2.randf_range(0.75, 1.35)
			trozos[c].append(Transform3D(Basis(Vector3.UP, r2.randf() * TAU).scaled(Vector3(es, es, es)), Vector3(p.x, -0.02, p.y)))
		for c in trozos:
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = malla
			mm.instance_count = trozos[c].size()
			for i in trozos[c].size():
				mm.set_instance_transform(i, trozos[c][i])
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.material_override = mt
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mundo.add_child(mi)
			lejanos.append({"n": mi, "p": (Vector2(c) + Vector2(0.5, 0.5)) * 15.0, "r": 7.0})


func _tirados(t: String, lado: float, n: int, r2: RandomNumberGenerator) -> void:
	# Hojas y papeles: estan tumbados en el suelo, como tiene que ser.
	var tx: Texture2D = load("res://d/%s.png" % t)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var q := PlaneMesh.new()
	q.size = Vector2(0.55 * tx.get_width() / tx.get_height(), 0.55)
	mm.mesh = q
	mm.instance_count = n
	for i in n:
		mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, r2.randf() * TAU).scaled(Vector3.ONE * r2.randf_range(0.7, 1.2)), Vector3(r2.randf_range(-lado, lado), 0.015 + 0.0004 * i, r2.randf_range(-lado, lado))))
	var mt := ShaderMaterial.new()
	mt.shader = load("res://recorte.gdshader")
	mt.set_shader_parameter("tex", tx)
	mt.set_shader_parameter("mece", 0.0)
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = mt
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mundo.add_child(mi)


func _cielo(dt: float) -> void:
	# Tarde: naranja. Noche: casi negro, para que mande la electricidad.
	var u := 1.0 if noche or modo == "titulo" or not casa.is_empty() else smoothstep(DIA * 0.72, DIA, reloj)
	var base := Color(zona.get("cielo", "#7f8894"))
	var c := base.lerp(Color("#6b3a2a"), sin(u * PI) * 0.7).lerp(Color("#05060c"), u)
	amb.background_color = amb.background_color.lerp(c, dt * 2.0)
	amb.fog_light_color = amb.background_color
	amb.ambient_light_color = Color("#7f95a0").lerp(Color("#2a3570"), u)
	amb.ambient_light_energy = lerpf(0.34, 0.6 if asedio else 0.34, u)
	sol.light_color = Color("#d5e0dc").lerp(Color("#ff8a4a"), sin(u * PI)).lerp(Color("#5a78d8"), u)
	sol.light_energy = lerpf(0.5, 0.1, u)
	if jug.has("luz"):
		jug.luz.light_energy = lerpf(0.0, 9.0, u)
		jug.halo.light_energy = lerpf(0.0, 2.2, u)
	_el_tiempo(dt)
	if absf(viento - viento_dado) > 0.04:
		viento_dado = viento
		al_viento = al_viento.filter(func(m): return m.get_ref() != null)
		for m in al_viento:
			m.get_ref().set_shader_parameter("viento", viento)
	if fogonazo > 0.0:
		sol.light_energy = lerpf(sol.light_energy, 2.2, fogonazo)
		sol.light_color = sol.light_color.lerp(Color("#dfe9ff"), fogonazo)
	if clima in ["tormenta", "acida", "ventisca"]:
		amb.ambient_light_energy *= 0.85
		amb.ambient_light_color = amb.ambient_light_color.lerp({"acida": Color("#8fae4a"), "ventisca": Color("#b8c9e0")}.get(clima, Color("#4a5a78")), 0.35)
	if not casa.is_empty():
		amb.background_color = Color("#030305")
		amb.fog_light_color = amb.background_color
		amb.ambient_light_energy = 0.8
		sol.light_energy = 0.0


func _destapa(dt: float) -> void:
	# Lo alto que queda entre la camara y el personaje se vuelve de trama.
	for t in tapan:
		var dz: float = t.p.y - jug.p.y
		var si: bool = modo != "titulo" and not obrando and dz > -t.r * 0.5 and dz < t.r + t.alto * 0.85 and absf(t.p.x - jug.p.x) < t.r + 0.9
		var v := move_toward(float(t.v), 0.72 if si else 0.0, dt * 3.5)
		if v != t.v:
			t.v = v
			for m in t.mats:
				m.set_shader_parameter("hueco", v)


func _camara(dt: float) -> void:
	_destapa(dt)
	var c := Vector3(jug.p.x, 0.8, jug.p.y) + Vector3(mirar.x, 0, mirar.y) * 0.8
	var lejos := Vector3(0, 12.2, 9.6)
	if not casa.is_empty():
		lejos = Vector3(0, 10.6, 6.6)
	elif asedio and modo == "base":
		# En el asedio se ve mas campo: hay que mandar, no solo pegar.
		lejos *= 1.42
	if obrando:
		c = Vector3(cam_obra.x, 0.4, cam_obra.y)
		lejos = Vector3(0, 14.5, 8.0) * zoom_obra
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
