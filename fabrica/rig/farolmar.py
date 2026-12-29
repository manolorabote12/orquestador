"""v32, los pueblos de los Farolillos y del Mar hondo."""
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
import solfuego as S
import marselva as W
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ORO, ACERO, MADERA

NACAR, TINTA, PAPEL, ROJO = (.85, .82, .86), (.03, .03, .05), (.92, .9, .84), (.6, .05, .04)
def luz(col, k): return H.brillo(col, k)

class Pliegue(L.Hoja):
	"""Dos filos de papel doblado, uno en cada mano."""
	def __init__(s): s.v = {q: (Pieza(2, ROJO), Pieza(4, PAPEL, False, 4), Pieza(4, ROJO, False, 4)) for q in ("Right", "Left")}
	def poner(s, ctx):
		for q, (m, h, r) in s.v.items(): p = ctx["mano"](q); d = uni(ctx["arma"] if q == "Right" else ctx.get("izq", (.08, -.85, .4))); c = uni(np.cross(X, d)); m.poner([p - d * .07, p + d * .04], [.012, .013]); h.poner([p + d * .04, p + d * .12 + c * .01, p + d * .36, p + d * .52 - c * .02], [.01, .04, .03, .001], lado=(1, 0, 0), aplasta=.12); r.poner([p + d * .05 - c * .02, p + d * .16 - c * .03, p + d * .36 - c * .024, p + d * .5 - c * .02], [.004, .007, .006, .001], lado=(1, 0, 0), aplasta=.5)

class Pincel:
	"""Pincel de caligrafo del tamaño de una lanza, con la tinta encendida."""
	def __init__(s): s.m, s.a, s.p, s.t = Pieza(3, (.3, .14, .06)), [Pieza(2, ORO, True) for _ in range(2)], Pieza(6, TINTA, False, 9), Pieza(3, (1, .3, .1), False, 7); s.t.o.data.materials[0] = luz((1.0, .28, .06), .9)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .86; s.m.poner([a, p, b], [.014, .016, .018]); [y.poner([b - d * x, b - d * (x - .02)], [.023, .023]) for y, x in zip(s.a, (.0, .1))]; s.p.poner([b + d * .02, b + d * .05, b + d * .1, b + d * .15, b + d * .19, b + d * .22], [.022, .036, .042, .034, .02, .008]); s.t.poner([b + d * .19, b + d * .225, b + d * .27], [.021, .013, .001])

class Velon:
	"""Candelabro de siete velas."""
	def __init__(s): s.m, s.b = Pieza(3, (.5, .32, .1), True), Pieza(9, (.5, .32, .1), True, 6); s.v = [Pieza(2, PAPEL, False, 7) for _ in range(5)]; s.l = [Pieza(4, (1, .7, .25), False, 6) for _ in range(5)]; [x.o.data.materials.__setitem__(0, luz((1.0, .55, .14), 1.2)) for x in s.l]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .82; f = uni(np.cross(d, X)); s.m.poner([a, p, b], [.013, .014, .013]); s.b.poner([b + f * (.17 * u) + d * (.07 * u * u) for u in np.linspace(-1, 1, 9)], [.012] * 9); k = 1 + .5 * ctx.get("luz", 0)
		for i, (v, l) in enumerate(zip(s.v, s.l)): u = -1 + .5 * i; o = b + f * (.17 * u) + d * (.07 * u * u); w = np.array([0, 0, 1.0]); v.poner([o, o + w * .055], [.014, .013]); o = o + w * .055; j = .008 * math.sin(ctx["t"] * 14 + i); l.poner([o, o + w * .015, o + w * .035 * k + f * j, o + w * .07 * k + f * j * 2], [.004, .014 * k, .01 * k, .001])

