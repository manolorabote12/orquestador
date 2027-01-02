extends Node
# La gente del pueblo: caracter, animo, trabajo, defensa, crisis y relaciones.
# Los textos viven en datos.json; aqui solo van las reglas.

const MAX_VISTOS := 26
const COMEN := ["guiso", "asado", "huevo", "verdura", "manzana", "bayas", "seta", "lata"]
const SOSOS := ["verdura", "bayas", "seta"]

var j: Node
var cuerpos: Array = []
var t_social := 0.0
var t_animo := 0.0
var t_arde := 0.0
var t_grito := 6.0
var rng := RandomNumberGenerator.new()


func _ready() -> void:
	rng.randomize()


func D(k: String):
	return j.D[k]


func modo() -> Dictionary:
	for m in j.D.modos:
		if m.id == j.st.get("modo", "normal"):
			return m
	return j.D.modos[1]


# ---------------------------------------------------------------- quien es cada uno

func completa(g: Dictionary) -> Dictionary:
	# Da una vida entera a un vecino nuevo, o a uno de una partida antigua.
	var r := RandomNumberGenerator.new()
	r.seed = hash(str(g.n) + str(j.st.semilla) + str(j.st.dia))
	if not g.has("id"):
		j.st.nid = int(j.st.get("nid", 0)) + 1
		g.id = int(j.st.nid)
	if not g.has("ra"):
		var ks: Array = j.D.rasgos.keys()
		var a: String = ks[r.randi() % ks.size()]
		var b: String = ks[r.randi() % ks.size()]
		while b == a or [a, b] in CHOCAN or [b, a] in CHOCAN:
			b = ks[r.randi() % ks.size()]
		g.ra = [a, b]
		g.mania = r.randi() % j.D.manias.size()
		g.miedo = r.randi() % j.D.miedos.size()
		g.an = 62.0
		g.rel = {}
		g.puesto = 0
		g.est = ""
		g.ham = 0
		g.duelo = 0
		g.hab = {"t": r.randi_range(1, 4), "p": r.randi_range(1, 4), "m": r.randi_range(1, 4)}
	g.nv = int(g.get("nv", 1))
	g.xp = int(g.get("xp", 0))
	return g


const CHOCAN := [["valiente", "cobarde"], ["optimista", "cenizo"], ["vago", "currante"], ["solitario", "fiestero"], ["vago", "manitas"], ["solitario", "cotilla"]]


func inventa() -> Dictionary:
	var caras: Dictionary = j.D.caras
	var ks: Array = caras.keys().filter(func(k): return ResourceLoader.exists("res://m/%s.glb" % k))
	# Primero las caras menos vistas: que no parezcan gemelos.
	var hay := {}
	for g in j.st.gente + j.st.get("llega", []):
		hay[g.get("cara", "")] = int(hay.get(g.get("cara", ""), 0)) + 1
	ks.shuffle()
	ks.sort_custom(func(a, b): return int(hay.get(a, 0)) < int(hay.get(b, 0)))
	var c: String = ks[0]
	var nn: Array = j.D["nombres_f" if int(caras[c][0]) == 1 else "nombres_m"]
	var libres: Array = nn.filter(func(n): return (j.st.gente + j.st.get("llega", [])).all(func(g): return g.n != n) and not n in j.st.get("muertos", []))
	var of: Array = caras[c][1]
	var g := {"n": libres[rng.randi() % libres.size()] if not libres.is_empty() else "%s %d" % [nn[0], rng.randi() % 99], "cara": c, "o": of[rng.randi() % of.size()], "nv": 1, "xp": 0}
	return completa(g)


func factor(g: Dictionary, k: String) -> float:
	var f := 1.0
	for r in g.ra:
		f *= float(j.D.rasgos.get(r, {}).get(k, 1.0))
	return f


func suma_r(g: Dictionary, k: String) -> float:
	var f := 0.0
	for r in g.ra:
		f += float(j.D.rasgos.get(r, {}).get(k, 0.0))
	return f


func nom(g: Dictionary, t: String) -> String:
	# Oficios y rasgos concuerdan con la persona.
	return j.D.fem.get(t, t) if int(j.D.caras.get(g.get("cara", ""), [0])[0]) == 1 else t


func sano(g: Dictionary) -> bool:
	return int(g.get("herido", 0)) < int(j.st.dia)


func de_id(i: int) -> Dictionary:
	for g in j.st.gente:
		if int(g.id) == i:
			return g
	return {}


func lista_obras() -> Array:
	return j.obras if j.zona.is_empty() else j.st.obras


func obra_id(i: int) -> Dictionary:
	for o in lista_obras():
		if int(o.get("id", 0)) == i and i > 0:
			return o
	return {}


func plazas(o: Dictionary) -> int:
	var d: Dictionary = j.D.obras.get(o.t, {})
	if d.has("prod"):
		return int(d.prod.plazas) + int(int(o.get("nv", 1)) / 2)
	if d.has("puesto"):
		return int(d.puesto) + int(int(o.get("nv", 1)) / 3)
	return 0


func en(o: Dictionary) -> Array:
	return j.st.gente.filter(func(g): return int(g.puesto) == int(o.get("id", 0)) and int(g.puesto) > 0)


