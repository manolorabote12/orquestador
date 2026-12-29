"""v30, los pueblos del Sol y del Fuego: tropas, heroes y vecinos."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
import hundida as U
import hielo as Q
import razas as R
import lunares as L
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ORO, ACERO

BRONCE, PIEDRA, TIZON = (.55, .33, .10), (.66, .52, .33), (.06, .05, .05)
LAVA = (1.0, .34, .06)

class Cayado:
	"""Baston del embalsamador: vara negra y cruz ansada de oro."""
	def __init__(s): s.m, s.a, s.b = Pieza(3, TIZON), Pieza(11, ORO, True, 7), Pieza(3, ORO, True, 6); s.r = Pieza(2, ORO, True, 6)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .92; f = uni(np.cross(d, X)); s.m.poner([a, p, b], [.013, .014, .012]); s.r.poner([b, b + d * .09], [.015, .012]); s.b.poner([b + d * .085 - f * .07, b + d * .085, b + d * .085 + f * .07], [.016, .011, .016]); c = b + d * .165; s.a.poner([c + (f * math.sin(t) * .045 - d * math.cos(t) * .07) for t in np.linspace(0, 2 * math.pi, 11)], [.011] * 11)

class Cobra:
	"""Vara enroscada por una cobra dorada con el cuello abierto."""
	def __init__(s): s.m, s.c, s.h = Pieza(3, (.2, .1, .05)), Pieza(26, (.12, .5, .22), True, 7), Pieza(5, (.75, .62, .15), True, 8); s.o = Pieza(3, (1, .3, .1), False, 5); s.o.o.data.materials[0] = H.brillo((.5, 1.0, .3), 1.4)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .9; f = uni(np.cross(d, X)); s.m.poner([a, p, b], [.012, .013, .011]); g = np.array(X); k = ctx.get("k", 0)
		s.c.poner([a + d * (.42 + .5 * u) + (f * math.sin(u * 16) + g * math.cos(u * 16)) * .024 * (1 - .4 * u) for u in np.linspace(0, 1, 26)], [.004 + .011 * min(1, u * 3) for u in np.linspace(0, 1, 26)])
		n = -f * (.05 + .05 * k); s.h.poner([b + d * .01, b + d * .06, b + d * .12 + n * .3, b + d * .16 + n * .8, b + d * .165 + n * 1.7], [.014, .04, .046, .024, .008], lado=(1, 0, 0), aplasta=.4); e = b + d * .165 + n * 1.3; s.o.poner([e - X * .02 if False else e - g * .016, e, e + g * .016], [.006, .004, .006])

class Espejo:
	"""Disco de oro bruñido con rayos, sujeto con las dos manos."""
	def __init__(s): s.d, s.a, s.r = Pieza(4, (1, .85, .5), False, 22), Pieza(2, ORO, True, 22), [Pieza(2, ORO, True, 5) for _ in range(12)]; s.d.o.data.materials[0] = H.brillo((.8, .5, .14), .08)
	def poner(s, ctx):
		o = (ctx["mano"]("Left") + ctx["mano"]("Right")) / 2; n = uni(ctx.get("cara", (-.35, -.9, .2))); o = o + n * .05 + np.array([0, 0, .06]); s.d.poner([o - n * .012, o - n * .01, o + n * .014, o + n * .016], [.06, .15, .15, .06]); s.a.poner([o - n * .02, o + n * .008], [.168, .168]); u = uni(np.cross(n, (0, 0, 1))); w = np.cross(u, n)
		for k, y in enumerate(s.r): t = 2 * math.pi * k / 12; q = u * math.cos(t) + w * math.sin(t); y.poner([o + q * .16, o + q * (.235 if k % 2 else .205)], [.016, .001], lado=n, aplasta=.4)
def espejero(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .94), ("walk", .92)): T.pose(A, an, "Left", T.brazo(m, "Left", -.55, -.95, -.12), w); T.pose(A, an, "Right", T.brazo(m, "Right", -.55, -.95, -.12), w)
	k = [(0, 0), (.25, 1), (.95, 1), (1.12, 0)]; e = lambda v: [(t, u * v) for t, u in k]  # noqa: E731
	A["cast"] = acto(A, 28, [("LeftArm", X, e(-.75)), ("RightArm", X, e(-.75)), ("LeftForeArm", X, e(.45)), ("RightForeArm", X, e(.45)), ("Spine", X, e(-.08)), ("Neck", X, e(.08))], .3); A["attack"] = A["cast"]
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.5, -1.0), izq=(-.5, -1.0)); return A
def ctx_espejero(c, an, t, u, P, mano, ant, mz):
	c["cara"] = (-.4, -.75, .45) if an in ("idle", "walk", "run") else ((-.12, -1, .02) if an in ("cast", "attack") else (-.3, -.5, .8))

class Regla:
	"""Vara de medir del arquitecto, con franjas azules y punta de cristal."""
	def __init__(s): s.m = Pieza(2, (.8, .7, .5)); s.f = [Pieza(2, (.05, .25, .6) if k % 2 else ORO, k % 2 == 0, 8) for k in range(7)]; s.p = Pieza(4, (1, .8, .4), False, 4); s.p.o.data.materials[0] = H.brillo((1.0, .66, .2), .75)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.0; s.m.poner([a, b], [.014, .014]); k = 1 + .4 * ctx.get("luz", 0)
		for i, y in enumerate(s.f): o = a + d * (.18 + .13 * i); y.poner([o, o + d * .035], [.018, .018])
		s.p.poner([b, b + d * .05, b + d * .07, b + d * .2 * k], [.02, .042 * k, .042 * k, .001])

class Dagas:
	"""Dos dagas curvas con el filo verde de veneno."""
	COL, FILO = (.12, .1, .12), (.45, .9, .15)
	def __init__(s): s.v = {q: (Pieza(2, (.12, .03, .03)), Pieza(5, s.COL, True, 6), Pieza(5, s.FILO, False, 5)) for q in ("Right", "Left")}; [v[2].o.data.materials.__setitem__(0, H.brillo(s.FILO, .9)) for v in s.v.values()]
	def poner(s, ctx):
		for q, (m, h, f) in s.v.items():
			p = ctx["mano"](q); d = uni(ctx["arma"] if q == "Right" else ctx.get("izq", (.08, -.8, .45))); c = uni(np.cross(X, d)); m.poner([p - d * .06, p + d * .04], [.012, .013]); l = [p + d * (.04 + .27 * u) + c * (.075 * u * u) for u in np.linspace(0, 1, 5)]; h.poner(l, [.016, .026, .025, .017, .001], lado=(1, 0, 0), aplasta=.25); f.poner([x + c * .012 for x in l], [.004, .013, .013, .009, .001], lado=(1, 0, 0), aplasta=.3)
class DagasCeniza(Dagas): COL, FILO = (.05, .05, .06), (1.0, .42, .08)

class Balanza:
	"""Hoja curva de juez cuya guarda es una balanza."""
	def __init__(s): s.e, s.g, s.p, s.c = Pieza(7, (.85, .68, .3), True, 6), Pieza(5, ORO, True, 6), Pieza(2, TIZON), [(Pieza(2, ORO, True, 4), Pieza(3, ORO, True, 10)) for _ in range(2)]; s.e.o.data.materials[0] = H.brillo((.75, .5, .16), .05)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(d, X)); s.p.poner([p - d * .1, p + d * .06], [.014, .014]); b = p + d * .07; g = np.array(X); s.g.poner([b - g * .11, b - g * .05 + d * .02, b, b + g * .05 + d * .02, b + g * .11], [.008, .011, .016, .011, .008])
		for (h, y), sg in zip(s.c, (-1, 1)): o = b + g * .11 * sg; h.poner([o, o - np.array([0, 0, .07])], [.003, .003]); y.poner([o - np.array([0, 0, .065]), o - np.array([0, 0, .072]), o - np.array([0, 0, .088])], [.034, .034, .012])
		s.e.poner([b, b + d * .2, b + d * .3 - f * .02, b + d * .42 - f * .06, b + d * .54 - f * .055, b + d * .64 + f * .0, b + d * .7 + f * .06], [.022, .022, .026, .034, .036, .028, .001], lado=(1, 0, 0), aplasta=.26)

class Pica:
	"""Lanza de auriga con hoja ancha de bronce y cintas rojas."""
	def __init__(s): s.m, s.h, s.c, s.v = Pieza(3, (.3, .15, .06)), Pieza(5, BRONCE, True, 6), Pieza(2, ORO, True), [Pieza(4, (.6, .04, .04), False, 4) for _ in range(2)]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.08; s.m.poner([a, p, b], [.014, .015, .013]); s.c.poner([b - d * .05, b], [.02, .02]); s.h.poner([b, b + d * .05, b + d * .11, b + d * .2, b + d * .32], [.014, .05, .046, .03, .001], lado=(1, 0, 0), aplasta=.3); o = b - d * .05; w = ctx.get("osc", 0)
		for k, y in enumerate(s.v): y.poner([o, o + np.array([.02 * (k * 2 - 1), .07 + .02 * w, -.05]), o + np.array([.03 * (k * 2 - 1), .13, -.1 - .03 * w]), o + np.array([.03 * (k * 2 - 1), .17, -.17])], [.012, .02, .018, .003], lado=(1, 0, 0), aplasta=.2)

class Mortero:
	"""Tubo de bronce corto y ancho, apoyado en la cadera."""
	def __init__(s): s.t, s.b, s.c, s.a = Pieza(6, (.3, .2, .12), True, 12), Pieza(2, (.03, .02, .02), False, 12), Pieza(3, (.16, .08, .04)), [Pieza(2, BRONCE, True, 12) for _ in range(3)]; s.f = Pieza(4, LAVA, False, 8); s.f.o.data.materials[0] = H.brillo((1.0, .42, .08), 1.2)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); up = uni(np.cross(np.cross(d, (0, 0, 1)), d)); q = p + up * .07; s.t.poner([q - d * .16, q - d * .13, q, q + d * .22, q + d * .33, q + d * .36], [.03, .058, .06, .056, .066, .074]); s.b.poner([q + d * .355, q + d * .362], [.056, .056]); s.c.poner([p - d * .02 - up * .04, p + up * .02, q], [.014, .016, .02])
		for y, x in zip(s.a, (-.1, .06, .24)): y.poner([q + d * x, q + d * (x + .025)], [.066, .066])
		k = ctx.get("fogon", 0); s.f.ver(k > .05); s.f.poner([q + d * .37, q + d * (.4 + .04 * k), q + d * (.42 + .1 * k), q + d * (.44 + .22 * k)], [.03, .07 * k + .01, .06 * k + .01, .001])
def ctx_mortero(c, an, t, u, P, mano, ant, mz): T.ctx_ballestero(c, an, t, u, P, mano, ant, mz); c["fogon"] = max(0, 1 - abs(t - .6) / .1) if an == "attack" else 0

class Soplete:
	"""Lanza de fuego: tubo largo con boquilla y manguera a la espalda."""
	def __init__(s): s.t, s.b, s.g, s.m = Pieza(4, (.16, .15, .15), True, 9), Pieza(3, BRONCE, True, 10), Pieza(2, BRONCE, True, 8), Pieza(6, (.08, .05, .04), False, 7); s.f = Pieza(5, LAVA, False, 8); s.f.o.data.materials[0] = H.brillo((1.0, .36, .05), 1.0)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); up = uni(np.cross(np.cross(d, (0, 0, 1)), d)); q = p + up * .02; s.t.poner([q - d * .14, q, q + d * .3, q + d * .42], [.02, .022, .02, .018]); s.b.poner([q + d * .4, q + d * .47, q + d * .52], [.022, .042, .046]); s.g.poner([q + d * .1, q + d * .16], [.034, .034]); e = ctx["lomo"]; a = q - d * .14; s.m.poner([a, a + np.array([0, .08, -.07]), (a + e) / 2 + np.array([0, .06, -.1]), e + np.array([0, .1, -.08]), e + np.array([0, .05, 0]), e], [.012] * 6)
		k = ctx.get("chorro", .25); s.f.poner([q + d * .51, q + d * (.54 + .02 * k), q + d * (.56 + .06 * k), q + d * (.58 + .14 * k), q + d * (.6 + .24 * k)], [.012, .012 + .03 * k, .012 + .034 * k, .008 + .02 * k, .001])
def ctx_soplete(c, an, t, u, P, mano, ant, mz):
	T.ctx_ballestero(c, an, t, u, P, mano, ant, mz); c["arma"] = np.array(c["arma"], float) - (np.array([0, 0, .55]) if an != "death" else 0); c["lomo"] = P[H.ID["Spine1"]] + np.array([0, .14, .02]); c["chorro"] = curva([(0, .2), (.15, 1), (.75, 1), (.95, .2)])(t) * (1 + .15 * math.sin(t * 60)) if an == "attack" else .22 + .06 * math.sin(t * 25)
def lanzallamas(J):
	A = T.ballestero(J); n = 22; ix = np.arange(n) % len(A["idle"][0]); g = A["idle"][0][ix].copy(); r = A["idle"][1][ix].copy()
	for i in range(n): k = math.sin(2 * math.pi * i / n); H.doblar(g[i], "Spine", Z, .26 * k); H.doblar(g[i], "Spine", X, .1); H.doblar(g[i], "Neck", X, -.08)
	A["attack"] = [g, r * 0, {"golpe": 6}]; return A

class Fragua(R.Mazo):
	"""Martillo de fundidor."""
	L, R = .5, .82

class Abanicos:
	"""Dos abanicos de brasas."""
	def __init__(s): s.v = {q: [Pieza(3, LAVA, False, 5) for _ in range(6)] for q in ("Right", "Left")}; s.m = {q: Pieza(2, ORO, True) for q in ("Right", "Left")}; [x.o.data.materials.__setitem__(0, H.brillo((1.0, .2 + .05 * k, .03), .6)) for v in s.v.values() for k, x in enumerate(v)]
	def poner(s, ctx):
		for q, v in s.v.items():
			p = ctx["mano"](q); d = uni(ctx["arma"] if q == "Right" else ctx.get("izq", (.08, -.8, .55))); f = uni(np.cross(X, d)); s.m[q].poner([p - d * .04, p + d * .05], [.014, .012]); w = .06 * ctx.get("osc", 0)
			for k, y in enumerate(v): a = -.85 + 1.7 * k / 5 + w; e = d * math.cos(a) + f * math.sin(a); y.poner([p + d * .03, p + d * .03 + e * .17, p + d * .03 + e * (.3 if k % 2 else .26)], [.008, .03, .002], lado=(1, 0, 0), aplasta=.22)
def sahra(J):
	A = R.yrsa(J); G = [(0, 0), (.2, -.9), (.45, 1.6), (.7, 4.2), (.95, 6.283)]; v = lambda a: [(0, 0), (.2, a), (.85, a), (1.1, 0)]  # noqa: E731
	A["cast"] = acto(A, 28, [("LeftArm", Y, v(-.9)), ("RightArm", Y, v(.9)), ("LeftArm", X, v(-.6)), ("RightArm", X, v(-.6)), ("Spine", X, [(0, 0), (.2, .15), (.5, -.15), (1.1, 0)])], .5); g = A["cast"][0]; k = curva(G)
	for i in range(len(g)): a = k(i / H.FPS); c, s = math.cos(a), math.sin(a); Rz = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]]); g[i] = np.einsum("ij,bjk->bik", Rz, g[i])
	return A
def ctx_sahra(c, an, t, u, P, mano, ant, mz):
	ctx_d(c, an, t, u, P, mano, ant, mz)
	if an == "cast": e = lambda S: uni(P[H.ID[S + "Hand"]] - P[H.ID[S + "ForeArm"]]) + np.array([0, 0, .25]); c["arma"] = e("Right"); c["izq"] = e("Left")  # noqa: E731
ctx_d = L.ctx_corte((-.08, -.95, .55), .05)

class Pico:
	"""Pico de minero con la punta al rojo."""
	def __init__(s): s.m, s.h, s.b = Pieza(2, (.25, .13, .06)), Pieza(9, (.2, .2, .22), True, 6), Pieza(2, (.3, .3, .32), True, 6); s.p = Pieza(3, LAVA, False, 5); s.p.o.data.materials[0] = H.brillo((1.0, .3, .05), .8)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .74; f = uni(np.cross(d, X)); s.m.poner([a, b], [.017, .02]); s.b.poner([b - d * .035, b + d * .045], [.034, .034]); q = [b + f * (.23 * v) - d * (.075 * v * v) for v in np.linspace(-1, 1, 9)]; s.h.poner(q, [.004, .017, .024, .03, .032, .03, .024, .017, .008], lado=(1, 0, 0), aplasta=.7); s.p.poner([q[1], (q[0] + q[1]) / 2, q[0] - (q[1] - q[0]) * .3], [.019, .014, .001])

class Campana:
	"""Maza cuya cabeza es una campana de bronce."""
	def __init__(s): s.m, s.c, s.b, s.a, s.l = Pieza(2, TIZON), Pieza(8, (.6, .36, .14), True, 16), Pieza(4, (.25, .15, .08), True, 8), Pieza(2, ORO, True, 16), Pieza(3, LAVA, False, 12); s.l.o.data.materials[0] = H.brillo((1.0, .5, .15), 1.2)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .6; k = 1 + .06 * ctx.get("k", 0); s.m.poner([a, b], [.016, .018]); s.c.poner([b, b + d * .02, b + d * .05, b + d * .1, b + d * .17, b + d * .22, b + d * .255, b + d * .27], [.02, .05, .068, .076, .086, .102 * k, .124 * k, .128 * k]); s.a.poner([b + d * .19, b + d * .205], [.1, .1]); s.l.poner([b + d * .262, b + d * .266, b + d * .268], [.1, .1, .02]); s.b.poner([b + d * .24, b + d * .29, b + d * .32, b + d * .34], [.01, .02, .032, .012])

def mole(J):
	"""Gigantes sin arma: brazos caidos y un mazazo con los dos puños."""
	A = {"idle": T.quieta(J, "137_41", 3, 40), "walk": T.paso(J, "17_08", 2, 8, .82, .95, 1.8)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .8), ("walk", .5)):
		for L_ in ("Right", "Left"): T.pose(A, an, L_, T.brazo(m, L_, -.05, -.28, 0), w)
	b = [(0, 0), (.4, -2.5), (.62, -2.75), (.82, -.55), (1.0, -.45), (1.45, 0)]; f = [(0, 0), (.4, .5), (.62, .55), (.82, .15), (1.0, .1), (1.45, 0)]
	A["attack"] = acto(A, 36, [("RightArm", X, b), ("LeftArm", X, b), ("RightForeArm", X, f), ("LeftForeArm", X, f), ("Spine", X, [(0, 0), (.5, -.35), (.62, -.38), (.82, .55), (1.0, .5), (1.45, 0)]), ("Neck", X, [(0, 0), (.6, .2), (.82, -.35), (1.45, 0)])], .82)
	A["hurt"] = T.herida(A); A["death"] = T.caida(J, .72); T.embiste(J, A, m, izq=(-.35, -.7), der=(-.35, -.7), vel=.72); return A

GR = lambda k: M.grietas((1.0, .35, .06), k)  # noqa: E731
H.MON.update(salvera=T.solo_caida("arquero"), embalsamador=T.curandera, cobrera=T.curandera, espejero=espejero, camellera=U.triton, colosol=mole, imhet=T.curandera, selka=R.yrsa, horan=L.vera, ramsa=Q.tarrak,
	mortero=T.ballestero, lanzallamas=lanzallamas, fundidor=U.buzo, ceniza=R.yrsa, escoria=mole, sahra=sahra, golo=U.buzo, brida=U.buzo, **{q + s: (lambda q: lambda J: H.animaciones(q, J))(q) for q in ("aldeano", "constructor", "granjero") for s in ("_sol", "_fuego")})
H.HERRAMIENTA.update(salvera=H.HERRAMIENTA["arquero"], embalsamador=Cayado, cobrera=Cobra, espejero=Espejo, imhet=Regla, selka=Dagas, horan=Balanza, ramsa=Pica, mortero=Mortero, lanzallamas=Soplete, fundidor=Fragua, ceniza=DagasCeniza, sahra=Abanicos, golo=Pico, brida=Campana, **{q + s: H.HERRAMIENTA[q] for q in ("constructor", "granjero") for s in ("_sol", "_fuego")})
H.CTX.update(embalsamador=T.ctx_curandera, cobrera=T.ctx_curandera, imhet=Q.ctx_aurora, espejero=ctx_espejero, selka=ctx_d, horan=L.ctx_corte((-.08, -.55, .9), .12), ramsa=Q.ctx_tarrak, mortero=ctx_mortero, lanzallamas=ctx_soplete, fundidor=U.ctx_buzo, ceniza=ctx_d, sahra=ctx_sahra, golo=U.ctx_buzo, brida=U.ctx_buzo)
if "arquero" in H.CTX: H.CTX["salvera"] = H.CTX["arquero"]
if "arquero" in H.ROTOS: H.ROTOS.add("salvera")
H.ALTOS.update(salvera=203, embalsamador=214, cobrera=203, espejero=212, colosol=275, imhet=206, selka=210, horan=222, ramsa=212, mortero=203, lanzallamas=210, fundidor=208, ceniza=204, escoria=270, sahra=208, golo=206, brida=212, **{q + s: 198 for q in ("aldeano", "constructor", "granjero") for s in ("_sol", "_fuego")})
H.ESCS.update(embalsamador=2.7, cobrera=2.7, espejero=2.5, colosol=2.6, imhet=2.9, selka=2.7, horan=2.9, ramsa=3.2, mortero=2.6, lanzallamas=2.8, fundidor=2.7, ceniza=2.7, escoria=2.6, sahra=2.7, golo=2.8, brida=2.8, **{q + s: 2.8 for q in ("constructor", "granjero") for s in ("_sol", "_fuego")})
H.BRILLO.update({q: M.aclara(1.12, .85) for q in ("salvera", "embalsamador", "cobrera", "espejero", "imhet", "selka", "horan", "ramsa", "aldeano_sol", "constructor_sol", "granjero_sol")}, **{q: M.aclara(1.5, .85) for q in ("mortero", "lanzallamas", "ceniza", "golo", "brida", "aldeano_fuego", "constructor_fuego", "granjero_fuego")}, colosol=M.aclara(.82, .95, .8), fundidor=M.varios(M.aclara(1.5, .88), GR(1.0)), sahra=M.varios(M.aclara(1.4, .88), GR(1.2)), escoria=M.varios(M.aclara(1.15, .95), GR(1.3)))
H.AJ.update(colosol={"brazo": [(.125, .775), (.165, .6), (.185, .47), (.185, .405)]})
H.AJ.update(escoria={"brazo": [(.2, .79), (.275, .6), (.3, .44), (.3, .36)]})
