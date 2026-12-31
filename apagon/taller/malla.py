"""Aligera una malla de TRELLIS.2 sin romperla: simplifica la forma, despliega de nuevo la textura y copia el color del punto mas cercano del original."""
import io, sys
import numpy as np, trimesh, fast_simplification, xatlas
from PIL import Image
from scipy.spatial import cKDTree
from scipy import ndimage as nd


def leer(ruta):
	s = trimesh.load(ruta, force="mesh", process=False); im = s.visual.material.baseColorTexture.convert("RGB")
	return np.asarray(s.vertices, float), np.asarray(s.faces), np.asarray(s.visual.uv, float), np.asarray(im)


def nube(v, f, uv, tex, n=500000):
	"""Puntos repartidos por la superficie con su color y su normal."""
	a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; nor = np.cross(b - a, c - a); ar = np.linalg.norm(nor, axis=1); rng = np.random.default_rng(1)
	t = rng.choice(len(f), n, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(n))[:, None], rng.random(n)[:, None]; w = np.hstack([1 - r1, r1 * (1 - r2), r1 * r2])
	p = (w[..., None] * v[f[t]]).sum(1); q = (w[..., None] * uv[f[t]]).sum(1); h, l, _ = tex.shape
	x = np.clip((q[:, 0] % 1 * l).astype(int), 0, l - 1); y = np.clip(((1 - q[:, 1] % 1) * h).astype(int), 0, h - 1)
	return p, tex[y, x].astype(np.float32), nor[t] / np.maximum(ar[t], 1e-12)[:, None]


def por_fuera(v, f, n=48, R=256):
	"""Caras que se ven desde alguna direccion. Los modelos traen una cascara interior que solo estorba."""
	a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; cen = (a + b + c) / 3; nor = np.cross(b - a, c - a); nor /= np.maximum(np.linalg.norm(nor, axis=1), 1e-12)[:, None]
	o = (v.max(0) + v.min(0)) / 2; t = np.linalg.norm(v - o, axis=1).max(); P = np.concatenate([(v - o) / t, (cen - o) / t]); C = (cen - o) / t; ve = np.zeros(len(f), int)
	for i in range(n):
		y = 1 - 2 * (i + .5) / n; r = np.sqrt(1 - y * y); g = i * 2.39996; d = np.array([r * np.cos(g), y, r * np.sin(g)]); u = np.cross(d, [0, 1, 0] if abs(y) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
		px = ((P @ np.stack([u, w], 1) * .49 + .5) * R).astype(int).clip(0, R - 1); k = px[:, 0] * R + px[:, 1]; z = P @ d; m = np.full(R * R, -9.0); np.maximum.at(m, k, z)
		kc = k[len(v):]; ve += (z[len(v):] > m[kc] - .022) & (nor @ d > .1)
	return ve > 0


def pinta(p, nor, ref, cuello=.72):
	"""Color del dibujo de frente proyectado sobre el modelo. Por detras se usa el mismo color, y en la nuca, el del borde del pelo."""
	im = np.asarray(Image.open(ref).convert("RGBA")).astype(np.float32); al = im[..., 3] > 200; al = nd.binary_erosion(al, iterations=int(__import__("os").environ.get("BORDE", "11"))); _, (iy, ix) = nd.distance_transform_edt(~al, return_indices=True); C = im[iy, ix, :3]; h, l = al.shape
	mn, mx = p.min(0), p.max(0); u = (p[:, 0] - mn[0]) / (mx[0] - mn[0]); v = 1 - (p[:, 1] - mn[1]) / (mx[1] - mn[1]); y = np.clip((v * (h - 1)).astype(int), 0, h - 1); x = np.clip((u * (l - 1)).astype(int), 0, l - 1); c = C[y, x].copy()
	nuca = (v < 1 - cuello) & (nor[:, 2] < .15); iz = np.argmax(al, 1); de = l - 1 - np.argmax(al[:, ::-1], 1); k = np.where(u < .5, iz[y] + 6, de[y] - 6).clip(0, l - 1); c[nuca] = C[y, k][nuca]; return c


def piel(p, res):
	"""Una sola piel cerrada alrededor de la nube de puntos: adios cascaras interiores y migas."""
	from skimage import measure
	mn = p.min(0); h = np.ptp(p, 0).max() / res; q = ((p - mn) / h).astype(int) + 4; G = np.zeros(q.max(0) + 5, bool); G[tuple(q.T)] = True
	G = nd.binary_closing(G, iterations=2); L = np.stack([nd.binary_fill_holes(G)] + [np.stack([nd.binary_fill_holes(x) for x in np.moveaxis(G, e, 0)]).swapaxes(0, 0) if e == 0 else np.moveaxis(np.stack([nd.binary_fill_holes(x) for x in np.moveaxis(G, e, 0)]), 0, e) for e in range(3)]).sum(0) >= 2
	L |= G; e, n = nd.label(L); t = nd.sum(L, e, range(1, n + 1)); L = np.isin(e, [i + 1 for i, x in enumerate(t) if x > max(t) * .01])
	v, f, _, _ = measure.marching_cubes(nd.gaussian_filter(L.astype(np.float32), .9), .5); v = (v - 4 + .5) * h + mn
	m = trimesh.Trimesh(v, f[:, ::-1]); trimesh.smoothing.filter_taubin(m, iterations=8)
	if m.volume < 0: m.invert()
	return np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32)


