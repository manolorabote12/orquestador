"""Efectos pintados para juegos: fluido 2D propio (fluido.c) con fuego, humo y chispas, coloreado con la paleta del juego.
python efectos.py <carpeta de salida> [nombres]   ->  <nombre>.webp (hoja) y efectos.json {n,c,w,h,px,py,fps}"""
import ctypes, json, math, os, sys
import cv2, numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); SO = "/tmp/rig/fluido.so"
if not os.path.exists(SO): os.makedirs("/tmp/rig", exist_ok=True); assert os.system(f"gcc -O3 -march=native -ffast-math -shared -fPIC {AQUI}/fluido.c -o {SO} -lm") == 0
L = ctypes.CDLL(SO); F = np.ctypeslib.ndpointer(np.float32, flags="C"); f = ctypes.c_float; n_ = ctypes.c_int
L.paso.argtypes = [n_, n_, F, F, F, F, F, F] + [f] * 9 + [n_, n_, F]; L.paso.restype = None

class Fluido:
	def __init__(s, W, H, suelo=True, **k):
		s.W, s.H, s.suelo = W, H, suelo; s.u, s.v, s.hu, s.te, s.fu, s.p = (np.zeros((H, W), np.float32) for _ in range(6)); s.T = np.zeros(6 * W * H, np.float32); s.k = dict(dt=.5, buoy=.5, peso=.02, vort=.35, enfria=.03, quema=.25, expande=.5, disipa=.01, freno=.01); s.k.update(k); s.Y, s.X = np.mgrid[0:H, 0:W].astype(np.float32)
	def paso(s, veces=1):
		k = s.k
		for _ in range(veces): L.paso(s.W, s.H, s.u, s.v, s.hu, s.te, s.fu, s.p, k["dt"], k["buoy"], k["peso"], k["vort"], k["enfria"], k["quema"], k["expande"], k["disipa"], k["freno"], 40, int(s.suelo), s.T)
	def masa(s, x, y, r): d = np.sqrt((s.X - x) ** 2 + (s.Y - y) ** 2); return np.clip(1.4 - d / r * 1.4, 0, 1)
	def mete(s, x, y, r, hu=0., te=0., fu=0., vx=0., vy=0., radial=0.):
		m = s.masa(x, y, r); s.hu += m * hu; s.te += m * te; s.fu += m * fu; s.u += m * vx; s.v += m * vy
		if radial: d = np.sqrt((s.X - x) ** 2 + (s.Y - y) ** 2) + 1e-3; s.u += m * radial * (s.X - x) / d; s.v += m * radial * (s.Y - y) / d

FUEGO = [(0, (30, 8, 8)), (.18, (112, 22, 10)), (.38, (205, 62, 14)), (.6, (246, 132, 28)), (.8, (255, 204, 92)), (1, (255, 247, 214))]
LUNA = [(0, (24, 4, 14)), (.2, (96, 8, 28)), (.42, (188, 20, 40)), (.65, (240, 70, 66)), (.85, (255, 160, 130)), (1, (255, 236, 220))]
MAGIA = [(0, (10, 20, 40)), (.2, (18, 70, 96)), (.45, (34, 150, 160)), (.7, (96, 224, 204)), (.88, (190, 252, 232)), (1, (245, 255, 250))]
HUMO = ((38, 34, 44), (142, 132, 138)); POLVO = ((92, 78, 62), (204, 186, 156))

def rampa(t, R): p = np.array([a for a, _ in R]); c = np.array([b for _, b in R], float); return np.stack([np.interp(t, p, c[:, i]) for i in range(3)], -1)

