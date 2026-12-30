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
	ra.color_ramp.elements[0].position, ra.color_ramp.elements[1].position = .36, .66; ra.color_ramp.elements[0].color = (*[x * (.62 if metal else .38) for x in col], 1); ra.color_ramp.elements[1].color = (*[min(1, x * 1.12) for x in col], 1)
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

def brillo(col, fuerza):
	m = bpy.data.materials.new("b"); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = fuerza; return m

def piezas(h): return [y for x in vars(h).values() for y in (x if isinstance(x, list) else [x]) if isinstance(y, Pieza)]

def uni(x): x = np.asarray(x, float); return x / (np.linalg.norm(x) + 1e-9)

class Martillo:
	def __init__(self): self.m, self.c, self.a = Pieza(2, MADERA), Pieza(4, ACERO, True, 4), Pieza(2, ORO, True, 4)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); q = ctx["mano"]("Left"); juntas = np.linalg.norm(p - q) < .2
		if ctx["anim"] == "attack": eje = uni(uni(ctx["dir"]("Right")) * .55 + np.array([0, 0, .0]) + ctx["golpe_eje"]); ini = p - eje * .1
		elif ctx["quien"] == "runa": eje = uni(np.array([-.1, -.5 + .1 * ctx["osc"], -.85])); ini = p - eje * .1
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

class Espada:
	def __init__(self): self.h, self.g, self.m, self.p = Pieza(4, (.55, .52, .42), True, 4), Pieza(3, ORO, True, 6), Pieza(2, (.12, .05, .03)), Pieza(3, ORO, True); self.h.o.data.materials[0] = brillo((.85, .62, .3), .22)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, (1, 0, 0))); self.m.poner([p - d * .06, p + d * .05], [.013, .013]); self.p.poner([p - d * .085, p - d * .07, p - d * .055], [.008, .02, .008]); b = p + d * .055
		self.g.poner([b - f * .085, b, b + f * .085], [.011, .017, .011]); self.h.poner([b, b + d * .08, b + d * .5, b + d * .6], [.03, .027, .022, .001], lado=(1, 0, 0), aplasta=.28)

class Baston:
	def __init__(self, tipo): self.t = tipo; self.m = Pieza(6, MADERA); self.o = Pieza(5, (.2, .9, .3) if tipo != "farol" else (.1, .09, .08), tipo == "farol", 6); self.l = Pieza(4, (1, .7, .25), False, 6); self.o.o.data.materials[0] = brillo((.1, .75, .16), .95) if tipo == "llama" else (brillo((.28, .62, .18), .5) if tipo == "hoja" else self.o.o.data.materials[0]); self.l.o.data.materials[0] = brillo((.95, .5, .12), 1.0); self.l.ver(tipo == "farol"); self.r = [Pieza(4, MADERA) for _ in range(3)]
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; L = 1.02 if self.t != "farol" else .92; w = uni(np.cross(d, (1, 0, 0))); u = np.linspace(0, 1, 6); f = 0 if self.t == "farol" else .012; self.m.poner([a + d * (L * x) + w * (f * math.sin(x * 9)) for x in u], [.011, .012, .012, .013, .014, .016]); b = a + d * L; T = ctx["t"]
		if self.t == "farol":
			g = b + w * 0 + np.array([0, -.085, -.03]); self.r[0].poner([b - d * .02, b + np.array([0, -.04, .012]), b + np.array([0, -.075, .0]), g], [.01, .009, .007, .004]); s_ = np.array([0, .012 * math.sin(T * 2.6), -1]); self.o.poner([g + s_ * .0, g + s_ * .025, g + s_ * .03, g + s_ * .031, g + s_ * .032], [.004, .036, .036, .01, .003]); self.l.poner([g + s_ * .034, g + s_ * .05, g + s_ * .085, g + s_ * .1], [.02, .029, .029, .012]); [x.ver(False) for x in self.r[1:]]
		else:
			c = b + d * .075
			for k, x in enumerate(self.r): t = 2 * math.pi * k / 3 + .4; q = w * math.cos(t) + uni(np.cross(d, w)) * math.sin(t); x.poner([b - d * .02, b + q * .045 + d * .04, b + q * .05 + d * .09, b + q * .018 + d * .135], [.012, .01, .008, .003])
			if self.t == "llama": k = 1 + .25 * math.sin(T * 13) * math.sin(T * 7.3); self.o.poner([c - d * .035, c - d * .01, c + d * .02, c + d * .06 * k + w * .008 * math.sin(T * 11), c + d * .12 * k + w * .02 * math.sin(T * 11)], [.012, .034, .03, .016, .002])
			else: self.o.poner([c - d * .03, c - d * .015, c + d * .005, c + d * .025, c + d * .035], [.006, .026, .032, .024, .006])

