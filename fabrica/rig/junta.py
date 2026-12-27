import cv2,json,sys,numpy as np,glob
from PIL import Image
out=sys.argv[1]; R=[]
for a in sys.argv[2:]:
    f=f'/tmp/rig/sal/lr_{a}.webp'; q,an=a.rsplit('_',1)
    im=np.array(Image.open(f)).astype(np.float32)[...,[2,1,0,3]]
    try: m=json.load(open(f'/tmp/rig/sal/lr_{q}.json'))[an]; n,c,w,h=(int(m[k]) for k in 'ncwh')
    except Exception:
        import re; l=[x for x in open(f'/tmp/rig/sal/{q}.log') if x.startswith(f'{q} {an} ')][-1]; g=lambda k:int(re.search(rf"'{k}': (?:np\.\w+\()?(\d+)",l)[1]); n,c,w,h=g('n'),g('c'),g('w'),g('h')
    I=[]
    for i in range(0,n,max(1,round(n/13))): t=im[(i//c)*h:(i//c+1)*h,(i%c)*w:(i%c+1)*w]; k=t[...,3:]/255; I.append(t[...,:3]*k+np.array([105,125,95])*(1-k))
    x=np.hstack(I)[:, :1900]; x=np.ascontiguousarray(x.astype(np.uint8)); cv2.putText(x,a,(3,12),0,.4,(255,255,255)); R.append(np.pad(x,((0,2),(0,1900-x.shape[1]),(0,0))))
cv2.imwrite(out,np.vstack(R))
