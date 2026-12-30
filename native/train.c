/*
 * Independent 57-character search using UCI tablet strokes, plain C. Contains no test set, published
 * string or pre-trained parameters. See web/features.js for input format.
 * clang -std=c11 -O3 -ffp-contract=off; reproducible with WebAssembly SIMD.
 */
#include <stdint.h>
#define L 57
#define K 10
#define A 93
#define N 6246
#define V 1248
#define UNIT 8192
#define QUICK 1024

/* First N are fitting data. Only check() ever reads the last V. */
struct Data { int16_t x[N+V][L]; uint8_t y[N+V]; };
static struct Data examples;
static int alphabet[A], key[L], order[L], ids[N];
static char bytes[L+1];
static double W[A][K];
static uint32_t state;
static uint16_t first_pass[L][A+3];
void *input(void) { return &examples; }
void *audit(void) { return first_pass; }
char *letters(void) {
    for(int j=0;j<L;j++) bytes[j]=(char)alphabet[key[j]];
    return bytes;
}
static uint32_t random32(void) {
    uint32_t z=state;
    z ^= z<<13; z ^= z>>17; z ^= z<<5;
    return state=z;
}
static void draw(int *arr,int size,int count) {
    for(int i=0;i<count;i++){
        int j=i+random32()%(size-i);
        int tmp=arr[i]; arr[i]=arr[j]; arr[j]=tmp;
    }
}
/* Use unsigned multiplication for the wrap operation. Never depend on
 * undefined signed overflow in C. Interpret the low bits as two's complement. */
static double signed64(uint64_t w) {
    return (w>>63? -(double)(0-w):(double)w)*0x1p-63;
}
static double signed32(uint32_t w) {
    return (w>>31? -(double)(0u-w):(double)w)*0x1p-31;
}
void init(uint32_t seed,int rule,int start) {
    state=seed?seed:1;
    int a=0;
    for(int c=32;c<=126;c++){
        if(c==34 || c==92) continue;
        alphabet[a]=c;
        uint64_t p=1; double real=1;
        for(int e=1;e<start+K;e++){
            p*=c; real*=c;
            if(e<start)continue;
            double v;
            switch(rule){
              case 1: v=signed32((uint32_t)p); break;
              case 2: v=real; break;
              case 3: v=c*e; break;
              case 4: v=c+e; break;
              case 5: v=c%e; break;
              case 6: v=c^e; break;
              case 7: v=c/e; break;
              default: v=signed64(p);
            }
            W[a][e-start]=v;
        }
        a++;
    }
    for(int j=0;j<L;j++) { order[j]=j; key[j]=random32()%A; }
    for(int i=0;i<N;i++) ids[i]=i;
}
/* Return the number of correct classifications. This function is read-only
 * with respect to the optimizer. The browser shows a fresh score per sweep. */
int check(int valid) {
    int start=valid?N:0, stop=valid?N+V:N, hits=0;
    for(int i=start;i<stop;i++){
        double s[K]={0};
        for(int j=0;j<L;j++) {
            double x=examples.x[i][j];
            for(int k=0;k<K;k++) s[k]+=x*W[key[j]][k];
        }
        int pred=0;
        for(int k=1;k<K;k++) if(s[k]<s[pred])pred=k;
        hits+=pred==examples.y[i];
    }
    return hits;
}
/* Simple experiment: 93 trials per coordinate, optimize hit count on a
 * common mini-batch. Cache scores of the other 56 features. Retain a tied
 * current letter; if a change is required use the smallest winning byte. */
