"""Tropas de la v10: la reina a pie, escudero, ballestero, gigante, curandera y las sombras con escudo."""
import math
import numpy as np
import hacer as H
import monstruos as M
import rig
from hacer import Pieza, uni, clip, ciclo, orto, doblar, curva, ID, FPS, ACERO, MADERA, ORO, brillo
from monstruos import golpe, caida, TAJO

BR = ("Shoulder", "Arm", "ForeArm", "Hand")

def quieta(J, c="137_28", a=3, b=29): g, r, _ = ciclo(J, c, a, b, 2.2, 3.2, mezcla=14, calma=1.2); return [g, r * [0, 0, 1], {"bucle": True}]
def paso(J, c, a, b, vel=1.0, pmin=.8, pmax=1.5): g, r, av = ciclo(J, c, a, b, pmin, pmax, vel); return [g, r * [0, 0, 1], {"bucle": True, "zancada": av}]
def corre(J, vel=1.0): g, r, av = ciclo(J, "09_01", .1, 1.2, .55, .85, vel, 3); return [g, r * [0, 0, 1], {"bucle": True, "zancada": av}]

def pose(A, an, L, base, cuanto):
	"""El brazo L adopta «base» (una rotacion por hueso); el resto sigue con la captura."""
	for n_ in BR: b = ID[L + n_]; A[an][0][:, b] = orto(A[an][0][:, b] * (1 - cuanto) + base[b] * cuanto)

def brazo(ref, L, hombro, codo, abre=0):
	q = ref.copy(); s = 1 if L == "Left" else -1; doblar(q, L + "Arm", (1, 0, 0), hombro); doblar(q, L + "ForeArm", (1, 0, 0), codo); abre and doblar(q, L + "Arm", (0, 1, 0), s * abre); return q

def embiste(J, A, m, izq=None, der=None, pose_=None, vel=1.0):
	"""Carrera de carga: tronco adelantado, las piernas mandan y los brazos sujetan el arma."""
	A["run"] = corre(J, vel)
	for L, q in (("Left", izq), ("Right", der)):
		if pose_ is not None: pose(A, "run", L, pose_, .85)
		elif q: pose(A, "run", L, brazo(m, L, *q), .82)
	for g in A["run"][0]: doblar(g, "LowerBack", (1, 0, 0), .16); doblar(g, "Neck", (1, 0, 0), -.12)

def herida(A, n=12):
	G, r, _ = A["idle"]; g = np.repeat(G[:1], n, 0).copy()
	for i in range(n):
		k = math.sin(min(1, i / 3) * math.pi / 2) * (1 - max(0, (i - 4) / (n - 5)) ** 1.5); doblar(g[i], "Spine", (1, 0, 0), .45 * k); doblar(g[i], "Neck", (1, 0, 0), .3 * k); doblar(g[i], "LeftArm", (1, 0, 0), -.7 * k); doblar(g[i], "RightArm", (1, 0, 0), -.4 * k); doblar(g[i], "LeftUpLeg", (1, 0, 0), -.2 * k)
	return [g, np.repeat(r[:1], n, 0) * 0, {}]

def cubrirse(A, piernas, brazos, n=10):
	"""De la guardia a cubierto en n fotogramas; el juego lo deja quieto en el ultimo."""
	G, r, _ = A["idle"]; g = np.repeat(G[:1], n, 0).copy()
	for i in range(n):
		k = curva([(0, 0), (.45, 1.08), (.7, .97), (1, 1)])(i / (n - 1))
		for L in ("Left", "Right"): doblar(g[i], L + "UpLeg", (1, 0, 0), -piernas * k * (1.1 if L == "Left" else .55)); doblar(g[i], L + "Leg", (1, 0, 0), piernas * 1.75 * k); doblar(g[i], L + "Foot", (1, 0, 0), -piernas * .7 * k)
		doblar(g[i], "Spine", (1, 0, 0), -.2 * k); doblar(g[i], "Neck", (1, 0, 0), .16 * k)
		for h, e, a in brazos: doblar(g[i], h, e, a * k)
	return [g, np.zeros((n, 3)), {}]

