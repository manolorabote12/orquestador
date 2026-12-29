"""Iker (arquero, mula Paciencia) y Sira (maga, carnero Borron): a pie."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
import razas as R
import lunares as L
import solfuego as S
from hacer import Pieza, uni, curva, orto, ORO, MADERA, doblar

def _dama(A, J):
	"""Lo que hace cualquier protagonista a pie: rodar y cubrirse."""
	g, r = H.clip(J, "127_23", .5, 1.95, 1.9); A["roll"] = [g, r * [0, 0, 1], {"tumba": True}]
	A["block"] = T.cubrirse(A, .3, (("RightArm", (1, 0, 0), -.75), ("RightForeArm", (1, 0, 0), -.35), ("LeftArm", (1, 0, 0), -.9), ("LeftForeArm", (1, 0, 0), -.7))); return A
def iker(J): return _dama(T.solo_caida("cazadora")(J), J)
def sira(J): return _dama(R.nefru(J), J)

class Orbe:
	"""Vara de fresno retorcida con un orbe de luna entre las ramas y un pergamino atado."""
	def __init__(s): s.m, s.r, s.o, s.c, s.f = Pieza(5, MADERA), [Pieza(4, MADERA, False, 5) for _ in range(3)], Pieza(6, (.6, .5, 1), False, 10), [Pieza(4, (.8, .75, 1), False, 5) for _ in range(3)], Pieza(4, (.9, .84, .68), False, 4); s.o.o.data.materials[0] = H.brillo((.45, .38, 1.0), .35); [x.o.data.materials.__setitem__(0, H.brillo((.6, .55, 1.0), .5)) for x in s.c]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .92; f = uni(np.cross(d, (1, 0, 0))); g = np.array([1.0, 0, 0]); k = 1 + .55 * max(ctx.get("k", 0), ctx.get("luz", 0)); t = ctx["t"]
		s.m.poner([a, a + d * .25 + f * .008, p, p * .5 + b * .5 - f * .008, b], [.013, .015, .015, .014, .016])
		for i, y in enumerate(s.r): e = f * math.cos(2.1 * i) + g * math.sin(2.1 * i); y.poner([b - d * .02, b + d * .05 + e * .055, b + d * .12 + e * .058, b + d * .175 + e * .03], [.011, .009, .007, .003])
		o = b + d * .1; r = .042 * k; s.o.poner([o + d * r * math.cos(u) for u in np.linspace(math.pi, 0, 6)], [max(.001, r * math.sin(u)) for u in np.linspace(math.pi, 0, 6)])
		for i, y in enumerate(s.c): q = t * 4 + 2.1 * i; h = o + (f * math.cos(q) + g * math.sin(q)) * .1 * k + d * .03 * math.sin(q * 1.7); y.poner([h - d * .022, h - d * .008, h + d * .008, h + d * .022], [.001, .012, .012, .001])
		w = p + d * .13; s.f.poner([w, w + f * .012 - np.array([0, 0, .06]), w + f * .02 * math.sin(t * 4) - np.array([0, 0, .12]), w + f * .03 * math.sin(t * 4 - 1) - np.array([0, 0, .18])], [.022, .026, .024, .02], lado=(1, 0, 0), aplasta=.12)

def ctx_sira(c, an, t, u, P, mano, ant, mz):
	R.ctx_nefru(c, an, t, u, P, mano, ant, mz)
	if an == "block": q = min(1, u * 1.4); c["arma"] = np.array([-.03, -.1, 1.0]) * (1 - q) + np.array([-.9, -.2, .5]) * q
	elif an == "roll": c["arma"] = ant if ant is not None else (-.1, -.3, .9)

H.MON.update(iker=iker, sira=sira); H.HERRAMIENTA.update(iker=H.HERRAMIENTA["cazadora"], sira=Orbe); H.CTX.update(sira=ctx_sira)
if "cazadora" in H.CTX: H.CTX["iker"] = H.CTX["cazadora"]
if "cazadora" in H.ROTOS: H.ROTOS.add("iker")
H.ALTOS.update(iker=205, sira=203); H.ESCS.update(iker=2.6, sira=2.8); H.BRILLO.update(iker=M.aclara(1.05, .95), sira=M.aclara(1.25, .9))
