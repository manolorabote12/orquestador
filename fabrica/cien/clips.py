"""Animaciones de la Segadora hechas a mano con poses clave. Cada clip: (curva de pose, curva de raiz x/z, duracion, bucle)."""
from segadora import *
from scipy.interpolate import PchipInterpolator,CubicSpline
FPS=30
# ---- reposo: guadana al hombro, peso en la pierna de atras, respiracion
REPOSO=pose(cx=-.02,cz=-.022,cad=(42,-2,0),pec=(30,-4,0),cab=(26,4,0),pd=(.075,-.065,0,0,38),pi=(-.085,.055,0,0,62),rod=.2,ang=139,til=6,gx=.10,gy=-.07,gz=-.015,mr=.50,ml=.2,dos=0,li=(-.02,.15,-.33),cod=.1,rol=0)
def reposo():
	r=REPOSO; k=[(0,r),(.7,pose(r,cz=-.014,pec=(31,-6,0),gz=-.004,ang=137,cab=(28,2,0))),(1.35,pose(r,cz=-.020,pec=(32,-4,1),gz=-.010,ang=138,cab=(30,3,0))),(2.0,pose(r,cz=-.032,pec=(29,0,0),gz=-.024,ang=141,cab=(24,7,0),li=(-.025,.15,-.335)))]
	return curva(k,2.7),lambda t:(0,0),2.7,True
# ---- carrera
CIC=.56; VEL=2.75
def pie(f):
	"""Pie en la zancada, fase 0 = contacto."""
	T=np.array([0,.06,.38,.50,.64,.78,.91,1.0]); a=.27; b=a-VEL*.38*CIC
	X=np.array([a,a-VEL*.06*CIC,b,-.40,-.24,.10,.33,a]); Z=np.array([.0,0,0,.13,.235,.20,.075,0]); G=np.array([-14,0,46,78,62,18,-18,-14.])
	f=f%1; q=lambda v:float(CubicSpline(T,v,bc_type="periodic")(f)) if 0 else float(PchipInterpolator(np.r_[T[-3:-1]-1,T,T[1:3]+1],np.r_[v[-3:-1],v,v[1:3]])(f))
	return q(X),max(0,q(Z)),q(G)
def carrera():
	def c(t):
		f=(t/CIC)%1; a=2*math.pi*f; x1,z1,g1=pie(f); x2,z2,g2_=pie(f+.5); s=math.sin(a+.5); dosf=math.cos(2*a-1.1)
		return pose(cx=.0,cz=-.055+.030*-math.cos(2*a-.75),cad=(20+13*math.cos(a),17,3*s),pec=(24-17*math.cos(a),25+2.5*dosf,-3*s),cab=(24-4*math.cos(a),9-1.5*dosf,0),pd=(x1,-.035,z1,g1,8),pi=(x2,.035,z2,g2_,8),rod=.02,ang=193+5*math.sin(2*a+.4),til=16,rol=180,gx=-.17-.02*math.cos(a),gy=-.13,gz=-.25+.012*dosf,mr=.62,ml=.2,dos=0,li=(.10-.24*math.cos(a+math.pi) if 0 else .05+.20*math.cos(a),.12,-.20+.07*math.cos(a)),cod=.35,suelo=0)
	return c,lambda t:(VEL*t,0),CIC,True
