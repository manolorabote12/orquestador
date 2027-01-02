from dibujo import *
def final_rec(l):
	"""final() solo en el recuadro ocupado: mucho mas rapido."""
	d=l.i.reshape(l.H,l.W)>0; ys=np.where(d.any(1))[0]; xs=np.where(d.any(0))[0]; out=np.zeros((l.H//l.ss,l.W//l.ss,4),np.float32)
	if not len(ys): return out
	m=12; y0=max(0,(ys[0]//l.ss-m))*l.ss; y1=min(l.H//l.ss,ys[-1]//l.ss+m)*l.ss; x0=max(0,xs[0]//l.ss-m)*l.ss; x1=min(l.W//l.ss,xs[-1]//l.ss+m)*l.ss
	r=object.__new__(Lienzo); r.ss=l.ss; r.H,r.W=y1-y0,x1-x0; r.z=l.z.reshape(l.H,l.W)[y0:y1,x0:x1].ravel(); r.i=l.i.reshape(l.H,l.W)[y0:y1,x0:x1].ravel(); r.c=l.c.reshape(l.H,l.W,3)[y0:y1,x0:x1].ravel(); r.n=l.n.reshape(l.H,l.W,3)[y0:y1,x0:x1].ravel(); out[y0//l.ss:y1//l.ss,x0//l.ss:x1//l.ss]=r.final(); return out
