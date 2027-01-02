"""Arboles y arbustos redondos vistos desde arriba: la copa es un racimo de bolas con linea de tinta en los pliegues y el tronco sale del dibujo.
python copa.py tipo sal.glb caras textura [ref.png]"""
import sys
import numpy as np, trimesh
from PIL import Image
from skimage import measure
from scipy import ndimage as nd
import malla

T = {"sauce": ((86, 178, 112), (34, 112, 78), (140, 208, 140), (150, 96, 62)), "abedul": ((236, 128, 54), (192, 74, 34), (250, 172, 92), (196, 158, 104)), "manzano": ((74, 152, 86), (30, 92, 64), (120, 186, 108), (132, 78, 50)), "arbol": ((104, 122, 74), (56, 72, 50), (142, 156, 96), (110, 74, 52)), "arbusto": ((62, 134, 84), (26, 76, 56), (104, 170, 104), None), "arbusto_ojos": ((66, 116, 82), (28, 50, 44), (98, 146, 98), None)}
tipo, sal, caras, lado = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); base, osc, luz, tron = [np.array(c, float) * (.64 if i < 3 else .85) * (.72 + .28 * np.array([1.12, 1, 1.0])) if c else None for i, c in enumerate(T[tipo])]; r = np.random.default_rng(len(tipo) * 7 + ord(tipo[0])); alto = tron is not None
B = []
cy, rx, ry = (.68, .30, .2) if alto else (.42, .36, .2)
B.append((0, cy, 0, rx * .98, 0))
for anillo, n, y, q, t in (((0, 7, -.05, 1.0, .165), (1, 5, .1, .62, .17), (2, 1, .2, .0, .17)) if alto else ((0, 7, -.1, .95, .21), (1, 5, .1, .6, .2), (2, 1, .19, .0, .2))):
	for i in range(n):
		a = 2 * np.pi * (i + .5 * anillo + r.uniform(-.16, .16)) / n; B.append((np.cos(a) * rx * q, cy + y + r.uniform(-.025, .025), np.sin(a) * rx * q, t * r.uniform(.88, 1.14), 0))
B[0] = (0, cy, 0, rx * .8, 0); K = len(B)
if tipo in ("manzano", "arbusto"):
	for i in range(16 if tipo == "manzano" else 22):
		b = B[1 + i % (K - 1)]; d = r.normal(0, 1, 3); d[1] = abs(d[1]) * .8; f = np.array(b[:3]) - [0, cy, 0]; d = d / np.linalg.norm(d) + 1.2 * f / max(np.linalg.norm(f), .05); d /= np.linalg.norm(d); c = np.array(b[:3]) + d * b[3]; B.append((*c, .042 if tipo == "manzano" else .034, 1))
if tipo == "arbusto_ojos":
	for s in (-1, 1): B += [(s * .1, .5, .47, .095, 2), (s * .1 + .03, .49, .545, .045, 3)]
B = np.array(B); g = np.arange(-.62, .62, .011); Y = np.arange(-.02, 1.08, .011); X, YY, Z = np.meshgrid(g, Y, g, indexing="ij"); P = np.stack([X, YY, Z], -1).astype(np.float32); D = np.full(X.shape, 9., np.float32)
for b in B: D = np.minimum(D, np.linalg.norm(P - b[:3].astype(np.float32), axis=-1) - b[3])
def tronco(p):
	y = p[..., 1]; R = .055 + .05 * np.clip(1 - y / .2, 0, 1) ** 2 * (1 + .55 * np.cos(5 * np.arctan2(p[..., 2], p[..., 0]))) + .02 * np.clip((y - .4) / .2, 0, 1); return np.maximum(np.hypot(p[..., 0], p[..., 2]) - R, np.maximum(y - .62, -y))
if alto: D = np.minimum(D, tronco(P))
D = np.maximum(D, -P[..., 1]); v, f, _, _ = measure.marching_cubes(nd.gaussian_filter(D, .6), 0.0); v = v * .011 + [g[0], Y[0], g[0]]; m = trimesh.Trimesh(v, f)
if m.volume < 0: m.invert()
p, i = trimesh.sample.sample_surface(m, 300000, seed=1); p = np.asarray(p); nor = np.asarray(m.face_normals)[i]
d = np.stack([np.linalg.norm(p - b[:3], axis=1) - b[3] for b in B], 1); o = np.sort(d, 1); k = d.argmin(1); c = np.tile(base, (len(p), 1)); loc = (p - B[k, :3]) / B[k, 3:4]; on = .09 * np.sin(p[:, 0] * 31 + p[:, 2] * 23) + .06 * np.sin(p[:, 2] * 47)
c[loc[:, 1] + on < -.12] = osc; c[(loc[:, 1] + on > .62) & (loc[:, 0] + .4 * loc[:, 2] + on < .28)] = luz
pliegue = (o[:, 1] - o[:, 0] < .011) & (o[:, 0] > -.01)
tp = B[k, 4]; c[tp == 1] = (206, 44, 38); c[(tp == 1) & (loc[:, 1] > .5) & (loc[:, 0] < 0)] = (240, 120, 104); c[tp == 2] = (244, 240, 230); c[tp == 3] = (16, 14, 16)
if alto:
	t = tronco(p) < o[:, 0] - .004; a = np.arctan2(p[:, 2], p[:, 0]); c[t] = tron; c[t & (np.cos(a * 1.0 + .6) < -.15)] = tron * .72; veta = np.abs(np.sin(a * 6 + 2.2 * np.sin(p[:, 1] * 16))) < .1; c[t & veta & (np.sin(p[:, 1] * 41 + a * 3) > -.2)] = (34, 26, 24); pliegue |= np.abs(tronco(p) - o[:, 0]) < .008
c[pliegue] = (18, 16, 18); arco = (np.abs(np.hypot(loc[:, 0] - .1, loc[:, 2] - .25) - .46) < .035) & (loc[:, 1] > .55) & (np.sin(np.arctan2(loc[:, 2], loc[:, 0]) + B[k, 0] * 40) > .55) & (tp == 0); c[arco & (~t if alto else True)] = osc * .55
gr = nd.zoom(r.normal(0, 1, (24, 24, 24)), 4, order=1); q = ((p + .7) * 60).astype(int) % 96; c = np.clip(c * (1 + .045 * gr[q[:, 0], q[:, 1], q[:, 2]])[:, None] * (1 + .03 * r.normal(0, 1, len(p)))[:, None], 0, 255)
V = np.asarray(m.vertices, np.float32); s = V[:, 1].max(); R = malla.acaba(V / s, np.asarray(m.faces, np.int32), p / s, c.astype(np.float32), caras, lado); malla.guardar(sal, *R); print("copa", tipo, len(R[1]), np.ptp(R[0], 0).round(2))
