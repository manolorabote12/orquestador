"""v33, los pueblos del Viento y los Hijos de la Luna."""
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
import farolmar as FM
from costa import acto, X, Y, Z
from hacer import Pieza, uni, curva, orto, ORO, ACERO, MADERA

PLATA, NOCHE, CIELO = (.75, .78, .86), (.05, .05, .1), (.25, .6, .85)
luz = H.brillo

class DobleLanza:
	"""Lanza de dos puntas con cintas que marcan el giro."""
	def __init__(s): s.m, s.h, s.c = Pieza(3, (.75, .72, .66)), [Pieza(4, PLATA, True, 6) for _ in range(2)], [Pieza(6, c, False, 4) for c in (CIELO, (.95, .95, 1), CIELO, (.95, .95, 1))]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a, b = p - d * .52, p + d * .52; s.m.poner([a, p, b], [.013, .016, .013]); t = ctx["t"]
		for y, o, e in ((s.h[0], b, d), (s.h[1], a, -d)): y.poner([o, o + e * .05, o + e * .1, o + e * .26], [.013, .042, .036, .001], lado=(1, 0, 0), aplasta=.3)
		v = -np.array(ctx.get("estela", (0, -.3, -.6)), float)
		for k, y in enumerate(s.c): o = b if k < 2 else a; y.poner([o + v * .06 * i + np.array([.02 * (k % 2 * 2 - 1), 0, .015 * math.sin(t * 9 + i + k)]) for i in range(6)], [.006, .017, .017, .014, .01, .002], lado=(1, 0, 0), aplasta=.25)
def remolino(J):
	A = U.triton(J); v = lambda a: [(0, 0), (.15, a), (.8, a), (1.0, 0)]  # noqa: E731
	A["attack"] = acto(A, 26, [("RightArm", X, v(-1.45)), ("RightForeArm", X, v(-.2)), ("LeftArm", X, v(-.9)), ("Spine", X, v(.1))], .45); g = A["attack"][0]; k = curva([(0, 0), (.15, .2), (.8, 6.08), (1.0, 6.283)])
	for i in range(len(g)): a = k(i / H.FPS); c, s = math.cos(a), math.sin(a); g[i] = np.einsum("ij,bjk->bik", np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]]), g[i])
	A["cast"] = A["attack"]; return A
