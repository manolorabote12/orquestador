"""Hojas de la Segadora para el juego: python hornea.py <salida> [clip,clip] -> <clip>_NNN.png recortados y datos.json"""
import sys,json,os
from clips2 import *
from escena_rec import final_rec
E=330.
VT=dict(golpe1=(.22,.36),golpe2=(.07,.20),golpe3=(.24,.85),aereo=(.12,.25))
def hornea(sal,cuales=None,ver=False):
	os.makedirs(sal,exist_ok=True); dat={}; tiras=[]
	for n,(c,rz,dur,buc,fps,vx,vz,prev) in LISTA.items():
		if cuales and n not in cuales: continue
		N=max(2,round(dur*fps)) if buc else int(round(dur*fps))+1; sf=lambda t:(0,0)
		# la tela necesita viento de la velocidad del juego: se suma a la raiz solo para la fisica
		def R(t):
			a=rz(t); x=a[0]+(vx or 0)*t if vx is not None else a[0]; z=a[1]+(vz or 0)*t if vz is not None else a[1]; return x,z
		if prev: pc,pr,pd_=LISTA[prev][0],LISTA[prev][1],LISTA[prev][2]; A=Actriz(pc(0),(0,0)); m=int(pd_*60)
		else: pc,pr,pd_=None,None,0; A=Actriz(c(0),R(0)); m=70
		for k in range(m):
			if prev: A.avanza(lambda u:(pc(min(pd_,(k+u)/60)),(0,0)),1/60,4)
			elif buc: A.avanza(lambda u:(c((k+u)/60),R((k+u)/60)),1/60,4)
			else: A.avanza(lambda u:(c(0),(R(0)[0]-(vx or 0)*(m-k-u)/60,(vz or 0)*-(m-k-u)/60*1.0)),1/60,4)
		of=m/60 if buc else 0
		if buc: of=math.ceil(of/dur)*dur; [A.avanza(lambda u:(c(m/60+(k+u)*(of-m/60)/20),R(m/60+(k+u)*(of-m/60)/20)),(of-m/60)/20,8) for k in range(20)] if of>m/60+1e-6 else 0
		fr=[]; tr=[]
		for k in range(N):
			if k or buc:
				r=A.avanza(lambda u:(c(of+(k-1+u)/fps),R(of+(k-1+u)/fps)),1/fps,8)
				if n.startswith("golpe") or n=="aereo":
					for i,(o,S) in enumerate(r): t=(k-1+(i+1)/8)/fps; x,z=R(t); tip=o+S@np.array([FILO[-1][0],0,FILO[-1][1]]); me=o+S@np.array([.55,0,0]); tr.append([round(t,4)]+[round(float(v),4) for v in(tip[0]-x,tip[2]-z,me[0]-x,me[2]-z)])
			x,z=R(of+k/fps); W_,H_=900,960; l=Lienzo(W_,H_,E,x,z-.85); br=0
			if tr and len(tr)>8: v=math.hypot(tr[-1][1]-tr[-5][1],tr[-1][2]-tr[-5][2])/(tr[-1][0]-tr[-5][0]); br=.40 if v>7 and VT[n][0]<=k/fps<=VT[n][1] else 0
			A.dibuja(l,brillo=br)
			sue=n not in("sube","baja","aereo","esquiva") and not(n=="golpe3" and .21<k/fps<.76)
			if sue: l.i.reshape(l.H,l.W)[int((H_-.85*E+6)*2):]=0
			im=final_rec(l); a=im[...,3]>.004; ys=np.where(a.any(1))[0]; xs=np.where(a.any(0))[0]; y0,y1,x0,x1=ys[0],ys[-1]+1,xs[0],xs[-1]+1; q=im[y0:y1,x0:x1]; al=np.maximum(q[...,3:],1e-4); o=np.dstack([np.clip(q[...,:3]/al,0,1)[...,::-1],q[...,3]]); fn=f"{n}_{k:03d}.png"; cv2.imwrite(f"{sal}/{fn}",(o*255+.5).astype(np.uint8)); fr.append([fn,int(x0-W_/2),int(y0-(H_-E*.85))]) 
			if ver and k%ver==0: b=np.full((H_,W_,3),.42,np.float32); b[H_-280:]=.33; sobre(b,im); tiras.append(cv2.resize(b,(410,380),interpolation=cv2.INTER_AREA))
		rai=[[round(float(v),4) for v in rz(k/fps)] for k in range(N)] if n in("golpe3","esquiva") else None; dat[n]=dict(fps=fps,bucle=bool(buc),n=N,fr=fr,estela=tr,raiz=rai); print(n,N,flush=True)
	json.dump(dat,open(f"{sal}/datos.json","w"))
	if ver:
		while len(tiras)%8: tiras.append(tiras[0]*0)
		cv2.imwrite("/tmp/hornea.png",(np.vstack([np.hstack(tiras[i:i+8]) for i in range(0,len(tiras),8)])[...,::-1]*255).astype(np.uint8))
if __name__=="__main__": hornea(sys.argv[1],sys.argv[2].split(",") if len(sys.argv)>2 and sys.argv[2] else None,int(sys.argv[3]) if len(sys.argv)>3 else 0)
