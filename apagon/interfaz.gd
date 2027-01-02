extends Control
# Toda la interfaz se dibuja en cada imagen y las zonas tocables se apuntan a la vez.
# Asi se puede mover con un dedo y pegar con otro.

var j: Node
var panel := ""
var pestana := 0
var destino := ""
var motivo := ""
var zonas: Array = []
var dedos := {}
var palo := -1
var palo_c := Vector2.ZERO
var palo_p := Vector2.ZERO
var baja := 0.0
var tope_baja := 0.0
var esc := 1.0
var W := 1280.0
var H := 720.0
var tex := {}
var cinta := 0.0
var cinta_tope := 0.0
var pellizco := 0.0
var mapa_zoom := 1.0
var sel := 0
var quien := 0
var antes_de := ""
var fuente: Font
var gorda: Font
var logo: Font
const T := {"base": "Tu base", "llena": "Mochila llena", "plomos": "¡Han saltado los plomos!", "noche": "Cae la noche", "asedio": "¡ASEDIO!", "asedio_fuera": "¡Atacan tu base! Vuelve", "sin_defensa": "Nadie defendió la base", "nivel": "¡Subes de nivel!", "dormir": "Dormir hasta mañana", "amanece": "Has visto amanecer",
	"sin_chatarra": "Te falta chatarra", "sin_gasolina": "No te queda gasolina", "sin_balas": "Sin cartuchos", "rescatado": "Alguien se une a tu base",
	"botin": "Registrar", "salida": "Volver a la base", "mochila": "Recuperar mochila", "rescate": "Rescatar", "reparar": "Reparar", "rearmar": "Subir los plomos",
	"repostar": "Echar gasolina", "comerciar": "Comerciar", "apagar": "Apagar", "encender": "Encender",
	"entrar": "Entrar", "fuera": "Salir a la calle", "cofre": "Abrir el arcón", "sentarse": "Sentarte a cenar", "plomos_casa": "Subir los plomos", "tienda": "Comerciar", "encargo": "Hablar", "recluta": "Pedirle que venga (4 conservas y 4 de agua)",
	"lobo": "Darle de comer (3 conservas)", "investigar": "Ver los planos", "mejora": "Mejorado", "lobo_si": "El lobo te sigue", "lobo_hambre": "Tiene hambre: trae 3 conservas", "falta_comida": "Te falta comida para el viaje", "sin_plaza": "No hay sitio: construye una cabaña",
	"amigo_nivel": "Tu compañero mejora", "rayo_bueno": "¡Un rayo recarga tu base!", "alianza": "Villa Candil luchará contigo",
	"sofocar": "¡Apagar el fuego! (1 de agua)", "calmar": "Hablar hasta que se calme", "ruina": "Reconstruir", "recoger_taller": "Recoger", "abrir": "Ver", "sin_agua": "No te queda agua", "falta_rehacer": "Te faltan materiales para rehacerlo", "calmado": "Se ha calmado", "no_escucha": "No te escucha. Insiste", "tumbado": "¡Te arrastran dentro!", "arde": "¡Arde un edificio!",
	"talar": "Talar", "picar": "Picar", "coger": "Recoger", "nido": "Quemar el nido", "fuerte": "Forzar la caja (hace ruido)", "nido_fuera": "¡Nido destruido!",
	"hambre30": "Tienes hambre: come algo", "hambre12": "¡Te estás quedando sin fuerzas! Come ya", "hambre0": "¡TE MUERES DE HAMBRE!", "sed30": "Tienes sed: bebe algo", "sed12": "¡Estás deshidratado! Bebe ya", "sed0": "¡TE MUERES DE SED!", "vida_baja": "¡Te queda poca vida! Cúrate o huye"}
const GRUPOS := [["defensa", "Defensa"], ["prod", "Talleres"], ["luz", "Luz"], ["vida", "Vida"], ["oficio", "Mesas"], ["gente", "Gente"], ["adorno", "Adornos"]]
const AMBAR := Color("#ffb52e")
const HUESO := Color("#ece3d0")
const GRIS := Color("#9a958a")
const ROJO := Color("#e2503f")
const VERDE := Color("#8fce6a")
const AZUL := Color("#69c9ee")


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	for f in ResourceLoader.list_directory("res://ui"):
		tex[f.get_basename()] = load("res://ui/" + f)
	gorda = load("res://letra/titulo.ttf")
	logo = load("res://letra/logo.ttf")
	fuente = load("res://letra/texto.ttf")


func _process(_d: float) -> void:
	queue_redraw()


func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		var p: Vector2 = get_canvas_transform().affine_inverse() * e.position
		if e.pressed:
			dedos[e.index] = {"p": p, "ini": p, "id": "", "baja": baja}
			for i in range(zonas.size() - 1, -1, -1):
				if zonas[i].r.has_point(p):
					dedos[e.index].id = zonas[i].id
					break
			var id: String = dedos[e.index].id
			if j.obrando and panel == "":
				_toca_obra(e.index, p)
			elif id == "pegar":
				j.pide_pegar = true
			elif id == "usar":
				j.pide_usar = true
			elif id == "" and panel == "" and j.escena.is_empty() and p.x < W * 0.5 and palo < 0 and j.modo in ["base", "zona"]:
				palo = e.index
				palo_c = p
				palo_p = p
		elif dedos.has(e.index):
			var d: Dictionary = dedos[e.index]
			dedos.erase(e.index)
			if d.has("obra") and d.id == "" and d.p.distance_to(d.ini) < 18.0 and dedos.is_empty():
				var g: Vector2 = j.suelo_en(d.p)
				if not j.ghost.is_empty():
					j.mueve_ghost(g)
				else:
					j.elegida = j.obra_en(g)
				j.suena("zap", -24, 1.8)
				return
			if palo == e.index:
				palo = -1
				j.mov = Vector2.ZERO
			if d.id == "" and d.p.distance_to(d.ini) < 16.0 and panel == "" and j.modo == "base" and not j.obrando and j.escena.is_empty() and j.charla.is_empty() and j.paso_p < 0:
				_toque_mundo(d.p)
			if d.id == "pegar":
				j.pide_pegar = false
			elif d.id == "usar":
				j.pide_usar = false
			elif d.id != "" and d.p.distance_to(d.ini) < 26.0:
				j.suena("zap", -22, 1.8)
				toca(d.id)
	elif e is InputEventScreenDrag and dedos.has(e.index):
		var p2: Vector2 = get_canvas_transform().affine_inverse() * e.position
		var antes: Vector2 = dedos[e.index].p
		dedos[e.index].p = p2
		if dedos[e.index].has("obra"):
			_arrastra_obra(e.index, antes, p2)
			return
		if e.index == palo:
			palo_p = p2
			var v := palo_p - palo_c
			if v.length() > 85.0:
				palo_c += v - v.limit_length(85.0)
			j.mov = (v / 70.0).limit_length(1.0)
		elif panel != "":
			baja = clampf(dedos[e.index].baja - (p2.y - dedos[e.index].ini.y), 0.0, tope_baja)
	elif e is InputEventKey and OS.has_feature("editor"):
		var q := Vector2(Input.get_axis("ui_left", "ui_right"), Input.get_axis("ui_up", "ui_down"))
		if palo < 0:
			j.mov = q
		j.pide_pegar = Input.is_key_pressed(KEY_SPACE)
		j.pide_usar = Input.is_key_pressed(KEY_E)


func _toque_mundo(p: Vector2) -> void:
	# Tocar a alguien o un edificio abre su ficha.
	for h in j.pueblo.cuerpos:
		if h.n.visible and h.n.scale.x > 0.5 and j.cam.unproject_position(Vector3(h.p.x, h.y + 0.9, h.p.y)).distance_to(p) < 46.0:
			quien = int(h.g.id)
			antes_de = ""
			panel = "persona"
			baja = 0.0
			return
	var o = j.obra_en(j.suelo_en(p))
	if o != null and o.t != "c_generador":
		abre_obra(o)


func abre_obra(o: Dictionary) -> void:
	sel = int(o.id)
	panel = "edificio"
	baja = 0.0


func _toca_obra(i: int, p: Vector2) -> void:
	# Modo obra: el dedo mueve la pieza si la toca; si no, mueve la camara. Dos dedos acercan o alejan.
	var d: Dictionary = dedos[i]
	d.obra = "camara"
	if p.y > H - 158.0:
		d.obra = "cinta"
		d.ci = cinta
	elif d.id != "":
		d.obra = "boton"
	elif not j.ghost.is_empty():
		var g: Vector2 = j.suelo_en(p)
		if g.distance_to(j.ghost.p) < float(j.D.obras[j.ghost.t].r) + 1.3 or g.distance_to(j.ghost.p - Vector2(0, 1.0)) < 1.4:
			d.obra = "pieza"
			d.dif = j.ghost.p - g
	var libres := dedos.values().filter(func(q): return q.get("obra", "") in ["camara", "pieza"])
	if libres.size() == 2:
		for q in libres:
			q.obra = "camara"
			q.id = "-"
		pellizco = libres[0].p.distance_to(libres[1].p)


func _arrastra_obra(i: int, antes: Vector2, p: Vector2) -> void:
	var d: Dictionary = dedos[i]
	match d.obra:
		"cinta":
			cinta = clampf(d.ci - (p.x - d.ini.x), 0.0, cinta_tope)
		"pieza":
			j.mueve_ghost(j.suelo_en(p) + d.dif)
			# Cerca del borde de la pantalla la camara acompana.
			var m := Rect2(0, 0, W, H).grow_individual(-120, -90, -120, -210)
			if not m.has_point(p):
				j.cam_obra += (p - Vector2(W, H) / 2.0).normalized() * 0.12
		"camara":
			var libres := dedos.values().filter(func(q): return q.get("obra", "") == "camara")
			if libres.size() == 2:
				var n: float = libres[0].p.distance_to(libres[1].p)
				j.zoom_obra = clampf(j.zoom_obra * pellizco / maxf(n, 20.0), 0.6, 2.1)
				pellizco = n
				j.cam_obra -= (j.suelo_en(p) - j.suelo_en(antes)) * 0.5
			elif d.p.distance_to(d.ini) > 14.0:
				j.cam_obra -= j.suelo_en(p) - j.suelo_en(antes)
			var l: float = j.LADO_BASE
			j.cam_obra = j.cam_obra.clamp(Vector2(-l, -l), Vector2(l, l))


func toca(id: String) -> void:
	var a := id.split(":")
	match a[0]:
		"abre":
			panel = "" if panel == a[1] else a[1]
			baja = 0.0
			pestana = 0
			destino = ""
			j.cierra_obra() if j.obrando else j.soltar_obra()
		"cierra":
			if panel == "persona" and antes_de != "":
				panel = antes_de
				antes_de = ""
			elif panel == "llegan":
				panel = ""
			else:
				panel = ""
			if j.modo == "base" and panel == "" and not j.st.premio.is_empty():
				panel = "premio"
			elif j.modo == "base" and panel == "" and a.size() == 1 and not j.noche:
				j.guardar()
		"modo":
			panel = ""
			j.modo_nuevo = a[1]
			j.empezar(false)
		"ola":
			j.ola.t = 0.01
		"recoge":
			j.pueblo.recoge(j.pueblo.obra_id(int(a[1])))
			j.mision()
		"recogetodo":
			j.pueblo.recoge_todo()
		"persona":
			quien = int(a[1])
			antes_de = panel
			panel = "persona"
			baja = 0.0
		"pon_en":
			# Meter en el edificio al mejor que este libre.
			var ob: Dictionary = j.pueblo.obra_id(sel)
			var me = null
			for g in j.st.gente:
				if int(g.puesto) <= 0 and not g.n in j.st.van and (me == null or j.pueblo.encaja(g, ob) > j.pueblo.encaja(me, ob)):
					me = g
			if me != null and j.pueblo.en(ob).size() < j.pueblo.plazas(ob):
				j.pueblo.asigna(me, sel)
				j.mision()
			else:
				j.suena("fallo", -8)
		"saca":
			j.pueblo.asigna(j.pueblo.de_id(int(a[1])), 0)
		"destino":
			j.pueblo.asigna(j.pueblo.de_id(quien), int(a[1]))
			panel = "persona"
			j.mision()
		"elige":
			panel = "destinos"
			baja = 0.0
		"colocar":
			j.pueblo.coloca_todos()
			j.mision()
		"rehacer":
			j.rehace_todo()
		"subir":
			var oo: Dictionary = j.pueblo.obra_id(sel)
			if not oo.is_empty():
				j.mejora(oo)
		"entrena":
			j.pueblo.entrena(j.pueblo.de_id(quien))
		"encierra":
			j.pueblo.encierra(j.pueblo.de_id(quien))
			panel = ""
		"echa":
			var ge: Dictionary = j.pueblo.de_id(quien)
			if not ge.is_empty():
				j.pueblo.quita(ge)
			panel = "gente"
		"acepta":
			j.pueblo.acepta(int(a[1]), true)
			if j.st.llega.is_empty():
				panel = ""
		"rechaza":
			j.pueblo.acepta(int(a[1]), false)
			if j.st.llega.is_empty():
				panel = ""
		"premia":
			j.premia(int(a[1]))
			panel = "llegan" if not j.st.llega.is_empty() else ""
		"pest":
			pestana = int(a[1])
			baja = 0.0
			cinta = 0.0
		"sigue":
			j.empezar(true)
		"nueva":
			if j.hay_partida() and panel != "borrar":
				panel = "borrar"
			else:
				panel = "modos"
		"obra":
			j.elegir_obra(a[1])
			if not j.ghost.is_empty():
				panel = ""
		"hacer":
			j.hacer(a[1])
		"equipa":
			j.equipa(a[1])
		"come":
			j.consume(a[1])
		"zona":
			destino = a[1]
		"viaja":
			for z in j.D.zonas:
				if z.id == destino:
					panel = ""
					j.viajar(z, a[1] == "corre")
		"aprende":
			j.aprende(a[1])
		"investiga":
			j.investiga(a[1])
		"arregla":
			j.arregla(a[1])
		"compra":
			j.compra(int(a[1]))
		"entrega":
			j.entrega()
		"lleva":
			j.lleva(j.pueblo.de_id(int(a[1])).n)
		"mejora":
			j.mejora()
		"sube":
			j.mejora(j.elegida)
			j.elegida = null
		"lanza":
			j.lanza()
		"escena":
			if j.escena_t > 0.4:
				j.pasa_escena()
		"salta":
			j.escena = []
			j.charla = []
			j.st.bolsa = {}
			j.empieza_base()
		"gira":
			j.gira_obra()
		"pon":
			j.confirma_obra()
		"quita":
			j.soltar_obra()
		"obrar":
			panel = ""
			cinta = 0.0
			pestana = 0
			if j.obrando:
				j.cierra_obra()
			else:
				j.abre_obra()
		"coge":
			j.coge_obra()
		"vende":
			j.vende_obra()
		"suelta":
			j.elegida = null
		"radio":
			j.charla.pop_front()
			j.charla_t = 0.0
		"levanta":
			j.levantarse()
		"trato":
			var t: Dictionary = j.mercader.tratos[int(a[1])]
			if j.puede({t.pide: t.np}):
				j.paga({t.pide: t.np})
				j.gana(t.da, t.nd)
				j.mercader.tratos.remove_at(int(a[1]))
		"titulo":
			panel = ""
			if j.modo == "base" and not j.noche:
				j.guardar()
			j.modo = "titulo"
			j.nueva()
			j.montar_base()


