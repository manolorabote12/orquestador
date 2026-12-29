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

def ruido(H, W, esc, r): a = r.normal(size=(max(2, int(H / esc)), max(2, int(W / esc)))).astype(np.float32); return cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC)

def agita(s, r, k, esc=9):
	"""Remolinos al azar donde hay materia: rompe la forma de seta y da bordes de nube."""
	p = ruido(s.H, s.W, esc, r) + .6 * ruido(s.H, s.W, esc / 2, r); m = np.clip(s.te + s.hu, 0, 1); s.u += k * m * cv2.Sobel(p, 5, 0, 1); s.v -= k * m * cv2.Sobel(p, 5, 1, 0)

def brasas(r, n, x, y, v0, v1, a0=.12, a1=math.pi - .12, vida=1.2): return [[x, y, r.uniform(v0, v1) * math.cos(a), r.uniform(v0, v1) * math.sin(a), vida * (.7 + .6 * r.random()), r.integers(1, 3)] for a in r.uniform(a0, a1, n)]

def vuelan(P, g=.17, fr=.96, gasto=.05):
	for q in P:
		q[0] += q[2]; q[1] += q[3]; q[3] = q[3] * fr - g; q[2] *= fr; q[4] -= gasto
		if q[1] < 2: q[3] = abs(q[3]) * .3; q[1] = 2

def fin(im, i, n, k): im[..., 3] *= min(1, (n - i) / k); return im

def explosion(n=30, W=170, H=140, R=FUEGO, semilla=3, humo=HUMO, fuerza=1.0, col=((255, 236, 170), (236, 96, 24))):
	r = np.random.default_rng(semilla); s = Fluido(W, H, buoy=.09, vort=.5, enfria=.13, quema=.55, expande=.95, disipa=.03, freno=.055); cx = W / 2; F_ = []
	for _ in range(15): a = r.uniform(.05, math.pi - .05); q = r.uniform(1, 13) * fuerza; s.mete(cx + q * 1.25 * math.cos(a), 9 + q * .9 * math.sin(a), r.uniform(4, 9) * fuerza, te=r.uniform(.3, .8), fu=r.uniform(.3, .9), hu=.2, vx=6.5 * fuerza * math.cos(a), vy=5.5 * fuerza * math.sin(a))
	P = brasas(r, 40, cx, 10, 1.5, 6 * fuerza)
	for i in range(n):
		for _ in range(3 if i < 7 else 2): agita(s, r, .5 if i < 8 else .12); s.paso()
		vuelan(P); F_.append(fin(chispas(pinta(s, R, humo, 1.5, .62), P, *col), i, n, 10))
	return F_, W, 0, 24

def explosion_verde(): return explosion(28, R=[(0, (8, 26, 10)), (.18, (16, 74, 26)), (.42, (44, 158, 40)), (.66, (128, 226, 62)), (.86, (214, 255, 140)), (1, (250, 255, 226))], semilla=8, humo=((30, 40, 34), (112, 138, 110)), col=((230, 255, 150), (60, 190, 50)))

