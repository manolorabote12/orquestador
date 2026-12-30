"""Ropa que se engancha a los huesos: piezas sacadas de los modelos 3D ya pintados y puntos de los huesos en cada imagen.
	python ropa.py piezas <donante> [donante...]    -> RIG_SALIDA/p_<donante>_<pieza>.png + piezas_<donante>.json
	python ropa.py puntos <personaje> [...]         -> RIG_SALIDA/puntos_<personaje>.json   (x, y en altos del personaje desde los pies)"""
import json, math, os, sys
import numpy as np, bpy, bmesh, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig, escena  # noqa: E402
ID = rig.ID; SAL = os.environ.get("RIG_SALIDA", "."); GLB = os.environ.get("RIG_GLB", ".")
ANG, INC = math.radians(296), .06; ESCALA = 230
DER = np.array([math.cos(ANG), math.sin(ANG), 0]); ATR = np.array([math.sin(ANG) * math.cos(INC), -math.cos(ANG) * math.cos(INC), math.sin(INC)]); ARR = np.cross(ATR, DER)
## pieza: (huesos que la forman, articulacion de salida, articulacion de llegada)
PIEZAS = {"casco": (("Head", "Neck"), "Neck", "Coronilla"), "peto": (("Spine", "Spine1", "LowerBack", "LeftShoulder", "RightShoulder"), "LowerBack", "Neck"), "falda": (("Hips",), "Hips", "Neck"),
	"muslo": (("RightUpLeg",), "RightUpLeg", "RightLeg"), "bota": (("RightLeg", "RightFoot", "RightToeBase"), "RightLeg", "RightFoot"), "pie": (("RightFoot", "RightToeBase"), "RightFoot", "RightPunta"),
	"hombro": (("RightArm",), "RightArm", "RightForeArm"), "brazo": (("RightForeArm",), "RightForeArm", "RightHand"), "guante": (("RightHand",), "RightHand", "RightDedos")}
CANON = {"hombro": (0, 0, -1), "brazo": (0, 0, -1), "guante": (0, 0, -1), "muslo": (0, 0, -1), "bota": (0, 0, -1)}

def camara(ang):
	global DER, ATR, ARR
	a = math.radians(ang); DER = np.array([math.cos(a), math.sin(a), 0]); ATR = np.array([math.sin(a) * math.cos(INC), -math.cos(a) * math.cos(INC), math.sin(INC)]); ARR = np.cross(ATR, DER)

def pant(p): p = np.asarray(p, float); return np.stack([p @ DER, p @ ARR], -1)

def piezas(q):
	import hacer, tropas  # noqa: F401
	ob, v = rig.cargar(f"{GLB}/{q}.glb"); J = rig.articulaciones(v, hacer.AJ.get(q, {})); W = rig.pesos(ob, v, J); escena.preparar(ob, 640, 640 / (ESCALA * 2), 296, 32, .5); cam = bpy.context.scene.camera
	base = ob.data.copy(); F = np.array([W[list(p.vertices)].mean(0) for p in base.polygons]); info = {}
	for n, (hs, a, b) in PIEZAS.items():
		m = F[:, [ID[h] for h in hs]].sum(1) > .5
		if m.sum() < 60: continue
		p = v.copy(); A, B = J[a].copy(), J[b].copy()
		if n in CANON: R = rig._min_rot(B - A, np.array(CANON[n], float)); p = (p - A) @ R.T + A; B = A + R @ (B - A)
		me = base.copy(); me.vertices.foreach_set("co", (p - A + np.array([0, 0, .5])).astype(np.float32).ravel()); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(~m)[0]], context="FACES"); bm.to_mesh(me); bm.free(); ob.data = me; me.update()
		r = f"{SAL}/p_{q}_{n}.png"; escena.foto(r); im = cv2.imread(r, cv2.IMREAD_UNCHANGED); k = im[..., 3] > 20
		if k.sum() < 80: os.remove(r); continue
		import hacer as H
		im = H.pintar(im, 2.0); al = im[..., 3] > 6; yy, xx = np.where(al); y0, y1, x0, x1 = max(0, yy.min() - 2), yy.max() + 3, max(0, xx.min() - 2), xx.max() + 3; cv2.imwrite(r, im[y0:y1, x0:x1])
		## El centro de la imagen mira al punto (0,0,.5): ahi esta la articulacion de salida.
		d = pant(B - A) * ESCALA; info[n] = {"w": int(x1 - x0), "h": int(y1 - y0), "ax": int(160 - x0), "ay": int(160 - y0), "bx": round(float(160 - x0 + d[0]), 1), "by": round(float(160 - y0 - d[1]), 1)}
	json.dump(info, open(f"{SAL}/piezas_{q}.json", "w")); print("PIEZAS", q, sorted(info), flush=True)

