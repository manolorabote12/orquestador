"""Sonido sintetizado de la escena: python sonido.py son.json salida.wav [lenta]"""
import sys,json,numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000; r=np.random.default_rng(4); n_=lambda d:int(d*SR)
def rui(d): return r.normal(0,1,n_(d))
def fil(x,a,b=None,o=2): return sosfilt(butter(o,[a,b] if b else a,"band" if b else "low",fs=SR,output="sos"),x)
def t_(d): return np.arange(n_(d))/SR
def barr(x,f0,f1,q=.5):
	"""banda que se desliza de f0 a f1"""
	o=np.zeros_like(x); k=12; L=len(x); f=np.geomspace(f0,f1,k)
	for i in range(k): w=np.clip(1-np.abs(np.arange(L)/L*(k-1)-i),0,1); o+=fil(x,f[i]*(1-q*.5),min(f[i]*(1+q),SR*.45))*w
	return o/(np.abs(o).max()+1e-9)
def tajo(f): d=.30/f**.3; t=t_(d); u=t/d; return (barr(rui(d),500,3800)*np.sin(np.pi*u**.7)**2.2*.75+barr(rui(d),180,700)*np.sin(np.pi*u**.6)**2*.6+np.sin(2*np.pi*(1800*t+900*t*t))*np.exp(-((u-.5)/.14)**2)*.05)*min(1.1,f)
def golpe(f):
	d=.55; t=t_(d); fase=2*np.pi*np.cumsum(46+150*np.exp(-t*38))/SR; x=np.sin(fase)*np.exp(-t*9)*1.1; x+=fil(rui(d),1800)*np.exp(-t*45)*1.0; x+=fil(rui(d),2500,9000)*np.exp(-t*85)*.45
	for q,a in((1740,.16),(2610,.12),(3985,.08)): x+=np.sin(2*np.pi*q*t)*np.exp(-t*24)*a
	return np.tanh(x*1.5*f)*.9
def cristal(f):
	d=1.5; x=np.zeros(n_(d)); t=t_(.22)
	for _ in range(int(50*f)+6):
		p=min(d-.25,r.exponential(.16*(.4+f))); q=r.uniform(1900,7800); i=n_(p); y=(np.sin(2*np.pi*q*t)+.5*np.sin(2*np.pi*q*1.53*t))*np.exp(-t*r.uniform(30,90))*r.uniform(.05,.3)*np.exp(-p*1.1); x[i:i+len(y)]+=y
	return x*.55+fil(rui(d),3000,9000)*np.exp(-t_(d)*20)*.35*f
def campana(f0,d,a):
	t=t_(d); x=np.zeros_like(t)
	for m,g,k in((.5,.55,.35),(1,1,.7),(1.19,.62,.9),(1.5,.35,1.3),(2,.55,1.5),(2.52,.28,2.2),(3.01,.22,3),(4.1,.14,4.5),(5.4,.08,6.5)): x+=g*np.exp(-t*k*(3.2/d)**.5)*(np.sin(2*np.pi*f0*m*t)+.6*np.sin(2*np.pi*f0*m*1.0035*t+1))
	return (x/4.5+fil(rui(d),2500,7000)*np.exp(-t*70)*.16)*a
def paso(f): d=.14; t=t_(d); return (fil(rui(d),900)*np.exp(-t*48)*1.5+np.sin(2*np.pi*88*t)*np.exp(-t*40)*.5+fil(rui(d),3000,7000)*np.exp(-t*95)*.14)*.5*f
def salto(f): d=.28; t=t_(d); u=t/d; return barr(rui(d),300,1100)*np.sin(np.pi*u**.6)**2*.32+np.pad(paso(1),(0,n_(d)))[:n_(d)]*.6
def caida(f): d=.4; t=t_(d); return np.tanh((np.sin(2*np.pi*np.cumsum(50+70*np.exp(-t*30))/SR)*np.exp(-t*13)+fil(rui(d),1200)*np.exp(-t*30))*1.0)*.75
def roce(f): d=.5; t=t_(d); return (barr(rui(d),2600,5200)*np.exp(-t*6)*.22+np.sin(2*np.pi*3100*t)*np.exp(-t*9)*.05)
GEN=dict(tajo=tajo,golpe=golpe,cristal=cristal,campana=lambda f:campana(146.8,5.5,1.15),campanita=lambda f:campana(880,1.6,f*.55),paso=paso,salto=salto,caida=caida,roce=roce)
def mezcla(ev,dur,lenta=False):
	N=n_(dur); seco=np.zeros((N+n_(6),2)); eco=np.zeros(N+n_(6)); ENV=dict(campana=.55,cristal=.35,golpe=.30,paso=.16,caida=.22,tajo=.20,campanita=.45,salto=.14,roce=.3)
	for t,n,f in ev:
		y=GEN[n](f)
		if lenta and n!="campana": k=.62; y=np.interp(np.arange(0,len(y),k),np.arange(len(y)),y)
		i=n_(max(0,t-(.10 if n=="tajo" else 0))); y=y[:max(0,len(seco)-i)]; p=r.uniform(-.12,.12); seco[i:i+len(y),0]+=y*(1-p); seco[i:i+len(y),1]+=y*(1+p); eco[i:i+len(y)]+=y*ENV[n]
	d=3.4; t=t_(d); out=seco
	for c in(0,1): ir=fil(r.normal(0,1,len(t)),5200)*np.exp(-t*2.0)*np.clip(t/.012,0,1); ir/=np.sqrt((ir**2).sum()); out[:,c]+=fftconvolve(eco,ir)[:len(eco)]*.85
	# ambiente: viento en la nave y una nota grave
	M=len(out); tt=np.arange(M)/SR; v=fil(r.normal(0,1,M),420)*(.55+.45*np.sin(tt*.9+1)); v/=np.abs(v).max(); dr=sum(np.sin(2*np.pi*q*tt+p)*a for q,a,p in((55,.5,0),(55.3,.4,1),(82.4,.28,2),(110.2,.16,0),(130.8,.10,1)))*(.75+.25*np.sin(tt*.5)); out+= (v*.055+dr*.045)[:,None]
	return out[:N]
if __name__=="__main__":
	J=json.load(open(sys.argv[1])); x=mezcla(J["son"],J["dur"],len(sys.argv)>3); n=n_(.25); x[:n]*=np.linspace(0,1,n)[:,None]; x[-n:]*=np.linspace(1,0,n)[:,None]; x=np.tanh(x*.95)/np.tanh(1.4); x=x/np.abs(x).max()*.93; wavfile.write(sys.argv[2],SR,(x*32767).astype(np.int16)); print("rms",np.sqrt((x**2).mean()).round(3))
