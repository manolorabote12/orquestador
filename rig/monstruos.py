"""Monstruos con forma humana: capturas de zombi, gorila, dinosaurio y caidas reales, con armas propias."""
import math
import numpy as np
import hacer as H
import rig
from hacer import Pieza, uni, clip, ciclo, orto, doblar, curva, ID, FPS, ACERO, MADERA, ORO, brillo

def andar(J, c, a, b, vel=1.0, pmin=.7, pmax=1.7): g, r, av = ciclo(J, c, a, b, pmin, pmax, vel); return g, r * [0, 0, 1], {"bucle": True, "zancada": av}

def golpe(J, c, m, t): g, r = clip(J, c, 0, 0, tiempos=m); return g, r * [0, 0, 1], {"golpe": int(t * FPS)}

def caida(J, vel=1.15): g, r = clip(J, "90_18", 0, 0, tiempos=[(0, .42), (.62 / vel, 1.08), (.8 / vel, 1.28), (1.25 / vel, 2.0)]); r[:, 1] *= .75; return g, r, {"avance": True, "tumba": True}

def herido(A):
	G, r, _ = A["walk"]; g = np.repeat(G[:1], 10, 0).copy()
	for i in range(10):
		k = math.sin(min(1, i / 2.5) * math.pi / 2) * (1 - max(0, (i - 3) / 6) ** 1.4)
		doblar(g[i], "Spine", (1, 0, 0), -.5 * k); doblar(g[i], "Spine", (0, 0, 1), .35 * k); doblar(g[i], "Neck", (1, 0, 0), -.3 * k); doblar(g[i], "LeftArm", (1, 0, 0), -.7 * k); doblar(g[i], "RightArm", (1, 0, 0), -.5 * k)
	return g, np.zeros((10, 3)), {}

def monta(J, andares, ataque, vel=1.15):
	A = {"walk": andares, "attack": ataque}; A["hurt"] = herido(A); A["death"] = caida(J, vel); return A

GOLPE_GORILA = [(0, 5.5), (.42, 5.88), (.62, 5.99), (.8, 6.33), (1.0, 6.5), (1.35, 6.95)]
TAJO = [(0, 2.45), (.42, 2.9), (.6, 3.05), (.74, 3.42), (.88, 3.68), (1.25, 3.95)]

def sombra(J):
	A = monta(J, andar(J, "120_13", 2.9, 6.4, 1.25, .6, 1.4), golpe(J, "120_02", [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)], .5), 1.35); return A
def ahogado(J): return monta(J, andar(J, "120_22", 3, 9.5, .95, .9, 2.0), golpe(J, "02_07", TAJO, .8))
def golem(J): return monta(J, andar(J, "137_42", 2, 8, .72, 1.1, 1.9), golpe(J, "120_02", GOLPE_GORILA, .8), .85)
def bruto(J): return monta(J, andar(J, "17_08", 2, 8, .92, .9, 1.8), golpe(J, "02_07", TAJO, .8), .9)
def cienaga(J): return monta(J, andar(J, "137_12", 3, 8.5, .8, 1.0, 2.0), golpe(J, "120_02", GOLPE_GORILA, .8), .8)
def ruinas(J): return monta(J, andar(J, "105_33", 3, 6.8, .8, 1.0, 1.9), golpe(J, "02_07", TAJO, .8), .8)

def espectro(J):
	"""Flota: piernas quietas y juntas bajo la tunica, brazos que buscan."""
	g, r, _ = ciclo(J, "54_10", 6, 13, 1.4, 2.4, .7, 10); b, _ = clip(J, "104_03", 2.0, 2.1); n = len(g)
	for i in range(n):
		w = 2 * math.pi * i / n
		for k in ("LeftShoulder", "RightShoulder", "LeftArm", "RightArm", "LeftForeArm", "RightForeArm", "LeftHand", "RightHand"): g[i, ID[k]] = orto(g[i, ID[k]] * .25 + b[0, ID[k]] * .75)
		doblar(g[i], "LeftArm", (1, 0, 0), .25 + .12 * math.sin(w)); doblar(g[i], "RightArm", (1, 0, 0), .5 + .1 * math.sin(w + 1)); doblar(g[i], "LowerBack", (1, 0, 0), .22)
		for k in ("LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"): g[i, ID[k]] = np.eye(3)
	A = {"walk": (g, np.zeros((n, 3)), {"bucle": True, "zancada": .9, "flota": .06})}; q = golpe(J, "02_07", TAJO, .8)
	for G in (q[0],):
		for k in ("LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"): G[:, ID[k]] = np.eye(3)
	q[2]["flota"] = .06; A["attack"] = q; A["hurt"] = herido(A); d = np.repeat(g[:1], 24, 0).copy()
	for i in range(24): k = i / 23; doblar(d[i], "Spine", (1, 0, 0), -.7 * k); doblar(d[i], "LeftArm", (1, 0, 0), -1.4 * k); doblar(d[i], "RightArm", (1, 0, 0), -1.2 * k); doblar(d[i], "Neck", (1, 0, 0), -.5 * k)
	A["death"] = (d, np.zeros((24, 3)), {}); return A

