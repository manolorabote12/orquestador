"""Esqueleto automatico para personajes de TRELLIS.2 en pose A: articulaciones, pesos y movimiento capturado."""
import math
import numpy as np
import bpy, bmesh, mathutils

HUESOS = [("Hips", -1), ("LeftUpLeg", 0), ("LeftLeg", 1), ("LeftFoot", 2), ("LeftToeBase", 3), ("RightUpLeg", 0), ("RightLeg", 5), ("RightFoot", 6), ("RightToeBase", 7),
	("LowerBack", 0), ("Spine", 9), ("Spine1", 10), ("Neck", 11), ("Head", 12), ("LeftShoulder", 11), ("LeftArm", 14), ("LeftForeArm", 15), ("LeftHand", 16),
	("RightShoulder", 11), ("RightArm", 18), ("RightForeArm", 19), ("RightHand", 20)]
N = [h[0] for h in HUESOS]; PADRE = [h[1] for h in HUESOS]; ID = {n: i for i, n in enumerate(N)}
C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)   # CMU (Y arriba, mira a +Z) -> Blender (Z arriba, mira a -Y)

def cargar(glb, limpia=True):
	if limpia: bpy.ops.wm.read_factory_settings(use_empty=True)
	ya = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glb); bpy.ops.object.select_all(action="DESELECT")
	ob = max((o for o in bpy.data.objects if o.type == "MESH" and o not in ya), key=lambda o: len(o.data.vertices))
	bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
	v = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
	alto = v[:, 2].max() - v[:, 2].min(); v[:, 2] -= v[:, 2].min(); v /= alto
	pecho = (v[:, 2] > .6) & (v[:, 2] < .75) & (np.abs(v[:, 0] - np.median(v[:, 0])) < .1); v[:, 0] -= (v[pecho, 0].max() + v[pecho, 0].min()) / 2; v[:, 1] -= np.median(v[pecho, 1])
	poner(ob, v); return ob, v

def poner(ob, v):
	ob.data.vertices.foreach_set("co", v.astype(np.float32).ravel()); ob.data.update()