func tope() -> int:
	var camas := 0
	var ay := 0
	for o in lista_obras():
		var nv := int(o.get("nv", 1))
		match o.t:
			"c_cabana":
				camas += nv + 1 + int(j.pk("villa4"))
			"c_casona":
				camas += 4 + 2 * nv
			"c_ayuntamiento":
				ay = maxi(ay, nv)
	return mini(camas, int(j.D.tope_gente[mini(ay, 6)]))


func defensa(o: Dictionary) -> bool:
	return j.D.obras.get(o.t, {}).has("puesto") and o.t != "c_enfermeria"


func asigna(g: Dictionary, id: int) -> void:
	g.puesto = id
	for h in cuerpos:
		if h.g == g:
			h.hace = ""
			h.cd = 0.0


func coloca_todos() -> void:
	# Un reparto razonable de un toque: primero comida, luego defensa y el resto de talleres.
	var orden: Array = []
	for o in lista_obras():
		if plazas(o) > 0:
			var d: Dictionary = j.D.obras[o.t]
			var peso := 3.0
			if o.t in ["c_granja", "c_cocina"]:
				peso = 0.0
			elif defensa(o):
				peso = 1.0
			elif o.t in ["c_aserradero", "c_cantera", "c_chatarreria"]:
				peso = 2.0
			orden.append([peso, o, d])
	orden.sort_custom(func(a, b): return a[0] < b[0])
	for vuelta in 6:
		for x in orden:
			var o: Dictionary = x[1]
			if en(o).size() >= mini(plazas(o), vuelta + 1):
				continue
			var mejor = null
			var mv := -1e9
			for g in j.st.gente:
				if int(g.puesto) > 0 or g.n in j.st.van:
					continue
				var v := encaja(g, o)
				if v > mv:
					mv = v
					mejor = g
			if mejor != null:
				asigna(mejor, int(o.id))
	j.suena("construir", -6, 1.3)


func encaja(g: Dictionary, o: Dictionary) -> float:
	# Lo bien que hace un trabajo, mas o menos entre 0,4 y 2,5.
	var d: Dictionary = j.D.obras.get(o.t, {})
	if d.has("prod"):
		return (0.7 + 0.1 * int(g.hab.t)) * factor(g, "trabajo") * (1.5 if g.o == d.prod.of else 1.0) * (1.0 + 0.06 * (int(g.nv) - 1))
	if o.t == "c_enfermeria":
		return 2.0 if g.o == "medico" else 0.8
	if d.has("cerca"):
		return pelea(g)
	return punteria(g)


func pelea(g: Dictionary) -> float:
	return (0.7 + 0.1 * int(g.hab.p)) * factor(g, "pelea") * (1.3 if g.o == "guardia" else 1.0) * (1.0 + 0.16 * (int(g.nv) - 1))


func punteria(g: Dictionary) -> float:
	return (0.7 + 0.1 * int(g.hab.m)) * factor(g, "tiro") * (1.3 if g.o == "guardia" else 1.0) * (1.0 + 0.16 * (int(g.nv) - 1))


# ---------------------------------------------------------------- produccion

func ritmo(o: Dictionary) -> float:
	# Tandas por segundo de un taller, segun quien trabaja alli.
	var d: Dictionary = j.D.obras.get(o.t, {})
	if not d.has("prod"):
		return 0.0
	var f := 0.0
	for g in en(o):
		if sano(g) and g.est == "" and not g.n in j.st.van:
			var v := encaja(g, o) * clampf(0.55 + float(g.an) / 110.0, 0.5, 1.4)
			if j.noche and not "insomne" in g.ra:
				v *= 0.35
			f += v
	return f / float(d.prod.cada) * (1.0 + 0.3 * (int(o.get("nv", 1)) - 1)) * (1.5 if j.pk("villa3") else 1.0)


func cabida(o: Dictionary) -> int:
	return (8 + 4 * int(o.get("nv", 1))) * (2 if cuantos("c_almacen") > 0 else 1)


func cuantos(t: String) -> int:
	var n := 0
	for o in lista_obras():
		if o.t == t:
			n += 1
	return n


func _produce(dt: float) -> void:
	if j.asedio:
		return
	for o in lista_obras():
		var d: Dictionary = j.D.obras.get(o.t, {})
		if not d.has("prod") or float(o.get("hp", 1)) <= 0.0:
			continue
		if d.kw > 0 and j.zona.is_empty() and not o.luzok:
			continue
		var r := ritmo(o)
		if r <= 0.0 or int(o.get("alm", 0)) >= cabida(o):
			continue
		o.av = float(o.get("av", 0.0)) + r * dt
		if o.av < 1.0:
			continue
		o.av -= 1.0
		var si := true
		for k in d.prod.pide:
			si = si and int(j.st.caja.get(k, 0)) >= int(d.prod.pide[k])
		o.falta = not si
		if not si:
			o.av = 0.9
			continue
		for k in d.prod.pide:
			j.st.caja[k] = int(j.st.caja[k]) - int(d.prod.pide[k])
		o.alm = int(o.get("alm", 0)) + 1
		if o.t == "c_cantera" and rng.randf() < 0.3:
			j.st.caja["hierro"] = int(j.st.caja.get("hierro", 0)) + 1


