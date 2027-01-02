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
var quedate := false
var ola_v := -2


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
	if "--muertes" in OS.get_cmdline_user_args():
		muertes_prueba()
		return
	if "--vistas" in OS.get_cmdline_user_args():
		vistas()
		return
	if "--casas" in OS.get_cmdline_user_args():
		casas()
		return
	if "--toques" in OS.get_cmdline_user_args():
		toques()
		return
	if Array(OS.get_cmdline_user_args()).any(func(a): return a.begins_with("--muestra")):
		muestra()
		return
	if Array(OS.get_cmdline_user_args()).any(func(a): return a.begins_with("--pueblo")):
		quedate = true
		j.saltar_prologo = true
		for a in OS.get_cmdline_user_args():
			if a.begins_with("--modo="):
				j.modo_nuevo = a.substr(7)
		j.empezar(false)
		monta_pueblo(18)
		return
	j.empezar(false)


func monta_pueblo(n: int) -> void:
	# Un pueblo ya crecido, para probar asedios y personalidades sin jugar horas.
	j.charla = []
	j.st.dia = 4
	for k in j.D.objetos:
		j.st.caja[k] = 400
	for q in [["c_ayuntamiento", 0, -9, 3], ["c_casona", 9, -11, 3], ["c_casona", -12.5, -11, 2], ["c_cabana", 16, -6, 2], ["c_granja", -13, 1, 1], ["c_granja", -13, 6, 1], ["c_aserradero", 14, 1, 1], ["c_cantera", 14, 6, 1], ["c_cocina", 6, -4, 1], ["c_fundicion", -8, 9, 1], ["c_cuartel", 8, 3, 1], ["c_taberna", -7.5, -14, 1], ["c_enfermeria", 4, -13.5, 1], ["c_torre", -5, 13, 2], ["c_torre", 5, 13, 2], ["c_torre2", 17, -12, 1], ["c_puesto", 0, 14, 2], ["c_puesto", 14, 11, 1], ["c_clavos", -2.5, 11, 1], ["c_clavos", 9, 11, 1], ["c_mortero", 2, 5, 1], ["c_llamas", -9, 14, 1], ["c_tesla", 3, -5, 1], ["c_bateria", -3, 2.5, 2], ["c_molino", 4.5, 0.5, 2], ["c_bateria", -3.5, 5, 2], ["c_poste", -5, 9, 1], ["c_poste", 6.5, 8, 1], ["c_poste", 0, 9, 1], ["c_foco", 0, 11.5, 2], ["c_foco", 11, 8, 1], ["c_farolillo", 2.5, -6.8, 1], ["c_almacen", 20, -3, 1]]:
		j.nueva_obra(q[0], Vector2(q[1], q[2]), 0.0, -1.0, true, q[3])
	for i in 9:
		j.nueva_obra("c_muralla" if i != 4 else "c_portalon", Vector2(-13 + i * 3.2 if i < 4 else -11.5 + i * 3.2, 17.5), 0.0)
	for i in n:
		j.pueblo.entra(j.pueblo.inventa())
	j.pueblo.coloca_todos()
	j.red()
	j.foto_mapa()


