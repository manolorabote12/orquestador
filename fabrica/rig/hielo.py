"""v28, el pueblo del Hielo: hondera, trampero, chaman de la aurora, tamborera, Uki, Siku, Tarrak, Nanuq y los vecinos."""
import math
import numpy as np
import hacer as H
import monstruos as M
import tropas as T
import hundida as U
import farol as F
import razas as R
from lunares import TAJO_V, ctx_corte
from costa import acto, Arpon, X, Y, Z
from hacer import Pieza, uni, curva, orto, ACERO

HUESO, CUERO, HIELO = (.78, .72, .6), (.2, .11, .06), (.55, .85, 1.0)

class Honda:
	"""Honda de cuero que gira sobre la cabeza con una piedra de hielo dentro."""
	def __init__(s): s.c = Pieza(5, CUERO, False, 5); s.p = Pieza(4, HIELO, False, 7); s.p.o.data.materials[0] = H.brillo((.45, .8, 1.0), .5)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); L = ctx.get("L", .22); q = p + d * L; s.c.poner([p, p + d * L * .3 + np.array([0, 0, -.01]), p + d * L * .6 + np.array([0, 0, -.012]), q - d * .02, q + d * .015], [.006, .006, .006, .014, .012]); s.p.ver(ctx.get("lleva", True)); s.p.poner([q - d * .028, q - d * .012, q + d * .014, q + d * .03], [.008, .03, .03, .008])

def hondera(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0)); T.pose(A, "idle", "Right", T.brazo(m, "Right", -.1, -.5, .12), .93); T.pose(A, "idle", "Left", T.brazo(m, "Left", -.15, -.8, .12), .9)
	A["attack"] = acto(A, 30, [("RightArm", X, [(0, 0), (.25, -2.3), (.62, -2.4), (.78, -1.0), (.9, -.9), (1.25, 0)]), ("RightForeArm", X, [(0, 0), (.25, -.35), (.62, -.5), (.78, .35), (1.25, 0)]), ("LeftArm", X, [(0, 0), (.3, -1.0), (.62, -1.1), (.8, .3), (1.25, 0)]), ("Spine", Z, [(0, 0), (.4, -.4), (.62, -.45), (.78, .45), (.95, .4), (1.25, 0)]), ("Spine", X, [(0, 0), (.4, -.14), (.78, .24), (1.25, 0)]), ("Neck", Z, [(0, 0), (.5, .3), (.78, -.3), (1.25, 0)])], .74)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -.9), izq=(-.1, -.9)); return A
def ctx_hondera(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; c["arma"] = (.02, .12 * k, -1)
	if an == "attack":
		if t < .22 or t > 1.05: c["arma"] = (.02, .1, -1)
		elif t < .7: w = t * 21; c["arma"] = (math.cos(w), math.sin(w), .15); c["L"] = .26
		else: c["arma"] = (0, -1, -.25 - (t - .7)); c["L"] = .3
		c["lleva"] = t < .74 or t > 1.12
	elif an == "run": c["arma"] = (0, .7, -.7)
	elif an == "death": c["arma"] = (0, -.6, -.4)

class Garrote(R.Mazo):
	"""Maza de hueso con piedra atada."""
	def __init__(s): super().__init__(); s.m.o.data.materials[0] = H.material(HUESO, False); s.c.o.data.materials[0] = H.material((.3, .33, .38), False); s.e.o.data.materials[0] = H.material((.3, .33, .38), False); [x.o.data.materials.__setitem__(0, H.material(CUERO, False)) for x in s.b]

class BastonAurora:
	"""Vara con craneo de buho y una llama verde."""
	def __init__(s): s.m, s.h, s.l = Pieza(4, (.14, .1, .08)), Pieza(4, HUESO, False, 8), Pieza(4, (.3, 1, .6), False, 8); s.l.o.data.materials[0] = H.brillo((.25, 1.0, .6), 1.6)
	def poner(s, ctx): p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; b = a + d * 1.0; k = 1 + .5 * ctx.get("luz", 0); s.m.poner([a, p, p + (b - p) * .6, b], [.012, .014, .013, .012]); s.h.poner([b - d * .02, b + d * .01, b + d * .05, b + d * .07], [.012, .034, .04, .012]); q = b + d * .1; s.l.poner([q - d * .02, q + d * .01, q + d * .05 * k, q + d * .1 * k], [.012, .032 * k, .026 * k, .002])
def ctx_aurora(c, an, t, u, P, mano, ant, mz):
	T.ctx_curandera(c, an, t, u, P, mano, ant, mz); c["luz"] = curva([(0, 0), (.3, 1), (.85, 1), (1.12, 0)])(t) if an == "cast" else .15 * c["osc"]

class Tambor:
	"""Pandero grande de piel en la izquierda y baqueta de hueso en la derecha."""
	def __init__(s): s.p, s.a, s.b, s.c = Pieza(4, (.72, .58, .4), False, 20), Pieza(2, (.35, .1, .06), False, 20), Pieza(2, HUESO), Pieza(3, (.8, .2, .15), False, 7)
	def poner(s, ctx):
		q = ctx["mano"]("Left"); n = uni(ctx.get("cara", (-.55, -.8, .1))); g = q + np.array([0, -.03, .06]) - n * .01; v = .012 * ctx.get("bum", 0); s.p.poner([g - n * .02, g - n * .018, g + n * (.018 - v), g + n * (.02 - v)], [.1, .148, .148, .1]); s.a.poner([g - n * .026, g + n * .014], [.156, .156])
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); s.b.poner([p - d * .05, p + d * .17], [.01, .009]); s.c.poner([p + d * .16, p + d * .19, p + d * .22], [.016, .03, .012])
def tamborera(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .93), ("walk", .88)): T.pose(A, an, "Left", T.brazo(m, "Left", -.75, -1.0, .12), w); T.pose(A, an, "Right", T.brazo(m, "Right", -.35, -1.0, .1), w)
	g = lambda a, b: [(0, 0), (.16, a), (.27, b), (.42, a), (.53, b), (.7, a * 1.4), (.84, b * 1.15), (1.05, 0)]  # noqa: E731
	A["cast"] = acto(A, 26, [("RightArm", X, g(-1.0, -.25)), ("RightForeArm", X, g(-.35, .25)), ("Spine", Z, g(-.2, .16)), ("Spine", X, g(-.1, .12)), ("Neck", X, g(-.12, .14)), ("LeftArm", X, g(-.12, .08))], .27); A["attack"] = A["cast"]
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.2, -1.0), izq=(-.6, -1.0)); return A
def ctx_tambor(c, an, t, u, P, mano, ant, mz):
	c["arma"] = (.45, -.8, .25)
	if an in ("cast", "attack"): c["bum"] = max(0, 1 - min(abs(t - x) for x in (.27, .53, .84)) / .08); c["arma"] = (.5, -.75, .1 - .5 * c["bum"])