def articulaciones(v, aj=None):
	"""Posiciones de las articulaciones midiendo la malla. «aj» corrige a mano lo que haga falta."""
	aj = aj or {}; J = {}
	def corte(a, b, eje=2, m=None):
		q = (v[:, eje] >= a) & (v[:, eje] < b); return v[q & m] if m is not None else v[q]
	# cuello: lo mas estrecho entre pecho y cabeza
	zs = np.arange(.79, .872, .008); an = [np.ptp(corte(z, z + .01)[:, 0]) if len(corte(z, z + .01)) > 5 else 9 for z in zs]; zc = aj.get("cuello", zs[int(np.argmin(an))])
	ent = aj.get("entrepierna")
	if ent is None:
		ent = .44
		for z in np.arange(.2, .52, .01):
			s = corte(z, z + .01)
			if len(s) and (np.abs(s[:, 0]) < .012).sum() > 0 and z > .3: ent = min(.5, z); break
	zh = aj.get("cadera", max(.485, min(.53, ent + .05)))
	medio = lambda q: (np.percentile(q[:, 1], 2) + np.percentile(q[:, 1], 98)) / 2  # noqa: E731
	tr = lambda z: medio(corte(z - .01, z + .01, 2, np.abs(v[:, 0]) < .1))  # noqa: E731
	for L, sg in (("Left", 1), ("Right", -1)):
		lado = v[:, 0] * sg > .012
		tob = corte(.05, .08, 2, lado); xt, yt = np.median(tob[:, 0]), np.median(tob[:, 1])
		zp0 = v[lado & (v[:, 2] < .3), 2].min(); pie = corte(zp0, zp0 + .03, 2, lado); cad = np.array([sg * aj.get("ancho_cadera", .052), medio(corte(zh - .07, zh - .04, 2, lado & (np.abs(v[:, 0]) < .13))) - .004, zh])
		J[L + "UpLeg"] = cad; tob_p = np.array([xt, medio(tob) + .012, .055]); rod = cad * .47 + tob_p * .53; r = corte(rod[2] - .02, rod[2] + .02, 2, lado); rod[1] = medio(r[np.abs(r[:, 0]) < .2]) - .008; rod[0] = .5 * rod[0] + .5 * np.median(r[:, 0])
		J[L + "Leg"] = rod; J[L + "Foot"] = tob_p; J[L + "ToeBase"] = np.array([np.median(pie[:, 0]), pie[:, 1].min() + .045, .015]); J[L + "Punta"] = np.array([np.median(pie[:, 0]), pie[:, 1].min(), .012])
		# brazo: linea por el centro de las rebanadas
		br = v[(v[:, 0] * sg > .16) & (v[:, 2] > .4)]; pt = (br[:, 0] * sg).max(); xs = np.linspace(.17, pt - .012, 16); cen = []
		for x in xs:
			q = br[np.abs(br[:, 0] * sg - x) < .012]
			if len(q): cen.append([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2, (q[:, 2].min() + q[:, 2].max()) / 2])
		cen = np.array(cen); pto = cen[-1]; xh = aj.get("hombro_x", .098)
		k = max(3, len(cen) // 2); f = np.polyfit(cen[:k, 0], cen[:k, 2], 1); hom = np.array([sg * xh, np.median(cen[:3, 1]), min(aj.get("hombro_z", zc - .045), f[0] * sg * xh + f[1])])
		lar = np.linalg.norm(pto - hom); en = lambda u: np.array([np.interp(abs(hom[0]) + (abs(pto[0]) - abs(hom[0])) * u, np.abs(np.r_[hom[0], cen[:, 0]]), np.r_[hom[i], cen[:, i]]) for i in range(3)])  # noqa: E731
		J[L + "Arm"] = hom; J[L + "ForeArm"] = en(.43); J[L + "Hand"] = en(.79); J[L + "Dedos"] = pto; J[L + "Shoulder"] = np.array([sg * .022, hom[1], hom[2] + .008])
		if "brazo" in aj:  # modelo con los brazos pegados al cuerpo: (x, z) de hombro, codo, muñeca y dedos a mano
			for n_, (x, z) in zip(("Arm", "ForeArm", "Hand", "Dedos"), aj["brazo"]): q = v[(np.abs(v[:, 0] * sg - x) < .03) & (np.abs(v[:, 2] - z) < .02)]; J[L + n_] = np.array([sg * x, medio(q) if len(q) > 4 else hom[1], z])
			J[L + "Shoulder"] = np.array([sg * .022, J[L + "Arm"][1], J[L + "Arm"][2] + .008])
	zp = (J["LeftArm"][2] + J["RightArm"][2]) / 2
	yc = J["LeftUpLeg"][1]; ya = (J["LeftArm"][1] + J["RightArm"][1]) / 2; en = lambda u: yc + (ya - yc) * u  # noqa: E731
	J["Hips"] = np.array([0, yc, zh + .015]); J["LowerBack"] = np.array([0, en(.1), zh + .045]); J["Spine"] = np.array([0, en(.42), zh + (zp - zh) * .42]); J["Spine1"] = np.array([0, en(.72), zh + (zp - zh) * .72])
	J["Neck"] = np.array([0, tr(zc) + .008, zc - .012]); J["Head"] = np.array([0, tr(zc) + .002, zc + .028]); J["Coronilla"] = np.array([0, tr(zc), .99]); return J

FIN = {"Hips": "LowerBack", "LeftToeBase": "LeftPunta", "RightToeBase": "RightPunta", "LowerBack": "Spine", "Spine": "Spine1", "Spine1": "Neck", "Neck": "Head", "Head": "Coronilla", "LeftHand": "LeftDedos", "RightHand": "RightDedos",
	"LeftUpLeg": "LeftLeg", "LeftLeg": "LeftFoot", "LeftFoot": "LeftToeBase", "RightUpLeg": "RightLeg", "RightLeg": "RightFoot", "RightFoot": "RightToeBase", "LeftShoulder": "LeftArm", "LeftArm": "LeftForeArm", "LeftForeArm": "LeftHand",
	"RightShoulder": "RightArm", "RightArm": "RightForeArm", "RightForeArm": "RightHand"}

def pesos(ob, v, J):
	"""Pesos por calor de hueso (Blender) sobre una copia soldada; despues se suavizan y se copian a la malla con textura."""
	me = bpy.data.meshes.new("w"); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); bm.to_mesh(me); bm.free()
	c = bpy.data.objects.new("w", me); bpy.context.scene.collection.objects.link(c)
	ar = bpy.data.objects.new("a", bpy.data.armatures.new("a")); bpy.context.scene.collection.objects.link(ar); bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = ar; ar.select_set(True); bpy.ops.object.mode_set(mode="EDIT")
	for n in N:
		b = ar.data.edit_bones.new(n); b.head = J[n]; b.tail = J[FIN[n]]
	bpy.ops.object.mode_set(mode="OBJECT"); ESC = 10
	for o in (c, ar): o.scale = (ESC,) * 3
	bpy.ops.object.select_all(action="SELECT"); bpy.context.view_layer.objects.active = ar; ob.select_set(False); bpy.ops.object.transform_apply(scale=True); bpy.ops.object.parent_set(type="ARMATURE_AUTO")
	W = np.zeros((len(me.vertices), len(N)), np.float32); gid = {g.index: ID[g.name] for g in c.vertex_groups if g.name in ID}
	for i, x in enumerate(me.vertices):
		for g in x.groups:
			if g.group in gid: W[i, gid[g.group]] = g.weight
	p = np.array([x.co[:] for x in me.vertices]) / ESC; sin = W.sum(1) < .05; print("huesos: sin peso", int(sin.sum()), "de", len(p))
	# red de seguridad: distancia al hueso
	A = np.array([J[n] for n in N]); B = np.array([J[FIN[n]] for n in N])
	if sin.any():
		q = p[sin][:, None]; t = np.clip(((q - A) * (B - A)).sum(-1) / ((B - A) ** 2).sum(-1), 0, 1)[..., None]; d = np.linalg.norm(q - (A + t * (B - A)), axis=-1); w = 1 / (d + .004) ** 4; W[sin] = w / w.sum(1, keepdims=True)
	# un lado no arrastra al otro, y la cabeza va entera
	for n in N:
		if n.startswith("Left") : W[p[:, 0] < -.03, ID[n]] = 0
		if n.startswith("Right"): W[p[:, 0] > .03, ID[n]] = 0
	cab = np.clip((p[:, 2] - J["Head"][2]) / .03, 0, 1) * (np.abs(p[:, 0]) < np.where(p[:, 2] > .93, .4, .12)); W *= (1 - cab)[:, None]; W[:, ID["Head"]] += cab
	E = np.array([e.vertices[:] for e in me.edges]); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
	for _ in range(6):
		S = np.zeros_like(W); n_ = np.zeros(len(W)); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); np.add.at(n_, E.ravel(), 1); W = .5 * W + .5 * S / np.maximum(n_, 1)[:, None]
	W /= np.maximum(W.sum(1, keepdims=True), 1e-6); kd = mathutils.kdtree.KDTree(len(p))
	for i, x in enumerate(p): kd.insert(x, i)
	kd.balance(); idx = np.array([kd.find(x)[1] for x in v])
	for o in (c, ar): bpy.data.objects.remove(o)
	return W[idx]

