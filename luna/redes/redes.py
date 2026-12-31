# redes.py nombre [previa] -> /tmp/luna/redes/<nombre>.mp4  vertical 1080x1920 para TikTok y Shorts
import sys,os,subprocess,numpy as np,cv2,math,soundfile as sf
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1); W,H,F,SR=1080,1920,30,48000
K='/tmp/luna/clips/'; SX='/tmp/luna/src/assets/sfx/lr_'; TIT='/tmp/luna/src/libre/titulo.ttf'
P=lambda v,c,*s,**o:dict(v=v,c=c,s=s,**o)   # voz, rotulo, planos (clip,inicio,cx0,cx1), min=segundos, s=golpe
V={
'01_ten_kingdoms':dict(m=('ciudad',8*60/104*4),l=[P('Ten kingdoms. You can only rule one.','TEN KINGDOMS.\nYOU RULE ONE.',('enorme',.9,1300,1550),fx='cuerno')]+[P('',t,(c,.3,x,x-60),min=1.12,fx='mazazo') for t,c,x in[('STAG','nieve',1010),('ICE','c_hielo',1120),('SUN','c_sol',1120),('FIRE','c_fuego',1000),('SEA','c_costa',1010),('JUNGLE','c_selva',1010),('LANTERNS','c_farol',1080),('DEEP SEA','c_hundida',1010),('WIND','c_cielo',1000),('MOON','c_luna',1010)]]+[P('Which one is yours?','WHICH ONE\nIS YOURS?',('b_hielo',1.,1400,1400),fx='remate')]),
'02_one_campfire':dict(m=('ciudad',8*60/104*4),l=[P('It starts with one campfire.','IT STARTS WITH\nONE CAMPFIRE',('crece',.0,1000,1000)),P('You build.','YOU BUILD',('obra',.8,1300,1400),min=1.7,fx='mazazo'),P('You gather your people.','YOU GATHER\nYOUR PEOPLE',('nieve',.8,1050,1150)),P('And one day, it is a city.','UNTIL IT IS\nA CITY',('capital',.6,1100,1100)),P('Then, the moon turns red.','THEN THE MOON\nTURNS RED',('roja',.6,1050,1000),fx='cuerno'),P('And everything you built, has to hold.','EVERYTHING YOU BUILT\nHAS TO HOLD',('enorme',.5,1150,1550),fx='explosion')]),
'03_red_moon':dict(m=('luna_roja_b',0),l=[P('When the moon turns red, nobody sleeps.','WHEN THE MOON\nTURNS RED,\nNOBODY SLEEPS',('roja',.4,1050,1000),fx='cuerno'),P('They come for the fire.','THEY COME\nFOR THE FIRE',('horda',.4,1350,1600)),P('First, the small ones.','FIRST,\nTHE SMALL ONES',('juice',.9,1250,1250)),P('Then, the big ones.','THEN,\nTHE BIG ONES',('w_fuego_lava',1.6,1500,1550),fx='explosion'),P('And then... this.','AND THEN...\nTHIS',('dragon',.5,1500,1450),min=2.6,fx='remate'),P('How many nights would you last?','HOW MANY NIGHTS\nWOULD YOU LAST?',('enorme',2.,1300,1550))]),
'04_seven_bosses':dict(m=('luna_roja_c',0),l=[P('Seven bosses. Which one ends your run?','7 BOSSES.\nWHICH ONE\nENDS YOUR RUN?',('ciervo',2.2,1150,1000),fx='cuerno')]+[P('',t,(c,a,x,y),min=1.75,fx='mazazo') for t,c,a,x,y in[('1. THE SWAMP HAG','bruja',2.4,1430,1430),('2. THE FROST\nWOLF KING','lobo',2.6,1050,900),('3. THE SCORPION\nEMPEROR','escorpion',2.5,1450,1550),('4. THE FALLEN KING','rey',2.8,1480,1480),('5. THE DROWNED\nADMIRAL','j_costa',.8,1500,1500),('6. THE THUNDER LORD','j_cielo',1.9,880,880),('7. THE RED ONE','j_luna',1.,1400,1400)]]+[P('Tell me your number.','COMMENT\nYOUR NUMBER',('enorme',3.2,1450,1550),fx='remate')]),
'05_pick_your_mount':dict(m=('ciudad',8*60/104*4),l=[P('You could ride a horse.','YOU COULD RIDE\nA HORSE',('p_iker',.4,700,700),z=1.35),P('Or, an axolotl.','OR AN AXOLOTL',('m_ajolote',.0,760,760),z=1.45,min=1.6,fx='silbido'),P('A bear.','A BEAR',('m_oso',.4,620,620),z=1.45,min=1.5,fx='mazazo'),P('A giant panther.','A GIANT\nPANTHER',('m_pantera',.2,690,690),min=1.6,luz=1.5,z=1.45),P('A pegasus.','A PEGASUS',('m_pegaso',.3,690,690),z=1.45,min=1.5,fx='silbido'),P('Or a dragon. Obviously.','OR A DRAGON.\nOBVIOUSLY.',('m_dragon',.7,700,700),z=1.4,min=2.2,fx='explosion'),P('So, what are you riding?','WHAT ARE YOU\nRIDING?',('galope',3.6,1000,1100))]),
'06_deadly_weather':dict(m=('noche_c',0),l=[P('In my game, even the weather wants you dead.','EVEN THE WEATHER\nWANTS YOU DEAD',('w_costa_diluvio',.2,1000,1300),fx='trueno'),P('Snowstorms.','SNOWSTORMS',('w_hielo_tormenta_nieve',.4,1200,1400),min=1.9,fx='trueno'),P('Scorching heat.','SCORCHING HEAT',('w_sol_calima',.8,1300,1450),min=1.9),P('Oh. And it rains fire.','OH, AND IT\nRAINS FIRE',('w_fuego_lava',1.2,1350,1450),min=3.,fx='explosion'),P('Take an umbrella.','TAKE AN UMBRELLA',('dragon',.9,1450,1450),fx='remate')]),
'07_be_the_villain':dict(m=('luna_roja_a',0),l=[P('Tired of being the hero?','TIRED OF BEING\nTHE HERO?',('b_hielo',.8,1300,1450)),P('Be the moon.','BE THE MOON',('roja',1.4,1050,1050),min=1.8,fx='cuerno'),P('You choose the monsters.','YOU CHOOSE\nTHE MONSTERS',('luna_modo_en',.0,1150,1250)),P('You send them. You break the walls.','YOU BREAK\nTHE WALLS',('luna_modo_en',1.5,1250,1250),fx='trueno'),P('How fast could you burn down a kingdom?','HOW FAST COULD YOU\nBURN DOWN A KINGDOM?',('dragon',.4,1450,1450),fx='explosion')]),
'08_one_wall':dict(m=('luna_roja_b',0),l=[P('This wall is all you have.','THIS WALL IS\nALL YOU HAVE',('muro',.2,1250,1400)),P('And this, is what is coming.','THIS IS WHAT\nIS COMING',('horda',1.4,1650,1600),fx='cuerno'),P('Hold it.','HOLD IT.',('carga',2.8,1500,1500),min=1.8,fx='remate'),P('Hold it.','HOLD IT!',('golpes',1.6,980,980),min=1.8,fx='mazazo'),P('Or lose the city.','OR LOSE THE CITY',('enorme',1.2,1450,1600),min=2.8,fx='explosion')]),
'09_how_do_you_fight':dict(m=('luna_roja_c',0),l=[P('One queen. How do you want to fight?','ONE QUEEN.\nHOW DO YOU\nWANT TO FIGHT?',('prado',.4,1150,1250))]+[P('',t,(c,.5,x,x),min=1.6,z=1.2,fx='mazazo') for t,c,x in[('TANK','a_tanque',820),('WARRIOR','a_guerrero',850),('MAGE','a_mago',900),('ARCHER','a_arquero',1000),('CROSSBOW','a_ballestero',880)]]+[P('And yes, you can dress her up.','AND YES, YOU CAN\nDRESS HER UP',('cas_armeria_en',.8,480,480),tapa=1,y=300,min=2.8),P('Which one is you?','WHICH ONE\nIS YOU?',('d_corona',.6,1650,1650),fx='remate')]),
'10_testers_wanted':dict(m=('luna_roja_a',0),fin='Free early access. Link in bio',l=[P('My game is not out yet, and I need people to break it.','I NEED PEOPLE\nTO BREAK\nMY GAME',('enorme',.8,1300,1550),fx='explosion'),P('You build by day.','YOU BUILD BY DAY',('obra',1.4,1350,1400),min=1.6,fx='mazazo'),P('You survive the night.','YOU SURVIVE\nTHE NIGHT',('horda',1.,1450,1600),fx='cuerno'),P('Then you meet this guy.','THEN YOU MEET\nTHIS GUY',('lobo',2.6,1050,900),min=2.),P('It is free, and it is on Android.','FREE, ON ANDROID',('c_farol',.0,1080,1000)),P('Play it, and tell me what is broken.','PLAY IT.\nTELL ME\nWHAT IS BROKEN.',('j_costa',.8,1500,1500))]),
}
N=sys.argv[1]; T=V[N]
from hashlib import md5
VOZ={}
def voz(t):
    f='/tmp/tts/r/'+md5(t.encode()).hexdigest()[:10]+'.wav'
    if not os.path.exists(f):
        from kokoro_onnx import Kokoro
        global _k
        if '_k' not in globals(): _k=Kokoro('/tmp/tts/kokoro-v1.0.onnx','/tmp/tts/voices-v1.0.bin')
        a,r=_k.create(t,voice='am_michael',speed=.98,lang='en-us'); u=np.where(np.abs(a)>.008)[0]; sf.write(f,a[max(0,u[0]-300):u[-1]+1200],r)
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-af','asetrate=24000*0.96,aresample=48000,atempo=1.04,highpass=f=75,equalizer=f=170:t=q:w=1:g=2,equalizer=f=3400:t=q:w=1.2:g=3,acompressor=threshold=-24dB:ratio=3.5:attack=4:release=120:makeup=4','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32)
    return x/np.sqrt((x[np.abs(x)>.02]**2).mean())*.17
