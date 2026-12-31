"""Esqueleto para personajes cabezones: mide cuello, brazos y piernas en cada malla en vez de dar por buenas las proporciones humanas."""
import inspect, os
import numpy as np
import rig
from scipy.ndimage import gaussian_filter1d


def perfil(v, n=120):
	zs = np.linspace(0, 1, n + 1); an = np.zeros(n)
	for i in range(n):
		q = v[(v[:, 2] >= zs[i]) & (v[:, 2] < zs[i + 1]), 0]; an[i] = np.percentile(q, 97) - np.percentile(q, 3) if len(q) > 4 else 0
	return (zs[:-1] + zs[1:]) / 2, gaussian_filter1d(an, 1.2)


def articulaciones(v, aj=None):
	aj = aj or {}; z, an = perfil(v); m = (z > .5) & (z < .88); zc = aj.get("cuello")
	if zc is None:
		# El cuello es el punto mas estrecho con algo claramente mas ancho por encima y por debajo.
		best = None
		for i in np.where(m)[0]:
			e = min(an[i + 2:].max() if i + 2 < len(an) else 0, an[max(0, i - 18):i - 1].max()) / max(an[i], .01)
			if best is None or e > best[0]: best = (e, z[i])
		zc = best[1]
	S = zc / .83; J = {}
	med = lambda q, e: (np.percentile(q[:, e], 4) + np.percentile(q[:, e], 96)) / 2 if len(q) > 3 else 0  # noqa: E731
	corte = lambda a, b, k=None: v[(v[:, 2] >= a) & (v[:, 2] < b) & (k if k is not None else True)]  # noqa: E731
	ent = next((x for x in np.arange(.06, .6, .01) if (np.abs(corte(x, x + .012)[:, 0]) < .014).sum() > 1), .4 * S)
	zh = aj.get("cadera", ent + .05 * S if ent > .3 * S else .5 * S); zh = float(np.clip(zh, .3 * S, .58 * S))
	tr = lambda x: med(corte(x - .015, x + .015, np.abs(v[:, 0]) < .1), 1)  # noqa: E731
	for L, sg in (("Left", 1), ("Right", -1)):
		x = v[:, 0] * sg; zs = zc - .055 * S; h = corte(zs - .02, zs + .02, x > 0); medio = np.percentile(np.abs(h[:, 0]), 95) if len(h) else .12
		br = v[(x > .02) & (v[:, 2] < zc - .02) & (v[:, 2] > .12)]; xb = br[:, 0] * sg; lejos = br[xb > np.percentile(xb, 99.3) - .035]
		# La punta de los dedos: lo mas bajo de lo que queda mas afuera.
		pto = lejos[lejos[:, 2] <= np.percentile(lejos[:, 2], 40)].mean(0) if len(lejos) > 4 else np.array([sg * .3, 0, .4])
		hom = np.array([sg * min(medio * .74, .2), 0, zs]); hom[1] = med(corte(zs - .03, zs + .03, (x > abs(hom[0]) - .03)), 1); d = pto - hom
		def en(u):
			p = hom + d * u; q = v[(np.linalg.norm(v - p, axis=1) < .07 * max(S, .75)) & (x > .06)]
			return np.array([p[0], med(q, 1), p[2]]) if len(q) > 6 else p
		J[L + "Arm"] = hom; J[L + "ForeArm"] = en(.45); J[L + "Hand"] = en(.78); J[L + "Dedos"] = pto; J[L + "Shoulder"] = np.array([hom[0] * .3, hom[1], hom[2] + .01])
		pie = corte(0, .045, x > .008); tob = corte(.06, .1, x > .008); px = np.median(pie[:, 0]); tx = np.median(tob[:, 0]) if len(tob) else px; ty = med(tob, 1)
		cad = np.array([sg * np.clip(abs(tx) * .8, .035, .12), med(corte(zh - .05, zh, x > 0), 1), zh]); J[L + "UpLeg"] = cad; J[L + "Foot"] = np.array([tx, ty, .065 * S]); rod = (cad + J[L + "Foot"]) / 2
		r = corte(rod[2] - .02, rod[2] + .02, x > .008); rod[1] = (med(r, 1) if len(r) > 5 else rod[1]) - .008; J[L + "Leg"] = rod
		J[L + "ToeBase"] = np.array([px, pie[:, 1].min() + .05, .02]); J[L + "Punta"] = np.array([px, pie[:, 1].min(), .015])
	yc = tr(zh); ya = tr(zc - .1 * S); e = lambda u: yc + (ya - yc) * u  # noqa: E731
	zp = zc - .055 * S; J["Hips"] = np.array([0, yc, zh + .01]); J["LowerBack"] = np.array([0, e(.1), zh + .04 * S]); J["Spine"] = np.array([0, e(.42), zh + (zp - zh) * .42]); J["Spine1"] = np.array([0, e(.72), zh + (zp - zh) * .74])
	J["Neck"] = np.array([0, tr(zc), zc - .015]); J["Head"] = np.array([0, tr(zc), zc + .015]); J["Coronilla"] = np.array([0, tr(zc), .98]); print("cuello %.2f cadera %.2f dedos %.2f,%.2f" % (zc, zh, *J["LeftDedos"][[0, 2]])); return J