def ctx_remolino(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; c["arma"] = (-.04, -.2 + .04 * k, 1.0)
	if an in ("attack", "cast"): w = curva([(0, 0), (.15, 1), (.8, 1), (1.0, 0)])(t); f = uni(P[H.ID["RightHand"]] - P[H.ID["RightForeArm"]]); f[2] = .05; c["arma"] = np.array([-.04, -.2, 1.0]) * (1 - w) + f * w; c["estela"] = np.cross((0, 0, 1), f)
	elif an == "run": c["arma"] = (-.05, -1.0, .2)
	elif an == "death": q = min(1, t / .8); c["arma"] = np.array([-.04, -.2, 1.0]) * (1 - q) + np.array([-.3, -1, .05]) * q

class Gaita:
	"""Gaita de tartan: el fuelle bajo el brazo y tres roncones al hombro."""
	def __init__(s): s.f, s.r, s.a, s.p = Pieza(7, (.08, .3, .14), False, 12), [Pieza(4, NOCHE, False, 7) for _ in range(3)], [Pieza(2, (.9, .88, .8), False, 7) for _ in range(3)], Pieza(3, NOCHE, False, 6)
	def poner(s, ctx):
		o = ctx["mano"]("Left") + np.array([.02, .1, .02]); k = 1 + .12 * math.sin(ctx["t"] * 6) + .15 * ctx.get("bum", 0); d = uni(np.array([0, -.75, -.25])); s.f.poner([o - d * .16, o - d * .12, o - d * .05, o, o + d * .06, o + d * .11, o + d * .14], [.015, .06 * k, .088 * k, .092 * k, .08 * k, .05, .012]); w = uni(np.array([0, .35, 1.0]))
		for i, (y, a) in enumerate(zip(s.r, s.a)): e = uni(w + np.array([.16 * (i - 1), .08 * (i - 1), 0])); L_ = .42 - .06 * abs(i - 1); y.poner([o + e * .06, o + e * L_ * .5, o + e * L_ * .9, o + e * L_], [.011, .012, .015, .021]); a.poner([o + e * L_ * .62, o + e * L_ * .68], [.018, .018])
		b = ctx["mano"]("Right"); s.p.poner([o + d * .13, b, b + uni(np.array([0, -.4, -1])) * .14], [.011, .011, .018])

class Sonajas:
	"""Baston de monje con aros que suenan."""
	def __init__(s): s.m, s.a, s.r = Pieza(3, MADERA), Pieza(11, ORO, True, 7), [Pieza(9, ORO, True, 5) for _ in range(4)]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .95; f = uni(np.cross(d, X)); s.m.poner([a, p, b], [.014, .015, .013]); c = b + d * .09; s.a.poner([c + f * math.sin(t) * .085 - d * math.cos(t) * .1 for t in np.linspace(-2.9, 2.9, 11)], [.011] * 11); j = .03 * math.sin(ctx["t"] * 13) * (1 + ctx.get("luz", 0) * 2)
		for k, y in enumerate(s.r): sg = 1 if k < 2 else -1; o = c + f * sg * (.075 + .012 * (k % 2)) + d * (.02 - .05 * (k % 2)) - np.array([0, 0, .03]) + f * j; y.poner([o + f * math.cos(t) * .026 + np.array([0, 0, 1.0]) * math.sin(t) * .034 for t in np.linspace(0, 2 * math.pi, 9)], [.0055] * 9)

class LanzaCometas(T.Ballesta):
	"""Ballesta que dispara cometas."""
	def __init__(s): super().__init__(); s.k = Pieza(3, (.9, .3, .12), False, 4); s.q = Pieza(5, (.98, .85, .2), False, 4); s.x = Pieza(2, (.98, .85, .2), False, 4)
	def poner(s, ctx):
		super().poner(ctx); p = ctx["mano"]("Right"); d = uni(ctx["arma"]); up = uni(np.cross(np.cross(d, (0, 0, 1)), d)); g = uni(np.cross(d, up)); v = ctx.get("tensa", 1) > .5; o = p + up * .06 + d * .34; [y.ver(v) for y in (s.k, s.q, s.x)]; s.k.poner([o - d * .16, o + d * .03, o + d * .13], [.002, .12, .002], lado=uni(up + g * .3), aplasta=.08); s.x.poner([o - d * .16, o + d * .13], [.005, .005]); t = ctx["t"]; s.q.poner([o - d * (.16 + .05 * i) + up * .015 * math.sin(t * 7 + i) for i in range(5)], [.004, .013, .011, .008, .001])

class Cartas:
	"""Un abanico de cartas certificadas en cada mano."""
	def __init__(s): s.v = {q: [(Pieza(2, (.93, .9, .82), False, 4), Pieza(2, (.7, .08, .08), False, 6)) for _ in range(4)] for q in ("Right", "Left")}
	def poner(s, ctx):
		for q, v in s.v.items():
			p = ctx["mano"](q); d = uni(ctx["arma"] if q == "Right" else ctx.get("izq", (.08, -.8, .55))); f = uni(np.cross(X, d))
			for k, (c, l) in enumerate(v): a = -.55 + .37 * k; e = d * math.cos(a) + f * math.sin(a); n = np.array([.006 * (k - 1.5), 0, 0]); c.poner([p + e * .05 + n, p + e * .21 + n], [.055, .055], lado=(1, 0, 0), aplasta=.06); l.poner([p + e * .13 + n - np.array([.008, 0, 0]), p + e * .13 + n - np.array([.013, 0, 0])], [.014, .012])

class Veleta:
	"""Pararrayos con veleta de gallo y una chispa en la punta."""
	def __init__(s): s.m, s.f, s.p, s.c, s.l = Pieza(3, (.5, .32, .12), True), Pieza(4, ORO, True, 5), Pieza(3, ORO, True, 5), [Pieza(4, PLATA, True, 9) for _ in range(3)], Pieza(4, (.6, .8, 1), False, 6); s.l.o.data.materials[0] = luz((.4, .65, 1.0), 1.4)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .98; s.m.poner([a, p, b], [.013, .014, .011]); t = ctx["t"] * 3 + 6 * ctx.get("k", 0); e = np.array([math.sin(t) * .9, -math.cos(t), 0]); o = b - d * .05; s.f.poner([o - e * .13, o, o + e * .11, o + e * .17], [.006, .007, .006, .001]); s.p.poner([o + e * .1, o + e * .115, o + e * .18], [.004, .035, .001]); k = 1 + 1.3 * ctx.get("k", 0); s.l.poner([b, b + d * .025, b + d * .05, b + d * .09 * k], [.006, .022 * k, .018 * k, .001])
		for i, y in enumerate(s.c): q = 2 * math.pi * i / 3 - t * 1.5; h = np.array([math.cos(q), math.sin(q), 0]); c = b - d * .16 + h * .075; y.poner([c - h * .01, c, c + np.array([-h[1], h[0], 0]) * .02, c + np.array([-h[1], h[0], 0]) * .03], [.008, .022, .024, .02])

class Hoz(L.Guadana):
	"""Guadaña de plata del segador."""
	COL, BR = (.72, .78, .95), (.5, .62, 1.0)

class EspejoPlata(S.Espejo):
	def __init__(s): super().__init__(); s.d.o.data.materials[0] = luz((.4, .5, .7), .04); [x.o.data.materials.__setitem__(0, H.material(PLATA, True)) for x in [s.a, *s.r]]

class Semilla:
	"""Cayado del sembrador: ramas de plata y cristales que brotan."""
	def __init__(s): s.m, s.r, s.c = Pieza(4, (.45, .45, .55), True), [Pieza(4, (.45, .45, .55), True, 5) for _ in range(3)], [Pieza(4, (.6, .65, 1), False, 5) for _ in range(6)]; [x.o.data.materials.__setitem__(0, luz((.45, .5, 1.0) if k % 2 else (.7, .45, 1.0), .35)) for k, x in enumerate(s.c)]
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * .88; f = uni(np.cross(d, X)); g = np.array(X); s.m.poner([a, a + d * .4 + f * .01, p, b], [.016, .015, .015, .012]); k = 1 + .5 * ctx.get("luz", 0)
		for i, y in enumerate(s.r): e = f * math.cos(2.1 * i) + g * math.sin(2.1 * i); q = [b - d * .05, b + d * .03 + e * .05, b + d * .1 + e * .06, b + d * .16 + e * .03]; y.poner(q, [.01, .009, .007, .003]); [s.c[2 * i + j].poner([o, o + h * .03 * k, o + h * .05 * k, o + h * .1 * k], [.006, .02 * k, .018 * k, .001]) for j, (o, h) in enumerate(((q[3], uni(d + e * .2)), (q[1], uni(e + d * .5))))]

class Candil:
	"""Candil de noche que cuelga de la mano."""
	def __init__(s): s.g, s.b, s.v, s.t = Pieza(7, ORO, True, 5), Pieza(3, ORO, True, 9), Pieza(5, (1, .85, .6), False, 9), Pieza(3, ORO, True, 9); s.v.o.data.materials[0] = luz((1.0, .6, .25), .5)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); j = .1 * math.sin(ctx["t"] * 3); d = uni(np.array(ctx.get("cuelga", (0, j, -1)), float)); f = uni(np.cross(d, X)); s.g.poner([p + d * (.05 - .05 * math.cos(t)) * 1.0 + f * math.sin(t) * .04 for t in np.linspace(-2.2, 2.2, 7)], [.005] * 7); o = p + d * .1; s.t.poner([o - d * .01, o + d * .02, o + d * .035], [.01, .042, .045]); k = 1 + .15 * ctx.get("k", 0); s.v.poner([o + d * .035, o + d * .06, o + d * .1, o + d * .14, o + d * .155], [.034, .05 * k, .056 * k, .048 * k, .034]); s.b.poner([o + d * .155, o + d * .17, o + d * .19], [.045, .05, .03])
