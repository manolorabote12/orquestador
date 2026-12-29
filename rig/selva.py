"""v20, Selva Dormida: cerbatanero, centinela, sonambulo, flor carnicera, mono y el Jardinero."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ACERO, MADERA, ORO

## ------------------------------------------------------------- cerbatanero
class Cerbatana:
	"""Cana larga con anillas de cuerda, boquilla y plumas."""
	def __init__(self): self.m, self.b = Pieza(3, (.42, .3, .12), False, 9), Pieza(3, MADERA, False, 9); self.r = [Pieza(2, H.CUERDA, False, 9) for _ in range(3)]; self.p = [Pieza(3, (.1, .4, .2), False, 4) for _ in range(2)]
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; L = .88; b = a + d * L; self.m.poner([a, (a + b) / 2, b], [.014, .013, .013]); self.b.poner([a - d * .025, a, a + d * .02], [.021, .019, .016])
		for k, x in enumerate(self.r): q = a + d * L * (.3 + .28 * k); x.poner([q - d * .016, q + d * .016], [.0185, .0185])
		f = uni(np.cross(d, X))
		for k, x in enumerate(self.p): q = b - d * .06; w = np.array([.02 * (1 if k else -1), 0, -.02]) - f * 0; x.poner([q, q + w + np.array([0, 0, -.05]), q + w * 1.6 + np.array([0, 0, -.12])], [.006, .016, .002], aplasta=.3)

def cerbatanero(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.1, -1.1, .1)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", -.05, -.5, .1), .8)
	k = lambda v: [(0, 0), (.28, v), (.72, v), (1.1, 0)]  # noqa: E731
	A["attack"] = acto(A, 27, [("RightArm", X, k(-.75)), ("RightForeArm", X, k(-1.0)), ("RightArm", Y, k(.25)), ("LeftArm", X, k(-1.15)), ("LeftForeArm", X, k(-.85)), ("Spine", X, [(0, 0), (.28, -.12), (.44, -.16), (.52, .14), (.7, .05), (1.1, 0)]), ("Neck", X, [(0, 0), (.3, .06), (.44, -.1), (.52, .2), (1.1, 0)])], .5)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.1)); return A

def ctx_cerbatanero(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; quieto = np.array([-.04, -.3, 1.0]); c["atras"] = .42; c["arma"] = quieto + np.array([0, .05 * k, 0])
	if an == "attack":
		w = curva([(0, 0), (.26, 1), (.74, 1), (1.1, 0)])(t); c["arma"] = quieto * (1 - w) + np.array([-.02, -1.0, .03]) * w
		boca = P[H.ID["Head"]] + np.array([0, -.075, .035]); c["atras"] = .42 * (1 - w) + .1 * w; m0 = c["mano"]; b0 = boca - uni(c["arma"]) * -.1; c["mano"] = lambda L: m0(L) * (1 - w) + b0 * w if L == "Right" else m0(L)
	elif an == "run": c["arma"] = (-.05, -.95, .4 + .06 * k)
	elif an == "death": q = min(1, t / .8); c["arma"] = quieto * (1 - q) + np.array([-.3, -1, .06]) * q

## ------------------------------------------------------------- el centinela: guja de jade
class Guja:
	def __init__(self): self.m, self.o, self.h, self.b, self.t = Pieza(3, (.1, .05, .03)), Pieza(3, ORO, True, 8), Pieza(8, ACERO, True, 4), Pieza(8, ORO, True, 4), Pieza(3, ORO, True, 6); self.h.o.data.materials[0] = H.brillo((.12, .62, .36), .35)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .92; f = np.array([0., -1, 0]) if ctx["anim"] != "attack" else np.array([0., -.6, -.8]); f = f - d * (f @ d); f = uni(f if np.linalg.norm(f) > .15 else np.cross(d, X)); self.m.poner([a, p, b], [.013, .013, .013]); self.o.poner([b - d * .03, b, b + d * .03], [.02, .03, .018]); self.t.poner([a - d * .05, a - d * .02, a], [.002, .02, .014])
		u = np.linspace(0, 1, 8); L = [b + d * (.02 + .4 * x) + f * (.05 * math.sin(x * 2.6) - .09 * x * x) for x in u]; self.h.poner(L, [.03 + .028 * math.sin(min(1, x * 1.5) * 1.6) * (1 - x ** 3) - .028 * x ** 4 for x in u], lado=np.cross(d, f), aplasta=.16); self.b.poner([q - f * .034 * (1 - x) for q, x in zip(L, u)], [.012 * (1 - x) + .001 for x in u], lado=np.cross(d, f), aplasta=.8)

def centinela(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "17_08", 2, 8, 1.0)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.15, -1.2, .12)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", .0, -.45, .1), .85)
	A["attack"] = acto(A, 27, [("Spine", Z, [(0, 0), (.3, -.75), (.44, -.7), (.62, .7), (.76, .6), (1.1, 0)]), ("Spine", X, [(0, 0), (.32, -.12), (.6, .28), (1.1, 0)]), ("RightArm", X, [(0, 0), (.3, -1.1), (.46, -1.2), (.62, -.55), (1.1, 0)]), ("RightForeArm", X, [(0, 0), (.3, .1), (.5, .7), (.75, .75), (1.1, 0)]), ("LeftArm", X, [(0, 0), (.3, -1.0), (.6, -.4), (1.1, 0)]), ("LeftForeArm", X, [(0, 0), (.3, -.5), (1.1, 0)]), ("LeftUpLeg", X, [(0, 0), (.4, -.25), (.6, -.45), (1.1, 0)]), ("RightUpLeg", X, [(0, 0), (.6, .2), (1.1, 0)])], .54)
	A["cast"] = acto(A, 30, [("RightArm", X, [(0, 0), (.35, -2.2), (.62, -2.2), (.76, -.6), (1.2, 0)]), ("RightForeArm", X, [(0, 0), (.35, .7), (.76, .5), (1.2, 0)]), ("LeftArm", X, [(0, 0), (.35, -1.9), (.62, -1.9), (.76, -.6), (1.2, 0)]), ("Spine", X, [(0, 0), (.4, -.28), (.76, .4), (1.2, 0)]), ("Neck", X, [(0, 0), (.4, -.2), (1.2, 0)])], .72); A["cast"][2]["k"] = curva([(0, 0), (.35, 1), (.7, 1), (1.2, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.15)); return A

def ctx_centinela(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; q0 = np.array([-.04, -.12, 1.0]); c["atras"] = min(.5, mz - .02) if an in ("idle", "walk") else .42; c["arma"] = q0 + np.array([0, .05 * k, 0])
	if an == "attack":
		w = curva([(0, 0), (.3, 1), (.8, 1), (1.1, 0)])(t); g = curva([(0, -.3), (.34, -.5), (.46, -.3), (.62, 1.7), (.8, 1.9), (1.1, 1.6)])(t); c["arma"] = q0 * (1 - w) + np.array([-.25 * math.sin(g), -math.sin(g) if g > 0 else .5, max(-.12, math.cos(g))]) * w
	elif an == "cast": w = curva([(0, 0), (.35, 1), (.62, 1), (.76, 0)])(t); f = curva([(0, 0), (.62, 0), (.76, 1), (1.0, 1), (1.2, 0)])(t); c["arma"] = q0 * max(0, 1 - w - f) + np.array([-.05, .5, .9]) * w + np.array([-.05, -1, -.12]) * f
	elif an == "run": c["arma"] = (-.05, -.95, .35 + .06 * k)
	elif an == "death": q = min(1, t / .8); c["arma"] = q0 * (1 - q) + np.array([-.3, -1, .06]) * q

## ------------------------------------------------------------- monstruos
H.MON.update(cerbatanero=cerbatanero, centinela=centinela,
	sonambulo=lambda J: M.monta(J, M.andar(J, "120_22", 3, 9.5, .85, .9, 2.0), M.golpe(J, "120_02", [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)], .5), 1.0),
	florcarne=lambda J: M.monta(J, M.andar(J, "137_42", 2, 8, .85, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .85),
	mono=lambda J: M.monta(J, M.andar(J, "120_13", 2.9, 6.4, 1.25, .6, 1.4), M.golpe(J, "02_07", M.TAJO, .8), 1.3),
	jefe_selva=lambda J: M.monta(J, M.andar(J, "137_12", 3, 8.5, .8, 1.0, 2.0), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .75))
H.HERRAMIENTA.update(cerbatanero=Cerbatana, centinela=Guja)
H.CTX.update(cerbatanero=ctx_cerbatanero, centinela=ctx_centinela)
H.ALTOS.update(cerbatanero=205, centinela=210, sonambulo=178, florcarne=200, mono=185, jefe_selva=240)
H.ESCS.update(cerbatanero=3.0, centinela=3.1, sonambulo=2.7, florcarne=2.7, mono=2.8, jefe_selva=2.9)
H.BRILLO.update(cerbatanero=M.aclara(1.25, .88, .72), centinela=M.aclara(1.25, .88, .74), sonambulo=M.aclara(1.3, .88), florcarne=M.aclara(1.3, .86), mono=M.aclara(1.75, .8), jefe_selva=M.aclara(1.3, .86))