class Cruceta:
	"""Las dos crucetas del titiritero con hilos que brillan."""
	def __init__(s): s.v = {q: ([Pieza(2, MADERA) for _ in range(2)], [Pieza(4, (1, .5, .5), False, 3) for _ in range(4)]) for q in ("Right", "Left")}; [y.o.data.materials.__setitem__(0, luz((1.0, .35, .35), .8)) for _, h in s.v.values() for y in h]
	def poner(s, ctx):
		for q, (m, h) in s.v.items():
			p = ctx["mano"](q); g = np.array(X); f = np.array([0, -1.0, .1]); m[0].poner([p - f * .1, p + f * .14], [.012, .012]); m[1].poner([p + f * .06 - g * .11, p + f * .06 + g * .11], [.011, .011]); w = .03 * math.sin(ctx["t"] * 5)
			for k, y in enumerate(h): o = p + (f * .13 if k == 0 else (-f * .09 if k == 1 else f * .06 + g * .1 * (1 if k == 2 else -1))); y.poner([o, o + np.array([w, .0, -.09]), o + np.array([-w, -.01, -.18]), o + np.array([w * 2, 0, -.27])], [.0035, .003, .0025, .001])

class Cometa:
	"""Carrete en la mano y una cometa de dragon que vuela por encima."""
	def __init__(s): s.c, s.h, s.k, s.b, s.q = Pieza(2, MADERA), Pieza(5, PAPEL, False, 3), Pieza(3, (.1, .5, .85), False, 4), [Pieza(2, ORO, True, 4) for _ in range(2)], [Pieza(6, c, False, 4) for c in ((.95, .7, .1), (.85, .15, .1))]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); t = ctx["t"]; g = np.array(X); s.c.poner([p - g * .05, p + g * .05], [.022, .022]); k = ctx.get("k", 0); o = p + np.array([0, .16 - .5 * k, .62 - .06 * k]) + np.array([.02 * math.sin(t * 3), .02 * math.sin(t * 2.3), .015 * math.sin(t * 4)]); s.h.poner([p + (o - p) * u + np.array([0, .04 * math.sin(math.pi * u), 0]) for u in np.linspace(0, 1, 5)], [.003] * 5)
		u = uni(np.array([0, -.35, 1])); v = uni(np.cross(u, g)); s.k.poner([o - u * .14, o + u * .05, o + u * .15], [.002, .13, .002], lado=v, aplasta=.06); s.b[0].poner([o - u * .14, o + u * .15], [.005, .005]); s.b[1].poner([o + u * .05 - v * .13, o + u * .05 + v * .13], [.005, .005])
		for i, y in enumerate(s.q): b = o - u * .13; y.poner([b + np.array([.03 * (i * 2 - 1), .05 * a, -.055 * a + .025 * math.sin(t * 6 + a * 1.4 + i)]) for a in range(6)], [.004, .016, .015, .013, .01, .002], lado=v, aplasta=.2)
def ctx_cometa(c, an, t, u, P, mano, ant, mz): c["k"] = curva([(0, 0), (.4, .1), (.5, 1), (.7, .8), (1.05, 0)])(t) if an in ("attack", "cast") else 0

class Katana(L.Hoja):
	"""Hoja que deja tinta: mitad acero, mitad trazo."""
	def __init__(s): s.p, s.g, s.a, s.b = Pieza(2, TINTA), Pieza(2, ORO, True, 8), Pieza(5, (.75, .8, .9), True, 6), Pieza(5, TINTA, False, 6)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, X)); s.p.poner([p - d * .13, p + d * .05], [.014, .013]); s.g.poner([p + d * .05, p + d * .062], [.036, .036]); q = [p + d * (.06 + .7 * u) - f * (.05 * u * u) for u in np.linspace(0, 1, 5)]; s.a.poner(q, [.019, .019, .018, .016, .001], lado=(1, 0, 0), aplasta=.25); s.b.poner([x + f * .012 for x in q], [.006, .01, .011, .01, .001], lado=(1, 0, 0), aplasta=.5)

