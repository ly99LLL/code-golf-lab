/* Quantised learned filters are unfolded once into input-major rows.
   The same channel order is used for convolution, pooling and flattening. */
#include <stdint.h>
#include <string.h>
#include <math.h>
#ifdef INK_WIDE
enum { A=24,B=32,C=48,D=64,F=96,MAXBANKS=1 };
#else
enum { A=12,B=16,C=32,D=32,F=64,MAXBANKS=3 };
#endif
enum { N=9*A+9*A*B+9*B*C+9*C*D+16*D*F+10*F,
       L=A+B+C+D+F+10, BYTES=N+8*L, CAP=N+L };
static uint8_t blob[BYTES] __attribute__((aligned(16))), pen[784];
static float params[MAXBANKS][CAP], X[28*28+10*10*C], Y[12*12*B], logits[10];
uint8_t *ink_blob(void){return blob;}
uint8_t *ink_input(void){return pen;}
float *ink_output(void){return logits;}
int ink_setup(int bank){
    const int in[]={9,9*A,9*B,9*C,16*D,F},out[]={A,B,C,D,F,10};
    if((unsigned)bank>=MAXBANKS)return 0;
    float *d=params[bank];
    const uint8_t *p=blob;
    for(int k=0;k<6;k++){
        int c=out[k];
        memcpy(d,p,c*4);d+=c;p+=c*4;
        float scales[F];memcpy(scales,p,c*4);p+=c*4;
        for(int i=0;i<in[k];i++)for(int j=0;j<c;j++)*d++=(int8_t)*p++*scales[j];
    }
    return (p-blob==BYTES && d-params[bank]<=CAP);
}
#define MAX(a,b) ((a)>(b)?(a):(b))
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
// Two neighbouring columns, four channels per SIMD lane group. Never
// change the order of the nine input taps or the per-channel additions.
// All four output widths are even. The channel blocks divide both nets.
static inline __attribute__((always_inline)) const float *conv(const float *restrict input, float *restrict out,
       const float *restrict param, const int size, const int c, const int k, const int pool){
    const float *weight=param+k;
    int w=size-2;

    enum { ts=2 };
    const int js=k%16==0?16:(k%8==0?8:12);
    for(int r=0;r<w;r++)for(int x=0;x<w;x+=ts)for(int j0=0;j0<k;j0+=js){
        v128_t s[2][4];
        #pragma clang loop unroll(full)
        for(int u=0;u<ts;u++)for(int j=0;j<js;j+=4)s[u][j/4]=wasm_v128_load(param+j0+j);
        const float *a=weight+j0;
        for(int p=0;p<3;p++){
            const float *row=input+((r+p)*size+x)*c;
            for(int i=0;i<3*c;i++,a+=k){

                #pragma clang loop unroll(full)
                for(int u=0;u<ts;u++){
                    const v128_t value=wasm_f32x4_splat(row[i+c*u]);
                    #pragma clang loop unroll(full)
                    for(int j=0;j<js;j+=4)
                      s[u][j/4]=wasm_f32x4_add(s[u][j/4],wasm_f32x4_mul(value,wasm_v128_load(a+j)));
                }
            }
        }
        #pragma clang loop unroll(full)
        for(int u=0;u<ts;u++){
            float *dest=out+(pool?((r>>1)*(w>>1)+((x+u)>>1)):(r*w+x+u))*k+j0;
            for(int j=0;j<js;j+=4){
                const v128_t low=(pool&&((u|r)&1))?wasm_v128_load(dest+j):wasm_f32x4_splat(0);
                wasm_v128_store(dest+j,wasm_f32x4_pmax(s[u][j/4],low));
            }
        }
    }
    return weight+9*c*k;
}
#else
static inline const float *conv(const float *restrict input, float *restrict out,
       const float *restrict param, const int size, const int c, const int k, const int pool){
    const float *weight=param+k;
    int w=size-2;
    for(int r=0;r<w;r++)for(int x=0;x<w;x++){
        float sums[D];
        for(int j=0;j<k;j++)sums[j]=param[j];
        const float *a=weight;
        for(int p=0;p<3;p++){
            const float *row=input+((r+p)*size+x)*c;
            for(int i=0;i<3*c;i++,a+=k){
                const float v=row[i];
                for(int j=0;j<k;j++)sums[j]+=v*a[j];
            }
        }
        float *dest=out+(pool?((r>>1)*(w>>1)+(x>>1)):(r*w+x))*k;
        if(pool&&((x|r)&1)){
            for(int j=0;j<k;j++)dest[j]=MAX(sums[j],dest[j]);
        }else{
            for(int j=0;j<k;j++)dest[j]=MAX(sums[j],0.f);
        }
    }
    return weight+9*c*k;
}
#endif
static inline const float *linear(const float *restrict x,float *restrict y,const float *p,int n,int k){
    memcpy(y,p,k*4);p+=k;
    for(int i=0;i<n;i++,p+=k)for(int j=0;j<k;j++)y[j]+=x[i]*p[j];
    return p;
}
int ink_run(int first,int end,int shiftX,int shiftY){
    if(first<0||first>=end||end>MAXBANKS||shiftX<-1||shiftX>1||shiftY<-1||shiftY>1)return -1;
    for(int i=0;i<784;i++){
        int x=i%28-shiftX,y=i/28-shiftY;
        X[i]=((unsigned)x<28 && (unsigned)y<28)?pen[28*y+x]*(1.f/255):0.f;
    }
    memset(logits,0,sizeof(logits));
    for(int b=first;b<end;b++){
        const float *p=params[b];
        float firstOut[26*26*A];
        p=conv(X,firstOut,p,28,1,A,0);
        p=conv(firstOut,Y,p,26,A,B,1);
        p=conv(Y,X+784,p,12,B,C,0);
        p=conv(X+784,Y,p,10,C,D,1);
        p=linear(Y,X+784,p,16*D,F);
        for(int i=0;i<F;i++)X[784+i]=MAX(X[784+i],0.f);
        linear(X+784,Y,p,F,10);
        for(int j=0;j<10;j++)logits[j]+=Y[j];
    }
    int arg=0;
    for(int j=0;j<10;j++){
        logits[j]/=end-first;
        if(logits[j]>logits[arg])arg=j;
    }
    return arg;
}