class Nube:
	"""Bocanadas que nacen, crecen y se enfrian; se funden en una sola masa deshilachada por el ruido."""
	def __init__(s, W, H, sem=1): s.W, s.H, s.P, s.r = W, H, [], np.random.default_rng(sem); s.n1, s.n2 = ruido(H * 2, W * 2, 13, s.r), ruido(H * 2, W * 2, 6, s.r); s.t = 0; s.hu = s.te = None; s.Y, s.X = np.mgrid[0:H, 0:W].astype(np.float32)
	def echa(s, x, y, vx, vy, r0, r1, vida, hu, te): s.P.append([x, y, vx, vy, r0, r1, vida, 0.0, hu, te])
	def paso(s, fr=.92, sube=.0, dx=0):
		s.t += 1; hu = np.zeros((s.H, s.W), np.float32); te = hu.copy(); s.P = [p for p in s.P if p[7] < p[6]]
		for p in s.P:
			u = p[7] / p[6]; p[0] += p[2]; p[1] += p[3]; p[2] *= fr; p[3] = p[3] * fr + sube; p[7] += 1; r = p[4] + (p[5] - p[4]) * u ** .6; R = int(r * 2.2) + 2; x0, x1, y0, y1 = max(0, int(p[0]) - R), min(s.W, int(p[0]) + R), max(0, int(p[1]) - R), min(s.H, int(p[1]) + R)
			if x1 <= x0 or y1 <= y0: continue
			g = np.exp(-((s.X[y0:y1, x0:x1] - p[0]) ** 2 + (s.Y[y0:y1, x0:x1] - p[1]) ** 2) / (r * r)); hu[y0:y1, x0:x1] += g * p[8] * (1 - u) ** .8; te[y0:y1, x0:x1] += g * p[9] * max(0, 1 - u * 1.25) ** 1.3
		o = int(s.t * (2 + dx)) % s.W; n = np.roll(s.n1, o, 1)[:s.H, :s.W] * .8 + np.roll(s.n2, int(o * 1.6), 1)[s.H:, s.W:] * .5; mx = s.X + n * 4.0; my = s.Y + np.roll(n, 17, 1) * 4.0; k = np.clip(.95 + .34 * n, .25, 1.7); s.hu = cv2.remap(hu, mx, my, cv2.INTER_LINEAR) * k; s.te = cv2.remap(te, mx, my, cv2.INTER_LINEAR) * k

def aliento(n=30, W=250, H=100, R=FUEGO, col=((255, 236, 170), (236, 96, 24))):
	"""Llamarada que sale de una boca a la izquierda y barre hacia la derecha."""
	s = Nube(W, H, 5); r = s.r; F_ = []; P = []
	for i in range(n):
		if i < 18:
			k = min(1, (i + 1) / 3)
			for _ in range(9): v = r.uniform(17, 25) * k; a = r.normal(-.06, .075); s.echa(8 + r.uniform(0, v), 46, v * math.cos(a), v * math.sin(a), 2.6, r.uniform(12, 20), r.uniform(11, 17), .16, .46)
			P += [[14, 46, r.uniform(8, 14), r.uniform(-1.5, 1.5), 1.1, 1] for _ in range(3)]
		s.paso(.955, .1, 9); vuelan(P, .02, .97, .05); F_.append(fin(chispas(pinta(s, R, HUMO, 1.0, .8), P, *col), i, n, 6))
	return F_, 16, 92, 24

def fogata(n=24, W=70, H=100, R=FUEGO, ancho=11, sem=2):
	"""Llama en bucle exacto: cada lengua nace a su hora del ciclo."""
	r = np.random.default_rng(sem); L = [(r.uniform(-ancho, ancho), r.uniform(0, n), r.uniform(2.6, 4.2), r.uniform(11, 17), r.uniform(-.25, .25)) for _ in range(42)]; F_ = []; s = Nube(W, H, sem); a, a2, b = s.n1[:H, :W], s.n1[H:, W:], s.n2[:H, :W]
	for i in range(n):
		hu = np.zeros((H, W), np.float32); te = hu.copy(); w = 2 * math.pi * i / n
		for x, t0, v, vida, d in L:
			e = ((i - t0) % n) * 1.0
			if e > vida: continue
			u = e / vida; px = W / 2 + x * (1 - u * .85) + 2.6 * math.sin(w + x) * u + d * e; py = 5 + v * e; q = (8.5 - abs(x) * .22) * (1 - u) ** .7 + 1; g = np.exp(-((s.X - px) ** 2 / (q * q) + (s.Y - py) ** 2 / (q * q * 2.4))); te += g * .5 * (1 - u) ** .8; hu += g * .05
		m = (a * math.cos(w) + a2 * math.sin(w)) * 1.7 + b * .8 * math.sin(w * 2 + 1); s.hu = cv2.remap(hu, s.X + m * np.clip(s.Y / 40, 0, 1.3), s.Y, cv2.INTER_LINEAR); s.te = cv2.remap(te, s.X + m * np.clip(s.Y / 40, 0, 1.3), s.Y, cv2.INTER_LINEAR) * np.clip(1 + .22 * m, .5, 1.5); F_.append(pinta(s, R, HUMO, .7, .74))
	return F_, W, 6, 20

