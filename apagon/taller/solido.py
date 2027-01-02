"""Volumen de verdad para dibujos hechos de frente (arbustos, setas, hierba...), que TRELLIS deja planos.
python solido.py torno|cruz|arana|ojo ref.png sal.glb caras textura [fondo=1.0] [copias=3] [giro=0]"""
import sys
import numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
from skimage import measure
import malla

modo, ref, sal, caras, lado = sys.argv[1:4] + [int(x) for x in sys.argv[4:6]]; op = dict(x.split("=") for x in sys.argv[6:]); FZ = float(op.get("fondo", 1)); CO = int(op.get("copias", 3)); GI = float(op.get("giro", 0)); N = int(op.get("res", 150))
im = Image.open(ref).convert("RGBA"); im = im.crop(im.getbbox()); e = N / max(im.size); ch = im.resize((max(4, int(im.width * e)), max(4, int(im.height * e))), Image.LANCZOS); A = np.asarray(ch); M = A[..., 3] > 110; M = nd.binary_fill_holes(M) if modo == "torno" else M
h, w = M.shape; big = np.asarray(im).astype(np.float32); bm = nd.binary_erosion(big[..., 3] > 200, iterations=max(2, int(im.height * .006))); _, (iy, ix) = nd.distance_transform_edt(~bm, return_indices=True); COL = big[iy, ix, :3]


def tramos(fila):
	d = np.diff(np.concatenate([[0], fila.astype(int), [0]])); return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))


def hondo():
	"""Semifondo de cada punto: cada tramo horizontal es un circulo; se suaviza en vertical."""
	D = np.zeros((h, w)); C = np.zeros((h, w)); R = np.ones((h, w))
	for y in range(h):
		for a, b in tramos(M[y]):
			r = (b - a) / 2; c = (a + b) / 2; x = np.arange(a, b) + .5; D[y, a:b] = np.sqrt(np.maximum(0, r * r - (x - c) ** 2)); C[y, a:b] = c; R[y, a:b] = r
	return nd.gaussian_filter(D, (2.2, .6)) * M, C, R


def volumen(D, fz):
	m = int(np.ceil(D.max() * fz)) + 3; z = np.arange(-m, m + 1); return (np.abs(z)[None, None] <= (D * fz)[..., None]) & M[..., None], m


def malla_de(V, esc=1.0):
	G = np.pad(V, 3).astype(np.float32); v, f, _, _ = measure.marching_cubes(nd.gaussian_filter(G, 1.0), .42); return v - 3, f


def muestra(px, py):
	return COL[np.clip((py / h * COL.shape[0]).astype(int), 0, COL.shape[0] - 1), np.clip((px / w * COL.shape[1]).astype(int), 0, COL.shape[1] - 1)]


def nube(V, F, n=260000):
	m = trimesh.Trimesh(V, F, process=False); p, i = trimesh.sample.sample_surface(m, n, seed=1); return np.asarray(p), np.asarray(m.face_normals)[i]


def final(V, F, p, c):
	V = np.asarray(V, np.float32); s = V[:, 1].max() - V[:, 1].min(); o = np.array([0, V[:, 1].min(), 0]); m = trimesh.Trimesh((V - o) / s, F, process=False)
	if m.volume < 0: m.invert()
	p = (p - o) / s; r = malla.acaba(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32), p, c.astype(np.float32), caras, lado); P, I, NN, uv, t = r
	a = np.radians(GI); Q = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); malla.guardar(sal, P @ Q.T, I, NN @ Q.T, uv, t); print("solido", sal.split("/")[-1], len(I), np.ptp(P @ Q.T, 0).round(2))


def torno():
	D, C, R = hondo(); V, m = volumen(D, FZ); v, f = malla_de(V); xyz = np.column_stack([v[:, 1] + .5 - w / 2, h - v[:, 0], v[:, 2] - m]); p, _ = nube(xyz, f)
	y = np.clip(h - p[:, 1], 0, h - 1); x = p[:, 0] + w / 2; _, (jy, jx) = nd.distance_transform_edt(~M, return_indices=True); a, b = y.astype(int), np.clip(x, 0, w - 1).astype(int); c, r = C[jy[a, b], jx[a, b]], R[jy[a, b], jx[a, b]]
	if op.get("vistas", "4") == "2": return final(xyz, f, p, muestra(np.clip(x, 0, w - 1), y))
	t = np.arctan2(x - c, p[:, 2] / FZ); k = np.round(t / (np.pi / 2)); d = (t - k * np.pi / 2) / (np.pi / 4) * np.where(k.astype(int) % 2 == 0, 1, -1); final(xyz, f, p, muestra(np.clip(np.where(("nuca" in op) & (p[:, 2] < -.25 * r), c - r * (.72 + .1 * np.sin(d)), c + r * np.sin(d * 1.15)), 0, w - 1), y))


