/* Independent, offline command classifier, float32. The source, parameters,
   input alignment, training split and check code are included with this page.
   Four strides, two convolutions per residual unit, global average, 12 outputs.
   No static state of a previous recording is used as input. */
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif
__attribute__((import_module("env"),import_name("ln"))) float natural_log(float);
#define ANN(name) __attribute__((export_name(#name)))
#define ALIGN __attribute__((aligned(16)))
static float ALIGN parameters[294912],pcm[16000],scores[12];
static float ALIGN buffer_a[19200],buffer_b[19200],buffer_c[19200];
static float ALIGN re[512],im[512],power[257];
ANN(model) float *model(void){return parameters;}
ANN(input) float *input(void){return pcm;}
ANN(logits) float *logits(void){return scores;}
ANN(features) float *features(void){return buffer_a;}
static inline int bitreverse(int k){
    int y=0;
    for(int j=0;j<9;j++){y=y*2+(k&1);k>>=1;}
    return y;
}
ANN(spectrum) void spectrum(void){
    const float *window=parameters,*cosine=window+400,*sine=cosine+256,*mel=sine+256;
    float maximum=0;
    for(int f=0;f<100;f++){
        for(int j=0;j<512;j++){
            int i=f*160-200+j,k=bitreverse(j);
            re[k]=(j<400&&i>=1&&i<16000)?(pcm[i]-.94f*pcm[i-1])*window[j]:0;
            im[k]=0;
        }
        for(int width=2;width<=512;width*=2){
            int half=width/2,step=512/width;
            for(int start=0;start<512;start+=width){
                for(int j=0;j<half;j++){
                    int a=start+j,b=a+half,t=j*step;
                    float c=cosine[t],s=sine[t];
                    float x=c*re[b]-s*im[b],y=s*re[b]+c*im[b];
                    re[b]=re[a]-x;re[a]+=x;
                    im[b]=im[a]-y;im[a]+=y;
                }
            }
        }
        for(int k=0;k<257;k++)power[k]=re[k]*re[k]+im[k]*im[k];
        for(int b=0;b<48;b++){
            const float *w=mel+b*257;float e=0;
            for(int k=0;k<257;k++)e+=w[k]*power[k];
            buffer_a[48*f+b]=e;
            maximum=__builtin_fmaxf(maximum,e);
        }
    }
    float floor=maximum*1e-7f+1e-12f;
    double sum=0;
    for(int i=0;i<4800;i++){
        float z=natural_log(__builtin_fmaxf(buffer_a[i],floor));buffer_a[i]=z;sum+=z;
    }
    float mean=(float)(sum/4800.);double sq=0;
    for(int b=0;b<48;b++){
        float per=0;
        for(int i=b;i<4800;i+=48)per+=buffer_a[i]-mean;
        float m=mean+.004f*per;
        for(int i=b;i<4800;i+=48){
            float v=buffer_a[i]-m;buffer_a[i]=v;sq+=v*v;
        }
    }
    float factor=1.f/__builtin_sqrtf((float)(sq/4800.)+.7f);
    for(int i=0;i<4800;i++)buffer_a[i]*=factor;
}
/* Pack convolutions by groups of eight output channels. Boundary pixels use
   identical padding and origin as torch.nn.Conv2d(kernel_size//2 padding). */
static const float *layer(const float *ptr,const float *src,float *dst,const float *skip,
                    int h,int w,int inc,int outc,int k,int stride){
    int oh=(h+stride-1)/stride,ow=(w+stride-1)/stride;
    const float *bias=ptr;
    ptr+=outc;
    for(int group=0;group<outc;group+=8){
        const float *base=ptr+group*k*k*inc;
        for(int y=0;y<oh;y++){
            int yy=y*stride-k/2;
            int top=yy<0?-yy:0,bot=yy+k>h?h-yy:k;
            for(int x=0;x<ow;x++){
                int xx=x*stride-k/2;
                int left=xx<0?-xx:0,right=xx+k>w?w-xx:k;
                int dstpos=(y*ow+x)*outc+group;
#ifdef __wasm_simd128__
                v128_t a=wasm_v128_load(bias+group),b=wasm_v128_load(bias+group+4);
#else
                float acc[8];for(int m=0;m<8;m++)acc[m]=bias[group+m];
#endif
                for(int r=top;r<bot;r++){
                    const float *in=src+((yy+r)*w+xx+left)*inc;
                    const float *p=base+(r*k+left)*inc*8;
                    for(int c=0;c<(right-left)*inc;c++,p+=8){
#ifdef __wasm_simd128__
                        v128_t q=wasm_f32x4_splat(in[c]);
                        a=wasm_f32x4_add(a,wasm_f32x4_mul(q,wasm_v128_load(p)));
                        b=wasm_f32x4_add(b,wasm_f32x4_mul(q,wasm_v128_load(p+4)));
#else
                        for(int m=0;m<8;m++)acc[m]+=p[m]*in[c];
#endif
                    }
                }
#ifdef __wasm_simd128__
                if(skip){
                    a=wasm_f32x4_add(a,wasm_v128_load(skip+dstpos));
                    b=wasm_f32x4_add(b,wasm_v128_load(skip+dstpos+4));
                }
                wasm_v128_store(dst+dstpos,wasm_f32x4_max(wasm_f32x4_splat(0.f),a));
                wasm_v128_store(dst+dstpos+4,wasm_f32x4_max(wasm_f32x4_splat(0.f),b));
#else
                for(int m=0;m<8;m++){
                    float z=acc[m]+(skip?skip[dstpos+m]:0.f);dst[dstpos+m]=z>0?z:0;
                }
#endif
            }
        }
    }
    return ptr+k*k*inc*outc;
}
ANN(infer) int infer(void){
    spectrum();
    const float *p=parameters+400+512+48*257;
    const int widths[4]={16,24,40,64},blocks[4]={1,1,2,2};
    int h=100,w=48,inc=1;
    float *x=buffer_a,*z=buffer_b;
    for(int stage=0;stage<4;stage++){
        int out=widths[stage];
        p=layer(p,x,z,0,h,w,inc,out,stage?3:5,2);
        float *swap=x;x=z;z=swap;
        h=(h+1)/2;w=(w+1)/2;inc=out;
        for(int u=0;u<blocks[stage];u++){
            p=layer(p,x,buffer_c,0,h,w,inc,inc,3,1);
            p=layer(p,buffer_c,z,x,h,w,inc,inc,3,1);
            swap=x;x=z;z=swap;
        }
    }
    float pooled[64];
    for(int i=0;i<64;i++){
        float t=0;for(int k=0;k<h*w;k++)t+=x[64*k+i];
        pooled[i]=t/(h*w);
    }
    for(int i=0;i<12;i++){
        float z0=p[i];
        for(int j=0;j<64;j++)z0+=pooled[j]*p[12+i*64+j];
        scores[i]=z0;
    }
    return (int)(p+12+12*64-parameters);
}
