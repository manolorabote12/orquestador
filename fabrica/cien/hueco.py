"""El Hueco, soldado de porcelana: mismo sistema que la Segadora, con las manos libres y una capa rota."""
import sys,json,os,math,numpy as np
import segadora as S
from segadora import uni,uni_,Rx,Ry,Rz,g2,orien,eje,mezcla,marco,minrot,dos,tubo,choca,Hilos,NOM,PAD,ID
from dibujo import *
from escena_rec import final_rec
from scipy.interpolate import PchipInterpolator,CubicSpline
D=np.load("/home/claude/mod/cien_hueco.npz"); V=D["v"].copy(); TRI=D["tri"]; UV=D["uv"]; W=D["W"].astype(float).copy(); J={k[2:]:D[k].astype(float) for k in D.files if k.startswith("J_")}
for a in("Arm","ForeArm","Hand","Dedos","Shoulder","UpLeg","Leg","Foot","ToeBase","Punta"): l,r=J["Left"+a],J["Right"+a]; m=(l+r*[-1,1,1])/2; J["Left"+a],J["Right"+a]=m,m*[-1,1,1]
_,SOL=np.unique(np.round(V,4),axis=0,return_inverse=True); SOL=SOL.ravel(); TEX=np.clip(D["tex"],0,1)
mx=TEX.max(-1,keepdims=True); osc=np.clip((.24-mx)/.14,0,1); g=TEX.mean(-1,keepdims=True); rojo=np.clip((TEX[...,:1]-1.9*TEX[...,1:2]-.03)*9,0,1); TEX=TEX*(1-osc)+np.clip(np.array([.12,.12,.145])+(g-.06)*.8,.06,1)*osc; TEX=TEX*(1-rojo)+np.array([.95,.10,.16])*rojo
cafe=(np.clip((TEX[...,:1]-TEX[...,2:])*9,0,1)*np.clip((.42-TEX.max(-1,keepdims=True))*8,0,1))*(1-rojo); TEX=TEX*(1-cafe*.85)+(TEX.mean(-1,keepdims=True)*np.array([.86,.87,1.0]))*cafe*.85
TEX=np.ascontiguousarray(np.clip(TEX*1.06,0,1),np.float32)
LEN={n:np.linalg.norm(J[b]-J[a]) for n,a,b in(("m","LeftUpLeg","LeftLeg"),("p","LeftLeg","LeftFoot"),("b","LeftArm","LeftForeArm"),("a","LeftForeArm","LeftHand"))}; JO=np.array([J[n] for n in NOM])
B=dict(cx=0.,cy=0.,cz=-.085,cad=(34,20,0),pec=(28,40,0),cab=(32,8,0),pd=(.13,-.07,0,0,22),pi=(-.15,.07,0,4,40),rod=.28,md=(.20,-.15,-.27),mi=(.17,.17,-.28),gd=(20.,0.),gi=(20.,0.),cod=.0,suelo=1.,vt=0.,est=1.)
def pose(b=None,**k): o=dict(b or B); o.update(k); return o
def _v(p): return np.concatenate([np.atleast_1d(np.asarray(p[k],float)) for k in B])
def _d(v):
	o={};i=0
	for k,x in B.items(): n=np.size(x); o[k]=v[i:i+n] if np.ndim(x) else float(v[i]); i+=n
	return o
def curva(k,ciclo=None):
	t=np.array([a for a,_ in k]); v=np.array([_v(p) for _,p in k])
	if ciclo: c=CubicSpline(np.r_[t,ciclo],np.vstack([v,v[:1]]),bc_type="periodic"); return lambda x:_d(c(x%ciclo))
	c=PchipInterpolator(t,v); return lambda x:_d(c(np.clip(x,t[0],t[-1])))