func recoge(o: Dictionary, callado := false) -> void:
	var n := int(o.get("alm", 0))
	if n <= 0:
		return
	o.alm = 0
	var d: Dictionary = j.D.obras[o.t]
	for k in d.prod.sale:
		var q := n * int(d.prod.sale[k])
		j.st.caja[k] = int(j.st.caja.get(k, 0)) + q
		if not callado:
			j.numeros.append({"p": Vector3(o.p.x, float(d.alto) + 0.6, o.p.y), "t": "+%d %s" % [q, j.D.objetos[k]], "v": 1.6, "c": Color("#bfe6b0"), "i": k})
	if not callado:
		j.suena("saquear", -6, 1.5)
		j.xp(1.0 + n * 0.3)


func recoge_todo() -> void:
	for o in lista_obras():
		if j.D.obras.get(o.t, {}).has("prod"):
			recoge(o, j.zona.size() > 0)


# ---------------------------------------------------------------- animo

func pensamientos(g: Dictionary) -> Array:
	# Por que esta como esta: [clave, puntos]. La pantalla los ensena uno a uno.
	var r := []
	var base := suma_r(g, "base")
	if base != 0.0:
		r.append(["basico", base])
	if int(g.ham) > 0:
		r.append(["hambre", -14.0 * minf(3.0, int(g.ham))])
	elif int(j.st.dia) > 1:
		r.append(["frio", -3.0] if g.get("soso", false) else ["comido", 5.0])
	r.append(["cama", 4.0] if j.st.gente.find(g) < _camas() else ["suelo", -12.0])
	# Dias buenos y dias malos, sin motivo aparente: a cada uno le tocan distintos.
	var racha := sin(float(j.st.dia) * 1.7 + float(g.id) * 4.1) * 13.0 + sin(float(j.st.dia) * 0.6 + float(g.id) * 2.3) * 7.0
	if absf(racha) > 5.0:
		r.append(["buen_dia" if racha > 0.0 else "mal_dia", racha])
	var b: int = j.animo()
	r.append(["bonito", minf(10.0, b * 0.7)] if b >= 4 else ["feo", -5.0])
	if cuantos("c_taberna") > 0:
		r.append(["taberna", 6.0 + suma_r(g, "taberna")])
	if j.clima in ["lluvia", "tormenta", "acida"] and suma_r(g, "agua") != 0.0:
		r.append(["lluvia", suma_r(g, "agua")])
	var oscuro: bool = j.saltado or j.st.gas <= 0.0
	if "bombillas" in g.ra:
		r.append(["oscuro", -14.0] if oscuro else ["luz", 12.0])
	elif oscuro and j.noche:
		r.append(["oscuro", -8.0])
	if int(g.get("duelo", 0)) > 0:
		r.append(["duelo", -5.0 * int(g.duelo) * (2.0 if "tierno" in g.ra else 1.0)])
	if int(j.st.get("orgullo", 0)) > 0:
		r.append(["asedio_ok", 4.0 * int(j.st.orgullo)])
	if j.faltan_dias() <= 1 and suma_r(g, "asedio") != 0.0:
		r.append(["asedio_miedo", suma_r(g, "asedio")])
	if not sano(g):
		r.append(["herido", -10.0])
	if int(g.puesto) > 0:
		var junto: Array = en(obra_id(int(g.puesto))).filter(func(x): return x != g)
		var s := 0.0
		for x in junto:
			var v := float(g.rel.get(str(x.id), 0))
			s += 7.0 if v >= 60 else (-9.0 if v <= -50 else 0.0)
		if s > 0.0:
			r.append(["amigo", minf(14.0, s)])
		elif s < 0.0:
			r.append(["rival", maxf(-18.0, s)])
		if "solitario" in g.ra and junto.is_empty():
			r.append(["solo", 10.0])
	else:
		r.append(["libre", -6.0 if "currante" in g.ra else 2.0])
	if int(g.get("pareja", 0)) > 0 and not de_id(int(g.pareja)).is_empty():
		r.append(["pareja", 12.0])
	var c := 0.0
	for x in j.st.gente:
		if x != g:
			c += suma_r(x, "contagia")
	if c != 0.0:
		r.append(["contagio", clampf(c, -9.0, 9.0)])
	if int(g.get("calma", 0)) >= int(j.st.dia):
		r.append(["tranquilo", 14.0])
	return r


func _camas() -> int:
	var n := 0
	for o in lista_obras():
		if o.t == "c_cabana":
			n += int(o.get("nv", 1)) + 1 + int(j.pk("villa4"))
		elif o.t == "c_casona":
			n += 4 + 2 * int(o.get("nv", 1))
	return n


func meta_animo(g: Dictionary) -> float:
	var a := 40.0
	for p in pensamientos(g):
		a += float(p[1])
	return clampf(a, 0.0, 100.0)


func animo_medio() -> float:
	if j.st.gente.is_empty():
		return 60.0
	var s := 0.0
	for g in j.st.gente:
		s += float(g.an)
	return s / j.st.gente.size()


func cara_animo(a: float) -> String:
	return "feliz" if a >= 66.0 else ("serio" if a >= 38.0 else ("triste" if a >= 20.0 else "loco"))


