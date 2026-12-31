"""Infla un dibujo recortado hasta hacerlo volumen, como un peluche. python infla.py ref.png salida.glb [grosor]"""
import sys
import numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
import malla

ref, sal = sys.argv[1:3]; gr = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
im = Image.open(ref).convert("RGBA"); a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]; pad = 12
a = np.pad(a, ((pad, pad), (pad, pad), (0, 0))); m = a[..., 3] > 128; c3 = a[..., :3]; som = (c3.max(2) - c3.min(2) < 26) & (c3.mean(2) > 88); som[: int(m.shape[0] * .8)] = False; m &= ~nd.binary_dilation(som, iterations=3); et, n = nd.label(m); t = nd.sum(m, et, range(1, n + 1)); m = nd.binary_opening(et == 1 + int(np.argmax(t)), iterations=3); H, W = m.shape
ed = nd.distance_transform_edt(m); R = np.percentile(ed[m], 97); z = np.sqrt(np.clip(1 - (1 - np.clip(ed / R, 0, 1)) ** 2, 0, 1)) * R * .82 * gr; z = nd.gaussian_filter(z, H * .012) * m
p = max(H, W) / 46; ys, xs = np.mgrid[0:int(H / p) + 1, 0:int(W / p) + 1]; Y = np.clip((ys * p), 0, H - 1); X = np.clip((xs * p), 0, W - 1); den = m[Y.astype(int), X.astype(int)]
cer = nd.binary_dilation(den, np.ones((3, 3))) ; _, (iy, ix) = nd.distance_transform_edt(~m, return_indices=True)
fy, fx = iy[Y.astype(int), X.astype(int)], ix[Y.astype(int), X.astype(int)]; Yc = np.where(den, Y, fy); Xc = np.where(den, X, fx); Z = np.where(den, z[Y.astype(int), X.astype(int)], 0)
ident = -np.ones(den.shape, int); ident[cer] = np.arange(cer.sum()); N = int(cer.sum()); x = Xc[cer]; y = Yc[cer]; zz = Z[cer]
F = []
for i in range(den.shape[0] - 1):
	for j in range(den.shape[1] - 1):
		q = [ident[i, j], ident[i, j + 1], ident[i + 1, j + 1], ident[i + 1, j]]
		if min(q) >= 0 and den[i:i + 2, j:j + 2].any():
			cx, cy = x[q].mean(), y[q].mean()
			if m[int(cy), int(cx)] or den[i:i + 2, j:j + 2].sum() >= 2: F += [(q[0], q[3], q[2]), (q[0], q[2], q[1])]
F = np.array(F); alto = y.max() - y.min(); P = np.column_stack([(x - W / 2), (y.max() - y), zz]) / alto; Pb = P * [1, 1, -1]
_, (iy, ix) = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=3), return_indices=True); C = a[iy, ix, :3]; b = np.stack([nd.gaussian_filter(np.minimum(C[..., c], np.percentile(C[m][:, c], 70)), H * .03) for c in range(3)], 2) * .8
T = Image.fromarray(np.concatenate([C, b], 1).clip(0, 255).astype(np.uint8)).resize((1024, 512), Image.LANCZOS)
u = np.column_stack([x / W / 2, 1 - y / H]); V = np.vstack([P, Pb]); U = np.vstack([u, u + [.5, 0]]); FF = np.vstack([F, F[:, ::-1] + N])
me = trimesh.Trimesh(V, np.vstack([F, F[:, ::-1] + N]), process=False); nn = np.asarray(me.vertex_normals).copy()
bor = np.abs(V[:, 2]) < 1e-6; g = np.column_stack([-nd.sobel(nd.gaussian_filter(ed, 3), 1)[y.astype(int), x.astype(int)], nd.sobel(nd.gaussian_filter(ed, 3), 0)[y.astype(int), x.astype(int)], np.zeros(N)]); g = np.vstack([g, g]); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None]; nn[bor] = g[bor]
if (nn[:N][~bor[:N], 2]).mean() < 0: FF = FF[:, ::-1]; nn[~bor] *= -1
malla.guardar(sal, V, FF, nn, U, T); print("OK", sal, len(FF), "caras")