def capa(v, W, J, atras=.075, alto=.8, ancho=.3):
	"""Capas y melenas: hueso propio colgado de la espalda, para que caigan por su peso en vez de doblarse con el cuerpo."""
	y0 = np.interp(v[:, 2], [J["Hips"][2], J["Spine1"][2], J["Neck"][2]], [J["Hips"][1], J["Spine1"][1], J["Neck"][1]]); q = np.clip((v[:, 1] - y0 - atras) / .03, 0, 1) * np.clip((alto - v[:, 2]) / .1, 0, 1) * (np.abs(v[:, 0]) < ancho); print("capa:", int((q > .5).sum())); return q

def color(ob):
	"""Color de cada vertice leido de su textura."""
	n = len(ob.data.vertices); lo = np.empty(len(ob.data.loops), int); ob.data.loops.foreach_get("vertex_index", lo); uv = np.empty(len(lo) * 2); ob.data.uv_layers.active.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); nt = ob.data.materials[0].node_tree; b = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED"); q = b.inputs["Base Color"].links[0].from_node
	while q.type != "TEX_IMAGE": q = next(i.links[0].from_node for i in q.inputs if i.links)
	w, h = q.image.size; px = np.empty(w * h * 4, np.float32); q.image.pixels.foreach_get(px); px = px.reshape(h, w, 4); c = np.zeros((n, 3)); c[lo] = px[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1), :3]; return c

