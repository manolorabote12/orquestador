"""Pone un arma de pie: a lo largo de +Y, altura 1, mango abajo y punta arriba. python arma.py m/a_x.glb cabeza|punta"""
import sys
import numpy as np, trimesh
f, modo = sys.argv[1:3]; m = trimesh.load(f, force="mesh", process=False); v = np.asarray(m.vertices); v = v - (v.max(0) + v.min(0)) / 2; w, V = np.linalg.eigh(np.cov(v.T)); R = np.stack([V[:, 1], V[:, 2], np.cross(V[:, 1], V[:, 2])], 1); q = v @ R; h = np.ptp(q[:, 1])
g = [np.ptp(q[(q[:, 1] * s) > h * .22][:, 0]) for s in (1, -1)]; arriba = g[0] > g[1] if modo == "cabeza" else g[0] < g[1]
if not arriba: R = R @ np.diag([-1., -1., 1.])
T = np.eye(4); T[:3, :3] = R.T; m.vertices = v; m.apply_transform(T); m.vertices = m.vertices / h; m.vertices -= [(m.bounds[0][0] + m.bounds[1][0]) / 2, m.bounds[0][1], (m.bounds[0][2] + m.bounds[1][2]) / 2]; m.export(f); print(f, m.extents.round(2))
