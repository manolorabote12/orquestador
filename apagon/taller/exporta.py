"""De un .glb de TRELLIS.2 al modelo ligero del juego.
	python exporta.py persona|cosa <entrada.glb> <salida.glb> [caras] [textura] [estilo]
persona: esqueleto automatico + movimientos capturados. cosa: solo aligerar y poner en el suelo con altura 1."""
import json, math, os, sys
W = os.environ.get("RIG", "/home/claude/wc/fabrica/rig"); sys.path.insert(0, W)
os.environ.setdefault("RIG_BVH", "/tmp/esq/capturas")
import numpy as np, bpy, mathutils
import rig, hacer
from hacer import clip, ciclo, orto, doblar, ID, FPS

tipo, ent, sal = sys.argv[1:4]
caras = int(sys.argv[4]) if len(sys.argv) > 4 else 7000
lado = int(sys.argv[5]) if len(sys.argv) > 5 else 1024
estilo = sys.argv[6] if len(sys.argv) > 6 else "hombre"
aj = json.loads(os.environ.get("AJ", "{}"))


sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import malla, cartoon  # noqa: E402
GAMMA = float(os.environ.get("GAMMA") or "1")


def ligera():
	"""Version ligera del modelo en un archivo aparte."""
	t = "/tmp/ligera_%d.glb" % os.getpid(); malla.guardar(t, *malla.aligera(ent, caras, lado, GAMMA)); return t


def mundo_a_hueso(ar, J, G, r):
	"""Rotaciones globales (malla) -> transformaciones de los huesos de Blender."""
	O = np.array([J[n] for n in rig.N]); P = np.zeros_like(O)
	for b in range(len(rig.N)): P[b] = O[b] + r if rig.PADRE[b] < 0 else P[rig.PADRE[b]] + G[rig.PADRE[b]] @ (O[b] - O[rig.PADRE[b]])
	return P


def apunta(g, J, hueso, hasta, d):
	"""Pone un hueso (y lo que cuelga) mirando hacia d en coordenadas de Blender (el personaje mira a -Y)."""
	b = ID[hueso]; a = np.array(J[hasta]) - np.array(J[hueso]); d = np.array(d, float); R = rig._min_rot(a, d); D = R @ g[b].T
	for i in range(len(rig.N)):
		k = i
		while k >= 0 and k != b: k = rig.PADRE[k]
		if k == b: g[i] = D @ g[i]


