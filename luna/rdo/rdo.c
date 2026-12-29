// Optimiza ETC2 (RGB8 / RGBA8 EAC) para que zstd lo comprima mas: reutiliza medios bloques parecidos ya usados.
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
static const int MT[8][2]={{2,8},{5,17},{9,29},{13,42},{18,60},{24,80},{33,106},{47,183}};
static const int DT[8]={3,6,11,16,23,32,41,64};
static const int EA[16][8]={{-3,-6,-9,-15,2,5,8,14},{-3,-7,-10,-13,2,6,9,12},{-2,-5,-8,-13,1,4,7,12},{-2,-4,-6,-13,1,3,5,12},{-3,-6,-8,-12,2,5,7,11},{-3,-7,-9,-11,2,6,8,10},{-4,-7,-8,-11,3,6,7,10},{-3,-5,-8,-11,2,4,7,10},{-2,-6,-8,-10,1,5,7,9},{-2,-5,-8,-10,1,4,7,9},{-2,-4,-8,-10,1,3,7,9},{-2,-5,-7,-10,1,4,6,9},{-3,-4,-7,-10,2,3,6,9},{-1,-2,-3,-10,0,1,2,9},{-4,-6,-8,-9,3,5,7,8},{-3,-5,-7,-9,2,4,6,8}};
static inline int cl(int v){return v<0?0:v>255?255:v;}
static void alfa(const uint8_t*b,uint8_t*o){int base=b[0],m=b[1]>>4,t=b[1]&15;uint64_t x=0;for(int i=2;i<8;i++)x=x<<8|b[i];for(int i=0;i<16;i++){int k=(x>>(45-3*i))&7;o[i]=cl(base+EA[t][k]*m);}} // orden por columnas
static void color(const uint8_t*b,uint8_t*o){ // o[16][3] por columnas
 uint32_t hi=(uint32_t)b[0]<<24|b[1]<<16|b[2]<<8|b[3],lo=(uint32_t)b[4]<<24|b[5]<<16|b[6]<<8|b[7];int c1[3],c2[3];int dif=hi>>1&1,fl=hi&1;
 #define E4(v) ((v)*17)
 if(!dif){for(int k=0;k<3;k++){c1[k]=E4(b[k]>>4);c2[k]=E4(b[k]&15);}}
 else{int r[3],d[3],s[3];for(int k=0;k<3;k++){r[k]=b[k]>>3;d[k]=b[k]&7;if(d[k]>3)d[k]-=8;s[k]=r[k]+d[k];}
  int modo=(s[0]<0||s[0]>31)?1:(s[1]<0||s[1]>31)?2:(s[2]<0||s[2]>31)?3:0;
  if(modo==1||modo==2){int p[4][3];int a[3],z[3],di;
   if(modo==1){a[0]=((b[0]>>3&3)<<2)|(b[0]&3);a[1]=b[1]>>4;a[2]=b[1]&15;z[0]=b[2]>>4;z[1]=b[2]&15;z[2]=b[3]>>4;di=DT[((b[3]>>2&3)<<1)|(b[3]&1)];
    for(int k=0;k<3;k++){int A=E4(a[k]),Z=E4(z[k]);p[0][k]=A;p[1][k]=cl(Z+di);p[2][k]=Z;p[3][k]=cl(Z-di);}}
   else{a[0]=b[0]>>3&15;a[1]=((b[0]&7)<<1)|(b[1]>>4&1);a[2]=(b[1]&8)|((b[1]&3)<<1)|(b[2]>>7);z[0]=b[2]>>3&15;z[1]=((b[2]&7)<<1)|(b[3]>>7);z[2]=b[3]>>3&15;
    int va=a[0]<<8|a[1]<<4|a[2],vz=z[0]<<8|z[1]<<4|z[2];di=DT[(b[3]&4)|((b[3]&1)<<1)|(va>=vz)];
    for(int k=0;k<3;k++){int A=E4(a[k]),Z=E4(z[k]);p[0][k]=cl(A+di);p[1][k]=cl(A-di);p[2][k]=cl(Z+di);p[3][k]=cl(Z-di);}}
   for(int i=0;i<16;i++){int q=((lo>>(16+i)&1)<<1)|(lo>>i&1);for(int k=0;k<3;k++)o[i*3+k]=p[q][k];}return;}
  if(modo==3){int O[3],H[3],V[3];O[0]=b[0]>>1&63;O[1]=((b[0]&1)<<6)|(b[1]>>1&63);O[2]=((b[1]&1)<<5)|(b[2]&0x18)|((b[2]&3)<<1)|(b[3]>>7);H[0]=((b[3]>>2&31)<<1)|(b[3]&1);H[1]=b[4]>>1;H[2]=((b[4]&1)<<5)|(b[5]>>3);V[0]=((b[5]&7)<<3)|(b[6]>>5);V[1]=((b[6]&31)<<2)|(b[7]>>6);V[2]=b[7]&63;
   #define X6(v) ((v)<<2|(v)>>4)
   #define X7(v) ((v)<<1|(v)>>6)
   for(int k=0;k<3;k++){if(k==1){O[k]=X7(O[k]);H[k]=X7(H[k]);V[k]=X7(V[k]);}else{O[k]=X6(O[k]);H[k]=X6(H[k]);V[k]=X6(V[k]);}}
   for(int x=0;x<4;x++)for(int y=0;y<4;y++)for(int k=0;k<3;k++)o[(x*4+y)*3+k]=cl((x*(H[k]-O[k])+y*(V[k]-O[k])+4*O[k]+2)>>2);return;}
  for(int k=0;k<3;k++){c1[k]=r[k]<<3|r[k]>>2;c2[k]=s[k]<<3|s[k]>>2;}}
 int t1=hi>>5&7,t2=hi>>2&7;
 for(int x=0;x<4;x++)for(int y=0;y<4;y++){int i=x*4+y,seg=fl?(y>1):(x>1);int*c=seg?c2:c1;const int*t=MT[seg?t2:t1];int ms=lo>>(16+i)&1,ls=lo>>i&1;int d=t[ls];if(ms)d=-d;for(int k=0;k<3;k++)o[i*3+k]=cl(c[k]+d);}
}
void decodifica(const uint8_t*d,int n,int al,uint8_t*o){int bs=al?16:8;for(int i=0;i<n;i++){uint8_t a[16],c[48];if(al)alfa(d+i*16,a);else memset(a,255,16);color(d+i*bs+(al?8:0),c);for(int k=0;k<16;k++){o[i*64+k*4]=c[k*3];o[i*64+k*4+1]=c[k*3+1];o[i*64+k*4+2]=c[k*3+2];o[i*64+k*4+3]=a[k];}}}
typedef struct{float v[16];}F16;
// lam: error cuadratico (suma en el bloque, ponderado) que se acepta por byte ahorrado
void optimiza(uint8_t*d,int n,int al,float lam,int W){
 int bs=al?16:8,of=al?8:0;uint8_t*C=malloc((size_t)n*48),*A=malloc((size_t)n*16);for(int i=0;i<n;i++){color(d+i*bs+of,C+i*48);if(al)alfa(d+i*16,A+i*16);else memset(A+i*16,255,16);}
 int ofA=1,ofC=1; // ultimo desplazamiento usado
 // ventana de medios bloques distintos
 int*VC=malloc(4*W),*VA=malloc(4*W);int nc=0,na=0,pc=0,pa=0;for(int k=0;k<W;k++)VC[k]=VA[k]=-1;
 uint8_t*oC=malloc((size_t)n*48),*oA=malloc((size_t)n*16);memcpy(oC,C,(size_t)n*48);memcpy(oA,A,(size_t)n*16);
 for(int i=0;i<n;i++){
  int mejorA=-1,mejorC=-1;
  if(al){uint8_t*a=oA+i*16;float bj=8*lam;int nuevo=1;
   #define EAF(b) ({uint8_t*z=A+(size_t)(b)*16;float e=0;for(int k=0;k<16;k++){int q=a[k]-z[k];e+=q*q;}e*1.6f;})
   if(i>=ofA){float e=EAF(i-ofA)+.25f*lam;if(e<bj){bj=e;mejorA=i-ofA;}}
   if(bj>3*lam)for(int k=0;k<W;k++){int b=VA[k];if(b<0)break;float e=EAF(b)+3*lam;if(e<bj){bj=e;mejorA=b;}}
   if(mejorA>=0){ofA=i-mejorA;nuevo=memcmp(d+i*16,d+mejorA*16,8)&&0;memcpy(d+i*16,d+mejorA*16,8);memcpy(A+i*16,A+mejorA*16,16);}
   if(mejorA<0){VA[pa]=i;pa=(pa+1)%W;}(void)nuevo;(void)na;}
  {uint8_t*c=oC+i*48;float w[16];uint8_t*a=oA+i*16;float bj=8*lam;int mx=0;for(int k=0;k<16;k++)if(a[k]>mx)mx=a[k];for(int k=0;k<16;k++){float t=a[k]/255.f;w[k]=(mx<4?.2f:.4f)+t*t*.6f;}
   float cotaR;
   #define ECF(b,tope) ({uint8_t*z=C+(size_t)(b)*48;float e=0;for(int k=0;k<16;k++){int r=c[k*3]-z[k*3],g=c[k*3+1]-z[k*3+1],l=c[k*3+2]-z[k*3+2];e+=w[k]*(.9f*r*r+1.5f*g*g+.45f*l*l);if((k&3)==3&&e>(tope))break;}e;})
   int o1=al&&mejorA>=0?i-mejorA:ofC;cotaR=bj;
   if(i>=o1){float e=ECF(i-o1,cotaR)+.25f*lam;if(e<bj){bj=e;mejorC=i-o1;}}
   if(ofC!=o1&&i>=ofC){float e=ECF(i-ofC,bj)+1.5f*lam;if(e<bj){bj=e;mejorC=i-ofC;}}
   if(bj>3*lam)for(int k=0;k<W;k++){int b=VC[k];if(b<0)break;float t=bj-3*lam;float e=ECF(b,t)+3*lam;if(e<bj){bj=e;mejorC=b;}}
   if(mejorC>=0){ofC=i-mejorC;memcpy(d+i*bs+of,d+mejorC*bs+of,8);memcpy(C+i*48,C+mejorC*48,48);}
   else{VC[pc]=i;pc=(pc+1)%W;}(void)nc;}
 }
 free(C);free(A);free(oC);free(oA);free(VC);free(VA);
}