func foto(n: String) -> void:
	if fotos == "" or hechas.has(n) or DisplayServer.get_name() == "headless":
		return
	hechas[n] = true
	# Solo se dibuja para las fotos (en el taller no hay grafica). Hace falta --fixed-fps.
	RenderingServer.render_loop_enabled = true
	for i in 3:
		await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%02d_%s.png" % [fotos, hechas.size(), n])
	print("FOTO %s dibujos %d triangulos %d" % [n, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)])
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
	if int(t) % 400 == 0 and int(t) != int(t - dt):
		dice("ESTADO t %d modo %s panel [%s] obrando %s escena %d asedio %s noche %s p %s mov %s usa %s cerca %s" % [int(t), j.modo, j.ui.panel, j.obrando, j.escena.size(), j.asedio, j.noche, j.jug.p, j.mov, j.pide_usar, j.rotulo(j.cerca())])
	pico = maxf(pico, dt)
	atasco = atasco + dt if j.mov.length() > 0.1 and j.jug.p.distance_to(pos) < 0.4 * dt else maxf(0.0, atasco - dt * 2.0)
	pos = j.jug.p
	if not j.escena.is_empty():
		foto("escena_" + str(j.escena[0].i))
		if j.escena_t > 0.6:
			j.pasa_escena()
		return
	if j.paso_p >= 0:
		_prologo()
		return
	j.charla = []
	j.pide_usar = false
	j.pide_pegar = false
	var est: String = j.modo + ("_noche" if j.noche else "")
	if est != ult and dias > 0:
		ult = est
		dice("%s vida %d gas %d obras %d gente %d caja %s" % [est, int(j.st.vida), int(j.st.gas), j.obras.size(), j.st.gente.size(), JSON.stringify(j.st.caja)])
	if j.asedio and int(j.ola.i) != ola_v:
		ola_v = int(j.ola.i)
		dice("OLA %d de %d, %d bichos, %d lados, vecinos en pie %d, obras %d, ruinas %d, vida %d" % [ola_v + 1, j.ola.olas.size(), j.por_salir.size(), j.ola.lados.size(), j.pueblo.cuerpos.size(), j.obras.size(), j.st.ruinas.size(), int(j.st.vida)])
	elif not j.asedio:
		ola_v = -2
	if j.modo == "base":
		for o in j.obras:
			if o.d.has("prod") and int(o.get("alm", 0)) > 3:
				j.pueblo.recoge(o)
		if not j.st.premio.is_empty():
			foto("premio")
			dice("premio " + str(j.st.premio))
			j.premia(0)
		while not j.st.llega.is_empty():
			dice("llega " + str(j.st.llega[0].n) + " " + str(j.st.llega[0].ra))
			j.pueblo.acepta(0, true)
		if j.ui.panel in ["premio", "llegan", "edificio"]:
			j.ui.panel = ""
		for h in j.pueblo.cuerpos:
			if h.g.est != "" and not hechas.has("cr%d_%s" % [int(j.st.dia), h.g.n]):
				hechas["cr%d_%s" % [int(j.st.dia), h.g.n]] = true
				dice("crisis %s %s animo %d" % [h.g.n, h.g.est, int(h.g.an)])
	if j.modo == "muerto":
		foto("muerte")
		muertes += 1
		dice("MUERE por " + j.ui.motivo)
		j.levantarse()
		return
	if int(j.st.dia) > dias or t > 6000.0:
		dice("pueblo %d/%d animo %d ayto %d ruinas %d diario %s" % [j.st.gente.size(), j.pueblo.tope(), int(j.pueblo.animo_medio()), j.nivel_ayto(), j.st.ruinas.size(), str(j.st.diario.slice(0, 25).map(func(x): return x[1]))])
		print("BOT FIN asedios %d muertes %d mision %d bajas %d vistos %d armas %s fotograma_peor %.3f" % [int(j.st.asedios), muertes, int(j.st.mision), int(j.st.total), j.st.vistos.size(), str(j.st.armas), pico])
		get_tree().quit()
		return
	if j.st.vida < 55.0 and j.cuanto("venda") > 0:
		j.consume("venda")
	for k in [["hambre", 0], ["sed", 1]]:
		if j.st[k[0]] < 50.0 and j.mejor_comida(k[1]) != "":
			j.consume(j.mejor_comida(k[1]))
	var peligro = null
	var dm := 7.0
	for b in j.bichos:
		if b.muere <= 0.0 and not b.dormido and not b.d.has("manso") and b.p.distance_to(j.jug.p) < dm:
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


func _haz(s) -> void:
	# Ir hasta algo y mantener la mano.
	if s.p.distance_to(j.jug.p) < s.r + 0.25:
		j.mov = Vector2.ZERO
		j.pide_usar = true
	else:
		ve(j.rumbo(j.jug.p, s.p))


