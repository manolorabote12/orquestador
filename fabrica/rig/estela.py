"""Estela del arma: sigue la punta real de la espada, maza o guadana y la pinta detras del personaje en su hoja de ataque ya dibujada.
python estela.py <personaje>   (lee y reescribe SAL/lr_<personaje>_attack.webp)"""
import json, math, os, sys
os.environ["RIG_PREVIA"] = ""; os.environ.pop("RIG_PREVIA")
import numpy as np, cv2, bpy
from PIL import Image
import hacer, escena, monstruos, tropas
E = {"dama": ("h", 1, -1, (205, 218, 255), 1), "gigante": ("m", 3, -1, (235, 210, 175), .8), "escudero": ("h", 1, -1, (225, 228, 235), .8), "caballero": ("h", 1, -1, (255, 236, 190), 1), "jefe_ruinas": ("h", 1, -1, (120, 210, 255), 1), "bruto": ("c", 0, -1, (235, 205, 170), .75), "ahogado": ("a", 5, 0, (190, 225, 215), .7), "espectro": ("", 0, -1, (170, 240, 255), .9)}

def main(q, anim="attack"):
	at, a, b, col, fz = E[q]; T = []; P0 = hacer.Pieza.poner; act = {}
	def poner(self, pts, *r, **k): self.pts = np.asarray(pts, float).copy(); P0(self, pts, *r, **k)
	hacer.Pieza.poner = poner; H0 = hacer.HERRAMIENTA[q]
	def crea(): act["h"] = H0(); return act["h"]
	hacer.HERRAMIENTA[q] = crea
	def foto(*_):
		h = act["h"]; pz = getattr(h, at) if at else max(hacer.piezas(h), key=lambda p: p.pts[-1][2] * 0 - np.linalg.norm(p.pts[0] - p.pts[-1]) if False else p.pts[:, 2].max()); s = bpy.context.scene.camera; R = np.array(s.matrix_world.to_3x3()); T.append([((x - np.array(s.location)) @ R)[:2] for x in (pz.pts[a], pz.pts[b])])
	escena.foto = foto; sal, hacer.SAL = hacer.SAL, "/tmp/_estela"; g = np.zeros((40, 40, 4), np.uint8); g[5:35, 5:35] = 255; hacer.pintar = lambda f, s: g.copy(); hacer.hacer(q, [anim]); T = np.array(T)
	m = json.load(open(f"{sal}/lr_{q}.json"))[anim]; f = f"{sal}/lr_{q}_{anim}.webp"; im = np.array(Image.open(f).convert("RGBA")).astype(np.float32); n, c, w, h, al = (int(m[k]) for k in ("n", "c", "w", "h", "alto")); assert n == len(T), (n, len(T))
	X = np.stack([m["px"] + T[..., 0] * al, m["py"] - .62 * al * math.cos(.06) - T[..., 1] * al], -1); sub = 8; t = np.linspace(0, n - 1, (n - 1) * sub + 1); i0 = np.clip(t.astype(int), 0, n - 2); u = (t - i0)[:, None, None]; p = lambda k: X[np.clip(i0 + k, 0, n - 1)]  # noqa: E731
	C = .5 * (2 * p(0) + (p(1) - p(-1)) * u + (2 * p(-1) - 5 * p(0) + 4 * p(1) - p(2)) * u ** 2 + (3 * p(0) - p(-1) - 3 * p(1) + p(2)) * u ** 3); vel = np.r_[0, np.linalg.norm(np.diff(C[:, 1], axis=0), axis=1)] * sub
	for i in range(n):
		k = np.zeros((h, w), np.float32); e = i * sub; largo = int(sub * 2.9)
		for j in range(max(1, e - largo), e + 1):
			v = min(1, max(0, vel[j] - 14) / 34) * (1 - (e - j) / largo) ** 1.2 * fz
			if v <= .02: continue
			A0, A1, B1, B0 = C[j - 1, 0], C[j - 1, 1], C[j, 1], C[j, 0]
			for l0, l1, z in [(x / 12, (x + 1) / 12, .06 + .86 * ((x + .5) / 12) ** 2.2) for x in range(12)]: s_ = np.zeros((h, w), np.uint8); q_ = [A0 + (A1 - A0) * l0, A0 + (A1 - A0) * l1, B0 + (B1 - B0) * l1, B0 + (B1 - B0) * l0]; cv2.fillPoly(s_, [np.int32(np.array(q_) * 16)], int(255 * v * z), cv2.LINE_AA, 4); k = np.maximum(k, s_)
		if k.max() < 4: continue
		k = cv2.GaussianBlur(k, (0, 0), 1.1) / 255; y, x = (i // c) * h, (i % c) * w; F = im[y:y + h, x:x + w]; af = F[..., 3] / 255; ao = af + k * (1 - af); F[..., :3] = (F[..., :3] * af[..., None] + np.array(col, np.float32) * (k * (1 - af))[..., None]) / np.maximum(ao, 1e-3)[..., None]; F[..., 3] = ao * 255
	Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(f, quality=90, method=6); print("estela", q, vel.max())

if __name__ == "__main__":
	sys.modules["hacer"] = hacer; main(*sys.argv[1:3])