def polvo(n=22, W=180, H=60, col=POLVO, fuerza=1.0):
	"""Golpe contra el suelo: dos olas de tierra que corren a los lados con terrones."""
	s = Nube(W, H, 6); r = s.r; cx = W / 2; F_ = []
	for k in range(46): sg = r.choice([-1, 1]); v = r.uniform(.5, 7.5) * fuerza; s.echa(cx + sg * r.uniform(0, 8), r.uniform(1, 5), sg * v, r.uniform(.1, 1.9) * (1.3 - v / 9), r.uniform(3, 5), r.uniform(8, 13), r.uniform(12, 24), r.uniform(.25, .6), 0)
	P = [[cx + r.uniform(-8, 8), 3, r.uniform(-4, 4) * fuerza, r.uniform(1.5, 4.2), 1.6, r.integers(1, 4)] for _ in range(16)]
	for i in range(n): s.paso(.86, .03, 1); vuelan(P, .26, .97, .07); F_.append(fin(chispas(pinta(s, FUEGO, col, 1.0, 0), P, col[1], col[0]), i, n, 9))
	return F_, W, 2, 24

def sangre(n=14, W=110, H=90, semilla=1, col=((44, 4, 18), (132, 12, 34))):
	"""Tajo: gotas y lengua de sangre oscura que salen hacia la derecha y caen."""
	r = np.random.default_rng(semilla); F_ = []; S = 8; e = 2; P = []
	for k in range(46): a = r.normal(.35, .42); v = r.gamma(2.2, 1.7) + .8; P.append([22 + r.uniform(-2, 2), 44 + r.uniform(-4, 4), v * math.cos(a), v * math.sin(a), r.uniform(.7, 1.9) * (1.35 if v < 4 else .8), r.integers(4, n + 3)])
	for i in range(n):
		im = np.zeros((H * e, W * e, 4), np.float32); ms = np.zeros((H * e, W * e), np.uint8)
		for q in P:
			if i > q[5]: continue
			g = q[4] * (1 - .55 * i / n); x, y = q[0], q[1]; a = (int(x * e * S), int((H - y) * e * S)); b = (int((x - q[2] * 1.5) * e * S), int((H - (y - q[3] * 1.5)) * e * S)); cv2.line(ms, a, b, 200, max(1, int(g * 1.5)), cv2.LINE_AA, 3); cv2.circle(ms, a, int(g * e * S), 255, -1, cv2.LINE_AA, 3)
			q[0] += q[2]; q[1] += q[3]; q[3] = q[3] * .95 - .3; q[2] *= .9
		m = cv2.GaussianBlur(ms.astype(np.float32) / 255, (0, 0), 1.6); m = np.clip((m - .3) / .2, 0, 1); d = cv2.GaussianBlur(m, (0, 0), 2.0); lz = np.clip(.5 + 2.6 * (d - np.roll(d, (3, 2), (0, 1))), 0, 1)[..., None]; c = np.array(col[0]) * (1 - lz) + np.array(col[1]) * lz + 60 * np.clip(lz - .9, 0, 1) * 6; im[..., :3] = c[..., ::-1]; im[..., 3] = m * 255; F_.append(fin(im, i, n, 4))
	return F_, 44, H * e - 88, 24

def sangre2(): return sangre(semilla=9)