func _prologo() -> void:
	j.pide_usar = false
	j.pide_pegar = false
	if j.charla.size() > 0 and j.charla_t > 1.2:
		foto("prologo_%d" % j.paso_p)
		j.charla.pop_front()
		j.charla_t = 0.0
	if ult != "p%d" % j.paso_p:
		ult = "p%d" % j.paso_p
		dice("prologo paso " + str(j.paso_p))
	var vivos: Array = j.bichos.filter(func(b): return b.muere <= 0.0)
	if not vivos.is_empty():
		var b: Dictionary = vivos[0]
		foto("prologo_bicho")
		if b.p.distance_to(j.jug.p) - b.r > 1.5:
			ve(j.rumbo(j.jug.p, b.p))
		else:
			j.mov = Vector2.ZERO
			j.pide_pegar = true
		return
	if j.paso_p == 4:
		ve(j.rumbo(j.jug.p, j.centro(j.casa.entrada) + Vector2(0, 1.2)))
		return
	for s in j.sitios:
		if not s.hecho:
			_haz(s)
			return
	j.mov = Vector2.ZERO


func _dentro() -> void:
	foto("dentro_" + str(j.casa.tipo))
	for s in j.sitios:
		if not s.hecho and s.t in ["cofre", "botin"] and j.hueco() > 1 and j.st.vida > 35.0 and j.reloj < j.DIA - 35.0:
			if atasco < 3.0:
				_haz(s)
				return
			s.hecho = true
			atasco = 0.0
	for s in j.sitios:
		if s.t == "fuera":
			_haz(s)


func _villa() -> void:
	foto("villa")
	for t in ["encargo", "recluta"]:
		for s in j.sitios:
			if s.t == t and not s.hecho and not hechas.has(t + str(j.st.dia)):
				if s.p.distance_to(j.jug.p) < s.r:
					hechas[t + str(j.st.dia)] = true
					if t == "encargo":
						j.entrega()
						j.ui.panel = "encargo"
						set_process(false)
						await foto("panel_encargo")
						j.ui.panel = "tienda"
						await foto("panel_tienda")
						j.ui.panel = ""
						set_process(true)
					elif j.st.gente.size() < j.tiene_plazas() and j.cuanto("lata") >= 4 and j.cuanto("agua") >= 4:
						hechas.erase(t + str(j.st.dia))
						_haz(s)
				else:
					ve(s.p)
				return
	for s in j.sitios:
		if s.t == "salida":
			_haz(s)