class Cana:
	"""Cana de pescar muy larga con sedal y anzuelo que brilla."""
	def __init__(s): s.m, s.s, s.a = Pieza(6, (.28, .16, .08)), Pieza(6, (.85, .9, .95), False, 4), Pieza(5, ACERO, True, 5); s.a.o.data.materials[0] = H.brillo((.7, .9, 1.0), .7)
	def poner(s, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); f = uni(np.cross(X, d)); a = p - d * .16; L = 1.05; c = ctx.get("comba", .1); P = [a] + [a + d * L * q - f * c * q ** 3 * .5 for q in (.25, .45, .65, .85, 1)]; s.m.poner(P, [.016, .014, .011, .009, .006, .004]); q0 = P[-1]; q1 = np.array(ctx.get("cae", q0 + np.array([0, -.02, -.42]))); S = [q0 * (1 - w) + q1 * w + np.array([0, 0, -.05 * math.sin(math.pi * w)]) for w in np.linspace(0, 1, 6)]; s.s.poner(S, [.0028] * 6); s.a.poner([q1, q1 + [0, 0, -.03], q1 + [0, -.022, -.045], q1 + [0, -.036, -.028], q1 + [0, -.032, -.014]], [.005, .006, .006, .005, .001])
def uki(J):
	A = {"idle": T.quieta(J), "walk": T.paso(J, "142_07", 5, 12)}; m = orto(A["walk"][0].mean(0)); q = T.brazo(m, "Right", -.2, -1.1, .1)
	for an, w in (("idle", .93), ("walk", .85)): T.pose(A, an, "Right", q, w)
	T.pose(A, "idle", "Left", T.brazo(m, "Left", -.35, -1.0, .05), .9); a = [(0, 0), (.3, -1.5), (.42, -1.6), (.58, -.15), (.75, -.1), (1.2, 0)]
	A["attack"] = acto(A, 29, [("RightArm", X, a), ("RightForeArm", X, [(0, 0), (.36, -.5), (.58, .6), (1.2, 0)]), ("LeftArm", X, a), ("Spine", X, [(0, 0), (.36, -.24), (.58, .24), (.8, .18), (1.2, 0)]), ("Neck", X, [(0, 0), (.36, .15), (.58, -.15), (1.2, 0)])], .6)
	A["cast"] = acto(A, 30, [("RightArm", X, [(0, 0), (.4, -2.0), (.55, -2.1), (.75, -.4), (1.25, 0)]), ("LeftArm", X, [(0, 0), (.4, -2.2), (.55, -2.3), (.75, -.5), (1.25, 0)]), ("Spine", X, [(0, 0), (.5, -.3), (.75, .32), (1.25, 0)]), ("Spine", Z, [(0, 0), (.5, -.3), (.75, .25), (1.25, 0)])], .74)
	A["hurt"] = T.herida(A, 10); A["death"] = T.caida(J, 1.0); T.embiste(J, A, m, der=(-.1, -1.0)); return A
