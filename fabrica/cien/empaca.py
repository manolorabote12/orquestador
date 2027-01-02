"""Hojas, fondos, iconos y sonidos para el proyecto de Godot: python empaca.py <proyecto>"""
import sys,json,cv2,numpy as np
from scipy.ndimage import label
G=sys.argv[1]; ART="/home/claude/cien/"
def hojas(ori,pre):
	D=json.load(open(ori+"/datos.json")); F=[(n,k,f) for n,d in D.items() for k,f in enumerate(d["fr"])]; im={f[0]:cv2.imread(ori+"/"+f[0],-1) for _,_,f in F}; o=sorted(F,key=lambda q:-im[q[2][0]].shape[0]); S=2048; pag=[];x=y=al=0;pag.append(np.zeros((S,S,4),np.uint8)); pos={}
	for n,k,f in o:
		i=im[f[0]]; h,w=i.shape[:2]
		if x+w+2>S: x=0;y+=al+2;al=0
		if y+h+2>S: pag.append(np.zeros((S,S,4),np.uint8)); x=y=al=0
		pag[-1][y:y+h,x:x+w]=i; pos[f[0]]=[len(pag)-1,x,y,w,h]; x+=w+2; al=max(al,h)
	for j,p in enumerate(pag):
		## el color se extiende bajo lo transparente para que no salgan bordes negros al reducir
		c=p[...,:3].copy(); m=(p[...,3]>0).astype(np.uint8); d=cv2.dilate(c,np.ones((5,5))); p[...,:3]=np.where(m[...,None]>0,c,d); u=max(np.where((p[...,3]>0).any(1))[0])+2; cv2.imwrite(f"{G}/arte/{pre}{j}.png",p[:min(S,(u+3)//4*4)])
	R={}
	for n,d in D.items(): R[n]=dict(fps=d["fps"],b=d["bucle"],f=[pos[f[0]]+[f[1],f[2]] for f in d["fr"]],e=d["estela"],r=d["raiz"])
	print(pre,len(pag),len(F)); return R
json.dump(hojas("/tmp/seg","seg"),open(G+"/arte/seg.json","w")); json.dump(hojas("/tmp/hue","hue"),open(G+"/arte/hue.json","w"))
# iconos: fuera el halo; solo queda lo que encierra el contorno negro
for n in("ataque","salto","marco","vida","vacia","alma"):
	a=cv2.imread(ART+f"numero_cien_jugable/i_{n}.png",-1); a=cv2.copyMakeBorder(a,6,6,6,6,cv2.BORDER_CONSTANT); b=a[...,:3].astype(float); osc=(b.max(-1)<62)&(a[...,3]>150); sat=(b.max(-1)-b.min(-1))
	halo=(a[...,3]<150)|(~osc&(b.max(-1)<215)&(sat>18)) if n!="alma" else (a[...,3]<235)|((b[...,2]<150)&(b[...,2]-b[...,1]<60)&(b.max(-1)>48))
	l,_=label(halo); bor=set(np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]]))-{0}; m=~np.isin(l,list(bor)); l2,k=label(m); tam=np.bincount(l2.ravel()); tam[0]=0; m=np.isin(l2,np.where(tam>400)[0])
	if n=="marco": h,w=m.shape; Y,X=np.mgrid[:h,:w]; m&=np.hypot(X-w/2,Y-h/2)>.258*w
	al=cv2.GaussianBlur(cv2.erode(m.astype(np.float32),np.ones((3,3))),(0,0),1.); o=np.dstack([a[...,:3],(al*255).astype(np.uint8)]); ys=np.where(m.any(1))[0];xs=np.where(m.any(0))[0]; o=o[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]; s=(300 if n=="marco" else 220)/max(o.shape[:2]); cv2.imwrite(f"{G}/arte/i_{n}.png",cv2.resize(o,None,fx=s,fy=s,interpolation=cv2.INTER_AREA))
