"""Esqueleto y movimiento para animales de cuatro patas (con o sin alas) y escorpiones. Las patas van por cinematica inversa:
los pies pisan el suelo y no patinan. Mira a -Y; alto = 1 en la cruz o en la cabeza segun «norma»."""
import math
import numpy as np
import bpy, bmesh, mathutils
import rig

def RX(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def RY(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def RZ(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

def pesos(ob, v, H, T, noms, suaviza=6, lados=True):
	"""Pesos por calor de hueso para huesos cualesquiera (H cabeza, T punta)."""
	me = bpy.data.meshes.new("w"); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); bm.to_mesh(me); bm.free(); c = bpy.data.objects.new("w", me); bpy.context.scene.collection.objects.link(c)
	ar = bpy.data.objects.new("a", bpy.data.armatures.new("a")); bpy.context.scene.collection.objects.link(ar); bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = ar; ar.select_set(True); bpy.ops.object.mode_set(mode="EDIT")
	for n, h, t in zip(noms, H, T): b = ar.data.edit_bones.new(n); b.head = h; b.tail = t if np.linalg.norm(t - h) > .004 else h + [0, 0, .01]
	bpy.ops.object.mode_set(mode="OBJECT")
	for o in (c, ar): o.scale = (10,) * 3
	bpy.ops.object.select_all(action="DESELECT"); c.select_set(True); ar.select_set(True); bpy.context.view_layer.objects.active = ar; bpy.ops.object.transform_apply(scale=True); bpy.ops.object.parent_set(type="ARMATURE_AUTO")
	ix = {n: i for i, n in enumerate(noms)}; W = np.zeros((len(me.vertices), len(noms)), np.float32); gid = {g.index: ix[g.name] for g in c.vertex_groups if g.name in ix}
	for i, x in enumerate(me.vertices):
		for g in x.groups:
			if g.group in gid: W[i, gid[g.group]] = g.weight
	p = np.array([x.co[:] for x in me.vertices]) / 10; H, T = np.array(H), np.array(T); q = p[:, None]; t = np.clip(((q - H) * (T - H)).sum(-1) / np.maximum(((T - H) ** 2).sum(-1), 1e-6), 0, 1)[..., None]; d = np.linalg.norm(q - (H + t * (T - H)), axis=-1)
	sin = W.sum(1) < .05; print("huesos: sin peso", int(sin.sum()), "de", len(p)); w = 1 / (d + .006) ** 4; W[sin] = (w / w.sum(1, keepdims=True))[sin]
	if lados:
		for n in noms:
			if n[-1:] == "I" or "I_" in n: W[p[:, 0] < -.012, ix[n]] = 0
			if n[-1:] == "D" or "D_" in n: W[p[:, 0] > .012, ix[n]] = 0
	z = W.sum(1) < 1e-4; W[z] = (w / w.sum(1, keepdims=True))[z]
	E = np.array([e.vertices[:] for e in me.edges]); W /= W.sum(1, keepdims=True)
	for _ in range(suaviza): S = np.zeros_like(W); n_ = np.zeros(len(W)); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); np.add.at(n_, E.ravel(), 1); W = .5 * W + .5 * S / np.maximum(n_, 1)[:, None]
	W /= np.maximum(W.sum(1, keepdims=True), 1e-6); kd = mathutils.kdtree.KDTree(len(p)); [kd.insert(x, i) for i, x in enumerate(p)]; kd.balance(); idx = np.array([kd.find(x)[1] for x in v])
	for o in (c, ar): bpy.data.objects.remove(o)
	return W[idx]

def enderezar(v, giro=None):
	"""Pone el cuerpo a lo largo de Y con la cabeza hacia -Y (los modelos salen ya casi rectos; giro corrige en grados)."""
	if giro is not None: v = v @ RZ(math.radians(giro)).T
	v = v - [(v[:, 0].max() + v[:, 0].min()) / 2, (v[:, 1].max() + v[:, 1].min()) / 2, v[:, 2].min()]; return v

PATAS = [("T", "I"), ("T", "D"), ("D", "I"), ("D", "D")]   # trasera/delantera, izquierda/derecha

class Bestia:
	"""def_: dict con puntos (y, z): lomo [grupa, medio, cruz, cuello1, cuello2, nuca, hocico], cola [..], delantera/trasera [arriba, medio, abajo, pie, punta];
	xd/xt: separacion de las patas; alas: [(x,y,z) x4] del lado izquierdo."""
	def __init__(self, ob, v, d):
		self.ob, self.v, self.d = ob, v, d; self.N, self.P, H, T = [], [], [], []
		def hueso(n, pad, h, t): self.N.append(n); self.P.append(self.N.index(pad) if pad else -1); H.append(np.array(h, float)); T.append(np.array(t, float))
		L = [(0, y, z) for y, z in d["lomo"]]; nl = ["Raiz", "Lomo", "Pecho", "Cuello1", "Cuello2", "Cabeza"]
		for i, n in enumerate(nl): hueso(n, nl[i - 1] if i else None, L[i], L[i + 1])
		C = [c if len(c) == 3 else (0, *c) for c in d.get("cola", [])]; self.nc = max(0, len(C) - 1)
		for i in range(self.nc): hueso(f"Cola{i}", f"Cola{i-1}" if i else "Raiz", C[i], C[i + 1])
		for q, l in PATAS:
			pts = d.get(q + l) or d["trasera" if q == "T" else "delantera"]; xs = d["xt" if q == "T" else "xd"]; sg = 1 if l == "I" else -1; X = np.linspace(xs[0], xs[1], 5) if len(xs) == 2 else np.array(xs); of = d.get("ajuste", {}).get(q + l, (0, 0)); P = [np.array([sg * X[i], y + of[0] * min(1, i / 2), z + of[1]]) for i, (y, z) in enumerate(pts)]
			for i, n in enumerate("ABCP"): hueso(f"{q}{n}_{l}", (f"{q}{'ABCP'[i-1]}_{l}" if i else ("Raiz" if q == "T" else "Pecho")), P[i], P[i + 1])
		if "alas" in d:
			for l, sg in (("I", 1), ("D", -1)):
				A = [np.array([sg * x, y, z]) for x, y, z in d["alas"]]
				for i in range(len(A) - 1): hueso(f"Ala{i}_{l}", f"Ala{i-1}_{l}" if i else "Pecho", A[i], A[i + 1])
		self.O, self.T = np.array(H), np.array(T); self.ix = {n: i for i, n in enumerate(self.N)}; self.W = pesos(ob, v, H, T, self.N, d.get("suaviza", 6))
		if "cabeza_y" in d: m = np.clip((d["cabeza_y"] - v[:, 1]) / .05, 0, 1) * (v[:, 2] > d.get("cabeza_z", .5)); self.W *= (1 - m)[:, None]; self.W[:, self.ix["Cabeza"]] += m
		if "cuernos_z" in d: m = np.clip((v[:, 2] - d["cuernos_z"]) / .02, 0, 1) * (v[:, 1] < d.get("cuernos_y", 9)); self.W *= (1 - m)[:, None]; self.W[:, self.ix["Cabeza"]] += m
		if "alas" not in d and "lateral" in d: pass
		self.pierna = float(np.mean([H[self.ix[f"{q}A_I"]][2] for q in "TD"]))

	def posar(self, e):
		"""e: {raiz:(dy,dz), rot:{hueso:3x3 respecto al padre}, pies:{TI:(dy,dz,flex,punta)}, base:3x3}. Devuelve malla y articulaciones."""
		n = len(self.N); G = np.zeros((n, 3, 3)); P = np.zeros((n, 3)); rot = e.get("rot", {}); base = e.get("base", np.eye(3)); r = e.get("raiz", (0, 0)); ix = self.ix
		for b, nom in enumerate(self.N):
			if nom[0] in "TD" and nom[1] in "ABCP" and nom[2] == "_": continue
			p = self.P[b]
			if p < 0: G[b] = base @ rot.get(nom, np.eye(3)); P[b] = self.O[b] + [0, r[0], r[1]]
			else: G[b] = G[p] @ rot.get(nom, np.eye(3)); P[b] = P[p] + G[p] @ (self.O[b] - self.O[p])
		for q, l in PATAS:
			A, B, Cc, Pp = (ix[f"{q}{k}_{l}"] for k in "ABCP"); pad = self.P[A]; h = P[pad] + G[pad] @ (self.O[A] - self.O[pad]); dy, dz, fx, pu = e.get("pies", {}).get(q + l, (0, 0, 0, 0))
			sue = 1 if q + l in e.get("sueltas", ()) else e.get("suelto", 0)
			if sue > 0:   # patas sueltas: siguen al cuerpo
				R = G[pad]; k = sue; F = (self.O[Pp] + [0, dy, dz]) * (1 - k) + (P[pad] + R @ (self.O[Pp] + [0, dy, dz] - self.O[pad])) * k; Rm = rig_orto(np.eye(3) * (1 - k) + R * k) @ RX(fx)
			else: F = self.O[Pp] + [0, dy, dz]; Rm = RX(fx)
			ho = F - Rm @ (self.O[Pp] - self.O[Cc]); a, b = self.O[B] - self.O[A], self.O[Cc] - self.O[B]; la, lb = np.linalg.norm(a), np.linalg.norm(b); D = ho - h; di = np.linalg.norm(D)
			if di > (la + lb) * .995: ho = h + D / di * (la + lb) * .995; D = ho - h; di = np.linalg.norm(D); mv = F - ho; F = ho + mv / np.linalg.norm(mv) * np.linalg.norm(self.O[Pp] - self.O[Cc])
			di = max(di, abs(la - lb) + 1e-3); u = D / di; signo = np.sign(np.cross(a, b)[0]) or 1; ca = np.clip((la * la + di * di - lb * lb) / (2 * la * di), -1, 1); na = RX(-signo * math.acos(ca)) @ u; na /= np.linalg.norm(na); kn = h + na * la
			G[A] = rig._min_rot(a, na); G[B] = rig._min_rot(b, ho - kn); G[Cc] = rig._min_rot(self.O[Pp] - self.O[Cc], F - ho); G[Pp] = (RX(pu) if sue <= 0 else G[Cc] @ RX(pu)); P[A], P[B], P[Cc], P[Pp] = h, kn, ho, F
		vb = np.einsum("bij,vbj->vbi", G, self.v[:, None] - self.O[None]) + P[None]; return (vb * self.W[..., None]).sum(1), P, G

def rig_orto(R): U, _, V = np.linalg.svd(R); return U @ V

def _s(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)

def pie(f, duty, S, alza, flex, delante):
	"""Recorrido de un pie: apoyado va hacia atras a ritmo constante; en el aire se recoge y vuelve."""
	f %= 1.0
	if f < duty: u = f / duty; return (-S / 2 + S * u, 0, .22 * (u - .5) * (1 if not delante else .8) * 1.0, .5 * max(0, u - .8) / .2)
	u = (f - duty) / (1 - duty); w = math.sin(math.pi * min(1, u * 1.08)) ** 1.0; return (S / 2 - S * _s(u), alza * math.sin(math.pi * u) ** .8, flex * w + .11 * (1 - 2 * u), .5 * (1 - u) + .35 * w)

def marcha(B, tipo, n, k=1.0, cabeceo=1.0, cola=1.0):
	"""tipo: paso, trote o galope. Devuelve estados y zancada (distancia por ciclo)."""
	L = B.pierna; S, duty, alza, flex, fas, bob, pit = {"paso": (.62, .64, .13, .75, {"TI": 0, "DI": .25, "TD": .5, "DD": .75}, .012, .012), "trote": (.72, .46, .2, 1.0, {"TI": 0, "DD": .0, "TD": .5, "DI": .5}, .03, .015),
		"galope": (1.0, .27, .3, 1.25, {"TI": 0, "TD": .1, "DI": .46, "DD": .57}, .055, .1)}[tipo]; S *= L * k; alza *= L * k; E = []
	for i in range(n):
		t = i / n; w = 2 * math.pi * t; pies = {q: pie(t - fas[q], duty, S, alza, flex * k, q[0] == "D") for q in fas}
		if tipo == "galope": a = math.sin(w - .9); dz = L * bob * math.sin(w + 2.2); rot = {"Raiz": RX(pit * a), "Lomo": RX(-.075 * k * math.cos(w - .2) - pit * a * .6), "Pecho": RX(-pit * a * .5 + .05 * k * math.cos(w - .2)), "Cuello1": RX(.1 * cabeceo * math.sin(w - .3)), "Cuello2": RX(.08 * cabeceo * math.sin(w - .7)), "Cabeza": RX(-.12 * cabeceo * math.sin(w - .8))}
		else: a = math.sin(2 * w); dz = L * bob * math.cos(2 * w + (.6 if tipo == "paso" else 0)); rot = {"Raiz": RX(pit * a) @ RY(.03 * math.sin(w)) @ RZ(.035 * math.sin(w)), "Lomo": RZ(-.04 * math.sin(w)), "Pecho": RY(-.05 * math.sin(w)) @ RZ(-.03 * math.sin(w + .6)), "Cuello1": RX(.055 * cabeceo * math.sin(2 * w + .5)), "Cuello2": RX(.03 * cabeceo * math.sin(2 * w + .2)), "Cabeza": RX(-.06 * cabeceo * math.sin(2 * w + .3)) @ RZ(.03 * math.sin(w))}
		for c in range(B.nc): rot[f"Cola{c}"] = RX((.05 if tipo != "galope" else .13) * cola * math.sin((2 if tipo != "galope" else 1) * w - c * .7) + (-.0 if tipo != "galope" else -.16 * cola * (c < 2))) @ RZ(.07 * cola * math.sin(w - c * .6))
		alas(B, rot, .1 * math.sin(w * (2 if tipo != "galope" else 1)), 0); E.append({"raiz": (0, dz), "rot": rot, "pies": pies})
	return E, S / duty

def alas(B, rot, a, pliega, punta=None):
	"""a: aleteo (rad, + sube). pliega: 0 abiertas, 1 recogidas hacia atras."""
	k = 0
	while f"Ala{k}_I" in B.ix:
		for l, sg in (("I", 1), ("D", -1)): rot[f"Ala{k}_{l}"] = RZ(sg * pliega * (1 if k == 0 else .12)) @ RY(-sg * (a if k == 0 else (.55 * a if punta is None else punta)))
		k += 1

def reposo(B, n, amp=1.0):
	E = []
	for i in range(n):
		w = 2 * math.pi * i / n; rot = {"Lomo": RX(.012 * math.sin(w)), "Pecho": RX(-.02 * amp * math.sin(w)), "Cuello1": RX(.04 * amp * math.sin(w - .5)), "Cuello2": RX(.035 * amp * math.sin(w - .9)) @ RZ(.06 * amp * math.sin(w + 1)), "Cabeza": RX(-.05 * amp * math.sin(w - 1.2)) @ RZ(.1 * amp * math.sin(w + .6))}
		for c in range(B.nc): rot[f"Cola{c}"] = RZ(.13 * amp * math.sin(w - c * .7)) @ RX(.03 * math.sin(2 * w - c * .5))
		alas(B, rot, .07 * math.sin(w - .4), 0); E.append({"raiz": (0, -.006 + .006 * math.sin(w)), "rot": rot, "pies": {}})
	return E

def curva(ks): ks = sorted(ks); return lambda t: float(np.interp(t, [a for a, _ in ks], [b for _, b in ks]))

def suave(ks):
	ks = sorted(ks)
	def f(t):
		if t <= ks[0][0]: return ks[0][1]
		for (a, x), (b, y) in zip(ks, ks[1:]):
			if t <= b: return x + (y - x) * _s((t - a) / (b - a))
		return ks[-1][1]
	return f

def ataque(B, tipo, n, golpe):
	"""mordisco: se agazapa y salta con la cabeza por delante. encabrita: se alza y cae con las patas. cuello: latigazo de dragon."""
	E = []; L = B.pierna; g = golpe / n
	for i in range(n):
		t = i / n; rot = {}; pies = {}
		if tipo == "mordisco":
			c = suave([(0, 0), (g * .75, 1), (g * .95, .2), (g, 0), (1, 0)])(t); s = suave([(0, 0), (g * .75, 0), (g, 1), (g + .12, .9), (1, 0)])(t); rot = {"Raiz": RX(-.1 * c + .05 * s), "Pecho": RX(.16 * c - .16 * s), "Cuello1": RX(-.35 * c + .42 * s), "Cuello2": RX(-.25 * c + .25 * s), "Cabeza": RX(.5 * c - .5 * s)}; ai = math.sin(math.pi * min(1, max(0, (t - g * .75) / .3))); raiz = (L * (.3 * c - 1.0 * s), L * (-.3 * c + .22 * ai))
			for q in ("DI", "DD"): pies[q] = (-L * 1.15 * s + L * .12 * c, L * .62 * math.sin(math.pi * min(1, max(0, (t - g * .75) / (.3)))), .7 * math.sin(math.pi * min(1, max(0, (t - g * .75) / .3))), 0)
			for q in ("TI", "TD"): pies[q] = (-L * .55 * s, L * .12 * ai, .3 * s, .4 * s)
		elif tipo == "encabrita":
			c = suave([(0, 0), (g * .7, 1), (g, 0), (1, 0)])(t); s = suave([(0, 0), (g * .85, 0), (g + .04, 1), (g + .2, .8), (1, 0)])(t); rot = {"Raiz": RX(-.62 * c + .12 * s), "Lomo": RX(-.1 * c), "Pecho": RX(-.06 * c), "Cuello1": RX(.2 * c + .35 * s), "Cuello2": RX(.12 * c + .2 * s), "Cabeza": RX(.3 * c + .1 * s)}; raiz = (L * (.2 * c - .22 * s), -L * (.1 * c + .06 * s)); m = 1 + .25 * math.sin(t * 40) * c
			for j, q in enumerate(("DI", "DD")): pies[q] = (-L * (.35 * c * m + .3 * s), L * (.95 * c + .1 * j * c), (1.3 - .3 * j) * c, .6 * c)
		else:
			c = suave([(0, 0), (g * .72, 1), (g, 0), (1, 0)])(t); s = suave([(0, 0), (g * .8, 0), (g, 1), (g + .18, .92), (1, 0)])(t); rot = {"Raiz": RX(-.1 * c + .06 * s), "Pecho": RX(-.2 * c + .12 * s), "Cuello1": RX(-.4 * c + .5 * s), "Cuello2": RX(-.25 * c + .4 * s), "Cabeza": RX(.5 * c - .55 * s)}; raiz = (L * (.12 * c - .2 * s), -L * .05 * (c + s))
			for q in ("DI", "DD"): pies[q] = (-L * .12 * s, 0, 0, 0)
			alas(B, rot, .55 * c - .5 * s, 0)
		for k in range(B.nc): rot[f"Cola{k}"] = RX(.12 * c - .16 * s) @ RZ(.1 * math.sin(t * 9 - k * .7))
		E.append({"raiz": raiz, "rot": rot, "pies": pies})
	return E

def herida(B, n=10):
	E = []; L = B.pierna
	for i in range(n): k = math.sin(min(1, i / 3) * math.pi / 2) * (1 - max(0, (i - 3) / (n - 4)) ** 1.4); E.append({"raiz": (L * .12 * k, -L * .05 * k), "rot": {"Raiz": RX(-.12 * k), "Pecho": RX(-.1 * k), "Cuello1": RX(-.35 * k) @ RZ(.25 * k), "Cuello2": RX(-.2 * k), "Cabeza": RX(.35 * k) @ RY(.3 * k)}, "pies": {"DI": (L * .12 * k, L * .12 * k, .5 * k, 0)}})
	return E

def muerte(B, n=20):
	"""Le fallan las patas delanteras, se vence de lado y queda tendido."""
	E = []; L = B.pierna; an = d = B.d.get("grosor", .16)
	for i in range(n):
		t = i / (n - 1); a = suave([(0, 0), (.35, 1), (1, 1)])(t); b = suave([(.25, 0), (.72, 1), (.8, .95), (.88, 1)])(t); re = .02 * math.sin(max(0, t - .72) * 40) * max(0, 1 - (t - .72) * 5) if t > .72 else 0
		E.append({"base": RY(1.42 * b), "raiz": (-L * .1 * a, -(L - d) * (.35 * a * (1 - b) + b) + re), "rot": {"Raiz": RX(.2 * a * (1 - b)), "Cuello1": RX(.5 * a - .2 * b) @ RZ(.0), "Cuello2": RX(.25 * a), "Cabeza": RX(.2 * a - .1 * b), **{f"Cola{c}": RX(.12 * b) for c in range(B.nc)}}, "pies": {q: (-L * .2 * b * (1 if q[0] == "D" else -1) + (L * .1 if q[1] == "I" else 0) * b, L * .06 * b, (.5 if q[0] == "D" else .3) * b, .3 * b) for q in ("TI", "TD", "DI", "DD")}, "suelto": b}); alas(B, E[-1]["rot"], -.3 * b, .3 * b)
	return E

BRAZOS = ("DI", "DD")

def bipedo(B, n, corre=False, k=1.0):
	"""Dragones de dos patas: zancada alterna, brazos recogidos, cola de contrapeso y, corriendo, aletazos."""
	L = B.pierna * .8; S, duty, alza = (.95, .6, .22) if not corre else (1.5, .4, .38); S *= L * k; alza *= L; E = []
	for i in range(n):
		t = i / n; w = 2 * math.pi * t; pies = {"TI": pie(t, duty, S, alza, .8, False), "TD": pie(t - .5, duty, S, alza, .8, False), "DI": (L * .05 * math.sin(w), 0, 0, 0), "DD": (-L * .05 * math.sin(w), 0, 0, 0)}
		rot = {"Raiz": RX(.03 * math.sin(2 * w) + (.1 if corre else 0)) @ RY(.05 * math.sin(w)) @ RZ(.07 * math.sin(w)), "Pecho": RZ(-.08 * math.sin(w)), "Cuello1": RX(.07 * math.sin(2 * w + .5) + (.12 if corre else 0)), "Cuello2": RX(.04 * math.sin(2 * w)), "Cabeza": RX(-.08 * math.sin(2 * w + .3) - (.2 if corre else 0))}
		for c in range(B.nc): rot[f"Cola{c}"] = RX((-.1 if corre else 0) + .05 * math.sin(2 * w - c * .8)) @ RZ(.13 * math.sin(w - c * .8))
		alas(B, rot, (.42 * math.sin(w) + .1) if corre else .07 * math.sin(2 * w), 0, (.3 * math.sin(w - .9)) if corre else None); E.append({"raiz": (0, L * (.05 if corre else .025) * math.cos(2 * w + (.8 if corre else 0))), "rot": rot, "pies": pies, "sueltas": BRAZOS})
	return E, S / duty

def vuelo(B, n, amp=.62):
	"""Aleteo: bajada fuerte, subida recogiendo la punta; el cuerpo sube con cada golpe de ala."""
	E = []; L = B.pierna
	for i in range(n):
		w = 2 * math.pi * i / n; a = amp * math.sin(w + .35 * math.sin(w)); rot = {"Raiz": RX(-.1 + .05 * math.sin(w + 1)), "Pecho": RX(-.04 * math.sin(w)), "Cuello1": RX(.08 * math.sin(w + .8)), "Cuello2": RX(.05 * math.sin(w + .4)), "Cabeza": RX(.05 - .1 * math.sin(w + .6))}
		for c in range(B.nc): rot[f"Cola{c}"] = RX(.12 * math.sin(w - c * .8 + 2)) @ RZ(.1 * math.sin(w - c * .7))
		alas(B, rot, a, 0, .42 * math.sin(w - 1.1)); E.append({"raiz": (0, -L * .14 * math.sin(w + .5)), "rot": rot, "pies": {q: (L * (.12 + .05 * math.sin(w - .6)), L * .1, .35 + .1 * math.sin(w - 1), .4) for q in ("TI", "TD")}, "sueltas": ("TI", "TD", "DI", "DD")})
	return E, 0

def picado(B, n, golpe):
	"""El volador se encabrita con las alas arriba y se lanza con las garras por delante."""
	E = []; L = B.pierna; g = golpe / n
	for i in range(n):
		t = i / n; c = suave([(0, 0), (g * .7, 1), (g, 0), (1, 0)])(t); s = suave([(g * .7, 0), (g, 1), (g + .15, .85), (1, 0)])(t); w = 2 * math.pi * t; rot = {"Raiz": RX(-.1 - .5 * c + .3 * s), "Cuello1": RX(-.35 * c + .5 * s), "Cuello2": RX(-.2 * c + .25 * s), "Cabeza": RX(.55 * c - .4 * s)}
		for k in range(B.nc): rot[f"Cola{k}"] = RX(.2 * c - .15 * s) @ RZ(.1 * math.sin(w - k))
		alas(B, rot, .8 * c - .75 * s + .1 * math.sin(2 * w) * (1 - c - s), 0, .3 * c - .5 * s); E.append({"raiz": (L * (.25 * c - .7 * s), L * (.35 * c - .3 * s)), "rot": rot, "pies": {**{q: (L * (.12 - .75 * s), L * (.1 + .35 * s), .35 - 1.0 * s, .4) for q in ("TI", "TD")}, **{q: (-L * .3 * s, L * .12 * s, -.5 * s, 0) for q in BRAZOS}}, "sueltas": ("TI", "TD", "DI", "DD")})
	return E

def desplome(B, n):
	"""El volador pierde el aire: alas hacia arriba, cae y se aplasta contra el suelo."""
	E = []; L = B.pierna
	for i in range(n): t = i / (n - 1); a = suave([(0, 0), (.45, 1)])(t); b = suave([(.4, 0), (.62, 1), (.72, .9), (.82, 1)])(t); rot = {"Raiz": RX(-.1 - .35 * a * (1 - b) + .12 * b), "Cuello1": RX(-.4 * a * (1 - b) + .55 * b), "Cuello2": RX(.3 * b), "Cabeza": RX(-.45 * b) @ RY(.5 * b), **{f"Cola{c}": RX(.12 * a * (1 - b)) for c in range(B.nc)}}; alas(B, rot, .7 * a * (1 - b) - .62 * b, .25 * b, .5 * a * (1 - b) + .28 * b); E.append({"raiz": (0, -L * .62 * b), "rot": rot, "pies": {**{q: (L * .35 * b, L * .5 * b, .6 * b, .5 * b) for q in ("TI", "TD")}, **{q: (0, L * .15 * b, 0, 0) for q in BRAZOS}}, "sueltas": ("TI", "TD", "DI", "DD")})
	return E

class Escorpion:
	"""Patas y pinzas por zonas: cada una se desplaza mas cuanto mas lejos del cuerpo; la cola es una cadena de eslabones."""
	def __init__(self, ob, v, d):
		self.v = v; n = len(v); pat = d["patas"]; Pl = [np.array(p, float) for p in pat] + [np.array([(-x, y) for x, y in p], float) for p in d.get("patas_d", pat)]; pz = np.array(d["pinza"], float); Pl += [pz, pz * [-1, 1]]; self.np = len(Pl) - 2; D = np.full((n, len(Pl)), 9.0); U = np.zeros((n, len(Pl)))
		for j, p in enumerate(Pl):
			lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
			for a, b, l0, l1 in zip(p, p[1:], lg, lg[1:]): t = np.clip(((v[:, :2] - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); q = np.linalg.norm(v[:, :2] - a - t[:, None] * (b - a), axis=1); m = q < D[:, j]; D[m, j] = q[m]; U[m, j] = ((l0 + (l1 - l0) * t) / lg[-1])[m]
		self.id = D.argmin(1); u = U[np.arange(n), self.id]; C = np.array(d["cola"], float); self.C = np.c_[np.zeros(len(C)), C]; cola = ((v[:, 2] > d.get("zcola", .46)) | (v[:, 1] > C[0][0] + .02)) & (np.abs(v[:, 0]) < .19); cuerpo = np.abs(v[:, 0]) < np.interp(v[:, 1], *d["ancho"]); cuerpo &= (self.id < self.np) | (v[:, 1] > d["boca"]); self.u = np.where(cola | cuerpo, 0, u); self.cola = cola; self.Pl = Pl; self.pierna = .3
		s = np.zeros(n); mejor = np.full(n, 9.0)
		for k, (a, b) in enumerate(zip(self.C, self.C[1:])): t = ((v - a) @ (b - a)) / ((b - a) @ (b - a)); tt = np.clip(t, 0, 1); q = np.linalg.norm(v - a - tt[:, None] * (b - a), axis=1); m = q < mejor; mejor[m] = q[m]; s[m] = (k + tt)[m]
		self.s = np.where(cola, s, 0)
	def posar(self, e):
		p = self.v.copy(); N = self.np
		for j in range(N): dy, dz = e.get("pies", {}).get(j, (0, 0)); m = self.id == j; u = self.u[m]; p[m, 1] += dy * u ** .9; p[m, 2] += dz * np.sin(np.clip(u, 0, 1) * math.pi / 2)
		for j, sg in ((N, 1), (N + 1, -1)):
			gz, gx, av = e.get("pinza", {}).get(j - N, (0, 0, 0)); m = (self.id == j) & (self.u > 0); o = np.r_[self.Pl[j][0], .22]; k = np.clip(self.u[m] / .35, 0, 1)[:, None]; R = RZ(-sg * gz) @ RX(gx); q = (p[m] - o) @ R.T + o + [0, -av, 0]; p[m] = p[m] * (1 - k) + q * k
		## Cola: eslabones encadenados, cada vertice mezcla los dos que tiene al lado.
		K = len(self.C) - 1; G = np.eye(3); o = self.C[0].copy(); T = []; g = e.get("cola", [0] * K); lz = e.get("cola_z", [0] * K)
		for k in range(K): G = G @ RX(g[k]) @ RZ(lz[k]); T.append((G.copy(), o.copy())); o = o + G @ (self.C[k + 1] - self.C[k])
		m = self.cola; s = self.s[m]; a = np.clip((s - .5).astype(int), 0, K - 1); b = np.minimum(a + 1, K - 1); f = np.clip(s - .5 - a, 0, 1)[:, None]; Q = np.stack([(self.v[m] - self.C[k]) @ T[k][0].T + T[k][1] for k in range(K)]); ix = np.arange(m.sum()); r = Q[a, ix] * (1 - f) + Q[b, ix] * f; k0 = np.clip(s / .5, 0, 1)[:, None]; p[m] = self.v[m] * (1 - k0) + r * k0
		B_ = e.get("base", np.eye(3)); c = np.array([0, 0, .2]); q = (p - c) @ B_.T + c + [0, *e.get("raiz", (0, 0))]; suelo = np.where((self.u > 0) & (self.id < N), self.u, 0)[:, None] if not e.get("suelto") else 0; return q * (1 - suelo) + (p + [0, 0, 0]) * suelo, None, None

def escorpion(B, an, n, golpe=12):
	dc = np.diff(B.C, axis=0); th = np.arctan2(-dc[:, 1], dc[:, 2]); th = np.unwrap(th); apunta = lambda q: np.diff(np.r_[0, np.interp(np.linspace(0, 1, K), np.linspace(0, 1, len(q)), q) - th])  # noqa: E731
	K = len(B.C) - 1; pica, tumba = apunta([-.15, .5, 1.0, 1.4, 1.8, 2.45]), apunta([-1.5, -1.45, -1.6, -1.75, -1.95, -2.1]); E = []; h = B.np // 2; L = .3; g = golpe / n
	for i in range(n):
		t = i / n; w = 2 * math.pi * t; e = {"cola": [.03 * math.sin(w * (2 if an == "walk" else 1) - k * .6) for k in range(K)], "cola_z": [.04 * math.sin(w - k * .7) for k in range(K)], "pinza": {j: (.08 * math.sin(w + j * 2), .04 * math.sin(w + 1 + j), 0) for j in (0, 1)}}
		if an == "walk":
			S = .2; P = {}
			for j in range(B.np):
				f = (t + (j % h) * .34 + (.5 if j >= h else 0)) % 1; duty = .6; P[j] = (-S / 2 + S * f / duty, 0) if f < duty else (S / 2 - S * _s((f - duty) / (1 - duty)), .1 * math.sin(math.pi * (f - duty) / (1 - duty)))
			e.update(pies=P, raiz=(0, .012 * math.sin(2 * w)), base=RY(.025 * math.sin(w)) @ RZ(.035 * math.sin(w)))
		elif an == "attack":
			c = suave([(0, 0), (g * .7, 1), (g, 0), (1, 0)])(t); s = suave([(g * .72, 0), (g, 1), (g + .12, .92), (1, 0)])(t); e.update(cola=[s * pica[k] + c * (-.14 if k < 2 else (-.05 if k < K - 2 else .12)) for k in range(K)], raiz=(.05 * c - .16 * s, -.02 * c + .03 * s), base=RX(-.08 * c + .1 * s), pinza={j: (.35 * c - .2 * s, -.35 * c + .1 * s, .12 * s) for j in (0, 1)})
		elif an == "hurt": k = math.sin(min(1, i / 3) * math.pi / 2) * (1 - max(0, (i - 3) / (n - 4)) ** 1.4); e.update(raiz=(.08 * k, .02 * k), base=RX(-.14 * k), cola=[-.12 * k] * K, pinza={j: (.3 * k, -.4 * k, 0) for j in (0, 1)})
		else:
			t = i / (n - 1); a = suave([(0, 0), (.4, 1)])(t); b = suave([(.3, 0), (.7, 1)])(t); x = suave([(.5, 0), (1, 1)])(t); e = {"suelto": 1, "base": RY(2.95 * b), "raiz": (0, .22 * math.sin(math.pi * b)), "cola": [(-.2 * a * (1 - b) if k < 2 else 0) + b * tumba[k] for k in range(K)], "pinza": {j: (-.5 * x, .5 * a, 0) for j in (0, 1)}, "pies": {j: (.03 * math.sin(j * 2 + t * 30) * (1 - x), .1 * x + .02 * math.sin(j + t * 34) * (1 - x)) for j in range(B.np)}}
		E.append(e)
	return E
