"""Personaje 3D + esqueleto + captura de movimiento -> hojas de animacion pintadas para juegos 2D.
	python hacer.py <personaje> [anim,anim]     (rutas en variables RIG_GLB, RIG_BVH, RIG_SALIDA)"""
import json, math, os, sys
import cv2, numpy as np, bpy
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bvh, escena, rig  # noqa: E402

GLB = os.environ.get("RIG_GLB", "."); BVH = os.environ.get("RIG_BVH", "."); SAL = os.environ.get("RIG_SALIDA", "."); FPS = 24
ID = rig.ID

## ------------------------------------------------------------- movimiento
def orto(R):
	U, _, V = np.linalg.svd(R); d = np.linalg.det(U @ V); U[..., :, 2] *= d[..., None]; return U @ V

def clip(J, c, t0, t1, vel=1.0, gira=True, tiempos=None):
	"""Trozo de captura entre t0 y t1 (s), a «vel» veces su velocidad. tiempos: lista [(t_salida, t_captura)] para estirar o acortar partes."""
	m = bvh.leer(f"{BVH}/{c}.bvh")
	if tiempos: ts = np.interp(np.arange(0, tiempos[-1][0] + 1e-6, 1 / FPS), [a for a, _ in tiempos], [b for _, b in tiempos])
	else: ts = np.arange(t0, t1, vel / FPS)
	f0 = np.clip(ts / m["dt"], 0, len(m["P"]) - 2); s = f0.astype(int); u = (f0 - s)[:, None]
	f = m["G"][int(ts.min() / m["dt"]):int(ts.max() / m["dt"]) + 1, 0][:, :, 2].mean(0); g = -math.atan2(f[0], f[2]) if gira is True else 0
	A, B = rig.adaptar(m, J, s, g), rig.adaptar(m, J, s + 1, g); G = orto(A * (1 - u[..., None, None]) + B * u[..., None, None])
	if gira == "cada":
		## Quien anda en circulos: se quita el rumbo (suavizado) y queda siempre de perfil.
		h = np.unwrap(np.arctan2(m["G"][:, 0, 0, 2], m["G"][:, 0, 2, 2])); k = np.exp(-.5 * (np.arange(-150, 151) / 60) ** 2); h = np.convolve(np.pad(h, 150, "edge"), k / k.sum(), "valid")[s]; ca, se = np.cos(-h), np.sin(-h); Z = np.zeros((len(s), 1, 3, 3)); Z[:, 0, 0, 0] = ca; Z[:, 0, 0, 1] = -se; Z[:, 0, 1, 0] = se; Z[:, 0, 1, 1] = ca; Z[:, 0, 2, 2] = 1; G = Z @ G
	r0, e = rig.raices(m, J, s, g); r1, _ = rig.raices(m, J, s + 1, g); r0 = r0 - (r0[0] - (m["P"][s[0], 0] * 0)[:3]); return G, r0 * (1 - u) + (r1 - r1[0] + r0[0]) * u

def ciclo(J, c, t0, t1, pmin, pmax, vel=1.0, mezcla=5, calma=0.0):
	"""Busca el trozo que mejor se repite entre t0 y t1 y cierra el bucle mezclando el final con lo que habia justo antes."""
	G, r = clip(J, c, t0, t1, vel, "cada"); n = len(G); mov = np.r_[0, np.cumsum(np.abs(G[1:] - G[:-1]).sum((1, 2, 3)))]; pes = np.ones(len(rig.N)); pes[[ID["LeftUpLeg"], ID["RightUpLeg"], ID["LeftLeg"], ID["RightLeg"]]] = 3; best = None
	for p in range(int(pmin * FPS), int(pmax * FPS) + 1):
		for s in range(mezcla, n - p - 1):
			d = sum((np.abs(G[s + k] - G[s + p + k]).mean((1, 2)) * pes).sum() for k in (-1, 0, 1)) + calma * (mov[s + p] - mov[s]) / p; best = (d, s, p) if best is None or d < best[0] else best
	d, s, p = best; g = G[s:s + p].copy(); z = r[s:s + p].copy(); av = np.array([np.linalg.norm(np.diff(r[s:s + p + 1:3, :2], axis=0), axis=1).sum(), 0]); print(f"  ciclo {c}: {p} fotogramas, error {d:.2f}, avance {np.hypot(av[0], av[1]):.2f}")
	for k in range(mezcla):
		u = (k + 1) / (mezcla + 1); i = p - mezcla + k; g[i] = orto(g[i] * (1 - u) + G[s - mezcla + k] * u); z[i, 2] = z[i, 2] * (1 - u) + r[s - mezcla + k, 2] * u
	return g, z, float(np.hypot(av[0], av[1]))

