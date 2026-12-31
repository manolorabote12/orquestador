extends Node
# Robot de pruebas: juega dias enteros, saca fotos y apunta lo que pasa.
#   godot --path . -- --bot=6 --fotos=/tmp/fotos

var j: Node
var dias := 6
var fotos := ""
var t := 0.0
var ult := ""
var hechas := {}
var destino := 0
var atasco := 0.0
var pos := Vector2.ZERO
var lados: Array = []
var muertes := 0
var pico := 0.0


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--bot="):
			dias = int(a.substr(6))
		if a.begins_with("--fotos="):
			fotos = a.substr(8)
	if fotos != "":
		RenderingServer.render_loop_enabled = false
	for i in 40:
		lados.append(Vector2.from_angle(i * 2.4) * (3.2 + 0.23 * i))
	await get_tree().create_timer(1.0).timeout
	await foto("titulo")
	if "--muestra" in OS.get_cmdline_user_args():
		muestra()
		return
	j.empezar(false)


func foto(n: String) -> void:
	if fotos == "" or hechas.has(n) or DisplayServer.get_name() == "headless":
		return
	hechas[n] = true
	# Solo se dibuja para las fotos (en el taller no hay grafica). Hace falta --fixed-fps.
	RenderingServer.render_loop_enabled = true
	for i in 3:
		await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%02d_%s.png" % [fotos, hechas.size(), n])
	RenderingServer.render_loop_enabled = false


func dice(s: String) -> void:
	print("BOT d%d %3.0fs %s" % [int(j.st.dia), j.reloj, s])


func ve(p: Vector2) -> bool:
	var v: Vector2 = p - j.jug.p
	var giro := 0.0
	if atasco > 0.6:
		giro = 1.2 if int(t) % 4 < 2 else -1.2
	j.mov = v.normalized().rotated(giro) if v.length() > 0.5 else Vector2.ZERO
	return v.length() <= 0.6


func _process(dt: float) -> void:
	if j.modo == "titulo":
		return
	if j.modo == "viaje":
		foto("viaje")
		return
	t += dt
	pico = maxf(pico, dt)
	atasco = atasco + dt if j.mov.length() > 0.1 and j.jug.p.distance_to(pos) < 0.4 * dt else maxf(0.0, atasco - dt * 2.0)
	pos = j.jug.p
	j.charla = []
	j.pide_usar = false
	j.pide_pegar = false
	var est: String = j.modo + ("_noche" if j.noche else "")
	if est != ult and dias > 0:
		ult = est
		dice("%s vida %d gas %d obras %d gente %d caja %s" % [est, int(j.st.vida), int(j.st.gas), j.obras.size(), j.st.gente.size(), JSON.stringify(j.st.caja)])
	if j.modo == "muerto":
		foto("muerte")
		muertes += 1
		dice("MUERE por " + j.ui.motivo)
		j.levantarse()
		return
	if int(j.st.dia) > dias or t > 6000.0:
		print("BOT FIN asedios %d muertes %d mision %d bajas %d vistos %d armas %s fotograma_peor %.3f" % [int(j.st.asedios), muertes, int(j.st.mision), int(j.st.total), j.st.vistos.size(), str(j.st.armas), pico])
		get_tree().quit()
		return
	for k in [["venda", "vida", 55.0], ["lata", "hambre", 50.0], ["agua", "sed", 50.0]]:
		if j.st[k[1]] < k[2] and j.cuanto(k[0]) > 0:
			j.consume(k[0])
	var peligro = null
	var dm := 7.0
	for b in j.bichos:
		if b.muere <= 0.0 and not b.dormido and b.p.distance_to(j.jug.p) < dm:
			dm = b.p.distance_to(j.jug.p)
			peligro = b
	if peligro != null and (dm < 4.5 or j.noche):
		var alc: float = j.D.armas[j.st.arma].alc + peligro.r - 0.3
		if dm > alc:
			ve(peligro.p)
		else:
			j.mov = (j.jug.p - peligro.p).normalized() * (0.9 if j.jug.cd > 0.15 else 0.0)
			j.pide_pegar = true
		if dm < 3.0:
			foto("pelea_" + (str(j.zona.id) if j.modo == "zona" else "noche%d" % int(j.st.dia)))
		return
	for q in j.D.ramas:
		for n in q.nodos:
			j.aprende(n.id)
	if j.modo == "zona":
		_zona()
	else:
		_base()


func _zona() -> void:
	for q in j.tapan:
		if q.v > 0.7 and q.alto > 6.0:
			foto("tapado")
	if j.sitios.filter(func(s): return s.hecho).size() > 3:
		foto("zona_" + str(j.zona.id))
	if j.sitios.any(func(s): return s.t == "salida" and s.p.distance_to(j.jug.p) < 9.0) and j.sitios.any(func(s): return s.hecho):
		foto("salida")
	var mejor = null
	var dm := 1e9
	for s in j.sitios:
		if not s.hecho and s.t != "salida" and s.p.distance_to(j.jug.p) < dm:
			dm = s.p.distance_to(j.jug.p)
			mejor = s
	var salida = j.sitios.filter(func(s): return s.t == "salida")[0]
	if j.reloj > j.DIA - 45.0 or j.noche or mejor == null or j.hueco() <= 1 or j.st.vida < 30.0:
		mejor = salida
	if mejor.p.distance_to(j.jug.p) < mejor.r + 0.35:
		j.mov = Vector2.ZERO
		j.pide_usar = true
		# Si hay algo mas cerca que lo que se busca, se registra primero.
		if j.usando == null and j.cerca() != null and j.cerca().t == "salida" and mejor.t != "salida":
			ve(mejor.p)
	else:
		ve(mejor.p)