t=0; PL=[]
for q in T['l']:
    q['voz']=voz(q['v']) if q['v'] else None; d=max(q.get('min',0),(len(q['voz'])/SR+.42) if q['v'] else 0)
    d=round(d*F)/F; q['t0'],q['d']=t,d; PL.append(q); t+=d
    c=q['s'][0]; du=cv2.VideoCapture(K+c[0]+'.mp4').get(7)/30
    if c[1]+d>du-.03: print('CORTO',N,c[0],'pide',round(c[1]+d,2),'tiene',round(du,2))
FIN=2.4; DUR=t+FIN; print(N,'dura',round(DUR,1))
class Clip:
    def __init__(s,n): s.c=cv2.VideoCapture(K+n+'.mp4'); s.i=-1; s.f=None
    def en(s,t):
        k=int(t*F+.5)
        if k<s.i: s.c.set(1,k); s.i=k-1
        while s.i<k:
            ok,f=s.c.read(); s.i+=1
            if not ok: break
            s.f=f
        return s.f
_c={}; _tx={}
def texto(s,tam=116):
    if (s,tam) in _tx: return _tx[(s,tam)]
    ls=s.split('\n'); f=ImageFont.truetype(TIT,tam); w=max(f.getlength(l) for l in ls)
    if w>960: return _tx.setdefault((s,tam),texto(s,int(tam*960/w)))
    im=Image.new('RGBA',(W,int(tam*1.18*len(ls))+90),(0,0,0,0)); d=ImageDraw.Draw(im); so=Image.new('L',im.size,0); ds=ImageDraw.Draw(so)
    for i,l in enumerate(ls):
        y=40+i*tam*1.18; ds.text((W/2,y),l,font=f,fill=255,anchor='mt',stroke_width=9,stroke_fill=255); d.text((W/2,y),l,font=f,fill=(255,238,205,255),anchor='mt',stroke_width=5,stroke_fill=(20,4,6,255))
    a=np.asarray(im).astype(np.float32); s_=cv2.GaussianBlur(np.asarray(so).astype(np.float32)/255,(0,0),13)
    _tx[(s,tam)]=(a[...,2::-1],a[...,3]/255,s_); return _tx[(s,tam)]
