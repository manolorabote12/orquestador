"""La Segadora: cuerpo con esqueleto y poses clave, abrigo y melena con fisica, guadana rigida con campana.
Mundo: x hacia donde mira, y hacia el fondo, z arriba. 1 unidad = su altura."""
import sys, math, numpy as np
sys.path.insert(0,"/home/claude/rig/fabrica/rig")
from dibujo import *
NOM=["Hips","LeftUpLeg","LeftLeg","LeftFoot","LeftToeBase","RightUpLeg","RightLeg","RightFoot","RightToeBase","LowerBack","Spine","Spine1","Neck","Head","LeftShoulder","LeftArm","LeftForeArm","LeftHand","RightShoulder","RightArm","RightForeArm","RightHand"]
PAD=[-1,0,1,2,3,0,5,6,7,0,9,10,11,12,11,14,15,16,11,18,19,20]; ID={n:k for k,n in enumerate(NOM)}
def uni(a): a=np.asarray(a,float); return a/(np.linalg.norm(a)+1e-9)
def Rx(a): c,s=math.cos(a),math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(a): c,s=math.cos(a),math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
g2=math.radians
def orien(yaw,pitch,roll): return Ry(g2(pitch))@Rx(g2(roll))@Rz(g2(90-yaw))
def eje(k,a):
	k=uni(k); K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def mezcla(A,B,u):
	R=A.T@B; c=np.clip((np.trace(R)-1)/2,-1,1); a=math.acos(c)
	if a<1e-5: return A
	k=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]); return A@eje(k,a*u)
def marco(d,p):
	d=uni(d); p=np.asarray(p,float); p=uni(p-d*(p@d)); return np.stack([d,p,np.cross(d,p)],1)
def minrot(a,b):
	a,b=uni(a),uni(b); x=np.cross(a,b); return eje(x,math.atan2(np.linalg.norm(x),a@b)) if np.linalg.norm(x)>1e-7 else np.eye(3)
# ------------------------------------------------------------------ cuerpo
D=np.load("/home/claude/mod/cien_segadora.npz"); V=D["v"].copy(); TRI=D["tri"]; UV=D["uv"]; W=D["W"].astype(float).copy()
J={k[2:]:D[k].astype(float) for k in D.files if k.startswith("J_")}
for a in("Arm","ForeArm","Hand","Dedos","Shoulder","UpLeg","Leg","Foot","ToeBase","Punta"):  # simetria
	l,r=J["Left"+a],J["Right"+a]; m=(l+r*[-1,1,1])/2; J["Left"+a],J["Right"+a]=m,m*[-1,1,1]
J["Neck"]=np.array([0,.02,.805]); J["Head"]=np.array([0,.018,.845])
_,SOL=np.unique(np.round(V,4),axis=0,return_inverse=True); SOL=SOL.ravel()
TEX=np.clip(D["tex"],0,1).copy()
def pinta(t):
	mx,mn=t.max(-1,keepdims=True),t.min(-1,keepdims=True); osc=np.clip((.30-mx)/.16,0,1); gris=t.mean(-1,keepdims=True)
	tela=np.array([.175,.175,.205])+(gris-.08)*np.array([.75,.75,.8]); rojo=(t[...,0:1]>1.9*t[...,1:2]+.02)&(t[...,0:1]>.10); o=t*(1-osc)+np.clip(tela,.07,1)*osc
	return np.where(rojo&(mx<.5),np.array([.50,.055,.10])*(.7+mx),o)