def impacto(n=9, L=150):
	"""Chispazo de golpe: destello corto de puntas finas, desigual, que se afila y muere."""
	r = np.random.default_rng(4); F_ = []; S = 16; A = [(a, r.uniform(.45, 1.0)) for a in np.sort(r.uniform(0, 2 * math.pi, 11))]
	for i in range(n):
		u = i / (n - 1); k = np.zeros((L, L), np.uint8); c = L / 2
		for a, l in A: r1 = L * .49 * l * min(1, .35 + u * 1.6); r0 = L * .46 * l * max(0, u * 1.35 - .3); w = L * .026 * (1 - u) ** .8 + .4; d = np.array([math.cos(a), math.sin(a)]); t = np.array([-d[1], d[0]]); q = [c + d * r0, c + d * (r0 + (r1 - r0) * .3) + t * w, c + d * r1, c + d * (r0 + (r1 - r0) * .3) - t * w]; cv2.fillPoly(k, [np.int32(np.array(q) * S)], 255, cv2.LINE_AA, 4)
		cv2.circle(k, (int(c * S), int(c * S)), int(L * .1 * max(0, 1 - u * 1.9) * S), 255, -1, cv2.LINE_AA, 4); m = k.astype(np.float32) / 255; g = cv2.GaussianBlur(m, (0, 0), 5) * 1.1; t = np.clip(m + g * .5, 0, 1); q = rampa(np.clip(t * (1.1 - .45 * u), 0, 1), FUEGO); F_.append(np.dstack([q[..., ::-1], np.clip(np.maximum(m, g * .75), 0, 1) * 255 * (1 - u ** 3)]).astype(np.float32))
	return F_, L / 2, L / 2, 30

def luz(n=26, W=190, H=150):
	"""Destello del farol: fuego dorado muy fino que se abre en abanico y deja motas."""
	R = [(0, (70, 34, 10)), (.2, (170, 92, 22)), (.45, (244, 172, 60)), (.7, (255, 224, 136)), (1, (255, 252, 232))]; r = np.random.default_rng(12); s = Fluido(W, H, suelo=False, buoy=.03, vort=.55, enfria=.1, quema=.6, expande=.4, disipa=.12, freno=.045); cx, cy = W / 2, H / 2; F_ = []
	for a in np.linspace(0, 2 * math.pi, 20, endpoint=False): a += r.uniform(-.12, .12); v = r.uniform(9, 15); s.mete(cx + 7 * math.cos(a), cy + 7 * math.sin(a), 4.2, te=.55, fu=.35, vx=v * math.cos(a), vy=v * .85 * math.sin(a))
	P = brasas(r, 60, cx, cy, 1.5, 7, 0, 2 * math.pi, 1.5)
	for i in range(n):
		for _ in range(3): agita(s, r, .3, 7); s.paso()
		vuelan(P, -.02, .93, .045); F_.append(fin(chispas(pinta(s, R, ((90, 60, 40), (190, 150, 110)), .5, .8), P, (255, 250, 220), (250, 170, 60)), i, n, 8))
	return F_, W, H, 24

class _Cuadro:
	"""Foto de los campos del fluido, suavizada: lo que despues se pinta."""
	def __init__(s, hu, te): s.hu, s.te = hu, te

def _foto(s, b=.75): return cv2.GaussianBlur(np.clip(s.hu, 0, 4), (0, 0), b * 1.5), cv2.GaussianBlur(np.clip(s.te, 0, 1.3), (0, 0), b)

def _bucle(C, n, m):
	"""Bucle sin salto: se funden los campos (humo y calor), no los dibujos, asi no quedan fantasmas."""
	A = [C[m + i] for i in range(n)]
	for i in range(m): k = (i + 1) / (m + 1); k = k * k * (3 - 2 * k); a, b = A[n - m + i], C[i]; A[n - m + i] = tuple(np.maximum(x * (1 - k) + y * k, np.minimum(x, y)) * (1 + .5 * k * (1 - k)) for x, y in zip(a, b))
	return A

def _bordes(im, abajo, lado):
	yy = np.linspace(0, 1, im.shape[0])[:, None]; xx = np.abs(np.linspace(-1, 1, im.shape[1]))[None]; im[..., 3] *= np.clip(yy / abajo, 0, 1) * np.clip((1 - xx) / lado, 0, 1); return im