func _animo(dt: float) -> void:
	t_animo -= dt
	if t_animo > 0.0:
		return
	t_animo = 2.0
	for g in j.st.gente:
		g.an = move_toward(float(g.an), meta_animo(g), 1.1)
	if j.asedio or j.paso_p >= 0 or j.modo != "base":
		return
	var hay: int = j.st.gente.filter(func(g): return g.est != "").size()
	for g in j.st.gente:
		if g.est != "" or not sano(g) or hay >= 2 or g.n in j.st.van:
			continue
		var p := 0.0
		if float(g.an) < 24.0:
			p = 0.05 * (28.0 - float(g.an)) / 28.0
		for r in g.ra:
			if j.D.rasgos.get(r, {}).has("crisis"):
				p = p * 1.6 + (0.0022 if float(g.an) < 50.0 else 0.0009)
		if rng.randf() < p:
			crisis(g)
			hay += 1


# ---------------------------------------------------------------- crisis

func crisis(g: Dictionary, cual := "") -> void:
	var t: Array = []
	for r in g.ra:
		if j.D.rasgos.get(r, {}).has("crisis"):
			t += [j.D.rasgos[r].crisis, j.D.rasgos[r].crisis, j.D.rasgos[r].crisis]
	t += ["encierro", "atracon", "locura", "pelea"]
	if float(g.an) < 9.0:
		t += ["fuga", "fuga"]
	if cual == "":
		cual = t[rng.randi() % t.size()]
	if cual == "pelea" and j.st.gente.filter(func(x): return x != g and sano(x)).is_empty():
		cual = "locura"
	if cual == "fuego" and j.obras.size() < 3:
		cual = "locura"
	g.est = cual
	g.est_t = 26.0
	j.suena("risa" if cual in ["locura", "fuego"] else "fallo", -2)
	j.aviso("crisis:" + str(int(g.id)))
	for h in cuerpos:
		if h.g == g:
			h.hace = ""
			h.meta = h.p


func acaba_crisis(g: Dictionary, h) -> void:
	# Ha llegado a hacer lo que queria.
	var c: String = g.est
	g.est = ""
	g.an = maxf(float(g.an), 34.0)
	g.calma = int(j.st.dia)
	var extra := ""
	match c:
		"fuego":
			var o = h.get("blanco") if h != null else null
			if o == null or not o in j.obras:
				return
			o.arde = 16.0
			extra = str(o.d.n).to_lower()
			j.aviso("arde")
			j.suena("alarma", -4)
		"plomos":
			j.saltado = true
			j.calor = 1.0
			j.suena("plomos", 0)
		"encierro":
			g.herido = maxi(int(g.get("herido", 0)), int(j.st.dia))
		"atracon", "robo":
			var n := 7
			var ks: Array = COMEN if c == "atracon" else ["chatarra", "cobre", "bombilla", "tela", "cable"]
			for k in ks:
				var q := mini(n, int(j.st.caja.get(k, 0)))
				j.st.caja[k] = int(j.st.caja.get(k, 0)) - q
				n -= q
		"pelea":
			var x = h.get("blanco") if h != null else null
			if x == null:
				return
			extra = x.g.n
			for q in [g, x.g]:
				q.herido = maxi(int(q.get("herido", 0)), int(j.st.dia))
			_rel(g, x.g, -35.0)
			j.suena("golpe", 0)
		"fuga":
			diario("crisis_fuga", [g.n])
			quita(g)
			return
	diario("crisis_" + c, [g.n, extra] if c in ["fuego", "pelea"] else [g.n])


func calma(g: Dictionary) -> bool:
	# Sentarse a hablar. No siempre escucha.
	var p := 0.55 + 0.03 * int(j.st.nivel) + 0.15 * float(int(g.get("intentos", 0)))
	if rng.randf() < p:
		g.est = ""
		g.intentos = 0
		g.calma = int(j.st.dia) + 1
		g.an = maxf(float(g.an), 46.0)
		diario("calma", [g.n])
		j.aviso("calmado")
		j.xp(15.0)
		return true
	g.intentos = int(g.get("intentos", 0)) + 1
	j.aviso("no_escucha")
	return false


func encierra(g: Dictionary) -> void:
	if cuantos("c_calabozo") == 0:
		return
	g.est = ""
	g.herido = int(j.st.dia)
	g.an = maxf(float(g.an), 44.0)
	g.calma = int(j.st.dia) + 2
	diario("calabozo", [g.n])
	for h in cuerpos.duplicate():
		if h.g == g:
			_fuera_cuerpo(h)
	j.suena("puerta", 0)


func quita(g: Dictionary) -> void:
	j.st.gente.erase(g)
	j.st.van.erase(g.n)
	for x in j.st.gente:
		if int(x.get("pareja", 0)) == int(g.id):
			x.pareja = 0
	for h in cuerpos.duplicate():
		if h.g == g:
			_fuera_cuerpo(h)


func muere(g: Dictionary, k := "muere") -> void:
	for x in j.st.gente:
		if x != g:
			var v := float(x.rel.get(str(g.id), 0))
			x.duelo = int(x.get("duelo", 0)) + (4 if int(x.get("pareja", 0)) == int(g.id) else (3 if v >= 60 else 1))
	if not j.st.has("muertos"):
		j.st.muertos = []
	j.st.muertos.append(g.n)
	diario(k, [g.n])
	quita(g)
	j.aviso("muerto:" + str(g.n))
	j.suena("plomos", 0, 0.6)


func cae(g: Dictionary) -> void:
	# Un vecino sin vida: segun el modo, herido unos dias o muerto.
	var m := modo()
	var medico := false
	for o in lista_obras():
		if o.t == "c_enfermeria" and not en(o).is_empty():
			medico = true
	var p := float(m.muere)
	if m.id == "dificil" and medico:
		p *= 0.25
	if rng.randf() < p:
		muere(g)
		return
	g.herido = int(j.st.dia) + maxi(0, int(m.cura) - 1 - int(medico))
	diario("herido", [g.n])
	j.aviso("caido:" + str(g.n))