def pingpong(G, r): return np.concatenate([G, G[-2:0:-1]]), np.concatenate([r, r[-2:0:-1]])

def doblar(G, hueso, eje, ang):
	"""Gira un hueso y todo lo que cuelga de el (rotacion global)."""
	c, s = math.cos(ang), math.sin(ang); x = np.asarray(eje, float); K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); R = np.eye(3) + s * K + (1 - c) * K @ K; b = ID[hueso]
	for i in range(len(rig.N)):
		k = i
		while k >= 0 and k != b: k = rig.PADRE[k]
		if k == b: G[i] = R @ G[i]

## ------------------------------------------------------------- manos y herramientas
def palma(v, W, J, L):
	m = W[:, ID[L + "Hand"]] > .6; p = v[m]; d = J[L + "Dedos"] - J[L + "Hand"]; d /= np.linalg.norm(d); q = p - p.mean(0); q = q - (q @ d)[:, None] * d; _, _, V = np.linalg.svd(q, full_matrices=False); n = V[1]; n = n if n[2] < 0 else -n; return d, n / np.linalg.norm(n)

def cerrar(v, W, J, L, cuanto=1.0):
	"""Cierra el puño en la pose de reposo: dobla los dedos en dos tramos hacia la palma."""
	d, n = palma(v, W, J, L); eje = np.cross(d, n); eje /= np.linalg.norm(eje); lar = np.linalg.norm(J[L + "Dedos"] - J[L + "Hand"]) + .012; m = W[:, ID[L + "Hand"]]; v = v.copy()
	for frac, ang in ((.5, 75 * cuanto), (.74, 85 * cuanto)):
		o = J[L + "Hand"] + d * lar * frac; t = (v - o) @ d; u = np.clip(t / .008, 0, 1) * (m > .5); a = np.radians(ang) * u; q = v - o; c, s = np.cos(a)[:, None], np.sin(a)[:, None]; v = np.where((u > 0)[:, None], o + q * c + np.cross(eje, q) * s + eje * (q @ eje)[:, None] * (1 - c), v)
		## los tramos siguientes giran con el anterior: basta con doblar otra vez alrededor del mismo eje
		R = np.eye(3); th = math.radians(ang); K = np.array([[0, -eje[2], eje[1]], [eje[2], 0, -eje[0]], [-eje[1], eje[0], 0]]); R = np.eye(3) + math.sin(th) * K + (1 - math.cos(th)) * K @ K
		if frac == .5: o2 = J[L + "Hand"] + d * lar * .74; o2 = o + R @ (o2 - o); d2 = R @ d; J_ = (o2, d2)
		break
	o, dd = J_; t = (v - o) @ dd; u = np.clip(t / .008, 0, 1) * (m > .5) * (((v - o) @ d) > -.03); a = np.radians(80 * cuanto) * u; q = v - o; c, s = np.cos(a)[:, None], np.sin(a)[:, None]
	return np.where((u > 0)[:, None], o + q * c + np.cross(eje, q) * s + eje * (q @ eje)[:, None] * (1 - c), v)

def material(col, metal=False):
	m = bpy.data.materials.new("h"); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = .35 if metal else .8; b.inputs["Metallic"].default_value = .25 if metal else 0
	## Vetas y desgaste: que no parezca plastico liso al lado de un personaje pintado.
	t = m.node_tree.nodes; tc, no, ra = t.new("ShaderNodeNewGeometry"), t.new("ShaderNodeTexNoise"), t.new("ShaderNodeValToRGB"); no.inputs["Scale"].default_value = 26; no.inputs["Detail"].default_value = 5
	ra.color_ramp.elements[0].position, ra.color_ramp.elements[1].position = .36, .66; ra.color_ramp.elements[0].color = (*[x * .38 for x in col], 1); ra.color_ramp.elements[1].color = (*[min(1, x * 1.12) for x in col], 1)
	l = m.node_tree.links; l.new(tc.outputs["Position"], no.inputs["Vector"]); l.new(no.outputs["Fac"], ra.inputs["Fac"]); l.new(ra.outputs["Color"], b.inputs["Base Color"]); return m

MADERA, ACERO, CUERDA, ORO = (.2, .095, .04), (.3, .32, .36), (.6, .52, .38), (.5, .3, .08)