def ctx_uki(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; c["arma"] = (-.05, -.55, .85 + .03 * k); c["comba"] = .12
	if an in ("attack", "cast"):
		g = .58 if an == "attack" else .74; w = curva([(0, 0), (g - .2, 1), (g - .06, 1), (g, 0), (2, 0)])(t); z = curva([(0, 0), (g - .06, 0), (g + .04, 1), (g + .3, .8), (1.22, 0)])(t); c["arma"] = np.array([-.05, -.55, .85]) * (1 - w) * (1 - z) + np.array([-.02, .75, .75]) * w + np.array([-.03, -1.0, .28]) * z; c["comba"] = .12 - .35 * w + .3 * z
		if z > .3: p = mano("Right") + uni(c["arma"]) * .9; c["cae"] = p + np.array([0, -.4 * z, -.5 * z])
	elif an == "run": c["arma"] = (-.05, .5, .8)
	elif an == "death": q = min(1, t / .8); c["arma"] = np.array([-.05, -.55, .85]) * (1 - q) + np.array([-.35, -1, .06]) * q

class Cincel(R.Hachas):
	"""Martillo de escultora y cincel de hielo."""
	def __init__(s): super().__init__(); s.v["Left"][1].o.data.materials[0] = H.brillo((.45, .8, 1.0), .5); s.v["Right"][1].o.data.materials[0] = H.material((.35, .38, .45), True)

class ArponGrande(Arpon):
	"""El arpon de ballenas, casi un mastil."""
	def __init__(s): super().__init__(); [x.o.data.materials.__setitem__(0, H.brillo((.75, .82, .9), .1)) for x in (s.p, s.g, s.h)]
def tarrak(J):
	A = U.triton(J); s = lambda a, b: [(0, 0), (.36, a), (.52, a), (.64, b), (.85, b), (1.25, 0)]  # noqa: E731
	A["cast"] = acto(A, 30, [("Spine", Z, s(-.6, .5)), ("Spine", X, s(-.25, .4)), ("RightArm", X, s(-1.9, -.9)), ("RightForeArm", X, s(-.5, .9)), ("LeftArm", X, s(-1.2, .3)), ("Neck", Z, s(.4, -.3))], .62); return A
def ctx_tarrak(c, an, t, u, P, mano, ant, mz):
	U.ctx_triton(c, an, t, u, P, mano, ant, mz)
	if an == "cast": w = curva([(0, 0), (.3, 1), (.95, 1), (1.25, 0)])(t); c["arma"] = np.array([-.05, -.14, 1.0]) * (1 - w) + np.array([-.04, -1.0, .1]) * w

H.MON.update(hondera=hondera, trampero=U.buzo, aurora=T.curandera, tamborera=tamborera, uki=uki, siku=R.yrsa, tarrak=tarrak, nanuq=F.lumen, jinetelobo=U.triton,
	**{q + "_hielo": (lambda q: lambda J: H.animaciones(q, J))(q) for q in ("aldeano", "constructor", "granjero")})
H.HERRAMIENTA.update(hondera=Honda, trampero=Garrote, aurora=BastonAurora, tamborera=Tambor, uki=Cana, siku=Cincel, tarrak=ArponGrande, constructor_hielo=H.HERRAMIENTA["constructor"], granjero_hielo=H.HERRAMIENTA["granjero"])
H.CTX.update(hondera=ctx_hondera, trampero=U.ctx_buzo, aurora=ctx_aurora, tamborera=ctx_tambor, uki=ctx_uki, siku=ctx_corte((-.08, -.95, .55), .05), tarrak=ctx_tarrak)
for q in ("constructor", "granjero"):
	if q in H.CTX: H.CTX[q + "_hielo"] = H.CTX[q]
H.ALTOS.update(hondera=198, trampero=200, aurora=210, tamborera=196, uki=205, siku=206, tarrak=228, nanuq=196, aldeano_hielo=196, constructor_hielo=198, granjero_hielo=196)
H.ESCS.update(hondera=2.8, trampero=2.7, aurora=2.8, tamborera=2.4, uki=3.3, siku=2.8, tarrak=3.2, nanuq=2.5, constructor_hielo=2.6, granjero_hielo=2.8)
H.BRILLO.update({q: M.aclara(1.12, .8) for q in ("hondera", "trampero", "tamborera", "uki", "siku", "nanuq")}, **{q + "_hielo": M.aclara(1.15, .66) for q in ("aldeano", "constructor", "granjero")}, aurora=M.aclara(1.6, .85), tarrak=M.aclara(1.45, .6))