TEX=np.ascontiguousarray(pinta(TEX),np.float32)
# la melena corta del modelo va entera con la cabeza; cuello y hombros, no
vc=np.zeros((len(V),3)); k=np.repeat(TRI.ravel(),1); hh,ww=TEX.shape[:2]; uvc=UV.reshape(-1,2); vc[k]=TEX[np.clip((uvc[:,1]*hh).astype(int),0,hh-1),np.clip((uvc[:,0]*ww).astype(int),0,ww-1)]
claro=(vc.mean(1)>.42)&(V[:,2]>.80)&(np.abs(V[:,0])<.1); alto=V[:,2]>.862; c=(claro|alto); W[c]=0; W[c,ID["Head"]]=1
cu=(V[:,2]>.785)&(V[:,2]<=.862)&~claro&(np.abs(V[:,0])<.055); u=np.clip((V[cu,2]-.80)/.05,0,1)[:,None]; W[cu]=0; W[cu,ID["Neck"]]=u[:,0]; W[cu,ID["Spine1"]]+=1-u[:,0]
q=(V[:,2]>.49)&(V[:,2]<.632)&(np.abs(V[:,0])<.135)&(W[:,[ID[a+b] for a in("Left","Right") for b in("Arm","ForeArm","Hand")]].sum(1)<.3); k=np.clip((.632-V[q,2])/.02,0,1)*.17; V[q,0]*=1-k; V[q,1]=.012+(V[q,1]-.012)*(1-k)
# puno cerrado: se doblan los dedos en reposo
def cierra(V,L):
	sg=1 if L=="Left" else -1; w=W[:,ID[L+"Hand"]]; d=uni(J[L+"Dedos"]-J[L+"Hand"]); pal=uni(np.array([-sg*.55,0,-.35])-d*(np.array([-sg*.55,0,-.35])@d)); ax=np.cross(d,pal); V=V.copy(); lar=np.linalg.norm(J[L+"Dedos"]-J[L+"Hand"])+.006
	o=J[L+"Hand"]+d*lar*.50; dd=d
	for an in(88,82):
		q=V-o; t=q@dd; m=(w>.5)&(t>0); a=np.radians(an)*np.clip(t/.008,0,1)*m; c_,s_=np.cos(a)[:,None],np.sin(a)[:,None]; r=q*c_+np.cross(ax,q)*s_+ax*(q@ax)[:,None]*(1-c_); V=np.where(m[:,None],o+r,V)
		dd=eje(ax,np.radians(an))@dd; o=o+dd*lar*.24
	centro=J[L+"Hand"]+d*lar*.56+pal*.016; a0=ax if ax@np.array([0,-1,0])>0 else -ax; return V,centro,d,a0
V,CR,FR_,AR=cierra(V,"Right"); V,CL,FL_,AL=cierra(V,"Left")
LEN={n:np.linalg.norm(J[b]-J[a]) for n,a,b in(("m","LeftUpLeg","LeftLeg"),("p","LeftLeg","LeftFoot"),("b","LeftArm","LeftForeArm"),("a","LeftForeArm","LeftHand"))}
def dos(a,b,l1,l2,polo):
	d=b-a; D_=np.linalg.norm(d); L_=min(max(D_,abs(l1-l2)+.004),(l1+l2)*.9985); u=uni(d); c=(l1*l1+L_*L_-l2*l2)/(2*l1*L_); p=np.asarray(polo,float); p=uni(p-u*(p@u)); m=a+u*(l1*c)+p*(l1*math.sqrt(max(0,1-c*c))); return m,a+u*L_,p
