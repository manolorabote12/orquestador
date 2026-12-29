"""v23, La Ciudad Hundida: triton, Tomas el buzo, pez, cria de kraken, rape y La Reina de Nacar."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ACERO, ORO

class Tridente:
	def __init__(self): self.m, self.c, self.p = Pieza(3, (.10, .32, .34)), Pieza(5, ORO, True, 6), [Pieza(4, ORO, True, 6) for _ in range(3)]
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .98; self.m.poner([a, p, b], [.014, .014, .013]); f = uni(np.cross(d, X)); g = [b + f * .075 + d * .07, b + f * .055 + d * .015, b, b - f * .055 + d * .015, b - f * .075 + d * .07]; self.c.poner(g, [.011, .013, .016, .013, .011])
		for x, s, l in zip(self.p, (-1, 0, 1), (.2, .26, .2)): o = b + f * s * .075 + d * (.06 if s else 0); x.poner([o, o + d * l * .6, o + d * l * .72, o + d * l], [.011, .01, .021, .001], aplasta=.5)

def triton(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.1, -1.2, .1)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", .0, -.5, .1), .85)
	A["attack"] = acto(A, 25, [("Spine", Z, [(0, 0), (.3, -.55), (.42, -.5), (.54, .4), (.7, .35), (1.0, 0)]), ("Spine", X, [(0, 0), (.54, .24), (1.0, 0)]), ("RightArm", X, [(0, 0), (.3, .45), (.42, .5), (.54, -.95), (.68, -.9), (1.0, 0)]), ("RightForeArm", X, [(0, 0), (.3, -.45), (.54, .95), (.68, .85), (1.0, 0)]), ("LeftArm", X, [(0, 0), (.3, -.9), (.54, .1), (1.0, 0)])], .52)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.15)); return A

def ctx_triton(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; q0 = np.array([-.05, -.14, 1.0]); c["atras"] = min(.55, mz - .02) if an in ("idle", "walk") else .46; c["arma"] = q0 + np.array([0, .05 * k, 0])
	if an == "attack": w = curva([(0, 0), (.24, 1), (.74, 1), (1.0, 0)])(t); c["arma"] = q0 * (1 - w) + np.array([-.04, -1.0, .06]) * w
	elif an == "run": c["arma"] = (-.05, -.95, .3 + .06 * k)
	elif an == "death": q = min(1, t / .8); c["arma"] = q0 * (1 - q) + np.array([-.3, -1, .06]) * q

def buzo(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "17_08", 2, 8, .85)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.05, -.75, .15)
	for an, w in (("idle", .93), ("walk", .8)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", .0, -.4, .12), .85)
	A["attack"] = acto(A, 30, [("Spine", Z, [(0, 0), (.38, -.6), (.54, -.55), (.7, .55), (.86, .45), (1.2, 0)]), ("Spine", X, [(0, 0), (.42, -.22), (.7, .4), (.86, .35), (1.2, 0)]), ("RightArm", X, [(0, 0), (.38, -2.1), (.54, -2.2), (.7, -.7), (.86, -.65), (1.2, 0)]), ("RightForeArm", X, [(0, 0), (.38, -.35), (.7, .5), (1.2, 0)]), ("LeftArm", X, [(0, 0), (.38, -.7), (.7, .25), (1.2, 0)])], .66)
	A["cast"] = acto(A, 32, [("RightArm", X, [(0, 0), (.4, -2.6), (.66, -2.6), (.8, -.5), (1.3, 0)]), ("LeftArm", X, [(0, 0), (.4, -2.3), (.66, -2.3), (.8, -.6), (1.3, 0)]), ("Spine", X, [(0, 0), (.42, -.32), (.8, .5), (1.0, .4), (1.3, 0)]), ("LeftUpLeg", X, [(0, 0), (.5, -.7), (.78, -.35), (1.3, 0)])], .78); A["cast"][2]["k"] = curva([(0, 0), (.4, 1), (.7, 1), (1.3, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.05, -1.0)); return A

def ctx_buzo(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; q0 = np.array([-.12, .5, .85]); c["atras"] = .22; c["arma"] = q0 + np.array([0, .05 * k, 0])
	if an == "attack": w = curva([(0, 0), (.3, 1), (.9, 1), (1.2, 0)])(t); g = curva([(0, -.6), (.38, -.9), (.54, -.8), (.7, 1.75), (.86, 1.85), (1.2, 1.4)])(t); c["arma"] = q0 * (1 - w) + np.array([-.06, -math.sin(g), math.cos(g)]) * w
	elif an == "cast": w = curva([(0, 0), (.4, 1), (.66, 1), (.8, 0)])(t); f = curva([(0, 0), (.66, 0), (.8, 1), (1.05, 1), (1.3, 0)])(t); c["arma"] = q0 * max(0, 1 - w - f) + np.array([-.05, .35, .95]) * w + np.array([-.05, -.75, -.7]) * f
	elif an == "death": q = min(1, t / .8); c["arma"] = q0 * (1 - q) + np.array([-.4, -1, .05]) * q

class LuzRape:
	"""La bolita de luz que cuelga delante de la cara."""
	def __init__(self): self.v, self.l = Pieza(6, (.05, .04, .05)), Pieza(7, (1, .8, .2), False, 12); self.l.o.data.materials[0] = H.brillo((1.0, .72, .12), 1.6)
	def poner(self, ctx):
		h = ctx["cab"]; s = .03 * math.sin(ctx["t"] * 5); e = h + np.array([0, -.36, -.0 + s]); self.v.poner([h + np.array([0, .02, .02]), h + np.array([0, .0, .13]), h + np.array([0, -.07, .2]), h + np.array([0, -.17, .22]), h + np.array([0, -.28, .17]), e], [.022, .02, .017, .015, .012, .01]); z = np.array([0, 0, 1.0]); r = .05; self.l.poner([e - z * r * 1.02, e - z * r * .85, e - z * r * .5, e, e + z * r * .5, e + z * r * .85, e + z * r * 1.02], [r * .1, r * .55, r * .87, r, r * .87, r * .55, r * .1])
def tinte(k, g, sat, tono):
	"""Como aclara, pero girando el color: la piel del triton sale marron del modelo y aqui vuelve a ser de mar."""
	def f(ob):
		M.aclara(k, g, sat)(ob)
		for m in ob.data.materials:
			for n in m.node_tree.nodes:
				if n.type == "HUE_SAT": n.inputs["Hue"].default_value = tono
	return f
def ctx_rape(c, an, t, u, P, mano, ant, mz): c["cab"] = P[H.ID["Head"]]

GARRAS = [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)]
H.MON.update(triton=triton, buzo=buzo,
	pez=lambda J: M.monta(J, M.andar(J, "120_13", 2.9, 6.4, 1.15, .7, 1.6), M.golpe(J, "120_02", GARRAS, .5), 1.2),
	pulpo=lambda J: M.monta(J, M.andar(J, "137_42", 2, 8, .85, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .8),
	rape=lambda J: M.monta(J, M.andar(J, "120_22", 3, 9.5, .9, .9, 1.9), M.golpe(J, "120_02", GARRAS, .5), 1.0),
	jefe_hundida=lambda J: M.monta(J, M.andar(J, "137_29", 2, 4.4, .75, .9, 1.7), M.golpe(J, "120_02", GARRAS, .5), .75))
H.HERRAMIENTA.update(triton=Tridente, buzo=M.Ancla, rape=LuzRape)
H.CTX.update(triton=ctx_triton, buzo=ctx_buzo, rape=ctx_rape)
H.ALTOS.update(triton=208, buzo=205, pez=182, pulpo=205, rape=190, jefe_hundida=240)
H.ESCS.update(triton=3.0, buzo=3.0, pez=2.7, pulpo=2.7, rape=2.9, jefe_hundida=2.9)
H.BRILLO.update(triton=tinte(1.3, .84, 1.05, .93), buzo=M.aclara(1.35, .85), pez=M.aclara(1.35, .85), pulpo=M.aclara(1.5, .82, .85), rape=M.aclara(2.1, .76), jefe_hundida=M.aclara(1.45, .84))
