"""Escena de prueba: carrera, salto y combo con efectos. python escena.py <normal|lenta> <salida> [t0 t1] (fotogramas PNG o tira)"""
import sys, json
from clips import *
W,H,FV=1600,900,60; E0=390.; SUELO=.795; ART="/home/claude/cien/"
rng=np.random.default_rng(3)
def lee(p): return cv2.imread(p,cv2.IMREAD_UNCHANGED)[...,2::-1].astype(np.float32)/255
def sin_verde(im):
	r,g,b=im[...,0],im[...,1],im[...,2]; v=g-np.maximum(r,b); a=1-np.clip((v-.05)/.16,0,1); im=im.copy(); im[...,1]=np.minimum(g,np.maximum(r,b)*1.02+.01); a=cv2.erode(a,np.ones((3,3)),iterations=1); return im,a
# ---------------- fondo
fa,fb=[lee(ART+f"numero_cien_escena2/{n}.png") for n in("fondo_a","fondo_b")]; hb=1060; wb=int(1664*hb/928); fa,fb=[cv2.resize(x,(wb,hb),interpolation=cv2.INTER_CUBIC) for x in(fa,fb)]; m=90; u=np.linspace(0,1,m)[None,:,None]; FON=np.hstack([fb[:,:-m],fb[:,-m:]*(1-u)+fa[:,:m]*u,fa[:,m:]])
FON=np.clip(FON,0,1); g=FON.mean(-1,keepdims=True); FON=(FON*.9+g*.1)*.86+np.array([.040,.040,.055]); FON=cv2.GaussianBlur(FON.astype(np.float32),(0,0),1.5)
su,sa=sin_verde(lee(ART+"numero_cien_escena2/suelo_a.png")); k=.92; su=cv2.resize(su,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); sa=cv2.resize(sa,(su.shape[1],su.shape[0])); top=int(np.argmax(sa[:,su.shape[1]//2]>.5)); SU=np.dstack([su*.78*np.array([.96,.97,1.08]),np.ones(su.shape[:2])*1.])[top+2:]; SU=np.hstack([SU,SU[:,::-1]]).astype(np.float32); SU[...,:3]*=np.linspace(1.05,.35,SU.shape[0])[:,None,None]; PISO=26
pi,pa=sin_verde(lee(ART+"numero_cien_escena2/pilar_a.png")); q=slice(900,1664); pi=cv2.resize(pi[q,150:780],None,fx=.62,fy=1.5); pa=cv2.resize(pa[q,150:780],(pi.shape[1],pi.shape[0])); PIL=cv2.GaussianBlur(np.dstack([pi*.16*pa[...,None],pa]).astype(np.float32),(0,0),7)
hu,ha=sin_verde(lee(ART+"numero_cien_escena/hueco_0.png")); n_,lb,st,_=cv2.connectedComponentsWithStats((ha>.5).astype(np.uint8)); b=1+np.argmax(st[1:,4]); ha=ha*(cv2.dilate((lb==b).astype(np.uint8),np.ones((5,5)))); y0,y1=np.where(ha.max(1)>.5)[0][[0,-1]]; x0,x1=np.where(ha.max(0)>.5)[0][[0,-1]]; hu=np.clip(hu*1.22+.012,0,1); HU=np.dstack([hu*ha[...,None],ha])[y0:y1+1,x0:x1+1].astype(np.float32); HALT=1.02
vx,vy=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H)); VIN=(1-.42*np.clip(np.hypot(vx*.85,vy*.9)-.35,0,1)**1.4)[...,None].astype(np.float32)
# fragmentos del enemigo (Voronoi)
hh,hw=HU.shape[:2]; NS=46; sem=rng.uniform(0,1,(900,2))*[hw,hh]; sem=np.array([s for s in sem if HU[int(s[1])-1,int(s[0])-1,3]>.5])[:NS]; yy,xx=np.mgrid[0:hh,0:hw]; dd=np.stack([(xx-s[0])**2+(yy-s[1])**2 for s in sem]); CEL=dd.argmin(0)
d2=np.sort(dd,0)[:2]; rj=np.clip((HU[...,0]-1.7*np.maximum(HU[...,1],HU[...,2])-.10)*6,0,1); GRI=np.clip(rj*1.1+cv2.GaussianBlur(rj,(0,0),9)*1.9+cv2.GaussianBlur(rj,(0,0),26)*1.3,0,1)*HU[...,3]
PED=[]
for k in range(len(sem)):
	mk=(CEL==k)&(HU[...,3]>.5)
	if mk.sum()<60: continue
	a,b=np.where(mk.any(1))[0][[0,-1]]; c,d=np.where(mk.any(0))[0][[0,-1]]; im=HU[a:b+1,c:d+1]*mk[a:b+1,c:d+1,None]; bo=mk[a:b+1,c:d+1].astype(np.uint8); ero=cv2.erode(np.pad(bo,1),np.ones((5,5)))[1:-1,1:-1]; bor=(bo-ero)[...,None]; im=im.copy(); im[...,:3]=im[...,:3]*(1-bor)+bor*np.array([.95,.93,.92]); PED.append((im,((c+d)/2,(a+b)/2)))
# ---------------- camara
class Cam:
	def __init__(s,x): s.x,s.z,s.e=x,.0,E0; s.t=0; s.sac=0.; s.dx=s.dy=0.; s.gol=0.
	def paso(s,dt,ox,oz,oe): s.t+=dt; a=1-math.exp(-dt*6.5); s.x+=(ox-s.x)*a; s.z+=(oz-s.z)*(1-math.exp(-dt*5)); s.e+=(oe-s.e)*(1-math.exp(-dt*5)); s.sac*=math.exp(-dt*7.5); s.gol*=math.exp(-dt*9); s.dx=s.sac*math.sin(s.t*97); s.dy=s.sac*math.cos(s.t*83+1)
	@property
	def E(s): return s.e*(1+s.gol)
	def p(s,x,z): return (x-s.x)*s.E+W/2+s.dx, H*SUELO-(z-s.z)*s.E+s.dy
# ---------------- pincel plano con contorno
def poli(im,pts,col,a=1.0,bor=None,gr=2):
	p=np.round(np.asarray(pts)*16).astype(np.int32); x0,y0=np.maximum((p.min(0)//16)-4,0); x1,y1=np.minimum((p.max(0)//16)+5,[W,H])
	if x1<=x0 or y1<=y0: return
	r=im[y0:y1,x0:x1]; m=np.zeros(r.shape[:2],np.uint8); cv2.fillPoly(m,[p-np.array([x0,y0])*16],255,cv2.LINE_AA,4); m=(m/255.*a)[...,None].astype(np.float32)
	if bor is not None: n=np.zeros(r.shape[:2],np.uint8); cv2.polylines(n,[p-np.array([x0,y0])*16],True,255,gr,cv2.LINE_AA,4); n=(n/255.*a)[...,None]; r[:]=r*(1-m)+np.array(col)*m; r[:]=r*(1-n)+np.array(bor)*n
	else: r[:]=r*(1-m)+np.array(col,np.float32)*m
def bola(im,x,y,r,col,a=1.,sem=0,bor=None):
	th=np.linspace(0,2*np.pi,20,endpoint=False); q=r*(1+.13*np.sin(th*3+sem)+.08*np.sin(th*5+sem*2)); poli(im,np.stack([x+q*np.cos(th),y+q*np.sin(th)],1),col,a,bor)
def suma(im,x,y,r,col,f=1.):
	x0,x1,y0,y1=int(max(0,x-r)),int(min(W,x+r)),int(max(0,y-r)),int(min(H,y+r))
	if x1<=x0 or y1<=y0: return
	Y,X=np.mgrid[y0:y1,x0:x1]; d=np.clip(1-np.hypot(X-x,Y-y)/r,0,1)**2; im[y0:y1,x0:x1]+=(d*f)[...,None]*np.array(col)
# ---------------- mundo
TC=dict(g1=.290,g2=.600,g3=1.495)   # instantes de impacto dentro del combo
def VENT(u): return max([0.]+[min(1,(u-a)/.025,(b-u)/.02) for a,b in((.20,.345),(.565,.70),(.985,1.33),(1.43,1.56)) if a<u<b])
class Mundo:
	def __init__(s):
		t_s=salto(); s.ini_run=1.55; s.jump=s.ini_run+CIC*3+.30; s.x_j=s.rx(s.jump-s.ini_run); s.aterriza=s.jump+.20+2*2.75/6.6-.07; s.ini_c=s.aterriza+.22
		s.x_c=s.xs(s.ini_c-s.jump); s.ex=s.x_c+.80; s.fin=s.ini_c+2.45
		s.cs,s.cr,s.cj,s.cc=reposo()[0],carrera()[0],t_s[0],combo()[0]; s.zj=t_s[1]; s.rc=combo()[1]
		s.t=0; s.A=Actriz(s.cs(0),(0,0)); s.cam=Cam(.25); s.part=[]; s.tr=[]; s.ev=[]; s.paus=0; s.hp=0; s.fl=0; s.ev_x=0.; s.exv=0.; s.ez=0.; s.ezv=0.; s.ea=0.; s.eav=0.; s.roto=False; s.hechos=set(); s.impacto=0; s.T=0; s.pasos=0; s.ondas=[]; s.chis=[]; s.grietas=None; s.amb=rng.uniform(0,1,(70,4)); s.son=[]; s.gr=0
	def rx(s,t): return VEL*(t-.13*(1-math.exp(-max(t,0)/.13))) if t>0 else 0
	def xs(s,t):
		v0=.13; x=s.x_j+2.3*min(max(t,0),.13)+1.9*np.clip(t-.13,0,.84)
		y=t-.97; return x+(1.9*.085*(1-math.exp(-y/.085)) if y>0 else 0)
	def actor(s,t):
		"""Pose y raiz en el tiempo de juego t, con fundidos cortos entre clips."""
		def seg(t):
			if t<s.ini_run: return s.cs(t%2.7),(0,0)
			if t<s.jump: x=s.rx(t-s.ini_run); return s.cr(x/VEL+.10),(x,0)
			if t<s.ini_c: u=t-s.jump+.07; return s.cj(u),(s.xs(t-s.jump),s.zj(u)[1])
			if t<s.fin: u=t-s.ini_c; a=s.rc(u); return s.cc(u),(s.x_c+a[0],a[1])
			r=s.cs((t-s.fin)%2.7); return r,(s.x_c+s.rc(2.45)[0]+.24,0)
		p,r=seg(t)
		for c,d,an in((s.ini_run,.16,lambda:(s.cs(c%2.7))),(s.jump,.10,lambda:s.cr(s.rx(t-s.ini_run)/VEL+.10)),(s.ini_c,.13,lambda:s.cj(t-s.jump+.07)),(s.fin,.01,lambda:p)):
			if 0<=t-c<d and d>.02: u=(t-c)/d; u=u*u*(3-2*u); q=an(); v=_v(q)*(1-u)+_v(p)*u; su=p["suelo"]; p=_d(v)
		return p,r
	def evento(s,n,x=0,z=0,f=1.): s.son.append((s.T,n,f))
	def polvo(s,x,z,n,vx,vz,r,c=(.62,.60,.66)):
		for _ in range(n): s.part.append(dict(k="p",x=x+rng.normal(0,.03),z=z+abs(rng.normal(0,.015)),vx=vx*rng.uniform(.3,1.3)+rng.normal(0,.12),vz=vz*rng.uniform(.2,1.2),r=r*rng.uniform(.6,1.25),t=0,d=rng.uniform(.28,.55),s=rng.uniform(0,6),c=c))
	def chispas(s,x,z,n,ang,ab,v,blanca=.6):
		for _ in range(n): a=ang+rng.normal(0,ab); q=v*rng.uniform(.35,1.2); s.part.append(dict(k="c",x=x,z=z,vx=q*math.cos(a),vz=q*math.sin(a),t=0,d=rng.uniform(.12,.34),w=rng.uniform(1.5,4),b=rng.random()<blanca))
	def esq(s,x,z,n,v):
		for _ in range(n): a=rng.uniform(.1,3.0); q=v*rng.uniform(.3,1.2); s.part.append(dict(k="e",x=x+rng.normal(0,.07),z=z+rng.normal(0,.1),vx=q*math.cos(a)+.6,vz=q*math.sin(a),t=0,d=rng.uniform(.5,1.1),r=rng.uniform(.006,.022),a=rng.uniform(0,6),w=rng.normal(0,14)))
	def golpe(s,n):
		x=s.ex+s.ev_x; 
		if n==1: s.paus=.075; s.cam.sac+=11; s.cam.gol=.045; s.exv=.75; s.eav=-260; s.fl=.085; s.chis.append([x-.10,.55,0,-.55,.95]); s.chispas(x-.1,.55,24,-.3,.5,4.2); s.esq(x-.05,.55,12,1.5); s.evento("golpe",f=.8); s.evento("cristal",f=.35); s.gr=.35
		if n==2: s.paus=.095; s.cam.sac+=14; s.cam.gol=.06; s.exv=.30; s.ezv=2.1; s.eav=300; s.fl=.085; s.chis.append([x-.08,.62,0,1.1,1.15]); s.chispas(x-.08,.6,30,1.2,.45,4.8); s.esq(x-.05,.6,18,1.9); s.evento("golpe",f=.95); s.evento("cristal",f=.5); s.gr=.75
		if n==3:
			s.paus=.17; s.cam.sac+=34; s.cam.gol=.11; s.impacto=3; s.roto=True; s.chis.append([x-.03,.35,0,-1.1,1.9]); s.chispas(x,.1,60,1.57,.95,6.); s.esq(x,.35,46,3.0); s.evento("golpe",f=1.5); s.evento("campana",f=1.); s.evento("cristal",f=1.); s.ondas.append([x-.05,0])
			for sg in(-1,1):
				for q in np.linspace(.08,.9,10): s.polvo(x+sg*q*.5,.0,2,sg*(1.0+1.8*q),.55*(1-q)+.1,.06*(1.25-q)+.02)
			s.grietas=(x-.05,np.random.default_rng(8)); s.pz=[]
			for im,(cx,cy) in PED:
				k=HALT/hh; wx=x+(cx-hw/2)*k; wz=s.ez+(hh-cy)*k; dx,dz=wx-x+.12,wz-.15; l=math.hypot(dx,dz)+.1; f=rng.uniform(.8,2.3); s.pz.append(dict(im=im,x=wx,z=wz,vx=dx/l*f+.5+rng.normal(0,.35),vz=abs(dz)/l*f*.8+rng.uniform(.1,.9),a=0.,w=rng.normal(0,420),t=0))
	def paso(s,dt,vel=1.0):
		"""dt: segundos de video; vel: camara lenta."""
		s.T+=dt; d=dt*vel; dj=d
		if s.paus>0: u=min(s.paus,d); s.paus-=u; dj=d-u; dfx=dj+u*.10
		else: dfx=d
		t0=s.t; A=s.A
		for n in(1,2,3):
			ti=s.ini_c+TC[f"g{n}"]
			if n not in s.hechos and t0<ti<=t0+dj: dj=ti-t0+1e-4; s.hechos.add(n); s.pend=n
		if dj>1e-5: ra=A.avanza(lambda u:s.actor(t0+dj*u),dj,max(2,int(math.ceil(dj*240))),viento=(-.45,0,0))
		else: ra=[]
		## en la pausa de impacto el cuerpo se queda clavado, pero la tela y el pelo siguen vivos
		if s.paus>0 and dj<=1e-5: A.ab.paso(A.Q,d*.35,np.array([-.5,0,0]),capsulas(A.Q)); A.me.paso(A.Q,d*.35,np.array([-.5,0,0]),capsulas(A.Q,1),A.t)
		s.t=t0+dj
		for i,(o,S) in enumerate(ra):
			tip=o+S@np.array([FILO[-1][0],0,FILO[-1][1]]); me=o+S@np.array([.55,0,0]); s.tr.append([s.t-dj+dj*(i+1)/len(ra),tip,me,0.,VENT(s.t-dj+dj*(i+1)/len(ra)-s.ini_c)])
			if len(s.tr)>1: a,b=s.tr[-2],s.tr[-1]; b[3]=np.linalg.norm(b[1]-a[1])/max(1e-4,b[0]-a[0])
		s.tr=[q for q in s.tr if s.t-q[0]<.16]
		if getattr(s,"pend",0): s.golpe(s.pend); s.pend=0
		# enemigo
		s.fl=max(0,s.fl-dfx); s.ev_x+=s.exv*dfx; s.exv*=math.exp(-dfx*7); s.ez+=s.ezv*dfx; s.ezv-=(3.1 if s.ezv<.6 else 6.5)*dfx if s.ez>0 or s.ezv>0 else 0
		if s.ez<=0 and s.ezv<0: s.ez=0;s.ezv=0
		s.ea+=s.eav*dfx; s.eav+=(-s.ea*220-s.eav*13)*dfx
		for p in getattr(s,"pz",[]):
			p["t"]+=dfx; p["vz"]-=6.0*dfx; p["x"]+=p["vx"]*dfx; p["z"]+=p["vz"]*dfx; p["a"]+=p["w"]*dfx
			if p["z"]<.02 and p["vz"]<0: p["z"]=.02; p["vz"]*=-.32; p["vx"]*=.55; p["w"]*=.4
		for p in s.part:
			p["t"]+=dfx
			if p["k"]=="p": p["vx"]*=math.exp(-dfx*4.5); p["vz"]*=math.exp(-dfx*3); p["vz"]+=.12*dfx
			elif p["k"]=="c": p["vx"]*=math.exp(-dfx*5); p["vz"]*=math.exp(-dfx*5); p["vz"]-=3*dfx
			else:
				p["vz"]-=6*dfx; p["a"]+=p["w"]*dfx
				if p["z"]<.01 and p["vz"]<0: p["vz"]*=-.35; p["vx"]*=.5; p["w"]*=.3
			p["x"]+=p["vx"]*dfx; p["z"]=max(0.0,p["z"]+p["vz"]*dfx)
		s.part=[p for p in s.part if p["t"]<p["d"]]
		for c in s.chis: c[2]+=max(dfx,d*.5)
		s.chis=[c for c in s.chis if c[2]<.16]
		for o in s.ondas: o[1]+=dfx
		s.ondas=[o for o in s.ondas if o[1]<.55]
		# sonidos y polvo de los pasos
		x=A.Q["pie"][0]; u=s.t
		def cruza(ti): return t0<ti<=s.t
		if s.ini_run<u<s.jump:
			f=int((s.rx(u-s.ini_run)/VEL+.10)/CIC*2)
			if f!=s.pasos: s.pasos=f; s.polvo(x+.20,0,4,-.9,.35,.028); s.evento("paso",f=.7)
		if cruza(s.jump+.13): s.polvo(x-.03,0,9,-.9,.3,.042); s.evento("salto"); s.cam.sac+=2
		if cruza(s.aterriza): s.evento("caida"); s.cam.sac+=7; [s.polvo(x+q*.1,0,6,q*1.5,.28,.045) for q in(-1,1)]
		for ti,f in((.235,.8),(.555,.9),(1.07,.6),(1.43,1.3)):
			if cruza(s.ini_c+ti): s.evento("tajo",f=f)
		if cruza(s.ini_c+.965): s.evento("salto"); s.polvo(x,0,8,-.6,.3,.04)
		if cruza(s.ini_c+1.98): s.evento("roce"); s.chispas(x+.72,.03,14,2.2,.4,2.0)
		if cruza(s.ini_c+2.30): s.evento("campanita",f=.35)
		for ti in(.6,s.ini_run+.12):
			if cruza(ti): s.evento("campanita",f=.28 if ti<1 else .2)
		# camara
		gz=A.Q["pie"][2]; ade=.30 if s.t<s.ini_run else(.55 if s.t<s.aterriza else .42); ze=1.20 if s.t<s.ini_run-.1 else(1.0 if s.t<s.aterriza else(1.06 if s.t<s.ini_c+.85 or s.t>s.ini_c+1.6 else .97))
		if s.zoom: ze=s.zoom
		s.cam.paso(dt*(1 if vel>.9 else .6),x+ade,gz*.62+(.03 if s.t<s.ini_run else .07),E0*ze)
	zoom=0
	def pinta(s):
		c=s.cam; E=c.E; im=np.empty((H,W,3),np.float32)
		fz=(E/E0)**.35; ww,wh=int(W/fz),int(H/fz); px=np.clip(260+c.x*E0*.235-c.dx*.3+(W-ww)/2,0,FON.shape[1]-ww-2); py=np.clip(70-c.z*E0*.18-c.dy*.3+(H-wh)*.7,0,FON.shape[0]-wh-2); M=np.array([[1/fz,0,px],[0,1/fz,py]],np.float32); im[:]=cv2.warpAffine(FON,M,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
		im*=.80 if not s.ondas else .80-.25*max(0,1-s.ondas[-1][1]/.3)
		# motas
		for a in s.amb: x=(a[0]*W*1.4+s.T*(-14-30*a[2])-c.x*E0*(.4+.5*a[3]))%(W*1.2)-W*.1; y=(a[1]*H-s.T*(8+16*a[2])+10*math.sin(s.T*1.3+a[0]*9))%(H*.9); suma(im,x,y,2.5+4*a[3],(.9,.25,.28),.35+.3*math.sin(s.T*2+a[1]*20))
		# suelo
		k=E/E0; fy=H*SUELO+c.dy+c.z*E-PISO*k; M=np.array([[k,0,W/2+c.dx-c.x*E-3000*k],[0,k,fy]],np.float32); n=max(1,int(10000*k/(SU.shape[1]*k))+1); inv=cv2.invertAffineTransform(M); Y,X=np.mgrid[max(0,int(fy)):H,0:W].astype(np.float32); u=(X*inv[0,0]+inv[0,2])%SU.shape[1]; v=np.clip(Y*inv[1,1]+inv[1,2],0,SU.shape[0]-1); g=cv2.remap(SU[...,:3],u,v.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP); im[max(0,int(fy)):H]=g
		im[max(0,int(fy)-2):int(fy)+1]*=.25
		pf=H*SUELO+c.dy+c.z*E
		for q in range(5): im[int(fy)-60+q*12:int(fy)-60+q*12+12]+=np.array([.012,.010,.016])*(q+1)
		def sombra(x,r,a): X0,Y0=c.p(x,0); p=np.stack([X0+r*E*np.cos(np.linspace(0,6.28,24)),pf+4+r*E*.13*np.sin(np.linspace(0,6.28,24))],1); poli(im,p,(.02,.02,.03),a)
		gz=s.A.Q["pie"][2]; sombra(s.A.Q["P"][0][0]+.02,.21*(1-.35*min(1,gz)),.55*(1-.5*min(1,gz)))
		if s.grietas:
			gx,gr=s.grietas; r=np.random.default_rng(8)
			for a in(-.03,.04,np.pi-.03,np.pi+.05,.6,2.4):
				x,y=c.p(gx,0); y=pf+2; pts=[(x,y)]
				for j in range(6): x+=math.cos(a)*E*r.uniform(.05,.11)*(1 if abs(math.sin(a))<.2 else .5); y+=(abs(math.sin(a))*.022*E*r.uniform(.5,1.4)) if abs(math.sin(a))>.2 else r.normal(0,2.2); pts.append((x,max(y,pf-8)))
				cv2.polylines(im,[np.round(np.array(pts)*16).astype(np.int32)],False,(.03,.02,.03),4,cv2.LINE_AA,4); br=max(0,1-(s.t-s.ini_c-1.5)/1.1); cv2.polylines(im,[np.round(np.array(pts)*16).astype(np.int32)],False,(.95*br+.05,.10*br+.02,.16*br+.03),2,cv2.LINE_AA,4)
		# enemigo
		if not s.roto:
			sombra(s.ex+s.ev_x,.30,.5); k=HALT*E/hh; a=s.ea+1.2*math.sin(s.T*2.1); X0,Y0=c.p(s.ex+s.ev_x,s.ez); bre=1+.008*math.sin(s.T*3.1); h=HU.copy()
			if s.gr: h[...,:3]+=(GRI*s.gr)[...,None]*np.array([.95,.12,.18])*h[...,3:]
			if s.fl>0: h[...,:3]=h[...,:3]*.1+h[...,3:]*.92
			ca,sa_=math.cos(math.radians(a)),math.sin(math.radians(a)); M=np.array([[k*ca,-k*sa_*bre,0],[k*sa_,k*ca*bre,0]]); M[:,2]=np.array([X0,Y0+6])-M[:,:2]@np.array([hw/2,hh]); r=cv2.warpAffine(h,M.astype(np.float32),(W,H),flags=cv2.INTER_AREA); im[:]=im*(1-r[...,3:])+r[...,:3]
		for p in getattr(s,"pz",[]):
			a_=1-np.clip((p["t"]-1.5)/.5,0,1)
			if a_<=0: continue
			k=HALT*E/hh*max(.05,a_); X0,Y0=c.p(p["x"],p["z"]); t=p["im"]; h_,w_=t.shape[:2]; R=int(math.hypot(h_,w_)*k/2)+2; M=cv2.getRotationMatrix2D((w_/2,h_/2),p["a"],k); M[:,2]+=np.array([R-w_/2,R-h_/2]); r=cv2.warpAffine(t,M,(2*R,2*R),flags=cv2.INTER_LINEAR); sobre(im,r,int(X0)-R,int(Y0)-R)
		for p in s.part:
			if p["k"]=="p": s.dp(im,p)
		s.estela(im)
		# la Segadora
		l=Lienzo(W,H,E,c.x-c.dx/E,c.z-(H*(1-SUELO)-c.dy)/E); br=min(1,max([0]+[q[3]/16*q[4] for q in s.tr[-3:]]))*.42; s.A.dibuja(l,brillo=br if br>.15 else 0)
		lim=int((pf+5)*l.ss); z=l.i.reshape(l.H,l.W); z[max(0,lim):]=0; act=final_rec(l); im[:]=im*(1-act[...,3:])+act[...,:3]
		s.frente(im)
		# chispazos de impacto
		for x,z,t,a,f in s.chis:
			X0,Y0=c.p(x,z); u=t/.16; L_=E*.62*f*(.55+.6*u); gro=E*.050*f*(1-u)**1.3; suma(im,X0,Y0,E*.5*f,(.9,.25,.25),.8*(1-u))
			for j,(da,ll) in enumerate(((0,1),(np.pi,.85),(np.pi/2,.38),(-np.pi/2,.42),(.5,.3),(-2.6,.33))):
				b=-a+da; v=np.array([math.cos(b),math.sin(b)]); n=np.array([-v[1],v[0]]); o=np.array([X0,Y0])
				for m_,col in((1.55,(.85,.07,.14)),(1.,(1.,.97,.95))): poli(im,[o+n*gro*m_,o+v*L_*ll*(1 if m_==1 else 1.12),o-n*gro*m_,o-v*gro*m_],col)
		for p in s.part:
			X0,Y0=c.p(p["x"],p["z"]); u=p["t"]/p["d"]
			if p["k"]=="c": v=np.array([p["vx"],-p["vz"]])*E*.030; n=np.array([-v[1],v[0]]); n=n/(np.linalg.norm(n)+1e-6)*p["w"]*(1-u); o=np.array([X0,Y0]); poli(im,[o+v,o+n,o-v*.9,o-n],(1.,.95,.92) if p["b"] else (1.,.25,.28))
			if p["k"]=="e": r=p["r"]*E*(1-.3*u); th=p["a"]+np.array([0,2.0,3.7]); poli(im,np.stack([X0+r*np.cos(th)*[1,.7,1.2],Y0+r*np.sin(th)*.9],1),(.90,.88,.90),1,(.1,.08,.1),1)
		for x,t in s.ondas:
			u=t/.55; X0,Y0=c.p(x,.0); R=E*(.25+1.5*(1-(1-u)**2.5)); al=(1-u)**1.4
			for m_,col in((1.,(.95,.12,.2)),(.45,(1.,.9,.9))):
				th=np.linspace(np.pi,2*np.pi,50); g1=E*.10*m_*(1-u)*np.sin(th-np.pi)**.5+1; p=np.concatenate([np.stack([X0+R*np.cos(th),pf+R*.13*np.sin(th)],1),np.stack([X0+(R-g1*1.2)*np.cos(th),pf+(R*.13-g1)*np.sin(th)],1)[::-1]]); poli(im,p,col,al)
			b=s.A.ca.p; X1,Y1=c.p(b[0],b[2])
			for q in(0,.16):
				w=u-q
				if 0<w<1: cv2.circle(im,(int(X1*16),int(Y1*16)),int(E*(.1+1.1*w)*16),tuple(float(v) for v in np.array([.95,.78,.45])*(1-w)+im[min(H-1,max(0,int(Y1)))][min(W-1,max(0,int(X1)))]*w),max(1,int(4*(1-w))),cv2.LINE_AA,4)
		# primer plano
		for wx in(2.55,): X0=(wx-c.x)*E*1.75+W/2-PIL.shape[1]/2; sobre(im,PIL,int(X0),H-PIL.shape[0]+120+int(c.z*E*.6))
		im*=VIN; 
		if s.impacto>0:
			s.impacto-=1; g=act[...,3:]; lu=im.mean(-1,keepdims=True); im[:]=np.where(lu>.30,np.array([.97,.95,.94]),np.array([.62,.03,.09])); im[:]=im*(1-g)+np.array([.03,.02,.03])*g
		return np.clip(im,0,1)
	def dp(s,im,p):
		X0,Y0=s.cam.p(p["x"],p["z"]); u=p["t"]/p["d"]; r=p["r"]*s.cam.E*(.55+.9*u**.5)*(1-max(0,u-.55)/.45); 
		if r>1: bola(im,X0,Y0-r*.5,r,np.array(p["c"])*.62,.85,p["s"]); bola(im,X0-r*.15,Y0-r*.66,r*.72,p["c"],.9,p["s"]+1)
	def frente(s,im): pass
	def estela(s,im0):
		lim=int(H*SUELO+s.cam.dy+s.cam.z*s.cam.E+6); im=im0.copy(); s.estela_(im); lim=min(max(lim,1),H); im0[:lim]=im[:lim]
	def estela_(s,im):
		q=[x for x in s.tr]
		if len(q)<4: return
		E=s.cam.E; t=np.array([x[0] for x in q]); v=np.array([x[3] for x in q]); tip=np.array([s.cam.p(x[1][0],x[1][2]) for x in q]); piv=np.array([s.cam.p(x[2][0],x[2][2]) for x in q])
		# solo los tramos rapidos; cola afilada
		f=np.clip((v-5)/4,0,1)*np.array([x[4] for x in q]); edad=(s.t-t)/.125; 
		if s.paus>0: edad=edad*.8
		vivo=(f>.05)&(edad<1)
		if vivo.sum()<3: return
		i0,i1=np.where(vivo)[0][[0,-1]]; e=np.clip(edad[i0:i1+1],0,1); ff=f[i0:i1+1]; T_=tip[i0:i1+1]; P_=piv[i0:i1+1]; n=len(e); w=np.sin(np.pi*np.clip((1-e)*.93+.07,0,1)**.75)**.8*.62*ff; w=w*np.clip(np.arange(n)/max(1,.55*n),0,1)**.7
		def banda(a,b,col,al): p=np.concatenate([T_+(P_-T_)*(w*a)[:,None],(T_+(P_-T_)*(w*b)[:,None])[::-1]]); poli(im,p,col,al)
		gl=np.zeros((H//4,W//4,3),np.float32); p=np.concatenate([T_,(T_+(P_-T_)*w[:,None])[::-1]])/4; cv2.fillPoly(gl,[np.round(p*16).astype(np.int32)],(.85,.10,.16),cv2.LINE_AA,4); im+=cv2.resize(cv2.GaussianBlur(gl,(0,0),9),(W,H))*.75
		banda(0,1.,(.45,.02,.08),.80); banda(0,.66,(.92,.10,.18),.95); banda(0,.30,(1.,.96,.95),1.)
		r=np.random.default_rng(int(s.T*30))
		for _ in range(5):
			a=r.uniform(.35,1.15); k0=r.integers(0,max(1,n-3)); k1=min(n,k0+r.integers(3,max(4,n//2+4))); z=T_[k0:k1]+(P_[k0:k1]-T_[k0:k1])*(w[k0:k1]*a)[:,None]; cv2.polylines(im,[np.round(z*16).astype(np.int32)],False,(1.,.75,.76) if a<.7 else (.12,.01,.03),2,cv2.LINE_AA,4)
from segadora import _v,_d
def final_rec(l):
	"""final() solo en el recuadro ocupado: mucho mas rapido."""
	d=l.i.reshape(l.H,l.W)>0; ys=np.where(d.any(1))[0]; xs=np.where(d.any(0))[0]; out=np.zeros((l.H//l.ss,l.W//l.ss,4),np.float32)
	if not len(ys): return out
	m=12; y0=max(0,(ys[0]//l.ss-m))*l.ss; y1=min(l.H//l.ss,ys[-1]//l.ss+m)*l.ss; x0=max(0,xs[0]//l.ss-m)*l.ss; x1=min(l.W//l.ss,xs[-1]//l.ss+m)*l.ss
	r=object.__new__(Lienzo); r.ss=l.ss; r.H,r.W=y1-y0,x1-x0; r.z=l.z.reshape(l.H,l.W)[y0:y1,x0:x1].ravel(); r.i=l.i.reshape(l.H,l.W)[y0:y1,x0:x1].ravel(); r.c=l.c.reshape(l.H,l.W,3)[y0:y1,x0:x1].ravel(); r.n=l.n.reshape(l.H,l.W,3)[y0:y1,x0:x1].ravel(); out[y0//l.ss:y1//l.ss,x0//l.ss:x1//l.ss]=r.final(); return out
def guion(modo):
	"""Lista de (dt, velocidad, se_ve) por fotograma de video."""
	M=Mundo(); o=[]
	if modo=="normal": n=int((M.fin+.34+1.25)*FV); return M,[(1/FV,1.,True)]*n
	pre=int((M.ini_c+.80+.17)*FV); return M,[(1/FV,1.,False)]*pre+[(1/FV,.28,True)]*int(4.1*FV)
if __name__=="__main__":
	modo,sal=sys.argv[1:3]; par,tot=int(sys.argv[3]),int(sys.argv[4]); M,g=guion(modo); ver=0; t0=sum(1 for x in g if x[2]); solo=[float(x) for x in sys.argv[5:]]; tira=[]
	for k,(dt,v,ok) in enumerate(g):
		if modo=="lenta": M.zoom=1.10
		M.paso(dt,v)
		if not ok: M.son=[]; continue
		if k and not g[k-1][2]: M.T=dt; 
		if solo:
			if any(abs(ver/FV-x)<.5/FV for x in solo): im=M.pinta(); tira.append(cv2.resize(im,(800,450),interpolation=cv2.INTER_AREA))
			elif M.impacto: M.impacto-=1
		else:
			b=ver*tot//t0
			if b==par: cv2.imwrite(f"{sal}/{ver:05d}.jpg",(M.pinta()[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,96])
			elif M.impacto: M.impacto-=1
		ver+=1
	json.dump(dict(son=M.son,dur=ver/FV,c=M.ini_c),open(f"{sal}/son.json" if not solo else "/tmp/son.json","w"))
	if solo:
		while len(tira)%3: tira.append(tira[0]*0)
		cv2.imwrite(sal,(np.vstack([np.hstack(tira[i:i+3]) for i in range(0,len(tira),3)])[...,::-1]*255).astype(np.uint8)); print("vistos",len(tira),"ini_c",M.ini_c,"dur",ver/FV)