class Trabuco:
	def __init__(self): self.c, self.b, self.a, self.d = Pieza(4, MADERA, False, 6), Pieza(5, (.45, .22, .07), True, 12), Pieza(2, ACERO, True, 12), Pieza(2, (.02, .015, .01), False, 12)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); up = uni(np.cross(np.cross(d, (0, 0, 1)), d)); q = p + up * .02; self.c.poner([q - d * .2 - up * .055, q - d * .1 - up * .025, q, q + d * .2], [.036, .026, .021, .017]); m = q + up * .018; self.b.poner([m - d * .02, m + d * .22, m + d * .32, m + d * .37, m + d * .375], [.023, .024, .034, .058, .05]); self.a.poner([m + d * .1, m + d * .125], [.028, .028]); self.d.poner([m + d * .374, m + d * .377], [.045, .044])

class Guadana:
	def __init__(self): self.m, self.h, self.a = Pieza(5, MADERA), Pieza(7, ACERO, True, 4), Pieza(2, (.1, .06, .04))
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.02; f = np.array([0., -1, 0]); f = uni(f - d * (f @ d)); f = f if ctx["anim"] != "attack" else uni(np.array([-.45, .85, .0]) - d * (np.array([-.45, .85, .0]) @ d)); self.m.poner([a, a + d * .3, a + d * .6, a + d * .9, b], [.011] * 5); self.a.poner([b - d * .04, b], [.017, .017])
		self.h.poner([b - d * .015 + f * x - d * (.16 * x * x * 3.2) + d * .02 for x in np.linspace(0, .33, 7)], [.026, .03, .029, .026, .02, .012, .002], lado=np.cross(d, f), aplasta=.12)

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
	quieto = {"aldeano": ("137_28", 3, 29), "nino": ("137_28", 3, 29), "arquero": ("137_28", 3, 29), "constructor": ("137_41", 3, 40), "lancero": ("137_41", 3, 16), "caballero": ("137_41", 3, 40), "bruja": ("137_28", 3, 29), "cazadora": ("137_28", 3, 29), "monje": ("137_41", 3, 40),
		"ingeniera": ("137_28", 3, 29), "druida": ("137_28", 3, 29), "granjero": ("137_28", 3, 29), "runa": ("137_41", 3, 40), "bastian": ("137_28", 3, 29), "yrsa": ("137_28", 3, 29), "nela": ("137_28", 3, 29)}.get(quien)
	if quieto:
		g, r, _ = ciclo(J, quieto[0], quieto[1], quieto[2], 2.2, 3.2, mezcla=14, calma=1.2); A["idle"] = (g, r * [0, 0, 1], {"bucle": True})
	and_ = {"aldeano": ("142_08", 2.6, 5.7, 1.0), "nino": ("142_08", 2.6, 5.7, 1.15), "arquero": ("07_01", .1, 2.6, 1.0), "constructor": ("17_08", 2, 8, 1.0), "lancero": ("105_33", 3, 6.8, 1.0), "vagabundo": ("142_07", 5, 12, 1.15), "caballero": ("137_42", 2, 8, 1.0), "bruja": ("137_29", 2, 4.4, 1.0), "cazadora": ("07_01", .1, 2.6, 1.0),
		"monje": ("137_42", 2, 8, 1.0), "ingeniera": ("08_01", .1, 2.2, 1.0), "druida": ("17_08", 2, 8, 1.0), "granjero": ("142_08", 2.6, 5.7, 1.0), "runa": ("137_42", 2, 8, 1.0), "bastian": ("17_08", 2, 8, 1.0), "yrsa": ("17_08", 2, 8, 1.0), "nela": ("142_07", 5, 12, 1.1)}[quien]
	g, r, av = ciclo(J, and_[0], and_[1], and_[2], .8, 1.5, and_[3]); A["walk"] = (g, r * [0, 0, 1], {"bucle": True, "zancada": av})
	def brazo(an, L, base, cuanto):
		for n_ in (L + "Shoulder", L + "Arm", L + "ForeArm", L + "Hand"): b = ID[n_]; A[an][0][:, b] = orto(A[an][0][:, b] * (1 - cuanto) + base[b] * cuanto)
	if quien in ("caballero", "bruja", "druida", "nela", "granjero"):
		## Brazo del arma: cae natural y sujeta; el resto del cuerpo sigue con la captura.
		m_ = orto(A["walk"][0].mean(0)); q = m_.copy(); doblar(q, "RightArm", (1, 0, 0), {"caballero": -.3}.get(quien, .05)); doblar(q, "RightForeArm", (1, 0, 0), {"caballero": -1.12}.get(quien, -.95)); brazo("idle", "Right", q, .93); brazo("walk", "Right", q, .72)
		if quien != "granjero": brazo("idle", "Left", m_, .85)
		if quien == "caballero":
			## Guardia: codos doblados, hombros atras y pecho fuera; nada de brazos colgando.
			for an in ("idle", "walk"):
				for g_ in A[an][0]: doblar(g_, "LeftForeArm", (1, 0, 0), -.62); doblar(g_, "LeftArm", (1, 0, 0), .12); doblar(g_, "Spine", (1, 0, 0), .07); doblar(g_, "Neck", (1, 0, 0), -.05)
		if quien == "nela":
			for an in ("idle", "walk"):
				for g_ in A[an][0]: doblar(g_, "RightArm", (1, 0, 0), -.75); doblar(g_, "RightForeArm", (1, 0, 0), .25)
	if quien in ("runa", "monje", "cazadora"): m_ = orto(A["walk"][0].mean(0)); brazo("idle", "Left", m_, .9); brazo("idle", "Right", m_, .9)
	if quien in ("monje", "cazadora"):
		## Los demas tambien llevan el codo vivo.
		for an in ("idle", "walk"):
			for g_ in A[an][0]:
				for L in ("Left", "Right"): doblar(g_, L + "ForeArm", (1, 0, 0), {"monje": -.75, "cazadora": -.5}[quien])
	if quien == "nela":
		for an in ("idle",):
			for i in range(len(A[an][0])): doblar(A[an][0][i], "LowerBack", (1, 0, 0), .3); doblar(A[an][0][i], "Neck", (1, 0, 0), -.22)
	if quien == "ingeniera":
		q = clip(J, "79_96", 1.35, 1.45)[0][0]; brazo("idle", "Right", q, .92); brazo("idle", "Left", q, .92); brazo("walk", "Right", q, .85); brazo("walk", "Left", q, .85)
	if quien == "lancero":
		## El brazo del escudo va recogido: se mueve un poco con el paso, pero no baila.
		for n_ in ("LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand"): b = ID[n_]; A["walk"][0][:, b] = orto(A["walk"][0][:, b] * .18 + A["idle"][0][:1, b] * .82)
	if quien == "vagabundo":
		g, r, _ = ciclo(J, "79_68", 2.4, 8.2, 1.6, 2.6, mezcla=10); A["idle"] = (g, r * [0, 0, 1], {"bucle": True})
	g, r = clip(J, "79_69", 1.2, 4.5, 1.7); A["cheer"] = (g, r * [0, 0, 1], {"salta": True}); A["hurt"] = herida(*A["idle"][:2])
	if quien in ("runa", "bastian", "nela", "yrsa"): A.pop("cheer"); A.pop("hurt")
	if quien == "granjero":
		g, r, _ = ciclo(J, "79_87", 1.5, 5.2, 1.1, 1.7, mezcla=6); A["attack"] = (g, r * [0, 0, 1], {"golpe": len(g) // 2, "bucle": True})
	if quien in HEROES: A.pop("cheer"); heroe(quien, J, A)
	if quien == "constructor":
		g, r = clip(J, "79_01", 0, 0, tiempos=[(0, 1.95), (.28, 2.3), (.55, 2.62), (.68, 2.75), (.82, 3.1), (1.0, 3.3), (1.2, 3.75)]); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(.82 * FPS), "bucle": True})
	if quien in ("arquero", "cazadora", "salvera", "arcopapel", "nube", "cristalera", "iker"):
		tt = [(0, 2.15), (.2, 2.4), (.5, 2.8), (.85, 3.25), (1.05, 3.6), (1.12, 4.35), (1.25, 4.42), (1.5, 4.75)]; g, r = clip(J, "79_86", 0, 0, tiempos=tt); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(1.14 * FPS), "ten": curva([(0, 0), (.45, 0), (.95, 1), (1.12, 1), (1.17, 0), (2, 0)])})
	if quien == "lancero":
		m = [(0, 5.05), (.35, 5.25), (.55, 5.42), (.72, 5.68), (.86, 5.78), (1.25, 6.3)]; g, r = clip(J, "02_05", 0, 0, tiempos=m); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(.74 * FPS)})
	return A