## ------------------------------------------------------------- la reina a pie
def dama(J):
	A = {"idle": quieta(J), "walk": paso(J, "137_29", 2, 4.4), "run": corre(J)}; m = orto(A["walk"][0].mean(0))
	pose(A, "idle", "Right", brazo(m, "Right", -.15, -1.0), .93); pose(A, "idle", "Left", brazo(m, "Left", .05, -.45, .12), .88); pose(A, "walk", "Right", brazo(m, "Right", -.1, -.9), .7); pose(A, "walk", "Left", brazo(m, "Left", .0, -.4, .1), .4)
	pose(A, "run", "Right", brazo(m, "Right", .35, -1.15), .6)
	A["attack"] = golpe(J, "02_07", [(0, 2.55), (.13, 2.85), (.22, 3.05), (.32, 3.42), (.42, 3.68), (.62, 3.95)], .36)
	A["attack2"] = golpe(J, "02_09", [(0, 4.3), (.14, 4.62), (.24, 4.92), (.33, 5.12), (.42, 5.25), (.6, 5.42)], .31)
	A["attack3"] = golpe(J, "02_09", [(0, 5.95), (.26, 6.72), (.4, 7.05), (.52, 7.4), (.64, 7.62), (.9, 7.9)], .52)
	g, r = clip(J, "127_23", .5, 1.95, 1.9); A["roll"] = [g, r * [0, 0, 1], {"tumba": True}]
	A["block"] = cubrirse(A, .3, (("RightArm", (1, 0, 0), -.75), ("RightForeArm", (1, 0, 0), -.35), ("LeftArm", (1, 0, 0), -.9), ("LeftForeArm", (1, 0, 0), -.7)))
	A["hurt"] = herida(A); A["death"] = caida(J, 1.0); return A

def capa_dama(ob, v, W, J):
	"""La capa y todo lo que cuelga por debajo del vestido: lo unico que se queda con las piernas son las botas."""
	m = rig.capa(v, W, J, .035, .8, .3); z = v[:, 2]; fuera = np.ones(len(v), bool)
	for L in ("Left", "Right"):
		p0, p1, p2 = J[L + "UpLeg"], J[L + "Leg"], J[L + "Foot"]; cx = np.interp(z, [0, p2[2], p1[2], p0[2]], [p2[0], p2[0], p1[0], p0[0]]); cy = np.interp(z, [0, p2[2], p1[2], p0[2]], [p2[1] - .03, p2[1], p1[1], p0[1]]); rd = np.interp(z, [0, .06, p1[2], p0[2]], [.115, .062, .066, .09]); fuera &= np.hypot(v[:, 0] - cx, v[:, 1] - cy) > rd
	q = (fuera & (z < .44) & (v[:, 1] > J["Hips"][1] - .02)).astype(float); m = np.maximum(m, q); return np.where(~fuera & (z < .42), 0, m)

def ctx_dama(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]
	if an.startswith("attack"): c["arma"] = ant * .9 + np.array([-.06, -.22, .5 if an == "attack" else .12])
	elif an == "block": q = min(1, u * 1.4); c["arma"] = np.array([-.10, -.80, .52]) * (1 - q) + np.array([-.95, -.18, .55]) * q
	elif an == "run": c["arma"] = (-.12, .85, .12 + .12 * k)
	elif an == "roll": c["arma"] = (-.35, .8, .35)
	elif an == "death": q = min(1, t / .8); c["arma"] = np.array([-.12, -.8, .5]) * (1 - q) + np.array([-.35, -1, .1]) * q
	else: c["arma"] = (-.12, -.82 + .03 * k, .46 + .05 * k)