def movimientos(J):
	A = {}
	def bucle(nom, c, a, b, p0, p1, v=1.0, mez=5, calma=0.0):
		g, r, av = ciclo(J, c, a, b, p0, p1, v, mez, calma); A[nom] = (g, r * [0, 0, 1])
	bucle("quieto", "137_28", 3, 29, 2.2, 3.2, 1.0, 14, 1.2)
	if estilo == "monstruo": bucle("anda", "104_03" if False else "54_10", 6, 13, 1.4, 2.4, 1.0, 10)
	else: bucle("anda", "08_01", .1, 2.2, .8, 1.5)
	bucle("corre", "09_01", .1, 1.2, .55, .85, 1.0, 3)
	g, r = clip(J, "02_05", 0, 0, tiempos=[(0, 5.05), (.18, 5.25), (.32, 5.42), (.45, 5.68), (.55, 5.78), (.85, 6.3)]); A["ataca"] = (g, r * [0, 0, 1])
	g, r = clip(J, "90_18", 0, 0, tiempos=[(0, .42), (.5, 1.08), (.7, 1.28), (1.1, 2.0)]); r = r * [.6, .6, 1]
	for i in range(len(g)): r[i, 2] += .035 - mundo_a_hueso(None, J, g[i], r[i])[:, 2].min()
	A["cae"] = (g, r)
	g, r, _ = ciclo(J, "79_87", 1.5, 5.2, 1.1, 1.7, mezcla=6); A["recoge"] = (g, r * [0, 0, 1])
	base = orto(A["quieto"][0][:1])[0]; n = 14; g = np.repeat(base[None], n, 0).copy()
	for i in range(n):
		k = max(0., 1 - abs(i - 4) / 6)
		apunta(g[i], J, "RightArm", "RightForeArm", (-.3, -.9, -.3 + .3 * k)); apunta(g[i], J, "RightForeArm", "RightHand", (.12, -1, .05 + .3 * k)); apunta(g[i], J, "LeftArm", "LeftForeArm", (.05, -1, -.3 + .3 * k)); apunta(g[i], J, "LeftForeArm", "LeftHand", (-.35, -1, .1 + .3 * k))
	A["dispara"] = (g, np.zeros((n, 3)))
	g = A["quieto"][0]
	for i in range(len(g)):
		for L, sg in (("Right", -1), ("Left", 1)): apunta(g[i], J, L + "Arm", L + "ForeArm", (sg * .42, -.05, -.9)); apunta(g[i], J, L + "ForeArm", L + "Hand", (sg * .25, -.35, -.9))
	# Cuerpos anchos: los brazos se abren un poco para no atravesar la barriga.
	for a in ("anda", "corre", "ataca", "recoge", "cae"):
		g = A[a][0]
		for i in range(len(g)):
			for L, sg in (("Right", -1), ("Left", 1)):
				for h, k, ab in (("Arm", "ForeArm", .42), ("ForeArm", "Hand", .22)):
					d = g[i][ID[L + h]] @ (np.array(J[L + k]) - np.array(J[L + h])); n = np.linalg.norm(d); apunta(g[i], J, L + h, L + k, d + np.array([sg * ab * n, -.12 * n if a != "cae" else 0, 0]))
	# Golpe propio, exagerado: se arma por encima de la cabeza y cae con todo el cuerpo.
	b0 = A["quieto"][0][0]; n = 17; g = np.repeat(b0[None], n, 0).copy(); r = np.zeros((n, 3)); cu = lambda i, ps: np.interp(i, [a for a, _ in ps], [np.array(b, float) for _, b in ps]) if np.isscalar(ps[0][1]) else np.array([np.interp(i, [a for a, _ in ps], [b[c] for _, b in ps]) for c in range(3)])  # noqa: E731
	dos = estilo == "monstruo"
	for i in range(n):
		gi = cu(i, [(0, 0.), (5, -.35), (8, .5), (12, .4), (16, 0.)]); ag = cu(i, [(0, 0.), (5, -.18), (8, .42), (12, .35), (16, 0.)])
		doblar(g[i], "LowerBack", (0, 0, 1), gi * .8); doblar(g[i], "Spine", (1, 0, 0), ag); doblar(g[i], "Head", (0, 0, 1), -gi * .5)
		apunta(g[i], J, "RightArm", "RightForeArm", cu(i, [(0, (-.4, -.1, -.9)), (5, (-.55, .25, .85)), (8, (-.15, -1, -.1)), (12, (.2, -.8, -.7)), (16, (-.4, -.1, -.9))]))
		apunta(g[i], J, "RightForeArm", "RightHand", cu(i, [(0, (-.2, -.4, -.9)), (5, (.1, .5, .8)), (8, (.15, -1, -.35)), (12, (.45, -.6, -.7)), (16, (-.2, -.4, -.9))]))
		if dos:
			apunta(g[i], J, "LeftArm", "LeftForeArm", cu(i, [(0, (.4, -.1, -.9)), (5, (.55, .1, .85)), (8, (.2, -1, -.1)), (12, (0, -.8, -.7)), (16, (.4, -.1, -.9))])); apunta(g[i], J, "LeftForeArm", "LeftHand", cu(i, [(0, (.2, -.4, -.9)), (5, (-.1, .3, .9)), (8, (-.1, -1, -.35)), (12, (-.3, -.6, -.7)), (16, (.2, -.4, -.9))]))
		r[i] = (0, cu(i, [(0, 0.), (5, .03), (8, -.09), (12, -.08), (16, 0.)]), cu(i, [(0, 0.), (5, .015), (8, -.05), (12, -.04), (16, 0.)]))
	A["ataca"] = (g, r)
	if estilo == "monstruo":
		# Brazos por delante y cabeza ladeada: que nadie ande como una persona sana.
		for a in ("quieto", "anda", "corre"):
			g = A[a][0]
			for i in range(len(g)):
				o = math.sin(2 * math.pi * i / len(g)); doblar(g[i], "Spine", (1, 0, 0), .28); apunta(g[i], J, "RightArm", "RightForeArm", (-.5, -.8, -.4 + .12 * o)); apunta(g[i], J, "RightForeArm", "RightHand", (-.1, -1, -.05 + .2 * o)); apunta(g[i], J, "LeftArm", "LeftForeArm", (.55, -.35, -.85)); apunta(g[i], J, "LeftForeArm", "LeftHand", (.25, -.9, -.4 - .15 * o)); doblar(g[i], "Head", (0, 1, 0), .16 + .05 * o); doblar(g[i], "Head", (1, 0, 0), -.25)
	return A


