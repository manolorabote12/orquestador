"""v31, los pueblos del Mar y de la Selva."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
import hundida as U
import hielo as Q
import razas as R
import farol as F
import lunares as L
import costa, selva
import solfuego as S
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ORO, ACERO, MADERA

HIERRO, VERDE = (.16, .18, .2), (.2, .55, .15)
def con_cast(f):
	def g(J): A = f(J); A.setdefault("cast", A["attack"]); return A
	return g

class Ropera(L.Hoja):
	"""Sable de abordaje con cazoleta dorada."""
	COL = (.72, .76, .84)
	def __init__(s): super().__init__(); s.z = Pieza(6, ORO, True, 6)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, X)); s.p.poner([p - d * .07, p + d * .05], [.012, .012]); b = p + d * .06; s.g.poner([b - f * .05, b, b + f * .05], [.012, .02, .012]); s.z.poner([b + f * .045, b + f * .065 - d * .03, b + f * .06 - d * .07, b + f * .04 - d * .11, b + f * .01 - d * .125, b - d * .125], [.007] * 6)
		s.e.poner([b, b + d * .25, b + d * .5 - f * .012, b + d * .68 - f * .05], [.02, .022, .02, .001], lado=(1, 0, 0), aplasta=.25)

class Ancla:
	"""Un ancla de barco con su cadena."""
	def __init__(s): s.m, s.t, s.b, s.p, s.c = Pieza(3, HIERRO, True, 9), Pieza(3, MADERA, False, 8), Pieza(11, HIERRO, True, 8), [Pieza(3, HIERRO, True, 4) for _ in range(2)], [Pieza(5, ACERO, True, 5) for _ in range(6)]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; f = uni(np.cross(d, X)); b = a + d * .84; s.m.poner([a, a + d * .5, b], [.02, .026, .034]); o = a + d * .2; s.t.poner([o - np.array(X) * .1, o, o + np.array(X) * .1], [.014, .02, .014]); r = .21; q = [b - d * r + (f * math.sin(t) + d * math.cos(t)) * r for t in np.linspace(-1.75, 1.75, 11)]; s.b.poner(q, [.014, .022, .028, .032, .036, .038, .036, .032, .028, .022, .014])
		for y, (u, w) in zip(s.p, ((q[0], q[1]), (q[-1], q[-2]))): e = uni(u - w); y.poner([w - e * .02, u - e * .01, u + e * .075], [.05, .055, .001], lado=(1, 0, 0), aplasta=.5)
		for k, y in enumerate(s.c): h = a + np.array([.012 * math.sin(k * 2), .015 * k, -.052 * k]); n = np.array([1, 0, 0]) if k % 2 else np.array([0, 1, 0]); y.poner([h, h + n * .017 - [0, 0, .02], h - [0, 0, .045], h - n * .017 - [0, 0, .02], h], [.007] * 5)

class CanonHombro(S.Mortero):
	"""Cañon corto de cubierta, al hombro."""
	def __init__(s): super().__init__(); s.t.o.data.materials[0] = H.material((.1, .11, .13), True)
	def poner(s, ctx): super().poner(ctx)

class Red:
	"""Red de pesca con plomos: recogida en las manos hasta que vuela."""
	def __init__(s): s.v = [Pieza(5, (.62, .55, .4), False, 4) for _ in range(9)]; s.p = [Pieza(2, HIERRO, True, 6) for _ in range(9)]; s.h = [Pieza(10, (.62, .55, .4), False, 4) for _ in range(3)]
	def poner(s, ctx):
		p = (ctx["mano"]("Right") + ctx["mano"]("Left")) / 2; k = ctx.get("abre", 0); v = ctx.get("vuela", 0); c = p + np.array([0, -.62 * v, .18 * v]); r = .07 + .2 * k; l = .3 - .06 * k; vis = v < .98; e = np.array([0, -.35 * k - .02, -1 + .5 * k]); e = uni(e); u = np.array(X); w = uni(np.cross(e, u)); B = []
		z = lambda o, a: c + e * l * a + o * r * math.sin(a * 1.5)  # noqa: E731
		for i, (y, q) in enumerate(zip(s.v, s.p)): t = 2 * math.pi * i / 9; o = u * math.cos(t) + w * math.sin(t); y.ver(vis); q.ver(vis); y.poner([z(o, a) for a in (0, .25, .5, .75, 1)], [.005] * 5); B.append(o); q.poner([z(o, 1), z(o, 1) + e * .02], [.011, .009])
		for y, a in zip(s.h, (.35, .65, .95)): y.ver(vis); y.poner([c + e * l * a + B[i % 9] * r * math.sin(a * 1.5) for i in range(10)], [.0045] * 10)
def ctx_red(c, an, t, u, P, mano, ant, mz):
	if an in ("attack", "cast"): c["abre"] = curva([(0, 0), (.4, .1), (.75, 1), (1.2, 1)])(t); c["vuela"] = curva([(0, 0), (.62, 0), (.85, 1), (1.4, 1)])(t)
def redera(J):
	A = Q.uki(J); m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .93), ("walk", .85)):
		for q in ("Right", "Left"): T.pose(A, an, q, T.brazo(m, q, -.3, -1.15, -.05), w)
	return A

class Cucharon:
	"""Cucharon de hierro del tamaño de un remo."""
	def __init__(s): s.m, s.c, s.f = Pieza(3, MADERA, False, 8), Pieza(7, HIERRO, True, 14), Pieza(3, (.8, .35, .08), False, 12); s.f.o.data.materials[0] = H.brillo((1.0, .45, .1), .7)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .66; f = uni(np.cross(d, X)); s.m.poner([a, p, b], [.017, .018, .015]); n = -f; c = b + d * .1; s.c.poner([c - n * .075, c - n * .07, c - n * .045, c, c + n * .035, c + n * .04, c + n * .036], [.01, .05, .085, .108, .112, .115, .1]); s.f.poner([c + n * .02, c + n * .03, c + n * .036], [.09, .1, .02])

class Timon:
	"""Un timon de barco en la punta de un mastil roto, con luz de fantasma."""
	def __init__(s): s.m, s.a, s.r, s.c = Pieza(3, (.12, .08, .06)), Pieza(17, (.28, .16, .08), False, 7), [Pieza(3, (.3, .18, .09), False, 6) for _ in range(8)], Pieza(2, ORO, True, 10); s.l = Pieza(17, (.3, 1, .85), False, 5); s.l.o.data.materials[0] = H.brillo((.25, 1.0, .8), .9)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .58; f = uni(np.cross(d, X)); s.m.poner([a, p, b + d * .1], [.016, .018, .016]); c = b + d * .14; q = [c + (f * math.sin(t) + d * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 17)]; s.a.poner([c + (x - c) * .125 for x in q], [.016] * 17); s.l.poner([c + (x - c) * .1 for x in q], [.007] * 17); s.c.poner([c - np.array(X) * .025, c + np.array(X) * .025], [.028, .028])
		for k, y in enumerate(s.r): t = 2 * math.pi * k / 8; o = f * math.sin(t) + d * math.cos(t); y.poner([c + o * .02, c + o * .14, c + o * .2], [.009, .011, .014])

class Compas:
	"""Compas de cartografia gigante."""
	def __init__(s): s.p, s.o, s.g, s.t = [Pieza(3, (.75, .55, .22), True, 6) for _ in range(2)], Pieza(4, ORO, True, 10), Pieza(2, (.3, .7, 1.0), False, 8), Pieza(2, ORO, True, 6); s.g.o.data.materials[0] = H.brillo((.35, .7, 1.0), 1.0)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.0; f = uni(np.cross(d, X)); k = .05 + .1 * ctx.get("k", 0); s.o.poner([b - d * .03, b - d * .01, b + d * .03, b + d * .05], [.02, .04, .04, .02]); s.g.poner([b - np.array(X) * .035, b + np.array(X) * .035], [.02, .02]); s.t.poner([b + d * .04, b + d * .13], [.012, .009])
		for y, sg in zip(s.p, (-1, 1)): y.poner([b, a + d * .5 + f * sg * k * .6, a + d * .02 + f * sg * k], [.018, .014, .003])

class Bolas:
	"""Boleadoras: dos piedras atadas que giran."""
	def __init__(s): s.c, s.p = [Pieza(4, (.35, .2, .1), False, 5) for _ in range(2)], [Pieza(4, (.4, .38, .34), False, 8) for _ in range(2)]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); g = ctx.get("L", .22); f = uni(np.cross(d, X))
		for k, (c, b) in enumerate(zip(s.c, s.p)): e = uni(d + f * (.35 * (k * 2 - 1))); q = p + e * (g + .05 * k); vis = ctx.get("lleva", True); c.ver(vis); b.ver(vis); c.poner([p, p + e * g * .4, p + e * g * .7, q], [.006] * 4); b.poner([q - e * .03, q - e * .015, q + e * .015, q + e * .03], [.012, .034, .034, .012])

class Panal:
	"""Vara con un panal que chorrea miel."""
	def __init__(s): s.m, s.p, s.a, s.g = Pieza(3, MADERA), Pieza(7, (.72, .45, .1), False, 9), [Pieza(2, (.95, .7, .15), False, 9) for _ in range(3)], Pieza(3, (1, .7, .1), False, 6); s.g.o.data.materials[0] = H.brillo((1.0, .62, .08), .6)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .98; f = uni(np.cross(d, X)); e = b - f * .09; s.m.poner([a, p, b], [.013, .015, .012]); w = np.array([0, 0, -1.0]); s.p.poner([b, e, e + w * .03, e + w * .07, e + w * .12, e + w * .17, e + w * .2], [.008, .02, .05, .066, .064, .045, .01])
		for k, y in enumerate(s.a): o = e + w * (.055 + .042 * k); y.poner([o, o + w * .012], [.068 - .004 * k, .068 - .004 * k])
		s.g.poner([e + w * .19, e + w * .23, e + w * .27], [.008, .012, .002])

class Totem:
	"""Poste tallado con tres caras de colores."""
	def __init__(s): s.m = Pieza(2, MADERA); s.b = [Pieza(4, c, False, 8) for c in ((.6, .12, .06), (.08, .4, .45), (.8, .55, .1))]; s.a = [Pieza(3, c, False, 5) for c in ((.8, .55, .1), (.8, .55, .1))]; s.o = [Pieza(2, (.6, 1, .4), False, 6) for _ in range(6)]; [x.o.data.materials.__setitem__(0, H.brillo((.5, 1.0, .35), 1.0)) for x in s.o]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; f = uni(np.cross(d, X)); s.m.poner([a, a + d * .62], [.02, .02]); g = np.array(X)
		for k, y in enumerate(s.b): o = a + d * (.6 + .15 * k); y.poner([o, o + d * .02, o + d * .12, o + d * .145], [.045, .062 - .004 * k, .062 - .004 * k, .045]); [s.o[2 * k + i].poner([o + d * .09 - f * .055 + g * .024 * sg, o + d * .09 - f * .068 + g * .024 * sg], [.012, .01]) for i, sg in enumerate((-1, 1))]
		c = a + d * .82
		for y, sg in zip(s.a, (-1, 1)): y.poner([c + g * .05 * sg, c + g * .15 * sg + d * .04, c + g * .22 * sg + d * .1], [.04, .034, .004], lado=f, aplasta=.3)

class Flauta:
	"""Flauta larga de caña con plumas."""
	def __init__(s): s.m, s.a, s.p = Pieza(3, (.7, .5, .22), False, 8), [Pieza(2, (.6, .1, .06), False, 8) for _ in range(3)], [Pieza(3, c, False, 4) for c in ((.1, .45, .8), (.85, .6, .1))]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * .12; b = p + d * .42; s.m.poner([a, p, b], [.013, .015, .017]); [y.poner([p + d * x, p + d * (x + .02)], [.019, .019]) for y, x in zip(s.a, (.06, .2, .36))]
		for k, y in enumerate(s.p): o = b - d * .04; y.poner([o, o + np.array([.02 * (k * 2 - 1), .02, -.07]), o + np.array([.03 * (k * 2 - 1), .03, -.15])], [.006, .02, .001], lado=(1, 0, 0), aplasta=.25)

class Garras:
	"""Garras de obsidiana en los dos puños."""
	def __init__(s): s.v = {q: ([Pieza(4, (.06, .07, .09), True, 5) for _ in range(3)], Pieza(2, (.5, .3, .1), False, 8)) for q in ("Right", "Left")}
	def poner(s, ctx):
		for q, (g, b) in s.v.items():
			p = ctx["mano"](q); d = uni(ctx["dir"](q)); c = uni(np.cross(X, d)); n = np.cross(d, c); b.poner([p - d * .05, p - d * .01], [.036, .034])
			for k, y in enumerate(g): o = p + n * .02 * (k - 1); y.poner([o, o + d * .07 + c * .01, o + d * .14 + c * .0, o + d * .2 - c * .03], [.009, .012, .009, .001], lado=n, aplasta=.5)

H.MON.update(vigia=T.ballestero, espadachin=L.vera, ancla=T.gigante, canonera=con_cast(T.ballestero), redera=redera, espuma=U.triton, tolo=U.buzo, vesna=con_cast(H.MON["capitana"]), anselmo=U.buzo, ines=R.nefru,
	boleadora=Q.hondera, apicultora=T.curandera, raicero=T.curandera, totemero=T.curandera, gorila=S.mole, yara=R.nefru, kavi=con_cast(H.MON["cerbatanero"]), ixa=F.lumen, tuka=R.yrsa, imhet=R.nefru, **{q + s: (lambda q: lambda J: H.animaciones(q, J))(q) for q in ("aldeano", "constructor", "granjero") for s in ("_mar", "_selva")})
H.HERRAMIENTA.update(vigia=T.Ballesta, espadachin=Ropera, ancla=Ancla, canonera=CanonHombro, redera=Red, tolo=Cucharon, vesna=H.HERRAMIENTA["capitana"], anselmo=Timon, ines=Compas, boleadora=Bolas, apicultora=Panal, raicero=lambda: H.Baston("hoja"), totemero=Totem, yara=S.Cobra, kavi=Flauta, tuka=Garras, **{q + s: H.HERRAMIENTA[q] for q in ("constructor", "granjero") for s in ("_mar", "_selva")})
H.CTX.update(vigia=T.ctx_ballestero, espadachin=L.ctx_corte((-.08, -.8, .7), .05), ancla=H.CTX["gigante"], canonera=S.ctx_mortero, redera=ctx_red, tolo=U.ctx_buzo, anselmo=U.ctx_buzo, ines=R.ctx_nefru, boleadora=Q.ctx_hondera, apicultora=T.ctx_curandera, raicero=T.ctx_curandera, totemero=T.ctx_curandera, yara=R.ctx_nefru, imhet=R.ctx_nefru)
for a, b in (("vesna", "capitana"), ("kavi", "cerbatanero")):
	if b in H.CTX: H.CTX[a] = H.CTX[b]
H.ALTOS.update(vigia=203, espadachin=206, ancla=262, canonera=205, redera=200, tolo=206, vesna=212, anselmo=212, ines=203, boleadora=203, apicultora=204, raicero=212, totemero=212, gorila=262, yara=200, kavi=204, ixa=212, tuka=207, **{q + s: 198 for q in ("aldeano", "constructor", "granjero") for s in ("_mar", "_selva")})
H.ESCS.update(vigia=2.4, espadachin=2.9, ancla=3.0, canonera=2.6, redera=2.8, tolo=2.8, vesna=2.6, anselmo=2.8, ines=2.9, boleadora=2.8, apicultora=2.7, raicero=2.7, totemero=2.8, gorila=2.6, yara=2.9, kavi=2.7, ixa=2.6, tuka=2.6, imhet=2.9, **{q + s: 2.8 for q in ("constructor", "granjero") for s in ("_mar", "_selva")})
H.BRILLO.update({q: M.aclara(1.25, .85) for q in ("vigia", "espadachin", "ancla", "redera", "tolo", "ines", "boleadora", "apicultora", "raicero", "totemero", "yara", "kavi", "ixa", "tuka", "aldeano_mar", "constructor_mar", "granjero_mar", "aldeano_selva", "constructor_selva", "granjero_selva")}, canonera=M.aclara(1.7, .82), vesna=M.aclara(1.8, .82), anselmo=M.aclara(1.8, .85, .8), gorila=M.aclara(1.5, .85))
def como(f): return lambda c, an, *r: f(c, "attack" if an == "cast" else an, *r)
for a in ("canonera", "vesna", "kavi"): H.CTX[a] = como(H.CTX[a])
H.AJ.update(gorila={"brazo": [(.19, .77), (.27, .59), (.3, .43), (.3, .35)]})