def tunica(p, v, J, P, u, an):
	"""Bajos de la tunica: ondean hacia atras como humo en vez de acabar en dos pies."""
	k = np.clip((.52 - v[:, 2]) / .52, 0, 1); w = 2 * math.pi * u; q = p.copy(); q[:, 1] += k ** 1.7 * (.34 + .05 * math.sin(w)) + k * .05 * np.sin(w * 2 - k * 6); q[:, 0] += k * .045 * np.sin(w - k * 5); q[:, 2] += k ** 2 * .1 + .0 * k; s = 1 - .55 * k ** 1.5; q[:, 0] *= s
	if an == "death": q[:, 2] = q[:, 2] * (1 - .62 * u) ; q[:, 1] += .12 * u * np.sin(v[:, 2] * 9 + u * 6); q[:, 0] *= 1 + .5 * u
	return q

def melena(p, v, J, P, u, an): return p

class Ancla:
	def __init__(self): self.m, self.t, self.a, self.p, self.q = Pieza(3, ACERO, True), Pieza(2, ACERO, True), Pieza(11, ACERO, True), Pieza(3, ACERO, True, 4), Pieza(3, ACERO, True, 4)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .86; f = uni(np.cross(d, [1, 0, 0])); self.m.poner([a, (a + b) / 2, b], [.017, .02, .026]); self.t.poner([a + d * .07 - f * .11, a + d * .07 + f * .11], [.017, .017])
		pts = [b + f * (.21 * math.sin(x)) + d * (.03 - .16 * (1 - math.cos(x))) for x in np.linspace(-1.35, 1.35, 11)]; self.a.poner(pts, [.012] + [.024] * 9 + [.012], lado=(1, 0, 0))
		for pz, k, s in ((self.p, 0, -1), (self.q, 10, 1)): e = pts[k]; z = uni(-d * .8 + f * s * .5); pz.poner([e - z * .035, e + z * .01, e + z * .07], [.02, .042, .002], lado=(1, 0, 0), aplasta=.4)

class Maza:
	def __init__(self): self.m, self.c = Pieza(3, MADERA), Pieza(6, (.16, .15, .17), True, 10); self.p = [Pieza(2, (.55, .5, .42), False, 5) for _ in range(9)]
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .5; self.m.poner([a, p, b], [.02, .019, .024]); c = b + d * .13; self.c.poner([c - d * .14, c - d * .12, c - d * .05, c + d * .05, c + d * .12, c + d * .14], [.06, .088, .1, .1, .088, .05]); u = uni(np.cross(d, [1, 0, 0])); w = np.cross(d, u)
		for k, x in enumerate(self.p): t = 2 * math.pi * (k % 5) / 5 + (k // 5) * .6; q = u * math.cos(t) + w * math.sin(t); o = c + d * (.055 if k < 5 else -.06); x.poner([o + q * .085, o + q * .155], [.022, .001])

class Mandoble(H.Espada):
	def __init__(self): super().__init__(); self.h.o.data.materials[0] = brillo((.32, .5, .62), .16)
	def poner(self, ctx): super().poner(ctx); p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, (1, 0, 0))); b = p + d * .055; self.h.poner([b, b + d * .1, b + d * .62, b + d * .78], [.05, .046, .04, .002], lado=(1, 0, 0), aplasta=.24); self.g.poner([b - f * .14, b, b + f * .14], [.014, .024, .014])

def ctx_arma(quieta, atras, alza=.55):
	def f(c, an, t, u, P, mano, ant, mz):
		k = c["osc"]
		if an == "attack": c["arma"] = ant * .9 + np.array([-.05, -.2, alza])
		elif an == "death": k_ = min(1, t / .8); c["arma"] = np.array(quieta) * (1 - k_) + np.array([-.35, -1, .12]) * k_
		else: c["arma"] = np.array(quieta) + np.array([0, .06 * k, 0])
		c["atras"] = atras
	return f

def ctx_guadana(c, an, t, u, P, mano, ant, mz):
	if an == "death": c["mano"] = lambda L: mano(L) * [1, 1, 1 - .75 * u]
	c["atras"] = .42; c["arma"] = (-.05, -.3 - 2.2 * u * u, 1 - u * .9) if an == "death" else (-.05, -.3 + .05 * c["osc"], 1) if an != "attack" else ant * .9 + np.array([-.05, -.15, .6])

class GuadanaMuerte(H.Guadana):
	def poner(self, ctx): super().poner({**ctx, "anim": "x"})

