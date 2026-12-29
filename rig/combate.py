"""v21: pose de combate comun a todos. Cualquier personaje que pegue pasa por aqui, tambien los que vengan:
guardia con las rodillas dobladas y el peso en las piernas, bloqueo, golpes que salen de la guardia y vuelven a ella."""
import math
import numpy as np
import hacer as H
import tropas as T
from hacer import doblar, curva, orto, uni, ID, FPS

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
PIERNAS = [L + h for L in ("Left", "Right") for h in ("UpLeg", "Leg", "Foot", "ToeBase")]
BRAZOS = ("Shoulder", "Arm", "ForeArm", "Hand")

## Brazos de la guardia: (hombro, codo, abre) derecho e izquierdo.
ESTILO = {"filo": ((-.35, -1.25, .12), (-.55, -1.1, .12)), "escudo": ((.1, -1.1, .1), (-.75, -1.05, 0)), "asta": ((-.25, -1.05, .1), (-.75, -.7, .05)), "punos": ((-.75, -1.75, .3), (-1.25, -1.0, .1)),
	"baston": ((-.45, -.95, .1), (-.75, -.95, .15)), "arco": ((-.45, -1.35, .1), (-1.05, -.45, .05)), "pistola": ((-1.05, -.35, .05), (-.3, -1.2, .15)), "mole": ((-.5, -1.2, .3), (-.45, -.95, .3)), "cana": ((-.5, -1.2, .1), (-.9, -.8, .05))}
## personaje: estilo, cuanto se agacha, y si sus golpes son a mano (las piernas las pone la guardia)
LUCHA = {"iker": ("arco", .8, 1), "sira": ("baston", .5, 1), "nube": ("arco", .8, 1), "cristalera": ("arco", .8, 1), "remolino": ("asta", 1.0, 1), "gaitera": (None, .5, 1), "vendaval": ("baston", .5, 1), "pio": (None, .8, 1), "lino": ("filo", 1.2, 1), "abril": ("baston", .5, 1), "guardaluna": (None, .6, 1), "segador": ("asta", .8, 1), "espejista": (None, .5, 1), "sembrador": ("baston", .5, 1), "nana": (None, .4, 1), "celso": ("baston", .5, 1), "hila": ("filo", 1.0, 1),
	"arcopapel": ("arco", .8, 1), "espadapapel": ("filo", 1.2, 1), "caligrafo": ("baston", .5, 1), "velas": ("baston", .4, 1), "goro": (None, .6, 1), "suri": (None, .7, 1), "ren": ("filo", 1.0, 1), "mei": ("filo", .7, 1), "perlera": (None, .8, 1), "nacar": ("escudo", 1.0, 0), "medusa": ("baston", .5, 1), "cantora": (None, .5, 1), "morea": (None, .6, 1), "coral": (None, .6, 1), "nacira": ("punos", 1.1, 1), "manso": ("mole", .7, 1),
	"vigia": (None, .8, 1), "espadachin": ("filo", 1.0, 1), "ancla": ("mole", .9, 0), "canonera": (None, .8, 1), "redera": (None, .8, 1), "tolo": ("mole", .7, 1), "vesna": ("pistola", .85, 1), "anselmo": ("mole", .6, 1), "ines": ("baston", .5, 1), "boleadora": (None, .9, 1), "apicultora": ("baston", .6, 1), "raicero": ("baston", .5, 1), "totemero": ("baston", .6, 1), "gorila": (None, .9, 1), "yara": ("baston", .5, 1), "kavi": ("cana", .7, 1), "ixa": (None, .7, 1), "tuka": ("punos", 1.2, 1),
	"salvera": ("arco", .8, 1), "embalsamador": ("baston", .5, 1), "cobrera": ("baston", .6, 1), "espejero": (None, .5, 1), "colosol": (None, .6, 1), "imhet": ("baston", .4, 1), "selka": ("filo", 1.1, 1), "horan": ("filo", .8, 1), "ramsa": ("asta", 1.0, 1), "mortero": (None, .8, 1), "lanzallamas": (None, .9, 1), "fundidor": ("mole", .8, 1), "ceniza": ("filo", 1.3, 1), "escoria": (None, .6, 1), "sahra": ("filo", .8, 1), "golo": ("mole", .8, 1), "brida": ("mole", .7, 1),
	"caballero": ("filo", 1.0, 0), "monje": ("punos", 1.15, 1), "bruja": ("baston", .75, 0), "druida": ("baston", .75, 0), "ingeniera": (None, .8, 1), "cazadora": ("arco", .85, 1), "capitana": ("pistola", .85, 1), "centinela": ("asta", 1.05, 1),
	"arquero": ("arco", .8, 1), "lancero": ("asta", 1.0, 0), "escudero": ("escudo", 1.1, 0), "ballestero": (None, .8, 1), "gigante": ("mole", .9, 0), "arponero": ("asta", 1.0, 1), "cerbatanero": ("cana", .9, 1), "curandera": ("baston", .55, 1), "farolero": ("asta", .95, 1), "lumen": (None, .7, 1), "triton": ("asta", 1.05, 1), "buzo": ("mole", .8, 1), "halconero": (None, .8, 1), "zefira": (None, 1.0, 1), "lunar": ("asta", .8, 1), "vera": ("filo", 1.0, 1), "cazahielo": ("asta", 1.0, 1), "solar": ("escudo", 1.05, 0), "forjador": ("mole", .85, 1), "ignar": ("mole", .7, 1), "yrsa": ("filo", 1.0, 1), "nefru": ("baston", .5, 1), "hondera": (None, .8, 1), "trampero": ("mole", .9, 1), "aurora": ("baston", .55, 1), "tamborera": (None, .6, 1), "uki": ("cana", .55, 1), "siku": ("filo", 1.0, 1), "tarrak": ("asta", 1.0, 1), "nanuq": (None, .7, 1)}