# ---------------------------------------------------------------- relaciones y diario

func _rel(a: Dictionary, b: Dictionary, n: float) -> void:
	var v0 := float(a.rel.get(str(b.id), 0))
	var v := clampf(v0 + n, -100.0, 100.0)
	a.rel[str(b.id)] = v
	b.rel[str(a.id)] = v
	if v0 < 60.0 and v >= 60.0:
		diario("amigos", [a.n, b.n])
	elif v0 > -50.0 and v <= -50.0:
		diario("rivales", [a.n, b.n])
	if v >= 88.0 and int(a.get("pareja", 0)) == 0 and int(b.get("pareja", 0)) == 0 and rng.randf() < 0.5:
		a.pareja = int(b.id)
		b.pareja = int(a.id)
		diario("pareja", [a.n, b.n])


func diario(k: String, v: Array) -> void:
	if not j.D.diario.has(k):
		return
	if not j.st.has("diario"):
		j.st.diario = []
	j.st.diario.push_front([int(j.st.dia), j.D.diario[k] % v])
	if j.st.diario.size() > 60:
		j.st.diario.resize(60)


func _social() -> void:
	var l: Array = j.st.gente
	for a in l:
		var junto: Array = en(obra_id(int(a.puesto))) if int(a.puesto) > 0 else l.filter(func(x): return int(x.puesto) <= 0)
		for b in junto:
			if int(b.id) <= int(a.id):
				continue
			var n := rng.randf_range(-7.0, 13.0) + suma_r(a, "social") * 1.5 + suma_r(b, "social") * 1.5
			if cuantos("c_taberna") > 0:
				n += 3.0
			if "cotilla" in a.ra or "cotilla" in b.ra:
				n *= 1.8
			if "rencoroso" in a.ra or "rencoroso" in b.ra:
				n = minf(n, 4.0)
			_rel(a, b, n)
	# Pequenas cosas que pasan de noche y solo cuenta el diario.
	if l.size() > 1 and rng.randf() < 0.6:
		var g: Dictionary = l[rng.randi() % l.size()]
		var op := ["rata", "cancion", "carta"]
		for r in g.ra:
			if r in ["sonambulo", "cucharas", "manitas", "gafe"]:
				op = [r, r, "cancion"]
		var e: String = op[rng.randi() % op.size()]
		diario(e, [g.n])
		if e == "cancion":
			for x in l:
				x.an = minf(100.0, float(x.an) + 4.0)
		elif e == "gafe":
			for o in lista_obras():
				if o.t != "c_generador" and rng.randf() < 0.2:
					o.hp = float(o.hp) * 0.7
					break
		elif e == "manitas":
			for o in lista_obras():
				o.hp = float(o.hp) * 1.0 if not o.has("hpmax") else minf(o.hpmax, o.hp + o.hpmax * 0.15)


func dia_nuevo() -> void:
	# Al amanecer: comer, curarse, hablar y ver quien llama a la puerta.
	var c: Dictionary = j.st.caja
	if cuantos("c_almacen") > 0:
		recoge_todo()
	j.st.orgullo = maxi(0, int(j.st.get("orgullo", 0)) - 1)
	var chill: bool = modo().id == "chill"
	for g in j.st.gente.duplicate():
		var n := int(maxf(1.0, factor(g, "come")))
		g.soso = true
		for i in n:
			var hay := ""
			for k in COMEN:
				if int(c.get(k, 0)) > 0:
					hay = k
					break
			if hay == "":
				g.ham = int(g.ham) + 1
			else:
				c[hay] = int(c[hay]) - 1
				g.ham = 0
				g.soso = bool(g.soso) and hay in SOSOS
		if int(c.get("agua", 0)) > 0 and int(j.st.dia) % 2 == 0:
			c.agua = int(c.agua) - 1
		g.duelo = maxi(0, int(g.get("duelo", 0)) - 1)
		if int(g.ham) >= 5 and not chill:
			diario("muere_hambre", [g.n])
			quita(g)
			continue
		if "cleptomano" in g.ra and rng.randf() < 0.3:
			for k in ["bombilla", "cobre", "tela", "chatarra"]:
				if int(c.get(k, 0)) > 2:
					c[k] = int(c[k]) - 2
					break
		if int(g.puesto) <= 0 and sano(g) and not g.n in j.st.van:
			# Quien esta libre busca por los alrededores.
			var k2: String = {"chatarrero": "chatarra", "hortelano": "verdura", "lenador": "madera", "cantero": "piedra"}.get(g.o, ["madera", "fibra", "chatarra", "bayas"][rng.randi() % 4])
			c[k2] = int(c.get(k2, 0)) + 3
		elif obra_id(int(g.puesto)).is_empty():
			g.puesto = 0
		else:
			exper(g, 1)
	_social()
	var sitio: int = tope() - j.st.gente.size()
	j.st.llega = []
	if sitio > 0 and int(j.st.dia) >= 2:
		var p := 0.3 + 0.35 * mini(1, cuantos("c_antena")) + 0.06 * int(j.st.fama) + 0.03 * mini(10, sitio) + (0.15 if animo_medio() > 62.0 else 0.0) + (1.0 if j.st.gente.is_empty() else (0.35 if j.st.gente.size() < 4 else 0.0))
		for i in 1 + cuantos("c_antena"):
			if rng.randf() < p and j.st.llega.size() < sitio:
				j.st.llega.append(inventa())