func _zona() -> void:
	if not j.casa.is_empty():
		_dentro()
		return
	if j.zona.has("pueblo"):
		_villa()
		return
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
	if not j.puede(j.D.obras[n].c) or int(j.D.obras[n].get("ay", 0)) > j.nivel_ayto():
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
	if not j.st.ruinas.is_empty():
		j.rehace_todo()
	if int(t) % 7 == 0:
		j.pueblo.coloca_todos()
	if int(t) % 5 == 0 and j.st.gente.size() > 2:
		for o in j.obras.duplicate():
			if o.t in ["c_ayuntamiento", "c_torre", "c_puesto", "c_granja", "c_cabana"] and o.nv < j.nivel_max(o) and j.puede(j.coste_nivel(o)):
				j.mejora(o)
				dice("sube " + o.t)
				break
	for id in ["c_bomba", "a_lanza", "a_ballesta", "traje", "a_rayo", "c_estatua", "a_motosierra"]:
		j.investiga(id)
	for g in j.st.gente:
		if j.st.van.size() < 2 and not g.n in j.st.van and g.o != "mecanico":
			j.lleva(g.n)
	if j.cuanto("cuerda") < 4:
		j.hacer("cuerda")
	j.hacer("asado")
	for w in ["botas", "traje", "a_hacha", "a_bate", "a_pico", "a_escopeta", "a_lanza", "casco", "chaleco", "c_moto", "a_rayo"]:
		j.hacer(w)
	if j.cuanto("municion") < 12 and "a_escopeta" in j.st.armas:
		j.hacer("municion")
	if j.st.arma == "a_escopeta" and j.cuanto("municion") == 0:
		j.equipa("a_hacha" if "a_hacha" in j.st.armas else "a_llave")
	if j.cuanto("venda") < 3:
		j.hacer("venda")
	var plan := ["c_foco", "c_hoguera", "c_ayuntamiento", "c_cabana", "c_aserradero", "c_foco", "c_granja", "c_torre", "c_puesto", "c_cabana", "c_cantera", "c_chatarreria", "c_empalizada", "c_empalizada", "c_taller", "c_antena", "c_cuartel", "c_valla", "c_valla", "c_cocina", "c_torre", "c_mesa_plano", "c_cabana", "c_torreta", "c_pozo", "c_enfermeria", "c_telar", "c_almacen", "c_casona", "c_fundicion", "c_clavos", "c_taberna", "c_bateria", "c_ballesta", "c_torreta", "c_calabozo", "c_clavos", "c_puesto", "c_muralla", "c_muralla", "c_mortero", "c_torre2", "c_molino", "c_forja", "c_comercio", "c_llamas", "c_tesla"]
	var van := {}
	for o in plan:
		van[o] = int(van.get(o, 0)) + 1
		if j.tiene(o) < van[o]:
			var kw: float = j.D.obras[o].kw
			if j.carga + kw > j.tope and kw > 0:
				continue
			_obra(o)
	if j.st.gas < 55.0 and j.cuanto("gasolina") > 0:
		if j.gen().p.distance_to(j.jug.p) < 2.0:
			j.mov = Vector2.ZERO
			j.pide_usar = true
		else:
			ve(Vector2.ZERO)
		return
	if quedate:
		if t > 3.0 and not hechas.has("dia_pueblo"):
			foto("dia_pueblo")
		if t > 20.0 and not j.noche and j.reloj < j.DIA - 20.0:
			j.reloj += 0.1
		ve(Vector2(1.5, 8.0))
		return
	if j.reloj < j.DIA - 90.0:
		if t > 4.0:
			foto("base_dia%d" % int(j.st.dia))
			if int(j.st.dia) == 2 and not hechas.has("panel"):
				hechas["panel"] = true
				set_process(false)
				for x in ["construir", "mochila", "mapa", "ramas", "gente", "planos", "pausa"]:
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
		var zs: Array = j.D.zonas.filter(func(z): return j.ui._cierre(z) == "")
		j.viajar(zs[destino % zs.size()], j.st.energia > 40.0)
		destino += 1
		dice("viaja a " + str(j.viaje.z.n) + " energia %d nivel %d" % [int(j.st.energia), int(j.st.nivel)])
	else:
		ve(Vector2(2.5, 2.5))