a=cv2.imread(ART+"numero_cien_jugable/i_esquiva.png",-1); b=a[...,:3].astype(float); h,w=b.shape[:2]; r=np.clip((b[...,2]-1.9*np.maximum(b[...,0],b[...,1])-25)/50,0,1)*(a[...,3]/255); Y,X=np.mgrid[:h,:w]; r*=(X>.50*w)*(Y<.68*h)*(a[...,3]>200); o=np.dstack([np.clip(b*1.35+[8,8,30],0,255),r*255]).astype(np.uint8); ys=np.where((r>.5).sum(1)>2)[0];xs=np.where((r>.5).sum(0)>2)[0]; o=o[ys[0]:ys[-1]+1,xs[0]:xs[-1]+1]; s=230/max(o.shape[:2]); cv2.imwrite(G+"/arte/i_esquiva.png",cv2.resize(o,None,fx=s,fy=s,interpolation=cv2.INTER_AREA))
import escena as E
cv2.imwrite(G+"/arte/fondo.jpg",(np.clip(E.FON*.84,0,1)[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,93]); su=E.SU; cv2.imwrite(G+"/arte/suelo.png",(np.clip(su[:420,:,:3],0,1)[...,::-1]*255).astype(np.uint8))
# plataforma flotante: un trozo de la misma cornisa con la parte de abajo rota
w=int(1664*.92); p=su[:230,int(w*.262):int(w*.738)].copy(); h,w=p.shape[:2]; r=np.random.default_rng(7); base=100+26*np.sin(np.linspace(0,3.14,w))+np.interp(np.arange(w),np.linspace(0,w,26),r.uniform(-16,30,26)); iz=np.interp(np.arange(h),np.linspace(0,h,12),np.r_[0,0,r.uniform(2,16,10)+np.linspace(0,60,10)]); de=np.interp(np.arange(h),np.linspace(0,h,12),np.r_[0,0,r.uniform(2,16,10)+np.linspace(0,60,10)]); Y,X=np.mgrid[:h,:w]; m=(Y<base[None])&(X>iz[:,None])&(X<w-1-de[:,None]); g=m.astype(np.uint8); bo=(g-cv2.erode(g,np.ones((7,7))))*(Y>3); c=p[...,:3]*np.linspace(1.15,.7,h)[:,None,None]; c[bo>0]=(.02,.02,.03); al=cv2.GaussianBlur(m.astype(np.float32),(0,0),.8); cv2.imwrite(G+"/arte/plat.png",np.dstack([np.clip(c,0,1)[...,::-1]*255,al*255]).astype(np.uint8)[:150])
import sonido as S
from scipy.io import wavfile
from scipy.signal import fftconvolve
def guarda(n,x,eco=.25,largo=1.6):
	t=S.t_(largo); ir=S.fil(S.r.normal(0,1,len(t)),5200)*np.exp(-t*3.2); ir/=np.sqrt((ir**2).sum()); y=np.pad(x,(0,len(t)-1)); y=y+fftconvolve(x,ir)*eco; y=y/np.abs(y).max()*.9; k=np.where(np.abs(y)>.002)[0][-1]; y=y[:k]; y[-800:]*=np.linspace(1,0,min(800,len(y))); wavfile.write(f"{G}/son/{n}.wav",S.SR//2,(y[::2]*32767).astype(np.int16))
for i,f in enumerate((.85,1.,1.3)): guarda(f"tajo{i}",S.tajo(f),.18); guarda(f"golpe{i}",S.golpe(f),.25)
guarda("cristal0",S.cristal(.4),.3); guarda("cristal1",S.cristal(1.),.35); guarda("campana",S.campana(146.8,5.5,1.),.4,2.6); guarda("campanita",S.campana(880,1.4,1.),.4); guarda("salto",S.salto(1),.12); guarda("caida",S.caida(1),.2)
for i in range(3): guarda(f"paso{i}",S.paso(1),.12,.6)
def garra(f): d=.26; t=S.t_(d); u=t/d; return (S.barr(S.rui(d),900,4800)*np.sin(np.pi*u**.6)**2+S.fil(S.rui(d),3500,9000)*np.exp(-((u-.45)/.1)**2)*.4)*f
guarda("garra",garra(1.),.2)
def aviso(): d=.7; t=S.t_(d); return (np.sin(2*np.pi*(620+40*np.sin(t*38))*t)*.3+np.sin(2*np.pi*933*t)*.25+np.sin(2*np.pi*1480*t)*.14)*np.exp(-t*6)*np.clip(t/.01,0,1)+S.fil(S.rui(d),300,900)*np.exp(-t*7)*.5
guarda("aviso",aviso(),.35)
def herida(): d=.5; t=S.t_(d); return np.tanh((np.sin(2*np.pi*np.cumsum(140*np.exp(-t*9)+44)/S.SR)*np.exp(-t*8)+S.fil(S.rui(d),1500)*np.exp(-t*26)*1.2)*1.4)
guarda("herida",herida(),.3)
d=24.; M=S.n_(d); tt=np.arange(M)/S.SR; f0=1/d; q=lambda f:round(f*d)/d; v=np.fft.irfft(np.fft.rfft(S.r.normal(0,1,M))*(1/(1+(np.fft.rfftfreq(M,1/S.SR)/260)**4)),M); v/=np.abs(v).max(); x=v*(.5+.3*np.sin(2*np.pi*3*f0*tt))*.5
for f,a,l in((55,.30,2),(82.4,.18,3),(110,.10,5),(130.8,.09,1),(164.8,.05,4),(220,.03,7)): x+=np.sin(2*np.pi*q(f)*tt)*a*(.6+.4*np.sin(2*np.pi*l*f0*tt+f))
x/=np.abs(x).max(); wavfile.write(G+"/son/ambiente.wav",S.SR//2,(x[::2]*.8*32767).astype(np.int16))