# ---------------------------------------------------------------- piezas de dibujo

func txt(p: Vector2, s: String, t: int, c := HUESO, al := 0, f: Font = null, borde := true) -> void:
	var fu := gorda if f == null else f
	var an := fu.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, t).x
	var q := p - Vector2(an * [0.0, 0.5, 1.0][al], 0)
	if borde:
		draw_string_outline(fu, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, t, maxi(4, int(t * 0.28)), Color(0.03, 0.03, 0.05, c.a))
	draw_string(fu, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, t, c)


func parrafo(p: Vector2, s: String, an: float, t: int, c := HUESO) -> float:
	draw_multiline_string(fuente, p + Vector2(0, t), s, HORIZONTAL_ALIGNMENT_LEFT, an, t, -1, c)
	return fuente.get_multiline_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, an, t).y


func icono(id: String, c: Vector2, l: float, a := 1.0) -> void:
	var k := id if id.begins_with("a_") or id.begins_with("c_") or id.begins_with("b_") or id.begins_with("m_") or id.begins_with("h_") or id.begins_with("u_") else "i_" + id
	if tex.has(k):
		var t: Texture2D = tex[k]
		var s := t.get_size() * (l / maxf(t.get_width(), t.get_height()))
		draw_texture_rect(t, Rect2(c - s / 2.0, s), false, Color(1, 1, 1, a))


func marco(r: Rect2, id := "u_panel", m := 0.13, tinte := Color.WHITE) -> void:
	# Nueve trozos: las esquinas pintadas no se estiran.
	if not tex.has(id):
		draw_rect(r, Color("#17181d") * tinte)
		draw_rect(r, AMBAR.darkened(0.4) * tinte, false, 2.0)
		return
	var t: Texture2D = tex[id]
	var s := t.get_size()
	var b := s.y * m
	var d := minf(minf(r.size.y, r.size.x) * 0.3, b * 0.42)
	var xs := [0.0, b, s.x - b, s.x]
	var ys := [0.0, b, s.y - b, s.y]
	var xd := [r.position.x, r.position.x + d, r.end.x - d, r.end.x]
	var yd := [r.position.y, r.position.y + d, r.end.y - d, r.end.y]
	for a in 3:
		for c in 3:
			draw_texture_rect_region(t, Rect2(xd[a], yd[c], xd[a + 1] - xd[a], yd[c + 1] - yd[c]), Rect2(xs[a], ys[c], xs[a + 1] - xs[a], ys[c + 1] - ys[c]), tinte)


func boton(r: Rect2, id: String, s: String, t := 26, si := true) -> void:
	var baja_: bool = false
	for d in dedos.values():
		baja_ = baja_ or d.id == id
	var q := r.grow(-3.0) if baja_ else r
	marco(q, "u_boton", 0.25, Color.WHITE if si else Color(0.45, 0.45, 0.5))
	txt(q.get_center() + Vector2(0, t * 0.36), s, t, AMBAR if si else GRIS, 1)
	zonas.append({"r": r, "id": id})


func redondo(c: Vector2, rad: float, id: String, ic: String, a := 1.0) -> void:
	for d in dedos.values():
		if d.id == id:
			rad *= 0.92
	if tex.has("u_redondo"):
		icono("u_redondo", c, rad * 2.0, a)
	else:
		draw_circle(c, rad, Color(0.08, 0.08, 0.1, 0.8 * a))
		draw_arc(c, rad, 0, TAU, 40, AMBAR * Color(1, 1, 1, a), 3.0)
	icono(ic, c, rad * 1.15, a)
	zonas.append({"r": Rect2(c - Vector2(rad, rad) * 1.12, Vector2(rad, rad) * 2.24), "id": id})


func barra(r: Rect2, u: float, c: Color, ic: String) -> void:
	draw_rect(r.grow(3), Color(0.03, 0.03, 0.05, 0.85))
	draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(u, 0, 1), r.size.y)), c)
	draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(u, 0, 1), r.size.y * 0.35)), Color(1, 1, 1, 0.18))
	icono(ic, Vector2(r.position.x - 17, r.get_center().y), 34)


# ---------------------------------------------------------------- pantallas

func _draw() -> void:
	zonas.clear()
	size = get_viewport_rect().size
	W = size.x
	H = size.y
	if j == null or j.jug.is_empty():
		return
	match j.modo:
		_ when not j.escena.is_empty():
			_escena()
		"titulo":
			_titulo()
			if panel == "modos":
				_panel()
		"muerto":
			_muerto()
		"viaje":
			_mundo(false)
		_ when j.obrando:
			_obrar()
			_aviso()
		_:
			_flotante()
			_hud()
			if panel != "":
				_panel()
			elif j.charla.size() > 0:
				_radio()
			_aviso()


func _sombra(y: float, a: float) -> void:
	var c := Color(0.02, 0.018, 0.025, 0.0)
	var d := Color(0.02, 0.018, 0.025, a)
	draw_polygon(PackedVector2Array([Vector2(0, y), Vector2(W, y), Vector2(W, H), Vector2(0, H)]), PackedColorArray([c, c, d, d]))


func _escena() -> void:
	var e: Dictionary = j.escena[0]
	draw_rect(Rect2(Vector2.ZERO, size), Color.BLACK)
	var u := clampf(j.escena_t * 1.4, 0, 1)
	if tex.has(e.i):
		var t: Texture2D = tex[e.i]
		var z: Vector2 = t.get_size() * maxf(W / t.get_width(), H / t.get_height()) * (1.03 + 0.006 * j.escena_t)
		draw_texture_rect(t, Rect2((size - z) / 2.0, z), false, Color(u, u, u))
	_sombra(H * 0.62, 0.95)
	var s: String = e.t.substr(0, int(j.escena_t * 38.0))
	var al := fuente.get_multiline_string_size(e.t, HORIZONTAL_ALIGNMENT_LEFT, W - 300, 32).y
	parrafo(Vector2(150, H - 52 - al), s, W - 300, 32)
	txt(Vector2(W - 60, H - 22), "Toca para seguir", 20, AMBAR, 2, fuente)
	zonas.append({"r": Rect2(Vector2.ZERO, size), "id": "escena"})
	if j.paso_p >= 0:
		boton(Rect2(W - 210, 24, 180, 60), "salta", "Saltar", 24)


func _titulo() -> void:
	if tex.has("e_portada"):
		var t: Texture2D = tex.e_portada
		var s := t.get_size() * maxf(W / t.get_width(), H / t.get_height()) * (1.04 + 0.02 * sin(Time.get_ticks_msec() * 0.0003))
		var tiembla := 0.82 + 0.18 * float(randf() > 0.04)
		draw_texture_rect(t, Rect2((size - s) / 2.0, s), false, Color(tiembla, tiembla, tiembla))
	_sombra(H * 0.5, 0.8)
	txt(Vector2(64, 150), "APAGÓN", 140, HUESO, 0, logo)
	txt(Vector2(70, 196), "Lo que hay en la oscuridad solo teme a la corriente", 25, AMBAR, 0, fuente)
	if j.cierre != "":
		txt(Vector2(70, 236), "La última vez se cerró solo: " + j.cierre + ". Haz una captura y pásamela", 21, ROJO, 0, fuente)
	if panel == "borrar":
		txt(Vector2(W / 2, H - 170), "Empezar de cero borra tu base. ¿Seguro?", 32, HUESO, 1)
		boton(Rect2(W / 2 - 320, H - 135, 300, 78), "nueva", "Borrar y empezar")
		boton(Rect2(W / 2 + 20, H - 135, 300, 78), "cierra", "Conservar mi base")
	elif j.hay_partida():
		boton(Rect2(64, H - 135, 330, 86), "sigue", "Seguir", 34)
		boton(Rect2(420, H - 127, 270, 70), "nueva", "Partida nueva")
	else:
		boton(Rect2(64, H - 135, 330, 86), "nueva", "Encender", 34)


func _muerto() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.06, 0, 0, 0.72))
	txt(Vector2(W / 2, H * 0.27), "SE HA IDO LA LUZ", 96, ROJO, 1, logo)
	# Lo primero, de que has muerto.
	var ca: String = j.causa
	var t := "El generador ha caído"
	var ic := "c_generador"
	var con := "Repáralo antes de que llegue a cero: la mano y una chatarra."
	if motivo != "generador":
		if ca.begins_with("bicho:"):
			ic = ca.substr(6)
			t = "Te ha matado: " + j.D.bichos[ic].n
			con = "No dejes que te rodeen: pega, da un paso atrás y usa vendas."
		else:
			ic = {"sed": "sed", "hambre": "hambre", "rayo": "rayo"}.get(ca, "vida")
			t = {"sed": "Has muerto de sed", "hambre": "Has muerto de hambre", "rayo": "Te ha caído un rayo"}.get(ca, "Has muerto")
			con = {"sed": "Lleva agua o bayas encima. Un pozo en la base da agua cada mañana.", "hambre": "Recoge bayas y manzanas, caza y asa la carne en una hoguera.", "rayo": "Cuando veas un aro amarillo en el suelo, apártate."}.get(ca, "")
	icono(ic, Vector2(W / 2 - gorda.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 46).x / 2.0 - 54, H * 0.385), 86)
	txt(Vector2(W / 2, H * 0.405), t, 46, HUESO, 1)
	txt(Vector2(W / 2, H * 0.475), con, 26, AMBAR, 1, fuente)
	var s: String = {"generador": "Las obras quedan dañadas.", "zona": "Tu mochila se ha quedado en el sitio donde caíste. Puedes volver a por ella.", "noche": "Tu base sigue ahí, pero está dañada."}.get(motivo, "")
	txt(Vector2(W / 2, H * 0.53), s, 24, HUESO, 1, fuente)
	txt(Vector2(W / 2, H * 0.58), "Día %d · %d monstruos vencidos" % [int(j.st.dia), int(j.st.total)], 23, GRIS, 1, fuente)
	boton(Rect2(W / 2 - 170, H * 0.64, 340, 86), "levanta", "Levantarse", 34)


# ---------------------------------------------------------------- modo obra

func _linea_suelo(a: Vector2, b: Vector2, co: Color, g := 2.0) -> void:
	draw_line(j.cam.unproject_position(Vector3(a.x, 0.03, a.y)), j.cam.unproject_position(Vector3(b.x, 0.03, b.y)), co, g, true)


func _corro(p: Vector2, r: float, co: Color, lleno := 0.0) -> void:
	var ps := PackedVector2Array()
	for i in 33:
		var q := p + Vector2.from_angle(TAU * i / 32.0) * r
		ps.append(j.cam.unproject_position(Vector3(q.x, 0.03, q.y)))
	if lleno > 0.0:
		draw_colored_polygon(ps.slice(0, 32), Color(co, lleno))
	draw_polyline(ps, co, 3.0, true)