static double rivals[K-1][QUICK], col[L][QUICK];
static int begin[K], limit[K];
int quick_sweep(int record) {
    draw(ids,N,QUICK); draw(order,L,L);
    int size[K]={0};
    for(int i=0;i<QUICK;i++)size[examples.y[ids[i]]]++;
    int u=0;
    for(int k=0;k<K;k++){ begin[k]=limit[k]=u; u+=size[k]; }
    for(int i=0;i<QUICK;i++){
        int b=ids[i],q=limit[examples.y[b]]++;
        for(int j=0;j<L;j++)col[j][q]=examples.x[b][j];
    }
    for(int y=0;y<K;y++)for(int k=0,r=0;k<K;k++)if(k!=y){
        for(int i=begin[y];i<limit[y];i++)rivals[r][i]=0;
        for(int j=0;j<L;j++){
            double w=W[key[j]][k]-W[key[j]][y];
            for(int i=begin[y];i<limit[y];i++)rivals[r][i]+=col[j][i]*w;
        }
        r++;
    }
    int updates=0;
    for(int t=0;t<L;t++){
        int j=order[t],old=key[j],hit[A]={0};
        for(int y=0;y<K;y++)for(int a=0;a<A;a++){
            double delta[9];
            for(int k=0,r=0;k<K;k++)if(k!=y)
                delta[r++]=(W[a][k]-W[a][y])-(W[old][k]-W[old][y]);
            int n=0;
            for(int i=begin[y];i<limit[y];i++){
                int yes=1; double f=col[j][i];
                for(int r=0;r<9;r++){
                    double gap=rivals[r][i]+f*delta[r];
                    yes &= (r<y)?(gap>0):(gap>=0);
                }
                n+=yes;
            }
            hit[a]+=n;
        }
        int best=old;
        for(int a=0;a<A;a++)if(hit[a]>hit[best])best=a;
        if(record) {
            first_pass[t][0]=j; first_pass[t][1]=old; first_pass[t][2]=best;
            for(int a=0;a<A;a++)first_pass[t][3+a]=(uint16_t)hit[a];
        }
        if(old==best)continue;
        for(int y=0;y<K;y++)for(int k=0,r=0;k<K;k++)if(k!=y){
            double d=(W[best][k]-W[best][y])-(W[old][k]-W[old][y]);
            for(int i=begin[y];i<limit[y];i++)rivals[r][i]+=col[j][i]*d;
            r++;
        }
        key[j]=best;updates++;
    }
    return updates;
}

/*
 * Stronger alternative to quick_sweep(), for the fixed int64 11..20 rule.
 * On every new batch keep all 9 score differences, grouped by target.
 * Four independent lanes have a fixed addition order in native and wasm code.
 */
typedef float Vec __attribute__((vector_size(16)));
typedef int IVec __attribute__((vector_size(16)));
#define MAXV 2064
static Vec F[L][MAXV], D[9][MAXV];
static double alpha[L];
static int left[K],right[K];
static double effect;
static inline Vec splat(float x){return (Vec){x,x,x,x};}
static inline Vec high(Vec x,Vec y){
#ifdef __wasm_simd128__
    return __builtin_wasm_pmax_f32x4(x,y);
#else
    IVec mask=x>y;
    return (Vec)((mask&(IVec)x)|(~mask&(IVec)y));
#endif
}
static inline Vec low(Vec x,Vec y){
#ifdef __wasm_simd128__
    return __builtin_wasm_pmin_f32x4(x,y);
#else
    IVec mask=x<y;
    return (Vec)((mask&(IVec)x)|(~mask&(IVec)y));
#endif
}
/* Warm-up: reduce the large component many features share with f[0].
 * This auxiliary transform is learned only from the fitting rows. */