_s = inspect.getsource(rig.pesos).replace("np.where(p[:, 2] > .93, .4, .12)", "9.0").replace("p[:, 2] - J[\"Head\"][2]) / .03", "p[:, 2] - J[\"Neck\"][2]) / .03"); _n = dict(rig.__dict__); exec(_s, _n); _pesos = _n["pesos"]


def pesos(ob, v, J):
	"""Pesos por calor y, encima, una regla: lo que no esta pegado al brazo no se mueve con el (faldas, abrigos, barrigas)."""
	W = _pesos(ob, v, J).astype(float); I = rig.ID
	for L, sg in (("Left", 1), ("Right", -1)):
		pts = [J[L + k] for k in ("Arm", "ForeArm", "Hand", "Dedos")]; d = np.full(len(v), 9.0); dm = d
		for a, b in zip(pts[:-1], pts[1:]):
			t = np.clip(((v - a) @ (b - a)) / ((b - a) @ (b - a) + 1e-9), 0, 1)[:, None]; dm = np.linalg.norm(v - a - t * (b - a), axis=1); d = np.minimum(d, dm)
		cla = (v[:, 0] * sg > abs(J[L + "ForeArm"][0]) * .5 + abs(J[L + "Dedos"][0]) * .5) & (d < .16); R = float(np.clip(np.percentile(d[cla], 92) * 1.2 if cla.sum() > 20 else .06, .045, .11)); k = np.maximum(np.clip((R + .02 - d) / .025, 0, 1), np.clip((max(R * 1.7, .095 if J["Neck"][2] < .79 else .05) + .02 - dm) / .03, 0, 1) * (v[:, 0] * sg > abs(J[L + "Hand"][0]) - .075)); k = np.where((v[:, 0] * sg > abs(J[L + "Hand"][0]) - .015) & (v[:, 2] < J[L + "ForeArm"][2]) & (d < (R * 3.2 if J["Neck"][2] < .79 else .062)), 1, k)  # la mano entera
		for n in ("Arm", "ForeArm", "Hand"):
			w = W[:, I[L + n]]; q = w * (1 - k); W[:, I[L + n]] -= q; z = v[:, 2]; bajo = z < J["Hips"][2] + .02
			W[:, I["Hips"]] += np.where(bajo, q, 0); W[:, I["Spine"]] += np.where(~bajo & (z < J["Spine1"][2]), q, 0); W[:, I["Spine1"]] += np.where(~bajo & (z >= J["Spine1"][2]), q, 0)
	return (W / np.maximum(W.sum(1, keepdims=True), 1e-6)).astype(np.float32)