func _obrar() -> void:
	var g: Dictionary = j.ghost
	if not g.is_empty():
		var d: Dictionary = j.D.obras[g.t]
		var si: bool = j.cabe(g.t, g.p)
		var c0: Vector2 = g.p.round()
		for i in range(-6, 7):
			var a := 0.34 * (1.0 - absf(i) / 7.0)
			_linea_suelo(c0 + Vector2(i, -6), c0 + Vector2(i, 6), Color(HUESO, a), 1.5)
			_linea_suelo(c0 + Vector2(-6, i), c0 + Vector2(6, i), Color(HUESO, a), 1.5)
		_corro(g.p, d.r, VERDE if si else ROJO, 0.28)
		if d.has("alcance"):
			_corro(g.p, d.alcance, Color(AMBAR, 0.6))
		elif g.t == "c_torreta":
			_corro(g.p, 7.5, Color(AZUL, 0.6))
		elif g.t == "c_foco":
			_corro(g.p, 6.2, Color(AMBAR, 0.6), 0.08)
		var pt: Vector2 = j.cam.unproject_position(Vector3(g.p.x, float(d.alto) + 0.3, g.p.y))
		if not si:
			txt(pt - Vector2(0, 12), "Aquí no cabe", 24, ROJO, 1)
		elif float(d.kw) > 0:
			var co: bool = j.conecta(g.t, g.p)
			txt(pt - Vector2(0, 12), "Con corriente" if co else "Sin cable: acércalo o pon un poste", 22, VERDE if co else ROJO, 1)
		var pb: Vector2 = j.cam.unproject_position(Vector3(g.p.x, 0, g.p.y)) + Vector2(0, 74)
		pb = pb.clamp(Vector2(150, 120), Vector2(W - 150, H - 215))
		redondo(pb + Vector2(-98, 0), 42, "quita", "no")
		redondo(pb, 42, "gira", "girar")
		redondo(pb + Vector2(98, 0), 46, "pon", "ok", 1.0 if si else 0.45)
	elif j.elegida != null and is_instance_valid(j.elegida.n):
		var o: Dictionary = j.elegida
		_corro(o.p, float(o.d.r) + 0.15, AMBAR, 0.2)
		var q: Vector2 = j.cam.unproject_position(Vector3(o.p.x, 0, o.p.y)) + Vector2(0, 78)
		q = q.clamp(Vector2(230, 190), Vector2(W - 230, H - 215))
		txt(q - Vector2(0, 52), "%s · nivel %d · %d/%d" % [o.d.n, int(o.nv), int(o.hp), int(o.hpmax)], 23, HUESO, 1)
		if o.t == "c_generador":
			txt(q, "El generador no se puede mover", 21, GRIS, 1, fuente)
		else:
			redondo(q + Vector2(-144, 0), 40, "coge", "mover")
			redondo(q + Vector2(-48, 0), 40, "gira", "girar")
			if int(o.nv) < j.nivel_max(o):
				var cn: Dictionary = j.coste_nivel(o)
				redondo(q + Vector2(48, 0), 40, "sube", "martillo", 1.0 if j.puede(cn) else 0.45)
				_coste(q + Vector2(-90, 62), cn)
			redondo(q + Vector2(144, 0), 40, "vende", "no")
	# Barra de arriba
	if g.is_empty() and j.elegida == null:
		txt(Vector2(W / 2, 44), "Elige abajo qué construir, o toca algo tuyo para moverlo", 25, HUESO, 1, fuente)
	elif not g.is_empty():
		txt(Vector2(W / 2, 44), "Arrastra la pieza con el dedo. Con dos dedos, acerca o aleja", 25, HUESO, 1, fuente)
	boton(Rect2(W - 176, 18, 152, 62), "obrar", "Listo", 28)
	if j.asedio:
		txt(Vector2(W / 2, 80), "¡Te están atacando!", 26, ROJO, 1)
	# Cinta de abajo
	draw_rect(Rect2(0, H - 150, W, 150), Color(0.03, 0.03, 0.045, 0.86))
	draw_line(Vector2(0, H - 150), Vector2(W, H - 150), Color(AMBAR, 0.5), 2.0)
	zonas.append({"r": Rect2(0, H - 150, W, 150), "id": "-"})
	for i in GRUPOS.size():
		boton(Rect2(14 + i * 121, H - 202, 116, 50), "pest:%d" % i, GRUPOS[i][1], 21, pestana == i)
	var ks: Array = j.D.obras.keys().filter(func(x): return j.D.obras[x].get("g", "") == GRUPOS[pestana][0])
	var an := 172.0
	cinta_tope = maxf(0.0, ks.size() * an + 30.0 - W)
	cinta = minf(cinta, cinta_tope)
	for i in ks.size():
		var r := Rect2(16 + i * an - cinta, H - 142, an - 8, 134)
		if r.end.x < 0 or r.position.x > W:
			continue
		var ya: bool = j.sabe(ks[i])
		var ct: Dictionary = j.coste(ks[i])
		var falta_ay: bool = int(j.D.obras[ks[i]].get("ay", 0)) > j.nivel_ayto()
		var pu: bool = ya and j.puede(ct) and not falta_ay
		_ficha(r, pu)
		if not g.is_empty() and g.t == ks[i]:
			draw_rect(r, AMBAR, false, 4.0)
		icono(ks[i], r.position + Vector2(r.size.x / 2.0, 44), 78, 1.0 if pu else 0.45)
		txt(Vector2(r.get_center().x, r.position.y + 97), j.D.obras[ks[i]].n, 18, HUESO if pu else GRIS, 1)
		if falta_ay:
			txt(Vector2(r.get_center().x, r.end.y - 11), "Ayuntamiento %d" % int(j.D.obras[ks[i]].ay), 16, ROJO, 1, fuente)
		elif ya:
			var x := r.get_center().x - ct.size() * 26.0
			for k in ct:
				icono(k, Vector2(x + 12, r.end.y - 18), 24)
				txt(Vector2(x + 25, r.end.y - 11), str(int(ct[k])), 18, VERDE if j.cuanto(k) >= int(ct[k]) else ROJO, 0, fuente)
				x += 52.0
		else:
			txt(Vector2(r.get_center().x, r.end.y - 11), "Mesa de planos", 16, ROJO, 1, fuente)
		zonas.append({"r": r, "id": "obra:" + ks[i]})


# ---------------------------------------------------------------- mapa pequeno

func _lo_que_hay() -> Array:
	# [sitio, icono, tamano] de todo lo que merece salir en el mapa.
	var r := []
	for s in j.sitios:
		if s.hecho:
			continue
		var ic: String = {"entrar": "puerta", "salida": "c_refugio", "fuera": "puerta", "mochila": "mochila", "nido": "c_nido", "fuerte": "c_caja_fuerte", "cofre": "c_caja", "rescate": "gente", "recluta": "gente", "tienda": "h_tendera", "encargo": "h_viejo", "lobo": "b_lobo_montura", "dormir": "c_refugio"}.get(s.t, "")
		if s.t in ["picar", "coger"] and s.id in ["c_hierro", "c_cristales", "c_manzano", "c_arbusto"]:
			ic = {"c_hierro": "hierro", "c_cristales": "cristal", "c_manzano": "manzana", "c_arbusto": "bayas"}[s.id]
		if ic != "":
			r.append([s.p, ic, 0.8 if s.t in ["picar", "coger"] else 1.15])
	for o in j.obras:
		if o.t in ["c_generador", "c_torre", "c_torreta", "c_taller", "c_cabana", "c_ayuntamiento", "c_torre2", "c_tesla", "c_granja"]:
			r.append([o.p, o.t, 1.0])
	for b in j.bichos:
		if b.muere <= 0.0:
			r.append([b.p, b.t, 1.5 if b.d.has("jefe") else 0.95, not b.d.has("manso")])
	for a in j.amigos:
		r.append([a.p, "b_lobo_montura" if a.lobo else a.g.get("cara", "h_ingeniera"), 0.95])
	return r


func _marca_mapa(p: Vector2, x: Array, t: float) -> void:
	if x.size() > 3 and x[3]:
		icono("u_peligro", p, t * x[2] * 1.12)
	icono(x[1], p, t * x[2])


func _minimapa() -> void:
	if j.plano_vp == null:
		return
	var t: Texture2D = j.plano_vp.get_texture()
	var c := Vector2(W - 112, 112)
	var rad := 86.0
	var ve := 19.0
	var ps := PackedVector2Array()
	var us := PackedVector2Array()
	for i in 40:
		var v := Vector2.from_angle(TAU * i / 40.0)
		ps.append(c + v * rad)
		us.append(j.en_plano(j.jug.p + v * ve).clamp(Vector2(0.002, 0.002), Vector2(0.998, 0.998)))
	draw_circle(c, rad, Color("#0c0d11"))
	draw_colored_polygon(ps, Color(0.72, 0.76, 0.95) if j.noche else Color.WHITE, us, t)
	for x in _lo_que_hay():
		var v: Vector2 = (x[0] - j.jug.p) / ve * rad
		var fijo: bool = x[1] in ["c_refugio", "mochila"]
		if v.length() < rad - 11.0 or fijo:
			_marca_mapa(c + v.limit_length(rad - 11.0), x, 25.0)
	if j.asedio:
		for a in j.ola.lados:
			icono("calavera", c + Vector2(cos(a), sin(a)) * (rad - 14.0), 28)
	icono(str(j.st.get("cara", "h_electricista")), c - Vector2(0, 6), 36)
	icono("u_aro", c, rad * 2.44)
	zonas.append({"r": Rect2(c - Vector2(rad, rad), Vector2(rad, rad) * 2.0), "id": "abre:plano"})


func _p_plano(z: Rect2) -> void:
	# El mapa grande del sitio donde estas.
	var l := z.size.y + 34.0
	var r := Rect2(z.position.x - 6, z.position.y - 18, l, l)
	draw_rect(r.grow(5), Color("#0a0a0c"))
	draw_texture_rect(j.plano_vp.get_texture(), r, false, Color(0.72, 0.76, 0.95) if j.noche else Color.WHITE)
	var n := {}
	for x in _lo_que_hay():
		var p: Vector2 = r.position + j.en_plano(x[0]) * l
		if r.has_point(p):
			_marca_mapa(p, x, 27.0)
		var k: String = "malo" if x.size() > 3 and x[3] else x[1]
		n[k] = int(n.get(k, 0)) + 1
	var q: Vector2 = r.position + j.en_plano(j.jug.p) * l
	icono("h_electricista", q - Vector2(0, 8), 46.0 + 4.0 * sin(Time.get_ticks_msec() * 0.008))
	draw_rect(r, Color(AMBAR, 0.6), false, 3.0)
	var x0 := r.end.x + 34.0
	var y := z.position.y + 20.0
	for f in [["malo", "Monstruos", "u_peligro"], ["puerta", "Casas por registrar", "puerta"], ["c_nido", "Nidos", "c_nido"], ["c_caja_fuerte", "Cajas fuertes", "c_caja_fuerte"], ["gente", "Gente", "gente"], ["hierro", "Vetas de hierro", "hierro"], ["cristal", "Cristales", "cristal"], ["manzana", "Manzanos", "manzana"], ["bayas", "Arbustos con bayas", "bayas"], ["mochila", "Tu mochila perdida", "mochila"], ["c_refugio", "Tu base" if j.modo == "zona" else "Tu casa", "c_refugio"]]:
		if int(n.get(f[0], 0)) == 0:
			continue
		icono(f[2], Vector2(x0 + 18, y + 8), 40)
		txt(Vector2(x0 + 50, y + 17), f[1], 24, HUESO, 0, fuente)
		txt(Vector2(z.end.x - 6, y + 17), str(n[f[0]]), 26, AMBAR, 2)
		y += 46.0


func _flotante() -> void:
	var c: Camera3D = j.cam
	for b in j.bichos:
		if b.muere <= 0.0 and b.hp < b.hpmax and not b.d.has("jefe"):
			var p := c.unproject_position(b.n.position + Vector3(0, b.d.alto + 0.35, 0))
			draw_rect(Rect2(p - Vector2(24, 3), Vector2(48, 6)), Color(0, 0, 0, 0.7))
			draw_rect(Rect2(p - Vector2(23, 2), Vector2(46 * b.hp / b.hpmax, 4)), ROJO)
	for o in j.obras:
		var p2 := c.unproject_position(Vector3(o.p.x, o.d.alto + 0.4, o.p.y))
		if o.hp < o.hpmax * 0.95:
			draw_rect(Rect2(p2 - Vector2(28, 3), Vector2(56, 7)), Color(0, 0, 0, 0.7))
			draw_rect(Rect2(p2 - Vector2(27, 2), Vector2(54 * maxf(0, o.hp) / o.hpmax, 5)), VERDE)
		if o.d.kw > 0 and not o.con:
			txt(p2 - Vector2(0, 8), "Sin cable: pon un poste", 18, ROJO, 1, fuente)
	for m in j.amigos:
		var pa := c.unproject_position(m.n.position + Vector3(0, 2.3 if not m.lobo else 1.8, 0))
		txt(pa - Vector2(0, 6), "%s · %d" % [m.g.n, int(m.g.get("nv", 1))], 17, VERDE, 1, fuente)
		draw_rect(Rect2(pa - Vector2(25, 1), Vector2(50, 6)), Color(0, 0, 0, 0.7))
		draw_rect(Rect2(pa - Vector2(24, 0), Vector2(48 * maxf(0, m.hp) / m.hpmax, 4)), VERDE)
	for n in j.numeros:
		var p3 := c.unproject_position(n.p)
		txt(p3, n.t, 26, Color(n.c.r, n.c.g, n.c.b, clampf(n.v * 2.0, 0, 1)), 1)
	var s = j.cerca()
	var r: String = j.rotulo(s)
	if r != "" and panel == "" and not r in ["salida", "fuera"]:
		var al := 1.4 if not s.has("hpmax") else float(s.d.alto) + 0.7
		var p4 := c.unproject_position(Vector3(s.p.x, al, s.p.y))
		p4 = p4.clamp(Vector2(160, 150), Vector2(W - 160, H - 90))
		var pul := r in ["botin", "mochila", "rescate", "reparar", "rearmar", "repostar", "sentarse", "plomos_casa", "cofre", "talar", "picar", "coger"] and st_viajes() < 3
		txt(p4, T.get(r, r) + (" · mantén pulsada la mano" if pul else ""), 25, AMBAR, 1)
		if j.usando != null:
			draw_arc(p4 + Vector2(0, 34), 18, -PI / 2, -PI / 2 + TAU * clampf(j.uso_t / {"rearmar": 2.2}.get(r, s.get("s", 1.0)), 0, 1), 30, AMBAR, 7.0)