void center(double keep) {
    int64_t sum[L]={0};
    for(int i=0;i<N;i++)for(int j=0;j<L;j++) sum[j]+=examples.x[i][j];
    for(int j=0;j<L;j++)alpha[j]=sum[j]/(double)sum[0];
    effect=keep;
}
static inline float change(int a,int old,int y,int k){
    return (float)((W[a][y]-W[a][k])-(old<0?0.:W[old][y]-W[old][k]));
}
static void replace(int j,int a,int old){
    for(int y=0;y<K;y++)for(int k=0,r=0;k<K;k++)if(k!=y){
        Vec w=splat(change(a,old,y,k));
        for(int i=left[y];i<right[y];i++)D[r][i]+=F[j][i]*w;
        r++;
    }
    key[j]=a;
}
static void batch(int n,int warm){
    draw(ids,N,n);
    int count[K]={0},head[K];
    for(int i=0;i<n;i++) count[examples.y[ids[i]]]++;
    int len=0;
    for(int y=0;y<K;y++){
        left[y]=len; head[y]=len*4;
        right[y]=len+=(count[y]+3)/4;
    }
    for(int j=0;j<L;j++)for(int y=0;y<K;y++)if(count[y]%4)F[j][right[y]-1]=splat(0);
    for(int i=0;i<n;i++){
        int b=ids[i], p=head[examples.y[b]]++;
        double base=examples.x[b][0];
        for(int j=0;j<L;j++){
            double value=examples.x[b][j];
            if(warm)value-=base*alpha[j]*(j<3?1-effect:1);
            F[j][p/4][p%4]=(float)(value/UNIT);
        }
    }
    for(int r=0;r<9;r++)for(int i=0;i<len;i++)D[r][i]=splat(0);
    for(int j=0;j<L;j++)replace(j,key[j],-1);
}
/* A positive gap means that the target score is lower than all its rivals.
 * Minimize clipped hinge loss min(2m, max(0,m-gap)); the zero-filled padding
 * at class boundaries adds the same constant to every possible choice. */
static inline float penalty(int j,int a,int y,float m){
    Vec h[9];
    for(int k=0,r=0;k<K;k++)if(k!=y)h[r++]=splat(change(a,key[j],y,k));
    Vec sum=splat(0);
    for(int i=left[y];i<right[y];i++){
        Vec x=F[j][i], z=D[0][i]+x*h[0];
        for(int r=1;r<9;r++) z=high(z,D[r][i]+x*h[r]);
        sum+=low(splat(2*m),high(splat(0),z+splat(m)));
    }
    return (sum[0]+sum[1])+(sum[2]+sum[3]);
}
/* A small preference perturbation early in the search keeps it mobile.
 * The sum of 4 independent U(-1,1) draws has mean zero. */
static double noise(void){
    double x=0;
    for(int k=0;k<4;k++)x+=(random32()+.5)*0x1p-31-1;
    return x;
}
int fine_sweep(int n,int warm,double m,double temp) {
    if(n<=0||n>N)return -1;
    batch(n,warm);draw(order,L,L);
    int updated=0;
    for(int t=0;t<L;t++){
        int j=order[t];
        float loss[A]={0};
        for(int y=0;y<K;y++) for(int a=0;a<A;a++)loss[a]+=penalty(j,a,y,(float)m);
        int best=key[j]; double cost=1e99;
        for(int a=0;a<A;a++){
            double v=loss[a]+n*temp*noise();
            if(v<cost || (v==cost && a==key[j])){best=a;cost=v;}
        }
        if(best!=key[j]){replace(j,best,key[j]);updated++;}
    }
    return updated;
}
/* Restore the original features. Fit the first three letters to cancel the
 * common component. An offset shared by all classes cannot change argmin.
 * Columns 1 and 2 (zero-based) are identical, so b<=c loses no solutions. */
void restore(void){
    double bias[K]={0};
    for(int j=3;j<L;j++)for(int k=0;k<K;k++)bias[k]+=alpha[j]*W[key[j]][k];
    for(int j=0;j<3;j++)for(int k=0;k<K;k++)bias[k]-=effect*alpha[j]*W[key[j]][k];
    double best=1e99;
    for(int a=0;a<A;a++)for(int b=0;b<A;b++){
        double partial[K];
        for(int k=0;k<K;k++) partial[k]=bias[k]+W[a][k]+alpha[1]*W[b][k];
        for(int c=b;c<A;c++){
            double loss=0,sum=0;
            for(int k=0;k<K;k++){
                double t=partial[k]+alpha[2]*W[c][k];
                sum+=t;loss+=t*t;
            }
            loss-=sum*sum/K;
            if(loss<best){best=loss;key[0]=a;key[1]=b;key[2]=c;}
        }
    }
}