PTS = ["Hips", "LowerBack", "Neck", "Head", "Coronilla", "RightArm", "RightForeArm", "RightHand", "RightDedos", "LeftArm", "LeftForeArm", "LeftHand", "LeftDedos", "RightUpLeg", "RightLeg", "RightFoot", "RightPunta", "LeftLeg", "LeftFoot", "LeftPunta"]
CUELGA = {"Coronilla": "Head", "RightDedos": "RightHand", "LeftDedos": "LeftHand", "RightPunta": "RightToeBase", "LeftPunta": "LeftToeBase"}

def de_pose(P, G, J, sube, arma=None):
	"""Lista [x, y, x, y...] en milesimas de altura: x hacia delante en pantalla, y hacia arriba desde el suelo."""
	r = []
	for n in PTS:
		if n in CUELGA: h = CUELGA[n]; p = P[ID[h]] + G[ID[h]] @ (J[n] - J[h])
		else: p = P[ID[n]]
		x, y = pant(p + np.array([0, 0, sube])); r += [int(round(x * 1000)), int(round(y * 1000))]
	if arma is not None: a = np.asarray(arma, float); a = a / (np.linalg.norm(a) + 1e-9); x, y = pant(a); r += [int(round(x * 1000)), int(round(y * 1000))]
	return r

def puntos(q):
	import hacer as H
	sys.modules["hacer"] = H; import monstruos, tropas, oficios, costa, selva, farol, hundida, cielo, lunares, razas, hielo, solfuego, marselva, farolmar, vientoluna, protas, combate  # noqa: E401, F401
	os.environ["RIG_PUNTOS"] = "1"; H.hacer(q)

def cuerpo(q):
	"""El personaje sin su arma y con los gestos de cada oficio: tajo, tiro, apunta y vara. Hojas en RIG_SALIDA/<q>/."""
	import hacer as H
	sys.modules["hacer"] = H; import monstruos, tropas as T, oficios, costa, selva, farol, hundida, cielo, lunares, razas, hielo, solfuego, marselva, farolmar, vientoluna, protas, combate  # noqa: E401, F401
	os.environ["RIG_CUERPO"] = os.environ["RIG_SIN_ARMA"] = "1"; H.SAL = f"{SAL}/{q}"; os.makedirs(H.SAL, exist_ok=True); suyo, pre = H.MON.get(q), combate.prepara
	def mon(J):
		A = pre(q, J, suyo(J) if suyo else H.animaciones(q, J)); R = {a: A[a] for a in ("idle", "walk", "run") if a in A}
		if "run" not in R: R["run"] = T.corre(J)
		R["tajo"] = T.escudero(J)["attack"]; R["tiro"] = H.animaciones("arquero", J)["attack"]; R["apunta"] = T.ballestero(J)["attack"]; R["vara"] = T.curandera(J)["cast"]; return R
	H.MON[q] = mon; combate.prepara = lambda a, b, c: c; c0 = H.contexto
	def ctx(quien, an, i, n, ex, P, G, J):
		if an == "tajo": return c0("escudero", "attack", i, n, ex, P, G, J)
		if an == "vara": return c0("curandera", "cast", i, n, ex, P, G, J)
		return {}
	H.contexto = ctx; meta, _ = H.hacer(q); json.dump(meta, open(f"{H.SAL}/meta.json", "w"), default=float, separators=(",", ":")); print("CUERPO", q, flush=True)