func st_viajes() -> int:
	return int(j.st.viajes)


func _guia() -> String:
	# Que hacer ahora mismo, mientras el jugador esta aprendiendo.
	match j.paso_p:
		0:
			return "Mueve el dedo por la izquierda. Acércate a la mesa y mantén pulsada la mano"
		2:
			return "Busca el cuadro de la luz y mantén pulsada la mano"
		3:
			return ""
		4:
			return "Vuelve al salón"
		5:
			return "¡Pégale! Toca la llave inglesa"
		6:
			return "Registra el sofá y sal por la puerta"
	if not j.casa.is_empty():
		return "Los que duermen no te oyen si vas despacio. Lo mejor está en el último cuarto" if int(j.st.dentro) < 2 else ""
	if j.zona.has("pueblo"):
		return "Aquí nadie muerde. Habla con la tendera y con el viejo" if int(j.st.encargo) == 0 else ""
	if j.noche and not j.asedio:
		return "Aquí estás a salvo: duerme en tu casa o sal de noche a por mejor botín" if j.modo == "base" else ("De noche hay más botín... y más bichos" if int(j.st.noches) < 3 else "")
	if j.noche:
		return "Sube los plomos si saltan y repara lo que se rompa" if int(j.st.asedios) < 2 else ""
	if j.modo == "zona":
		if int(j.st.viajes) > 1:
			return ""
		if j.sitios.filter(func(s): return s.hecho).size() < 3:
			return "Mantén pulsada la mano para registrar, talar y recoger. Toca el mapa para ver qué hay"
		return "Sigue la flecha para volver a tu base"
	if int(j.st.viajes) == 0:
		if int(j.st.get("recogido", 0)) < 5:
			return "Alrededor de tu base hay árboles, hierba y bayas: acércate y mantén pulsada la mano"
		if not "a_hacha" in j.st.armas and j.cuanto("cuerda") == 0:
			return "Abre la mochila y fabrica una cuerda y un hacha"
		return "Toca el botón del mapa y elige Barrio Norte"
	if int(j.st.viajes) < 12 and j.modo == "base":
		if j.tiene("c_ayuntamiento") == 0:
			return "Abre el martillo, pestaña Gente, y levanta el ayuntamiento"
		if j.pueblo.tope() == 0:
			return "Construye una cabaña: con camas, mañana llamará alguien a la puerta"
		if j.st.gente.any(func(g): return int(g.puesto) <= 0 and not g.n in j.st.van) and j.obras.any(func(o): return j.pueblo.plazas(o) > j.pueblo.en(o).size()):
			return "Toca un edificio y pon a alguien dentro"
	if int(j.st.puntos) > 0 and j.st.ramas.is_empty():
		return "Has subido de nivel: toca el rayo y elige qué aprender"
	if j.st.gas < 30.0 and j.cuanto("gasolina") > 0:
		return "Acércate al generador y mantén la mano para echar gasolina"
	return ""


func _flecha_base() -> void:
	var p := Vector2(0, j.LADO_ZONA - 3.0)
	if not j.casa.is_empty():
		p = j.casa.cuadro if j.paso_p in [2, 3] else (j.centro(j.casa.entrada) if j.paso_p == 4 else j.casa.salida)
	var v: Vector2 = p - j.jug.p
	var q: Vector2 = j.cam.unproject_position(Vector3(p.x, 0.6, p.y))
	var m := Rect2(0, 0, W, H).grow_individual(-120, -190, -120, -120)
	var dentro := m.has_point(q) and v.length() < 12.0
	var c := q - Vector2(0, 125) if dentro else m.get_center()
	var d := Vector2.DOWN if dentro else v.normalized()
	if not dentro:
		var e := m.size / 2.0
		c += d * minf(e.x / maxf(absf(d.x), 0.001), e.y / maxf(absf(d.y), 0.001))
	c += d * sin(Time.get_ticks_msec() * 0.006) * 6.0
	var l := d.orthogonal()
	draw_colored_polygon(PackedVector2Array([c + d * 68, c + d * 26 + l * 27, c + d * 26 - l * 27]), Color(0.03, 0.03, 0.05, 0.9))
	draw_colored_polygon(PackedVector2Array([c + d * 60, c + d * 30 + l * 20, c + d * 30 - l * 20]), AMBAR)
	if dentro and j.rotulo(j.cerca()) in ["salida", "fuera"]:
		txt(c - Vector2(0, 40), T[j.rotulo(j.cerca())], 27, AMBAR, 1)
	icono("c_refugio" if j.casa.is_empty() else ("rayo" if j.paso_p in [2, 3] else "puerta"), c, 54)
	if not dentro and j.casa.is_empty():
		txt(c - Vector2(0, 36), "Base · %d m" % int(v.length()), 22, AMBAR, 1, fuente)


func _hud() -> void:
	var st: Dictionary = j.st
	if st.vida < 35.0 or j.jug.dolor > 0.0:
		var a := maxf((35.0 - st.vida) / 90.0, j.jug.dolor * 0.6)
		for i in 5:
			draw_rect(Rect2(Vector2.ONE * i * 14, size - Vector2.ONE * i * 28), Color(0.7, 0, 0, a * (1.0 - i * 0.2)), false, 15.0)
	barra(Rect2(58, 24, 220, 20), st.vida / j.vida_max(), ROJO, "vida")
	if j.paso_p >= 0:
		_guia_y_mandos()
		return
	var pa := Color(1, 1, 1, 0.55 + 0.45 * sin(Time.get_ticks_msec() * 0.012))
	barra(Rect2(58, 58, 150, 13), st.hambre / 100.0, Color("#d99a4a") if st.hambre > 30.0 else ROJO * pa, "hambre")
	barra(Rect2(58, 86, 150, 13), st.sed / 100.0, AZUL if st.sed > 30.0 else ROJO * pa, "sed")
	# Nivel
	txt(Vector2(26, 126), "Nivel %d" % int(st.nivel), 21, HUESO)
	draw_rect(Rect2(104, 112, 106, 12), Color(0.03, 0.03, 0.05, 0.85))
	draw_rect(Rect2(106, 114, 102.0 * clampf(float(st.xp) / j.falta_xp(), 0, 1), 8), Color("#b98cff"))
	# Reloj
	var u: float = (j.reloj - j.DIA) / j.NOCHE if j.noche else j.reloj / j.DIA
	var falta := maxf(0.0, (j.DIA + j.NOCHE if j.noche else j.DIA) - j.reloj)
	txt(Vector2(W / 2, 40), ("ASEDIO %d" % maxi(1, int(st.dia) / 5)) if j.asedio else ("NOCHE %d" if j.noche else "DÍA %d") % int(st.dia), 34, ROJO if j.noche else HUESO, 1)
	draw_rect(Rect2(W / 2 - 122, 50, 244, 12), Color(0.03, 0.03, 0.05, 0.85))
	draw_rect(Rect2(W / 2 - 120, 52, 240 * clampf(1.0 - u, 0, 1), 8), ROJO if j.noche else AMBAR)
	var fd: int = j.faltan_dias()
	if not j.asedio and falta >= 40.0:
		txt(Vector2(W / 2, 88), "Asedio esta noche" if fd == 0 and j.toca_asedio() else ("Asedio dentro de %d %s" % [fd if fd > 0 else 5, "día" if fd == 1 else "días"]), 21, ROJO if fd == 0 and j.toca_asedio() else GRIS, 1, fuente)
	if j.asedio and j.modo == "base":
		_hud_asedio()
	elif falta < 40.0 and not j.noche:
		txt(Vector2(W / 2, 90), "Anochece en %d s" % int(falta), 24, ROJO, 1)
	for b in j.bichos:
		if b.d.has("jefe") and b.muere <= 0.0:
			var by := 160.0 if j.asedio else 122.0
			txt(Vector2(W / 2, by), b.d.n, 30, HUESO, 1)
			draw_rect(Rect2(W / 2 - 230, by + 8, 460, 14), Color(0, 0, 0, 0.8))
			draw_rect(Rect2(W / 2 - 228, by + 10, 456 * clampf(b.hp / b.hpmax, 0, 1), 10), Color("#c23bd0"))
	# Red electrica
	if j.modo == "base":
		var x := W - 480.0
		var col := ROJO if j.carga > j.tope or j.saltado else (AMBAR if j.carga > j.tope * 0.8 else VERDE)
		barra(Rect2(x + 34, 24, 200, 18), j.carga / maxf(1.0, j.tope), col, "rayo")
		txt(Vector2(x + 134, 41), "PLOMOS FUERA" if j.saltado else "%d / %d kW" % [int(j.carga), int(j.tope)], 20, HUESO, 1)
		barra(Rect2(x + 34, 56, 140, 13), st.gas / 100.0, Color("#d8c04a") if st.gas > 20.0 else ROJO, "gasolina")
		if j.calor > 0.05 and not j.saltado:
			txt(Vector2(x + 134, 98), "¡Red sobrecargada!", 22, ROJO, 1)
	else:
		icono("mochila", Vector2(W - 400, 36), 44)
		txt(Vector2(W - 372, 46), "%d/%d huecos" % [j.huecos_usados(), j.huecos_total()], 25)
	if int(st.mision) < j.D.misiones.size():
		txt(Vector2(26, 158), "› " + j.D.misiones[int(st.mision)].t, 22, AMBAR, 0, fuente)
	if panel == "":
		_minimapa()
		if j.modo == "base":
			_burbujas()
			icono("gente", Vector2(38, 190), 36)
			txt(Vector2(60, 199), "%d/%d" % [st.gente.size(), j.pueblo.tope()], 23)
			if not st.gente.is_empty():
				icono(j.pueblo.cara_animo(j.pueblo.animo_medio()), Vector2(134, 190), 36)
				var co := 0
				for k in j.pueblo.COMEN:
					co += int(st.caja.get(k, 0))
				icono("verdura", Vector2(178, 190), 32)
				txt(Vector2(198, 199), str(co), 23, HUESO if co >= st.gente.size() * 2 else ROJO)
			if j.pueblo.cuantos("c_almacen") == 0 and false:
				pass
	# Aviso fijo mientras el hambre o la sed te estan matando.
	for k in ["sed", "hambre"]:
		if float(st[k]) <= 0.0:
			var la := 0.65 + 0.35 * sin(Time.get_ticks_msec() * 0.012)
			txt(Vector2(W / 2, H * 0.21), "%s Te quedan %d s" % [{"sed": "¡Te mueres de sed!", "hambre": "¡Te mueres de hambre!"}[k], int(st.vida / 0.55)], 40, Color(ROJO, la), 1)
			break
	_guia_y_mandos()


func _hud_asedio() -> void:
	# Oleadas, cuenta atras y por donde vienen.
	var o: Dictionary = j.ola
	var n: int = o.olas.size()
	for i in n:
		var p := Vector2(W / 2 + (i - (n - 1) / 2.0) * 40.0, 84)
		icono("calavera" if i == n - 1 else "espada", p, 34 if i == o.i else 27, 1.0 if i >= o.i else 0.35)
		if i == o.i and o.t <= 0.0:
			draw_arc(p, 20, 0, TAU, 24, ROJO, 3.0)
	if o.t > 0.0:
		txt(Vector2(W / 2, 128), "%s en %d s" % ["Llega el asedio" if o.i < 0 else ("Última oleada" if o.i == n - 2 else "Siguiente oleada"), int(ceil(o.t))], 28, AMBAR, 1)
		if panel == "":
			boton(Rect2(W / 2 - 110, 142, 220, 52), "ola", "¡Que vengan!", 24)
	elif j.tumbado <= 0.0:
		txt(Vector2(W / 2, 126), "Quedan %d" % (j.por_salir.size() + j._vivos()), 23, HUESO, 1, fuente)
	if j.tumbado > 0.0:
		txt(Vector2(W / 2, H * 0.42), "Te recuperas en %d" % int(ceil(j.tumbado)), 44, ROJO, 1)
	# Flechas rojas en el borde, una por cada lado que ataca.
	var late := 0.6 + 0.4 * sin(Time.get_ticks_msec() * 0.009)
	for a in o.lados:
		var d := Vector2(cos(a), sin(a))
		var e := Vector2(W / 2 - 92, H / 2 - 104)
		var c: Vector2 = Vector2(W / 2, H / 2 + 20) + d * minf(e.x / maxf(absf(d.x), 0.001), e.y / maxf(absf(d.y), 0.001))
		var l := d.orthogonal()
		draw_colored_polygon(PackedVector2Array([c + d * 46, c - d * 4 + l * 34, c + d * 8, c - d * 4 - l * 34]), Color(0.03, 0.03, 0.05, 0.9))
		draw_colored_polygon(PackedVector2Array([c + d * 38, c + d * 1 + l * 25, c + d * 11, c + d * 1 - l * 25]), Color(ROJO, late))
		icono("calavera", c - d * 26, 34, late)