class Pieza:
	"""Tubo de seccion variable por una linea de puntos, o malla suelta; se recoloca en cada fotograma."""
	def __init__(self, n, col, metal=False, lados=8):
		self.n, self.l = n, lados; me = bpy.data.meshes.new("t"); f = [(i * lados + k, i * lados + (k + 1) % lados, (i + 1) * lados + (k + 1) % lados, (i + 1) * lados + k) for i in range(n - 1) for k in range(lados)] + [tuple(range(lados))[::-1], tuple(range((n - 1) * lados, n * lados))]
		me.from_pydata([(0, 0, 0)] * (n * lados), [], f); me.materials.append(material(col, metal)); self.o = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(self.o)
	def poner(self, pts, radios, lado=(1, 0, 0), aplasta=1.0):
		pts = np.asarray(pts, float); V = []
		for i, p in enumerate(pts):
			d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; d = d / (np.linalg.norm(d) + 1e-9); a = np.asarray(lado, float); a = a - d * (a @ d); a /= np.linalg.norm(a) + 1e-9; b = np.cross(d, a)
			for k in range(self.l): t = 2 * math.pi * (k + .5) / self.l; V.append(p + radios[i] * (math.cos(t) * a * aplasta + math.sin(t) * b))
		self.o.data.vertices.foreach_set("co", np.array(V, np.float32).ravel()); self.o.data.update()
	def ver(self, si): self.o.hide_render = not si

def uni(x): x = np.asarray(x, float); return x / (np.linalg.norm(x) + 1e-9)

class Martillo:
	def __init__(self): self.m, self.c, self.a = Pieza(2, MADERA), Pieza(4, ACERO, True, 4), Pieza(2, ORO, True, 4)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); q = ctx["mano"]("Left"); juntas = np.linalg.norm(p - q) < .2
		if ctx["anim"] == "attack": eje = uni(uni(ctx["dir"]("Right")) * .55 + np.array([0, 0, .0]) + ctx["golpe_eje"]); ini = p - eje * .1
		else: eje = uni(np.array([-.12, -.35, .93]) + .35 * ctx["osc"] * np.array([0, 1, 0])); ini = p - eje * .13
		fin = ini + eje * .47; self.m.poner([ini, fin], [.011, .012]); f = uni(np.cross(eje, [1, 0, 0])); f = f if (f @ np.array([0, -1, -.4])) > 0 else -f; c = fin - eje * .02
		self.c.poner([c - f * .075, c - f * .055, c + f * .055, c + f * .075], [.038, .046, .046, .038], lado=eje); self.a.poner([c - f * .012, c + f * .012], [.05, .05], lado=eje)

class Lanza:
	def __init__(self): self.m, self.p, self.v, self.e, self.b, self.l = Pieza(2, MADERA), Pieza(4, ACERO, True, 6), Pieza(2, (.5, .03, .03)), Pieza(4, ACERO, True, 24), Pieza(2, (.2, .012, .02), False, 24), Pieza(3, (.42, .4, .36), True, 16)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["lanza"]); a = p - d * ctx.get("lanza_atras", .45); b = a + d * 1.22; self.m.poner([a, b], [.011, .01]); self.v.poner([b - d * .05, b - d * .02], [.022, .014]); self.p.poner([b - d * .01, b + d * .03, b + d * .06, b + d * .15], [.012, .03, .026, .001], aplasta=.45)
		q = ctx["mano"]("Left"); n = uni(np.array([-.62, -.75, .12])); o = q + n * .035; self.e.poner([o - n * .012, o, o + n * .01, o + n * .012], [.14, .15, .147, .13], lado=(0, 0, 1)); self.b.poner([o + n * .011, o + n * .02], [.128, .122], lado=(0, 0, 1)); self.l.poner([o + n * .02, o + n * .035, o + n * .045], [.052, .04, .012], lado=(0, 0, 1))