func exper(g: Dictionary, n: int) -> void:
	g.xp = int(g.xp) + n
	if int(g.xp) >= 4 * int(g.nv) and int(g.nv) < 10:
		g.xp = 0
		g.nv = int(g.nv) + 1


func acepta(i: int, si: bool) -> void:
	if i >= j.st.llega.size():
		return
	var g: Dictionary = j.st.llega[i]
	j.st.llega.remove_at(i)
	if si and j.st.gente.size() < tope():
		entra(g)


func entra(g: Dictionary) -> void:
	completa(g)
	j.st.gente.append(g)
	diario("llega", [g.n])
	if j.modo == "base":
		_pon(g, Vector2(0, 15))
		j.suena("amanece", -8, 1.3)
	j.mision()


func coste_entreno(g: Dictionary) -> Dictionary:
	return {"guiso": int(g.nv), "chatarra": 3 * int(g.nv)} if int(g.nv) < 4 else {"guiso": int(g.nv), "acero": int(g.nv) - 2}


func entrena(g: Dictionary) -> void:
	var m := 0
	for o in lista_obras():
		if o.t == "c_cuartel":
			m = maxi(m, 2 + 2 * int(o.get("nv", 1)))
	var c := coste_entreno(g)
	if int(g.nv) >= m or not j.puede(c):
		j.suena("fallo", -6)
		return
	j.paga(c)
	g.nv = int(g.nv) + 1
	j.suena("construir", -3, 1.3)


# ---------------------------------------------------------------- cuerpos en la base

func monta() -> void:
	cuerpos.clear()
	for g in j.st.gente:
		completa(g)
		if not g.n in j.st.van or true:
			_pon(g)
	# Los que faltan tambien tienen su sitio.
	var i := 0
	for n in j.st.get("muertos", []):
		if i < 24:
			j.decora("c_tumba", Vector2(-23.0 + 1.7 * (i % 8), -20.0 + 1.9 * (i / 8)), 0.95, 0.0, 0.1 * sin(i * 2.1))
		i += 1


func _pon(g: Dictionary, p = null) -> void:
	if cuerpos.size() >= MAX_VISTOS or not sano(g):
		return
	var h: Dictionary = j.pieza(g.get("cara", "h_ingeniera"), 1.72 * (1.0 + 0.03 * sin(float(g.id) * 2.3)), 0.5)
	h.g = g
	h.p = p if p != null else Vector2.from_angle(float(g.id) * 2.4) * (3.5 + 0.35 * (int(g.id) % 12))
	h.meta = h.p
	h.hace = ""
	h.cd = rng.randf() * 2.0
	h.at = 0.0
	h.golpe = 0.0
	h.y = 0.0
	h.hpmax = (60.0 + 14.0 * int(g.nv)) * factor(g, "vida")
	h.hp = h.hpmax
	h.dice = ""
	h.dice_t = 0.0
	j._sombra_redonda(h, 0.5)
	j.pon(h, h.p)
	h.n.set_meta("amigo", true)
	cuerpos.append(h)


func _fuera_cuerpo(h: Dictionary) -> void:
	cuerpos.erase(h)
	if is_instance_valid(h.n):
		h.n.queue_free()


func _anda(h: Dictionary, a: Vector2, vel: float, dt: float) -> bool:
	var v: Vector2 = a - h.p
	h.y = move_toward(h.y, 0.0, dt * 9.0)
	if v.length() < 0.3:
		return true
	h.p = j._saca(h.p + v.normalized() * minf(vel * dt, v.length()), 0.35)
	for o in j.obras:
		var m: float = float(o.d.r) * 0.72 + 0.3
		if not o.d.has("suelo") and not o.d.has("pasa") and o.t != "c_valla" and o.p.distance_squared_to(h.p) < m * m and o.p.distance_to(a) > m:
			# Rodea el edificio por el lado que mas le acerca.
			var q: Vector2 = (h.p - o.p).normalized()
			var l := q.orthogonal()
			h.p = o.p + (q * m + l * signf(l.dot(v)) * vel * dt).normalized() * m
	h.n.rotation.y = lerp_angle(h.n.rotation.y, atan2(v.x, v.y), dt * 9.0)
	j.anima(h, "corre" if vel > 2.6 else "anda", vel / (3.6 if vel > 2.6 else 1.5))
	return false