class AbanicoHierro(S.Abanicos):
	"""Abanicos de guerra morados con filo de plata."""
	def __init__(s): super().__init__(); [x.o.data.materials.__setitem__(0, H.material((.32, .1, .45) if k % 2 else (.8, .76, .85), k % 2 == 0)) for v in s.v.values() for k, x in enumerate(v)]

class HondaPerla(Q.Honda):
	def __init__(s): super().__init__(); s.p.o.data.materials[0] = luz((.8, .85, 1.0), .12)

class Concha:
	"""Escudo de almeja gigante y maza de coral."""
	def __init__(s): s.a, s.n, s.m, s.c = [Pieza(4, NACAR if k % 2 else (.6, .5, .62), True, 6) for k in range(9)], Pieza(4, (.95, .95, 1), False, 10), Pieza(2, (.35, .3, .28)), Pieza(5, (.85, .3, .25), False, 7); s.n.o.data.materials[0] = luz((.85, .9, 1.0), .5); s.q = [Pieza(2, (.85, .3, .25), False, 5) for _ in range(7)]
	def poner(s, ctx):
		n = uni(ctx["escudo_n"]); o = ctx["mano"]("Left") + np.array(ctx["escudo_o"], float) + n * .02; up = uni(np.array([0, 0, 1.]) - n * n[2]); g = uni(np.cross(up, n)); b = o - up * .2
		for k, y in enumerate(s.a): a = -1.05 + 2.1 * k / 8; e = up * math.cos(a) + g * math.sin(a) * .95; L_ = .44 - .06 * abs(a); y.poner([b, b + e * L_ * .4 + n * .05, b + e * L_ * .8 + n * .045, b + e * L_], [.02, .036, .045, .012], lado=n, aplasta=1.4)
		s.n.poner([o + n * .06, o + n * .075, o + n * .1, o + n * .11], [.02, .035, .03, .008]); p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, X)); s.m.poner([p - d * .1, p + d * .24], [.015, .016]); c = p + d * .26; s.c.poner([c - d * .04, c, c + d * .05, c + d * .1, c + d * .13], [.02, .05, .058, .045, .012])
		for k, y in enumerate(s.q): a = 2 * math.pi * k / 7; e = f * math.cos(a) + np.array(X) * math.sin(a); z = c + d * (.02 + .03 * (k % 3)); y.poner([z + e * .04, z + e * .09], [.016, .004])

class Medusa:
	"""Vara de coral con una medusa que flota y cuelga hilos de luz."""
	def __init__(s): s.m, s.h, s.t = Pieza(5, (.55, .3, .4)), Pieza(5, (.9, .4, .9), False, 14), [Pieza(6, (.7, .5, 1), False, 4) for _ in range(7)]; s.h.o.data.materials[0] = luz((.85, .3, .9), .7); [x.o.data.materials.__setitem__(0, luz((.5, .5, 1.0), .9)) for x in s.t]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .86; f = uni(np.cross(d, X)); s.m.poner([a, a + d * .3 + f * .015, p, a + d * .65 - f * .015, b], [.014, .015, .014, .014, .01]); t = ctx["t"]; q = 1 + .12 * math.sin(t * 5) + .3 * ctx.get("luz", 0); w = np.array([0, 0, 1.0]); o = b + w * (.07 + .015 * math.sin(t * 5)); s.h.poner([o - w * .01, o, o + w * .035, o + w * .07, o + w * .085], [.05 * q, .085 * q, .078 * q, .045 * q, .008])
		for k, y in enumerate(s.t): c = 2 * math.pi * k / 7; e = np.array([math.cos(c), math.sin(c), 0]); y.poner([o + e * .055 * q - w * .03 * j + e * .012 * math.sin(t * 6 + j + k) for j in range(6)], [.007, .006, .006, .005, .004, .001])