def concavo(ob):
	"""Cuanto se hunde cada vertice respecto a sus vecinos, medido en reposo para que la lava no baile al moverse."""
	me = ob.data; v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); _, u = np.unique(np.round(v, 5), axis=0, return_inverse=True); u = u.ravel(); k = u.max() + 1; V = np.zeros((k, 3)); V[u] = v; e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get("vertices", e); e = u[e.reshape(-1, 2)]; e = e[e[:, 0] != e[:, 1]]
	def media(x): s = np.zeros_like(x); c = np.zeros(k); np.add.at(s, e[:, 0], x[e[:, 1]]); np.add.at(s, e[:, 1], x[e[:, 0]]); np.add.at(c, e.ravel(), 1); return s / np.maximum(c, 1).reshape((-1,) + (1,) * (x.ndim - 1))
	no = np.empty(len(v) * 3); me.vertices.foreach_get("normal", no); N = np.zeros((k, 3)); np.add.at(N, u, no.reshape(-1, 3)); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; S = V
	for _ in range(5): S = media(S)
	c = ((S - V) * N).sum(1); c = media(media(c)); return c[u]

def grietas(col, fuerza, desde=88, hasta=97):
	"""Lava en las grietas: emite donde la malla se hunde."""
	def f(ob):
		c = concavo(ob); a, b_ = np.percentile(c, [desde, hasta]); q = np.clip((c - a) / (b_ - a), 0, 1); at = ob.data.attributes.new("lava", "FLOAT", "POINT"); at.data.foreach_set("value", q.astype(np.float32))
		for m in ob.data.materials: n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == "BSDF_PRINCIPLED"); g = n.new("ShaderNodeAttribute"); g.attribute_name = "lava"; r = n.new("ShaderNodeMath"); r.operation = "MULTIPLY"; r.inputs[1].default_value = fuerza; l.new(g.outputs["Fac"], r.inputs[0]); l.new(r.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = (*col, 1)
	return f

def aclara(k, g=.8, sat=1.15):
	"""Los muy oscuros se pierden de noche: sube el color base."""
	def f(ob):
		for m in ob.data.materials:
			n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == "BSDF_PRINCIPLED"); c = b.inputs["Base Color"].links[0].from_socket; h = n.new("ShaderNodeHueSaturation"); h.inputs["Value"].default_value = k; h.inputs["Saturation"].default_value = sat; y = n.new("ShaderNodeGamma"); y.inputs[1].default_value = g; l.new(c, y.inputs[0]); l.new(y.outputs[0], h.inputs["Color"]); l.new(h.outputs[0], b.inputs["Base Color"])
	return f

def varios(*fs): return lambda ob: [f(ob) for f in fs]

def capa_morada(ob, v, W, J):
	"""La tela morada, por color: asi la capa no se lleva pegadas las botas ni la armadura."""
	c = rig.color(ob); k = (c[:, 0] > c[:, 1] * 1.35) & (c[:, 2] > c[:, 1] * 1.35) & (v[:, 1] > .02) & (v[:, 2] < .8); atras = v[:, 1] > np.interp(v[:, 2], [.1, .4, .7], [.085, .055, .06]); q = (k | (atras & (v[:, 2] > .13) & (v[:, 2] < .72) & (np.abs(v[:, 0]) < .2) & (v[:, 1] > np.interp(v[:, 2], [.1, .3, .7], [.1, .075, .09])))).astype(float)
	import mathutils; ix = np.flatnonzero(v[:, 1] > -.02); s = ix[::3]; kd = mathutils.kdtree.KDTree(len(s))
	for a, i in enumerate(s): kd.insert(v[i], a)
	kd.balance(); w = np.zeros(len(v)); w[ix] = [np.mean([q[s[b]] for _, b, _ in kd.find_n(v[i], 9)]) for i in ix]; return np.clip((w - .3) / .4, 0, 1) * np.clip((.8 - v[:, 2]) / .08, 0, 1)

H.BRILLO.update(golem=varios(aclara(1.3, .9), grietas((1, .22, .02), 5)), sombra=aclara(1.5, .85))
H.MON.update(sombra=sombra, ahogado=ahogado, golem=golem, bruto=bruto, espectro=espectro, jefe_cienaga=cienaga, jefe_ruinas=ruinas)
H.HERRAMIENTA.update(ahogado=Ancla, bruto=Maza, jefe_ruinas=Mandoble, espectro=GuadanaMuerte)
H.CTX.update(ahogado=ctx_arma((-.22, .75, .75), .2), bruto=ctx_arma((-.12, -.5, .85), .1), jefe_ruinas=ctx_arma((-.15, -1, -.28), 0), espectro=ctx_guadana)
H.DEFORMA.update(espectro=tunica); H.ALTOS.update(golem=190, bruto=190, jefe_cienaga=235, jefe_ruinas=235); H.ESCS.update(ahogado=2.7, bruto=2.8, jefe_ruinas=3.0, espectro=2.8, golem=2.8, jefe_cienaga=2.8, sombra=2.8)
H.CAPA.update(jefe_ruinas=capa_morada); H.CORONILLA.update(sombra=.93, bruto=.93, jefe_ruinas=.9)
