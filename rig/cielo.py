"""v24, Las Islas del Cielo: halconero, Zefira, corvo, nimbo, arpia y El Senor del Trueno."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ORO

class Halcon:
	"""Posado en el puno izquierdo; al lanzarlo desaparece y vuelve al acabar."""
	def __init__(self): self.c, self.h, self.p, self.t = Pieza(6, (.30, .2, .12), False, 10), Pieza(4, (.16, .11, .08), False, 10), Pieza(3, ORO, False, 6), Pieza(3, (.16, .11, .08), False, 6)
	def poner(self, ctx):
		p = ctx["mano"]("Left"); s = .006 * math.sin(ctx["t"] * 3); o = p + np.array([0, -.01, .045 + s]); si = ctx.get("ave", True); [x.ver(si) for x in (self.c, self.h, self.p, self.t)]; k = 1.45
		self.c.poner([o, o + np.array([0, .004, .03]) * k, o + np.array([0, .0, .07]) * k, o + np.array([0, -.006, .105]) * k, o + np.array([0, -.012, .13]) * k, o + np.array([0, -.014, .14]) * k], [.012 * k, .034 * k, .042 * k, .034 * k, .02 * k, .012 * k])
		q = o + np.array([0, -.018, .148]) * k; self.h.poner([q - np.array([0, 0, .02]) * k, q, q + np.array([0, -.004, .015]) * k, q + np.array([0, -.004, .026]) * k], [.018 * k, .025 * k, .021 * k, .003]); self.p.poner([q + np.array([0, -.02, .0]) * k, q + np.array([0, -.036, -.005]) * k, q + np.array([0, -.04, -.016]) * k], [.009 * k, .006 * k, .001]); self.t.poner([o + np.array([0, .02, .02]) * k, o + np.array([0, .05, -.03]) * k, o + np.array([0, .07, -.075]) * k], [.018 * k, .02 * k, .016 * k], lado=(1, 0, 0), aplasta=.3)

def halconero(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Left", -.55, -1.35, .05)
	for an, w in (("idle", .93), ("walk", .9)): T.pose(A, an, "Left", q, w)
	T.pose(A, "idle", "Right", T.brazo(m, "Right", .0, -.45, .1), .85)
	A["attack"] = acto(A, 28, [("LeftArm", X, [(0, 0), (.3, .7), (.42, .7), (.56, -1.35), (.8, -1.2), (1.15, 0)]), ("LeftForeArm", X, [(0, 0), (.3, -.3), (.56, 1.1), (.8, 1.0), (1.15, 0)]), ("Spine", Z, [(0, 0), (.32, .45), (.56, -.45), (.8, -.35), (1.15, 0)]), ("Spine", X, [(0, 0), (.36, .12), (.56, -.15), (1.15, 0)]), ("Neck", X, [(0, 0), (.56, -.25), (.8, -.25), (1.15, 0)])], .54)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, izq=(-.55, -1.35)); return A
def ctx_halconero(c, an, t, u, P, mano, ant, mz): c["ave"] = not (an == "attack" and .56 < t < 1.02) and not (an == "death" and t > .2)

class Abanico:
	"""Abanico de guerra dorado y blanco, uno en cada mano."""
	def __init__(self): self.v = {L: [Pieza(3, (.85, .88, .92) if k % 2 else ORO, bool(k % 2 == 0), 5) for k in range(7)] for L in ("Right", "Left")}
	def poner(self, ctx):
		for L, sg in (("Right", 1), ("Left", 1)):
			p = ctx["mano"](L); d = uni(ctx["ab"][L]); w = uni(np.cross(d, X)); ab = ctx.get("abre", 1.0)
			for k, x in enumerate(self.v[L]): a = (k - 3) * .27 * ab; e = d * math.cos(a) + w * math.sin(a); x.poner([p + e * .02, p + e * .15, p + e * .29], [.006, .02, .034], lado=(1, 0, 0), aplasta=.16)

def zefira(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .92), ("walk", .65)): T.pose(A, an, "Right", T.brazo(m, "Right", -.1, -1.0, .2), w); T.pose(A, an, "Left", T.brazo(m, "Left", -.1, -.8, .2), w)
	A["attack"] = acto(A, 26, [("Spine", Z, [(0, 0), (.28, -.7), (.42, -.65), (.56, .75), (.72, .65), (1.05, 0)]), ("Spine", X, [(0, 0), (.3, -.15), (.56, .2), (1.05, 0)]), ("RightArm", X, [(0, 0), (.28, -.9), (.42, -.95), (.56, -.75), (.72, -.6), (1.05, 0)]), ("RightForeArm", X, [(0, 0), (.28, -.2), (.56, .85), (1.05, 0)]), ("LeftArm", X, [(0, 0), (.3, -.6), (.56, .35), (1.05, 0)]), ("LeftUpLeg", X, [(0, 0), (.4, -.2), (.56, -.4), (1.05, 0)])], .52)
	A["cast"] = acto(A, 30, [("RightArm", X, [(0, 0), (.35, -2.5), (.66, -2.6), (.8, -.7), (1.2, 0)]), ("LeftArm", X, [(0, 0), (.35, -2.5), (.66, -2.6), (.8, -.7), (1.2, 0)]), ("RightForeArm", X, [(0, 0), (.35, .7), (.8, .8), (1.2, 0)]), ("LeftForeArm", X, [(0, 0), (.35, .6), (.8, .7), (1.2, 0)]), ("Spine", X, [(0, 0), (.4, -.3), (.8, .35), (1.2, 0)])], .76); A["cast"][2]["k"] = curva([(0, 0), (.35, 1), (.7, 1), (1.2, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.0), izq=(-.1, -.9)); return A
def ctx_zefira(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; q = np.array([-.1, -.75, .65 + .06 * k]); w = np.array([.1, -.7, .6 - .06 * k])
	if an == "attack": g = curva([(0, 0), (.28, -1.0), (.42, -.9), (.56, 1.2), (.75, 1.0), (1.05, 0)])(t); q = np.array([-.2 * math.sin(g), -math.cos(g * .6), .55 - .6 * max(0, g)])
	elif an == "cast": f = curva([(0, 0), (.35, 1), (.66, 1), (.8, 0)])(t); q = q * (1 - f) + np.array([-.25, .1, 1]) * f; w = w * (1 - f) + np.array([.25, .1, 1]) * f
	elif an == "run": q, w = np.array([-.3, .7, .3]), np.array([.3, .7, .3])
	elif an == "death": c["abre"] = max(.2, 1 - t)
	c["ab"] = {"Right": q, "Left": w}

class LanzaRayo:
	def __init__(self): self.m = Pieza(9, (.6, .85, 1.0), False, 6); self.m.o.data.materials[0] = H.brillo((.35, .7, 1.0), 2.2)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; f = uni(np.cross(d, X)); s = [0, .03, -.03, .035, -.02, .03, -.035, .02, 0]; self.m.poner([a + d * (1.15 * k / 8) + f * s[k] * (1 + .3 * math.sin(ctx["t"] * 30 + k)) for k in range(9)], [.004, .018, .022, .024, .026, .026, .024, .02, .002])

GARRAS = [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)]
H.MON.update(halconero=halconero, zefira=zefira,
	corvo=lambda J: M.monta(J, M.andar(J, "120_13", 2.9, 6.4, 1.1, .6, 1.5), M.golpe(J, "120_02", GARRAS, .5), 1.2),
	nimbo=lambda J: M.monta(J, M.andar(J, "137_42", 2, 8, .85, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .8),
	arpia=lambda J: M.monta(J, M.andar(J, "120_22", 3, 9.5, 1.0, .8, 1.9), M.golpe(J, "120_02", GARRAS, .5), 1.1),
	jefe_cielo=lambda J: M.monta(J, M.andar(J, "137_12", 3, 8.5, .8, 1.0, 2.0), M.golpe(J, "02_07", M.TAJO, .8), .75))
H.HERRAMIENTA.update(halconero=Halcon, zefira=Abanico, jefe_cielo=LanzaRayo)
H.CTX.update(halconero=ctx_halconero, zefira=ctx_zefira, jefe_cielo=M.ctx_arma((-.1, -.35, 1), .5))
H.ALTOS.update(halconero=205, zefira=208, corvo=182, nimbo=205, arpia=198, jefe_cielo=240)
H.ESCS.update(halconero=2.8, zefira=2.9, corvo=2.7, nimbo=2.7, arpia=2.9, jefe_cielo=3.1)
H.BRILLO.update(halconero=M.aclara(1.2, .9, .82), zefira=M.aclara(.92, .95, .8), corvo=M.aclara(1.9, .78), nimbo=M.varios(M.aclara(1.8, .8), M.grietas((.2, .5, 1.0), 2.0)), arpia=M.aclara(1.9, .78), jefe_cielo=M.aclara(1.2, .9))