func muestra() -> void:
	# Fotos preparadas de cada sitio, con su clima y sus bichos: --muestra (o --muestra=barrio,sierra)
	set_process(false)
	j.saltar_prologo = true
	j.empezar(false)
	if "--menus" in OS.get_cmdline_user_args():
		j.charla = []
		for k in j.D.objetos:
			j.st.caja[k] = 60
		j.st.gente = [{"n": "Marta", "o": "guardia", "cara": "h_guardia", "nv": 3, "xp": 0}, {"n": "Paco", "o": "hortelano", "cara": "h_viejo", "nv": 1, "xp": 0}]
		j.st.van = ["Marta"]
		for q in [["c_foco", -4.5, 4], ["c_foco", 5, 4.5], ["c_torreta", 4.5, -3], ["c_valla", -2, 7.5], ["c_valla", 0, 7.5], ["c_valla", 2, 7.5], ["c_huerto", -8.5, 6.5], ["c_taller", 8.5, -1], ["c_cabana", 1.5, -6], ["c_flores", 3, 1.5], ["c_farolillo", -2.5, 1.5], ["c_bandera", 6.5, 2], ["c_mesa_plano", -3.5, -1.5], ["c_enfermeria", 8.5, 5.5], ["c_molino", -9, 0]]:
			j.nueva_obra(q[0], Vector2(q[1], q[2]), 0.0, -1.0, true, 1 + int(q[0] == "c_torreta"))
		j._pon_gente(j.st.gente[0])
		j._pon_gente(j.st.gente[1])
		j.red()
		j.cambia_clima("claro")
		await get_tree().create_timer(1.0).timeout
		await foto("base_dia")
		j.abre_obra()
		j.cam_obra = Vector2(0, 5)
		await get_tree().create_timer(0.8).timeout
		j.elegir_obra("c_muro")
		j.mueve_ghost(Vector2(3, 7.5))
		await get_tree().create_timer(0.3).timeout
		await foto("obra")
		j.soltar_obra()
		j.elegida = j.obra_en(Vector2(4.5, -3))
		j.cam_obra = Vector2(3, 0)
		await get_tree().create_timer(0.8).timeout
		await foto("obra_elegida")
		j.cierra_obra()
		await get_tree().create_timer(0.8).timeout
		j.ui.panel = "plano"
		await get_tree().create_timer(0.3).timeout
		await foto("panel_plano")
		j.ui.panel = ""
		for x in ["construir", "mochila", "gente", "planos", "encargo", "tienda", "ramas", "bestias"]:
			j.ui.panel = x
			await get_tree().create_timer(0.3).timeout
			await foto("panel_" + x)
		j.ui.panel = ""
		j.st.dia = 5
		j.noche = true
		j.reloj = j.DIA + 5.0
		j.empieza_asedio()
		j.cambia_clima("tormenta")
		for w in ["m_payaso", "m_apagado", "b_sapo", "m_televisor", "m_enfermera", "b_arana", "m_bruto"]:
			j.nuevo_bicho(w, Vector2.from_angle(0.5 + 0.33 * j.bichos.size()) * 9.5)
		await get_tree().create_timer(2.6).timeout
		j.mensaje_t = 0.0
		await foto("asedio")
		j.causa = "sed"
		j.ui.motivo = "noche"
		j.modo = "muerto"
		await foto("muerte")
		get_tree().quit()
		return
	var cuales: Array = []
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--muestra="):
			cuales = Array(a.substr(10).split(","))
	for z in j.D.zonas:
		for dentro in [false, true]:
			var id: String = z.id + ("_dentro" if dentro else "")
			if (not cuales.is_empty() and not id in cuales) or (dentro and z.has("pueblo")):
				continue
			j.st.dia = 3
			j.noche = false
			j.reloj = 60.0
			if j.modo == "zona" and not j.casa.is_empty():
				j.salir_casa()
			j.montar_zona(z)
			j.charla = []
			j.cambia_clima(z.climas[-1] if z.id != "barrio" else "lluvia")
			j.jug.p = Vector2(0.6, 3.5) if z.has("pueblo") else Vector2(0.0, 9.0)
			for w in 3:
				if not z.has("pueblo"):
					j.nuevo_bicho(z.bichos[w % z.bichos.size()], j.jug.p + [Vector2(-4, -3.5), Vector2(3.6, -4.2), Vector2(0.4, -5.5)][w]).v = 0.2
			if dentro:
				for s in j.sitios:
					if s.t == "entrar":
						j.entrar(s)
						break
				if j.casa.is_empty():
					continue
				j.jug.p = j.centro(int(j.casa.nx) * (int(j.casa.ny) - 1) + int(j.casa.nx) / 2) - Vector2(0, 0.2)
				if not j.bichos.is_empty():
					j.bichos[0].p = j.jug.p + Vector2(1.9, -1.2)
			j.mirar = Vector2(-0.3, -0.95)
			j.jug.dolor = 9.0
			j.cam.position = Vector3.ZERO
			await get_tree().create_timer(0.9).timeout
			j.jug.dolor = 0.0
			j.st.vida = 100.0
			j.mensaje_t = 0.0
			await foto(id)
	get_tree().quit()


