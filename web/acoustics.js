const rate=16000;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));

// Runtime for a separately trained model. Every invocation clears and loads
// exactly its own PCM window and copies the output from scratch memory.
function makeCommands(weights,fast,portable){
  const code=WebAssembly.validate(fast)?fast:portable;
  const api=new WebAssembly.Instance(new WebAssembly.Module(code),{env:{ln:Math.log}}).exports;
  const heap=api.memory.buffer;
  if(weights.byteLength!==270236*4)throw Error('指令模型长度错误');
  new Uint8Array(heap,api.model(),weights.byteLength).set(weights);
  const input=new Float32Array(heap,api.input(),16000);
  const output=new Float32Array(heap,api.logits(),12);
  return function predict(audio){
    input.fill(0);input.set(audio.subarray(0,16000));
    if(api.infer()*4!==weights.byteLength)throw Error('指令模型结构不匹配');
    const scores=Float32Array.from(output);
    let best=0;
    for(let i=0;i<12;i++){
      if(!Number.isFinite(scores[i]))throw Error('没有得到有效分数');
      if(scores[i]>scores[best])best=i;
    }
    api.spectrum();
    const features=Float32Array.from(new Float32Array(heap,api.features(),4800));
    return {scores,best,features};
  };
}

function makeDetector(weights){
 const F=n=>new Float32Array(n);
 let offset=0;
 const read=n=>weights.subarray(offset,(offset+=n));
 const basis=read(258*256),buf=F(640),mag=F(6*129),dft=F(258);
 function layer(channels,times,stride,width){
   const w=read(channels*width),bias=read(channels),out=F((times+2)*channels);
   return input=>{
     for(let t=0;t<times;t++){
       const ix=stride*t,base=(t+1)*channels;
       for(let k=0;k<channels;k++){
         out[base+k]=Math.max(0,bias[k]+dot(w,k*width,input,ix,width));
       }
     }
     return out;
   };
 }
 function dot(w,j,v,i,n){
   let a=0,b=0,c=0,d=0,k=0;
   for(;k+3<n;k+=4){
     a+=w[j+k]*v[i+k];b+=w[j+k+1]*v[i+k+1];
     c+=w[j+k+2]*v[i+k+2];d+=w[j+k+3]*v[i+k+3];
   }
   for(;k<n;k++)a+=w[j+k]*v[i+k];
   return (a+b)+(c+d);
 }
 const conv1=layer(128,4,129,387),conv2=layer(64,2,256,384),conv3=layer(64,1,128,192),
       conv4=layer(128,1,64,64);
 const recurrent=read(512*256),bias=read(512),out=read(128),intercept=read(1)[0];
 if(offset!==weights.length)throw Error('人声检测参数长度不匹配');
 const state=F(256),memory=F(128),gates=F(512),sigmoid=v=>1/(1+Math.exp(-v));
 function reset(){state.fill(0);memory.fill(0);buf.fill(0);}
 function push(samples){
   buf.copyWithin(0,512,576);buf.set(samples,64);
   if(samples.length<512)buf.fill(0,64+samples.length,576);
   for(let i=0;i<64;i++)buf[576+i]=buf[574-i];
   for(let t=0;t<4;t++){
     for(let k=0;k<258;k++)dft[k]=dot(basis,k*256,buf,t*128,256);
     for(let k=0;k<129;k++)mag[(t+1)*129+k]=Math.sqrt(dft[k]*dft[k]+dft[129+k]*dft[129+k]);
   }
   const y=conv3(conv2(conv1(mag)));
   const code=conv4(y.subarray(64,128));
   state.set(code.subarray(128,256),0);
   for(let i=0;i<512;i++)gates[i]=bias[i]+dot(recurrent,256*i,state,0,256);
   let logit=intercept;
   for(let i=0;i<128;i++){
     memory[i]=sigmoid(gates[i])*Math.tanh(gates[i+256])+sigmoid(gates[i+128])*memory[i];
     state[i+128]=sigmoid(gates[i+384])*Math.tanh(memory[i]);
     logit+=Math.max(0,state[i+128])*out[i];
   }
   return sigmoid(logit);
 }
 return {push,reset};
}
// Limited, smoothed gain on the detection branch only. The playback and keyword
// inputs are the original PCM. Speech can be far quieter than a preceding bump.
function makeTracker(weights){
 const vad=makeDetector(weights),buf=new Float32Array(512);
 let envelope=0,previous=1;
 function push(samples){
   let energy=0,peak=0;
   for(let i=0;i<samples.length;i++){
     const x=samples[i];energy+=x*x;peak=Math.max(peak,Math.abs(x));
   }
   envelope=Math.max(envelope*.91,Math.sqrt(energy/512),peak*.14);
   const gain=Math.max(1,Math.min(8,.033/(envelope+.00001)));
   const initial=Math.min(previous,gain),step=(gain-initial)/512;
   for(let i=0;i<samples.length;i++)buf[i]=samples[i]*(initial+step*i);
   previous=gain;
   if(samples.length<512)buf.fill(0,samples.length);
   return vad.push(buf);
 }
 function reset(){vad.reset();envelope=0;previous=1;}
 return {push,reset};
}
// Use only speech likelihood to nominate events. Refine their edges with the
// local envelope so a soft consonant or a trailing pause is easier to locate.
function voiceRegions(audio,p){
 const hop=160,n=Math.ceil(audio.length/hop),level=new Float32Array(n);
 let prev=audio[0],hp=0;
 for(let j=0;j<n;j++){
   let sum=0;
   for(let k=j*hop,end=Math.min(audio.length,k+hop);k<end;k++){
     hp=audio[k]-prev+.956*hp;prev=audio[k];sum+=hp*hp;
   }
   level[j]=10*Math.log10(1e-12+sum/hop);
 }
 const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
 const at=j=>Math.round(j*512/hop);
 const regions=[];
 function consider(left,right){
   // Require support in several 32 ms frames. Keep short single words.
   let peak=0,positive=0,moderate=0,first=-1,last=-1;
   for(let i=left;i<right;i++){
     const v=p[i];
     if(v>=.48)positive++;
     if(v>=.32)moderate++;
     if(v>=.38){if(first===-1)first=i;last=i;}
     peak=Math.max(peak,v);
   }
   if(!(positive>=3&&peak>=.58||moderate>=5&&peak>=.44))return;
   const core0=at(first),core1=Math.min(n,at(last+1));
   const from=Math.max(0,core0-19),to=Math.min(n,core1+5);
   const top=level.slice(core0,core1).sort();
   if(!top.length)return;
   const typical=top[Math.floor(.86*top.length)];
   if(typical< -83)return;
   const around=level.slice(Math.max(0,from-40),Math.min(n,to+40)).sort();
   const floor=around[Math.floor(.14*around.length)];
   const gate=Math.max(-85,typical-30,Math.min(typical-13,floor+6));
   // Remove isolated spikes before extending from the voiced centre.
   const spans=[];
   let start=-1,end=0,hits=0;
   for(let i=from;i<=to;i++){
     if(i<to&&level[i]>gate){
       if(start===-1)start=i;
       end=i+1;hits++;
     }
     if(start>=0&&(i>=end+5||i===to)){
       if(hits>=3)spans.push({start,end,hits});
       start=-1;hits=0;
     }
   }
   if(!spans.length)return;
   let firstSpan=spans.findIndex(r=>r.end>=core0-3);
   if(firstSpan<0)return;
   if(firstSpan>0&&spans[firstSpan].start-spans[firstSpan-1].end<=9&&spans[firstSpan-1].hits>=4)firstSpan--;
   const kept=spans.slice(firstSpan).filter(r=>r.start<core1);
   let group;
   function add(r){
     if(!r||r.hits<5)return;
     const a=Math.max(0,r.start-2),b=Math.min(n,r.end+3);
     const prior=regions[regions.length-1];
     if(prior&&a-prior.b<13)prior.b=Math.max(b,prior.b);
     else regions.push({a,b});
   }
   for(const r of kept){
     if(group&&r.start-group.end<20){
       group.end=r.end;group.hits+=r.hits;
     }else{add(group);group={...r};}
   }
   add(group);
 }
 let left=-1,right=-1;
 for(let i=0;i<=p.length;i++){
   if(p[i]>=.38){if(left<0)left=i;right=i+1;}
   if(left>=0&&(i>=right+4||i===p.length)){consider(left,right);left=-1;}
 }
 // Centre the word, with a small margin. A loud sound outside it or a neighbour
 // within the one-second window costs more than shifting the word off-centre.
 const last=Math.max(0,audio.length-16000);
 return regions.map(({a,b},i)=>{
   const lo=Math.max(0,Math.min(a,b-100)),hi=Math.min(Math.max(0,n-100),a);
   const centre=(a+b-100)/2;
   let start=limit(Math.round(centre),0,Math.max(0,n-100));
   if(b-a<=100){
     const values=level.slice(a,b).sort(),typical=values[Math.floor(.84*values.length)];
     let best=Infinity;
     for(let t=lo;t<=hi;t++){
       let loss=((t-centre)/35)**2;
       if(i>0)loss+=Math.max(0,regions[i-1].b-t)*.9;
       if(i+1<regions.length)loss+=Math.max(0,t+100-regions[i+1].a)*.9;
       for(let k=t;k<Math.min(n,t+100);k++){
         if(k>=a&&k<b)continue;
         const excess=limit((level[k]-typical+23)/23,0,2.5);
         loss+=excess*excess*.45;
       }
       if(loss<best){best=loss;start=t;}
     }
   }else{
     start=a;
   }
   return {from:a*hop,to:Math.min(audio.length,b*hop),start:Math.min(last,start*hop)};
 });
}
function analyseVoice(samples,params,progress){
   const detector=makeTracker(params),p=[];
   for(let k=0;k<samples.length;k+=512){
     p.push(detector.push(samples.subarray(k,k+512)));
     if(progress&&p.length%320===0)progress(k/samples.length);
   }
   return voiceRegions(samples,p);
}
function readOfflineWave(raw){
 const d=new DataView(raw);
 if(raw.byteLength<44||d.getUint32(0)!==0x52494646||d.getUint32(8)!==0x57415645)return null;
 let pos=0,bytes=0,hz=0,format=0,ch=0,bits=0,stride=0;
 for(let p=12;p+8<=raw.byteLength;){
   const id=d.getUint32(p),n=d.getUint32(p+4,true);
   p+=8;if(n>raw.byteLength-p)return null;
   if(id===0x666d7420&&n>=16){
     format=d.getUint16(p,true);ch=d.getUint16(p+2,true);hz=d.getUint32(p+4,true);
     stride=d.getUint16(p+12,true);bits=d.getUint16(p+14,true);
     if(format===65534&&n>=40)format=d.getUint16(p+24,true);
   }
   if(id===0x64617461&&n&&!pos){pos=p;bytes=n;}
   if(hz&&pos)break;
   p+=n+(n&1);
 }
 if(!pos||!bytes||ch<1||stride!==ch*bits/8||hz<1000||hz>768000)return null;
 if(format===1?![8,16,24,32].includes(bits):format!==3||![32,64].includes(bits))return null;
 const count=Math.floor(bytes/stride);if(!count)return null;
 const mono=new Float32Array(count);
 const sample=format===3?(bits===32?i=>d.getFloat32(i,true):i=>d.getFloat64(i,true)):
    bits===8?i=>(d.getUint8(i)-128)/128:
    bits===16?i=>d.getInt16(i,true)/32768:
    bits===24?i=>(d.getInt8(i+2)*65536+d.getUint16(i,true))/8388608:
    i=>d.getInt32(i,true)/2147483648;
 for(let n=0;n<count;n++){
    let v=0;for(let a=0;a<ch;a++){v+=sample(pos);pos+=bits>>3;}
    mono[n]=Number.isFinite(v)?clamp(v/ch,-1,1):0;
 }
 if(hz===rate)return mono;
 const ratio=hz/rate,cut=Math.min(1,1/ratio)*.955,half=Math.ceil(14/cut);
 const filters=new Array(256);
 function coefficients(phase){
   if(filters[phase])return filters[phase];
   const h=new Float64Array(2*half);
   let sum=0;
   for(let k=0;k<h.length;k++){
     const x=k-half+1-phase/256,angle=Math.PI*x*cut;
     sum+=h[k]=(x===0?1:Math.sin(angle)/angle)*(.5+.5*Math.cos(Math.PI*x/half));
   }
   for(let k=0;k<h.length;k++)h[k]/=sum;
   filters[phase]=h;return h;
 }
 const out=new Float32Array(Math.max(1,Math.round(count/ratio)));
 for(let i=0;i<out.length;i++){
   const x=i*ratio,start=Math.floor(x)-half+1,h=coefficients(Math.floor(x%1*256));
   let sum=0;
   for(let k=Math.max(0,-start),end=Math.min(h.length,count-start);k<end;k++)sum+=mono[start+k]*h[k];
   out[i]=sum;
 }
 return out;
}

if(typeof module!=='undefined')module.exports={makeCommands,readOfflineWave,analyseVoice};