PESADA = []; CTX, BRILLO = {}, {}; MON, AJ, ALTOS, DEFORMA = {}, {}, {}, {}; ESCS = {"lancero": 2.9}
HEROES = ("caballero", "bruja", "cazadora", "monje", "ingeniera", "druida")

def heroe(quien, J, A):
	"""Ataque y conjuro de cada heroe."""
	golpes = {"caballero": ("02_07", [(0, 2.45), (.45, 2.9), (.6, 3.05), (.74, 3.45), (.86, 3.7), (1.15, 3.95)], .78), "monje": ("02_05", [(0, 5.05), (.25, 5.25), (.42, 5.42), (.55, 5.68), (.68, 5.8), (1.0, 6.25)], .57),
		"bruja": ("02_05", [(0, 5.05), (.35, 5.25), (.55, 5.42), (.72, 5.68), (.95, 5.85), (1.3, 6.25)], .74), "druida": ("02_07", [(0, 2.45), (.5, 2.9), (.66, 3.05), (.82, 3.4), (.95, 3.55), (1.3, 3.5)], .86),
		"ingeniera": ("79_96", [(0, 1.55), (.25, 1.8), (.45, 2.05), (.75, 2.4), (1.2, 2.9)], .6)}
	if quien in golpes: c, m, t = golpes[quien]; g, r = clip(J, c, 0, 0, tiempos=m); A["attack"] = (g, r * [0, 0, 1], {"golpe": int(t * FPS)})
	if quien == "ingeniera":
		for i in range(len(A["attack"][0])):
			k = curva([(0, 0), (.58, 0), (.64, 1), (.95, 0)])(i / FPS); doblar(A["attack"][0][i], "Spine", (1, 0, 0), -.28 * k); doblar(A["attack"][0][i], "RightArm", (1, 0, 0), -.25 * k); doblar(A["attack"][0][i], "LeftArm", (1, 0, 0), -.25 * k)
	n = 26; ix = np.arange(n) % len(A["idle"][0]); g, r = A["idle"][0][ix].copy(), A["idle"][1][ix].copy(); k = curva([(0, 0), (.12, -.18), (.42, 1.05), (.55, 1), (.8, 1), (1.05, 0)]); base = orto(A["walk"][0].mean(0))
	for i in range(n):
		u = k(i / FPS); v_ = max(0, u); doblar(g[i], "Spine", (1, 0, 0), -.2 * u); doblar(g[i], "Neck", (1, 0, 0), -.15 * u); r[i, 2] += .0
		for L, sg in (("Right", -1), ("Left", 1)):
			if L == "Left" and quien in ("caballero", "ingeniera"): continue
			q = base.copy(); al = {"caballero": 2.75, "monje": 2.2, "bruja": 2.3, "druida": 2.4, "cazadora": 2.5, "ingeniera": 2.7}[quien] - (.35 if L == "Left" else 0); doblar(q, L + "Arm", (1, 0, 0), -al * u); doblar(q, L + "Arm", (0, 1, 0), -sg * .4 * v_); w = min(1, abs(u) * 2)
			for n_ in (L + "Arm", L + "ForeArm", L + "Hand"): b = ID[n_]; g[i, b] = orto(g[i, b] * (1 - w) + q[b] * w)
	A["cast"] = (g, r, {"k": k})