SH=1.22  # largo del mango
def resolver(p,raiz):
	"""p: diccionario de la pose ya interpolada. raiz: (x,z) del personaje en el mundo."""
	G=np.zeros((22,3,3)); P=np.zeros((22,3)); R=np.array([raiz[0],0,raiz[1]])
	H=orien(*p["cad"]); T=orien(*p["pec"]); K=orien(*p["cab"])
	pies={}
	for L in("Right","Left"):
		q=p["pd" if L=="Right" else "pi"]; x,y,z,pt,yw=q; F=Ry(g2(pt))@Rz(g2(90-yw)); r=J[L+"Foot"]; off=np.array([0,-.085 if pt>0 else .03,0.]); piv=np.array([r[0],r[1]+off[1],0.]); base=R+np.array([x,y,z])+Rz(g2(90-yw))@np.array([0,off[1],0]); pies[L]=(base+F@(r-piv),F)
	h=R+np.array([p["cx"],p["cy"],J["Hips"][2]+p["cz"]])
	for _ in range(3):  # si una pierna no llega, baja la cadera
		falta=max(np.linalg.norm(pies[L][0]-(h+H@(J[L+"UpLeg"]-J["Hips"])))-(LEN["m"]+LEN["p"])*.997 for L in pies)
		if falta>0 and p["suelo"]>.5: h=h-np.array([0,0,falta*1.02])
	G[0]=H; P[0]=h
	def pon(n,g): b=ID[n]; a=PAD[b]; P[b]=P[a]+G[a]@(J[n]-J[NOM[a]]); G[b]=g
	pon("LowerBack",mezcla(H,T,.25)); pon("Spine",mezcla(H,T,.6)); pon("Spine1",T); pon("Neck",mezcla(T,K,.45)); pon("Head",K)
	for L in("Right","Left"):
		b=ID[L+"UpLeg"]; P[b]=h+H@(J[L+"UpLeg"]-J["Hips"]); f0,F=pies[L]; ad=H@np.array([0,-1,0]); pol=uni(ad+(F@np.array([0,-1,0]))*.8+np.array([0,(-1 if L=="Right" else 1)*p["rod"],0])+np.array([0,0,.25])); m,e,pp=dos(P[b],f0,LEN["m"],LEN["p"],pol)
		p0=np.array([0,-1,0]); G[b]=marco(m-P[b],pp)@marco(J[L+"Leg"]-J[L+"UpLeg"],p0).T; b2=ID[L+"Leg"]; P[b2]=m; G[b2]=marco(e-m,pp)@marco(J[L+"Foot"]-J[L+"Leg"],p0).T; b3=ID[L+"Foot"]; P[b3]=e; G[b3]=F; t=ID[L+"ToeBase"]; P[t]=e+F@(J[L+"ToeBase"]-J[L+"Foot"]); flex=-min(max(q_:=p["pd" if L=="Right" else "pi"][3],0),38)*.8; G[t]=Ry(g2(flex))@F
	# guadana: angulo en el plano de la pantalla, inclinacion hacia la camara y giro de la hoja
	c=P[ID["Spine1"]]+T@np.array([0,0,.05]); a,til,rol=g2(p["ang"]),g2(p["til"]),g2(p["rol"]); S=np.stack([[math.cos(a),0,math.sin(a)],[0,1,0],[-math.sin(a),0,math.cos(a)]],1)  # columnas: mango, grueso, hoja(+90 grados)
	S=eje([1,0,0],til)@S; S=S@Rx(rol); d=S[:,0]; agar=c+np.array([p["gx"],p["gy"],p["gz"]])
	hom={}
	for L in("Right","Left"):
		sg=-1 if L=="Right" else 1; n=L+"Shoulder"; pon(n,T); obj=agar if L=="Right" else agar+d*(p["ml"]-p["mr"]); r0=T@(J[L+"Arm"]-J[n]); q=uni(obj-P[ID[n]]); G[ID[n]]=eje(np.cross(r0,q),min(.42,.34*np.linalg.norm(np.cross(uni(r0),q))))@T; hom[L]=P[ID[n]]+G[ID[n]]@(J[L+"Arm"]-J[n])
	mx=(LEN["b"]+LEN["a"])+.028
	for _ in range(6):  # que las dos manos lleguen al mango
		v=agar-hom["Right"]; l=np.linalg.norm(v)
		if l>mx: agar=hom["Right"]+v/l*mx
		if p["dos"]>.5:
			q=agar+d*(p["ml"]-p["mr"]); v=q-hom["Left"]; l=np.linalg.norm(v)
			if l>mx: agar=agar-v/l*(l-mx)*.6
	ml=p["ml"]
	if p["dos"]>.02:
		t=np.linspace(-.5,.5,81)+ml-p["mr"]; q=agar+d*t[:,None]; l=np.linalg.norm(q-hom["Left"],axis=1); ml=p["mr"]+t[np.argmin(np.maximum(0,l-mx)*40+np.abs(t-(ml-p["mr"]))+np.maximum(0,.09-np.abs(t))*9)]
	err=0
	for L in("Right","Left"):
		b=ID[L+"Arm"]; P[b]=hom[L]; fr,a0,cen=(FR_,AR,CR) if L=="Right" else (FL_,AL,CL); libre=L=="Left"
		tg=agar if L=="Right" else agar+d*(ml-p["mr"]); u=1.0 if L=="Right" else p["dos"]; lib=P[ID["Spine1"]]+np.array(p["li"]); tg=tg*u+lib*(1-u)
		pol=np.array([-.55,(-.35 if L=="Right" else .35),-.8+p["cod"]]); ante=uni(tg-hom[L])
		for it in range(3):
			if u>.5: s=d*(1 if (L=="Right" or p["inv"]<.5) else -1); dd=uni(ante-s*(ante@s)); M=np.stack([s,dd,np.cross(s,dd)],1)@np.stack([a0,fr,np.cross(a0,fr)],1).T
			else: M=minrot(T@uni(J[L+"Hand"]-J[L+"ForeArm"]),ante)@T
			mu=tg-M@(cen-J[L+"Hand"]); m,e,pp=dos(hom[L],mu,LEN["b"],LEN["a"],pol); ante=uni(e-m)
		err=max(err,np.linalg.norm(e-mu)); p0=np.array([0,1,0]); G[b]=marco(m-hom[L],pp)@marco(J[L+"ForeArm"]-J[L+"Arm"],p0).T; b2=ID[L+"ForeArm"]; P[b2]=m; G[b2]=marco(e-m,pp)@marco(J[L+"Hand"]-J[L+"ForeArm"],p0).T; b3=ID[L+"Hand"]; P[b3]=e; G[b3]=M
	o=agar-d*p["mr"]
	if abs(p["vt"])>1e-3:
		X=Ry(g2(p["vt"])); pv=(P[0]+P[ID["Spine1"]])/2; G=np.einsum("ij,bjk->bik",X,G); P=(P-pv)@X.T+pv; S=X@S; o=X@(o-pv)+pv
	return dict(G=G,P=P,S=S,o=o,err=err,est=p["est"],pie=R.copy())