def persona():
	ob, v = rig.cargar(ent); J = cartoon.articulaciones(v, aj); W0, v0 = cartoon.pesos(ob, v, J), v.copy()
	for o in list(bpy.data.objects): bpy.data.objects.remove(o)
	ob, v = rig.cargar(ligera(), False); kd = mathutils.kdtree.KDTree(len(v0))
	for i, x in enumerate(v0): kd.insert(x, i)
	kd.balance(); Wt = np.array([W0[kd.find(x)[1]] for x in v]); Wt = cartoon.separa(ob, v, Wt, J) if estilo != "monstruo" else Wt; A = movimientos(J)
	ad = bpy.data.armatures.new("Esqueleto"); ar = bpy.data.objects.new("Esqueleto", ad); bpy.context.scene.collection.objects.link(ar)
	bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = ar; ar.select_set(True); bpy.ops.object.mode_set(mode="EDIT")
	for i, n in enumerate(rig.N):
		b = ad.edit_bones.new(n); b.head = J[n]; b.tail = np.array(J[n]) + [0, 0, .06]; b.roll = 0
		if rig.PADRE[i] >= 0: b.parent = ad.edit_bones[rig.N[rig.PADRE[i]]]
	bpy.ops.object.mode_set(mode="OBJECT")
	R0 = {n: np.array(ad.bones[n].matrix_local.to_3x3()) for n in rig.N}
	for i, n in enumerate(rig.N): ob.vertex_groups.new(name=n)
	orden = np.argsort(-Wt, 1)[:, :4]
	for i in range(len(v)):
		s = Wt[i, orden[i]].sum()
		for b in orden[i]:
			if Wt[i, b] > .01: ob.vertex_groups[rig.N[b]].add([i], float(Wt[i, b] / s), "REPLACE")
	ob.parent = ar; ob.modifiers.new("e", "ARMATURE").object = ar; ob.name = "Cuerpo"
	bpy.context.scene.render.fps = FPS; ar.animation_data_create()
	for pb in ar.pose.bones: pb.rotation_mode = "QUATERNION"
	for nom, (G, r) in A.items():
		ac = bpy.data.actions.new(nom); ar.animation_data.action = ac; ant = {}
		bucle = nom in ("quieto", "anda", "corre", "recoge"); T = len(G) + (1 if bucle else 0)
		for f in range(0, T):
			g = G[f % len(G)]; q = r[f % len(G)]
			for i, n in enumerate(rig.N):
				p = rig.PADRE[i]; loc = g[i] if p < 0 else g[p].T @ g[i]; M = R0[n].T @ loc @ R0[n]; pb = ar.pose.bones[n]; c = mathutils.Matrix(M.tolist()).to_quaternion()
				if n in ant and ant[n].dot(c) < 0: c.negate()
				ant[n] = c; pb.rotation_quaternion = c; pb.keyframe_insert("rotation_quaternion", frame=f)
				if p < 0: pb.location = (R0[n].T @ q).tolist(); pb.keyframe_insert("location", frame=f)
		t = ar.animation_data.nla_tracks.new(); t.name = nom; t.strips.new(nom, 0, ac); t.mute = True; ar.animation_data.action = None
	exporta(True)


def cosa():
	bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=ligera()); ob = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
	bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM"); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
	for o in list(bpy.data.objects):
		if o is not ob: bpy.data.objects.remove(o)
	g = float(os.environ.get("GIRO", "0"))
	v = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
	c, s = math.cos(math.radians(g)), math.sin(math.radians(g)); v[:, :2] = v[:, :2] @ np.array([[c, s], [-s, c]])
	h = np.ptp(v[:, 2]); v[:, 2] -= v[:, 2].min(); v[:, :2] -= (v[:, :2].max(0) + v[:, :2].min(0)) / 2; v /= h
	ob.data.vertices.foreach_set("co", v.astype(np.float32).ravel()); ob.data.update(); ob.name = "Cuerpo"
	if os.path.basename(sal)[0] in "ca": bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
	print("ancho/alto", np.round(np.ptp(v, 0), 2)); exporta(False)


def exporta(anim):
	os.makedirs(os.path.dirname(os.path.abspath(sal)), exist_ok=True)
	bpy.ops.export_scene.gltf(filepath=sal, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=88, export_animations=anim, export_yup=True, export_tangents=False,
		**({"export_animation_mode": "NLA_TRACKS", "export_force_sampling": False} if anim else {}))
	print("OK", sal, os.path.getsize(sal) // 1024, "KB")


persona() if tipo == "persona" else cosa()