def pon(fr,t,y,u,e=1.):
    c,a,s=t
    if abs(e-1)>.004:
        M=cv2.getRotationMatrix2D((W/2,c.shape[0]/2),0,e); c,a,s=[cv2.warpAffine(q,M,(W,q.shape[0])) for q in(c,a,s)]
    h=c.shape[0]; y=int(y-h/2); z=fr[y:y+h].astype(np.float32); z*=1-np.minimum(1,s*1.2)[...,None]*.75*u; A=(a*u)[...,None]; fr[y:y+h]=np.clip(z*(1-A)+c*A,0,255).astype(np.uint8)
def plano(q,u):
    n,a,x0,x1=q['s'][0]
    if n not in _c: _c[n]=Clip(n)
    f=_c[n].en(a+u); k=u/q['d']
    if q.get('banda'):
        g=cv2.resize(f,(W,608),interpolation=cv2.INTER_AREA); b=cv2.GaussianBlur(cv2.resize(cv2.resize(f[:,400:1008] if f.shape[1]>1500 else f,(108,192)),(W,H)),(0,0),18); b=cv2.convertScaleAbs(b,alpha=.45); y=760
        b[y-4:y+612]=(40,120,190); b[y:y+608]=g; return b
    e=f.shape[1]/1920; z=q.get('z',1.0)*(1+.05*k)+.09*math.exp(-u*12); s=H/1080*z/e; cx=(x0+(x1-x0)*k)*e
    cx=min(max(cx,W/2/s),f.shape[1]-W/2/s); y0=0 if z<=1 else (1080*e-H/s)*.78
    M=np.float32([[s,0,W/2-cx*s],[0,s,-y0*s]]); r=cv2.warpAffine(f,M,(W,H),flags=cv2.INTER_CUBIC); r=cv2.addWeighted(r,1.55,cv2.GaussianBlur(r,(0,0),2.),-.55,0)
    r=cv2.convertScaleAbs(r,alpha=1.12*q.get('luz',1.),beta=-3)
    if q.get('tapa'): r[:560]=(r[:560]*np.clip((np.arange(560)-470)/90.,.06,1)[:,None,None]).astype(np.uint8)
    return r