## monstruos: cuanto se encorvan, cuanto abren los brazos, cuanto se agachan
FIERA = {"sombra": (.45, .35, 1.0), "ahogado": (.25, .1, .6), "bruto": (.3, .3, .8), "golem": (.2, .35, .6), "escudado": (.2, 0, .9), "chaman": (.35, 0, .5), "escupidor": (.35, .3, .8), "ascua": (.4, .4, 1.0), "yeti": (.4, .45, .9), "momia": (.15, .15, .5), "capitan": (.12, .1, .9),
	"pirata": (-.35, .2, .5), "cangrejo": (.25, .5, .8), "sirena": (.1, .45, .5), "sonambulo": (.2, .1, .4), "florcarne": (.35, .45, .8), "mono": (.55, .4, 1.1), "jefe_cienaga": (.25, .35, .6), "jefe_ruinas": (.15, .15, .8), "jefe_costa": (.2, .2, .7), "jefe_selva": (.2, .35, .6), "anima": (.12, .3, .4), "portador": (.25, .3, .7), "apagador": (.12, .1, .4), "jefe_farol": (.2, .25, .7), "pez": (.35, .35, 1.0), "pulpo": (.3, .45, .8), "rape": (.35, .35, .7), "jefe_hundida": (.1, .4, .4), "corvo": (.05, .3, .8), "nimbo": (.25, .4, .7), "arpia": (.3, .4, .8), "jefe_cielo": (.12, .2, .7), "eco": (.12, .4, .6), "coloso": (.25, .35, .6), "mirona": (.25, .4, 1.0), "jefe_luna": (.1, .3, .5)}

