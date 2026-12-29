"""v19, Costa de los Naufragios: arponero, capitana, pirata, cangrejo, sirena y el Almirante."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
from hacer import Pieza, uni, doblar, curva, orto, FPS, ACERO, MADERA, ORO

def acto(A, n, claves, golpe=None):
	"""Gesto a mano sobre la postura quieta: por hueso, una curva de giro (segundos, radianes)."""
	ix = np.arange(n) % len(A["idle"][0]); g = A["idle"][0][ix].copy(); r = A["idle"][1][ix].copy() * 0
	for i in range(n):
		for hueso, eje, ks in claves: doblar(g[i], hueso, eje, curva(ks)(i / FPS))
	return [g, r, {"golpe": int(golpe * FPS)} if golpe else {}]
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

## ------------------------------------------------------------- arponero
class Arpon:
	"""Asta larga con punta de lengueta y cabo enrollado."""
	def __init__(self): self.m, self.p, self.g, self.h, self.c = Pieza(3, MADERA), Pieza(4, ACERO, True, 6), Pieza(3, ACERO, True, 5), Pieza(3, ACERO, True, 5), Pieza(7, H.CUERDA, False, 6)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.02; si = ctx.get("lleva", True); [x.ver(si) for x in (self.m, self.p, self.g, self.h, self.c)]; self.m.poner([a, p, b], [.013, .013, .011])
		f = uni(np.cross(d, X)); self.p.poner([b - d * .02, b + d * .04, b + d * .11, b + d * .2], [.012, .011, .022, .001], aplasta=.5)
		for x, s in ((self.g, 1), (self.h, -1)): e = b + d * .12; x.poner([e, e - d * .05 + f * s * .035, e - d * .09 + f * s * .05], [.009, .008, .001])
		self.c.poner([a + d * (.18 + .012 * k) + f * .016 * math.sin(k * 2.1) for k in range(7)], [.02] * 7)

def arponero(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "17_08", 2, 8, 1.0)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.1, -1.25, .1)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", .0, -.5, .1), .85)
	b = [(0, 0), (.32, .75), (.46, .85), (.6, -1.5), (.72, -1.35), (1.2, 0)]
	A["attack"] = acto(A, 29, [("Spine", X, [(0, 0), (.4, -.2), (.6, .32), (1.2, 0)]), ("Spine", Z, [(0, 0), (.42, -.45), (.6, .35), (1.2, 0)]), ("RightArm", X, b), ("RightForeArm", X, [(0, 0), (.42, -.35), (.6, .95), (.75, .8), (1.2, 0)]), ("LeftArm", X, [(0, 0), (.4, -1.25), (.62, .1), (1.2, 0)]), ("LeftUpLeg", X, [(0, 0), (.45, -.3), (.62, -.45), (1.2, 0)])], .56)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.2)); return A

def ctx_arponero(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; c["atras"] = .45; c["arma"] = (-.05, -.72, .7 + .05 * k)
	if an == "attack": w = curva([(0, 0), (.34, 1), (.52, 1), (.7, 1), (1.2, 0)])(t); c["arma"] = np.array([-.05, -.72, .7]) * (1 - w) + np.array([-.03, -1.0, .06]) * w; c["lleva"] = t < .57 or t > 1.0
	elif an == "run": c["arma"] = (-.05, -.95, .25 + .06 * k)
	elif an == "death": q = min(1, t / .8); c["arma"] = np.array([-.05, -.72, .7]) * (1 - q) + np.array([-.3, -1, .06]) * q

## ------------------------------------------------------------- la capitana: pistola de chispa y sable
class PistolaSable(H.Espada):
	def __init__(self): super().__init__(); self.h.o.data.materials[0] = H.brillo((.62, .64, .7), .12); self.q, self.b, self.c = Pieza(3, MADERA, False, 7), Pieza(4, (.5, .36, .12), True, 9), Pieza(2, ACERO, True, 5)
	def poner(self, ctx):
		super().poner({**ctx, "mano": lambda L: ctx["mano"]("Left"), "arma": ctx["sable"]}); p = ctx["mano"]("Right"); d = uni(ctx["arma"]); up = uni(np.cross(np.cross(d, (0, 0, 1)), d)); q = p + up * .02
		self.q.poner([p - up * .055 - d * .02, p, q + d * .05], [.02, .017, .015]); self.b.poner([q + up * .012, q + up * .012 + d * .12, q + up * .012 + d * .24, q + up * .012 + d * .28], [.015, .013, .013, .02]); self.c.poner([q + up * .03 - d * .01, q + up * .055 - d * .03], [.008, .005])

def capitana(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0))
	T.pose(A, "idle", "Right", T.brazo(m, "Right", .0, -.55, .12), .93); T.pose(A, "idle", "Left", T.brazo(m, "Left", -.1, -1.0, .12), .9); T.pose(A, "walk", "Right", T.brazo(m, "Right", -.05, -.6), .6); T.pose(A, "walk", "Left", T.brazo(m, "Left", -.1, -.95), .6)
	A["attack"] = acto(A, 25, [("RightArm", X, [(0, 0), (.24, -1.5), (.4, -1.45), (.47, -1.95), (.62, -1.5), (1.0, 0)]), ("RightForeArm", X, [(0, 0), (.24, .5), (.47, .2), (.65, .45), (1.0, 0)]), ("Spine", Z, [(0, 0), (.24, .35), (.62, .35), (1.0, 0)]), ("Spine", X, [(0, 0), (.44, 0), (.5, -.16), (.7, 0)])], .42)
	A["cast"] = acto(A, 27, [("LeftArm", X, [(0, 0), (.3, -2.5), (.6, -2.5), (.72, -1.2), (1.1, 0)]), ("LeftForeArm", X, [(0, 0), (.3, .75), (.7, .85), (1.1, 0)]), ("Spine", X, [(0, 0), (.35, -.2), (.72, .2), (1.1, 0)]), ("Neck", X, [(0, 0), (.35, -.2), (1.1, 0)])], .62); A["cast"][2]["k"] = curva([(0, 0), (.3, 1), (.7, 1), (1.1, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, izq=(-.1, -1.1), der=(.0, -.9)); return A

def ctx_capitana(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; c["arma"] = (-.05, -.55, -.7); c["sable"] = (-.1, -.55, .85 + .05 * k)
	if an == "attack": w = curva([(0, 0), (.24, 1), (.7, 1), (1.0, 0)])(t); r = curva([(0, 0), (.42, 0), (.48, .7), (.66, 0)])(t); c["arma"] = np.array([-.05, -.55, -.7]) * (1 - w) + np.array([-.05, -1, .04 + r]) * w
	elif an == "cast": w = curva([(0, 0), (.3, 1), (.58, 1), (.74, 0)])(t); f = curva([(0, 0), (.6, 0), (.74, 1), (1.0, 0)])(t); c["sable"] = np.array([-.1, -.55, .85]) * max(0, 1 - w - f) + np.array([-.05, .15, 1]) * w + np.array([-.05, -1, .1]) * f
	elif an == "run": c["sable"] = (-.1, -.9, .5 + .1 * k)
	elif an == "death": q = min(1, t / .8); c["sable"] = np.array([-.1, -.55, .85]) * (1 - q) + np.array([-.35, -1, .06]) * q; c["arma"] = (-.2, -1, -.1)

## ------------------------------------------------------------- monstruos
class Sable(H.Espada):
	def __init__(self): super().__init__(); self.h.o.data.materials[0] = H.brillo((.3, .5, .36), .1)

def sirena(J):
	A = M.monta(J, M.andar(J, "137_29", 2, 4.4, .8, .8, 1.5), M.golpe(J, "02_07", M.TAJO, .8), 1.1); A["idle"] = T.quieta(J); n = 34; b = lambda s: [(0, 0), (.45, s), (.95, s * .92), (1.4, 0)]  # noqa: E731
	A["attack"] = acto(A, n, [("Spine", X, [(0, 0), (.45, -.28), (.95, -.24), (1.4, 0)]), ("Neck", X, [(0, 0), (.45, -.35), (.95, -.3), (1.4, 0)]), ("LeftArm", X, b(-1.5)), ("RightArm", X, b(-1.7)), ("LeftArm", Y, b(.5)), ("RightArm", Y, b(-.5))], .5); del A["idle"]; return A

H.MON.update(arponero=arponero, capitana=capitana, sirena=sirena,
	pirata=lambda J: M.monta(J, M.andar(J, "120_13", 2.9, 6.4, 1.1, .6, 1.4), M.golpe(J, "02_07", M.TAJO, .8), 1.2),
	cangrejo=lambda J: M.monta(J, M.andar(J, "137_42", 2, 8, .85, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .85),
	jefe_costa=lambda J: M.monta(J, M.andar(J, "17_08", 2, 8, .78, 1.0, 1.9), M.golpe(J, "02_07", M.TAJO, .8), .8))
H.HERRAMIENTA.update(arponero=Arpon, capitana=PistolaSable, pirata=Sable, jefe_costa=M.Ancla)
H.CTX.update(arponero=ctx_arponero, capitana=ctx_capitana, pirata=M.ctx_arma((-.15, -.8, .5), 0), jefe_costa=M.ctx_arma((-.2, .7, .8), .22))
H.ALTOS.update(arponero=205, capitana=208, pirata=178, cangrejo=200, sirena=180, jefe_costa=240)
H.ESCS.update(arponero=3.1, capitana=2.8, pirata=2.8, cangrejo=2.7, sirena=2.8, jefe_costa=3.0)
H.BRILLO.update(arponero=M.aclara(1.25, .85), capitana=M.aclara(1.2, .88), pirata=M.aclara(1.25, .88), sirena=M.aclara(1.3, .88), cangrejo=M.aclara(1.0, .95), jefe_costa=M.aclara(1.35, .85))