class Arco:
	def __init__(self): self.a, self.c, self.f, self.t, self.p = Pieza(13, (.3, .13, .04)), Pieza(3, CUERDA, False, 4), Pieza(2, (.6, .45, .25), False, 5), Pieza(3, ACERO, True, 4), Pieza(3, (.8, .15, .1), False, 4)
	def poner(self, ctx):
		o = ctx["mano"]("Left"); r = ctx["mano"]("Right"); ten = ctx.get("tension", 0); fl = ctx.get("flecha", False); d = uni(ctx.get("arco_dir", (0, -1, 0))); up = uni(np.array(ctx.get("arco_up", (0, 0, 1))) - d * (np.array(ctx.get("arco_up", (0, 0, 1))) @ d)); u = np.linspace(-1, 1, 13); H = .36 - .035 * ten; atr = .085 + .07 * ten
		pts = [o + up * (x * H) - d * (atr * abs(x) ** 1.8 - .035 * max(0, abs(x) - .85) / .15) for x in u]; self.a.poner(pts, [.006 + .009 * (1 - abs(x)) for x in u]); m = o - d * (atr - .03)
		m = m * (1 - ten) + (o - d * min(.42, max(.1, float((o - r) @ d)))) * ten + (0 if ten else 0) * d; self.c.poner([pts[0], m, pts[-1]], [.0028] * 3); [x.ver(fl) for x in (self.f, self.t, self.p)]
		if fl: b = m + d * .52; self.f.poner([m, b], [.0045, .0045]); self.t.poner([b - d * .01, b + d * .012, b + d * .05], [.004, .014, .001]); self.p.poner([m + d * .02, m + d * .05, m + d * .1], [.016, .016, .003], aplasta=.3)

## ------------------------------------------------------------- los personajes
def curva(ks): ks = sorted(ks); return lambda t: float(np.interp(t, [a for a, _ in ks], [b for _, b in ks]))

def animaciones(quien, J):
	"""{nombre: (G, raiz, extra)} — extra: ciclo, golpe (fotograma), ctx(i) con datos para la herramienta, zancada."""
	A = {}
	def herida(G, r):
		g = np.repeat(G[:1], 14, 0).copy(); z = np.repeat(r[:1], 14, 0).copy()
		for i in range(14):
			k = math.sin(min(1, i / 3) * math.pi / 2) * (1 - max(0, (i - 4) / 9) ** 1.5)
			doblar(g[i], "Spine", (1, 0, 0), -.42 * k); doblar(g[i], "Neck", (1, 0, 0), .6 * k); doblar(g[i], "LeftArm", (1, 0, 0), .5 * k); doblar(g[i], "RightArm", (1, 0, 0), .35 * k); doblar(g[i], "LeftUpLeg", (1, 0, 0), .1 * k)
		return g, z, {}
	quieto = {"aldeano": ("137_28", 3, 29), "arquero": ("137_28", 3, 29), "constructor": ("137_41", 3, 40), "lancero": ("137_41", 3, 16)}.get(quien)
	if quieto:
		g, r, _ = ciclo(J, quieto[0], quieto[1], quieto[2], 2.2, 3.2, mezcla=14, calma=1.2); A["idle"] = (g, r * [0, 0, 1], {"bucle": True})
	and_ = {"aldeano": ("142_08", 2.6, 5.7, 1.0), "arquero": ("07_01", .1, 2.6, 1.0), "constructor": ("17_08", 2, 8, 1.0), "lancero": ("105_33", 3, 6.8, 1.0), "vagabundo": ("142_07", 5, 12, 1.15)}[quien]
	g, r, av = ciclo(J, and_[0], and_[1], and_[2], .8, 1.5, and_[3]); A["walk"] = (g, r * [0, 0, 1], {"bucle": True, "zancada": av})
	if quien == "lancero":
		## El brazo del escudo va recogido: se mueve un poco con el paso, pero no baila.
		for n_ in ("LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand"): b = ID[n_]; A["walk"][0][:, b] = orto(A["walk"][0][:, b] * .18 + A["idle"][0][:1, b] * .82)
	if quien == "vagabundo":
		g, r, _ = ciclo(J, "79_68", 2.4, 8.2, 1.6, 2.6, mezcla=10); A["idle"] = (g, r * [0, 0, 1], {"bucle": True})
	g, r = clip(J, "79_69", 1.2, 4.5, 1.7); A["cheer"] = (g, r * [0, 0, 1], {"salta": True}); A["hurt"] = herida(*A["idle"][:2])
	if quien == "constructor":
		g, r = clip(J, "79_01", 0, 0, tiempos=[(0, 1.95), (.28, 2.3), (.55, 2.62), (.68, 2.75), (.82, 3.1), (1.0, 3.3), (1.2, 3.75)]); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(.82 * FPS), "bucle": True})
	if quien == "arquero":
		tt = [(0, 2.15), (.2, 2.4), (.5, 2.8), (.85, 3.25), (1.05, 3.6), (1.12, 4.35), (1.25, 4.42), (1.5, 4.75)]; g, r = clip(J, "79_86", 0, 0, tiempos=tt); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(1.14 * FPS), "ten": curva([(0, 0), (.45, 0), (.95, 1), (1.12, 1), (1.17, 0), (2, 0)])})
	if quien == "lancero":
		m = [(0, 5.05), (.35, 5.25), (.55, 5.42), (.72, 5.68), (.86, 5.78), (1.25, 6.3)]; g, r = clip(J, "02_05", 0, 0, tiempos=m); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(.74 * FPS)})
	return A