def resolver(p,raiz):
	G=np.zeros((22,3,3)); P=np.zeros((22,3)); R=np.array([raiz[0],0,raiz[1]]); H,T,K=(orien(*p[k]) for k in("cad","pec","cab")); pies={}
	for L in("Right","Left"):
		x,y,z,pt,yw=p["pd" if L=="Right" else "pi"]; F=Ry(g2(pt))@Rz(g2(90-yw)); r=J[L+"Foot"]; oy=-.085 if pt>0 else .03; piv=np.array([r[0],r[1]+oy,0.]); pies[L]=(R+np.array([x,y,z])+Rz(g2(90-yw))@np.array([0,oy,0])+F@(r-piv),F)
	h=R+np.array([p["cx"],p["cy"],J["Hips"][2]+p["cz"]])
	for _ in range(3):
		f=max(np.linalg.norm(pies[L][0]-(h+H@(J[L+"UpLeg"]-J["Hips"])))-(LEN["m"]+LEN["p"])*.997 for L in pies)
		if f>0 and p["suelo"]>.5: h=h-np.array([0,0,f*1.02])
	G[0]=H;P[0]=h
	def pon(n,g): b=ID[n]; a=PAD[b]; P[b]=P[a]+G[a]@(J[n]-J[NOM[a]]); G[b]=g
	pon("LowerBack",mezcla(H,T,.25)); pon("Spine",mezcla(H,T,.6)); pon("Spine1",T); pon("Neck",mezcla(T,K,.45)); pon("Head",K); p0=np.array([0,-1,0])
	for L in("Right","Left"):
		b=ID[L+"UpLeg"]; P[b]=h+H@(J[L+"UpLeg"]-J["Hips"]); f0,F=pies[L]; pol=uni(H@p0+(F@p0)*.8+np.array([0,(-1 if L=="Right" else 1)*p["rod"],.25])); m,e,pp=dos(P[b],f0,LEN["m"],LEN["p"],pol)
		G[b]=marco(m-P[b],pp)@marco(J[L+"Leg"]-J[L+"UpLeg"],p0).T; c=ID[L+"Leg"]; P[c]=m; G[c]=marco(e-m,pp)@marco(J[L+"Foot"]-J[L+"Leg"],p0).T; d=ID[L+"Foot"]; P[d]=e; G[d]=F; t=ID[L+"ToeBase"]; P[t]=e+F@(J[L+"ToeBase"]-J[L+"Foot"]); G[t]=Ry(g2(-min(max(p["pd" if L=="Right" else "pi"][3],0),38)*.8))@F
	c=P[ID["Spine1"]]+T@np.array([0,0,.05]); man={}
	for L in("Right","Left"):
		n=L+"Shoulder"; pon(n,T); ob=c+np.array(p["md" if L=="Right" else "mi"]); r0=T@(J[L+"Arm"]-J[n]); q=uni(ob-P[ID[n]]); G[ID[n]]=eje(np.cross(r0,q),min(.42,.34*np.linalg.norm(np.cross(uni(r0),q))))@T; b=ID[L+"Arm"]; P[b]=P[ID[n]]+G[ID[n]]@(J[L+"Arm"]-J[n])
		m,e,pp=dos(P[b],ob,LEN["b"],LEN["a"],np.array([-.6,(-.5 if L=="Right" else .5),-.5+p["cod"]])); q0=np.array([0,1,0]); G[b]=marco(m-P[b],pp)@marco(J[L+"ForeArm"]-J[L+"Arm"],q0).T; b2=ID[L+"ForeArm"]; P[b2]=m; G[b2]=marco(e-m,pp)@marco(J[L+"Hand"]-J[L+"ForeArm"],q0).T
		b3=ID[L+"Hand"]; P[b3]=e; fl,gi=p["gd" if L=="Right" else "gi"]; ax=uni(np.cross(e-m,pp)); G[b3]=eje(ax,-g2(fl))@eje(e-m,g2(gi))@G[b2]; man[L]=P[b3]+G[b3]@(J[L+"Dedos"]-J[L+"Hand"])
	if abs(p["vt"])>1e-3: X=Ry(g2(p["vt"])); pv=P[0].copy(); G=np.einsum("ij,bjk->bik",X,G); P=(P-pv)@X.T+pv; man={k:X@(v-pv)+pv for k,v in man.items()}
	return dict(G=G,P=P,est=p["est"],pie=R.copy(),man=man)
