"""v25, Dentro de la Luna: lunar, Vera, eco, coloso, mirona y La Roja."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ACERO, ORO

PLATA, NEGRO = (.75, .78, .86), (.05, .05, .07)
def creciente(p, d, f, r, ab, g):
	"""Media luna con el centro en p, abierta hacia -f."""
	return [p + (f * math.sin(a) - d * math.cos(a)) * r for a in np.linspace(-ab, ab, 11)], [g * math.cos(k * math.pi / 2) + .002 for k in np.linspace(-1, 1, 11)]

class Media:
	"""Asta negra con una media luna de cristal rojo."""
	R, L, COL, BR = .14, .92, (.75, .03, .06), (1.0, .08, .1)
	def __init__(self): self.m, self.h = Pieza(3, NEGRO), Pieza(11, self.COL, True, 8); self.h.o.data.materials[0] = H.brillo(self.BR, .3)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * self.L; f = uni(np.cross(X, d)); self.m.poner([a, p, b], [.013, .015, .013]); q, r = creciente(b + d * self.R * .97, d, f, self.R, 2.15, self.R * .24); self.h.poner(q, r, lado=(1, 0, 0), aplasta=.35)
class Guadana(Media): R, L, COL, BR = .25, .95, (.8, .02, .05), (1.0, .05, .08)

class Hoja:
	COL, PU = PLATA, ORO
	def __init__(self): self.e, self.g, self.p = Pieza(4, self.COL, True, 6), Pieza(3, self.PU, True, 6), Pieza(2, NEGRO)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, X)); self.p.poner([p - d * .07, p + d * .05], [.013, .013]); b = p + d * .06; self.g.poner([b - f * .075, b, b + f * .075], [.011, .015, .011]); self.e.poner([b, b + d * .1, b + d * .52, b + d * .64], [.03, .032, .026, .001], lado=(1, 0, 0), aplasta=.28)
class HojaRota(Hoja): COL, PU = (.10, .10, .13), (.2, .2, .24)

TAJO_V = [("Spine", Z, [(0, 0), (.3, -.6), (.42, -.55), (.56, .55), (.74, .45), (1.05, 0)]), ("Spine", X, [(0, 0), (.32, -.16), (.56, .28), (.74, .22), (1.05, 0)]), ("RightArm", X, [(0, 0), (.3, -2.0), (.42, -2.1), (.56, -.7), (.74, -.6), (1.05, 0)]), ("RightForeArm", X, [(0, 0), (.3, -.3), (.56, .6), (.74, .5), (1.05, 0)]), ("LeftArm", X, [(0, 0), (.3, -.7), (.56, .3), (1.05, 0)]), ("LeftUpLeg", X, [(0, 0), (.4, -.25), (.56, -.45), (1.05, 0)])]
def lunar(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.1, -1.2, .1)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", .0, -.5, .1), .85); A["attack"] = acto(A, 26, TAJO_V, .54)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.15)); return A
def vera(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.1, -1.0, .15)
	for an, w in (("idle", .93), ("walk", .8)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", .0, -.45, .12), .85); A["attack"] = acto(A, 26, TAJO_V, .54)
	A["cast"] = acto(A, 30, [("RightArm", X, [(0, 0), (.35, -2.6), (.7, -2.7), (.85, -.7), (1.2, 0)]), ("RightForeArm", X, [(0, 0), (.35, .5), (.85, .6), (1.2, 0)]), ("LeftArm", Z, [(0, 0), (.35, .5), (.7, .55), (1.2, 0)]), ("Spine", X, [(0, 0), (.4, -.28), (.7, -.3), (.85, .3), (1.2, 0)])], .8); A["cast"][2]["k"] = curva([(0, 0), (.35, 1), (.75, 1), (1.2, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.0)); return A
def ctx_corte(q0, atras):
	q0 = np.array(q0, float)
	def f(c, an, t, u, P, mano, ant, mz):
		k = c["osc"]; c["atras"] = min(atras, mz - .02) if an in ("idle", "walk") else atras; c["arma"] = q0 + np.array([0, .05 * k, 0])
		if an == "attack": w = curva([(0, 0), (.25, 1), (.78, 1), (1.05, 0)])(t); g = curva([(0, -.6), (.3, -1.0), (.42, -.9), (.56, 1.75), (.74, 1.85), (1.05, 1.4)])(t); c["arma"] = q0 * (1 - w) + np.array([-.06, -math.sin(g), math.cos(g)]) * w
		elif an == "cast": w = curva([(0, 0), (.35, 1), (.7, 1), (.85, 0)])(t); z = curva([(0, 0), (.7, 0), (.85, 1), (1.0, 1), (1.2, 0)])(t); c["arma"] = q0 * max(0, 1 - w - z) + np.array([-.02, .02, 1.0]) * w + np.array([-.05, -1.0, .1]) * z
		elif an == "run": c["arma"] = (-.05, -.9, .35 + .06 * k)
		elif an == "death": q = min(1, t / .8); c["arma"] = q0 * (1 - q) + np.array([-.3, -1, .06]) * q
	return f

GARRAS = [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)]
H.MON.update(lunar=lunar, vera=vera,
	eco=lambda J: M.monta(J, M.andar(J, "105_33", 3, 6.8, .9, .9, 1.9), M.golpe(J, "02_07", M.TAJO, .7), 1.0),
	coloso=lambda J: M.monta(J, M.andar(J, "137_42", 2, 8, .8, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .7),
	mirona=lambda J: M.monta(J, M.andar(J, "120_22", 3, 9.5, .8, .8, 1.9), M.golpe(J, "120_02", GARRAS, .5), .9),
	jefe_luna=lambda J: M.monta(J, M.andar(J, "137_12", 3, 8.5, .75, 1.0, 2.0), M.golpe(J, "02_07", M.TAJO, .8), .7))
H.HERRAMIENTA.update(lunar=Media, vera=Hoja, eco=HojaRota, jefe_luna=Guadana)
H.CTX.update(lunar=ctx_corte((-.05, -.14, 1.0), .46), vera=ctx_corte((-.08, -1.0, .5), .05), eco=M.ctx_arma((-.1, -.6, .8), .05), jefe_luna=M.ctx_arma((-.1, -.3, 1), .5))
H.ALTOS.update(lunar=200, vera=205, eco=192, coloso=215, mirona=212, jefe_luna=250)
H.ESCS.update(lunar=2.8, vera=2.8, eco=2.7, coloso=2.7, mirona=2.8, jefe_luna=3.2)
H.BRILLO.update(lunar=M.aclara(1.35, .85), vera=M.aclara(1.5, .92), eco=M.aclara(2.0, .8), coloso=M.varios(M.aclara(1.6, .9), M.grietas((1.0, .1, .06), 1.6)), mirona=M.aclara(.62, .55), jefe_luna=M.aclara(1.25, .95))