HERRAMIENTA = {"constructor": Martillo, "lancero": Lanza, "arquero": Arco}

def contexto(quien, an, i, n, ex, P, G, J):
	t = i / FPS; u = i / max(1, n); fr = lambda L: uni(G[ID[L + "Hand"]] @ (J[L + "Dedos"] - J[L + "Hand"]))  # noqa: E731
	mano = lambda L: P[ID[L + "Hand"]] + fr(L) * np.linalg.norm(J[L + "Dedos"] - J[L + "Hand"]) * .62  # noqa: E731
	c = {"anim": an, "mano": mano, "dir": fr, "osc": math.sin(u * 2 * math.pi)}
	if quien == "constructor":
		ant = uni(P[ID["RightHand"]] - P[ID["RightForeArm"]]); c["golpe_eje"] = ant * .75 + np.array([0, 0, .1])
	if quien == "lancero":
		b = .05 * c["osc"]
		if an == "attack": k = curva([(0, .35), (.4, .02), (.9, -.04), (1.25, .3)])(t); c["lanza"] = (.0, -1, k); c["lanza_atras"] = curva([(0, .5), (.5, .62), (.74, .5), (1.25, .5)])(t)
		elif an in ("walk",): c["lanza"] = (-.05, -.28 + b, 1); c["lanza_atras"] = .55
		else: c["lanza"] = (-.04, -.1 + b * .5, 1); c["lanza_atras"] = float(P[ID["RightHand"]][2]) - .03 if an == "idle" else .5
	if quien == "arquero":
		if an == "attack":
			k = ex["ten"](t); lv = curva([(0, 0), (.45, .8), (.7, 1), (1.3, 1), (1.6, .5)])(t); c.update(tension=k, flecha=.18 < t < 1.13, arco_dir=uni(uni(P[ID["LeftHand"]] - P[ID["RightHand"]]) * np.array([1, 1, .6]) * k + np.array([0, -1, -.6 * (1 - lv)]) * (1 - k) + np.array([0, -.3, 0])), arco_up=(-.12, 0, 1))
		else: f = fr("Left"); c.update(arco_dir=(-.25, -1, -.35 + .12 * c["osc"]), arco_up=(-.2, -.35, .9))
	return c

