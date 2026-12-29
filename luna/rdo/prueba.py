import sys; sys.path.insert(0,'/tmp/luna/work/rdo'); from rdo import *; import cv2
A='/tmp/luna/src/assets/libre/'
for f in sys.argv[1:]:
    h,d=lee(A+f); z0=os.path.getsize(A+f); c22=len(comp(d)); im=deco(d,h[3],h[1],h[2]); l=[]
    for lam in (60,150,300):
        t=time.time(); e=rdo(d,h[3],lam); z=len(comp(e)); i2=deco(e,h[3],h[1],h[2]); a=im[...,3:].astype(float)/255; er=(((im[...,:3].astype(float)*a-i2[...,:3].astype(float)*(i2[...,3:]/255.))**2).sum()/max(1,3*(a>.02).sum())); l.append('%d: %.0f%% psnr %.1f (%.0fs)'%(lam,100*z/z0,10*np.log10(65025/max(er,1e-9)),time.time()-t))
        cv2.imwrite('/tmp/rd_%s_%d.png'%(os.path.basename(f)[:-4],lam),i2[...,[2,1,0,3]])
    cv2.imwrite('/tmp/rd_%s_0.png'%os.path.basename(f)[:-4],im[...,[2,1,0,3]]); print(f,h[1:4],z0>>10,'KB  z22 %.0f%%'%(100*c22/z0),l)