def piel(Q): vb=np.einsum("bij,vbj->vbi",Q["G"],V[:,None]-JO[None])+Q["P"][None]; return (vb*W[...,None]).sum(1)
class Capa:
	"""Jirones: capa en la espalda (hueso Spine1) o faldon (Hips)."""
	def __init__(s,hue,z,ax,ay,cy,a0,M,largo,pat,col,cd,gr=1.3):
		s.hu=hue; F=11; s.F=F; s.M=M; th=np.linspace(-a0,a0,M); s.th=th; l=largo*np.array(pat)[np.arange(M)%len(pat)]; f=np.linspace(0,1,F); s.r=np.stack([np.stack([np.sin(th)*ax*(1+f[j]*gr*.45),cy+np.cos(th)*ay*(1+f[j]*gr),z-l*f[j]],1) for j in range(F)]); i=np.arange(F*M).reshape(F,M); s.tri=np.concatenate([np.stack([i[:-1,:-1],i[:-1,1:],i[1:,:-1]],-1).reshape(-1,3),np.stack([i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,3)])
		on=np.sin(th*8+1)[None]; c=np.tile(np.array(col),(F,M,1))*(1-.35*(f[:,None]**.5)*np.clip((on-.2)*5,0,1)+.2*(f[:,None]**.5)*np.clip((-on-.7)*6,0,1))[...,None]; s.c=c.reshape(-1,3); s.cd=np.array(cd); s.l=np.linalg.norm(s.r[1:]-s.r[:-1],axis=-1); s.t=0
	def fija(s,Q): b=ID[s.hu]; return (s.r-J[s.hu])@Q["G"][b].T+Q["P"][b]
	def reinicia(s,Q): o=s.fija(Q); s.h=Hilos(s.F-1,13.,6.5,.6); s.h.pon(uni_(o[1:]-o[:-1]).transpose(1,0,2),o[0]); s.v=o
	def paso(s,Q,dt,viento,caps):
		s.t+=dt; o=s.fija(Q); rep=uni_(o[1:]-o[:-1]).transpose(1,0,2); f=np.linspace(1,0,s.F-1)[None,:,None]; v0=np.linalg.norm(s.h.vel[:,0].mean(0)); u=np.linspace(0,1,s.F-1)[None]; on=np.sin(s.th[:,None]*3+u*4.5-s.t*(5+4*min(v0,3)))*u*(.5+1.7*min(v0,3)); fu=(o[-1]-o[-1].mean(0))*np.array([1,1,0]); d=s.h.paso(o[0],rep,.08+.6*f**1.8,np.array([0,0,-7.])+uni_(fu)[:,None],viento*.8,dt,1.9,on); v=np.zeros_like(o); v[0]=o[0]
		for j in range(s.F-1): v[j+1]=v[j]+d[:,j]*s.l[j][:,None]
		w=choca(v.copy(),caps); e=w-v; e[:,1:-1]=.5*e[:,1:-1]+.25*(e[:,:-2]+e[:,2:]); v=v+e; v[0]=o[0]; s.v=v
def caps(Q):
	P=Q["P"]; o=[(P[0],P[ID["Spine1"]],.085,.095)]
	for L in("Left","Right"): o+=[(P[ID[L+"UpLeg"]],P[ID[L+"Leg"]],.072,.052),(P[ID[L+"Leg"]],P[ID[L+"Foot"]],.052,.042)]
	return o
class Actor:
	def __init__(s,p,r): s.te=[Capa("Spine1",.775,.125,.085,.035,1.25,25,.56,[1,.8,.93,.7,.97,.86,.62],(.145,.145,.165),(.10,.10,.12)),Capa("Hips",.535,.100,.082,.005,2.75,31,.27,[1,.72,.9,.6,.95,.8],(.125,.125,.145),(.30,.035,.06))]; s.Q=resolver(p,r); [t.reinicia(s.Q) for t in s.te]; s.t=0
	def avanza(s,fp,dt,sub=8):
		o=[]
		for k in range(sub): p,r=fp((k+1)/sub); s.Q=resolver(p,r); s.t+=dt/sub; w=np.array([-.45,0,0])*(1+.5*math.sin(s.t*2.1)); c=caps(s.Q); [t.paso(s.Q,dt/sub,w,c) for t in s.te]; o.append({k:v.copy() for k,v in s.Q["man"].items()})
		return o
	def dibuja(s,l):
		Q=s.Q; e=Q["est"]; pr=l.proy
		if abs(e-1)>1e-3: l.proy=lambda v:pr(np.stack([Q["P"][0][0]+(v[:,0]-Q["P"][0][0])/math.sqrt(e),v[:,1],Q["pie"][2]+(v[:,2]-Q["pie"][2])*e],1))
		v=piel(Q); l.malla(v,TRI,normales(v,TRI,SOL),uv=UV,tex=TEX,id=1)
		for i,t in enumerate(s.te): c=t.v.reshape(-1,3); l.malla(c,t.tri,normales(c,t.tri),c=t.c,id=3+i,dos=True,cd=t.cd)
# ------------------------------------------------------------- clips
A0=B
def quieto():
	return curva([(0,A0),(.45,pose(cz=-.097,pec=(30,43,2),md=(.21,-.15,-.29),cab=(30,11,3))),(.95,pose(cz=-.088,pec=(26,40,0),mi=(.19,.17,-.30),cab=(36,7,-2))),(1.4,pose(cz=-.100,pec=(29,44,-1),md=(.19,-.15,-.28),mi=(.15,.17,-.27),cab=(33,12,1)))],1.9),(lambda t:(0,0)),1.9,1,15
VA=.95; CI=.86
def anda():
	def pie(f):
		T=np.array([0,.55,.70,.85,1.]); a=.20; b=a-VA*.55*CI; q=lambda v:float(PchipInterpolator(np.r_[T[-3:-1]-1,T,T[1:3]+1],np.r_[v[-3:-1],v,v[1:3]])(f%1)); return q(np.array([a,b,b+.10,.12,a])),max(0,q(np.array([0,0,.10,.08,0]))),q(np.array([-8,26,40,-4,-8.]))
	def c(t):
		f=t/CI%1; a=2*math.pi*f; x1,z1,g1=pie(f); x2,z2,g2_=pie(f+.5); return pose(cz=-.10+.016*math.cos(2*a+2.4),cad=(30+10*math.cos(a),20,3*math.sin(a)),pec=(26-13*math.cos(a),42+2*math.cos(2*a),-4*math.sin(a)),cab=(32,6,2*math.sin(a)),pd=(x1,-.07,z1,g1,18),pi=(x2,.07,z2,g2_,18),md=(.17-.10*math.cos(a),-.16,-.28),mi=(.17+.10*math.cos(a),.17,-.28),suelo=0)
	return c,(lambda t:(VA*t,0)),CI,1,24
def zarpazo():
	pr=pose(cx=-.09,cz=-.07,cad=(14,2,0),pec=(-22,-6,-4),cab=(36,10,0),pd=(.17,-.07,0,0,16),pi=(-.19,.07,0,0,50),md=(-.16,-.17,.24),mi=(.24,.15,-.05),gd=(-28,0),gi=(-10,0),cod=.5)
	g1=pose(cx=.13,cz=-.15,cad=(54,24,0),pec=(72,44,3),cab=(38,14,0),pd=(.32,-.07,0,0,8),pi=(-.22,.07,0,34,40),md=(.36,.02,-.20),mi=(-.10,.22,-.12),gd=(34,0))
	p2=pose(g1,cx=.14,cz=-.14,pec=(80,38,4),mi=(-.12,.24,.16),gi=(-28,0),md=(.28,.06,-.28))
	g2=pose(cx=.26,cz=-.13,cad=(26,22,0),pec=(-4,42,-3),cab=(30,12,0),pd=(.36,-.07,0,0,8),pi=(-.05,.07,0,30,30),mi=(.40,-.02,-.14),md=(.04,-.22,-.26),gi=(34,0))
	k=[(0,A0),(.20,pose(pr,cx=-.05,pec=(-4,8,-2),md=(.0,-.20,.10))),(.44,pr),(.50,pose(pr,cx=-.10,pec=(-25,-8,-4))),(.555,pose(g1,pec=(20,16,0),cad=(30,10,0),md=(.28,-.14,.20),cz=-.10,cx=.03)),(.60,g1),(.72,p2),(.80,pose(p2,pec=(83,38,4))),(.845,pose(g2,pec=(44,34,0),mi=(.30,.14,.16))),(.89,g2),(1.05,pose(g2,cz=-.15,mi=(.34,-.04,-.24))),(1.42,A0)]
	r=PchipInterpolator([0,.50,.60,.80,.90,1.42],[0,-.02,.24,.27,.50,.50]); k[-1]=(1.42,pose()); return curva(k),(lambda t:(float(r(min(t,1.42))),0)),1.42,0,30
def embiste():
	a=pose(cx=-.06,cz=-.24,cad=(30,44,0),pec=(24,66,0),cab=(32,-4,0),pd=(.16,-.08,0,0,18),pi=(-.22,.07,0,34,40),md=(-.16,-.18,-.14),mi=(-.16,.20,-.14),gd=(-20,0),gi=(-20,0),cod=.4,est=.96)
	v=pose(cx=.0,cz=-.02,cad=(30,48,0),pec=(28,62,0),cab=(32,8,0),pd=(-.14,-.06,.10,62,10),pi=(-.30,.06,.16,74,16),md=(.34,-.12,.02),mi=(.34,.13,.04),gd=(-12,0),gi=(-12,0),suelo=0,est=1.04)
	g=pose(cx=.10,cz=-.25,cad=(34,34,0),pec=(32,62,0),cab=(32,4,0),pd=(.22,-.08,0,0,12),pi=(-.22,.08,0,40,40),md=(.34,-.07,-.24),mi=(.33,.09,-.24),gd=(30,0),gi=(30,0),est=.93)
	k=[(0,A0),(.22,pose(a,cz=-.19)),(.52,a),(.57,pose(a,cz=-.255)),(.64,v),(.86,pose(v,md=(.30,-.13,.16),mi=(.30,.14,.18),gd=(-26,0),gi=(-26,0),pd=(.12,-.06,.14,10,10))),(.96,g),(1.20,pose(g,est=1.,cz=-.24)),(1.62,A0)]
	r=PchipInterpolator([0,.58,.64,.95,1.06,1.62],[0,0,.22,1.52,1.62,1.62]); z=PchipInterpolator([0,.58,.66,.80,.94,1.62],[0,0,.14,.24,.0,0]); return curva(k),(lambda t:(float(r(min(t,1.62))),float(z(min(t,1.62))))),1.62,0,30
def dano():
	h=pose(cx=-.11,cz=-.06,cad=(28,-10,0),pec=(12,-20,6),cab=(6,-34,8),pd=(.11,-.07,.04,-20,22),pi=(-.20,.07,0,0,44),md=(.14,-.24,.06),mi=(.20,.24,.02),gd=(-20,0),gi=(-20,0),suelo=0); return curva([(0,A0),(.045,h),(.14,pose(h,cx=-.13,cz=-.10)),(.42,A0)]),(lambda t:(0,0)),.42,0,24
def aire():
	h=pose(cx=0,cz=0,cad=(30,-30,0),pec=(20,-44,4),cab=(10,-60,4),pd=(.20,-.07,.20,-16,20),pi=(.02,.07,.26,30,30),md=(.16,-.26,.20),mi=(.20,.26,.16),gd=(-24,0),gi=(-24,0),suelo=0); return curva([(0,h),(.3,pose(h,pec=(24,-36,0),md=(.10,-.28,.26))),(.6,pose(h,cad=(30,-22,0),mi=(.14,.28,.24)))]),(lambda t:(0,0)),.6,0,15
LISTA=dict(quieto=quieto,anda=anda,zarpazo=zarpazo,embiste=embiste,dano=dano,aire=aire); E=330.*1.06
def hornea(sal,cuales=None,ver=0):
	os.makedirs(sal,exist_ok=True); dat={}; ti=[]
	for n,fu in LISTA.items():
		if cuales and n not in cuales: continue
		c,rz,dur,buc,fps=fu(); N=round(dur*fps) if buc else int(round(dur*fps))+1; A=Actor(c(0),rz(0)); of=math.ceil(1.2/dur)*dur if buc else 0; m=int(of*60) if buc else 60
		for k in range(m): A.avanza(lambda u:(c((k+u)*of/m),rz((k+u)*of/m)) if buc else (c(0),rz(0)),of/m if buc else 1/60,4)
		fr=[];tr=[]
		for k in range(N):
			if k or buc:
				r=A.avanza(lambda u:(c(of+(k-1+u)/fps),rz(of+(k-1+u)/fps)),1/fps)
				if n in("zarpazo","embiste"):
					for i,q in enumerate(r): t=(k-1+(i+1)/8)/fps; x,z=rz(t); tr.append([round(t,4)]+[round(float(v),4) for v in(q["Right"][0]-x,q["Right"][2]-z,q["Left"][0]-x,q["Left"][2]-z)])
			x,z=rz(of+k/fps); W_,H_=700,620; l=Lienzo(W_,H_,E,x,z-.3); A.dibuja(l)
			if n not in("aire",) and z<.01: l.i.reshape(l.H,l.W)[int((H_-.3*E+6)*2):]=0
			im=final_rec(l); a=im[...,3]>.004; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; q=im[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]; al=np.maximum(q[...,3:],1e-4); o=np.dstack([np.clip(q[...,:3]/al,0,1)[...,::-1],q[...,3]]); fn=f"h_{n}_{k:03d}.png"; cv2.imwrite(f"{sal}/{fn}",(o*255+.5).astype(np.uint8)); fr.append([fn,int(xs[0]-W_/2),int(ys[0]-(H_-E*.3))])
			if ver and k%ver==0: b=np.full((H_,W_,3),.42,np.float32); b[H_-int(.3*E):]=.33; sobre(b,im); ti.append(cv2.resize(b,(400,354),interpolation=cv2.INTER_AREA))
		dat["h_"+n]=dict(fps=fps,bucle=bool(buc),n=N,fr=fr,estela=tr,raiz=[[round(float(v),4) for v in rz(k/fps)] for k in range(N)] if n in("zarpazo","embiste") else None); print(n,N,flush=True)
	json.dump(dat,open(f"{sal}/datos.json","w"))
	if ver:
		while len(ti)%8: ti.append(ti[0]*0)
		cv2.imwrite("/tmp/hueco.png",(np.vstack([np.hstack(ti[i:i+8]) for i in range(0,len(ti),8)])[...,::-1]*255).astype(np.uint8))
if __name__=="__main__": hornea(sys.argv[1],sys.argv[2].split(",") if len(sys.argv)>2 and sys.argv[2] else None,int(sys.argv[3]) if len(sys.argv)>3 else 0)