def hacer(quien, solo=None):
	ob, v = rig.cargar(f"{GLB}/{quien}.glb"); J = rig.articulaciones(v, json.loads(os.environ.get("RIG_AJ", "{}"))); dy = J["Hips"][1]; v[:, 1] -= dy; J = {k: x - [0, dy, 0] for k, x in J.items()}; rig.poner(ob, v); W = rig.pesos(ob, v, J)
	for L in ("Left", "Right"):
		v = cerrar(v, W, J, L, 1.0 if quien in HERRAMIENTA else .42)
	her = HERRAMIENTA[quien]() if quien in HERRAMIENTA else None; A = animaciones(quien, J); ALTO = 162; SS = 1.8; ESC = 2.3; lado = int(ESC * ALTO * SS) // 2 * 2; escena.preparar(ob, lado, ESC, 296, 14, .62)
	pies = (W[:, [ID[x] for x in ("LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase")]].sum(1) > .5); meta = {}; vista = []
	for an, (G, r, ex) in A.items():
		if solo and an not in solo: continue
		F = []; n = len(G); sue = []; PV = []
		for i in range(n): p, P = rig.posar(v, W, J, G[i], np.zeros(3)); sue.append(p[pies, 2].min()); PV.append((p, P))
		sue = np.array(sue)
		if ex.get("salta"): base = np.convolve(np.pad(sue - r[:, 2], 4, "edge"), np.ones(9) / 9, "valid"); dz = -(np.minimum(sue, sue + 0)) ; dz = np.where(r[:, 2] - np.median(r[:, 2]) > .03, dz + (r[:, 2] - np.median(r[:, 2]) - .03), dz)
		else: dz = -sue
		if ex.get("bucle"): dz = (np.roll(dz, 1) + 2 * dz + np.roll(dz, -1)) / 4
		for i, (p, P) in enumerate(PV):
			cad = P[0] * [1, 1, 0]; q = np.array([0, 0, dz[i]]) - cad * 0; p = p + q; P = P + q; rig.poner(ob, p)
			if her: her.poner(contexto(quien, an, i, n, ex, P, G[i], J))
			tmp = f"/tmp/_f{os.getpid()}.png"; escena.foto(tmp, escena.marco(np.vstack([p[::40]] + ([x.o.data.vertices[k].co[:] for x in vars(her).values() for k in (0, len(x.o.data.vertices) - 1)] if her else [])))); F.append(cv2.imread(tmp, cv2.IMREAD_UNCHANGED))
		F = [pintar(f, SS) for f in F]; al = np.stack([f[..., 3] for f in F]).max(0) > 24; yy, xx = np.where(al); y0, y1, x0, x1 = max(0, yy.min() - 2), yy.max() + 3, max(0, xx.min() - 2), xx.max() + 3; H, L_ = F[0].shape[:2]
		w, h = x1 - x0, y1 - y0; col = max(1, min(n, 2040 // w)); fil = (n + col - 1) // col; hoja = np.zeros((h * fil, w * col, 4), np.uint8)
		for i, f in enumerate(F): c = f[y0:y1, x0:x1]; hoja[(i // col) * h:(i // col) * h + c.shape[0], (i % col) * w:(i % col) * w + c.shape[1]] = c
		os.makedirs(SAL, exist_ok=True); Image.fromarray(cv2.cvtColor(hoja, cv2.COLOR_BGRA2RGBA)).save(f"{SAL}/lr_{quien}_{an}.webp", quality=90, method=6)
		pie_y = (H / 2 + (.62 - 0) * ALTO * math.cos(.06)); meta[an] = {"n": n, "c": col, "w": int(w), "h": int(h), "alto": float(ALTO), "px": round(L_ / 2 - x0, 1), "py": round(pie_y - y0, 1), "golpe": ex.get("golpe", 0), "dur": round(n / FPS, 2), "fps": FPS}
		if ex.get("zancada"): meta[an]["zancada"] = round(ex["zancada"], 3)
		vista.append((an, F)); print(quien, an, meta[an], flush=True)
	return meta, vista

def pintar(f, ss):
	"""Baja a tamano de juego y le da acabado pintado: mas contraste, color vivo, detalle marcado y borde interior oscuro."""
	f = f.astype(np.float32); a = f[..., 3:] / 255; f[..., :3] *= a; h, w = f.shape[:2]; f = cv2.resize(f, (int(round(w / ss)), int(round(h / ss))), interpolation=cv2.INTER_AREA); a = f[..., 3:] / 255; c = np.where(a > .004, f[..., :3] / np.maximum(a, .004), 0)
	b = cv2.GaussianBlur(np.dstack([c * a, a]), (0, 0), 1.1); c = c + .55 * (c - b[..., :3] / np.maximum(b[..., 3:], .02)); g = c.mean(2, keepdims=True); c = g + (c - g) * 1.16; c = 255 * np.clip(c / 255, 0, 1) ** .92; c = c + 14 * np.sin((c / 255 - .5) * math.pi) - 4
	e = cv2.erode(a[..., 0], np.ones((3, 3))); c *= (1 - .38 * np.clip(a[..., 0] - e, 0, 1))[..., None]; return np.dstack([np.clip(c, 0, 255), np.clip(a * 1.12 - .06, 0, 1) * 255]).astype(np.uint8)

def tira(vista, ruta, cada=3, H=170):
	R = []
	for an, F in vista:
		Q = F[::cada][:16]; h, w = Q[0].shape[:2]; m = int(w * .2); I = []
		for q in Q: q = q[:, m:w - m].astype(np.float32); k = q[..., 3:] / 255; I.append(q[..., :3] * k + np.array([105, 125, 95]) * (1 - k))
		x = np.hstack(I).astype(np.uint8); x = np.ascontiguousarray(x); cv2.putText(x, an, (4, 14), 0, .45, (255, 255, 255)); R.append(x)
	W = max(r.shape[1] for r in R); cv2.imwrite(ruta, np.vstack([np.pad(r, ((0, 0), (0, W - r.shape[1]), (0, 0))) for r in R]))

if __name__ == "__main__":
	q = sys.argv[1]; m, vi = hacer(q, sys.argv[2].split(",") if len(sys.argv) > 2 else None); json.dump(m, open(f"{SAL}/lr_{q}.json", "w"), default=float); tira(vi, f"{SAL}/tira_{q}.png")