def pinta(s, R=FUEGO, humo=HUMO, opaco=1.5, brillo=1.0, esc=2, luz=(-.55, .8), borde=.0):
	"""Densidad y temperatura -> pincelada: volumen con luz lateral, calor en rampa y bordes algo duros como la acuarela del juego."""
	a = lambda x: cv2.resize(x, None, fx=esc, fy=esc, interpolation=cv2.INTER_CUBIC); hu, te = np.clip(a(s.hu), 0, None), np.clip(a(s.te), 0, None); d = 1 - np.exp(-hu * opaco); g = cv2.GaussianBlur(hu, (0, 0), 2.2 * esc / 2); gx = cv2.Sobel(g, 5, 1, 0, scale=.25); gy = cv2.Sobel(g, 5, 0, 1, scale=.25); m = np.sqrt(gx * gx + gy * gy + .004); lam = np.clip(.5 - .5 * (gx * luz[0] + gy * luz[1]) / m, 0, 1); lam = lam * .75 + .25 * np.exp(-hu * .7)
	c = np.array(humo[0], float) * (1 - lam[..., None]) + np.array(humo[1], float) * lam[..., None]; t = np.clip(te * brillo, 0, 1); q = rampa(t, R); k = np.clip((t - .07) / .22, 0, 1)[..., None]; c = c * (1 - k) + q * k; al = np.maximum(d, np.clip((t - .05) / .16, 0, 1)); al = np.clip((al - .08) / .8, 0, 1); al = al * al * (3 - 2 * al); return np.dstack([c[..., ::-1], al * 255])[::-1].astype(np.float32)

def chispas(im, P, col0=(255, 236, 170), col1=(236, 96, 24), esc=2):
	"""Brasas: trazos con cola que se enfrian.  P = [(x,y,vx,vy,vida 0-1,grosor)] en coordenadas del fluido (y arriba)."""
	H = im.shape[0]; S = 8; tr = np.zeros(im.shape[:2] + (4,), np.float32)
	for x, y, vx, vy, v, g in P:
		if v <= 0: continue
		c = np.array(col1) * (1 - v) + np.array(col0) * v; a = (int(x * esc * S), int((H - y * esc) * S)); b = (int((x - vx) * esc * S), int((H - (y - vy) * esc) * S)); cv2.line(tr, a, b, (*c[::-1].tolist(), 255 * min(1, v * 2)), max(1, int(g)), cv2.LINE_AA, 3)
	k = tr[..., 3:] / 255; im[..., :3] = im[..., :3] * (1 - k) + tr[..., :3] * k; im[..., 3] = np.maximum(im[..., 3], tr[..., 3]); return im

def explosion(n=30, W=150, H=130, R=FUEGO, semilla=3, humo=HUMO):
	r = np.random.default_rng(semilla); s = Fluido(W, H, buoy=.32, vort=.42, enfria=.035, quema=.3, expande=.75, disipa=.022, freno=.025); cx = W / 2; F_ = []
	s.mete(cx, 16, 15, te=1.0, fu=1.5, radial=3.0, vy=1.2)
	for _ in range(9): a = r.uniform(.1, math.pi - .1); q = r.uniform(4, 13); s.mete(cx + q * math.cos(a), 14 + q * math.sin(a), r.uniform(4, 7), te=.8, fu=1.3, vx=5.5 * math.cos(a), vy=5 * math.sin(a))
	P = [[cx, 14, (2.2 + 4 * r.random()) * math.cos(a), (2 + 4.6 * r.random()) * math.sin(a), 1 + .5 * r.random(), r.integers(1, 4)] for a in r.uniform(.12, math.pi - .12, 46)]
	for i in range(n):
		s.paso(3 if i < 6 else 2)
		for q in P: q[0] += q[2]; q[1] += q[3]; q[3] -= .17; q[2] *= .955; q[3] *= .965; q[4] -= .05; (q[1] < 2 and q.__setitem__(3, abs(q[3]) * .3))
		im = pinta(s, R, humo, 1.3, 1.0); im = chispas(im, P)
		if i > n - 9: im[..., 3] *= (n - i) / 9
		F_.append(im)
	return F_, W / 2, 2, 24

def ver(F_, fuera, cada=1, fondo=(105, 125, 95)):
	x = [im[..., :3] * im[..., 3:] / 255 + np.array(fondo) * (1 - im[..., 3:] / 255) for im in F_[::cada]]; c = 6; x += [np.zeros_like(x[0])] * (-len(x) % c); cv2.imwrite(fuera, np.vstack([np.hstack(x[i:i + c]) for i in range(0, len(x), c)]).clip(0, 255))

if __name__ == "__main__" and len(sys.argv) > 1: import time; t = time.time(); F_, *_ = globals()[sys.argv[1]](); print(round(time.time() - t, 1), F_[0].shape); ver(F_, sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1)