class Arpa:
	"""Arpa pequeña de concha con cuerdas de luz."""
	def __init__(s): s.a, s.c = Pieza(9, ORO, True, 8), [Pieza(2, (.6, 1, .95), False, 3) for _ in range(5)]; [x.o.data.materials.__setitem__(0, luz((.4, 1.0, .9), 1.0)) for x in s.c]
	def poner(s, ctx):
		o = ctx["mano"]("Left") + np.array([0, -.02, .1]); g = uni(np.array([.25, -.95, .1])); w = np.array([0, 0, 1.0]); P = [o - g * .05 - w * .14, o - g * .09, o - g * .08 + w * .12, o - g * .01 + w * .2, o + g * .09 + w * .2, o + g * .15 + w * .14, o + g * .1 + w * .02, o + g * .04 - w * .09, o - g * .05 - w * .14]; s.a.poner(P, [.016, .016, .015, .014, .012, .011, .012, .014, .016])
		for k, y in enumerate(s.c): u = (k + 1) / 6; y.poner([o - g * (.07 - .02 * u) + w * (.16 * u - .06) + g * .03 * u, o + g * (.03 + .08 * u) + w * (.05 + .13 * u - .08 * (1 - u))], [.0035, .0035])
def cantora(J):
	A = Q.tamborera(J); m = orto(A["walk"][0].mean(0)); k = [(0, 0), (.25, 1), (.95, 1), (1.12, 0)]; e = lambda v: [(t, u * v) for t, u in k]  # noqa: E731
	A["cast"] = acto(A, 28, [("RightArm", X, [(0, 0), (.25, -.9), (.45, -.5), (.65, -.95), (.85, -.5), (1.12, 0)]), ("Spine", X, e(-.16)), ("Neck", X, e(-.28)), ("LeftArm", X, e(-.2))], .4); A["attack"] = A["cast"]; return A

class Anguila:
	"""Latigo hecho con una anguila electrica."""
	def __init__(s): s.m, s.l, s.r = Pieza(2, TINTA), Pieza(14, (.08, .09, .12), True, 7), Pieza(14, (1, .95, .2), False, 4); s.r.o.data.materials[0] = luz((1.0, .9, .15), 1.2)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); t = ctx["t"]; e = ctx.get("est", 0); f = uni(np.cross(d, X)); s.m.poner([p - d * .06, p + d * .05], [.014, .015]); n = np.linspace(0, 1, 14); caida = np.array([0, 0, -1.0]); q = [p + d * (.05 + (.2 + .75 * e) * u) + caida * (.34 * u * u * (1 - e)) + f * (.05 * math.sin(u * 9 - t * 10) * u) for u in n]; s.l.poner(q, [.013 + .012 * math.sin(math.pi * min(1, u * 1.4 + .1)) if u < .7 else .024 * (1.02 - u) / .32 for u in n]); s.r.poner([x + np.array(X) * -.012 + f * .008 for x in q], [.005] * 13 + [.001])
def morea(J):
	A = F.lumen(J); m = orto(A["walk"][0].mean(0))
	for an in ("idle", "walk"): T.pose(A, an, "Right", T.brazo(m, "Right", -.1, -.95, .15), .9)
	return A
def ctx_morea(c, an, t, u, P, mano, ant, mz):
	c["arma"] = (-.05, -.8, .1); c["est"] = 0
	if an in ("attack", "cast"): c["est"] = curva([(0, 0), (.38, .1), (.52, 1), (.7, .9), (1.05, 0)])(t); c["arma"] = np.array([-.05, -.8, .1]) * (1 - c["est"]) + np.array([-.03, -1.0, .02]) * c["est"]; k = curva([(0, 0), (.3, 1), (.4, 1), (.5, 0)])(t); c["arma"] = np.array(c["arma"]) * (1 - k) + np.array([0, .5, .9]) * k