func _burbujas() -> void:
	# Lo que los talleres tienen listo sale en una burbuja: se toca y se recoge.
	for o in j.obras:
		if not o.n.visible:
			continue
		var p: Vector2 = j.cam.unproject_position(Vector3(o.p.x, float(o.d.alto) + 0.7, o.p.y))
		# Nada tapa los marcadores de arriba ni el mapa.
		if p.x < -40 or p.x > W + 40 or p.y < 20 or p.y > H + 40 or (p.x < 300 and p.y < 215) or (p.x > W - 780 and p.y < 170) or p.distance_to(Vector2(W - 112, 112)) < 150.0:
			continue
		if float(o.get("arde", 0.0)) > 0.0:
			icono("fuego", p + Vector2(0, 4.0 * sin(Time.get_ticks_msec() * 0.02)), 62)
			continue
		if not o.d.has("prod") or j.asedio:
			continue
		var n := int(o.get("alm", 0))
		if n > 0:
			var k: String = o.d.prod.sale.keys()[0]
			var lleno: bool = n >= j.pueblo.cabida(o)
			var q := p + Vector2(0, 4.0 * sin(Time.get_ticks_msec() * 0.004 + o.p.x))
			redondo(q, 32, "recoge:%d" % int(o.id), k)
			txt(q + Vector2(24, 28), str(n * int(o.d.prod.sale[k])), 20, AMBAR if lleno else HUESO, 1)
		elif j.pueblo.en(o).is_empty():
			icono("gente", p, 34, 0.8)
			txt(p + Vector2(0, 30), "Sin nadie", 16, ROJO, 1, fuente)
		elif o.get("falta", false):
			txt(p, "Falta " + ", ".join(o.d.prod.pide.keys().map(func(x): return j.D.objetos[x].to_lower())), 17, ROJO, 1, fuente)
	for h in j.pueblo.cuerpos:
		if not h.n.visible or h.n.scale.x < 0.5:
			continue
		var c: Vector2 = j.cam.unproject_position(Vector3(h.p.x, h.y + 2.25, h.p.y))
		if h.g.est != "":
			icono({"fuego": "fuego", "pelea": "bronca", "fuga": "puerta", "plomos": "rayo"}.get(h.g.est, "loco"), c + Vector2(0, 5.0 * sin(Time.get_ticks_msec() * 0.015)), 54)
			txt(c + Vector2(0, 42), h.g.n, 19, ROJO, 1)
		elif h.dice_t > 0.0:
			txt(c, h.dice, 20, HUESO, 1, fuente)
		if h.hp < h.hpmax and h.hp > 0.0:
			draw_rect(Rect2(c + Vector2(-24, 10), Vector2(48, 6)), Color(0, 0, 0, 0.7))
			draw_rect(Rect2(c + Vector2(-23, 11), Vector2(46 * h.hp / h.hpmax, 4)), VERDE)


func _guia_y_mandos() -> void:
	var st: Dictionary = j.st
	var gu := _guia()
	if gu != "" and panel == "" and j.charla.is_empty() and j.ghost.is_empty():
		var an := fuente.get_string_size(gu, HORIZONTAL_ALIGNMENT_LEFT, -1, 27).x
		draw_rect(Rect2(W / 2 - an / 2 - 22, H - 62, an + 44, 44), Color(0.03, 0.03, 0.05, 0.78))
		txt(Vector2(W / 2, H - 31), gu, 27, HUESO, 1, fuente)
	if j.modo == "zona" and panel == "" and not j.paso_p in [0, 1, 5]:
		_flecha_base()
	# Mandos
	if panel == "":
		var pc := palo_c if palo >= 0 else Vector2(150, H - 150)
		draw_circle(pc, 82, Color(0.05, 0.05, 0.08, 0.38))
		draw_arc(pc, 82, 0, TAU, 48, Color(AMBAR, 0.4), 3.0)
		draw_circle(pc + ((palo_p - palo_c).limit_length(70) if palo >= 0 else Vector2.ZERO), 34, Color(AMBAR, 0.55))
		if true:
			redondo(Vector2(W - 112, H - 112), 72, "pegar", st.arma)
			var ga: float = j.usos(st.arma)
			if ga < 1.0:
				draw_arc(Vector2(W - 112, H - 112), 77, -PI / 2, -PI / 2 + TAU * ga, 40, VERDE if ga > 0.3 else ROJO, 5.0)
			if j.cuanto("molotov") > 0 and j.modo != "titulo":
				redondo(Vector2(W - 118, H - 236), 42, "lanza", "molotov")
				txt(Vector2(W - 92, H - 206), str(j.cuanto("molotov")), 22, HUESO, 1)
			var me = j.mejorable()
			if me != null:
				var cn: Dictionary = j.coste_nivel(me)
				var rb := Rect2(W / 2 - 215, H - 130, 430, 62)
				boton(rb, "mejora", "", 24, j.puede(cn))
				txt(rb.position + Vector2(24, 40), "Nivel %d" % (me.nv + 1), 24, AMBAR if j.puede(cn) else GRIS)
				_coste(rb.position + Vector2(118, 31), cn)
			redondo(Vector2(W - 262, H - 78), 48, "usar", "usar", 1.0 if j.rotulo(j.cerca()) != "" else 0.45)
			if st.vida < 75.0 and j.cuanto("venda") > 0:
				redondo(Vector2(W - 248, H - 190), 42, "come:venda", "venda")
			else:
				# El boton rapido propone lo que mas hace falta, la sed primero si aprieta.
				var hs: Array = [[st.sed, 1], [st.hambre, 0]] if st.sed < st.hambre else [[st.hambre, 0], [st.sed, 1]]
				for u in hs:
					var co: String = j.mejor_comida(u[1]) if u[0] < 50.0 else ""
					if co != "":
						redondo(Vector2(W - 248, H - 190), 42, "come:" + co, co)
						break
			if j.D.armas[st.arma].has("bala"):
				txt(Vector2(W - 112, H - 24), "%d" % j.cuanto(j.D.armas[st.arma].bala), 24, HUESO, 1)
			if j.paso_p >= 0:
				boton(Rect2(W - 190, 24, 160, 56), "salta", "Saltar", 22)
				return
			var bs := [["mochila", "mochila"], ["bestias", "bestias"], ["pausa", "pausa"]]
			if j.modo == "base":
				bs = [["obrar", "construir"], ["mochila", "mochila"], ["mapa", "mapa"], ["gente", "gente"], ["ramas", "rayo"], ["bestias", "bestias"], ["pausa", "pausa"]]
				if j.asedio:
					bs = [["obrar", "construir"], ["mochila", "mochila"], ["gente", "gente"]]
			for i in bs.size():
				var pb := Vector2(W - 264 - i * 72, 126)
				redondo(pb, 33, "obrar" if bs[i][0] == "obrar" else "abre:" + bs[i][0], bs[i][1])
				if bs[i][0] == "ramas" and int(st.puntos) > 0:
					draw_circle(pb + Vector2(24, -24), 13, ROJO)
					txt(pb + Vector2(24, -17), str(int(st.puntos)), 19, HUESO, 1, null, false)


func _aviso() -> void:
	if j.mensaje_t <= 0.0 or panel != "":
		return
	var s: String = j.mensaje
	var a := clampf(j.mensaje_t * 2.0, 0, 1)
	if s.begins_with("mision:"):
		txt(Vector2(W / 2, H * 0.27), "Hecho", 26, Color(VERDE, a), 1)
		txt(Vector2(W / 2, H * 0.33), s.substr(7), 36, Color(HUESO, a), 1)
	elif s.begins_with("clima:"):
		var no: String = {"claro": "Se abre el cielo", "niebla": "Baja la niebla", "lluvia": "Empieza a llover", "tormenta": "Tormenta eléctrica", "nieve": "Está nevando", "ventisca": "¡Ventisca!", "acida": "Lluvia ácida"}[s.substr(6)]
		txt(Vector2(W / 2, 128), no, 27, Color(AZUL, a), 1)
	elif s.begins_with("ola:"):
		var oo := s.split(":")
		txt(Vector2(W / 2, H * 0.33), "ÚLTIMA OLEADA" if oo[1] == oo[2] else "OLEADA %s DE %s" % [oo[1], oo[2]], 62, Color(ROJO if oo[1] == oo[2] else AMBAR, a), 1)
	elif s.begins_with("crisis:"):
		var gc: Dictionary = j.pueblo.de_id(int(s.substr(7)))
		if not gc.is_empty() and gc.est != "":
			txt(Vector2(W / 2, H * 0.29), j.D.crisis[gc.est] % gc.n, 38, Color(ROJO, a), 1)
			txt(Vector2(W / 2, H * 0.35), "Acércate y habla antes de que sea tarde", 24, Color(HUESO, a), 1, fuente)
	elif s.begins_with("muerto:"):
		txt(Vector2(W / 2, H * 0.32), s.substr(7) + " ha muerto", 46, Color(ROJO, a), 1)
	elif s.begins_with("arma:"):
		var ra: Dictionary = j.D.rareza[int(j.st.rareza.get(s.substr(5), 0))]
		txt(Vector2(W / 2, H * 0.28), ra.n if ra.n != "" else "Nueva", 34, Color(Color(ra.c), a), 1)
		txt(Vector2(W / 2, H * 0.34), j.D.armas[s.substr(5)].n, 44, Color(HUESO, a), 1)
	elif s.begins_with("rota:"):
		txt(Vector2(W / 2, H * 0.32), "Se ha roto: " + j.D.armas[s.substr(5)].n, 40, Color(ROJO, a), 1)
	elif s in ["sed0", "hambre0", "sed12", "hambre12", "vida_baja"]:
		txt(Vector2(W / 2, H * 0.3), T[s], 46, Color(ROJO, a), 1)
	elif s.begins_with("caido:"):
		txt(Vector2(W / 2, H * 0.32), "Han herido a " + s.substr(6), 38, Color(ROJO, a), 1)
	elif s.begins_with("jefe:"):
		txt(Vector2(W / 2, H * 0.34), j.D.bichos[s.substr(5)].n, 74, Color(ROJO, a), 1)
	else:
		txt(Vector2(W / 2, H * 0.32), T.get(s, s), 58 if s in ["noche", "amanece", "plomos", "asedio", "asedio_fuera", "nivel"] else 40, Color(ROJO if s in ["noche", "plomos", "asedio", "asedio_fuera", "sin_defensa"] else HUESO, a), 1)


func _radio() -> void:
	var r := Rect2(W / 2 - 360, H - 178, 720, 150)
	marco(r)
	var s: String = j.charla[0]
	var n := int(j.charla_t * 42.0)
	parrafo(r.position + Vector2(56, 30), s.substr(0, n), r.size.x - 112, 25)
	if n > s.length():
		txt(r.end - Vector2(52, 30), "Toca para seguir", 18, AMBAR, 2, fuente)
	zonas.append({"r": r, "id": "radio"})


func _coste(p: Vector2, c: Dictionary, _sep := 88.0) -> void:
	var x := p.x
	for k in c:
		icono(k, Vector2(x + 14, p.y), 30)
		var hay: int = j.cuanto(k)
		var t := "%s/%d" % [str(hay) if hay < 1000 else "999", int(c[k])]
		txt(Vector2(x + 31, p.y + 8), t, 20, VERDE if hay >= int(c[k]) else ROJO, 0, fuente)
		x += 44.0 + fuente.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x


func _panel() -> void:
	if panel == "mapa":
		_mundo(true)
		return
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.01, 0.01, 0.02, 0.6))
	zonas.clear()
	zonas.append({"r": Rect2(Vector2.ZERO, size), "id": ""})
	var r := Rect2(W / 2 - 540, 26, 1080, H - 52)
	marco(r)
	var titulo: String = {"construir": "Construir", "mochila": "Equipo y almacén", "mapa": "¿Adónde vas?", "gente": "Tu pueblo", "bestias": "Bestiario", "pausa": "Pausa", "ramas": "Lo que has aprendido", "trueque": "Trueque de hoy", "planos": "Mesa de planos", "tienda": "La tendera", "encargo": "El viejo del candil", "plano": "Mapa de la zona", "modos": "¿Cómo quieres jugar?", "persona": str(j.pueblo.de_id(quien).get("n", "")), "edificio": str(j.D.obras.get(j.pueblo.obra_id(sel).get("t", ""), {}).get("n", "")), "llegan": "Alguien llama a la puerta", "premio": "¡Habéis aguantado!", "destinos": "¿Dónde lo pones?", "diario": "Diario del pueblo"}.get(panel, "")
	txt(r.position + Vector2(56, 74), titulo, 46)
	if panel != "premio":
		boton(Rect2(r.end.x - 200, r.position.y + 32, 150, 58), "cierra", "Volver" if panel == "persona" and antes_de != "" else "Cerrar", 24)
	var z := Rect2(r.position + Vector2(50, 104), r.size - Vector2(100, 146))
	call("_p_" + panel, z)