HERRAMIENTA = {"constructor": Martillo, "lancero": Lanza, "arquero": Arco, "cazadora": Arco, "caballero": Espada, "bruja": lambda: Baston("llama"), "druida": lambda: Baston("hoja"), "nela": lambda: Baston("farol"), "ingeniera": Trabuco, "granjero": Guadana, "runa": Martillo}
CORONILLA = {"bruja": .89, "druida": .862, "granjero": .975}

def contexto(quien, an, i, n, ex, P, G, J):
	t = i / FPS; u = i / max(1, n); fr = lambda L: uni(G[ID[L + "Hand"]] @ (J[L + "Dedos"] - J[L + "Hand"]))  # noqa: E731
	mano = lambda L: P[ID[L + "Hand"]] + fr(L) * np.linalg.norm(J[L + "Dedos"] - J[L + "Hand"]) * .62  # noqa: E731
	c = {"quien": quien, "anim": an, "mano": mano, "dir": fr, "osc": math.sin(u * 2 * math.pi), "t": t}; ant = uni(P[ID["RightHand"]] - P[ID["RightForeArm"]]); mz = float(mano("Right")[2])
	if quien == "caballero": c["arma"] = ant * .9 + np.array([-.05, -.25, .55]) if an in ("attack", "cast") else (-.12, -.80 + .03 * c["osc"], (.52 if an == "idle" else .58) + .05 * c["osc"])
	if quien in ("bruja", "druida", "nela"):
		c["atras"] = mz - .015
		if an == "attack": k = curva([(0, 0), (.5, .15), (.74, 1), (1.3, .2)])(t); c["arma"] = (-.03, -.75 * k + .15 * (1 - k), 1); c["atras"] = .5
		elif an == "cast": c["arma"] = (-.03, -.12 * ex["k"](t), 1); c["atras"] = min(mz - .015, .52)
		elif an == "walk": c["arma"] = (0, .16 + .16 * c["osc"], 1); c["atras"] = (mz - .02) * 1.0
		else: c["arma"] = (0, -.03, 1)
	if quien.split("_")[0] == "granjero": c["atras"] = min(.5, mz - .01); c["arma"] = (0, .12 + .04 * c["osc"], 1) if an != "attack" else uni(mano("Left") - mano("Right")) * .5 + np.array([-.1, -.75, -.62]); c["atras"] = .3 if an == "attack" else c["atras"]
	if quien == "ingeniera": e = mano("Left") - mano("Right"); c["arma"] = uni(e) + np.array([0, -.9, .12]) if an == "attack" else ((-.1, -.35, 1) if an == "cast" else (-.1, -.8, .35 + .04 * c["osc"]))
	if quien.split("_")[0] == "constructor":
		ant = uni(P[ID["RightHand"]] - P[ID["RightForeArm"]]); c["golpe_eje"] = ant * .75 + np.array([0, 0, .1])
	if quien == "lancero":
		b = .05 * c["osc"]
		if an == "attack": k = curva([(0, .35), (.4, .02), (.9, -.04), (1.25, .3)])(t); c["lanza"] = (.0, -1, k); c["lanza_atras"] = curva([(0, .5), (.5, .62), (.74, .5), (1.25, .5)])(t)
		elif an == "run": c["lanza"] = (-.02, -1, .1 + b); c["lanza_atras"] = .5
		elif an in ("walk",): c["lanza"] = (-.05, -.28 + b, 1); c["lanza_atras"] = .55
		else: c["lanza"] = (-.04, -.1 + b * .5, 1); c["lanza_atras"] = float(P[ID["RightHand"]][2]) - .03 if an == "idle" else .5
	if quien in CTX: CTX[quien](c, an, t, u, P, mano, ant, mz)
	if quien in ("arquero", "cazadora", "salvera", "arcopapel", "nube", "cristalera", "iker"):
		if an == "attack":
			k = ex["ten"](t); lv = curva([(0, 0), (.45, .8), (.7, 1), (1.3, 1), (1.6, .5)])(t); c.update(tension=k, flecha=.18 < t < 1.13, arco_dir=uni(uni(P[ID["LeftHand"]] - P[ID["RightHand"]]) * np.array([1, 1, .6]) * k + np.array([0, -1, -.6 * (1 - lv)]) * (1 - k) + np.array([0, -.3, 0])), arco_up=(-.12, 0, 1))
		elif an == "death": q = min(1, t / .85); c.update(arco_dir=(-.3, -1 + .9 * q, -.35 + .2 * q), arco_up=(-.2, -.35 - q, .9 - .85 * q))
		else: f = fr("Left"); c.update(arco_dir=(-.25, -1, -.35 + .12 * c["osc"]), arco_up=(-.2, -.35, .9))
	if an in ("guard", "block", "attack", "attack2", "cast", "hurt") and "combate" in sys.modules: sys.modules["combate"].contexto(quien, an, u, c, (P, mano, ant, mz))
	return c