JO=np.array([J[n] for n in NOM])
def piel(Q):
	vb=np.einsum("bij,vbj->vbi",Q["G"],V[:,None]-JO[None])+Q["P"][None]; return (vb*W[...,None]).sum(1)
# ------------------------------------------------------------------ guadana
def hoja():
	n=26; u=np.linspace(0,1,n); a=u*1.18; R_=.70; x=1.135+.03*np.sin(u*3.1)-R_*(1-np.cos(a))*.80; w=R_*np.sin(a)*1.10  # linea del lomo
	gro=.125*(1-u)**.62*(1-.25*np.exp(-((u-.0)/.1)**2)); tx,tw=np.gradient(x),np.gradient(w); l=np.hypot(tx,tw); nx,nw=-tw/l,tx/l
	lomo=np.stack([x,w],1); filo=np.stack([x+nx*gro,w+nw*gro],1); med=lomo*.42+filo*.58; v=[];t=[];c=[]
	for s in(-1,1):
		b=len(v)
		for k in range(n):
			for q,y,cc in((lomo[k],.011*(1-u[k])+.001,(.20,.20,.235)),(med[k],.012*(1-u[k])+.001,(.27,.27,.31)),(med[k],.012*(1-u[k])+.001,(.60,.61,.67)),(filo[k],0,(.78,.79,.85))): v.append((q[0],s*y,q[1])); c.append(cc)
		for k in range(n-1):
			for j in(0,2): i0=b+4*k+j; t+=[(i0,i0+1,i0+4),(i0+1,i0+5,i0+4)]
	b=len(v)  # lomo cerrado
	for k in range(n): v+=[(lomo[k][0],-.011*(1-u[k])-.001,lomo[k][1]),(lomo[k][0],.011*(1-u[k])+.001,lomo[k][1])]; c+=[(.2,.2,.235)]*2
	for k in range(n-1): i0=b+2*k; t+=[(i0,i0+1,i0+2),(i0+1,i0+3,i0+2)]
	b=len(v); pk=[(1.18,-.01),(1.10,-.01),(1.06,-.14),(1.13,-.07)]  # pico de atras
	for s in(-1,1):
		b=len(v); v+=[(q[0],s*.009,q[1]) for q in pk]; c+=[(.3,.3,.34)]*4; t+=[(b,b+1,b+3),(b+1,b+2,b+3)]
	return np.array(v,float),np.array(t),np.array(c,float),filo