func _obra(n: String) -> bool:
	if not j.puede(j.D.obras[n].c):
		return false
	for p in lados:
		var q := Vector2(snappedf(p.x, 0.5), snappedf(p.y, 0.5))
		if j.cabe(n, q):
			j.paga(j.D.obras[n].c)
			j.nueva_obra(n, q, 0.0)
			j.red()
			j.mision()
			dice("construye " + n)
			return true
	return false


func _base() -> void:
	if j.noche and not j.asedio:
		foto("noche_tranquila")
		var cama = j.sitios.filter(func(s): return s.t == "dormir")[0]
		if cama.p.distance_to(j.jug.p) < cama.r + 0.3:
			j.mov = Vector2.ZERO
			j.pide_usar = true
		else:
			ve(cama.p)
		return
	if j.noche:
		if j._vivos() > 3:
			foto("noche_%d" % int(j.st.dia))
		if j.saltado:
			var g: Dictionary = j.gen()
			if g.p.distance_to(j.jug.p) < 2.0:
				j.mov = Vector2.ZERO
				j.pide_usar = true
			else:
				ve(g.p)
			return
		var roto = null
		for o in j.obras:
			if o.hp < o.hpmax * 0.6 and (roto == null or o.hp / o.hpmax < roto.hp / roto.hpmax):
				roto = o
		if roto != null and j.cuanto("chatarra") > 0:
			if roto.p.distance_to(j.jug.p) < float(roto.d.r) + 1.0:
				j.mov = Vector2.ZERO
				j.pide_usar = true
			else:
				ve(roto.p)
			return
		ve(Vector2(2.2, 2.2))
		return
	for w in ["a_hacha", "a_escopeta", "a_lanza", "casco", "chaleco", "c_moto", "a_rayo"]:
		j.hacer(w)
	if j.cuanto("municion") < 12 and "a_escopeta" in j.st.armas:
		j.hacer("municion")
	if j.st.arma == "a_escopeta" and j.cuanto("municion") == 0:
		j.equipa("a_hacha" if "a_hacha" in j.st.armas else "a_llave")
	if j.cuanto("venda") < 3:
		j.hacer("venda")
	var plan := ["c_foco", "c_foco", "c_valla", "c_valla", "c_taller", "c_torreta", "c_cabana", "c_deposito", "c_bateria", "c_torreta", "c_huerto", "c_molino", "c_forja", "c_foco", "c_torreta", "c_comercio", "c_solar", "c_cocina", "c_enfermeria", "c_bateria", "c_torreta"]
	var van := {}
	for o in plan:
		van[o] = int(van.get(o, 0)) + 1
		if j.tiene(o) < van[o]:
			var kw: float = j.D.obras[o].kw
			if j.carga + kw > j.tope and kw > 0:
				continue
			_obra(o)
			break
	if j.st.gas < 55.0 and j.cuanto("gasolina") > 0:
		if j.gen().p.distance_to(j.jug.p) < 2.0:
			j.mov = Vector2.ZERO
			j.pide_usar = true
		else:
			ve(Vector2.ZERO)
		return
	if j.reloj < j.DIA - 90.0:
		if t > 4.0:
			foto("base_dia%d" % int(j.st.dia))
			if int(j.st.dia) == 2 and not hechas.has("panel"):
				hechas["panel"] = true
				set_process(false)
				for x in ["construir", "mochila", "mapa", "ramas", "pausa"]:
					j.ui.panel = x
					await get_tree().create_timer(0.3).timeout
					await foto("panel_" + x)
					if x == "mapa":
						j.ui.destino = "gasolinera"
						await get_tree().create_timer(0.3).timeout
						await foto("panel_mapa2")
					if x == "mochila":
						j.st.bolsa = {"chatarra": 27, "madera": 12, "agua": 4}
						j.ui.pestana = 2
						await get_tree().create_timer(0.3).timeout
						await foto("panel_mochila2")
						j.st.bolsa = {}
						j.ui.pestana = 0
				j.ui.panel = ""
				set_process(true)
		var zs: Array = j.D.zonas.filter(func(z): return not z.has("moto") or "c_moto" in j.st.traje)
		j.viajar(zs[destino % zs.size()], j.st.energia > 40.0)
		destino += 1
		dice("viaja a " + str(j.viaje.z.n) + " energia %d nivel %d" % [int(j.st.energia), int(j.st.nivel)])
	else:
		ve(Vector2(2.5, 2.5))


func muestra() -> void:
	# Foto preparada para ensenar el estilo: --muestra
	set_process(false)
	j.empezar(false)
	j.charla = []
	j.st.dia = 2
	j.noche = true
	j.reloj = j.DIA + 5.0
	j.montar_zona(j.D.zonas[0])
	for b in j.bichos:
		b.n.queue_free()
	j.bichos.clear()
	var casa = j.sitios.filter(func(q): return q.has("id") and q.id == "c_bloque")
	if not casa.is_empty():
		j.jug.p = casa[0].p + Vector2(1.5, 5.0)
	j.mirar = Vector2(-0.6, -0.8)
	for q in [Vector2(-4.5, -1.5), Vector2(3.8, -2.4), Vector2(-3.0, 2.6)]:
		var b = j.nuevo_bicho("m_apagado", j.jug.p + q)
		b.v = 0.4
	RenderingServer.render_loop_enabled = true
	j.cam.position = Vector3.ZERO
	await get_tree().create_timer(1.6).timeout
	await foto("muestra")
	get_tree().quit()