def hacer(quien, solo=None):
	ob, v = rig.cargar(f"{GLB}/{quien}.glb"); v = v / CORONILLA.get(quien, 1.0); J = rig.articulaciones(v, {**AJ.get(quien, {}), **json.loads(os.environ.get("RIG_AJ", "{}"))}); dy = J["Hips"][1]; v[:, 1] -= dy; J = {k: x - [0, dy, 0] for k, x in J.items()}; rig.poner(ob, v); W = rig.pesos(ob, v, J)
	for L in ("Left", "Right"):
		v = cerrar(v, W, J, L, 1.0 if quien in HERRAMIENTA else .42)
	if quien in BRILLO: BRILLO[quien](ob)
	if quien.startswith("jefe"): PESADA.append(1)
	her = HERRAMIENTA[quien]() if quien in HERRAMIENTA and not os.environ.get("RIG_SIN_ARMA") else None; A = MON[quien](J) if quien in MON else animaciones(quien, J); A = sys.modules["combate"].prepara(quien, J, A) if "combate" in sys.modules else A; ALTO = ALTOS.get(quien, 162); SS = 1.8; ESC = ESCS.get(quien, 2.4); SS = SS if ALTO < 200 else 1.5; PRE = int(os.environ.get("RIG_PREVIA", 0)); SS = .8 * 162 / ALTO if PRE else SS; SS = 1.25 if os.environ.get("RIG_CUERPO") else SS; lado = int(ESC * ALTO * SS) // 2 * 2; escena.preparar(ob, lado, ESC, 296, 5 if PRE else (9 if os.environ.get("RIG_CUERPO") else 14), .62)
	cw = capas(quien, ob, v, W, J)
	if quien in ROTOS: romper(ob, v, W, J, A, cw)
	pies = (W[:, [ID[x] for x in ("LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase")]].sum(1) > .5); meta = {}; vista = []
	for an, (G, r, ex) in A.items():
		if solo and an not in solo: continue
		## Lo lento va a 16 imagenes por segundo y lo rapido a 24: misma fluidez con menos memoria en el movil.
		fps = 16 if an in ("idle", "cheer", "hurt", "guard") else FPS
		if os.environ.get("RIG_CUERPO"): fps = 8 if an == "idle" else 16
		if fps != FPS: ix = np.round(np.arange(0, len(G), FPS / fps)).astype(int); ix = ix[ix < len(G)]; G, r = G[ix], r[ix]
		F = []; n = len(G); sue = []; PV = []
		for i in range(n): p, P = rig.posar(v, W, J, G[i], r[i] * [0, 1, 0] if ex.get("avance") else np.zeros(3)); p = colgar(p, P, v, J, cw, G, i, an) if cw is not None else p; p = DEFORMA[quien](p, v, J, P, i / n, an) if quien in DEFORMA else p; sue.append(p[:, 2].min() if ex.get("tumba") else p[pies, 2].min()); PV.append((p, P))
		sue = np.array(sue)
		if ex.get("salta"): base = np.convolve(np.pad(sue - r[:, 2], 4, "edge"), np.ones(9) / 9, "valid"); dz = -(np.minimum(sue, sue + 0)) ; dz = np.where(r[:, 2] - np.median(r[:, 2]) > .03, dz + (r[:, 2] - np.median(r[:, 2]) - .03), dz)
		else: dz = -sue
		if ex.get("bucle"): dz = (np.roll(dz, 1) + 2 * dz + np.roll(dz, -1)) / 4
		if ex.get("flota"): dz = dz + ex["flota"]
		L = None
		if os.environ.get("RIG_PUNTOS") or os.environ.get("RIG_CUERPO"):
			import ropa
			L = []
			for i, (p, P) in enumerate(PV): q_ = P + [0, 0, dz[i]]; c_ = contexto(quien, an, i * FPS / fps, n * FPS / fps, ex, q_, G[i], J); L.append(ropa.de_pose(q_, G[i], J, 0, c_.get("arma", c_.get("lanza", c_.get("arco_dir")))))
			meta[an] = {"p": L, "fps": fps, "alto": float(ALTO), "golpe": ex.get("golpe", 0)}
			if os.environ.get("RIG_PUNTOS"): continue
		for i, (p, P) in enumerate(PV):
			if PRE and i % max(1, round(n / PRE)): continue
			cad = P[0] * [1, 1, 0]; q = np.array([0, 0, dz[i]]) - cad * 0; p = p + q; P = P + q; rig.poner(ob, p)
			if her: her.poner(contexto(quien, an, i * FPS / fps, n * FPS / fps, ex, P, G[i], J))
			tmp = f"/tmp/_f{os.getpid()}.png"; escena.foto(tmp, escena.marco(np.vstack([p[::40]] + ([x.o.data.vertices[k].co[:] for x in piezas(her) for k in (0, len(x.o.data.vertices) - 1)] if her else [])))); F.append(cv2.imread(tmp, cv2.IMREAD_UNCHANGED))
		F = [pintar(f, SS) for f in F]; al = np.stack([f[..., 3] for f in F]).max(0) > 24; yy, xx = np.where(al); y0, y1, x0, x1 = max(0, yy.min() - 2), yy.max() + 3, max(0, xx.min() - 2), xx.max() + 3; H, L_ = F[0].shape[:2]
		w, h = x1 - x0, y1 - y0; col = max(1, min(n, 2040 // w)); fil = (n + col - 1) // col; hoja = np.zeros((h * fil, w * col, 4), np.uint8)
		for i, f in enumerate(F):
			if PRE: break
			c = f[y0:y1, x0:x1]; hoja[(i // col) * h:(i // col) * h + c.shape[0], (i % col) * w:(i % col) * w + c.shape[1]] = c
		os.makedirs(SAL, exist_ok=True); PRE or Image.fromarray(cv2.cvtColor(hoja, cv2.COLOR_BGRA2RGBA)).save(f"{SAL}/lr_{quien}_{an}.webp", quality=90, method=6)
		pie_y = (H / 2 + (.62 - 0) * ALTO * math.cos(.06)); meta[an] = {"n": n, "c": col, "w": int(w), "h": int(h), "alto": float(ALTO), "px": round(L_ / 2 - x0, 1), "py": round(pie_y - y0, 1), "golpe": ex.get("golpe", 0), "dur": round(n / fps, 2), "fps": fps}
		if ex.get("zancada"): meta[an]["zancada"] = round(ex["zancada"], 3)
		if L is not None: meta[an]["p"] = L; meta[an]["golpe"] = int(round(ex.get("golpe", 0) * fps / FPS))
		vista.append((an, F)); print(quien, an, meta[an], flush=True)
	if os.environ.get("RIG_PUNTOS"): json.dump(meta, open(f"{SAL}/puntos_{quien}.json", "w"), default=float, separators=(",", ":")); print("PUNTOS", quien, {a: len(m["p"]) for a, m in meta.items()}, flush=True)
	return meta, vista

def capas(quien, ob, v, W, J): return rig.capa_blanca(ob, v, W, J) if quien == "caballero" and quien not in CAPA else (CAPA[quien](ob, v, W, J) if callable(CAPA.get(quien)) else (rig.capa(v, W, J, *CAPA[quien]) if quien in CAPA else None))

CAPA = {"druida": (.075, .74, .34), "cazadora": (.075, .84, .2)}

def colgar(p, P, v, J, cw, G, i, an):
	"""La capa cuelga del cuello: sigue el giro del cuerpo pero solo un poco la inclinacion, y se mueve con retraso."""
	n = len(G); cw = cw * 0 if an == "roll" else (cw * max(0, 1 - 3.0 * i / n) if an == "death" else cw); lag = G[(i - 4) % n if an in ("idle", "walk") else max(0, i - 2), ID["Spine1"]]; f = lag[:, 1]; h = math.atan2(f[0], f[1]); Y = np.array([[math.cos(-h), -math.sin(-h), 0], [math.sin(-h), math.cos(-h), 0], [0, 0, 1]]); k = .28 if an != "attack" else (.85 if len(G) < 40 and not PESADA else .35); R = orto(Y * (1 - k) + lag * k)
	a = {"walk": .16 + .07 * math.sin(4 * math.pi * i / n), "idle": .02 * math.sin(2 * math.pi * i / n)}.get(an, .06); c, s = math.cos(a), math.sin(a); R = R @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); o = J["Neck"] + [0, .03, -.03]; ob_ = P[ID["Neck"]] + G[i, ID["Spine1"]] @ np.array([0, .03, -.03])
	return p * (1 - cw)[:, None] + (ob_ + (v - o) @ R.T) * cw[:, None]

ROTOS = set()

def romper(ob, v, W, J, A, cw, tope=3.2, largo=.045):
	"""Quita las caras que se estiran como chicle entre partes que no van unidas (guantelete-falda, rodilla-rodilla)."""
	import bmesh
	E = np.empty(len(ob.data.edges) * 2, int); ob.data.edges.foreach_get("vertices", E); E = E.reshape(-1, 2); l0 = np.linalg.norm(v[E[:, 0]] - v[E[:, 1]], axis=1) + 1e-5; mal = np.zeros(len(E), bool)
	for an, (G, r, ex) in A.items():
		if an == "death": continue
		for i in range(0, len(G), max(1, len(G) // 7)):
			p, P = rig.posar(v, W, J, G[i], np.zeros(3)); p = colgar(p, P, v, J, cw, G, i, an) if cw is not None else p; l = np.linalg.norm(p[E[:, 0]] - p[E[:, 1]], axis=1); mal |= (l > largo) & (l / l0 > tope)
	b = bmesh.new(); b.from_mesh(ob.data); b.edges.ensure_lookup_table(); f = {f for i in np.where(mal)[0] for f in b.edges[i].link_faces}; bmesh.ops.delete(b, geom=list(f), context="FACES_ONLY"); b.to_mesh(ob.data); b.free(); ob.data.update(); print("caras rotas:", len(f), "de", len(ob.data.polygons))

def pintar(f, ss):
	"""Baja a tamano de juego y le da acabado pintado: mas contraste, color vivo, detalle marcado y borde interior oscuro."""
	f = f.astype(np.float32); a = f[..., 3:] / 255; f[..., :3] *= a; h, w = f.shape[:2]; f = cv2.resize(f, (int(round(w / ss)), int(round(h / ss))), interpolation=cv2.INTER_AREA); a = f[..., 3:] / 255; c = np.where(a > .004, f[..., :3] / np.maximum(a, .004), 0)
	b = cv2.GaussianBlur(np.dstack([c * a, a]), (0, 0), 1.1); c = c + .55 * (c - b[..., :3] / np.maximum(b[..., 3:], .02)); g = c.mean(2, keepdims=True); c = g + (c - g) * 1.16; c = 255 * np.clip(c / 255, 0, 1) ** .92; c = c + 14 * np.sin((c / 255 - .5) * math.pi) - 4
	## Motas sueltas fuera.
	k_, lb, st, _ = cv2.connectedComponentsWithStats((a[..., 0] > .15).astype(np.uint8), connectivity=8)
	for j in range(1, k_):
		if st[j, 4] < 14: a[lb == j] = 0
	e = cv2.erode(a[..., 0], np.ones((3, 3))); c *= (1 - .38 * np.clip(a[..., 0] - e, 0, 1))[..., None]; return np.dstack([np.clip(c, 0, 255), np.clip(a * 1.12 - .06, 0, 1) * 255]).astype(np.uint8)

def tira(vista, ruta, cada=3, H=170):
	R = []
	for an, F in vista:
		Q = F[::cada][:16]; h, w = Q[0].shape[:2]; al = np.stack([q[..., 3] for q in F]).max(0) > 20; yy, xx = np.where(al); m, m2, t0, t1 = max(0, xx.min() - 3), xx.max() + 3, max(0, yy.min() - 3), yy.max() + 3; I = []
		for q in Q: q = q[t0:t1, m:m2].astype(np.float32); k = q[..., 3:] / 255; I.append(q[..., :3] * k + np.array([105, 125, 95]) * (1 - k))
		x = np.hstack(I).astype(np.uint8); x = np.ascontiguousarray(x); cv2.putText(x, an, (4, 14), 0, .45, (255, 255, 255)); R.append(x)
	W = max(r.shape[1] for r in R); cv2.imwrite(ruta, np.vstack([np.pad(r, ((0, 0), (0, W - r.shape[1]), (0, 0))) for r in R]))

if __name__ == "__main__":
	sys.modules["hacer"] = sys.modules["__main__"]; import monstruos, tropas, oficios, costa, selva, farol, hundida, cielo, lunares, razas, hielo, solfuego, marselva, farolmar, vientoluna, protas, combate  # noqa: E401, F401
	q = sys.argv[1]; m, vi = hacer(q, sys.argv[2].split(",") if len(sys.argv) > 2 else None); 
	if q == "pescador":
		## Punta de la cana en cada cuadro, medida desde los pies y en altos del personaje.
		for an in m: m[an]["punta"] = [[round((x - .5) * ESCS[q], 3), round(.5 * ESCS[q] + .619 - (1 - y) * ESCS[q], 3)] for a_, x, y in oficios.PUNTAS if a_ == an]
	P_ = os.environ.get("RIG_PREVIA"); P_ or json.dump(m, open(f"{SAL}/lr_{q}.json", "w"), default=float); tira(vi, f"{SAL}/tira_{q}.png", 1 if P_ else 3)
