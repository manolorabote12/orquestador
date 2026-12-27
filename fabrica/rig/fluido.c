// Fluido 2D con combustion para efectos de juego: velocidad, densidad (humo), temperatura y combustible. gcc -O3 -march=native -ffast-math -shared -fPIC
#include <math.h>
#include <stdlib.h>
#include <string.h>
#define I(x,y) ((y)*W+(x))
static inline float cl(float a,float b,float c){return a<b?b:(a>c?c:a);}
static void adv(int W,int H,const float*u,const float*v,const float*s,float*d,float dt,float*t1,float*t2,int mac){
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=I(x,y);float px=cl(x-dt*u[i],0,W-1.001f),py=cl(y-dt*v[i],0,H-1.001f);int a=px,b=py;float f=px-a,g=py-b;t1[i]=(1-g)*((1-f)*s[I(a,b)]+f*s[I(a+1,b)])+g*((1-f)*s[I(a,b+1)]+f*s[I(a+1,b+1)]);}
 if(!mac){memcpy(d,t1,sizeof(float)*W*H);return;}
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){int i=I(x,y);float px=cl(x+dt*u[i],0,W-1.001f),py=cl(y+dt*v[i],0,H-1.001f);int a=px,b=py;float f=px-a,g=py-b;float back=(1-g)*((1-f)*t1[I(a,b)]+f*t1[I(a+1,b)])+g*((1-f)*t1[I(a,b+1)]+f*t1[I(a+1,b+1)]);
  float r=t1[i]+.5f*(s[i]-back);px=cl(x-dt*u[i],0,W-1.001f);py=cl(y-dt*v[i],0,H-1.001f);a=px;b=py;float q0=s[I(a,b)],q1=s[I(a+1,b)],q2=s[I(a,b+1)],q3=s[I(a+1,b+1)];float mn=fminf(fminf(q0,q1),fminf(q2,q3)),mx=fmaxf(fmaxf(q0,q1),fmaxf(q2,q3));t2[i]=cl(r,mn,mx);}
 memcpy(d,t2,sizeof(float)*W*H);}
// un paso: buoy empuje, vort remolinos, enfria, quema, expande, disipa humo; suelo: rebota abajo
void paso(int W,int H,float*u,float*v,float*hu,float*te,float*fu,float*p,float dt,float buoy,float peso,float vort,float enfria,float quema,float expande,float disipa,float freno,int iters,int suelo,float*T){
 int n=W*H;float*t1=T,*t2=T+n,*dv=T+2*n,*cu=T+3*n;
 for(int i=0;i<n;i++){float b=0;if(fu[i]>1e-4f&&te[i]>.12f){b=fminf(fu[i],quema*dt);fu[i]-=b;te[i]+=b*3.2f;hu[i]+=b*1.6f;}cu[i]=b/dt;v[i]+=dt*(buoy*te[i]-peso*hu[i]);te[i]=fmaxf(0,te[i]-dt*enfria*(.25f+te[i]*te[i]));hu[i]*=1-disipa*dt;float k=1-freno*dt;u[i]*=k;v[i]*=k;}
 // confinamiento de vorticidad
 for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){int i=I(x,y);t1[i]=.5f*((v[i+1]-v[i-1])-(u[i+W]-u[i-W]));}
 for(int y=2;y<H-2;y++)for(int x=2;x<W-2;x++){int i=I(x,y);float gx=.5f*(fabsf(t1[i+1])-fabsf(t1[i-1])),gy=.5f*(fabsf(t1[i+W])-fabsf(t1[i-W])),m=sqrtf(gx*gx+gy*gy+1e-8f);u[i]+=dt*vort*gy/m*t1[i];v[i]-=dt*vort*gx/m*t1[i];}
 for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){int i=I(x,y);dv[i]=-.5f*(u[i+1]-u[i-1]+v[i+W]-v[i-W])+expande*cu[i];}
 for(int y=0;y<H;y++){dv[I(0,y)]=dv[I(W-1,y)]=0;}for(int x=0;x<W;x++)dv[I(x,0)]=dv[I(x,H-1)]=0;
 for(int k=0;k<iters;k++)for(int c=0;c<2;c++)for(int y=1;y<H-1;y++)for(int x=1+((y+c)&1);x<W-1;x+=2){int i=I(x,y);float dn=(suelo&&y==1)?p[i]:p[i-W];p[i]+=1.7f*(.25f*(p[i-1]+p[i+1]+dn+p[i+W]+dv[i])-p[i]);}
 for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){int i=I(x,y);float dn=(suelo&&y==1)?p[i]:p[i-W];u[i]-=.5f*(p[i+1]-p[i-1]);v[i]-=.5f*(p[i+W]-dn);if(suelo&&y<=2&&v[i]<0)v[i]=0;}
 float*uo=T+4*n,*vo=T+5*n;memcpy(uo,u,4*n);memcpy(vo,v,4*n);
 adv(W,H,uo,vo,uo,u,dt,t1,t2,1);adv(W,H,uo,vo,vo,v,dt,t1,t2,1);memcpy(dv,hu,4*n);adv(W,H,uo,vo,dv,hu,dt,t1,t2,1);memcpy(dv,te,4*n);adv(W,H,uo,vo,dv,te,dt,t1,t2,1);memcpy(dv,fu,4*n);adv(W,H,uo,vo,dv,fu,dt,t1,t2,1);
}
