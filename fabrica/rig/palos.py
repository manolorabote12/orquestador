import sys; sys.path.insert(0,'/home/claude/orquestador/fabrica/rig'); import bvh,numpy as np,cv2,math
out=sys.argv[1]; R=[]
for a in sys.argv[2:]:
    c,*q=a.split(':'); m=bvh.leer(f'/tmp/rig/{c}.bvh'); T=len(m['P']); a0,b0=(float(q[0]),float(q[1])) if q else (0,T/120); n=20
    f=m['G'][int(a0*120):int(b0*120),0][:,:,2].mean(0); g=math.atan2(f[0],f[2]); F=[]
    for t in np.linspace(a0*120,b0*120-1,n):
        P=m['P'][int(t)]-m['P'][int(t),0]*[1,0,1]; x=P[:,2]*math.cos(g)+P[:,0]*math.sin(g); y=P[:,1]; I=np.full((170,95,3),235,np.uint8); s=4.4
        for j,p in enumerate(m['pad']):
            if p>=0:
                nm=m['nom'][j]; col=(200,60,60) if nm.startswith('L') and nm!='LowerBack' else ((60,60,210) if nm.startswith('R') else (40,40,40)); cv2.line(I,(int(44+x[p]*s),int(160-y[p]*s)),(int(44+x[j]*s),int(160-y[j]*s)),col,2,cv2.LINE_AA)
        cv2.putText(I,f'{t/120:.1f}',(2,11),0,.35,(0,0,0)); F.append(I)
    h=np.hstack(F); cv2.putText(h,c,(40,12),0,.45,(0,120,0)); R.append(h)
cv2.imwrite(out,np.vstack(R))
