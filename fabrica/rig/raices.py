"""Raices que brotan del suelo y se cierran: hoja fx_raices en el mismo acabado que los personajes."""
import math, sys, os
import numpy as np, cv2, bpy
from PIL import Image
import hacer, escena, json
def main(sal, n=20):
	bpy.ops.wm.read_factory_settings(use_empty=True); r = np.random.default_rng(3); me = bpy.data.meshes.new("b"); me.from_pydata([(0, 0, -9), (.01, 0, -9), (0, .01, -9)], [], [(0, 1, 2)]); ob = bpy.data.objects.new("b", me); bpy.context.scene.collection.objects.link(ob); escena.preparar(ob, 330, 1.5, 280, 14, .55); R = []
	for k in range(9): a = 2 * math.pi * k / 9 + r.uniform(-.2, .2); R.append((a, r.uniform(.2, .34), r.uniform(.5, .95), r.uniform(.026, .05), r.uniform(2, 4) * r.choice([-1, 1]), hacer.Pieza(16, (.13, .075, .035), False, 7), [hacer.Pieza(3, (.12, .3, .05), False, 5) for _ in range(3)]))
	F = []
	for i in range(n):
		u = i / (n - 1); g = min(1, u / .42); g = 1 - (1 - g) ** 2.6; baja = max(0, (u - .74) / .26) ** 1.6
		for a, d, al, gr, tw, p, H in R:
			s = np.linspace(0, 1, 16); z = al * s * g; ro = d * (1 - .85 * s ** 1.4 * g) ; an = a + tw * .32 * s ** 1.5 * g; P = np.stack([ro * np.cos(an) + .025 * np.sin(s * 14 + a), ro * np.sin(an) + .025 * np.cos(s * 11 + a), z - .06 - baja * (al + .1)], 1); w = gr * (1 - s) ** .75 * (.35 + .65 * g) + .003; p.poner(P, w)
			for j, h in enumerate(H): q = P[5 + j * 3]; dr = hacer.uni(np.array([math.cos(a + j * 2), math.sin(a + j * 2), .7])); e = .085 * max(0, min(1, (u - .2 - j * .06) / .2)); h.poner([q, q + dr * e * .5, q + dr * e], [.004, .26 * e + .001, .001], aplasta=.35)
		escena.foto("/tmp/_r.png"); f = hacer.pintar(cv2.imread("/tmp/_r.png", -1), 1.5); H_ = f.shape[0]; suelo = int(H_ / 2 + .55 * H_ / 1.5) + 2; f[suelo:] = 0; F.append(f)
	A = np.stack([f[..., 3] for f in F]).max(0) > 16; yy, xx = np.where(A); x0, x1, y0 = xx.min(), xx.max() + 1, yy.min(); w, h = x1 - x0, suelo - y0; c = min(n, 2040 // w); G = np.zeros((h * ((n + c - 1) // c), w * c, 4), np.uint8)
	for i, f in enumerate(F): G[(i // c) * h:(i // c + 1) * h, (i % c) * w:(i % c + 1) * w] = f[y0:suelo, x0:x1]
	Image.fromarray(cv2.cvtColor(G, cv2.COLOR_BGRA2RGBA)).save(f"{sal}/fx_raices.webp", quality=90); j = json.load(open(f"{sal}/efectos.json")); j["raices"] = {"n": n, "c": c, "w": int(w), "h": int(h), "px": float(f.shape[1] / 2 - x0), "py": float(h - 3), "fps": 20}; json.dump(j, open(f"{sal}/efectos.json", "w"), default=float); cv2.imwrite("/tmp/luna/ra.png", np.hstack([x[..., :3] * (x[..., 3:] / 255.) + np.array([95, 78, 66]) * (1 - x[..., 3:] / 255.) for x in F[::3]]).astype(np.uint8))
main(sys.argv[1])