LLAMA = [(0, (24, 6, 8)), (.14, (92, 16, 10)), (.32, (190, 48, 12)), (.52, (238, 104, 20)), (.72, (252, 172, 56)), (.9, (255, 226, 132)), (1, (255, 246, 206))]

def incendio(n=32, W=190, H=230, ancho=60, sem=5, R=LLAMA, humo=HUMO, fuerza=1.0, m=10, brillo=.62, focos=9):
	"""Edificio en llamas: varios focos sobre un frente ancho, lenguas que se arrancan y humo negro que sale de ellas."""
	r = np.random.default_rng(sem); s = Fluido(W, H, buoy=.36, vort=.5, enfria=.047, quema=.5, expande=.3, disipa=.012, freno=.03); cx = W / 2; C = []; E = []; P = []; foc = [(x, r.uniform(0, 6.3), r.uniform(.12, .26), r.uniform(.6, 1.15)) for x in np.linspace(-ancho, ancho, focos)]
	for i in range(50 + n + m):
		for x, f, w, k in foc: q = max(0, .55 + .6 * math.sin(i * w + f)) * k * fuerza * (1 - .4 * abs(x) / max(1, ancho)); s.mete(cx + x + r.uniform(-3, 3), 7, 7.5, te=.24 * q, fu=.32 * q, hu=.34 * q, vy=1.1 * q)
		for _ in range(2): agita(s, r, .2, 15); s.paso()
		if r.random() < .8: P += brasas(r, 1, cx + r.uniform(-ancho, ancho), r.uniform(15, 70), 1.0, 2.8, .9, 2.2, 1.6)
		vuelan(P, -.035, .985, .03)
		if i >= 50: C.append(_foto(s)); E.append([list(q) for q in P])
	F_ = [_bordes(chispas(pinta(_Cuadro(*c), R, humo, .9, brillo, 3), E[min(len(E) - 1, m + i)], esc=3), .12, .14) for i, c in enumerate(_bucle(C, n, m))]; F_ = [cv2.resize(x, (W * 2, H * 2), interpolation=cv2.INTER_AREA) for x in F_]; return F_, W, 10, 20

def lengua(n=26, W=90, H=150, sem=11): return incendio(n, W, H, 9, sem, fuerza=.62, m=8, brillo=.66, focos=3)

def humareda(n=36, W=170, H=230, sem=7, m=12):
	"""Columna de humo negro con el vientre encendido."""
	r = np.random.default_rng(sem); s = Fluido(W, H, buoy=.42, vort=.42, enfria=.02, quema=.3, expande=.3, disipa=.003, freno=.02); cx = W / 2; C = []
	for i in range(80 + n + m):
		for x in (-18, -6, 7, 19): s.mete(cx + x + r.uniform(-5, 5), 12, 12, te=.1, hu=.3 + .1 * math.sin(i * .3 + x), vy=1.5, vx=.12 * math.sin(i * .11))
		for _ in range(3): agita(s, r, .16, 19); s.paso()
		if i >= 80: C.append(_foto(s, 1.1))
	F_ = [_bordes(pinta(_Cuadro(h, np.clip(c - .16, 0, 1) * .9), LLAMA, ((16, 14, 20), (92, 84, 92)), 1.1, .8), .3, .16) for h, c in _bucle(C, n, m)]
	for x in F_: x[..., 3] *= np.clip(np.linspace(0, 1, x.shape[0])[:, None] / .35, 0, 1)
	return F_, W, 10, 16