class Acero(H.Espada):
	"""Espada de la reina: mas fina, con el filo que recoge la luz de la luna."""
	def __init__(self): super().__init__(); self.h.o.data.materials[0] = brillo((.72, .74, .86), .2)
	def poner(self, ctx): super().poner(ctx); p = ctx["mano"]("Right"); d = uni(ctx["arma"]); b = p + d * .055; self.h.poner([b, b + d * .08, b + d * .5, b + d * .62], [.024, .023, .018, .001], lado=(1, 0, 0), aplasta=.26)

## ------------------------------------------------------------- escudos
class Paves:
	"""Escudo alto de torre con refuerzos de hierro y una luna pintada."""
	def __init__(self, tela=(.32, .03, .035), alto=.62, ancho=.2, metal=ACERO): self.a, self.w = alto, ancho; self.b, self.c, self.x, self.y, self.l = Pieza(7, metal, True, 4), Pieza(7, tela, False, 4), Pieza(2, metal, True, 4), Pieza(3, metal, True, 14), Pieza(9, (.75, .66, .5), False, 6)
	def en(self, o, n, up=(0, 0, 1)):
		n = uni(n); up = uni(np.array(up, float) - n * (np.array(up, float) @ n)); s = uni(np.cross(up, n)); z = np.array([-.5, -.47, -.3, 0, .3, .46, .5]); w = np.array([.5, .8, .97, 1, 1, .93, .72]); r2 = math.sqrt(2)
		self.b.poner([o + up * (self.a * q) for q in z], self.w * w * r2 * .5 * 1.0, lado=n, aplasta=.09); self.c.poner([o + n * .008 + up * (self.a * .92 * q) for q in z], self.w * w * r2 * .5 * .86, lado=n, aplasta=.07)
		self.x.poner([o + n * .016 - up * self.a * .46, o + n * .016 + up * self.a * .46], [.013, .013], lado=n, aplasta=.5); self.y.poner([o + n * .014, o + n * .035, o + n * .048], [.05, .04, .01], lado=up)
		self.l.poner([o + n * .02 + up * (self.a * .27 + .05 * math.cos(t)) + s * (.05 * math.sin(t)) for t in np.linspace(.6, 2 * math.pi - .6, 9)], [.004, .009, .012, .014, .015, .014, .012, .009, .004])

class EspadaPaves(H.Espada):
	def __init__(self): super().__init__(); self.h.o.data.materials[0] = brillo((.42, .45, .5), .1); self.s = Paves(); self.zz = [self.s.b, self.s.c, self.s.x, self.s.y, self.s.l]
	def poner(self, ctx): super().poner({**ctx}); self.s.en(ctx["mano"]("Left") + np.array(ctx["escudo_o"], float), ctx["escudo_n"], ctx.get("escudo_up", (0, 0, 1)))

def escudero(J):
	A = {"idle": quieta(J, "137_41", 3, 16), "walk": paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .92), ("walk", .8)): pose(A, an, "Left", brazo(m, "Left", -.55, -1.05), w); pose(A, an, "Right", brazo(m, "Right", .15, -1.0), w)
	A["attack"] = golpe(J, "02_05", [(0, 5.05), (.25, 5.25), (.4, 5.42), (.52, 5.68), (.64, 5.8), (1.0, 6.3)], .53)
	A["block"] = cubrirse(A, .5, (("LeftArm", (1, 0, 0), -.3), ("RightArm", (1, 0, 0), .2)), 9); A["hurt"] = herida(A, 10); A["death"] = caida(J, 1.0); embiste(J, A, m, izq=(-.75, -1.0), der=(.35, -1.2)); return A

def ctx_escudero(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]; c["escudo_n"] = (-.72, -.72, .06); c["escudo_o"] = (-.03, -.015, .02); q = min(1, u * 1.5)
	if an == "attack": c["arma"] = ant * .9 + np.array([-.05, -.6, .12]); c["escudo_o"] = (-.05, -.02, -.02)
	elif an == "block": c["arma"] = (-.1, -.7, .5 + .4 * q); c["escudo_n"] = (-.72 + .16 * q, -.72 - .2 * q, .1); c["escudo_o"] = (-.03, -.015 - .02 * q, .02 - .02 * q)
	elif an == "run": c["arma"] = (-.12, -.95, .42 + .08 * k); c["escudo_n"] = (-.6, -.8, .1); c["escudo_o"] = (-.03, -.02, -.02)
	elif an == "death": c["arma"] = (-.35, -1, .3 - .3 * q); c["escudo_n"] = (-.5, -.4 * (1 - q), .2 + .9 * q); c["mano_"] = 1
	else: c["arma"] = (-.12, -.75, .6 + .06 * k)