/* Final touch: for one pair of positions, screen candidate pairs cheaply,
 * confirm 32 finalists on the full mini-batch, and always keep the incumbent
 * as a fallback. The first 16 rows per digit are random, not selected errors. */
#define B 32
#define PAIRS 1488
static inline float joint_penalty(int j,int a,int h,int b,int y,float m,int coarse){
    Vec da[9],db[9];
    for(int k=0,r=0;k<K;k++)if(k!=y){
        da[r]=splat(change(a,key[j],y,k));
        db[r++]=splat(change(b,key[h],y,k));
    }
    Vec sum=splat(0);
    int stop=right[y];
    if(coarse && stop>left[y]+4)stop=left[y]+4;
    for(int i=left[y];i<stop;i++){
        Vec f=F[j][i], g=F[h][i];
        Vec z=D[0][i]+f*da[0]+g*db[0];
        for(int r=1;r<9;r++)z=high(z,D[r][i]+f*da[r]+g*db[r]);
        sum+=low(splat(2*m),high(splat(0),z+splat(m)));
    }
    return (sum[0]+sum[1])+(sum[2]+sum[3]);
}
int pair_sweep(int n,double margin) {
    if(n<=0||n>N)return -1;
    batch(n,0);draw(order,L,L);
    int updated=0;
    for(int t=0;t<L;t++){
        int j=order[t],h=random32()%(L-1);
        if(h>=j)h++;
        int u[PAIRS],v[PAIRS];
        for(int q=0;q<PAIRS;q++){
            u[q]=q%A;v[q]=random32()%A;
            if(q<A)v[q]=key[h];
            if(q>=A&&q<2*A){u[q]=key[j];v[q]=q-A;}
        }
        int shortlist[B-1]={0}; float val[B-1];
        for(int s=0;s<B-1;s++)val[s]=1e30f;
        for(int q=0;q<PAIRS;q++){
            float loss=0;
            for(int y=0;y<K;y++)loss+=joint_penalty(j,u[q],h,v[q],y,(float)margin,1);
            if(loss>=val[B-2])continue;
            int k=B-2;
            while(k>0&&val[k-1]>loss){val[k]=val[k-1];shortlist[k]=shortlist[k-1];k--;}
            val[k]=loss;shortlist[k]=q;
        }
        int a=key[j],b=key[h];
        float best=0;
        for(int y=0;y<K;y++)best+=joint_penalty(j,a,h,b,y,(float)margin,0);
        for(int s=0;s<B-1;s++){
            int q=shortlist[s];float loss=0;
            for(int y=0;y<K;y++)loss+=joint_penalty(j,u[q],h,v[q],y,(float)margin,0);
            if(loss<best){a=u[q];b=v[q];best=loss;}
        }
        if(a!=key[j]){replace(j,a,key[j]);updated++;}
        if(b!=key[h]){replace(h,b,key[h]);updated++;}
    }
    return updated;
}

/* Validation display for warm-up only. It cannot change any search state. */
int check_warm(void){
    int hits=0;
    for(int i=N;i<N+V;i++){
        double s[K]={0};
        for(int j=0;j<L;j++){
            double x=examples.x[i][j]-examples.x[i][0]*alpha[j]*(j<3?1-effect:1);
            for(int k=0;k<K;k++)s[k]+=x*W[key[j]][k];
        }
        int pred=0;for(int k=1;k<K;k++)if(s[k]<s[pred])pred=k;
        hits+=pred==examples.y[i];
    }
    return hits;
}