def cruz():
	"""La misma mata repetida alrededor de su eje, con cada hoja redonda."""
	D, _, _ = hondo(); D = np.minimum(nd.distance_transform_edt(M) * 1.15, D + 1); D = np.sqrt(np.maximum(D, 0) * float(op.get("gordo", 3.0))) * M; L = int(w * 1.5) | 1; G = np.zeros((h, L, L), bool); g = np.arange(L) - L // 2; X, Z = np.meshgrid(g, g, indexing="ij"); angs = [np.pi * i / CO for i in range(CO)]; Y = np.arange(h)[:, None, None]
	pie = float(np.mean(np.where(M[int(h * .93):].any(0))[0])) if op.get("eje", "pie") == "pie" else w / 2
	for a in angs:
		u = X * np.cos(a) + Z * np.sin(a) + pie; q = -X * np.sin(a) + Z * np.cos(a); ui = np.clip(u.round().astype(int), 0, w - 1); den = (u >= 0) & (u < w); G |= den[None] & M[:, ui] & (np.abs(q)[None] <= D[:, ui])
	v, f = malla_de(G); xyz = np.column_stack([v[:, 1] - L // 2, h - v[:, 0], v[:, 2] - L // 2]); p, _ = nube(xyz, f); y = np.clip(h - p[:, 1], 0, h - 1); me = np.full(len(p), 1e9); c = np.zeros((len(p), 3))
	for a in angs:
		u = np.clip(p[:, 0] * np.cos(a) + p[:, 2] * np.sin(a) + pie, 0, w - 1); q = np.abs(-p[:, 0] * np.sin(a) + p[:, 2] * np.cos(a)) + 9 * ~M[y.astype(int), u.astype(int)]; k = q < me; me[k] = q[k]; c[k] = muestra(u, y)[k]
	final(xyz, f, p, c)


def tubo(a, b, r, r2=None):
	a, b = np.array(a, float), np.array(b, float); m = trimesh.creation.cylinder(1, 1, sections=8); v = m.vertices.copy(); t = v[:, 2] + .5; v[:, :2] *= (r + ((r2 or r) - r) * t)[:, None]; d = b - a; l = np.linalg.norm(d); v[:, 2] = t * l; T = trimesh.geometry.align_vectors([0, 0, 1], d / l)[:3, :3]; return trimesh.Trimesh(v @ T.T + a, m.faces)


def patas(tipo):
	"""Cuerpo redondo con la cara del dibujo delante y patas de verdad alrededor."""
	e = trimesh.creation.icosphere(4, 1.0); S = np.array([.5, .46, .5]) if tipo == "arana" else np.array([.5, .5, .5]); cy = .62 if tipo == "arana" else .95; v = e.vertices * S + [0, cy, 0]; x0, y0, x1, y1 = [float(q) for q in op["cara"].split(",")]
	p, i = trimesh.sample.sample_surface(trimesh.Trimesh(v, e.faces), 160000, seed=1); p = np.asarray(p); u = (p - [0, cy, 0]) / S; fr = u[:, 2] > -.25; liso = np.array([float(q) for q in op["liso"].split(",")]); k = np.clip(u[:, :2] * .97, -1, 1); H, W = big.shape[:2]
	px = ((x0 + x1) / 2 + k[:, 0] * (x1 - x0) / 2) * W; py = ((y0 + y1) / 2 - k[:, 1] * (y1 - y0) / 2) * H; c = np.where(fr[:, None], COL[np.clip(py.astype(int), 0, H - 1), np.clip(px.astype(int), 0, W - 1)], liso); c[(u[:, 2] <= -.25)] = liso * (.86 + .14 * (u[u[:, 2] <= -.25][:, 1:2] > .2)); ps = [trimesh.Trimesh(v, e.faces)]; P = [p]; C = [c]; neg = np.array([26, 22, 24.])
	if tipo == "arana": ang = [25, 62, 100, 138]; an = [np.radians(a * s) for a in ang for s in (1, -1)]
	else: an = [np.radians(a) for a in (35, -35, 145, -145)]
	for a in an:
		d = np.array([np.sin(a), 0, np.cos(a)])
		if tipo == "arana": q = [d * .36 + [0, .55, 0], d * .82 + [0, .98, 0], d * 1.08 + [0, .42, 0], d * 1.2 + [0, 0, 0]]; rr = [.05, .062, .05, .012]
		else: q = [d * .24 + [0, .56, 0], d * .34 + [0, .1, 0], d * .34 + [0, .0, 0]]; rr = [.085, .1, .15]
		for j in range(len(q) - 1):
			t = tubo(q[j], q[j + 1], rr[j], rr[j + 1]); ps.append(t); s, _ = trimesh.sample.sample_surface(t, 5000, seed=2); P.append(np.asarray(s)); C.append(np.tile(neg, (5000, 1)))
			if j: b = trimesh.creation.icosphere(1, rr[j] * 1.25); b.apply_translation(q[j]); ps.append(b); s, _ = trimesh.sample.sample_surface(b, 1500, seed=2); P.append(np.asarray(s)); C.append(np.tile(np.array([150, 30, 26.]) if tipo == "arana" else neg, (1500, 1)))
	m = trimesh.util.concatenate(ps); final(m.vertices, m.faces, np.vstack(P), np.vstack(C))


{"torno": torno, "cruz": cruz, "arana": lambda: patas("arana"), "ojo": lambda: patas("ojo")}[modo]()
