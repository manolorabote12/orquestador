"""v22, Los Mil Farolillos: farolero y Lumen (gente de papel), anima, portador, apagador y El Enterrador."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ACERO, MADERA, ORO

LUZ = (1.0, .36, .05)
def _bola(col=LUZ, f=1.0):
	p = Pieza(7, col, False, 12); p.o.data.materials[0] = H.brillo(col, f); return p
def _farol(p, c, r):
	z = np.array([0, 0, 1.0]); p.poner([c - z * r * 1.05, c - z * r * .95, c - z * r * .5, c, c + z * r * .5, c + z * r * .95, c + z * r * 1.05], [r * .3, r * .5, r * .9, r, r * .9, r * .5, r * .3])

class Pertiga:
	"""Asta con un farol encendido colgando de la punta."""
	def __init__(self): self.m, self.g, self.l, self.a, self.b = Pieza(3, (.12, .06, .04)), Pieza(3, ORO, True, 5), _bola(), Pieza(2, (.08, .05, .05), False, 12), Pieza(2, (.08, .05, .05), False, 12)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.0; self.m.poner([a, p, b], [.012, .012, .01]); q = b + np.array([0, -.06, .012]); self.g.poner([b - d * .02, b + np.array([0, -.03, .02]), q], [.008, .007, .005]); s = .02 * math.sin(ctx["t"] * 4); c = q + np.array([0, s, -.12]); _farol(self.l, c, .07); z = np.array([0, 0, 1.0]); self.a.poner([c + z * .072, c + z * .086], [.036, .03]); self.b.poner([c - z * .086, c - z * .072], [.026, .034])

def farolero(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.1, -1.1, .1)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", -.05, -.5, .1), .8)
	A["attack"] = acto(A, 25, [("Spine", Z, [(0, 0), (.26, -.4), (.4, -.4), (.54, .5), (.68, .45), (1.0, 0)]), ("Spine", X, [(0, 0), (.3, -.12), (.54, .24), (1.0, 0)]), ("RightArm", X, [(0, 0), (.3, -1.3), (.42, -1.35), (.54, -.55), (1.0, 0)]), ("RightForeArm", X, [(0, 0), (.3, .2), (.54, .75), (1.0, 0)]), ("LeftArm", X, [(0, 0), (.3, -.7), (.54, .2), (1.0, 0)])], .52)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.1)); return A

def ctx_farolero(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; q0 = np.array([-.04, -.18, 1.0]); c["atras"] = min(.5, mz - .02) if an in ("idle", "walk") else .4; c["arma"] = q0 + np.array([0, .04 * k, 0])
	if an == "attack": w = curva([(0, 0), (.28, 1), (.7, 1), (1.0, 0)])(t); g = curva([(0, -.2), (.3, -.4), (.42, -.35), (.54, 1.4), (.7, 1.5), (1.0, 1.2)])(t); c["arma"] = q0 * (1 - w) + np.array([-.05, -math.sin(g) if g > 0 else .4, max(.02, math.cos(g))]) * w
	elif an == "run": c["arma"] = (-.05, -.8, .7 + .06 * k)
	elif an == "death": q = min(1, t / .8); c["arma"] = q0 * (1 - q) + np.array([-.3, -1, .1]) * q

class Orbita:
	"""Tres farolillos que flotan alrededor de Lumen; al lanzar se juntan en la mano."""
	def __init__(self): self.f = [_bola((1.0, .38, .06), 1.0) for _ in range(3)]
	def poner(self, ctx):
		t = ctx["t"]; h = ctx["mano"]("Right"); l = ctx["mano"]("Left"); j = ctx.get("junta", 0); o = (h + l) / 2 + np.array([0, .12, .1])
		for k, x in enumerate(self.f):
			w = 2 * math.pi * (k / 3 + ctx.get("vuelta", 0)); c = o + np.array([.26 * math.cos(w), -.3 * math.sin(w), .16 + .05 * math.sin(w * 2)]); c = c * (1 - j) + (h + np.array([.03 * (k - 1), -.09, .05 * (k - 1)])) * j; _farol(x, c, .042)

def lumen(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0))
	T.pose(A, "idle", "Right", T.brazo(m, "Right", -.25, -.9, .2), .93); T.pose(A, "idle", "Left", T.brazo(m, "Left", -.3, -.8, .2), .93); T.pose(A, "walk", "Right", T.brazo(m, "Right", -.15, -.7, .1), .6); T.pose(A, "walk", "Left", T.brazo(m, "Left", -.1, -.6, .1), .6)
	s = lambda v, w: [(0, 0), (.28, v), (.4, v), (.5, w), (.68, w), (1.05, 0)]  # noqa: E731
	A["attack"] = acto(A, 26, [("RightArm", X, s(.35, -1.35)), ("RightForeArm", X, s(-.6, .75)), ("LeftArm", X, s(-.6, .2)), ("Spine", Z, s(-.35, .35)), ("Spine", X, s(-.1, .18)), ("Neck", Z, s(.25, -.25))], .48)
	A["cast"] = acto(A, 28, [("RightArm", X, [(0, 0), (.35, -2.2), (.75, -2.2), (1.15, 0)]), ("LeftArm", X, [(0, 0), (.35, -2.1), (.75, -2.1), (1.15, 0)]), ("RightForeArm", X, [(0, 0), (.35, .6), (.75, .6), (1.15, 0)]), ("LeftForeArm", X, [(0, 0), (.35, .5), (.75, .5), (1.15, 0)]), ("Spine", X, [(0, 0), (.35, -.22), (.75, -.18), (1.15, 0)]), ("Neck", X, [(0, 0), (.35, -.3), (.75, -.25), (1.15, 0)])], .45); A["cast"][2]["k"] = curva([(0, 0), (.35, 1), (.75, 1), (1.15, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, izq=(-.1, -.9), der=(-.1, -.9)); return A

def ctx_lumen(c, an, t, u, P, mano, ant, mz):
	c["vuelta"] = u / 3 if an in ("idle", "guard", "walk", "run") else t * .5; c["junta"] = curva([(0, 0), (.3, 1), (.46, 1), (.52, 0)])(t) if an == "attack" else 0

class Matacandelas:
	"""Vara larga con el cono de apagar velas."""
	def __init__(self): self.m, self.c, self.h = Pieza(3, (.07, .06, .07)), Pieza(4, (.3, .24, .12), True, 12), _bola((.35, .5, 1.0), .9)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.05; self.m.poner([a, p, b], [.012, .012, .012]); f = uni(np.array([0, -1.0, -.35])); c = b + f * .05; self.c.poner([c - f * .05, c, c + f * .08, c + f * .13], [.012, .022, .06, .085]); _farol(self.h, c + f * .1, .03)

class Pala:
	def __init__(self): self.m, self.h, self.g = Pieza(3, MADERA), Pieza(5, ACERO, True, 8), Pieza(2, MADERA)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .74; self.m.poner([a, p, b], [.018, .018, .018]); s = np.array([1.0, 0, 0]); self.g.poner([a - uni(np.cross(d, s)) * .06, a + uni(np.cross(d, s)) * .06], [.017, .017]); self.h.poner([b - d * .02, b + d * .04, b + d * .13, b + d * .23, b + d * .29], [.025, .075, .092, .075, .008], lado=(1, 0, 0), aplasta=.22)

GARRAS = [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)]
H.MON.update(farolero=farolero, lumen=lumen,
	anima=lambda J: M.monta(J, M.andar(J, "120_22", 3, 9.5, 1.0, .9, 1.9), M.golpe(J, "120_02", GARRAS, .5), 1.1),
	portador=lambda J: M.monta(J, M.andar(J, "17_08", 2, 8, .85, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .8),
	apagador=lambda J: M.monta(J, M.andar(J, "137_29", 2, 4.4, .75, .9, 1.7), M.golpe(J, "02_07", M.TAJO, .8), 1.0),
	jefe_farol=lambda J: M.monta(J, M.andar(J, "137_12", 3, 8.5, .8, 1.0, 2.0), M.golpe(J, "02_07", M.TAJO, .8), .75))
H.HERRAMIENTA.update(farolero=Pertiga, lumen=Orbita, apagador=Matacandelas, jefe_farol=Pala)
H.CTX.update(farolero=ctx_farolero, lumen=ctx_lumen, apagador=M.ctx_arma((-.05, -.25, 1), .5), jefe_farol=M.ctx_arma((-.15, .55, .85), .2))
H.ALTOS.update(farolero=205, lumen=208, anima=178, portador=205, apagador=200, jefe_farol=240)
H.ESCS.update(farolero=3.0, lumen=2.7, anima=2.7, portador=2.7, apagador=3.1, jefe_farol=3.0)
H.BRILLO.update(farolero=M.aclara(.34, 1.25, 1.7), lumen=M.aclara(.33, 1.25, 1.8), anima=M.aclara(1.25, .85), portador=M.aclara(1.35, .85), apagador=M.aclara(1.9, .8), jefe_farol=M.aclara(1.45, .84))