func mueve(dt: float) -> void:
	_produce(dt)
	_animo(dt)
	_fuegos(dt)
	t_grito -= dt
	for h in cuerpos.duplicate():
		if not is_instance_valid(h.n):
			cuerpos.erase(h)
			continue
		var g: Dictionary = h.g
		h.cd -= dt
		h.at -= dt
		h.dice_t -= dt
		if h.golpe > 0.0:
			h.golpe = maxf(0.0, h.golpe - dt * 4.0)
			for m in h.mats:
				m.set_shader_parameter("golpe", h.golpe * 0.7)
		if h.hp <= 0.0 and h.hace != "cae":
			h.hace = "cae"
			h.cd = 1.2
			j.anima(h, "cae", 1.0, true)
			j.suena("dano", -4, 0.8)
		if h.hace == "cae":
			if h.cd <= 0.0:
				_fuera_cuerpo(h)
				cae(g)
			continue
		if not sano(g):
			_fuera_cuerpo(h)
			continue
		if g.est != "":
			_loco(h, dt)
		elif j.asedio:
			_lucha(h, dt)
		elif j.noche:
			_duerme(h, dt)
		else:
			_trabaja(h, dt)
		if is_instance_valid(h.n):
			h.n.position = Vector3(h.p.x, h.y, h.p.y)
			h.n.visible = h.p.distance_squared_to(j.cam_obra if j.obrando else j.jug.p) < 560.0


func _trabaja(h: Dictionary, dt: float) -> void:
	var o := obra_id(int(h.g.puesto))
	if o.is_empty():
		_pasea(h, dt)
		return
	var i := en(o).find(h.g)
	var a := 0.9 + 1.25 * i
	var sitio: Vector2 = o.p + Vector2(sin(a - 1.2), cos(a - 1.2)) * (float(o.d.r) + 0.75)
	if defensa(o) and h.cd > 0.0:
		_pasea(h, dt)
		return
	if _anda(h, sitio, 1.7, dt):
		h.n.rotation.y = lerp_angle(h.n.rotation.y, atan2(o.p.x - h.p.x, o.p.y - h.p.y), dt * 8.0)
		if o.d.has("prod") and not o.get("falta", false) and int(o.get("alm", 0)) < cabida(o):
			if h.at <= 0.0:
				h.at = rng.randf_range(1.0, 1.7)
				j.anima(h, "ataca" if o.t in ["c_aserradero", "c_cantera", "c_fundicion", "c_chatarreria", "c_armeria"] else "recoge", 1.0, true)
		elif h.at <= 0.0:
			j.anima(h, "quieto")
			if h.cd < -6.0:
				h.cd = rng.randf_range(4.0, 12.0)


func _pasea(h: Dictionary, dt: float) -> void:
	if h.g.o == "mecanico" and int(h.g.puesto) <= 0:
		var roto = null
		for o in j.obras:
			if o.hp < o.hpmax * 0.9 and (roto == null or o.hp / o.hpmax < roto.hp / roto.hpmax):
				roto = o
		if roto != null:
			if _anda(h, roto.p + (h.p - roto.p).normalized() * (float(roto.d.r) + 0.6), 2.0, dt) or h.p.distance_to(roto.p) < float(roto.d.r) + 1.2:
				roto.hp = minf(roto.hpmax, roto.hp + 9.0 * dt)
				if h.at <= 0.0:
					h.at = 1.2
					j.anima(h, "ataca", 1.0, true)
			return
	if _anda(h, h.meta, 1.2, dt):
		if h.at <= 0.0:
			j.anima(h, "quieto")
		if h.hace != "para":
			h.hace = "para"
			h.at = rng.randf_range(2.0, 6.0)
		elif h.at <= 0.0:
			h.hace = ""
			h.meta = Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(2.5, 9.0)


func _duerme(h: Dictionary, dt: float) -> void:
	# De noche cada uno a su cama; los sonambulos y los insomnes, a lo suyo.
	if "insomne" in h.g.ra:
		_trabaja(h, dt)
		return
	if "sonambulo" in h.g.ra:
		_pasea(h, dt)
		return
	var casa := Vector2(-5.5, -2.6)
	for o in j.obras:
		if o.t in ["c_casona", "c_cabana"] and (int(h.g.id) + int(o.get("id", 0))) % 3 == 0 or o.t == "c_casona":
			casa = o.p + Vector2(0, float(o.d.r) + 0.5)
	if _anda(h, casa, 1.9, dt):
		h.n.scale = Vector3.ONE * 0.01


func despierta() -> void:
	for h in cuerpos:
		if is_instance_valid(h.n):
			h.n.scale = Vector3.ONE
	# Los que ya se han curado vuelven a salir.
	for g in j.st.gente:
		if sano(g) and not cuerpos.any(func(h): return h.g == g):
			_pon(g)