# ---- salto
def salto():
	r=pose(REPOSO,dos=0); n=pose(cad=(30,10,0),pec=(25,14,0),cab=(30,-4,0),suelo=0,ang=165,til=8,gx=-.04,gy=-.10,gz=-.05,mr=.58,dos=0,li=(.0,.16,-.22),rod=.1)
	T0,V0,g=.20,2.75,6.6; vuelo=2*V0/g; fin=T0+vuelo
	k=[(0,r),(.13,pose(n,cz=-.155,cad=(28,24,0),pec=(18,34,0),cab=(26,10,0),pd=(.09,-.06,0,0,20),pi=(-.10,.06,0,0,40),ang=163,til=38,gz=-.10,gx=-.09,li=(-.16,.14,-.25),suelo=1,est=.93)),
	(.20,pose(n,cz=.01,cad=(34,6,0),pec=(32,-4,0),cab=(34,-16,0),pd=(-.02,-.05,0,58,10),pi=(-.10,.05,0,60,20),ang=168,gz=.0,li=(.14,.14,.08),est=1.06)),
	(.34,pose(n,cz=.01,cad=(34,4,0),pec=(34,-4,0),cab=(34,-12,0),pd=(.16,-.05,.25,30,10),pi=(-.17,.05,-.02,72,15),ang=158,li=(.13,.17,.05),est=1.05)),
	(.20+vuelo*.5,pose(n,cz=0,cad=(40,12,0),pec=(38,16,0),cab=(38,4,0),pd=(.17,-.05,.27,18,10),pi=(-.15,.05,.22,62,15),ang=150,gz=.04,li=(.04,.22,-.05),est=1.0)),
	(.20+vuelo*.80,pose(n,cz=0,cad=(36,6,0),pec=(34,8,0),cab=(34,16,0),pd=(.11,-.05,.07,8,15),pi=(-.15,.05,.12,42,25),ang=136,gz=.09,gx=.02,li=(-.02,.22,.06),est=1.03)),
	(fin,pose(n,cz=-.02,cad=(34,8,0),pec=(30,14,0),cab=(32,14,0),pd=(.10,-.06,0,0,20),pi=(-.13,.06,.01,10,30),ang=140,gz=.06,li=(.04,.2,.0),est=1.02,suelo=0)),
	(fin+.07,pose(n,cz=-.20,cad=(36,26,0),pec=(28,38,0),cab=(30,8,0),pd=(.11,-.07,0,0,20),pi=(-.15,.07,0,14,40),ang=160,til=36,gz=-.10,gx=-.04,li=(.20,.16,-.32),suelo=1,est=.91)),
	(fin+.17,pose(n,cz=-.17,cad=(37,22,0),pec=(28,32,0),cab=(30,8,0),pd=(.11,-.07,0,0,20),pi=(-.15,.07,0,8,42),ang=158,til=32,gz=-.10,gx=-.02,li=(.16,.16,-.32),suelo=1,est=.97)),
	(fin+.48,r)]
	def raiz(t): u=np.clip(t-T0,0,vuelo); return (1.25*u,max(0,V0*u-.5*g*u*u))
	return curva(k),raiz,fin+.5,False
# ---- combo de tres golpes
def combo():
	r=REPOSO; d=dict(dos=1,suelo=1)
	prep1=pose(**d,cx=-.10,cz=-.085,cad=(12,-4,0),pec=(-22,-12,0),cab=(34,4,0),pd=(.13,-.06,0,0,15),pi=(-.20,.06,0,0,62),ang=158,til=-8,rol=180,gx=-.06,gy=-.10,gz=.115,mr=.60,ml=.22)
	gol1=pose(**d,cx=.16,cz=-.125,cad=(58,14,0),pec=(74,32,0),cab=(36,8,0),pd=(.36,-.06,0,0,8),pi=(-.23,.06,0,34,40),ang=-14,til=-46,rol=180,gx=.17,gy=-.06,gz=-.09,mr=.56,ml=.20)
	rem1=pose(gol1,cx=.175,cz=-.14,pec=(82,36,0),ang=-27,til=-66,gz=-.12,gx=.15)
	pre2=pose(rem1,cx=.11,cz=-.175,cad=(66,16,0),pec=(92,36,0),cab=(34,0,0),ang=-34,til=-44,rol=0,gx=.08,gz=-.13,pi=(-.23,.06,0,22,40))
	gol2=pose(**d,cx=.20,cz=-.012,cad=(20,-6,0),pec=(-4,-16,0),cab=(32,-10,0),pd=(.36,-.06,0,0,8),pi=(.02,.06,0,44,20),ang=112,til=-8,rol=0,gx=.10,gy=-.10,gz=.15,mr=.56,ml=.22,est=1.04)
	rem2=pose(gol2,cz=.0,cad=(16,-10,0),pec=(-16,-22,0),ang=146,gx=.02,gz=.15,est=1.02)
	car3=pose(**d,cx=.20,cz=-.17,cad=(24,20,0),pec=(4,26,0),cab=(32,-2,0),pd=(.36,-.06,0,0,8),pi=(.06,.06,0,20,30),ang=196,til=-10,rol=180,gx=-.06,gy=-.10,gz=-.05,mr=.60,ml=.22,est=.94)
	a=dict(dos=1,suelo=0)
	sal3=pose(**a,cx=.24,cz=.02,cad=(30,-6,0),pec=(20,-12,0),cab=(32,-14,0),pd=(.20,-.05,.02,62,10),pi=(.16,.05,.12,40,20),ang=150,til=-6,rol=180,gx=.04,gy=-.10,gz=.13,mr=.58,ml=.22,est=1.07)
	bola=pose(**a,cx=.24,cz=.02,cad=(28,34,0),pec=(22,48,0),cab=(28,44,0),pd=(.42,-.05,.30,18,10),pi=(.34,.05,.24,40,15),ang=120,til=-4,rol=180,gx=.12,gy=-.09,gz=.05,mr=.56,ml=.24)
	cae=pose(**a,cx=.24,cz=.02,cad=(22,-14,0),pec=(6,-22,0),cab=(34,8,0),pd=(.38,-.05,.17,-8,10),pi=(.02,.05,.24,58,25),ang=150,til=-6,rol=180,gx=.02,gy=-.10,gz=.17,mr=.60,ml=.24,est=1.04)
	gol3=pose(**d,cx=.28,cz=-.20,cad=(56,26,0),pec=(70,46,0),cab=(36,16,0),pd=(.50,-.06,0,0,6),pi=(-.16,.07,0,42,40),ang=-30,til=6,rol=180,gx=.17,gy=-.05,gz=-.13,mr=.50,ml=.20,est=.92)
	qui3=pose(gol3,cz=-.19,est=1.0,cab=(36,4,0),ang=-28)
	sac3=pose(**d,cx=.20,cz=-.13,cad=(46,12,0),pec=(44,18,0),cab=(34,6,0),pd=(.44,-.06,0,0,12),pi=(-.06,.06,0,16,40),ang=30,til=8,rol=160,gx=.16,gy=-.08,gz=-.06,mr=.54,ml=.22)
	D=.24; fin=pose(REPOSO); fin["cx"]+=D; 
	for p_ in("pd","pi"): q=list(fin[p_]); q[0]+=D; fin[p_]=tuple(q)
	S=.80; AIRE=.50
	k=[(0,r),(.17,prep1),(.215,pose(prep1,cx=-.11,pec=(-26,-13,0),ang=163)),(.265,pose(gol1,ang=52,cx=.06,pec=(20,6,0),cad=(34,4,0),cz=-.10,gx=.12,gz=.09,est=1.04)),(.30,gol1),(.42,rem1),
	(.52,pre2),(.545,pose(pre2,ang=-37)),(.60,pose(gol2,ang=18,til=-14,pec=(40,8,0),cad=(40,6,0),cz=-.10,gx=.19,gz=-.03)),(.635,gol2),(.74,rem2),
	(.90,car3),(.94,pose(car3,cz=-.18)),(.98,sal3),(1.10,bola),(1.27,pose(bola,ang=96)),(1.38,cae),(1.43,pose(cae,ang=160)),(1.475,pose(gol3,ang=46,cz=-.02,pec=(24,10,0),cad=(34,6,0),pd=(.46,-.05,.04,-6,8),pi=(-.06,.06,.08,50,35),gx=.14,gz=.10,est=1.05,suelo=0)),(1.51,gol3),(1.60,qui3),(1.95,pose(qui3,cz=-.20)),(2.12,sac3),(2.42,fin)]
	vt=PchipInterpolator([0,.99,1.06,1.24,1.36,2.5],[0,0,55,300,360,360]); z=PchipInterpolator([0,.965,1.02,1.16,1.24,1.36,1.43,1.505,2.5],[0,0,.15,.42,.45,.38,.24,0,0]); c=curva(k); x=PchipInterpolator([0,.23,.32,.56,.65,.97,1.25,1.50,2.5],[0,0,.10,.11,.22,.24,.52,.66,.66])
	def cc(t): p=c(t); v=float(vt(min(t,2.5))); p["vt"]=v if v<359.9 else 0.; return p
	return cc,lambda t:(float(x(min(t,2.5))),float(z(min(t,2.5)))),2.45,False
