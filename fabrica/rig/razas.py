"""v26, pueblos del Hielo, del Sol y del Fuego: cazahielo, solar, forjador, Yrsa, Nefru e Ignar."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
import hundida as U
import farol as F
from lunares import TAJO_V, ctx_corte
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ACERO, ORO

HUESO, COBRE, NEGRO = (.78, .72, .6), (.55, .24, .10), (.05, .045, .05)

class LanzaHielo:
	"""Asta de hueso con punta de hielo y dos cintas de piel."""
	def __init__(self): self.m, self.h, self.c = Pieza(3, HUESO), Pieza(4, (.55, .85, 1.0), True, 5), Pieza(2, (.12, .25, .5)); self.h.o.data.materials[0] = H.brillo((.45, .8, 1.0), .35)
	def poner(self, ctx): p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .95; self.m.poner([a, p, b], [.014, .015, .013]); self.c.poner([b - d * .05, b + d * .02], [.022, .022]); self.h.poner([b, b + d * .07, b + d * .13, b + d * .3], [.016, .036, .032, .001], lado=(1, 0, 0), aplasta=.45)

class Mazo:
	"""Martillo de forja a dos manos con la cabeza al rojo."""
	L, R = .62, 1.0
	def __init__(self): self.m, self.c, self.b = Pieza(2, NEGRO), Pieza(4, (.12, .1, .1), True, 6), [Pieza(2, COBRE, True, 6) for _ in range(2)]; self.e = Pieza(2, (1, .3, .05), False, 6); self.e.o.data.materials[0] = H.brillo((1.0, .32, .05), 1.4)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * self.L; f = uni(np.cross(d, X)); r = self.R; self.m.poner([a, b], [.017, .018]); c = b + d * .03; self.c.poner([c - f * .12 * r, c - f * .09 * r, c + f * .09 * r, c + f * .12 * r], [.058 * r, .072 * r, .072 * r, .058 * r]); self.e.poner([c - f * .118 * r, c - f * .135 * r], [.055 * r, .05 * r])
		for x, s in zip(self.b, (-1, 1)): o = c + f * s * .062 * r; x.poner([o - f * .012, o + f * .012], [.077 * r, .077 * r])
class MazoRey(Mazo): L, R = .74, 1.35

class Hachas:
	"""Dos hachas de mano del norte."""
	def __init__(self): self.v = {q: (Pieza(2, (.16, .09, .05)), Pieza(3, (.6, .66, .74), True, 6)) for q in ("Right", "Left")}
	def poner(self, ctx):
		for q, (m, h) in self.v.items(): p = ctx["mano"](q); d = uni(ctx["arma"] if q == "Right" else ctx.get("izq", (.08, -.8, .55))); f = uni(np.cross(X, d)); b = p + d * .32; m.poner([p - d * .09, b + d * .02], [.013, .013]); h.poner([b - d * .02 - f * .03, b - d * .03 + f * .05, b - d * .03 + f * .115], [.03, .05, .085], lado=(1, 0, 0), aplasta=.16)

class SolBaston:
	"""Baston fino con un disco de sol entre dos cuernos."""
	def __init__(self): self.m, self.s, self.c = Pieza(3, ORO, True), Pieza(4, (1, .75, .3), False, 14), Pieza(9, ORO, True, 6); self.s.o.data.materials[0] = H.brillo((1.0, .72, .22), 1.6)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.02; self.m.poner([a, p, b], [.012, .013, .011]); f = uni(np.cross(d, X)); c = b + d * .1; k = 1 + .25 * ctx.get("k", 0); self.s.poner([c + np.array(X) * v for v in (-.012, -.008, .008, .012)], [.03 * k, .06 * k, .06 * k, .03 * k], lado=(0, 1, 0)); self.c.poner([c + (f * math.sin(t) - d * math.cos(t)) * .095 for t in np.linspace(-2.2, 2.2, 9)], [.003, .009, .012, .014, .014, .014, .012, .009, .003])

def yrsa(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .93), ("walk", .75)): T.pose(A, an, "Right", T.brazo(m, "Right", -.1, -1.0, .15), w); T.pose(A, an, "Left", T.brazo(m, "Left", -.05, -.8, .15), w)
	A["attack"] = acto(A, 26, TAJO_V, .54)
	A["cast"] = acto(A, 28, [("LeftArm", X, [(0, 0), (.3, -1.5), (.75, -1.5), (1.1, 0)]), ("LeftForeArm", X, [(0, 0), (.3, -1.0), (.75, -1.0), (1.1, 0)]), ("RightArm", X, [(0, 0), (.6, .2), (.8, -1.4), (.95, -1.3), (1.1, 0)]), ("Spine", X, [(0, 0), (.35, -.2), (.7, -.2), (.85, .2), (1.1, 0)])], .7); A["cast"][2]["k"] = curva([(0, 0), (.3, 1), (.8, 1), (1.1, 0)])
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.0), izq=(-.05, -.9)); return A

def nefru(J):
	A = F.lumen(J); m = orto(A["walk"][0].mean(0))
	for an in ("idle", "walk"): T.pose(A, an, "Right", T.brazo(m, "Right", -.1, -1.15, .12), .93)
	return A
def ctx_nefru(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; q0 = np.array([-.03, -.1, 1.0]); c["atras"] = min(.6, mz - .02) if an in ("idle", "walk") else .5; c["arma"] = q0 + np.array([0, .04 * k, 0])
	if an == "attack": w = curva([(0, 0), (.3, 1), (.7, 1), (1.05, 0)])(t); g = curva([(0, 0), (.4, .35), (.5, -.95), (.68, -.9), (1.05, 0)])(t); c["arma"] = np.array([-.04, g if g < 0 else g, 1.0 - .55 * abs(g)]); c["k"] = w
	elif an == "cast": c["k"] = curva([(0, 0), (.35, 1), (.75, 1), (1.15, 0)])(t)
	elif an == "run": c["arma"] = (-.05, -.8, .6)
	elif an == "death": q = min(1, t / .8); c["arma"] = q0 * (1 - q) + np.array([-.3, -1, .06]) * q

class Khopesh(T.EspadaPaves):
	"""Espada curva de bronce y pavés dorado con el sol."""
	def __init__(self):
		super().__init__(); self.h.o.data.materials[0] = H.brillo((.75, .5, .18), .12)
		for x, c in zip(self.zz, ((.62, .42, .12), (.08, .45, .48), (.8, .6, .22), (.8, .6, .22), (.9, .7, .3))): x.o.data.materials[0] = H.material(c, True)

H.MON.update(cazahielo=U.triton, solar=T.escudero, forjador=U.buzo, ignar=U.buzo, yrsa=yrsa, nefru=nefru)
H.HERRAMIENTA.update(cazahielo=LanzaHielo, solar=Khopesh, forjador=Mazo, ignar=MazoRey, yrsa=Hachas, nefru=SolBaston)
H.CTX.update(cazahielo=U.ctx_triton, solar=T.ctx_escudero, forjador=U.ctx_buzo, ignar=U.ctx_buzo, yrsa=ctx_corte((-.08, -.95, .55), .05), nefru=ctx_nefru)
H.ALTOS.update(cazahielo=200, solar=203, forjador=206, yrsa=205, nefru=210, ignar=222)
H.ESCS.update(cazahielo=2.7, solar=2.7, forjador=2.7, yrsa=2.8, nefru=2.8, ignar=2.8)
H.BRILLO.update(cazahielo=M.aclara(1.05, .92), solar=M.aclara(1.05, .92), forjador=M.varios(M.aclara(1.7, .95), M.grietas((1.0, .35, .06), 1.2)), yrsa=M.aclara(1.25, .92), nefru=M.aclara(1.05, .92), ignar=M.varios(M.aclara(2.3, .95), M.grietas((1.0, .35, .06), 1.5)))