def separa(ob, v, W, J):
	"""En la malla ligera: por debajo del codo, brazo y cuerpo se separan por el hueco real entre los dos; se sueltan los puntos sueltos y se cortan los triangulos que los unen."""
	import bmesh
	I = rig.ID; W = W.copy(); n = len(v); e = np.array([x.vertices[:] for x in ob.data.edges]); lado = np.zeros(n)
	# Los puntos repetidos por las costuras de textura cuentan como uno solo.
	_, u = np.unique(np.round(v, 4), axis=0, return_inverse=True); u = u.ravel(); nu = u.max() + 1; ue = u[e]; ue = ue[ue[:, 0] != ue[:, 1]]
	def media(x):
		s = np.zeros((nu,) + x.shape[1:]); c = np.zeros(nu); np.add.at(s, ue[:, 0], x[ue[:, 1]]); np.add.at(s, ue[:, 1], x[ue[:, 0]]); np.add.at(c, ue.ravel(), 1); return s / np.maximum(c, 1).reshape((-1,) + (1,) * (x.ndim - 1)), c
	U = np.zeros((nu, W.shape[1])); U[u] = W; vu = np.zeros((nu, 3)); vu[u] = v; lu = np.zeros(nu)
	for L, sg in (("Left", 1), ("Right", -1)):
		b = [I[L + k] for k in ("Arm", "ForeArm", "Hand")]; x = vu[:, 0] * sg; cod, man, ded = (J[L + k] for k in ("ForeArm", "Hand", "Dedos")); q = U[:, b].sum(1).copy()
		for z in np.arange(max(ded[2] - .12, .05), cod[2] + .03, .012):
			t = (vu[:, 2] >= z) & (vu[:, 2] < z + .012); a = (vu[:, 2] >= z - .012) & (vu[:, 2] < z + .024) & (x > .03); xs = np.sort(x[a])
			if len(xs) < 8: continue
			eje = abs(np.interp(z, [ded[2], man[2], cod[2]], [ded[0], man[0], cod[0]])); g = np.diff(xs); ok = (xs[1:] < eje + .01) & (xs[1:] > eje - .095) & (xs[:-1] > .045) & (g >= .012); g = np.where(ok, g, 0); i = int(np.argmax(g > 0))
			if g[i] < .012: continue
			c = (xs[i] + xs[i + 1]) / 2; fuera = t & (x > c); dentro = t & (x > 0) & (x <= c)
			q[fuera] = 1; q[dentro] = 0; lu[fuera] = sg; lu[dentro] = 2 * sg
		ej = np.abs(np.interp(vu[:, 2], [ded[2], man[2], cod[2]], [ded[0], man[0], cod[0]])); zo = (x > 0) & (vu[:, 2] < cod[2] - .02); es = (x > ej - .09) & (vu[:, 2] > ded[2] - .15); q[zo & ((lu == 0) | ~es)] = es[zo & ((lu == 0) | ~es)]
		# Un punto rodeado del otro bando se pasa a ese bando.
		for _ in range(4):
			m, c = media(q); libre = (lu == 0) & (c > 0) & (x > 0); q = np.where(libre & (np.abs(m - q) > .55), m, q)
		viejo = U[:, b].sum(1); sin = (q > .02) & (viejo < .02); r = np.where(viejo > .02, q / np.maximum(viejo, 1e-6), 0)[:, None]; U[:, b] *= r
		t = np.clip((cod[2] - vu[:, 2]) / max(cod[2] - man[2], .01), 0, 1); U[sin, b[1]] = (q * (t < .85))[sin]; U[sin, b[2]] = (q * (t >= .85))[sin]
		cu = np.clip(1 - q, 0, 1); otros = [k for k in range(U.shape[1]) if k not in b]; so = U[:, otros].sum(1); f = np.where(so > .02, cu / np.maximum(so, 1e-6), 0)[:, None]; mal = (so <= .02) & (cu > .02) & (x > 0); U[:, otros] *= np.where(x[:, None] > 0, f, 1); U[mal, I["Hips"]] += np.where(vu[:, 2] < J["Hips"][2] + .04, cu, 0)[mal]; U[mal, I["Spine"]] += np.where(vu[:, 2] >= J["Hips"][2] + .04, cu, 0)[mal]
	U /= np.maximum(U.sum(1, keepdims=True), 1e-6); lado = lu[u]; bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
	qa = U[u][:, [I[a + b] for a in ("Left", "Right") for b in ("Arm", "ForeArm", "Hand")]].sum(1); largo = lambda f: np.ptp([qa[p.index] for p in f.verts]) > .6 and min(v[p.index][2] for p in f.verts) < J["LeftForeArm"][2] + .05  # noqa: E731
	fuera = [f for f in bm.faces if largo(f) or any(abs(lado[p.index]) == 1 for p in f.verts) and any(abs(lado[p.index]) == 2 for p in f.verts)]; print("puentes cortados", len(fuera), "de", len(bm.faces)); bmesh.ops.delete(bm, geom=fuera, context="FACES_ONLY"); bm.to_mesh(ob.data); bm.free()
	return U[u]