def cuadro(t):
    if t>=DUR-FIN:
        u=t-(DUR-FIN); q=PL[-1]; r=cv2.convertScaleAbs(cv2.GaussianBlur(ult[0] if ult[0] is not None else plano(q,q['d']-.05),(0,0),12),alpha=.45)
        a=min(1,u/.15); pon(r,texto('UNDER THE\nRED MOON',150),800,a,1+.1*(1-a)); b=min(1,max(0,(u-.35)/.25)); 
        if b>0: pon(r,texto(T.get('fin','Coming soon to Google Play'),58),1090,b)
        if u<.2: r=cv2.addWeighted(r,1,np.full_like(r,(120,150,255)),.6*(1-u/.2)**2,0)
        return r
    q=[p for p in PL if p['t0']<=t+1e-6][-1]; u=t-q['t0']; r=plano(q,u).copy()
    if q.get('fx') and u<.2: r=cv2.addWeighted(r,1,np.full_like(r,(150,180,255)),.55*(1-u/.2)**2,0)
    if t>DUR-FIN-.05: ult[0]=r.copy()
    a=1 if q is PL[0] else min(1,u/.12); pon(r,texto(q['c']),q.get('y',470),a,1+.12*(1-a)); return r
ult=[None]
if len(sys.argv)>2:
    I=[cv2.resize(cuadro(q['t0']+q['d']*.6),(270,480),interpolation=3) for q in PL]+[cv2.resize(cuadro(DUR-1),(270,480),interpolation=3)]; cv2.imwrite(f'/tmp/rv_{N}.jpg',np.hstack(I)); sys.exit()
mix=np.zeros((int(DUR*SR)+SR,2),np.float32); vz=np.zeros(len(mix),np.float32)
def pcm(f,ss,t): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(ss),'-t',str(t),'-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
def suma(a,t,g): i=int(max(0,t)*SR); n=min(len(a),len(mix)-i); mix[i:i+n]+=a[:n]*g
m=pcm(f'/tmp/mus/sal/{T["m"][0]}.wav',T['m'][1],DUR); e=np.ones(len(m),np.float32); k=int(1.2*SR); e[-k:]=np.linspace(1,0,k); suma(m*e[:,None],0,.62)
for q in PL:
    a=pcm(K+q['s'][0][0]+'.mp4',q['s'][0][1],q['d']); k=min(1400,len(a)//4)
    if k: a[:k]*=np.linspace(0,1,k)[:,None]; a[-k:]*=np.linspace(1,0,k)[:,None]; suma(a,q['t0'],.42)
    if q.get('fx'): suma(pcm(SX+q['fx']+'.ogg',0,4),q['t0']-(.2 if q['fx']=='silbido' else 0),.45)
    if q['voz'] is not None: j=int((q['t0']+.08)*SR); vz[j:j+len(q['voz'])]+=q['voz']
suma(pcm(SX+'explosion.ogg',0,4),DUR-FIN,.5)
h=np.minimum(1,np.convolve((np.convolve(np.abs(vz),np.ones(2400)/2400,'same')>.008).astype(np.float32),np.ones(9600)/9600,'same')*2); mix=mix*(1-.62*h)[:,None]+vz[:,None]
r=f'/tmp/{N}.f32'; mix.astype(np.float32).tofile(r); s=f'/tmp/luna/redes/{N}.tmp.mp4'
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-f','f32le','-ar','48000','-ac','2','-i',r,'-af','loudnorm=I=-14:TP=-1.2:LRA=11','-vf','format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','20','-maxrate','12M','-bufsize','24M','-c:a','aac','-b:a','192k','-ar','48000','-t',str(DUR),'-movflags','+faststart',s],stdin=subprocess.PIPE)
for k in range(int(DUR*F)): p.stdin.write(cuadro(k/F).tobytes())
p.stdin.close(); assert p.wait()==0; os.remove(r); os.rename(s,s.replace('.tmp','')); print('LISTO',N)