def pisa(g, k, avance=0.0, ref=None, peso=1.0):
	"""Piernas de combate: la izquierda delante y doblada, la derecha detras y con el talon arriba. avance = zancada al pegar."""
	q = ref.copy()
	doblar(q, "LeftUpLeg", X, -.5 * k - .42 * avance); doblar(q, "LeftLeg", X, .5 * k + .2 * avance); doblar(q, "LeftFoot", X, .0 * k + .2 * avance)
	doblar(q, "RightUpLeg", X, .2 * k + .34 * avance); doblar(q, "RightLeg", X, .34 * k - .2 * avance); doblar(q, "RightFoot", X, -.36 * k)
	for L, s in (("Left", 1), ("Right", -1)): doblar(q, L + "UpLeg", Y, s * .1 * k)
	for h in PIERNAS: b = ID[h]; g[b] = orto(g[b] * (1 - peso) + q[b] * peso)

def _base(A):
	i = A.get("idle", A["walk"]); return orto(np.asarray(A["walk"][0]).mean(0)), np.asarray(i[0]), np.asarray(i[1])

def guardia(q, A):
	est, baja, _ = LUCHA[q]; m, G, r = _base(A); n = 36; ix = (np.arange(n) * len(G) // n) % len(G); g = G[ix].copy()
	for i in range(n):
		s = math.sin(2 * math.pi * i / n); c = math.cos(2 * math.pi * i / n)
		if est:
			for L, (h, co, ab) in zip(("Right", "Left"), ESTILO[est]):
				b = T.brazo(m, L, h + .05 * s, co - .07 * s, ab)
				for x in BRAZOS: g[i, ID[L + x]] = orto(g[i, ID[L + x]] * .08 + b[ID[L + x]] * .92)
		doblar(g[i], "LowerBack", X, .1 * baja); doblar(g[i], "Spine", X, .12 * baja + .025 * s); doblar(g[i], "Spine", Z, -.28 if est not in ("arco", None) else 0); doblar(g[i], "Neck", Z, .24 if est not in ("arco", None) else 0); doblar(g[i], "Neck", X, -.16 * baja)
		pisa(g[i], baja * (1 + .1 * c), 0, m)
	return [g, np.zeros((n, 3)), {"bucle": True}]

def bloqueo(q, A):
	est, baja, _ = LUCHA[q]; G = A["guard"][0]; m = _base(A)[0]; n = 9; g = np.repeat(G[:1], n, 0).copy()
	for i in range(n):
		k = curva([(0, 0), (.45, 1.1), (.7, .96), (1, 1)])(i / (n - 1)); doblar(g[i], "Spine", X, -.1 * k); doblar(g[i], "Neck", X, .14 * k)
		if est: doblar(g[i], "RightArm", X, -.55 * k); doblar(g[i], "RightForeArm", X, -.3 * k); doblar(g[i], "LeftArm", X, -.4 * k); doblar(g[i], "LeftForeArm", X, -.35 * k)
		pisa(g[i], baja * (1 + .4 * k), -.25 * k, m)
	return [g, np.zeros((n, 3)), {}]

def acecho(q, A):
	"""Monstruo parado delante de su presa: se balancea, abre los brazos y resopla."""
	cor, abre, baja = FIERA[q]; m = orto(np.asarray(A["walk"][0]).mean(0)); n = 36; g = np.repeat(m[None], n, 0).copy()
	for i in range(n):
		w = 2 * math.pi * i / n; s, c = math.sin(w), math.cos(w); doblar(g[i], "LowerBack", X, cor * .45); doblar(g[i], "Spine", X, cor * .55 + .07 * s); doblar(g[i], "Spine", Z, .1 * math.sin(w + .8)); doblar(g[i], "Neck", X, -cor * .75 - .06 * s); doblar(g[i], "Neck", Z, -.14 * math.sin(w + .4))
		for L, sg, f in (("Left", 1, 0), ("Right", -1, 1.9)): doblar(g[i], L + "Arm", X, -.35 + .13 * math.sin(w + f)); doblar(g[i], L + "ForeArm", X, -.55 - .12 * math.sin(w + f + .6)); doblar(g[i], L + "Arm", Y, sg * abre)
		pisa(g[i], baja * (1 + .13 * c), 0, m)
	return [g, np.zeros((n, 3)), {"bucle": True}]

def enlaza(a, g0, entra=5, sale=8):
	"""El golpe nace de la guardia y muere en ella: sin saltos entre dibujos."""
	g = np.asarray(a[0]).copy(); n = len(g); go = int(a[2].get("golpe", n // 2)); entra = min(entra, max(2, go - 2)); sale = min(sale, max(2, n - go - 2))
	for i in range(n):
		w = max(0, 1 - i / entra) if i < entra else (max(0, 1 - (n - 1 - i) / sale) if n - 1 - i < sale else 0); w = w * w * (3 - 2 * w)
		if w > 0: g[i] = orto(g[i] * (1 - w) + g0 * w)
	return [g, a[1], a[2]]

def zancada(a, baja, m, peso=.94):
	g = np.asarray(a[0]).copy(); n = len(g); go = int(a[2].get("golpe", n // 2)); k = curva([(0, 0), (max(1, go * .55), -.45), (go, 1), (go + 3, .9), (n - 1, 0)])
	for i in range(n): pisa(g[i], baja, .8 * k(i), m, peso)
	return [g, a[1], a[2]]

def gesto(A, n, claves, golpe):
	"""Golpe dibujado a mano sobre la guardia: por hueso, eje y curva (segundos, radianes)."""
	G = A["guard"][0]; g = np.repeat(G[:1], n, 0).copy()
	for i in range(n):
		for h, e, ks in claves: doblar(g[i], h, e, curva(ks)(i / FPS))
	return [g, np.zeros((n, 3)), {"golpe": int(golpe * FPS)}]

def _hacia(a, b):
	a = a / np.linalg.norm(a); b = np.asarray(b, float); b = b / np.linalg.norm(b); v = np.cross(a, b); c = float(a @ b); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-6)

def punos(g, J, L, pega, recoge):
	"""Brazo del monje apuntado a mano: guardia a la barbilla, directo estirado o codo recogido."""
	x = -1 if L == "Right" else 1; a0, f0 = (np.array([.35 * x, -.4, -.85]), np.array([-.25 * x, -.62, .75])) if L == "Right" else (np.array([.2 * x, -.8, -.6]), np.array([-.1 * x, -.72, .7]))
	a1, f1 = np.array([.06 * x, -1, .06]), np.array([-.05 * x, -1, .08]); a2, f2 = np.array([.45 * x, .5, -.75]), np.array([.0, -.95, .15]); a = a0 * (1 - pega - recoge) + a1 * pega + a2 * recoge; f = f0 * (1 - pega - recoge) + f1 * pega + f2 * recoge
	g[ID[L + "Arm"]] = _hacia(J[L + "ForeArm"] - J[L + "Arm"], a); g[ID[L + "ForeArm"]] = _hacia(J[L + "Hand"] - J[L + "ForeArm"], f); g[ID[L + "Hand"]] = g[ID[L + "ForeArm"]]

def _tres(a, b, t0, t1, t2, t3): return [(0, 0), (t0, a), (t1, a), (t2, b), (t2 + .1, b * .92), (t3, 0)]

## Golpes nuevos: punos del monje y un segundo golpe para que no peguen siempre igual.
def golpes(q, A):
	s = lambda a, b: _tres(a, b, .16, .24, .36, .75)  # noqa: E731
	if q == "monje":
		for an, n, go, pu in (("attack", 19, .36, "Right"), ("attack2", 21, .38, "Left")):
			A[an] = gesto(A, n, [("Spine", Z, s(-.3, .32) if pu == "Right" else s(.25, -.1)), ("Neck", Z, s(.2, -.2) if pu == "Right" else s(-.2, .1)), ("Spine", X, s(-.08, .24))], go); k = curva(s(-.25, 1))
			for i in range(n):
				u = k(i / FPS); otro = "Left" if pu == "Right" else "Right"
				punos(A[an][0][i], A["J"], pu, max(0, u), 0); punos(A[an][0][i], A["J"], otro, 0, max(0, u))
	elif q == "escudero": A["attack2"] = gesto(A, 20, [("Spine", Z, s(.45, -.6)), ("Neck", Z, s(-.35, .45)), ("Spine", X, s(-.12, .28)), ("LeftArm", X, s(.3, -.35)), ("LeftForeArm", X, s(-.35, .75)), ("RightArm", X, s(.1, .35))], .37)
	elif q == "lancero": A["attack2"] = gesto(A, 21, [("Spine", Z, s(-.35, .65)), ("Neck", Z, s(.25, -.5)), ("Spine", X, s(-.05, .22)), ("RightArm", X, s(.55, -.6)), ("RightForeArm", X, s(-.4, .75))], .38)
	elif q == "centinela": A["attack2"] = gesto(A, 22, [("Spine", Z, s(-.4, .75)), ("Neck", Z, s(.3, -.55)), ("Spine", X, s(-.1, .3)), ("RightArm", X, s(.6, -.75)), ("RightForeArm", X, s(-.35, .85))], .38)
	elif q == "gigante": A["attack2"] = gesto(A, 34, [("Spine", Z, _tres(-.6, .8, .4, .6, .78, 1.4)), ("Neck", Z, _tres(.4, -.5, .4, .6, .78, 1.4)), ("Spine", X, _tres(-.1, .3, .4, .6, .78, 1.4)), ("RightArm", X, _tres(-.2, -.35, .4, .6, .78, 1.4)), ("RightForeArm", X, _tres(-.1, .8, .4, .6, .78, 1.4))], .78)

def prepara(q, J, A):
	A = {k: list(x) for k, x in A.items()}
	if q in LUCHA:
		m = _base(A)[0]; est, baja, mano = LUCHA[q]
		if "death" not in A: A["death"] = list(T.caida(J, 1.05))
		if "run" not in A: T.embiste(J, A, m, izq=(-.1, -1.0), der=(-.05, -1.05))
		A["guard"] = guardia(q, A)
		if q == "monje": [punos(x, J, L, 0, 0) for x in A["guard"][0] for L in ("Left", "Right")]
		A["block"] = A["block"] if q == "escudero" else bloqueo(q, A); g0 = A["guard"][0][0]; A["J"] = J; golpes(q, A); A.pop("J")
		for an in ("attack", "attack2", "cast"):
			if an in A:
				A[an] = zancada(A[an], baja * (.8 if an == "cast" else 1), m, .94 if mano or an == "cast" else .55)
				A[an] = enlaza(A[an], g0)
		A["hurt"] = T.herida({"idle": [A["guard"][0], A["guard"][1], {}]}, 12)
	elif q in FIERA:
		A["guard"] = acecho(q, A); g0 = A["guard"][0][0]
		for an in ("attack", "attack2"):
			if an in A: A[an] = enlaza(A[an], g0, 5, 9)
	return A

## Arma en guardia y al cubrirse (lo demas lo decide cada personaje).
ARMA = {"triton": dict(arma=(-.05, -.95, .4), atras=.46), "buzo": dict(arma=(-.1, -.35, .95), atras=.22), "farolero": dict(arma=(-.05, -.75, .75), atras=.4), "caballero": dict(arma=(-.12, -.62, .8)), "lancero": dict(lanza=(-.02, -1, .2), lanza_atras=.56), "escudero": dict(arma=(-.1, -.85, .42)), "bruja": dict(arma=(-.05, -.42, 1), atras=.46), "druida": dict(arma=(-.05, -.42, 1), atras=.46), "curandera": dict(arma=(-.03, -.2, 1), atras=.5),
	"centinela": dict(arma=(-.05, -.95, .55), atras=.42), "arponero": dict(arma=(-.04, -1, .3), atras=.5), "cerbatanero": dict(arma=(-.04, -.9, .55), atras=.3), "capitana": dict(arma=(-.05, -1, .02), sable=(-.12, -.45, .95)), "gigante": dict(arma=(-.1, .3, .95), atras=.12), "arquero": dict(arco_dir=(-.08, -1, -.06), arco_up=(-.12, -.05, 1), tension=.12, flecha=True), "cazadora": dict(arco_dir=(-.08, -1, -.06), arco_up=(-.12, -.05, 1), tension=.12, flecha=True)}
CUBRE = {"triton": dict(arma=(-.6, -.2, .8), atras=.5), "buzo": dict(arma=(-.75, -.35, .6), atras=.3), "farolero": dict(arma=(-.5, -.2, .9), atras=.5), "caballero": dict(arma=(-.75, -.3, .75)), "lancero": dict(lanza=(-.35, -.5, .85), lanza_atras=.6), "bruja": dict(arma=(-.55, -.2, .85), atras=.5), "druida": dict(arma=(-.55, -.2, .85), atras=.5), "centinela": dict(arma=(-.5, -.15, .9), atras=.5), "arponero": dict(arma=(-.45, -.3, .85), atras=.55), "cerbatanero": dict(arma=(-.45, -.3, .85), atras=.45), "gigante": dict(arma=(-.8, -.25, .5), atras=.3), "capitana": dict(sable=(-.6, -.3, .8))}

def contexto(q, an, u, c, resto=None):
	k = c["osc"]
	if an == "guard" and q in ARMA:
		for a, x in ARMA[q].items(): c[a] = np.array(x, float) + np.array([0, .04 * k, .05 * k]) if isinstance(x, tuple) else x
	elif an == "block" and (q in CUBRE or q in ARMA) and q != "escudero":
		w = min(1, u * 1.8); a0 = ARMA.get(q, {}); b0 = {**a0, **CUBRE.get(q, {})}
		for a, x in b0.items(): y = a0.get(a, x); c[a] = np.array(y, float) * (1 - w) + np.array(x, float) * w if isinstance(x, tuple) else x
	elif an == "attack2" and q in ("centinela", "gigante"):
		t = c["t"]; w = curva(_tres(0, 1, .16, .24, .36, .75) if q == "centinela" else _tres(0, 1, .4, .6, .78, 1.4))(t); y = np.array(ARMA[q]["arma"], float); z = np.array((-.03, -1, .0) if q == "centinela" else (-.35, -.95, .05)); c["arma"] = y * (1 - w) + z * w; c["atras"] = ARMA[q]["atras"]
	elif an in ("attack", "attack2", "cast", "hurt") and q in ARMA and "arco_dir" not in ARMA[q]:
		## El arma tambien sale de la guardia y vuelve a ella.
		w = 1.0 if an == "hurt" or (an == "attack2" and q in ("lancero", "escudero")) else max(0, 1 - u / .2, (u - .74) / .24); w = min(1, w); w = w * w * (3 - 2 * w)
		for a, x in ARMA[q].items():
			if a in c and w > 0: y = np.array(x, float); z = np.asarray(c[a], float); z = z / (np.linalg.norm(z) + 1e-9) * np.linalg.norm(y) if y.ndim else z; r = z * (1 - w) + y * w; c[a] = r if y.ndim else float(r)
	elif an == "attack" and q in FIERA and q in H.CTX and "arma" in c and resto:
		w = min(1, max(0, 1 - u / .16, (u - .74) / .24)); w = w * w * (3 - 2 * w)
		if w > 0: c2 = dict(c, anim="guard"); H.CTX[q](c2, "guard", 0.0, 0.0, *resto); c["arma"] = uni(c["arma"]) * (1 - w) + uni(c2["arma"]) * w; c["atras"] = c.get("atras", 0) * (1 - w) + c2.get("atras", 0) * w