def capa_blanca(ob, v, W, J):
	c = color(ob); mx, mn = c.max(1), c.min(1); m = ((mx > .3) & ((mx - mn) / np.maximum(mx, .01) < .3) & (np.abs(v[:, 0]) < .33) & (v[:, 2] < .83) & (v[:, 1] > J["Spine1"][1] + .015)).astype(float); m = np.maximum(m, capa(v, W, J, .045, .84, .33) > .4); cl = (mx > .22) & ((mx - mn) / np.maximum(mx, .01) < .4); m = np.maximum(m, (v[:, 2] < .56) & (v[:, 2] > .09) & cl & (v[:, 1] > J["Hips"][1] - .02) & (np.abs(v[:, 0]) < .4)); m = np.maximum(m, (v[:, 2] < .48) & (v[:, 2] > .05) & (np.abs(v[:, 0]) > .165)); E = np.empty(len(ob.data.edges) * 2, int); ob.data.edges.foreach_get("vertices", E); E = E.reshape(-1, 2)
	kd = mathutils.kdtree.KDTree(len(v)); [kd.insert(x, i) for i, x in enumerate(v)]; kd.balance(); q = v[:, 1] > J["Spine1"][1] - .02; o = m.copy()
	cw_ = (mx > .12) & ((mx - mn) / np.maximum(mx, .01) < .42)
	for _ in range(4):
		for i in np.where((m < 1) & cw_ & (v[:, 2] < .8) & (v[:, 1] > J["Hips"][1] - .06))[0]:
			if max(m[j] for _, j, _ in kd.find_n(v[i], 10)) >= 1: o[i] = 1
		m = o.copy()
	for i in np.where(q & (m < 1))[0]: o[i] = np.mean([m[j] for _, j, _ in kd.find_n(v[i], 14)])
	## Las piernas nunca son capa: todo lo que cae dentro del tubo de cada pierna se queda con ella.
	for L in ("Left", "Right"):
		p0, p1, p2 = J[L + "UpLeg"], J[L + "Leg"], J[L + "Foot"]; z = v[:, 2]; cx = np.interp(z, [p2[2], p1[2], p0[2]], [p2[0], p1[0], p0[0]]); cy = np.interp(z, [p2[2], p1[2], p0[2]], [p2[1], p1[1], p0[1]]); rd = np.interp(z, [0, .06, p1[2], p0[2]], [.12, .075, .062, .078])
		o[(np.hypot(v[:, 0] - cx, v[:, 1] - cy) < rd) & (z < p0[2]) & ~((mx > .3) & ((mx - mn) / np.maximum(mx, .01) < .24) & ((v[:, 1] > cy + .02) | (np.abs(v[:, 0]) > .16)))] = 0
	print("capa blanca:", int(m.sum())); return np.clip((o - .08) / .3, 0, 1)

def _min_rot(a, b):
	a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); x = np.cross(a, b); c = a @ b; K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)

def adaptar(m, J, sel, giro=0.0):
	"""Rotaciones globales de cada hueso del personaje para los fotogramas «sel» de la captura m. giro: gira toda la escena sobre Z (rad)."""
	src = {n: i for i, n in enumerate(m["nom"])}; T = len(sel); G = np.zeros((T, len(N), 3, 3)); rep = m["rep"] @ C.T
	hijo = {"Hips": "Spine", "LowerBack": "Spine", "Spine": "Spine1", "Spine1": "Neck1", "Neck": "Head", "Head": None, "LeftHand": None, "RightHand": None, "LeftToeBase": None, "RightToeBase": None, "LeftShoulder": None, "RightShoulder": None}
	Z = np.array([[math.cos(giro), -math.sin(giro), 0], [math.sin(giro), math.cos(giro), 0], [0, 0, 1]])
	for b, n in enumerate(N):
		s = src["Neck1" if n == "Neck" else n]; Gs = Z @ (C @ m["G"][sel, s] @ C.T); A = np.eye(3)
		if n[:4] in ("Left", "Righ") and n not in ("LeftToeBase", "RightToeBase", "LeftShoulder", "RightShoulder"):
			if n.endswith("Hand"): d1 = rep[src[n]] - rep[src[n.replace("Hand", "ForeArm")]]; d0 = J[n.replace("Hand", "Dedos")] - J[n]
			else: k = FIN[n]; d1 = rep[src[k]] - rep[src[n]]; d0 = J[k] - J[n]
			if not n.endswith("Foot"): A = _min_rot(d0, d1)
		G[:, b] = Gs @ A
	return G

def posar(v, W, J, G, raiz):
	"""Malla posada: LBS con las rotaciones globales G (hueso, 3, 3) y desplazamiento de la cadera."""
	P = np.zeros((len(N), 3)); O = np.array([J[n] for n in N])
	for b in range(len(N)): P[b] = O[b] + raiz if PADRE[b] < 0 else P[PADRE[b]] + G[PADRE[b]] @ (O[b] - O[PADRE[b]])
	vb = np.einsum("bij,vbj->vbi", G, v[:, None] - O[None]) + P[None]; return (vb * W[..., None]).sum(1), P

def raices(m, J, sel, giro=0.0, avance=False):
	h = m["P"][sel, 0] @ C.T; e = (J["Hips"][2] - .05) / (np.percentile(m["P"][:, 0, 1], 60) - 1.0); r = h * e; r = r - r[0]; z0 = h[:, 2] * e - h[:, 2].mean() * e
	c, s = math.cos(giro), math.sin(giro); x = r[:, 0] * c - r[:, 1] * s; y = r[:, 0] * s + r[:, 1] * c; return np.stack([x, y, z0], 1), e