def derrumbe(n=36, W=300, H=150, col=((58, 50, 46), (188, 172, 150))):
	"""Un muro que se viene abajo: el polvo sale a presion por los dos lados, rueda y se queda flotando."""
	s = Nube(W, H, 9); r = s.r; cx = W / 2; F_ = []; P = [[cx + r.uniform(-34, 34), r.uniform(4, 50), r.uniform(-7, 7), r.uniform(1, 6), 2.0, r.integers(2, 6)] for _ in range(50)]
	for i in range(n):
		if i < 10:
			for _ in range(int(34 * (1 - i / 12))): sg = r.choice([-1, 1]); v = r.uniform(.5, 13) * (1 - i / 16); s.echa(cx + sg * r.uniform(0, 40), r.uniform(4, 46 if i < 5 else 18), sg * v, r.uniform(0, 3.4) * (1.25 - v / 14), r.uniform(6, 11), r.uniform(18, 32), r.uniform(20, 36), r.uniform(.5, .95), 0)
		s.paso(.88, .06, 1); vuelan(P, .27, .98, .05); F_.append(fin(pinta(s, FUEGO, col, .8, 0), i, n, 20))
	return F_, W, 3, 24

HOJAS = {"explosion": explosion, "explosion_verde": explosion_verde, "aliento": aliento, "fogata": fogata, "polvo": polvo, "polvo_nieve": lambda: polvo(col=((150, 168, 196), (244, 248, 255))), "sangre": sangre, "sangre2": sangre2, "impacto": impacto, "luz": luz, "incendio": incendio, "lengua": lengua, "humareda": humareda, "derrumbe": derrumbe, "derrumbe_nieve": lambda: derrumbe(col=((140, 160, 192), (242, 248, 255)))}

def hoja(nombre, carpeta):
	from PIL import Image
	F_, px, py, fps = HOJAS[nombre](); A = np.stack([x[..., 3] for x in F_]).max(0) > 10; yy, xx = np.where(A); y0, y1, x0, x1 = max(0, yy.min() - 1), min(F_[0].shape[0], yy.max() + 2), max(0, xx.min() - 1), min(F_[0].shape[1], xx.max() + 2); H = F_[0].shape[0]; w, h, n = x1 - x0, y1 - y0, len(F_); c = max(1, min(n, 2040 // w)); g = np.zeros((h * ((n + c - 1) // c), w * c, 4), np.uint8)
	for i, x in enumerate(F_): g[(i // c) * h:(i // c + 1) * h, (i % c) * w:(i % c + 1) * w] = x[y0:y1, x0:x1].clip(0, 255)
	g[..., :3] = g[..., 2::-1]; Image.fromarray(g).save(f"{carpeta}/fx_{nombre}.webp", quality=90, method=6); return {"n": n, "c": c, "w": int(w), "h": int(h), "px": float(px - x0), "py": float(H - py - y0), "fps": fps}

def ver(F_, fuera, cada=1, fondo=(105, 125, 95)):
	x = [im[..., :3] * im[..., 3:] / 255 + np.array(fondo) * (1 - im[..., 3:] / 255) for im in F_[::cada]]; c = 6; x += [np.zeros_like(x[0])] * (-len(x) % c); cv2.imwrite(fuera, np.vstack([np.hstack(x[i:i + c]) for i in range(0, len(x), c)]).clip(0, 255))

if __name__ == "__main__":
	if sys.argv[1] == "hojas": sal = sys.argv[2]; os.makedirs(sal, exist_ok=True); m = {q: hoja(q, sal) for q in (sys.argv[3].split(",") if len(sys.argv) > 3 else HOJAS)}; m = json.loads(json.dumps(m, default=float)); json.dump(m, open(f"{sal}/efectos.json", "w")); print(json.dumps(m))
	else:
		R_ = []
		for q in sys.argv[1].split(","): F_ = HOJAS[q]()[0]; k = np.linspace(0, len(F_) - 1, 7).astype(int); R_.append([cv2.resize(F_[i], None, fx=250 / F_[0].shape[1], fy=250 / F_[0].shape[1], interpolation=cv2.INTER_AREA) for i in k])
		cv2.imwrite(sys.argv[2], np.vstack([np.hstack([im[..., :3] * im[..., 3:] / 255 + np.array([95, 78, 66]) * (1 - im[..., 3:] / 255) for im in f_]) for f_ in R_]).clip(0, 255).astype(np.uint8))