HV,HT,HC,FILO=hoja()
def tubo(pts,rad,lados=8,ap=1.0,ref=(0,1,0)):
	pts=np.asarray(pts,float); n=len(pts); d=np.gradient(pts,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; r=np.broadcast_to(np.asarray(ref,float),pts.shape); a=r-d*(r*d).sum(1,keepdims=True); a/=np.linalg.norm(a,axis=1,keepdims=True)+1e-9; b=np.cross(d,a); th=2*np.pi*np.arange(lados)/lados
	v=pts[:,None]+np.asarray(rad)[:,None,None]*(np.cos(th)[None,:,None]*a[:,None]*ap+np.sin(th)[None,:,None]*b[:,None]); i0=np.arange(n-1)[:,None]*lados+np.arange(lados); i1=np.arange(n-1)[:,None]*lados+(np.arange(lados)+1)%lados
	t=np.concatenate([np.stack([i0,i1,i0+lados],-1).reshape(-1,3),np.stack([i1,i1+lados,i0+lados],-1).reshape(-1,3)]); return v.reshape(-1,3),t
def haciafuera(v,t,c): n=normales(v,t); return n
CAMP=np.array([(.0,.010),(-.008,.022),(-.020,.030),(-.045,.034),(-.065,.041),(-.082,.056),(-.088,.060)])  # perfil de la campana
# ------------------------------------------------------------------ telas
class Abrigo:
	peso=1.
	M,F=45,13
	def __init__(s):
		th=np.linspace(-np.pi+.30,np.pi-.30,s.M); s.th=th  # 0 = espalda
		q=(V[:,2]>.625)&(V[:,2]<.655)&(np.abs(V[:,0])<.1); ax=np.abs(V[q,0]).max()+.007; cy=(V[q,1].max()+V[q,1].min())/2; ay=np.ptp(V[q,1])/2+.008; pat=np.array([1,.90,.97,.86,1.0,.92,.84,.99,.88]); lar=.47*pat[np.arange(s.M)%9]*(1-.10*np.cos(th)*0)*(1+.05*np.cos(th)); s.r=np.zeros((s.F,s.M,3)); f=np.linspace(0,1,s.F)
		for j in range(s.F): e=1+f[j]*1.15+.13*f[j]**.7*np.sin(th*9.0+.6); s.r[j]=np.stack([np.sin(th)*ax*e,cy+np.cos(th)*ay*e*(1+.25*f[j]),.645-lar*f[j]],1)
		s.v=s.r.copy(); s.a=None; i=np.arange(s.F*s.M).reshape(s.F,s.M); s.tri=np.concatenate([np.stack([i[:-1,:-1],i[:-1,1:],i[1:,:-1]],-1).reshape(-1,3),np.stack([i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,3)])
		r=s.r; s.e=[((0,1),np.linalg.norm(r[1:]-r[:-1],axis=-1)),((1,0),np.linalg.norm(r[:,1:]-r[:,:-1],axis=-1)),((2,0),np.linalg.norm(r[2:]-r[:-2],axis=-1)*.985)]
		c=np.tile(np.array([.165,.165,.195]),(s.F*s.M,1)).reshape(s.F,s.M,3); fo=f[:,None]**.6; on=np.sin(th*9+.6)[None]; c*=(1-.40*fo*np.clip((on-.30)*5,0,1)+.22*fo*np.clip((-on-.72)*6,0,1))[...,None]; c[:,0]=c[:,-1]=(.52,.05,.10); s.c=c.reshape(-1,3); s.cd=np.array([.46,.04,.085])
	def fija(s,Q): g,o=Q["G"][ID["LowerBack"]],Q["P"][ID["LowerBack"]]; h,oh=Q["G"][0],Q["P"][0]; a=(s.r-J["LowerBack"])@g.T+o; b=(s.r-J["Hips"])@h.T+oh; return (a+b)/2
	def reinicia(s,Q): s.h=Hilos(s.F-1,13.,7.0,.62); ob=s.fija(Q); d=uni_(ob[1:]-ob[:-1]); s.h.pon(d.transpose(1,0,2),ob[0]); s.t=0; s.v=ob; s.l=np.linalg.norm(s.r[1:]-s.r[:-1],axis=-1)
	def paso(s,Q,dt,viento,caps):
		ob=s.fija(Q); rep=uni_(ob[1:]-ob[:-1]).transpose(1,0,2); f=np.linspace(1,0,s.F-1)[None,:,None]; fuera=(ob[-1]-ob[-1].mean(0))*np.array([1,1,0])
		d=s.h.paso(ob[0],rep,.10+.75*f**1.6,np.array([0,0,-7.5])*s.peso+uni_(fuera)[:,None]*1.5,viento*.8,dt,1.75,s.ondas(dt)); v=np.zeros_like(ob); v[0]=ob[0]
		for j in range(s.F-1): v[j+1]=v[j]+d[:,j]*s.l[j][:,None]
		for _ in range(2):
			w=choca(v.copy(),caps); e=w-v; e[:,1:-1]=.5*e[:,1:-1]+.25*(e[:,:-2]+e[:,2:]); e[1:]=np.maximum(.0,1)*e[1:]; v=v+e; v[0]=ob[0]
		s.v=v
	def ondas(s,dt):
		s.t+=dt; v=np.linalg.norm(s.h.vel[:,0].mean(0)); u=np.linspace(0,1,s.F-1)[None]; return np.sin(s.th[:,None]*3+u*4.5-s.t*(5+4*min(v,3)))*u*(.45+1.7*min(v,3))
class Hilos:
	"""Mechones y tiras de tela: cada tramo es una direccion con muelle que persigue a la de antes. Nunca se arruga: hace ondas con retraso."""
	def __init__(s,n,w0,w1,z): s.n=n; s.w=np.linspace(w0,w1,n)[None,:,None]; s.z=z
	def pon(s,d,r): s.d=d.copy(); s.o=np.zeros_like(d); s.r=r.copy(); s.vel=np.zeros((r.shape[0],s.n,3))
	def paso(s,r,rep,rig,grav,viento,dt,arr,onda=0):
		vr=(r-s.r)/dt; l=np.linalg.norm(vr,axis=1,keepdims=True); vr=vr*np.minimum(1,3.4/(l+1e-9)); s.r=r.copy(); k=1-math.exp(-dt*34); s.vel[:,0]+=(vr-s.vel[:,0])*k
		for j in range(1,s.n): s.vel[:,j]+=(s.vel[:,j-1]-s.vel[:,j])*k
		u=np.linspace(.3,1,s.n)[None,:,None]; F=grav-s.vel*arr+(viento)*u*2.2; F=F+np.array([.25,1.,.55])*np.asarray(onda)[...,None]; t=uni_(F); t=uni_(t*(1-rig)+rep*rig); ant=np.concatenate([t[:,:1],s.d[:,:-1]],1); t=uni_(t*.55+ant*.45)
		s.o+=((t-s.d)*s.w**2-2*s.z*s.w*s.o)*dt; s.d=uni_(s.d+s.o*dt); return s.d
def choca(v,caps):
	for a,b,ra,rb in caps:
		d=b-a; t=np.clip(((v-a)@d)/(d@d+1e-9),0,1); c=a+t[...,None]*d; r=ra+(rb-ra)*t; q=v-c; l=np.linalg.norm(q,axis=-1)+1e-9; m=l<r; v=np.where(m[...,None],c+q/l[...,None]*r[...,None],v)
	v[...,2]=np.maximum(v[...,2],.012); return v
class Melena:
	peso=1.
	def __init__(s):
		rng=np.random.default_rng(5); filas=[(.882,.62,9,.52),(.874,.74,11,.50),(.866,.80,11,.47),(.862,.64,8,.42)]; R=[];lg=[]; s.n=13
		cy=.016; 
		for z,e,n,l in filas:
			for a in np.linspace(-1.42,1.42,n): R.append((math.sin(a)*.064*e,cy+.004+math.cos(a)*.066*e,z)); lg.append(l*(1-.17*abs(a)/1.42)*rng.uniform(.86,1.08))
		s.nf=4; [(R.append((sg*x_,-.018+y_,.866)),lg.append(l_)) for sg in(-1,1) for x_,y_,l_ in((.052,.0,.30),(.050,.016,.26))]
		s.R=np.array(R); s.l=np.array(lg)/(s.n-1); s.k=len(R); s.w=rng.uniform(.017,.026,s.k); s.fase=rng.uniform(0,6.28,s.k); s.dir=np.stack([s.R[:,0]*.9,(s.R[:,1]-cy)*2.0,np.zeros(s.k)],1); s.w[-4:]=.0135
	def raiz(s,Q): g,o=Q["G"][ID["Head"]],Q["P"][ID["Head"]]; return (s.R-J["Head"])@g.T+o,s.dir@g.T,g
	def reinicia(s,Q): r,d,g=s.raiz(Q); s.h=Hilos(s.n-1,15.,6.5,.60); s.h.pon(np.repeat(uni_(d+np.array([0,0,-1.]))[:,None],s.n-1,1),r); s.v=np.zeros((s.k,s.n,3))
	def paso(s,Q,dt,viento,caps,t):
		r,d,g=s.raiz(Q); aba=g@np.array([0,0,-1.]); u=np.linspace(0,1,s.n-1)[None,:]; on=np.sin(t*3.2-u*4.2+s.fase[:,None]*.5)*(.25+u)*.9; rep=uni_(d*.9+aba)[:,None]
		e=s.h.paso(r,rep,np.exp(-u*9)[...,None],np.array([0,0,-5.6])*s.peso,viento,dt,2.6,on); v=s.v; v[:,0]=r
		for k in range(s.n-1): v[:,k+1]=v[:,k]+e[:,k]*s.l[:,None]
		w=choca(v.copy(),caps); G,o=Q["G"][ID["Spine1"]],Q["P"][ID["Spine1"]]; q=(w[:-s.nf]-o)@G; d_=np.clip((.055-np.abs(np.clip(q[...,2],-.17,.13)-q[...,2])*.6)-q[...,1],0,.2)*(np.abs(q[...,0])<.15); q[...,1]+=d_; w[:-s.nf]=q@G.T+o
		x=w-v; x[:,1:-1]=.5*x[:,1:-1]+.25*(x[:,:-2]+x[:,2:]); v=v+x; v[:,0]=r; s.v=v
def uni_(a): return a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-9)
def capsulas(Q,pelo=False):
	P=Q["P"]; G=Q["G"]; i=ID; o=[]
	if pelo: o+=[(P[i["Spine"]],P[i["Spine1"]]+G[i["Spine1"]]@np.array([0,0,.06]),.078,.080),(P[i["Head"]]+G[i["Head"]]@np.array([0,.0,.04]),P[i["Head"]]+G[i["Head"]]@np.array([0,0,.075]),.062,.064),(P[i["LeftArm"]],P[i["RightArm"]],.046,.046),(P[0],P[i["Spine"]],.09,.078)]
	for L in("Left","Right"):
		if pelo: break
		if not pelo: o+=[(P[i[L+"UpLeg"]],P[i[L+"Leg"]],.069,.047),(P[i[L+"Leg"]],P[i[L+"Foot"]],.047,.040)]
		else: o+=[(P[i[L+"Arm"]],P[i[L+"ForeArm"]],.036,.03)]
	return o
class Campana:
	def reinicia(s,Q): s.p=s.anc(Q)+np.array([0,0,-.15]); s.a=s.p.copy()
	def anc(s,Q): return Q["o"]+Q["S"]@np.array([1.085,0,-.105])
	def paso(s,Q,dt):
		v=(s.p-s.a)*math.exp(-dt*4.5); s.a=s.p.copy(); s.p=s.p+v+np.array([0,0,-11.])*dt*dt; a=s.anc(Q); s.p=a+uni(s.p-a)*.15
def pinta_todo(l,Q,ab,me,ca,brillo=0.0,arma=True):
	e=Q.get("est",1.0); pr=l.proy
	if abs(e-1)>1e-3:
		def nueva(v): v=v.copy(); v[:,2]=Q["pie"][2]+(v[:,2]-Q["pie"][2])*e; cx=Q["P"][0][0]; v[:,0]=cx+(v[:,0]-cx)/math.sqrt(e); return pr(v)
		l.proy=nueva
	v=piel(Q); l.malla(v,TRI,normales(v,TRI,SOL),uv=UV,tex=TEX,id=1)
	c=ab.v.reshape(-1,3); n=normales(c,ab.tri); l.malla(c,ab.tri,n,c=ab.c,id=3,dos=True,cd=ab.cd)
	u=np.linspace(0,1,me.n); perf=np.sin(np.pi*np.clip(u*.90+.10,0,1))**.55*(1-u**3*.2); perf[-1]=.02
	for k in range(me.k):
		t,i=tubo(me.v[k],me.w[k]*perf,6,.55,ref=(me.v[k][0]-Q["P"][ID["Head"]])); m=.5+.5*math.sin(k*2.4); cc=np.array([.80,.81,.88])*(.93+.07*m); gr=np.repeat(1-.16*u**2,6)[:,None]; l.malla(t,i,normales(t,i),c=cc*gr,id=10+(k%4==0))
	if not arma: return
	o,S=Q["o"],Q["S"]; w=lambda p:o+np.asarray(p,float)@S.T
	t,i=tubo(w([(x,0,0) for x in np.linspace(0,SH,9)]),[.0095]*9,8,ref=S[:,1]); l.malla(t,i,normales(t,i),c=np.array([.20,.145,.12]),id=20)
	for a,b,r,cc in((-.005,.05,.0125,(.50,.37,.17)),(1.05,1.22,.0165,(.50,.37,.17)),(.60,.74,.0115,(.30,.07,.09))): t,i=tubo(w([(a,0,0),(a+.001,0,0),(b-.001,0,0),(b,0,0)]),[r*.8,r,r,r*.8],8,ref=S[:,1]); l.malla(t,i,normales(t,i),c=np.array(cc),id=21)
	h=w(HV); hc=HC*(1-brillo)+np.array([1.,.22,.28])*brillo if brillo else HC; n=normales(h,HT); n=np.where((n[:,1]>0)[:,None],-n,n); l.malla(h,HT,n,c=hc,id=22)
	a=ca.anc(Q); d=uni(ca.p-a); b=a+d*.055; t,i=tubo([a,b],[.0025,.0025],5); l.malla(t,i,normales(t,i),c=np.array([.15,.12,.1]),id=23)
	t,i=tubo([b-d*x for x in CAMP[:,0]],CAMP[:,1],14,ref=(0,1,.01)); l.malla(t,i,normales(t,i),c=np.array([.62,.45,.20]),id=24,dos=True,cd=np.array([.16,.10,.06]))
# ------------------------------------------------------------------ claves
BASE=dict(cx=0.,cy=0.,cz=-.01,cad=(38,0,0),pec=(34,2,0),cab=(38,0,0),pd=(.06,-.05,0,0,45),pi=(-.06,.05,0,0,30),rod=.15,ang=100.,til=0.,rol=0.,gx=.14,gy=-.10,gz=-.10,mr=.55,ml=.25,dos=1.,inv=0.,li=(.02,.14,-.28),cod=0.,suelo=1.,vt=0.,est=1.)
def pose(b=None,**k): o=dict(b or BASE); o.update(k); return o
def _v(p): return np.concatenate([np.atleast_1d(np.asarray(p[k],float)) for k in BASE])
def _d(v):
	o={};i=0
	for k,x in BASE.items():
		n=np.size(x); o[k]=v[i:i+n] if np.ndim(x) else float(v[i]); i+=n
	return o
def curva(claves,ciclo=None):
	"""claves: [(t, pose)]. Interpolacion suave sin pasarse; las claves juntas dan golpe seco y las separadas, pausa."""
	from scipy.interpolate import PchipInterpolator,CubicSpline
	t=np.array([a for a,_ in claves]); v=np.array([_v(p) for _,p in claves])
	if ciclo: c=CubicSpline(np.r_[t,ciclo],np.vstack([v,v[:1]]),bc_type="periodic"); return lambda x:_d(c(x%ciclo))
	c=PchipInterpolator(t,v); return lambda x:_d(c(np.clip(x,t[0],t[-1])))
