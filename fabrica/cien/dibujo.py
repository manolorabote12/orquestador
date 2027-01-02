"""Dibujado tipo anime: pasa de triangulos a un fotograma con sombra plana en dos tonos, linea negra y borde de luz."""
import ctypes, numpy as np, cv2
L=ctypes.CDLL("/tmp/ras.so"); F=ctypes.POINTER(ctypes.c_float); I=ctypes.POINTER(ctypes.c_int)
def f(a): a=np.ascontiguousarray(a,np.float32); return a,a.ctypes.data_as(F)
def i(a): a=np.ascontiguousarray(a,np.int32); return a,a.ctypes.data_as(I)
def normales(v,tri,sold=None):
	n=np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]]); o=np.zeros_like(v)
	for k in range(3): np.add.at(o,tri[:,k],n)
	if sold is not None: s=np.zeros((sold.max()+1,3)); np.add.at(s,sold,o); o=s[sold]
	return o/(np.linalg.norm(o,axis=1,keepdims=True)+1e-9)
class Lienzo:
	"""Coordenadas del mundo: x derecha, y hacia el fondo, z arriba. e: pixeles por unidad; (ox,oz): punto del mundo en el centro de abajo."""
	def __init__(s,W,H,e,ox=0,oz=0,ss=2):
		s.W,s.H,s.ss=W*ss,H*ss,ss; s.e=e*ss; s.ox,s.oz=ox,oz; n=s.W*s.H
		s.z=np.full(n,1e9,np.float32); s.c=np.zeros(n*3,np.float32); s.n=np.zeros(n*3,np.float32); s.i=np.zeros(n,np.int32)
	def proy(s,v): return np.stack([(v[:,0]-s.ox)*s.e+s.W/2,s.H-(v[:,2]-s.oz)*s.e,v[:,1]],1)
	def malla(s,v,tri,n,c=None,uv=None,tex=None,id=1,dos=False,cd=None):
		P,p=f(s.proy(v)); N,nn=f(np.stack([n[:,0],n[:,2],n[:,1]],1)); T,t=i(tri); c=np.zeros_like(v) if c is None else (np.broadcast_to(c,v.shape) if np.ndim(c)==1 else c); C,cc=f(c)
		U=u=X=x=D=d=None
		if tex is not None: U,u=f(uv); X,x=f(tex)
		if cd is not None: D,d=f(np.broadcast_to(cd,v.shape))
		L.dibuja(s.W,s.H,len(tri),t,p,nn,cc,u,x,0 if tex is None else tex.shape[1],0 if tex is None else tex.shape[0],id,int(dos),d,s.z.ctypes.data_as(F),s.c.ctypes.data_as(F),s.n.ctypes.data_as(F),s.i.ctypes.data_as(I))
	def final(s,luz=(.45,.75,-.5),linea=1.15,borde=1.6,brillo=True,tono=None):
		H,W=s.H,s.W; c=s.c.reshape(H,W,3).copy(); n=s.n.reshape(H,W,3); d=s.i.reshape(H,W); z=s.z.reshape(H,W); m=d>0
		l=np.array(luz,float); l/=np.linalg.norm(l); k=(n*l).sum(-1)
		k=cv2.GaussianBlur(np.where(m,k,0).astype(np.float32),(0,0),1.1*s.ss); mm=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.1*s.ss); k=k/np.maximum(mm,.05)
		som=np.clip((k-.02)/.05+.5,0,1)[...,None]; alto=np.clip((k-.80)/.03+.5,0,1)[...,None]*(1 if brillo else 0)
		frio=np.array([.50,.50,.60]); base=c*(frio+(1-frio)*som); base=base+alto*(.045+.13*c)
		# contraluz fino por el lado contrario a la luz
		r=np.clip((.42-np.abs(n[...,2]))/.06,0,1)*np.clip((-n[...,0]*1.0-.25)/.2,0,1); base=base+(r[...,None]*np.array([.20,.21,.25]))
		# lineas: cambios de pieza, de profundidad y de pliegue
		e=np.zeros((H,W),np.float32); q=max(1,int(round(linea*s.ss*.5)))
		for dx,dy in((q,0),(0,q),(q,q),(q,-q)):
			a=np.roll(d,(-dy,-dx),(0,1)); za=np.roll(z,(-dy,-dx),(0,1)); na=np.roll(n,(-dy,-dx),(0,1)); ca=np.roll(c,(-dy,-dx),(0,1)); b2=m&(a>0)
			x=((a!=d)|(b2&(np.abs(za-z)>.03))).astype(np.float32); x=np.maximum(x,np.where(b2,np.clip((.45-(n*na).sum(-1))/.35,0,1)*.9,0)); e=np.maximum(e,x)
			e=np.maximum(e,np.roll(x,(dy,dx),(0,1))*.999)
		e=cv2.GaussianBlur(e,(0,0),.35*s.ss); e=np.clip(e*1.25,0,1)[...,None]; tin=np.array([.035,.03,.045]); base=base*(1-e*m[...,None])+tin*e*m[...,None]
		# contorno exterior negro y, fuera, un hilo de luz
		g=m.astype(np.uint8); kk=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,)*2)
		r1=max(1,int(round(linea*s.ss))); r2=r1+max(1,int(round(borde*s.ss*.5))); neg=cv2.dilate(g,kk(r1)); luzb=cv2.dilate(g,kk(r2)) if borde else neg
		out=np.zeros((H,W,4),np.float32); out[luzb>0]=(.80,.81,.86,.8 if borde else 0); out[neg>0]=(*tin,1); out[m,:3]=base[m]; out[m,3]=1
		out[...,:3]=np.clip(out[...,:3],0,1)*out[...,3:]; out=cv2.resize(out,(W//s.ss,H//s.ss),interpolation=cv2.INTER_AREA); return out   # premultiplicado
def sobre(fondo,im,x=0,y=0):
	H,W=fondo.shape[:2]; h,w=im.shape[:2]; x0,y0=max(0,x),max(0,y); x1,y1=min(W,x+w),min(H,y+h)
	if x1<=x0 or y1<=y0: return
	s=im[y0-y:y1-y,x0-x:x1-x]; fondo[y0:y1,x0:x1]=fondo[y0:y1,x0:x1]*(1-s[...,3:])+s[...,:3]
