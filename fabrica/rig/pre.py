import sys,os; sys.path.insert(0,'/home/claude/orquestador/fabrica/rig'); import rig,escena,hacer,numpy as np,cv2
R=[]
for q in sys.argv[2].split(','):
    try:
        ob,v=rig.cargar(f'/tmp/rig/glb/{q}.glb'); v=v/hacer.CORONILLA.get(q,1); J=rig.articulaciones(v); dy=J['Hips'][1]; v[:,1]-=dy; J={k:x-[0,dy,0] for k,x in J.items()}; rig.poner(ob,v); W=rig.pesos(ob,v,J)
        for L in('Left','Right'): v=hacer.cerrar(v,W,J,L,1.0 if q in hacer.HERRAMIENTA else .42)
        her=hacer.HERRAMIENTA[q]() if q in hacer.HERRAMIENTA else None; A=hacer.animaciones(q,J); cw=hacer.capas(q,ob,v,W,J); escena.preparar(ob,330,2.4,296,6,.62)
        for an in ('idle','walk','attack','cast'):
            if an not in A: continue
            G,r,ex=A[an]; n=len(G); F=[]
            for i in np.linspace(0,n-1,8 if an!='idle' else 3).astype(int):
                p,P=rig.posar(v,W,J,G[i],np.zeros(3)); p=hacer.colgar(p,P,v,J,cw,G,i,an) if cw is not None else p; dz=-p[:,2].min() if an!='x' else 0; pies=W[:,[3,4,7,8]].sum(1)>.5; dz=-p[pies,2].min(); d=np.array([0,0,dz]); p=p+d; P=P+d; rig.poner(ob,p)
                if her: her.poner(hacer.contexto(q,an,i,n,ex,P,G[i],J))
                f=f'/tmp/_p{os.getpid()}.png'; escena.foto(f); x=cv2.imread(f,-1).astype(np.float32); k=x[...,3:]/255; F.append((x[...,:3]*k+np.array([105,125,95])*(1-k))[15:262,60:270])
            R.append((q,an,F))
    except Exception as e:
        import traceback; traceback.print_exc()
L=[]; fila=[]
for q in dict.fromkeys(x[0] for x in R):
    f=np.hstack([y for x in R if x[0]==q for y in x[2]]).astype(np.uint8); f=np.ascontiguousarray(f); cv2.putText(f,q,(5,20),0,.6,(255,255,255)); L.append(f)
W_=max(f.shape[1] for f in L); im=np.vstack([np.pad(f,((0,0),(0,W_-f.shape[1]),(0,0))) for f in L]); cv2.imwrite(sys.argv[1],cv2.resize(im,None,fx=.55,fy=.55,interpolation=cv2.INTER_AREA))
