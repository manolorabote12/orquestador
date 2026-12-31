"""Quita el fondo liso de una pieza (relleno desde los bordes) y la recorta. python recorta.py ent.png sal.png lado [magenta]"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd


def recorta(ent, sal, lado, magenta=False, huecos=True):
	a = np.asarray(Image.open(ent).convert("RGB")).astype(float); h, w, _ = a.shape
	borde = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)]); f = np.median(borde, 0)
	sat = a.max(2) - a.min(2); dif = np.abs(a - f).max(2)
	if magenta: fondo = (a[..., 0] - a[..., 1] > 70) & (a[..., 2] - a[..., 1] > 30)
	else: fondo = (dif < 20) | ((sat < 16) & (a.mean(2) > 105) & (np.abs(a - f).mean(2) < 85) & (nd.gaussian_gradient_magnitude(a.mean(2), 1.5) < 5))
	et, n = nd.label(fondo); b = np.unique(np.concatenate([et[0], et[-1], et[:, 0], et[:, -1]])); m = np.isin(et, b[b > 0])
	if huecos and not magenta:
		## Huecos encerrados (entre las piernas, rejas) y la sombra del suelo.
		t = nd.sum(fondo, et, range(n + 1)); c = nd.mean(dif, et, range(n + 1)); m |= np.isin(et, [i for i in range(1, n + 1) if t[i] > h * w * .0006 and c[i] < 13])
		som = (sat < 22) & (a.mean(2) > 95) & (a.mean(2) < f.mean() + 8); som[: int(h * .72)] = False; m |= som & nd.binary_dilation(m, iterations=14)
	m = ~nd.binary_dilation(m, iterations=2); et, n = nd.label(m); t = nd.sum(m, et, range(1, n + 1)); m = np.isin(et, [i + 1 for i, x in enumerate(t) if x > max(t) * .03]) if n else m
	al = nd.gaussian_filter(m.astype(float), 1.0) * m
	im = Image.fromarray(np.dstack([a, al * 255]).clip(0, 255).astype(np.uint8), "RGBA"); c = im.getchannel("A").point(lambda x: 255 * (x > 20)).getbbox(); im = im.crop(c); im.thumbnail((lado, lado), Image.LANCZOS); im.save(sal, optimize=True)


if __name__ == "__main__":
	recorta(sys.argv[1], sys.argv[2], int(sys.argv[3]), len(sys.argv) > 4)