func _lista(z: Rect2, n: int, cols: int, al: float, f: Callable) -> void:
	# Rejilla que se desliza con el dedo; lo que no cabe entero se atenua.
	var filas := ceili(n / float(cols))
	tope_baja = maxf(0.0, filas * (al + 10) - z.size.y)
	baja = minf(baja, tope_baja)
	var an := (z.size.x - (cols - 1) * 10.0) / cols
	for i in n:
		var c := Rect2(z.position.x + (i % cols) * (an + 10), z.position.y + (i / cols) * (al + 10) - baja, an, al)
		if c.position.y > z.position.y - 4.0 and c.end.y < z.end.y + 4.0:
			f.call(i, c)
	if tope_baja > 0.0:
		var h := z.size.y * z.size.y / (z.size.y + tope_baja)
		draw_rect(Rect2(z.end.x + 8, z.position.y + (z.size.y - h) * baja / tope_baja, 6, h), Color(AMBAR, 0.6))


func _ficha(c: Rect2, si := true) -> void:
	draw_rect(c, Color(0.16, 0.165, 0.19, 0.92) if si else Color(0.1, 0.1, 0.12, 0.92))
	draw_rect(c, Color(AMBAR, 0.35 if si else 0.1), false, 2.0)


func _p_construir(z: Rect2) -> void:
	for i in GRUPOS.size():
		boton(Rect2(z.position.x + 224 + i * 99, z.position.y - 70, 95, 54), "pest:%d" % i, GRUPOS[i][1], 20, pestana == i)
	var ks: Array = j.D.obras.keys().filter(func(q): return j.D.obras[q].get("g", "") == GRUPOS[pestana][0])
	if pestana == 5:
		txt(Vector2(z.position.x, z.end.y + 6), "Ánimo de tu ciudad: %d · tu gente trae un %d %% más" % [j.animo(), int(minf(100.0, j.animo() / 40.0 * 100.0))], 21, AMBAR, 0, fuente)
	_lista(z, ks.size(), 2, 118, func(i: int, c: Rect2) -> void:
		var o: Dictionary = j.D.obras[ks[i]]
		var ya: bool = j.sabe(ks[i])
		var si: bool = ya and j.puede(j.coste(ks[i]))
		_ficha(c, si)
		icono(ks[i], c.position + Vector2(56, 58), 100, 1.0 if si else 0.55)
		txt(c.position + Vector2(114, 32), o.n, 26, HUESO if si else GRIS)
		parrafo(c.position + Vector2(114, 36), o.d, c.size.x - 126, 18, GRIS)
		if ya:
			_coste(c.position + Vector2(112, 98), j.coste(ks[i]))
			zonas.append({"r": c, "id": "obra:" + ks[i]})
		else:
			txt(c.position + Vector2(112, 104), "Investígalo en la mesa de planos", 19, ROJO, 0, fuente))


func _p_planos(z: Rect2) -> void:
	icono("plano", z.position + Vector2(620, -40), 50)
	txt(z.position + Vector2(650, -30), "Tienes %d" % j.cuanto("plano"), 26, AMBAR)
	var ks: Array = []
	for q in [j.D.hechos, j.D.obras]:
		for x in q:
			if q[x].has("pl"):
				ks.append([x, q[x]])
	_lista(z, ks.size(), 2, 112, func(i: int, c: Rect2) -> void:
		var id: String = ks[i][0]
		var d: Dictionary = ks[i][1]
		var ya: bool = j.sabe(id)
		var si: bool = j.cuanto("plano") >= int(d.pl)
		_ficha(c, ya or si)
		icono(id, c.position + Vector2(56, 56), 88, 1.0 if ya or si else 0.5)
		txt(c.position + Vector2(112, 32), d.n, 26, HUESO if ya or si else GRIS)
		parrafo(c.position + Vector2(112, 36), d.d, c.size.x - 124, 18, GRIS)
		txt(c.position + Vector2(112, 99), "Aprendido" if ya else "Investigar · %d %s" % [int(d.pl), "plano" if int(d.pl) == 1 else "planos"], 20, VERDE if ya else (AMBAR if si else ROJO), 0, fuente)
		if not ya:
			zonas.append({"r": c, "id": "investiga:" + id}))
	txt(Vector2(z.position.x, z.end.y + 6), "Los planos salen en los arcones de las casas, en la villa y al vencer jefes.", 20, GRIS, 0, fuente)


func _p_tienda(z: Rect2) -> void:
	_lista(z, j.D.tienda_villa.size(), 2, 104, func(i: int, c: Rect2) -> void:
		var t: Array = j.D.tienda_villa[i]
		var si: bool = j.cuanto(t[0]) >= int(t[1])
		_ficha(c, si)
		icono(t[0], c.position + Vector2(50, 52), 70)
		txt(c.position + Vector2(90, 62), "%d/%d" % [j.cuanto(t[0]), int(t[1])], 26, VERDE if si else ROJO)
		icono("trato", c.get_center() - Vector2(10, 0), 54)
		icono(t[2], c.get_center() + Vector2(70, 0), 70)
		txt(c.get_center() + Vector2(112, 10), "+%d" % int(t[3]), 28, HUESO)
		zonas.append({"r": c, "id": "compra:%d" % i}))


func _p_encargo(z: Rect2) -> void:
	var e: Dictionary = j.D.encargos[int(j.st.encargo) % j.D.encargos.size()]
	icono("h_viejo", z.position + Vector2(130, 210), 360)
	var x := z.position.x + 290
	parrafo(Vector2(x, z.position.y + 20), "«" + e.t + "»", z.size.x - 300, 32)
	txt(Vector2(x, z.position.y + 180), "Pide", 22, GRIS, 0, fuente)
	_coste(Vector2(x + 90, z.position.y + 173), e.c)
	txt(Vector2(x, z.position.y + 240), "Da", 22, GRIS, 0, fuente)
	var q := x + 104.0
	for k in e.da:
		icono(k, Vector2(q, z.position.y + 232), 46)
		txt(Vector2(q + 26, z.position.y + 242), "+%d" % int(e.da[k]), 25, VERDE)
		q += 110
	boton(Rect2(x, z.position.y + 290, 330, 80), "entrega", "Entregar", 30, j.puede(e.c))
	txt(Vector2(x, z.position.y + 415), "Confianza de la villa: %d%s" % [int(j.st.fama), " · con 3, vendrán a defender tu base" if int(j.st.fama) < 3 else " · luchan a tu lado en los asedios"], 21, AMBAR, 0, fuente)


func _p_mochila(z: Rect2) -> void:
	var ps := ["Fabricar", "Almacén", "Mochila"]
	for i in 3:
		boton(Rect2(z.position.x + 318 + i * 166, z.position.y - 72, 158, 58), "pest:%d" % i, ps[i], 24, pestana == i)
	if pestana == 0:
		var ks: Array = j.D.hechos.keys()
		_lista(z, ks.size(), 2, 112, func(i: int, c: Rect2) -> void:
			var h: Dictionary = j.D.hechos[ks[i]]
			var ya: bool = ks[i] in j.st.armas or ks[i] in j.st.traje
			var falta: bool = h.has("pide") and j.tiene(h.pide) == 0
			var si: bool = ya or (j.puede(h.c) and not falta)
			_ficha(c, si)
			icono({"c_moto": "c_moto"}.get(ks[i], ks[i]), c.position + Vector2(56, 56), 88, 1.0 if si else 0.5)
			txt(c.position + Vector2(112, 32), h.n, 26, HUESO if si else GRIS)
			parrafo(c.position + Vector2(112, 36), h.d, c.size.x - 124, 18, GRIS)
			if ya:
				var es := "En la mano" if j.st.arma == ks[i] else ("Tocar para usar" if h.has("arma") else "Puesto")
				var ra: Dictionary = j.D.rareza[int(j.st.rareza.get(ks[i], 0))]
				if ra.n != "":
					es += " · " + ra.n
				txt(c.position + Vector2(112, 98), es, 21, VERDE if ra.n == "" else Color(ra.c), 0, fuente)
				if h.has("arma"):
					zonas.append({"r": c, "id": "equipa:" + ks[i]})
					var u: float = j.usos(ks[i])
					draw_rect(Rect2(c.position + Vector2(14, 99), Vector2(84, 7)), Color(0, 0, 0, 0.8))
					draw_rect(Rect2(c.position + Vector2(15, 100), Vector2(82 * u, 5)), VERDE if u > 0.3 else ROJO)
					if u < 0.9:
						boton(Rect2(c.end - Vector2(150, 44), Vector2(142, 38)), "arregla:" + ks[i], "Reparar · 4", 18, j.cuanto("chatarra") >= 4)
			elif not j.sabe(ks[i]):
				txt(c.position + Vector2(112, 98), "Investígalo en la mesa de planos", 19, ROJO, 0, fuente)
			elif falta:
				txt(c.position + Vector2(112, 98), "Necesitas: " + j.D.obras[h.pide].n, 20, ROJO, 0, fuente)
			else:
				_coste(c.position + Vector2(112, 92), h.c)
				zonas.append({"r": c, "id": "hacer:" + ks[i]}))
	elif pestana == 2:
		# Cada hueco lleva un monton; los vacios tambien se ven.
		var montones: Array = []
		for k in j.st.bolsa:
			var n := int(j.st.bolsa[k])
			while n > 0:
				montones.append([k, mini(n, j.pila(k))])
				n -= j.pila(k)
		_lista(z, j.huecos_total(), 8, 112, func(i: int, c: Rect2) -> void:
			_ficha(c, i < montones.size())
			if i < montones.size():
				icono(montones[i][0], c.get_center() - Vector2(0, 6), 74)
				txt(c.end - Vector2(8, 8), "%d/%d" % [montones[i][1], j.pila(montones[i][0])], 21, HUESO, 2)
				if montones[i][0] in j.COMIDA:
					zonas.append({"r": c, "id": "come:" + montones[i][0]}))
	else:
		var os: Array = j.D.objetos.keys()
		_lista(z, os.size(), 5, 128, func(i: int, c: Rect2) -> void:
			var n: int = j.cuanto(os[i])
			_ficha(c, n > 0)
			icono(os[i], c.get_center() - Vector2(0, 14), 78, 1.0 if n > 0 else 0.3)
			txt(c.position + Vector2(c.size.x - 12, 30), str(n), 26, HUESO if n > 0 else GRIS, 2)
			var come: bool = os[i] in j.COMIDA and n > 0
			txt(Vector2(c.get_center().x, c.end.y - 12), j.D.objetos[os[i]] + (" · usar" if come else ""), 19, AMBAR if come else GRIS, 1, fuente)
			if come:
				zonas.append({"r": c, "id": "come:" + os[i]}))


func _cierre(o: Dictionary) -> String:
	if int(j.st.nivel) < int(o.get("nivel", 0)):
		return "Hace falta nivel %d" % int(o.nivel)
	if o.has("moto") and not ("c_moto" in j.st.traje):
		return "Hace falta la moto"
	if o.has("pide") and not (o.pide in j.st.traje):
		return "Hace falta el " + j.D.hechos[o.pide].n.to_lower()
	return ""


func _mundo(toca: bool) -> void:
	# El mapa entero en pantalla: se toca un sitio y se elige como ir.
	zonas.clear()
	zonas.append({"r": Rect2(Vector2.ZERO, size), "id": "pest:0" if destino == "" else "abre_nada"})
	draw_rect(Rect2(Vector2.ZERO, size), Color("#0c0e12"))
	var t: Texture2D = tex.get("mundo")
	var r := Rect2(Vector2.ZERO, size)
	if t != null:
		var e := maxf(W / t.get_width(), H / t.get_height())
		r = Rect2((size - t.get_size() * e) / 2.0, t.get_size() * e)
		draw_texture_rect(t, r, false, Color(0.62, 0.64, 0.8) if j.noche else Color.WHITE)
	var en := func(p: Array) -> Vector2:
		return r.position + Vector2(p[0], p[1]) * r.size
	var casa: Vector2 = en.call(j.D.casa)
	for o in j.D.zonas:
		var p: Vector2 = en.call(o.pos)
		var lejos: bool = _cierre(o) != ""
		if destino == o.id or (not j.viaje.is_empty() and j.viaje.z.id == o.id):
			for i in 15:
				draw_circle(casa.lerp(p, (i + 1) / 16.0), 4.0, AMBAR)
		var late := 1.0 + (0.08 * sin(Time.get_ticks_msec() * 0.006) if destino == o.id else 0.0)
		icono("u_redondo", p, 84 * late, 0.55 if lejos else 1.0)
		draw_circle(p, 29.0 * late, Color("#8d8371") if not lejos else Color("#3c3a36"))
		icono(o.casas[0], p, 54 * late, 0.45 if lejos else 1.0)
		txt(p + Vector2(0, 60), o.n, 22, HUESO if not lejos else GRIS, 1)
		for i in 4:
			draw_circle(p + Vector2(-21 + i * 14, 74), 5.0, Color(0.03, 0.03, 0.05, 0.9))
			draw_circle(p + Vector2(-21 + i * 14, 74), 3.6, ROJO if i < int(o.dif) else Color(1, 1, 1, 0.18))
		if j.st.perdida.get("zona", "") == o.id:
			icono("mochila", p + Vector2(38, -34), 40)
		if toca:
			zonas.append({"r": Rect2(p - Vector2(56, 50), Vector2(112, 130)), "id": "zona:" + o.id})
	icono("u_redondo", casa, 96)
	draw_circle(casa, 33.0, Color("#b08a4a"))
	icono("c_refugio", casa, 66)
	txt(casa + Vector2(0, 66), "Tu base", 24, AMBAR, 1)
	if not toca:
		var q: Vector2 = casa.lerp(en.call(j.viaje.z.pos), clampf(j.viaje.t, 0, 1)) - Vector2(0, absf(sin(j.viaje.t * 22.0)) * 7.0)
		icono("h_electricista", q - Vector2(0, 26), 74)
		txt(Vector2(W / 2, 56), "Camino de " + j.viaje.z.n, 40, HUESO, 1)
		return
	barra(Rect2(66, 34, 230, 20), j.st.energia / j.energia_max(), Color("#ffd23e"), "rayo")
	txt(Vector2(181, 52), "%d / %d" % [int(j.st.energia), int(j.energia_max())], 21, HUESO, 1)
	txt(Vector2(W / 2, 50), ("Noche %d" if j.noche else "Día %d") % int(j.st.dia), 34, ROJO if j.noche else HUESO, 1)
	boton(Rect2(W - 176, 20, 150, 58), "cierra", "Cerrar", 24)
	if destino == "":
		txt(Vector2(W / 2, H - 28), "Toca un sitio para ver qué hay", 26, HUESO, 1, fuente)
		return
	var o2: Dictionary = {}
	for x in j.D.zonas:
		if x.id == destino:
			o2 = x
	var f := Rect2(W / 2 - 430, H - 232, 860, 214)
	marco(f)
	zonas.append({"r": f, "id": "abre_nada"})
	txt(f.position + Vector2(48, 54), o2.n, 32)
	parrafo(f.position + Vector2(48, 58), o2.d, 420, 20, GRIS)
	var ks: Array = o2.botin.keys()
	ks.sort_custom(func(a, b): return o2.botin[a] > o2.botin[b])
	txt(f.position + Vector2(48, 150), "Lo que más sale", 18, GRIS, 0, fuente, false)
	for i in mini(5, ks.size()):
		icono(ks[i], f.position + Vector2(68 + i * 58, 178), 46)
	var co: Dictionary = j.coste_viaje(o2)
	if _cierre(o2) != "":
		txt(Vector2(f.end.x - 200, f.get_center().y + 8), _cierre(o2), 27, ROJO, 1)
	elif j.asedio:
		txt(Vector2(f.end.x - 200, f.get_center().y + 8), "No puedes irte: hay asedio", 27, ROJO, 1)
	else:
		boton(Rect2(f.end.x - 356, f.position.y + 30, 312, 70), "viaja:corre", "Rápido · %d energía" % co.energia, 27, j.st.energia >= co.energia)
		boton(Rect2(f.end.x - 356, f.position.y + 112, 312, 70), "viaja:anda", "Andando · %d s de día" % co.andar, 27)