func _lucha(h: Dictionary, dt: float) -> void:
	h.n.scale = Vector3.ONE
	var g: Dictionary = h.g
	var o := obra_id(int(g.puesto))
	var arriba := false
	var puesto := Vector2(-4.0, -2.0) + Vector2.from_angle(float(g.id)) * 1.5
	var lejos := false
	var alc := 1.7
	if not o.is_empty() and defensa(o):
		var i := en(o).find(g)
		if o.d.has("cerca"):
			puesto = o.p + Vector2.from_angle(float(j.st.get("lado", 0.0)) + 0.9 * (i - 1)) * (float(o.d.r) + 0.9)
		else:
			lejos = true
			alc = float(o.d.get("alcance", 8.0))
			puesto = o.p + Vector2.from_angle(TAU * i / maxf(1.0, plazas(o))) * (0.45 if o.t != "c_torre2" else 1.0)
			arriba = o.t in ["c_torre", "c_torre2"]
	elif "cobarde" in g.ra or o.is_empty() and g.o != "guardia" and not "valiente" in g.ra:
		# Los que no defienden se meten en casa.
		_duerme(h, dt)
		return
	var presa = null
	var dm := alc + 2.0 if lejos else (11.0 if "valiente" in g.ra else 6.5)
	for b in j.bichos:
		if b.muere <= 0.0 and not b.d.has("manso"):
			var de: float = b.p.distance_to(h.p)
			if de < dm and (lejos or b.p.distance_to(puesto) < 9.0):
				dm = de
				presa = b
	if presa != null and dm - presa.r < alc:
		h.n.rotation.y = lerp_angle(h.n.rotation.y, atan2(presa.p.x - h.p.x, presa.p.y - h.p.y), dt * 10.0)
		if h.at <= 0.0:
			h.at = 1.25 if lejos else 0.95
			j.anima(h, "dispara" if lejos else "ataca", 1.4, true)
			var da := 15.0 * punteria(g) if lejos else 19.0 * pelea(g)
			if lejos:
				j.chispa(h.p, presa.p, 1.2 + h.y, Color("#ffe3a0"), true)
				j.suena("golpe", -17, 1.9)
			else:
				j.suena("golpe", -13, 1.1)
			j._dana(presa, da, (presa.p - h.p).normalized() * (1.0 if lejos else 3.0), rng.randf() < 0.35)
			if presa.muere > 0.0:
				g.bajas = int(g.get("bajas", 0)) + 1
				exper(g, 1)
	elif presa != null and not lejos:
		_anda(h, presa.p, 3.9, dt)
	elif arriba and h.p.distance_to(puesto) < float(o.d.r) + 1.1:
		h.p = puesto
		j.anima(h, "quieto")
	elif _anda(h, puesto, 3.6, dt) and h.at <= 0.0:
		j.anima(h, "quieto")
		h.n.rotation.y = lerp_angle(h.n.rotation.y, PI / 2.0 - float(j.st.get("lado", 0.0)), dt * 4.0)
	if arriba and h.p.distance_to(puesto) < 0.2:
		h.y = float(o.d.alto) * (0.56 if o.t == "c_torre" else 0.7)
	if t_grito <= 0.0:
		t_grito = rng.randf_range(4.0, 9.0)
		h.dice = j.D.gritos[rng.randi() % j.D.gritos.size()]
		h.dice_t = 2.2


func _loco(h: Dictionary, dt: float) -> void:
	h.n.scale = Vector3.ONE
	var g: Dictionary = h.g
	g.est_t = float(g.get("est_t", 20.0)) - dt
	match g.est:
		"fuego", "plomos":
			if h.get("blanco") == null or not h.blanco in j.obras:
				var l: Array = j.obras.filter(func(o): return (o.t == "c_generador") == (g.est == "plomos") and not o.d.has("suelo"))
				if l.is_empty():
					g.est = ""
					return
				h.blanco = l[rng.randi() % l.size()]
			_anda(h, h.blanco.p, 1.5, dt)
			if h.p.distance_to(h.blanco.p) < float(h.blanco.d.r) + 1.0 and float(g.est_t) < 17.0:
				acaba_crisis(g, h)
				h.blanco = null
		"pelea":
			if h.get("blanco") == null or not h.blanco in cuerpos:
				var mal = null
				for x in cuerpos:
					if x != h and x.g.est == "" and (mal == null or float(g.rel.get(str(x.g.id), 0)) < float(g.rel.get(str(mal.g.id), 0))):
						mal = x
				if mal == null:
					g.est = ""
					return
				h.blanco = mal
			_anda(h, h.blanco.p, 2.3, dt)
			if h.p.distance_to(h.blanco.p) < 1.1 and float(g.est_t) < 18.0:
				acaba_crisis(g, h)
				h.blanco = null
		"fuga":
			_anda(h, Vector2(h.p.x * 1.2, 30.0), 1.5, dt)
			if h.p.y > 24.0:
				acaba_crisis(g, h)
		"locura":
			if _anda(h, h.meta, 4.2, dt):
				h.meta = Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(2.5, 6.0)
			if float(g.est_t) <= 0.0:
				acaba_crisis(g, h)
		_:
			if _anda(h, Vector2(-5.5, -2.8), 1.6, dt) and float(g.est_t) < 12.0 or float(g.est_t) <= 0.0:
				acaba_crisis(g, h)


func _fuegos(dt: float) -> void:
	t_arde -= dt
	var toca := t_arde <= 0.0
	if toca:
		t_arde = 1.0
	for o in j.obras.duplicate():
		if float(o.get("arde", 0.0)) <= 0.0:
			continue
		o.arde -= dt
		o.golpe = maxf(o.golpe, 0.35)
		if toca:
			j._rompe(o, o.hpmax * 0.035 / maxf(0.3, float(j.st.dificil) * 0.75))
			j.chispa(o.p, o.p + Vector2(rng.randf_range(-0.6, 0.6), rng.randf_range(-0.6, 0.6)), float(o.d.alto), Color("#ff8a3a"))
			if rng.randf() < 0.07 and j.clima != "lluvia":
				for q in j.obras:
					if q != o and q.p.distance_to(o.p) < 3.6 and float(q.get("arde", 0.0)) <= 0.0 and q.t != "c_generador":
						q.arde = 12.0
						break
		if j.clima in ["lluvia", "tormenta"]:
			o.arde -= dt


# ---------------------------------------------------------------- si cae el jugador

func heredero() -> Dictionary:
	for g in j.st.gente:
		if sano(g):
			return g
	return j.st.gente[0] if not j.st.gente.is_empty() else {}