class Perlas(W.Garras):
	"""Guanteletes con una perla en cada puño."""
	def __init__(s): s.v = {q: (Pieza(4, (.95, .95, 1), False, 10), Pieza(3, (.5, .52, .58), True, 9)) for q in ("Right", "Left")}; [x[0].o.data.materials.__setitem__(0, luz((.7, .8, 1.0), .22)) for x in s.v.values()]
	def poner(s, ctx):
		for q, (b, g) in s.v.items(): p = ctx["mano"](q); d = uni(ctx["dir"](q)); g.poner([p - d * .1, p - d * .02, p + d * .03], [.036, .045, .04]); b.poner([p + d * .02, p + d * .04, p + d * .08, p + d * .1], [.028, .046, .044, .015])

class AnclaChica(W.Ancla):
	"""El ancla de Manso, que usa de juguete."""

H.MON.update(arcopapel=T.solo_caida("arquero"), espadapapel=R.yrsa, caligrafo=T.curandera, velas=T.curandera, goro=F.lumen, suri=F.lumen, ren=L.vera, mei=S.sahra,
	perlera=Q.hondera, caballera=U.triton, nacar=T.escudero, medusa=T.curandera, cantora=cantora, morea=morea, coral=S.mole, nacira=R.yrsa, manso=U.buzo, **{q + s: (lambda q: lambda J: H.animaciones(q, J))(q) for q in ("aldeano", "constructor", "granjero") for s in ("_farol", "_hundida")})
H.HERRAMIENTA.update(arcopapel=H.HERRAMIENTA["arquero"], espadapapel=Pliegue, caligrafo=Pincel, velas=Velon, goro=Cruceta, suri=Cometa, ren=Katana, mei=AbanicoHierro, perlera=HondaPerla, nacar=Concha, medusa=Medusa, cantora=Arpa, morea=Anguila, nacira=Perlas, manso=AnclaChica, **{q + s: H.HERRAMIENTA[q] for q in ("constructor", "granjero") for s in ("_farol", "_hundida")})
H.CTX.update(espadapapel=S.ctx_d, caligrafo=T.ctx_curandera, velas=Q.ctx_aurora, suri=ctx_cometa, ren=L.ctx_corte((-.08, -.75, .75), .05), mei=S.ctx_sahra, perlera=Q.ctx_hondera, nacar=T.ctx_escudero, medusa=Q.ctx_aurora, morea=ctx_morea, manso=U.ctx_buzo)
if "arquero" in H.CTX: H.CTX["arcopapel"] = H.CTX["arquero"]
if "arquero" in H.ROTOS: H.ROTOS.add("arcopapel")
V = ("aldeano", "constructor", "granjero")
H.ALTOS.update(arcopapel=204, espadapapel=205, caligrafo=212, velas=196, goro=214, suri=205, ren=214, mei=207, perlera=202, nacar=212, medusa=214, cantora=208, morea=214, coral=222, nacira=206, manso=218, **{q + s: 198 for q in V for s in ("_farol", "_hundida")})
H.ESCS.update(espadapapel=2.7, caligrafo=2.8, velas=2.7, goro=2.6, suri=3.6, ren=3.0, mei=2.7, perlera=2.8, nacar=2.7, medusa=2.8, cantora=2.5, morea=3.4, coral=2.6, nacira=2.6, manso=3.0, **{q + s: 2.8 for q in ("constructor", "granjero") for s in ("_farol", "_hundida")})
H.BRILLO.update({q: M.aclara(1.2, .88) for q in ("arcopapel", "espadapapel", "velas", "suri", "ren", "perlera", "nacar", "medusa", "cantora", "coral", "nacira", "manso", "aldeano_farol", "constructor_farol", "granjero_farol", "aldeano_hundida", "constructor_hundida", "granjero_hundida")}, caligrafo=M.aclara(1.6, .85), goro=M.aclara(1.8, .85), mei=M.aclara(1.5, .85), morea=M.aclara(1.5, .85))
