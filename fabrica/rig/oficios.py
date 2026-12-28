"""Oficios con animacion propia: el pescador (cana, lance y tiron). Guarda donde queda la punta de la cana en cada cuadro."""
import math
import numpy as np
import hacer as H
import tropas as T
from hacer import Pieza, uni, doblar, curva, FPS, MADERA, orto

PUNTAS = []

class Cana:
	def __init__(self): self.a, self.b, self.m = Pieza(6, (.33, .17, .07)), Pieza(3, MADERA), Pieza(3, (.12, .1, .09), True, 8)
	def poner(self, ctx):
		import bpy, mathutils
		from bpy_extras.object_utils import world_to_camera_view
		p = ctx["mano"]("Right"); q = ctx["mano"]("Left"); d = uni(ctx["cana"]); c = ctx.get("comba", 0.); a = p - d * .26; self.b.poner([a, p, p + d * .12], [.013, .013, .010]); self.m.poner([p + d * .10 - [0, 0, .02], p + d * .13 - [0, 0, .03], p + d * .16 - [0, 0, .02]], [.012, .022, .012])
		pts = [p + d * (.12 + 1.0 * x) + np.array([0, -.10, -.42]) * c * x ** 2.2 for x in np.linspace(0, 1, 7)]; self.a.poner(pts[:6], [.009, .008, .007, .006, .0045, .0035]); s = bpy.context.scene; bpy.context.view_layer.update(); w = world_to_camera_view(s, s.camera, mathutils.Vector([float(z) for z in pts[5]])); PUNTAS.append((ctx["anim"], w.x, w.y))

def pescador(J):
	A = {"idle": T.quieta(J)}; m = orto(T.paso(J, "137_29", 2, 4.4)[0].mean(0)); T.pose(A, "idle", "Right", T.brazo(m, "Right", -.35, -1.0), .95); T.pose(A, "idle", "Left", T.brazo(m, "Left", -.55, -.95, .1), .95)
	def acto(n, claves):
		ix = np.arange(n) % len(A["idle"][0]); g, r = A["idle"][0][ix].copy(), A["idle"][1][ix].copy() * 0
		for i in range(n):
			t = i / FPS
			for hueso, ks in claves: doblar(g[i], hueso, (1, 0, 0), curva(ks)(t))
		return [g, r, {}]
	## Lanza: la cana va atras por encima del hombro y sale despedida hacia delante.
	b = [(0, 0), (.35, -1.15), (.5, -1.25), (.68, .25), (.85, .1), (1.25, 0)]
	A["cast"] = acto(30, [("Spine", [(0, 0), (.4, -.16), (.66, .22), (1.25, 0)]), ("RightArm", b), ("LeftArm", b), ("RightForeArm", [(0, 0), (.4, -.45), (.68, .2), (1.25, 0)]), ("LeftForeArm", [(0, 0), (.4, -.45), (.68, .2), (1.25, 0)])])
	## Tira: se echa atras con todo el cuerpo.
	c = [(0, 0), (.2, .18), (.55, -.75), (.95, -.8), (1.3, 0)]
	A["attack"] = acto(32, [("Spine", [(0, 0), (.2, .14), (.55, -.3), (.95, -.26), (1.3, 0)]), ("RightArm", c), ("LeftArm", c), ("Neck", [(0, 0), (.6, .12), (1.3, 0)])]); return A

def ctx_pescador(c, an, t, u, P, mano, ant, mz):
	if an == "cast": k = curva([(0, 0), (.4, 1), (.52, 1), (.68, -.35), (.9, -.1), (1.25, 0)])(t); c["cana"] = (-.05, -.86 * (1 - max(0, k)) + .55 * max(0, k), .55 + .35 * max(0, k) + .5 * min(0, k)); c["comba"] = curva([(0, .1), (.5, -.1), (.6, -.5), (.7, .5), (.9, .1), (1.25, .1)])(t)
	elif an == "attack": k = curva([(0, 0), (.2, -.2), (.55, 1), (.95, .9), (1.3, 0)])(t); c["cana"] = (-.05, -.86 + .45 * k, .55 + .45 * k); c["comba"] = curva([(0, .1), (.2, .6), (.5, 1.1), (.8, .7), (1.3, .1)])(t)
	else: c["cana"] = (-.05, -.86, .55 + .03 * c["osc"]); c["comba"] = .1

