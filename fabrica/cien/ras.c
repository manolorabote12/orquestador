// Dibuja triangulos con z-buffer. Por vertice: x,y,z(pantalla; z menor = mas cerca), normal(3), color(3). Por triangulo: id y textura si/no con uv.
#include <math.h>
#include <string.h>
#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
void dibuja(int W,int H,int nt,const int*tri,const float*P,const float*N,const float*C,const float*uv,const float*tex,int tw,int th,int id,int dos,const float*Cdetras,float*zb,float*col,float*nor,int*ids){
  for(int t=0;t<nt;t++){
    const int a=tri[3*t],b=tri[3*t+1],c=tri[3*t+2];
    const float*A=P+3*a,*B=P+3*b,*D=P+3*c;
    float ar=(B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0]); if(fabsf(ar)<1e-9f) continue;
    int x0=MAX(0,(int)floorf(MIN(A[0],MIN(B[0],D[0])))),x1=MIN(W-1,(int)ceilf(MAX(A[0],MAX(B[0],D[0]))));
    int y0=MAX(0,(int)floorf(MIN(A[1],MIN(B[1],D[1])))),y1=MIN(H-1,(int)ceilf(MAX(A[1],MAX(B[1],D[1]))));
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
      float px=x+.5f,py=y+.5f;
      float w1=((px-A[0])*(D[1]-A[1])-(py-A[1])*(D[0]-A[0]))/ar, w2=((B[0]-A[0])*(py-A[1])-(B[1]-A[1])*(px-A[0]))/ar, w0=1-w1-w2;
      if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f) continue;
      float z=w0*A[2]+w1*B[2]+w2*D[2]; int i=y*W+x; if(z>=zb[i]) continue;
      float n[3]; for(int k=0;k<3;k++) n[k]=w0*N[3*a+k]+w1*N[3*b+k]+w2*N[3*c+k];
      float l=sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])+1e-9f; for(int k=0;k<3;k++) n[k]/=l;
      const float*K=C; int det=0;
      if(dos && n[2]>0){ det=1; for(int k=0;k<3;k++) n[k]=-n[k]; if(Cdetras) K=Cdetras; }
      zb[i]=z; ids[i]=id+det*100; for(int k=0;k<3;k++) nor[3*i+k]=n[k];
      if(tex){ float u=w0*uv[6*t]+w1*uv[6*t+2]+w2*uv[6*t+4], v=w0*uv[6*t+1]+w1*uv[6*t+3]+w2*uv[6*t+5];
        int tx=MIN(tw-1,MAX(0,(int)(u*tw))),ty=MIN(th-1,MAX(0,(int)(v*th))); for(int k=0;k<3;k++) col[3*i+k]=tex[3*(ty*tw+tx)+k]; }
      else for(int k=0;k<3;k++) col[3*i+k]=w0*K[3*a+k]+w1*K[3*b+k]+w2*K[3*c+k];
    }
  }
}