func _p_ramas(z: Rect2) -> void:
	txt(z.position + Vector2(z.size.x - 172, -28), "Puntos: %d" % int(j.st.puntos), 27, AMBAR if int(j.st.puntos) > 0 else GRIS, 2)
	var an := (z.size.x - 36.0) / 4.0
	var al := (z.size.y - 52.0) / 5.0
	for i in 4:
		var q: Dictionary = j.D.ramas[i]
		var x := z.position.x + i * (an + 12.0)
		icono(q.i, Vector2(x + 20, z.position.y + 18), 38)
		txt(Vector2(x + 44, z.position.y + 28), q.n, 25)
		for k in 5:
			var nd: Dictionary = q.nodos[k]
			var c := Rect2(x, z.position.y + 48 + k * al, an, al - 10.0)
			var ya: bool = j.pk(nd.id)
			var si: bool = not ya and (k == 0 or j.pk(q.nodos[k - 1].id))
			if k > 0:
				draw_line(Vector2(c.get_center().x, c.position.y - 10), Vector2(c.get_center().x, c.position.y), AMBAR if j.pk(q.nodos[k - 1].id) else Color(1, 1, 1, 0.15), 5.0)
			draw_rect(c, Color("#4a3714") if ya else (Color(0.16, 0.165, 0.19) if si else Color(0.1, 0.1, 0.12)))
			draw_rect(c, AMBAR if ya or (si and int(j.st.puntos) > 0) else Color(1, 1, 1, 0.12), false, 2.0)
			txt(c.position + Vector2(12, 25), nd.n, 21, HUESO if ya or si else GRIS)
			parrafo(c.position + Vector2(12, 28), nd.d, an - 22, 17, Color("#c9c2b2") if ya or si else GRIS.darkened(0.25))
			if si:
				zonas.append({"r": c, "id": "aprende:" + nd.id})


func _p_modos(z: Rect2) -> void:
	var an := (z.size.x - 30.0) / 4.0
	for i in 4:
		var m: Dictionary = j.D.modos[i]
		var c := Rect2(z.position.x + i * (an + 10.0), z.position.y + 8, an, z.size.y - 10)
		_ficha(c)
		icono(m.i, c.position + Vector2(an / 2.0, 92), 150)
		txt(c.position + Vector2(an / 2.0, 206), m.n, 34, [VERDE, HUESO, AMBAR, ROJO][i], 1)
		parrafo(c.position + Vector2(18, 222), m.d, an - 34, 21, Color("#c9c2b2"))
		boton(Rect2(c.position.x + 20, c.end.y - 82, an - 40, 66), "modo:" + m.id, "Elegir", 27)


func _barrita(r: Rect2, u: float, co: Color) -> void:
	draw_rect(r, Color(0, 0, 0, 0.75))
	draw_rect(Rect2(r.position + Vector2(1, 1), Vector2((r.size.x - 2) * clampf(u, 0, 1), r.size.y - 2)), co)


func _color_an(a: float) -> Color:
	return VERDE if a >= 66.0 else (AMBAR if a >= 38.0 else ROJO)


func _donde(g: Dictionary) -> String:
	if not j.pueblo.sano(g):
		return "Herido"
	if g.est != "":
		return "En crisis"
	if g.n in j.st.van:
		return "Viaja contigo"
	var o: Dictionary = j.pueblo.obra_id(int(g.puesto))
	return j.D.obras[o.t].n if not o.is_empty() else "Libre"


func _p_gente(z: Rect2) -> void:
	boton(Rect2(z.position.x + 260, z.position.y - 70, 190, 54), "abre:diario", "Diario", 23)
	if not j.st.gente.is_empty():
		boton(Rect2(z.position.x + 458, z.position.y - 70, 250, 54), "colocar", "Repartir trabajo", 23)
	if j.st.gente.is_empty():
		parrafo(z.position + Vector2(0, 30), "Todavía estás solo. Construye una cabaña: cada mañana puede llamar alguien a la puerta. También hay gente escondida en las zonas y en Villa Candil.", z.size.x, 27)
		return
	var l: Array = j.st.gente
	txt(Vector2(z.position.x, z.end.y + 8), "%d de %d · ánimo %d" % [l.size(), j.pueblo.tope(), int(j.pueblo.animo_medio())], 21, AMBAR, 0, fuente)
	if not j.st.ruinas.is_empty():
		boton(Rect2(z.end.x - 330, z.end.y - 20, 330, 50), "rehacer", "Rehacer %d obras rotas" % j.st.ruinas.size(), 21)
	_lista(Rect2(z.position, z.size - Vector2(0, 24)), l.size(), 3, 104, func(i: int, c: Rect2) -> void:
		var g: Dictionary = l[i]
		_ficha(c, j.pueblo.sano(g))
		icono(g.get("cara", "h_ingeniera"), c.position + Vector2(44, 52), 94)
		txt(c.position + Vector2(88, 30), g.n, 24, ROJO if g.est != "" else HUESO)
		txt(c.position + Vector2(c.size.x - 10, 28), "Nv %d" % int(g.nv), 18, AMBAR, 2, fuente)
		txt(c.position + Vector2(88, 54), _donde(g), 18, GRIS if int(g.puesto) <= 0 else VERDE, 0, fuente)
		icono(j.pueblo.cara_animo(float(g.an)), c.position + Vector2(104, 80), 30)
		_barrita(Rect2(c.position + Vector2(126, 75), Vector2(c.size.x - 140, 10)), float(g.an) / 100.0, _color_an(float(g.an)))
		zonas.append({"r": c, "id": "persona:%d" % int(g.id)}))


func _p_persona(z: Rect2) -> void:
	var g: Dictionary = j.pueblo.de_id(quien)
	if g.is_empty():
		panel = "gente"
		return
	icono(g.cara, z.position + Vector2(104, 190), 350)
	txt(z.position + Vector2(104, 396), "%s · nivel %d" % [j.pueblo.nom(g, j.D.oficio_n.get(g.o, g.o)), int(g.nv)], 23, AMBAR, 1)
	txt(z.position + Vector2(104, 424), _donde(g), 20, GRIS, 1, fuente)
	txt(z.position + Vector2(104, 450), "%d bajas" % int(g.get("bajas", 0)), 18, GRIS, 1, fuente)
	# Caracter
	var x := z.position.x + 226.0
	var y := z.position.y + 8.0
	for r in g.ra:
		var t: Dictionary = j.D.rasgos.get(r, {})
		txt(Vector2(x, y + 20), j.pueblo.nom(g, t.n), 25, AMBAR)
		y += 26.0 + parrafo(Vector2(x, y + 22), t.d, 336, 19, HUESO) + 8.0
	txt(Vector2(x, y + 20), "Manía", 20, GRIS, 0, fuente)
	y += 22.0 + parrafo(Vector2(x, y + 20), j.D.manias[int(g.mania) % j.D.manias.size()], 336, 19, HUESO) + 6.0
	txt(Vector2(x, y + 20), "Su miedo: " + j.D.miedos[int(g.miedo) % j.D.miedos.size()], 19, HUESO, 0, fuente)
	y += 34.0
	for q in [["Trabajo", g.hab.t], ["Pelea", g.hab.p], ["Puntería", g.hab.m]]:
		txt(Vector2(x, y + 18), q[0], 19, GRIS, 0, fuente)
		for i in 5:
			icono("estrella", Vector2(x + 110 + i * 25, y + 11), 24, 1.0 if i < int(q[1]) else 0.18)
		y += 27.0
	# Relaciones que cuentan
	var re := []
	for k in g.rel:
		var ot: Dictionary = j.pueblo.de_id(int(k))
		if not ot.is_empty() and absf(float(g.rel[k])) >= 45.0:
			re.append([float(g.rel[k]), ot])
	re.sort_custom(func(a, b): return absf(a[0]) > absf(b[0]))
	for i in mini(3, re.size()):
		var pa: bool = int(g.get("pareja", 0)) == int(re[i][1].id)
		icono("corazon" if re[i][0] > 0.0 else "bronca", Vector2(x + 12, y + 14), 28)
		txt(Vector2(x + 32, y + 20), ("Pareja: " if pa else ("Amistad: " if re[i][0] > 0.0 else "Rencor: ")) + re[i][1].n, 19, HUESO, 0, fuente)
		y += 27.0
	# Animo y por que
	var x2 := z.position.x + 590.0
	icono(j.pueblo.cara_animo(float(g.an)), Vector2(x2 + 24, z.position.y + 26), 56)
	_barrita(Rect2(x2 + 58, z.position.y + 18, z.end.x - x2 - 62, 18), float(g.an) / 100.0, _color_an(float(g.an)))
	var ps: Array = j.pueblo.pensamientos(g)
	ps.sort_custom(func(a, b): return absf(a[1]) > absf(b[1]))
	y = z.position.y + 60.0
	for i in mini(8, ps.size()):
		txt(Vector2(x2, y + 18), j.D.pensar[ps[i][0]], 20, HUESO, 0, fuente)
		txt(Vector2(z.end.x - 4, y + 18), "%+d" % int(round(ps[i][1])), 21, VERDE if ps[i][1] > 0 else ROJO, 2)
		y += 27.0
	# Que hacer
	var b0 := z.end.y - 128.0
	boton(Rect2(x2, b0, 190, 58), "elige", "Dar trabajo", 22)
	boton(Rect2(x2 + 198, b0, 190, 58), "lleva:%d" % int(g.id), "Se queda" if g.n in j.st.van else "Llevar conmigo", 21)
	var ce: Dictionary = j.pueblo.coste_entreno(g)
	if j.pueblo.cuantos("c_cuartel") > 0:
		boton(Rect2(x2, b0 + 64, 190, 58), "entrena", "Entrenar", 22, j.puede(ce))
		_coste(Vector2(x2, b0 - 20), ce)
	if g.est != "" and j.pueblo.cuantos("c_calabozo") > 0:
		boton(Rect2(x2 + 198, b0 + 64, 190, 58), "encierra", "Al calabozo", 21)
	else:
		boton(Rect2(x2 + 198, b0 + 64, 190, 58), "echa", "Despedir", 21)


func _p_destinos(z: Rect2) -> void:
	var g: Dictionary = j.pueblo.de_id(quien)
	var l: Array = j.pueblo.lista_obras().filter(func(o): return j.pueblo.plazas(o) > 0)
	_lista(z, l.size() + 1, 2, 96, func(i: int, c: Rect2) -> void:
		if i == 0:
			_ficha(c)
			icono("cama", c.position + Vector2(50, 48), 66)
			txt(c.position + Vector2(100, 40), "Libre", 25)
			txt(c.position + Vector2(100, 68), "Busca algo por los alrededores", 18, GRIS, 0, fuente)
			zonas.append({"r": c, "id": "destino:0"})
			return
		var o: Dictionary = l[i - 1]
		var hay: int = j.pueblo.en(o).size()
		var ca: int = j.pueblo.plazas(o)
		_ficha(c, hay < ca)
		icono(o.t, c.position + Vector2(50, 48), 84)
		txt(c.position + Vector2(100, 34), "%s · %d/%d" % [j.D.obras[o.t].n, hay, ca], 23, HUESO if hay < ca else GRIS)
		var v: float = j.pueblo.encaja(g, o)
		for k in 5:
			icono("estrella", c.position + Vector2(112 + k * 26, 66), 25, 1.0 if v >= 0.55 + 0.32 * k else 0.18)
		if hay < ca:
			zonas.append({"r": c, "id": "destino:%d" % int(o.id)}))