def armas():
	"""Cada arma suelta, de pie (o apuntando hacia delante), con el punto de la mano y el de la punta."""
	import hacer as H
	sys.modules["hacer"] = H; import monstruos, tropas as T, oficios, costa, selva, farol, hundida, cielo, lunares, razas as R, hielo, solfuego, marselva, farolmar, vientoluna, protas as PR, combate  # noqa: E401, F401
	Z, Y = np.array([0, 0, 1.0]), np.array([0, -1.0, 0]); O = np.zeros(3)
	def color(h, at, col, metal=True, luz=None): getattr(h, at).o.data.materials[0] = H.brillo(luz, .5) if luz else H.material(col, metal); return h
	def soloesp(c):
		h = c()
		if hasattr(h, "s"): h.s.en(np.array([0, 0, -50.0]), (-.7, -.7, 0))
		return h
	L = {"espada": (T.Acero, Z), "mandoble": (T.Mandoble, Z), "mazo": (R.Mazo, Z), "hacha": (R.Hachas, Z), "guadana": (H.Guadana, Z), "lanza": (R.LanzaHielo, Z), "bronce": (lambda: soloesp(R.Khopesh), Z),
		"arco": (H.Arco, Y), "arco_t": (H.Arco, Y), "arco_hielo": (lambda: color(H.Arco(), "a", None, luz=(.45, .8, 1.0)), Y), "arco_hielo_t": (lambda: color(H.Arco(), "a", None, luz=(.45, .8, 1.0)), Y), "arco_oro": (lambda: color(H.Arco(), "a", (.62, .42, .12)), Y), "arco_oro_t": (lambda: color(H.Arco(), "a", (.62, .42, .12)), Y),
		"ballesta": (T.Ballesta, Y), "ballesta_oro": (lambda: color(T.Ballesta(), "a", (.7, .48, .14)), Y), "orbe": (PR.Orbe, Z), "llama": (lambda: H.Baston("llama"), Z), "sol": (R.SolBaston, Z), "hoja": (lambda: H.Baston("hoja"), Z), "farol": (lambda: H.Baston("farol"), Z),
		"escudo": (lambda: T.Paves(), None), "escudo_oro": (lambda: T.Paves((.62, .42, .12), .6, .2, (.8, .6, .22)), None), "escudo_negro": (lambda: T.Paves((.10, .05, .09), .66, .23, (.13, .11, .14)), None), "escudo_azul": (lambda: T.Paves((.05, .12, .3), .62, .2), None)}
	info = {}
	for n, (c, d) in L.items():
		bpy.ops.wm.read_factory_settings(use_empty=True); h = c(); ob = next(o for o in bpy.data.objects if o.type == "MESH"); escena.preparar(ob, 900, 900 / (ESCALA * 2), 296, 40, 0.0); t = 1 if n.endswith("_t") else 0
		if d is None: h.en(O, (-.72, -.72, .06)); d_ = Z * .3
		else:
			izq = np.array([.25, 0, -.2]); ctx = {"mano": lambda L_: O if L_ == ("Left" if n.startswith("arco") else "Right") else (np.array([.0, .36, .02]) if n.startswith("arco") else izq), "anim": "idle", "quien": "x", "arma": d, "izq": Z, "atras": .42, "osc": 0, "t": .3, "tension": t, "flecha": bool(t), "arco_dir": Y, "arco_up": (-.05, 0, 1), "escudo_o": (0, 0, -50), "escudo_n": (-.7, -.7, 0), "tensa": 1}
			if n == "guadana": ctx["atras"] = .5
			h.poner(ctx); d_ = d * .5
			if n == "hacha": [x.ver(False) for x in h.v["Left"]]
		r = f"{SAL}/a_{n}.png"; escena.foto(r); im = H.pintar(cv2.imread(r, cv2.IMREAD_UNCHANGED), 2.0); al = im[..., 3] > 6; yy, xx = np.where(al); y0, y1, x0, x1 = max(0, yy.min() - 2), yy.max() + 3, max(0, xx.min() - 2), xx.max() + 3; cv2.imwrite(r, im[y0:y1, x0:x1]); c_ = im.shape[0] / 2; q = pant(d_) * ESCALA
		info[n] = {"w": int(x1 - x0), "h": int(y1 - y0), "ax": round(float(c_ - x0), 1), "ay": round(float(c_ - y0), 1), "bx": round(float(c_ - x0 + q[0]), 1), "by": round(float(c_ - y0 - q[1]), 1)}
	json.dump(info, open(f"{SAL}/armas.json", "w")); print("PIEZAS armas", len(info), flush=True)

if __name__ == "__main__" and sys.argv[1] == "armas": armas()
if __name__ == "__main__" and sys.argv[1] == "cuerpo":
	try: cuerpo(sys.argv[2])
	except Exception as e: import traceback; traceback.print_exc(); print("MAL", sys.argv[2], repr(e), flush=True)
if __name__ == "__main__" and sys.argv[1] == "puntos":
	for q in sys.argv[2:]:
		try: puntos(q)
		except Exception as e: print("MAL", q, repr(e), flush=True)
if __name__ == "__main__" and sys.argv[1] == "piezas":
	[piezas(q) for q in sys.argv[2:]]