def aligera(ruta, caras, lado, gamma=1.0):
	v, f, uv, tex = leer(ruta); q = por_fuera(v, f); print('caras por fuera', int(q.sum()), 'de', len(f)); f = f[q]; p, col, nor = nube(v, f, uv, tex); ref = __import__('os').environ.get('REF')
	if ref: col = pinta(p, nor, ref)
	m = trimesh.Trimesh(v, f, process=False); m.merge_vertices(merge_tex=True, merge_norm=True); m.update_faces(m.nondegenerate_faces()); m.update_faces(m.unique_faces())
	V, F = np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32)
	if __import__('os').environ.get('PIEL'): V, F = piel(p, int(__import__('os').environ['PIEL']))
	if len(F) > caras: V, F = fast_simplification.simplify(V, F, target_count=caras, agg=4)
	m = trimesh.Trimesh(V, F, process=True); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices(); N = np.asarray(m.vertex_normals); V, F = np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32)
	at = xatlas.Atlas(); at.add_mesh(V, F); o = xatlas.PackOptions(); o.resolution = lado; o.padding = 3; o.bilinear = True; at.generate(xatlas.ChartOptions(), o); mp, I, U = at[0]
	U = U * np.array([at.width, at.height]) / max(at.width, at.height)
	# Cada pixel de la textura nueva sabe a que punto de la malla corresponde.
	pos = np.zeros((lado, lado, 3), np.float32); hay = np.zeros((lado, lado), bool); P = V[mp]; X = U * lado
	for a, b, c in I:
		t = X[[a, b, c]]; x0, y0 = np.floor(t.min(0) - 1).astype(int); x1, y1 = np.ceil(t.max(0) + 1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, lado), min(y1, lado)
		if x1 <= x0 or y1 <= y0: continue
		gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
		if abs(d) < 1e-9: continue
		u = ((gx - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (gy - t[0, 1])) / d; w = ((t[1, 0] - t[0, 0]) * (gy - t[0, 1]) - (gx - t[0, 0]) * (t[1, 1] - t[0, 1])) / d
		k = (u > -.02) & (w > -.02) & (u + w < 1.02); q = P[a] * (1 - u - w)[..., None] + P[b] * u[..., None] + P[c] * w[..., None]; s = pos[y0:y1, x0:x1]; s[k] = q[k]; hay[y0:y1, x0:x1] |= k
	arb = cKDTree(p); d, ix = arb.query(pos[hay], k=4, workers=-1); w = 1 / (d + 1e-5); T = np.zeros((lado, lado, 3), np.float32); T[hay] = (col[ix] * w[..., None]).sum(1) / w.sum(1)[:, None]
	_, (iy, ix) = nd.distance_transform_edt(~hay, return_indices=True); T = T[iy, ix]
	if gamma != 1: T = 255 * (T / 255) ** gamma
	uv2 = np.column_stack([U[:, 0], 1 - U[:, 1]]); return P, I, N[mp], uv2, Image.fromarray(T.clip(0, 255).astype(np.uint8))


def guardar(ruta, P, I, N, uv, im):
	m = trimesh.Trimesh(P, I, vertex_normals=N, process=False); m.visual = trimesh.visual.TextureVisuals(uv=uv, material=trimesh.visual.material.PBRMaterial(baseColorTexture=im, metallicFactor=0, roughnessFactor=1)); m.export(ruta)


if __name__ == "__main__":
	r = aligera(sys.argv[1], int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5]) if len(sys.argv) > 5 else 1.0); guardar(sys.argv[2], *r); print("malla", len(r[0]), "vertices", len(r[1]), "caras")
