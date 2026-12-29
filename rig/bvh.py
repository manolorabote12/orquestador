"""Lee capturas de movimiento BVH (CMU) y da rotaciones globales por hueso y posicion de la cadera."""
import numpy as np

def _rot(eje, a):
	c, s = np.cos(a), np.sin(a); R = np.zeros(a.shape + (3, 3)); i, j, k = {"X": (0, 1, 2), "Y": (1, 2, 0), "Z": (2, 0, 1)}[eje]
	R[..., i, i] = 1; R[..., j, j] = c; R[..., k, k] = c; R[..., j, k] = -s; R[..., k, j] = s
	return R

def leer(ruta):
	L = open(ruta).read().split("\n"); nom, pad, off, can = [], [], [], []; pila = []; i = 0; fin = False
	while not L[i].strip().startswith("MOTION"):
		t = L[i].split(); i += 1
		if not t: continue
		if t[0] in ("ROOT", "JOINT"):
			nom.append(t[1]); pad.append(pila[-1] if pila else -1); off.append(None); can.append([])
		elif t[0] == "End": fin = True
		elif t[0] == "{": pila.append(-9 if fin else len(nom) - 1)
		elif t[0] == "}":
			if pila.pop() == -9: fin = False
		elif t[0] == "OFFSET" and not fin: off[-1] = [float(x) for x in t[1:4]]
		elif t[0] == "CHANNELS": can[-1] = t[2:]
	n = int(L[i + 1].split()[-1]); dt = float(L[i + 2].split()[-1]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:i + 3 + n] if l.strip()])
	off = np.array(off); T = len(D); J = len(nom); G = np.zeros((T, J, 3, 3)); P = np.zeros((T, J, 3)); c = 0
	for j in range(J):
		R = np.broadcast_to(np.eye(3), (T, 3, 3)).copy(); p = np.broadcast_to(off[j], (T, 3)).copy()
		for ch in can[j]:
			v = D[:, c]; c += 1
			if ch.endswith("position"): p[:, "XYZ".index(ch[0])] = v + (0 if pad[j] < 0 else 0)
			else: R = R @ _rot(ch[0], np.radians(v))
		if pad[j] < 0: G[:, j] = R; P[:, j] = p
		else: G[:, j] = G[:, pad[j]] @ R; P[:, j] = P[:, pad[j]] + np.einsum("tij,tj->ti", G[:, pad[j]], p)
	rep = np.zeros((J, 3))
	for j in range(J): rep[j] = off[j] * (pad[j] >= 0) + (rep[pad[j]] if pad[j] >= 0 else 0)
	return dict(nom=nom, pad=pad, G=G, P=P, rep=rep, dt=dt)