## ------------------------------------------------------------- ballestero
class Ballesta:
	def __init__(self): self.m, self.a, self.c, self.e, self.f, self.p = Pieza(5, MADERA, False, 6), Pieza(9, (.22, .2, .2), True, 6), Pieza(3, H.CUERDA, False, 4), Pieza(4, ACERO, True, 5), Pieza(2, (.55, .42, .25), False, 5), Pieza(3, ACERO, True, 4)
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); up = uni(np.cross(np.cross(d, (0, 0, 1)), d)); s = uni(np.cross(d, up)); q = p + up * .03; f = q + d * .36; self.m.poner([q - d * .22 - up * .05, q - d * .1 - up * .02, q, q + d * .2, f], [.034, .026, .02, .017, .016]); ten = ctx.get("tensa", 1); x = np.linspace(-1, 1, 9)
		ap = uni(s * .8 + up * .6); self.a.poner([f + up * .016 + ap * (.2 * t) - d * ((.05 + .035 * ten) * t * t) for t in x], [.005 + .009 * (1 - abs(t)) for t in x]); pt = [f + up * .016 + ap * (.2 * t) - d * (.05 + .035 * ten) for t in (-1, 1)]; n = f + up * .022 - d * (.05 + .15 * ten); self.c.poner([pt[0], n, pt[1]], [.003] * 3); self.e.poner([f + d * .01, f + d * .04 - up * .03, f + d * .07 - up * .03, f + d * .08], [.006] * 4)
		[y.ver(ten > .5) for y in (self.f, self.p)]; self.f.poner([n, n + d * .26], [.005, .005]); self.p.poner([n + d * .25, n + d * .27, n + d * .3], [.005, .012, .001])

def ballestero(J):
	A = {"idle": quieta(J), "walk": paso(J, "08_01", .1, 2.2)}; q = clip(J, "79_96", 1.35, 1.45)[0][0]
	for an, w in (("idle", .92), ("walk", .85)): pose(A, an, "Right", q, w); pose(A, an, "Left", q, w)
	embiste(J, A, orto(A["walk"][0].mean(0)), pose_=q); A["attack"] = golpe(J, "79_96", [(0, 1.5), (.3, 1.8), (.55, 2.1), (.75, 2.4), (1.1, 2.9)], .58); A["hurt"] = herida(A, 10); A["death"] = caida(J, 1.05); return A

def ctx_ballestero(c, an, t, u, P, mano, ant, mz):
	e = mano("Left") - mano("Right"); c["tensa"] = 1 if an != "attack" else (1 if t < .58 else 0); c["arma"] = uni(e) + np.array([0, -.9, .1]) if an != "death" else np.array([-.3, -1, .1])