H.MON["pescador"] = pescador; H.HERRAMIENTA["pescador"] = Cana; H.CTX["pescador"] = ctx_pescador; H.ESCS["pescador"] = 3.2

## ------------------------------------------------------------- v13: el monstruo propio de cada valle
import monstruos as M  # noqa: E402

def _chaman(J):
	A = M.monta(J, M.andar(J, "120_13", 2.9, 6.4, .95, .7, 1.5), M.golpe(J, "02_07", M.TAJO, .8), 1.2); m = orto(A["walk"][0].mean(0)); w = list(A["walk"]); A["walk"] = w; T.pose(A, "walk", "Right", T.brazo(m, "Right", -.25, -.9), .8)
	n = 30; g = np.repeat(A["walk"][0][:1], n, 0).copy(); k = curva([(0, 0), (.4, 1.05), (.55, 1), (.9, 1), (1.25, 0)])
	for i in range(n):
		u = k(i / FPS); doblar(g[i], "Spine", (1, 0, 0), -.22 * u); doblar(g[i], "Neck", (1, 0, 0), -.3 * u)
		for L, al in (("Right", 1.2), ("Left", 1.9)): doblar(g[i], L + "Arm", (1, 0, 0), -al * u)
	A["attack"] = [g, np.zeros((n, 3)), {"golpe": int(.45 * FPS)}]; return A

def _ctx_chaman(c, an, t, u, P, mano, ant, mz):
	c["atras"] = mz - .015 if an == "walk" else .45; c["arma"] = (0, .12 + .12 * c["osc"], 1) if an == "walk" else (-.05, -.15, 1)
	if an == "death": q = min(1, t / .8); c["arma"] = np.array([0, -.1, 1]) * (1 - q) + np.array([-.3, -1, .08]) * q

H.MON.update(chaman=_chaman,
	escupidor=lambda J: M.monta(J, M.andar(J, "17_08", 2, 8, .95, .8, 1.6), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), 1.0),
	ascua=lambda J: M.monta(J, M.andar(J, "120_13", 2.9, 6.4, 1.3, .6, 1.4), M.golpe(J, "120_02", [(0, 3.35), (.3, 3.6), (.45, 3.95), (.58, 4.35), (.95, 4.75)], .5), 1.3),
	yeti=lambda J: M.monta(J, M.andar(J, "137_42", 2, 8, .8, 1.0, 1.9), M.golpe(J, "120_02", M.GOLPE_GORILA, .8), .85),
	momia=lambda J: M.monta(J, M.andar(J, "120_22", 3, 9.5, .95, .9, 2.0), M.golpe(J, "02_07", M.TAJO, .8), 1.1),
	capitan=lambda J: M.monta(J, M.andar(J, "105_33", 3, 6.8, .95, .9, 1.7), M.golpe(J, "02_07", M.TAJO, .8), .95))
H.HERRAMIENTA.update(chaman=lambda: H.Baston("hoja"), capitan=M.Mandoble)
H.CTX.update(chaman=_ctx_chaman, capitan=M.ctx_arma((-.15, -1, -.28), 0))
H.ALTOS.update(yeti=215, capitan=190, chaman=180, momia=172, escupidor=175, ascua=165); H.ESCS.update(yeti=2.8, capitan=3.0, chaman=3.0, momia=2.7, escupidor=2.7, ascua=2.7)
H.BRILLO.update(capitan=M.aclara(.62, 1.15, 1.2), chaman=M.aclara(1.35, .85), ascua=M.varios(M.aclara(1.25, .9), M.grietas((1, .3, .03), 5)))