func _dedo(i: int, p: Vector2, baja: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = i
	e.position = p
	e.pressed = baja
	j.ui._input(e)
	for k in 2:
		await get_tree().process_frame


func _arrastra(i: int, a: Vector2, b: Vector2) -> void:
	for k in 10:
		var e := InputEventScreenDrag.new()
		e.index = i
		e.position = a.lerp(b, (k + 1) / 10.0)
		j.ui._input(e)
		await get_tree().process_frame


func _zona_de(id: String) -> Vector2:
	for z in j.ui.zonas:
		if z.id == id:
			return z.r.get_center()
	return Vector2(-1, -1)


func toques() -> void:
	# Prueba del modo obra con dedos de verdad.
	set_process(false)
	j.saltar_prologo = true
	j.empezar(false)
	j.charla = []
	for k in j.D.objetos:
		j.st.caja[k] = 60
	await get_tree().create_timer(0.5).timeout
	var t0 := _zona_de("obrar")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	print("TOQUE abre ", j.obrando)
	await get_tree().create_timer(0.8).timeout
	var c0: Vector2 = j.cam_obra
	await _dedo(0, Vector2(500, 250), true)
	await _arrastra(0, Vector2(500, 250), Vector2(640, 330))
	await _dedo(0, Vector2(640, 330), false)
	print("TOQUE mueve camara ", c0, " ", j.cam_obra)
	var jp: Vector2 = j.jug.p
	t0 = _zona_de("obra:c_foco")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	print("TOQUE elige ", j.ghost.get("t"), " ", j.ghost.get("p"))
	await get_tree().create_timer(0.6).timeout
	var g0: Vector2 = j.ghost.p
	var q: Vector2 = j.cam.unproject_position(Vector3(g0.x, 0, g0.y))
	await _dedo(0, q, true)
	await _arrastra(0, q, q + Vector2(-260, 90))
	await _dedo(0, q + Vector2(-260, 90), false)
	print("TOQUE arrastra pieza ", g0, " ", j.ghost.p, " cabe ", j.cabe("c_foco", j.ghost.p))
	var n: int = j.obras.size()
	t0 = _zona_de("gira")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	t0 = _zona_de("pon")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	print("TOQUE construye ", n, " ", j.obras.size(), " giro ", j.obras[-1].giro)
	var o: Dictionary = j.obras[-1]
	q = j.cam.unproject_position(Vector3(o.p.x, 0.5, o.p.y))
	await _dedo(0, q, true)
	await _dedo(0, q, false)
	print("TOQUE selecciona ", j.elegida != null)
	t0 = _zona_de("coge")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	t0 = Vector2(420, 260)
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	print("TOQUE lleva a ", j.ghost.get("p"), " cabe ", j.cabe("c_foco", j.ghost.p))
	t0 = _zona_de("pon")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	print("TOQUE movida ", j.obras.size(), " ", j.obras[-1].p)
	var z0: float = j.zoom_obra
	await _dedo(0, Vector2(400, 300), true)
	await _dedo(1, Vector2(700, 300), true)
	await _arrastra(1, Vector2(700, 300), Vector2(1000, 300))
	await _dedo(1, Vector2(1000, 300), false)
	await _dedo(0, Vector2(400, 300), false)
	print("TOQUE zoom ", z0, " ", j.zoom_obra, " jugador quieto ", jp == j.jug.p)
	t0 = _zona_de("obrar")
	await _dedo(0, t0, true)
	await _dedo(0, t0, false)
	print("TOQUE cierra ", not j.obrando)
	get_tree().quit()


func casas() -> void:
	# Entra y sale de edificios sin parar: la prueba del cierre al entrar.
	set_process(false)
	j.saltar_prologo = true
	j.empezar(false)
	var n := 0
	for vuelta in 2:
		for z in j.D.zonas:
			if z.has("pueblo"):
				continue
			j.st.dia = 3
			j.reloj = 60.0
			j.montar_zona(z)
			j.charla = []
			await get_tree().create_timer(0.7).timeout
			var q: Array = j.sitios.filter(func(s): return s.t == "entrar")
			for s in q.slice(0, 3):
				print("CASA entra %d %s %s" % [n, z.id, s.id])
				j.entrar(s)
				j.st.vida = 100.0
				await get_tree().create_timer(0.8).timeout
				j.salir_casa()
				await get_tree().create_timer(0.3).timeout
				n += 1
	print("CASA FIN ", n)
	if DisplayServer.get_name() == "headless":
		get_tree().quit()


func vistas() -> void:
	# Fotos de las pantallas del pueblo y de un asedio en marcha.
	set_process(false)
	j.saltar_prologo = true
	j.ui.panel = "modos"
	await foto("modos")
	j.ui.panel = ""
	j.empezar(false)
	monta_pueblo(20)
	j.cambia_clima("claro")
	j.jug.p = Vector2(1.5, 2.0)
	await get_tree().create_timer(14.0).timeout
	for g in j.st.gente:
		j.pueblo._rel(g, j.st.gente[rng_i(g)], 70.0)
	await foto("pueblo_dia")
	j.jug.p = Vector2(0, 10)
	await get_tree().create_timer(1.5).timeout
	await foto("pueblo_sur")
	j.ui.sel = j.obras.filter(func(o): return o.t == "c_granja")[0].id
	for x in ["edificio", "gente", "persona", "destinos", "diario", "premio", "llegan"]:
		if x == "persona":
			j.ui.quien = j.st.gente[2].id
		if x == "premio":
			j.st.premio = [0, 3, 7]
		if x == "llegan":
			j.st.llega = [j.pueblo.inventa(), j.pueblo.inventa()]
		j.ui.panel = x
		await get_tree().create_timer(0.3).timeout
		await foto("p_" + x)
	j.ui.panel = "edificio"
	j.ui.sel = j.obras.filter(func(o): return o.t == "c_ayuntamiento")[0].id
	await foto("p_ayto")
	j.ui.panel = ""
	j.st.premio = []
	j.pueblo.crisis(j.st.gente[3], "locura")
	j.pueblo.crisis(j.st.gente[5], "fuego")
	await get_tree().create_timer(1.0).timeout
	await foto("crisis")
	for g in j.st.gente:
		g.est = ""
	j.st.dia = 15
	j.noche = true
	j.empieza_asedio()
	await get_tree().create_timer(3.0).timeout
	await foto("asedio_prepara")
	j.ola.t = 0.01
	await get_tree().create_timer(13.0).timeout
	await foto("asedio_1")
	j.ola.i = 2
	j.ola.t = 0.01
	j.jug.p = Vector2(0, 12)
	await get_tree().create_timer(14.0).timeout
	j.st.vida = 100.0
	await foto("asedio_2")
	get_tree().quit()


func rng_i(g: Dictionary) -> int:
	return (j.st.gente.find(g) + 1) % j.st.gente.size()


func muertes_prueba() -> void:
	# Apagon total: hereda un vecino y, sin nadie, se borra la partida.
	set_process(false)
	j.saltar_prologo = true
	j.modo_nuevo = "total"
	j.empezar(false)
	j.st.caja.madera = 500
	j.nueva_obra("c_cabana", Vector2(8, 0), 0.0)
	for i in 2:
		j.pueblo.entra(j.pueblo.inventa())
	j.guardar()
	for i in 4:
		j.montar_zona(j.D.zonas[1])
		await get_tree().create_timer(0.5).timeout
		j.causa = "sed"
		j.caer(false)
		print("MUERTE %d modo %s gente %d cara %s guardada %s" % [i, j.modo, j.st.gente.size(), str(j.st.cara), j.hay_partida()])
		j.levantarse()
		print("  despues modo %s gente %d cara %s guardada %s obras %d muertos %s" % [j.modo, j.st.gente.size(), str(j.st.cara), j.hay_partida(), j.obras.size(), str(j.st.muertos)])
		if j.modo == "titulo":
			break
		await get_tree().create_timer(0.3).timeout
	get_tree().quit()
