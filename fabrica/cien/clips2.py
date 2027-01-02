"""Clips del juego: los del video mas esquiva, tajo aereo, dano, muerte y recuperaciones. Todos en el sitio; la raiz va aparte."""
from clips import *
from clips import salto as _s, combo as _c
from segadora import _v,_d
def lin(a,b,u): return _d(_v(a)*(1-u)+_v(b)*u)
def suave(u): u=np.clip(u,0,1); return u*u*(3-2*u)
CC,CR=_c()[0],_c()[1]
AIRE=pose(cad=(36,6,0),pec=(34,8,0),cab=(34,12,0),suelo=0,ang=142,til=8,gx=.0,gy=-.10,gz=.05,mr=.58,dos=0,li=(.0,.21,.02),rod=.1,pd=(.13,-.05,.10,12,15),pi=(-.15,.05,.14,46,25))
def golpe1(): return (lambda t:CC(min(t,.52))),(lambda t:(0,0)),.50
def golpe2(): return (lambda t:CC(min(t+.50,.74))),(lambda t:(0,0)),.24
def golpe3(): return (lambda t:CC(t+.74)),(lambda t:(CR(t+.74)[0]-CR(.74)[0],CR(t+.74)[1])),1.70
def vuelta(t0):
	a=CC(t0)
	def c(t): u=suave(t/.30); p=lin(a,REPOSO,u); p["cz"]-=.035*math.sin(math.pi*u); return p
	return c,(lambda t:(0,0)),.30
def esquiva():
	b=pose(cx=.02,cz=-.235,cad=(14,44,0),pec=(4,60,0),cab=(26,26,0),pd=(.24,-.05,.03,-6,5),pi=(-.36,.05,.07,66,10),rod=.05,ang=176,til=10,rol=180,gx=-.16,gy=-.12,gz=-.10,mr=.66,dos=0,li=(.20,.16,-.20),suelo=0,est=.97)
	k=[(0,pose(b,cz=-.10,cad=(24,24,0),pec=(20,32,0),pd=(.16,-.05,0,0,8),pi=(-.22,.05,.01,40,10),ang=168)),(.05,b),(.20,pose(b,cz=-.215,pd=(.27,-.05,.02,-10,5))),(.28,pose(b,cz=-.17,cad=(26,24,0),pec=(18,28,0),cab=(28,10,0),pd=(.20,-.06,0,0,10),pi=(-.16,.06,0,24,30),ang=160,suelo=1,est=1.)),(.40,REPOSO)]
	return curva(k),(lambda t:(1.55*(1-math.exp(-t*9)),0)),.40
def aereo():
	a=dict(dos=1,suelo=0)
	p=pose(**a,cad=(20,-10,0),pec=(2,-18,0),cab=(34,6,0),pd=(.16,-.05,.22,10,10),pi=(-.10,.05,.20,58,20),ang=160,til=-6,rol=180,gx=.0,gy=-.10,gz=.16,mr=.60,ml=.24)
	g=pose(**a,cx=.03,cad=(48,22,0),pec=(66,40,0),cab=(36,22,0),pd=(.20,-.05,.20,20,8),pi=(-.22,.05,.16,64,25),ang=-40,til=-10,rol=180,gx=.16,gy=-.06,gz=-.10,mr=.54,ml=.20)
	k=[(0,AIRE),(.07,p),(.10,pose(p,ang=163)),(.15,pose(g,ang=50,pec=(20,8,0),cad=(32,4,0),gz=.08)),(.185,g),(.30,pose(g,ang=-62,gz=-.13,til=-24)),(.44,AIRE)]
	return curva(k),(lambda t:(0,0)),.44
def dano():
	h=pose(cx=-.10,cz=-.06,cad=(30,-16,0),pec=(16,-34,6),cab=(10,-44,0),pd=(.10,-.06,.05,-24,20),pi=(-.17,.06,0,0,40),ang=118,til=20,rol=0,gx=.16,gy=-.10,gz=-.02,mr=.52,dos=0,li=(.20,.20,.08),suelo=0,est=1.02)
	k=[(0,pose(REPOSO)),(.045,h),(.13,pose(h,cx=-.13,cz=-.09)),(.24,pose(h,cx=-.08,cz=-.11,cad=(34,14,0),pec=(26,22,0),cab=(24,22,0),pd=(.10,-.06,0,0,20),li=(.12,.16,-.25),ang=132,suelo=1)),(.38,REPOSO)]
	return curva(k),(lambda t:(0,0)),.38
def muerte():
	r=dict(dos=0,rol=0)
	a=pose(**r,cx=-.10,cz=-.05,cad=(30,-14,0),pec=(18,-32,0),cab=(12,-46,0),pd=(.10,-.06,.03,-20,20),pi=(-.17,.06,0,0,40),ang=112,til=14,gx=.17,gy=-.10,gz=.0,mr=.52,li=(.20,.20,.10),suelo=0)
	b=pose(**r,cx=.0,cz=-.245,cad=(40,12,0),pec=(34,26,0),cab=(32,30,0),pd=(.16,-.07,0,0,20),pi=(-.20,.06,.02,60,30),ang=92,til=2,gx=.25,gy=-.10,gz=.04,mr=.44,li=(.06,.15,-.30),suelo=1)
	c=pose(b,cz=-.285,pec=(36,38,0),cab=(36,52,0),gz=.06,pi=(-.22,.06,.02,72,30))
	k=[(0,REPOSO),(.05,a),(.20,pose(a,cx=-.13)),(.48,b),(.60,pose(b,cz=-.262)),(1.0,c),(1.5,pose(c,cz=-.292,cab=(36,58,0),pec=(36,42,0)))]
	return curva(k),(lambda t:(0,0)),1.5
SU=_s()
def sube(): return (lambda t:SU[0](t+.20)),(lambda t:(0,.0)),.36
def baja(): return (lambda t:SU[0](.20+.42+t*1.0)),(lambda t:(0,0)),.40
def cae(): return (lambda t:SU[0](.20+2*2.75/6.6+t)),(lambda t:(0,0)),.36
RE,CA=CLIPS["reposo"](),CLIPS["carrera"]()
# nombre: (curva, raiz, duracion, bucle, fps, velocidad para la fisica (vx,vz), pose previa)
LISTA=dict(reposo=(RE[0],RE[1],2.7,1,15,0,0,None),carrera=(CA[0],CA[1],CIC,1,30,None,0,None),sube=(*sube(),0,30,.9,2.2,None),baja=(*baja(),0,30,.9,-2.0,None),cae=(*cae(),0,30,.4,0,None),
 golpe1=(*golpe1(),0,30,0,0,None),golpe2=(*golpe2(),0,30,0,0,"golpe1"),golpe3=(*golpe3(),0,30,None,None,"golpe2"),vuelta1=(*vuelta(.50),0,30,0,0,"golpe1"),vuelta2=(*vuelta(.74),0,30,0,0,"golpe2"),
 esquiva=(*esquiva(),0,30,None,0,None),aereo=(*aereo(),0,30,.6,-.3,None),dano=(*dano(),0,30,-.8,0,None),muerte=(*muerte(),0,20,0,0,None))