## ------------------------------------------------------------- gigante
class Tronco:
	"""Un arbol arrancado con aros de hierro y clavos."""
	def __init__(self): self.m, self.r = Pieza(7, (.23, .12, .055), False, 11), [Pieza(2, ACERO, True, 11) for _ in range(3)]; self.p = [Pieza(2, (.4, .4, .44), True, 5) for _ in range(12)]
	def poner(self, ctx):
		p = ctx["mano"]("Right"); d = uni(ctx["arma"]); a = p - d * ctx["atras"]; x = np.array([0, .12, .28, .45, .62, .74, .78]); self.m.poner([a + d * t for t in x], [.024, .022, .03, .05, .068, .07, .05]); u = uni(np.cross(d, [1, 0, 0])); w = np.cross(d, u)
		for y, t in zip(self.r, (.42, .56, .7)): f = np.interp(t, x, [.024, .022, .03, .05, .068, .07, .05]) + .005; y.poner([a + d * (t - .013), a + d * (t + .013)], [f, f])
		for k, y in enumerate(self.p): t = 2 * math.pi * (k % 4) / 4 + (k // 4) * .8; q = u * math.cos(t) + w * math.sin(t); o = a + d * (.49 + .07 * (k // 4) * 1.6); y.poner([o + q * .05, o + q * .105], [.013, .001])

def gigante(J):
	A = {"idle": quieta(J, "137_41", 3, 40), "walk": paso(J, "17_08", 2, 8, .82, .95, 1.8)}; m = orto(A["walk"][0].mean(0))
	for an, w in (("idle", .9), ("walk", .72)): pose(A, an, "Right", brazo(m, "Right", -.2, -1.0), w); pose(A, an, "Left", brazo(m, "Left", 0, -.45, .15), w * .8)
	A["attack"] = golpe(J, "02_07", [(0, 2.45), (.45, 2.85), (.68, 3.05), (.86, 3.42), (1.0, 3.68), (1.45, 3.95)], .92); A["hurt"] = herida(A); A["death"] = caida(J, .72); embiste(J, A, m, izq=(-.3, -1.0), der=(-.5, -1.1), vel=.72); return A

## ------------------------------------------------------------- curandera
def curandera(J):
	A = {"idle": quieta(J), "walk": paso(J, "137_29", 2, 4.4)}; m = orto(A["walk"][0].mean(0)); q = brazo(m, "Right", .05, -.95)
	pose(A, "idle", "Right", q, .93); pose(A, "walk", "Right", q, .72); pose(A, "idle", "Left", brazo(m, "Left", 0, -.5, .08), .85); n = 28; ix = np.arange(n) % len(A["idle"][0]); g, r = A["idle"][0][ix].copy(), A["idle"][1][ix].copy(); k = curva([(0, 0), (.3, 1.04), (.45, 1), (.85, 1), (1.12, 0)])
	for i in range(n):
		u = k(i / FPS); doblar(g[i], "Spine", (1, 0, 0), -.08 * u)
		for L, al in (("Right", 1.35), ("Left", 1.6)): doblar(g[i], L + "Arm", (1, 0, 0), -al * u); doblar(g[i], L + "ForeArm", (1, 0, 0), .35 * u)
	A["cast"] = [g, r * 0, {"k": k, "golpe": int(.4 * FPS)}]; A["hurt"] = herida(A, 10); A["death"] = caida(J, 1.0); embiste(J, A, m, izq=None, der=(-.1, -1.0)); return A

def ctx_curandera(c, an, t, u, P, mano, ant, mz):
	c["atras"] = mz - .015 if an != "death" else .3; c["arma"] = (0, -.03, 1)
	if an == "cast": c["atras"] = min(mz - .015, .5); c["arma"] = (-.03, -.18 * curva([(0, 0), (.3, 1), (.85, 1), (1.12, 0)])(t), 1)
	elif an == "walk": c["arma"] = (0, .16 + .16 * c["osc"], 1)
	elif an == "run": c["atras"] = .5; c["arma"] = (-.1, -.75, .8 + .08 * c["osc"])
	elif an == "death": c["arma"] = (-.1, -1.2 * min(1, u * 2), 1 - .9 * min(1, u * 1.6))

## ------------------------------------------------------------- sombra con escudo: la luna aprende de tus arqueros
class Porton:
	def __init__(self): self.s = Paves((.10, .05, .09), .66, .23, (.13, .11, .14)); self.b, self.c, self.x, self.y, self.l = self.s.b, self.s.c, self.s.x, self.s.y, self.s.l; self.l.o.data.materials[0] = brillo((1, .12, .06), 2.2); self.p = [Pieza(2, (.5, .46, .4), False, 5) for _ in range(6)]
	def poner(self, ctx):
		n = uni(ctx["escudo_n"]); o = ctx["mano"]("Left") + np.array(ctx["escudo_o"], float); up = uni(np.array([0, 0, 1.]) - n * n[2]); s = uni(np.cross(up, n)); self.s.en(o, n)
		for k, y in enumerate(self.p): q = o + up * ((k // 2 - 1) * .22) + s * (.09 * (1 if k % 2 else -1)); y.poner([q, q + n * .075], [.016, .001])

def escudado(J):
	A = M.andar(J, "137_42", 2, 8, .95, .9, 1.7); A = {"walk": list(A)}; m = orto(A["walk"][0].mean(0)); pose(A, "walk", "Left", brazo(m, "Left", -.7, -.95), .85); [doblar(g, "Spine", (1, 0, 0), -.22) for g in A["walk"][0]]
	A["attack"] = golpe(J, "120_02", [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)], .5); A["hurt"] = M.herido(A); A["death"] = caida(J, 1.1); return A

def ctx_escudado(c, an, t, u, P, mano, ant, mz): c["escudo_n"] = (-.6, -.8, .08) if an != "death" else (-.5, -.4 * (1 - u), .2 + u); c["escudo_o"] = (-.05, -.03, -.13)

def solo_caida(q):
	"""Los soldados que ya existian solo necesitan caer y correr."""
	def f(J):
		A = {**H.animaciones(q, J), "death": caida(J, 1.05)}; m = orto(A["walk"][0].mean(0)); A["walk"] = list(A["walk"])
		if q == "lancero": embiste(J, A, m, izq=(-.12, -1.0), der=(.15, -1.1))
		elif q in ("arquero", "cazadora"):
			A["idle"] = list(A["idle"]); pose(A, "idle", "Left", brazo(m, "Left", -.2, -.75, .08), .93); pose(A, "idle", "Right", brazo(m, "Right", .05, -.35, .06), .9); pose(A, "walk", "Left", brazo(m, "Left", -.15, -.7), .7); embiste(J, A, m, izq=(-.35, -.55), der=None)
		return A
	return f

## ------------------------------------------------------------- el caballero, modelo nuevo: erguido, espada en guardia y paso firme
def caballero(J):
	A = {"idle": quieta(J), "walk": paso(J, "105_33", 3, 6.8)}; m = orto(A["walk"][0].mean(0))
	H.heroe("caballero", J, A); r = brazo(m, "Right", -.05, -1.05); l = brazo(m, "Left", .1, -.5, .1)
	pose(A, "idle", "Right", r, .93); pose(A, "idle", "Left", l, .88); pose(A, "walk", "Right", r, .75); pose(A, "walk", "Left", l, .4)
	A["attack"] = golpe(J, "02_07", [(0, 2.55), (.2, 2.85), (.34, 3.05), (.46, 3.42), (.56, 3.68), (.85, 3.95)], .5)
	A["attack2"] = golpe(J, "02_09", [(0, 4.3), (.2, 4.62), (.32, 4.92), (.42, 5.12), (.52, 5.25), (.75, 5.42)], .4)
	A["hurt"] = herida(A, 10); A["death"] = caida(J, .95); embiste(J, A, m, izq=(.1, -.9), der=(-.2, -1.15)); return A

def capa_caballero(ob, v, W, J):
	c = rig.color(ob); mx, mn = c.max(1), c.min(1); clara = (mx > .3) & ((mx - mn) / np.maximum(mx, .01) < .36); m = rig.capa(v, W, J, .05, .82, .4); z = v[:, 2]; fuera = np.ones(len(v), bool)
	for L in ("Left", "Right"):
		p0, p1, p2 = J[L + "UpLeg"], J[L + "Leg"], J[L + "Foot"]; cx = np.interp(z, [0, p2[2], p1[2], p0[2]], [p2[0], p2[0], p1[0], p0[0]]); cy = np.interp(z, [0, p2[2], p1[2], p0[2]], [p2[1] - .03, p2[1], p1[1], p0[1]]); rd = np.interp(z, [0, .06, p1[2], p0[2]], [.115, .066, .066, .085]); fuera &= np.hypot(v[:, 0] - cx, v[:, 1] - cy) > rd
	m = np.maximum(m, (clara & (z < .8) & (v[:, 1] > J["Spine1"][1] + .02)).astype(float)); atras = v[:, 1] > J["Hips"][1] - .01; m = np.maximum(m, (fuera & (z < .5) & atras).astype(float)); m = np.maximum(m, (clara & (z < .42) & atras).astype(float)); m = np.maximum(m, (fuera & (z < .42) & (np.abs(v[:, 0]) > .16)).astype(float)); return np.where(~fuera & ~clara & (z < .46), 0, m)

def ctx_caballero(c, an, t, u, P, mano, ant, mz):
	k = c["osc"]
	if an.startswith("attack"): c["arma"] = ant * .9 + np.array([-.06, -.22, .45 if an == "attack" else .12])
	elif an == "cast": w = float(np.interp(t, [0, .32, .8, 1.05], [0, 1, 1, 0])); c["arma"] = (ant * .9 + np.array([-.05, -.25, .55])) * w + np.array([-.12, -.66, .75]) * (1 - w)
	elif an == "run": c["arma"] = (-.12, -.8, .75 + .1 * k)
	elif an == "death": q = min(1, t / .8); c["arma"] = np.array([-.12, -.7, .7]) * (1 - q) + np.array([-.35, -1, .1]) * q
	else: c["arma"] = (-.12, -.66 + .03 * k, .75 + .05 * k)

class Mandoble(H.Espada):
	def __init__(self): super().__init__(); self.h.o.data.materials[0] = brillo((.62, .62, .68), .16)

H.MON.update(caballero=caballero, cazadora=solo_caida("cazadora"), dama=dama, escudero=escudero, ballestero=ballestero, gigante=gigante, curandera=curandera, escudado=escudado, **{q: solo_caida(q) for q in ("arquero", "lancero", "constructor", "granjero")})
def ctx_suelta(c, an, t, u, P, mano, ant, mz):
	"""Al caer, el arma acaba tumbada junto al cuerpo."""
	if an == "death": q = min(1, t / .85); c["lanza"] = uni(np.array([-.06, -.1 - 1.3 * q, 1 - .97 * q])); c["lanza_atras"] = .5
	if c["quien"] == "lancero" and an == "hurt": c["lanza"] = (-.04, -.2, 1)

H.HERRAMIENTA.update(caballero=Mandoble, dama=Acero, escudero=EspadaPaves, ballestero=Ballesta, gigante=Tronco, curandera=lambda: H.Baston("hoja"), escudado=Porton)
H.CTX.update(lancero=ctx_suelta, caballero=ctx_caballero, dama=ctx_dama, escudero=ctx_escudero, ballestero=ctx_ballestero, gigante=M.ctx_arma((-.12, -.45, .9), .12, .5), curandera=ctx_curandera, escudado=ctx_escudado)
H.BRILLO.update(cazadora=M.aclara(1.25, .85, .85), arquero=M.aclara(1.5, .78), lancero=M.aclara(1.25, .85), ballestero=M.aclara(1.4, .8), gigante=M.aclara(1.05, .92, .62), escudero=M.aclara(1.08, .95), curandera=M.aclara(.95, 1.0, 1.05), dama=M.aclara(1.35, .78), escudado=M.varios(M.aclara(1.25, .9)))
H.CAPA.update(dama=capa_dama, caballero=capa_caballero); H.ROTOS.update({"caballero", "lancero", "arquero", "cazadora"}); H.AJ.update(dama={"hombro_x": .085}); H.ALTOS.update(gigante=290, dama=205, escudado=195, escudero=205, ballestero=205, curandera=205, caballero=210, cazadora=208, lancero=205, arquero=205); H.ESCS.update(gigante=2.9, escudero=2.6, dama=2.7, curandera=2.6, escudado=2.8, lancero=2.9); H.CORONILLA.update(escudado=.93)