func _p_edificio(z: Rect2) -> void:
	var o: Dictionary = j.pueblo.obra_id(sel)
	if o.is_empty():
		panel = ""
		return
	var d: Dictionary = j.D.obras[o.t]
	icono(o.t, z.position + Vector2(120, 110), 220)
	txt(z.position + Vector2(120, 250), "Nivel %d" % int(o.nv), 30, AMBAR, 1)
	_barrita(Rect2(z.position + Vector2(20, 262), Vector2(200, 14)), o.hp / o.hpmax, VERDE if o.hp > o.hpmax * 0.5 else ROJO)
	txt(z.position + Vector2(120, 298), "%d / %d" % [int(o.hp), int(o.hpmax)], 18, GRIS, 1, fuente)
	var x := z.position.x + 260.0
	var y := z.position.y + 4.0
	y += parrafo(Vector2(x, y), d.d, z.size.x - 270, 22, HUESO) + 14.0
	if d.has("prod"):
		var xx := x
		if not d.prod.pide.is_empty():
			txt(Vector2(xx, y + 24), "Gasta", 20, GRIS, 0, fuente)
			xx += 64
			for k in d.prod.pide:
				icono(k, Vector2(xx + 18, y + 16), 38)
				txt(Vector2(xx + 40, y + 24), str(int(d.prod.pide[k])), 24)
				xx += 76
		txt(Vector2(xx, y + 24), "Da", 20, GRIS, 0, fuente)
		xx += 36
		for k in d.prod.sale:
			icono(k, Vector2(xx + 18, y + 16), 42)
			txt(Vector2(xx + 42, y + 24), str(int(d.prod.sale[k])), 26, VERDE)
			xx += 84
		var ri: float = j.pueblo.ritmo(o)
		txt(Vector2(xx + 10, y + 24), ("cada %d s" % int(round(1.0 / ri))) if ri > 0.0 else "parado: sin nadie", 21, HUESO if ri > 0.0 else ROJO, 0, fuente)
		y += 46.0
		txt(Vector2(x, y + 18), "Listo para recoger: %d de %d tandas" % [int(o.get("alm", 0)), j.pueblo.cabida(o)], 20, GRIS, 0, fuente)
		if int(o.get("alm", 0)) > 0:
			boton(Rect2(z.end.x - 190, y - 14, 186, 50), "recoge:%d" % int(o.id), "Recoger", 23)
		y += 40.0
	if d.has("alcance"):
		txt(Vector2(x, y + 20), "Daño %d · alcance %d m · dispara cada %.1f s" % [int(float(d.tiro) * (1.0 + 0.4 * (o.nv - 1))), int(float(d.alcance) + 0.6 * (o.nv - 1)), float(d.cada)], 21, HUESO, 0, fuente)
		y += 36.0
	var ca: int = j.pueblo.plazas(o)
	if ca > 0:
		var l: Array = j.pueblo.en(o)
		txt(Vector2(x, y + 22), ("Defensores" if j.pueblo.defensa(o) else "Trabajadores") + " %d/%d" % [l.size(), ca], 23, AMBAR)
		y += 32.0
		for i in ca:
			var c := Rect2(x + (i % 6) * 122, y + (i / 6) * 128, 114, 122)
			_ficha(c, i < l.size())
			if i < l.size():
				icono(l[i].cara, c.position + Vector2(57, 48), 88)
				txt(c.position + Vector2(57, 112), l[i].n, 19, HUESO, 1)
				icono(j.pueblo.cara_animo(float(l[i].an)), c.position + Vector2(18, 18), 28)
				zonas.append({"r": c, "id": "persona:%d" % int(l[i].id)})
				icono("no", c.position + Vector2(97, 17), 26)
				zonas.append({"r": Rect2(c.position + Vector2(76, 0), Vector2(38, 38)), "id": "saca:%d" % int(l[i].id)})
			else:
				icono("mas", c.get_center() - Vector2(0, 6), 50)
				txt(c.position + Vector2(57, 112), "Poner", 18, GRIS, 1, fuente)
				zonas.append({"r": c, "id": "pon_en"})
	if o.t == "c_ayuntamiento":
		var nv := int(o.nv)
		txt(Vector2(x, y + 24), "Gente como máximo: %d · edificios hasta nivel %d" % [int(j.D.tope_gente[nv]), mini(6, 2 + nv)], 22, AMBAR, 0, fuente)
		y += 40.0
		var nue := []
		for k in j.D.obras:
			if int(j.D.obras[k].get("ay", 0)) == nv + 1:
				nue.append(k)
		if nv < 6:
			txt(Vector2(x, y + 22), "Al subir de nivel se abre", 21, GRIS, 0, fuente)
			for i in mini(8, nue.size()):
				icono(nue[i], Vector2(x + 44 + i * 92, y + 78), 80)
				txt(Vector2(x + 44 + i * 92, y + 134), j.D.obras[nue[i]].n, 15, HUESO, 1, fuente)
	# Subir de nivel
	if int(o.nv) < j.nivel_max(o):
		var cn: Dictionary = j.coste_nivel(o)
		_coste(Vector2(z.position.x + 262, z.end.y - 18), cn)
		boton(Rect2(z.position.x, z.end.y - 52, 246, 66), "subir", "Subir a nivel %d" % (int(o.nv) + 1), 24, j.puede(cn))
	elif int(o.nv) < 6 and d.get("g", "") != "adorno" and not d.has("suelo"):
		txt(Vector2(z.position.x, z.end.y - 10), "Para seguir subiendo, mejora antes el ayuntamiento", 21, ROJO, 0, fuente)


func _p_llegan(z: Rect2) -> void:
	var l: Array = j.st.llega
	if l.is_empty():
		panel = ""
		return
	txt(z.position + Vector2(0, 14), "Sitio libre: %d. Mira bien a quién dejas entrar." % (j.pueblo.tope() - j.st.gente.size()), 22, GRIS, 0, fuente)
	var an := minf(470.0, (z.size.x - 20.0) / l.size())
	for i in mini(3, l.size()):
		var g: Dictionary = l[i]
		var c := Rect2(z.get_center().x - an * mini(3, l.size()) / 2.0 + i * an + 6, z.position.y + 30, an - 12, z.size.y - 34)
		_ficha(c)
		icono(g.cara, c.position + Vector2(84, 150), 250)
		txt(c.position + Vector2(170, 44), g.n, 31)
		txt(c.position + Vector2(170, 72), j.pueblo.nom(g, j.D.oficio_n.get(g.o, g.o)), 21, AMBAR, 0, fuente)
		var y := c.position.y + 86.0
		for r in g.ra:
			txt(Vector2(c.position.x + 170, y + 20), j.pueblo.nom(g, j.D.rasgos[r].n), 22, HUESO)
			y += 24.0 + parrafo(Vector2(c.position.x + 170, y + 20), j.D.rasgos[r].d, c.size.x - 184, 18, GRIS) + 8.0
		parrafo(c.position + Vector2(18, 296), j.D.manias[int(g.mania) % j.D.manias.size()] + ". Su miedo: " + j.D.miedos[int(g.miedo) % j.D.miedos.size()] + ".", c.size.x - 36, 20, Color("#c9c2b2"))
		boton(Rect2(c.position.x + 14, c.end.y - 76, c.size.x * 0.56, 64), "acepta:%d" % i, "Que pase", 26, j.pueblo.tope() > j.st.gente.size())
		boton(Rect2(c.position.x + 20 + c.size.x * 0.56, c.end.y - 76, c.size.x * 0.44 - 34, 64), "rechaza:%d" % i, "Hoy no", 23)


func _p_premio(z: Rect2) -> void:
	txt(Vector2(z.get_center().x, z.position.y + 20), "Elige una recompensa para el pueblo", 26, HUESO, 1, fuente)
	for i in j.st.premio.size():
		var p: Dictionary = j.D.premios[int(j.st.premio[i])]
		var c := Rect2(z.position.x + i * (z.size.x / 3.0) + 8, z.position.y + 50, z.size.x / 3.0 - 16, z.size.y - 60)
		_ficha(c)
		icono("cofre", c.position + Vector2(c.size.x / 2.0, 92), 140)
		txt(c.position + Vector2(c.size.x / 2.0, 196), p.n, 27, AMBAR, 1)
		var y := c.position.y + 222.0
		for k in p.c:
			icono(k, Vector2(c.position.x + 84, y + 18), 42)
			txt(Vector2(c.position.x + 118, y + 28), "+%d %s" % [int(p.c[k]), j.D.objetos[k]], 23, VERDE)
			y += 44.0
		if p.has("gente"):
			parrafo(Vector2(c.position.x + 24, y), "Dos personas quieren unirse.", c.size.x - 48, 23)
		if p.has("cura"):
			txt(Vector2(c.position.x + 84, y + 24), "Y cura a los heridos", 20, HUESO, 0, fuente)
		if p.has("sube"):
			parrafo(Vector2(c.position.x + 24, y), "Una de tus defensas sube un nivel gratis.", c.size.x - 48, 23)
		boton(Rect2(c.position.x + 30, c.end.y - 78, c.size.x - 60, 64), "premia:%d" % i, "Elegir", 27)


func _p_diario(z: Rect2) -> void:
	var l: Array = j.st.get("diario", [])
	icono("diario", z.position + Vector2(390, -44), 64)
	if l.is_empty():
		parrafo(z.position + Vector2(0, 30), "Aquí se irá escribiendo lo que pase en el pueblo.", z.size.x, 27)
		return
	_lista(z, l.size(), 1, 48, func(i: int, c: Rect2) -> void:
		var nu: bool = i == 0 or int(l[i - 1][0]) != int(l[i][0])
		if nu:
			txt(c.position + Vector2(0, 32), "Día %d" % int(l[i][0]), 23, AMBAR)
		txt(c.position + Vector2(104, 32), l[i][1], 23, HUESO, 0, fuente))


func _p_bestias(z: Rect2) -> void:
	var ks: Array = j.D.bichos.keys()
	ks = ks.filter(func(k): return j.st.vistos.has(k)) + ks.filter(func(k): return not j.st.vistos.has(k))
	var vistos := 0
	for k in ks:
		vistos += int(j.st.vistos.has(k))
	txt(z.position + Vector2(300, -32), "%d de %d descubiertos" % [vistos, ks.size()], 24, AMBAR, 0, fuente)
	_lista(z, ks.size(), 3, 172, func(i: int, c: Rect2) -> void:
		var b: Dictionary = j.D.bichos[ks[i]]
		var si: bool = j.st.vistos.has(ks[i])
		_ficha(c, si)
		if si:
			icono(ks[i], c.position + Vector2(62, 82), 128)
			txt(c.position + Vector2(126, 34), b.n, 23)
			parrafo(c.position + Vector2(126, 38), b.d, c.size.x - 136, 18, GRIS)
			txt(c.position + Vector2(126, 158), "Vencidos: %d" % int(j.st.bajas.get(ks[i], 0)), 19, AMBAR, 0, fuente)
		else:
			txt(c.get_center() + Vector2(0, 20), "?", 70, Color(GRIS, 0.4), 1))


func _p_pausa(z: Rect2) -> void:
	parrafo(z.position, "Mueve con el pulgar izquierdo. Con el derecho, el botón grande pega y la mano registra, repara y enciende. Cada aparato gasta kW: si te pasas del límite saltan los plomos. Toca un edificio para subirlo de nivel o poner a gente dentro. Cada cinco noches hay asedio por oleadas; las demás, en tu base estás a salvo. Las casas con puerta se pueden registrar por dentro, y desde Tu gente eliges quién va contigo.", z.size.x, 25)
	boton(Rect2(z.position.x, z.position.y + 190, 340, 80), "cierra", "Seguir jugando", 28)
	boton(Rect2(z.position.x + 370, z.position.y + 190, 340, 80), "titulo", "Salir al menú", 28)
	txt(z.position + Vector2(0, 320), "La base se guarda sola al construir, al volver y al amanecer. Si sales de noche, vuelves a la mañana.", 21, GRIS, 0, fuente, false)


func _p_trueque(z: Rect2) -> void:
	var ts: Array = j.mercader.get("tratos", [])
	if ts.is_empty():
		parrafo(z.position + Vector2(0, 40), "El mercader ya ha recogido. Mañana vendrá otro.", z.size.x, 27)
		return
	_lista(z, ts.size(), 1, 104, func(i: int, c: Rect2) -> void:
		var t: Dictionary = ts[i]
		var si: bool = j.cuanto(t.pide) >= t.np
		_ficha(c, si)
		icono(t.pide, c.position + Vector2(60, 52), 76)
		txt(c.position + Vector2(110, 62), "%d %s" % [t.np, j.D.objetos[t.pide]], 28, HUESO if si else ROJO)
		icono("trato", c.get_center(), 64)
		icono(t.da, c.get_center() + Vector2(130, 0), 76)
		txt(c.get_center() + Vector2(180, 10), "%d %s" % [t.nd, j.D.objetos[t.da]], 28, VERDE)
		zonas.append({"r": c, "id": "trato:%d" % i}))
