import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter
src=np.array(Image.open("arte_fuente/cofre_retro.png").convert("RGBA")).astype(int)
r,g,b=src[...,0],src[...,1],src[...,2]
mag=(r>150)&(b>120)&(g<120)&(r-g>70)&(b-g>50)
src[mag,3]=0
a=src.astype(np.uint8)
r,g,b=a[...,0].astype(int),a[...,1].astype(int),a[...,2].astype(int)
a[(b>g+8)&(r>g+8)&(r-g<90)&(r<235),3]=0
# Sombra de los pies: fuera la pintada (malva); la sombra la pone pegar().
# Solo píxeles malva de la zona de los pies: ni zapatos, ni piernas, ni madera.
hh,ww=a.shape[:2]; ys=np.arange(hh)[:,None]
r,g,b=a[...,0].astype(int),a[...,1].astype(int),a[...,2].astype(int)
malva=(ys>hh*0.72)&(a[...,3]>0)&(r-g>8)&(np.abs(b-g)<40)&(b>85)&(r>95)
a[malva,3]=0
chest=Image.fromarray(a); chest=chest.crop(chest.getbbox())
# suaviza el borde del alfa
al=chest.split()[3].filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)); chest.putalpha(al)
print("cofre", chest.size)
PAPEL=(243,227,195); MOST=(232,179,58); CREMA=(255,244,214); TINTA=(29,20,16)
def sol(n, rayos=20):
    im=Image.new("RGB",(n,n),CREMA); d=ImageDraw.Draw(im); c=n/2; R=n*0.75
    for k in range(rayos):
        if k%2: continue
        a0=2*math.pi*k/rayos; a1=2*math.pi*(k+1)/rayos
        d.polygon([(c,c),(c+R*math.cos(a0),c+R*math.sin(a0)),(c+R*math.cos(a1),c+R*math.sin(a1))],fill=(247,214,140))
    # viñeta suave + grano de papel
    v=Image.new("L",(n,n),0); ImageDraw.Draw(v).ellipse([-n*0.2,-n*0.2,n*1.2,n*1.2],fill=255); v=v.filter(ImageFilter.GaussianBlur(n*0.08))
    im=Image.composite(im,Image.new("RGB",(n,n),(230,190,120)),v)
    rng=np.random.default_rng(7); gr=(rng.normal(0,6,(n,n))).astype(int)
    x=np.clip(np.array(im).astype(int)+gr[...,None],0,255).astype(np.uint8)
    return Image.fromarray(x)
def pegar(fondo, frac, dy=0.0, sombra=True):
    n=fondo.size[0]; c=chest.copy(); s=frac*n/max(c.size); c=c.resize((int(c.width*s),int(c.height*s)),Image.LANCZOS)
    x=(n-c.width)//2; y=int((n-c.height)/2+dy*n)
    out=fondo.convert("RGBA")
    if sombra:
        sh=Image.new("RGBA",out.size,(0,0,0,0)); m=c.split()[3].point(lambda v: int(v*0.35))
        sh.paste(Image.new("RGBA",c.size,TINTA+(255,)),(x+int(n*0.012),y+int(n*0.016)),m); out=Image.alpha_composite(out,sh)
    out.alpha_composite(c,(x,y)); return out
bg=sol(1024); bg.save("assets/icon-background.png")
fg=pegar(Image.new("RGBA",(1024,1024),(0,0,0,0)),0.56,0.0); fg.save("assets/icon-foreground.png")
pegar(bg,0.80,0.0).convert("RGB").save("assets/icon-only.png")
sp=sol(2732,28); pegar(sp,0.30,-0.02).convert("RGB").save("assets/splash.png")
pegar(sp,0.30,-0.02).convert("RGB").save("assets/splash-dark.png")
# vista previa: icono redondo (máscara de Android), cuadrado y splash
pv=Image.new("RGB",(1100,380),"white")
ico=Image.alpha_composite(bg.convert("RGBA"),fg).resize((300,300),Image.LANCZOS)
m=Image.new("L",(300,300),0); ImageDraw.Draw(m).ellipse([0,0,299,299],fill=255); pv.paste(ico,(20,40),m)
pv.paste(Image.open("assets/icon-only.png").resize((300,300)),(360,40))
s=Image.open("assets/splash.png").resize((340,340)); pv.paste(s,(720,20)); pv.save("/tmp/iconos2.png")