# ------------------------------------------------------------------ simulacion
class Actriz:
	"""Encadena poses en el tiempo con la fisica siempre viva. tiempo_pausa: la pausa de impacto congela el cuerpo, no la tela."""
	def __init__(s,p,raiz): s.ab,s.me,s.ca=Abrigo(),Melena(),Campana(); s.Q=resolver(p,raiz); [o.reinicia(s.Q) for o in(s.ab,s.me,s.ca)]; s.t=0; s.va=p["vt"]
	def avanza(s,fp,dt,sub=8,viento=(-.55,0,0)):
		"""fp(u) con u en (0,1]: pose y raiz dentro del fotograma."""
		w=np.array(viento,float); rastro=[]
		for k in range(sub):
			p,r=fp((k+1)/sub); gi=min(1,abs(s.va-p["vt"])*sub/dt/500) if abs(s.va-p["vt"])<90 else 0; s.va=p["vt"]; s.ab.peso+=((1-.85*gi)-s.ab.peso)*.12; s.me.peso=s.ab.peso; s.Q=resolver(p,r); h=dt/sub; s.t+=h; g=w*(1+.55*math.sin(s.t*1.9)+.25*math.sin(s.t*5.3)); s.ab.paso(s.Q,h,g,capsulas(s.Q)); s.me.paso(s.Q,h,g*1.15,capsulas(s.Q,1),s.t); s.ca.paso(s.Q,h); rastro.append((s.Q["o"].copy(),s.Q["S"].copy()))
		return rastro
	def dibuja(s,l,**k): pinta_todo(l,s.Q,s.ab,s.me,s.ca,**k)
CLIPS=dict(reposo=reposo,carrera=carrera,salto=salto,combo=combo)