def ctx_candil(c, an, t, u, P, mano, ant, mz):
	if an in ("attack", "cast"): c["k"] = curva([(0, 0), (.35, 1), (.75, 1), (1.1, 0)])(t); c["cuelga"] = (0, -.6 * c["k"], -1 + .3 * c["k"])

class Telescopio:
	"""Telescopio de laton que usa de baston y de maza."""
	def __init__(s): s.t, s.a, s.l = [Pieza(2, c, True, 10) for c in ((.12, .12, .3), ORO, (.12, .12, .3))], [Pieza(2, ORO, True, 10) for _ in range(4)], Pieza(3, (.6, .75, 1), False, 10); s.l.o.data.materials[0] = luz((.5, .65, 1.0), .8)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; z = (.0, .36, .68, .98); r = (.018, .026, .036); [y.poner([a + d * z[i], a + d * z[i + 1]], [r[i], r[i]]) for i, y in enumerate(s.t)]; [y.poner([a + d * (x - .012), a + d * (x + .012)], [q, q]) for y, x, q in zip(s.a, (.01, .36, .68, .97), (.024, .033, .043, .046))]; b = a + d * .98; k = 1 + .5 * ctx.get("k", 0); s.l.poner([b, b + d * .012 * k, b + d * .02 * k], [.034, .03 * k, .006])

class Agujas:
	"""Dos agujas de coser enormes unidas por un hilo de luz."""
	def __init__(s): s.v = {q: (Pieza(4, PLATA, True, 6), Pieza(7, PLATA, True, 5)) for q in ("Right", "Left")}; s.h = Pieza(10, (.8, .7, 1), False, 4); s.h.o.data.materials[0] = luz((.6, .45, 1.0), 1.0)
	def poner(s, ctx):
		E = []
		for q, (m, o) in s.v.items(): p = ctx["mano"](q); d = uni(ctx["arma"] if q == "Right" else ctx.get("izq", (.08, -.85, .4))); a = p - d * .16; m.poner([a, p, p + d * .34, p + d * .56], [.01, .012, .009, .001]); f = uni(np.cross(X, d)); o.poner([a - d * .035 + f * math.sin(t) * .016 - d * math.cos(t) * .035 for t in np.linspace(0, 2 * math.pi, 7)], [.005] * 7); E.append(a - d * .05)
		t = ctx["t"]; s.h.poner([E[0] * (1 - u) + E[1] * u + np.array([.05 * math.sin(math.pi * u), .12 * math.sin(math.pi * u), -.22 * math.sin(math.pi * u) + .02 * math.sin(t * 5 + u * 6)]) for u in np.linspace(0, 1, 10)], [.0045] * 10)

H.MON.update(nube=T.solo_caida("arquero"), pastora=U.triton, remolino=remolino, gaitera=FM.cantora, vendaval=T.curandera, pio=W.con_cast(T.ballestero), lino=R.yrsa, abril=R.nefru,
	cristalera=T.solo_caida("arquero"), lancera=U.triton, guardaluna=S.mole, segador=L.lunar, espejista=S.espejero, sembrador=T.curandera, nana=F.lumen, celso=R.nefru, hila=R.yrsa, **{q + s: (lambda q: lambda J: H.animaciones(q, J))(q) for q in ("aldeano", "constructor", "granjero") for s in ("_cielo", "_luna")})
H.HERRAMIENTA.update(nube=H.HERRAMIENTA["arquero"], cristalera=H.HERRAMIENTA["arquero"], remolino=DobleLanza, gaitera=Gaita, vendaval=Sonajas, pio=LanzaCometas, lino=Cartas, abril=Veleta, segador=Hoz, espejista=EspejoPlata, sembrador=Semilla, nana=Candil, celso=Telescopio, hila=Agujas, **{q + s: H.HERRAMIENTA[q] for q in ("constructor", "granjero") for s in ("_cielo", "_luna")})
H.CTX.update(remolino=ctx_remolino, vendaval=Q.ctx_aurora, pio=W.como(T.ctx_ballestero), lino=S.ctx_d, abril=R.ctx_nefru, segador=H.CTX["lunar"], espejista=S.ctx_espejero, sembrador=Q.ctx_aurora, nana=ctx_candil, celso=R.ctx_nefru, hila=S.ctx_d)
for q in ("nube", "cristalera"):
	if "arquero" in H.CTX: H.CTX[q] = H.CTX["arquero"]
	if "arquero" in H.ROTOS: H.ROTOS.add(q)
V = ("aldeano", "constructor", "granjero")
H.ALTOS.update(nube=207, remolino=207, gaitera=207, vendaval=210, pio=206, lino=208, abril=207, cristalera=206, guardaluna=270, segador=216, espejista=207, sembrador=212, nana=212, celso=222, hila=207, **{q + s: 198 for q in V for s in ("_cielo", "_luna")})
H.ESCS.update(remolino=3.0, gaitera=2.5, vendaval=2.8, pio=2.6, lino=2.6, abril=2.8, guardaluna=2.6, segador=3.0, espejista=2.5, sembrador=2.8, nana=2.5, celso=2.8, hila=2.8, **{q + s: 2.8 for q in ("constructor", "granjero") for s in ("_cielo", "_luna")})
H.BRILLO.update({q: M.aclara(1.2, .88) for q in ("nube", "remolino", "gaitera", "vendaval", "pio", "lino", "guardaluna", "espejista", "nana", "aldeano_cielo", "constructor_cielo", "granjero_cielo", "aldeano_luna", "granjero_luna")}, **{q: M.aclara(1.7, .86) for q in ("abril", "cristalera", "segador", "sembrador", "celso", "hila", "constructor_luna")})
