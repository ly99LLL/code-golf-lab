/* Stroke coordinates use the original 28 × 28 board. Keep them until pen-up:
   a small loop can disappear completely if we resize a rasterised thumbnail. */
function inkBrush(dst,x,y,r=1.71){
  const left=Math.max(0,Math.floor(x)-2),right=Math.min(28,x+3);
  for(let v=Math.max(0,Math.floor(y)-2);v<Math.min(28,y+3);v++)
    for(let u=left;u<right;u++){
      const ink=Math.max(0,Math.min(1,r-Math.hypot(u-x,v-y)));
      const i=v*28+u;
      if(ink>0)dst[i]=Math.max(dst[i],Math.round(255*ink));
    }
}
function inkLine(dst,a,b,r){
  const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.min(512,Math.max(1,Math.ceil(Math.hypot(dx,dy)*4)));
  for(let i=1;i<=n;i++)inkBrush(dst,a[0]+dx*i/n,a[1]+dy*i/n,r);
}
function rasterInk(strokes,fit=true,r=1.71){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const points of strokes)for(const [x,y] of points){
    if(!Number.isFinite(x)||!Number.isFinite(y))return null;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  const span=Math.max(x1-x0,y1-y0),out=new Uint8Array(784);
  if(fit&&span<.75)return null;
  const scale=fit?17.9/span:1;
  for(const points of strokes){
    let a;
    for(const [x,y] of points){
      const b=fit?[13.5+(x-(x0+x1)*.5)*scale,13.5+(y-(y0+y1)*.5)*scale]:[x,y];
      if(a)inkLine(out,a,b,r);else inkBrush(out,...b,r);
      a=b;
    }
  }
  return out;
}
function exampleStroke(number){
  const loop=(cx,cy,rx,ry,offset=0,span=2*Math.PI)=>Array.from({length:65},(_,i)=>{
    const a=offset+i/64*span;
    return [cx+rx*Math.cos(a)+.16*Math.cos(a*3),cy+ry*Math.sin(a)];
  });
  if(number===0)return [loop(8,10,3.4,5,-1.5,6.10).map(([x,y])=>[14.5+(x-8)*.8,15+(y-10)*.8])];
  if(number===6)return [[[16,4],[14,5],[12,7],[10,10],[8.5,14],...loop(13.5,17,5.5,6,-2.8,-6.12)]];
  return [Array.from({length:101},(_,i)=>[13.5+5.5*Math.sin(i*Math.PI/25),13.5+9*Math.sin(i*Math.PI/50)])];
}
async function makeInk(bytes,weights){
  const {instance:{exports:m}}=await WebAssembly.instantiate(bytes);m._initialize();
  const size=weights.byteLength===150056?150056:50396,count=weights.byteLength/size;
  if(!Number.isInteger(count)||count<1||count>3)throw Error('手写权重不完整');
  const mem=m.memory.buffer,buf=new Uint8Array(weights);
  for(let j=0;j<count;j++){
    new Uint8Array(mem,m.ink_blob(),size).set(buf.subarray(j*size,(j+1)*size));
    if(!m.ink_setup(j))throw Error('手写模型结构异常');
  }
  const src=new Uint8Array(mem,m.ink_input(),784),logits=new Float32Array(mem,m.ink_output(),10);
  function run(image,depth=count,shifts=false){
    if(!image||image.length!==784||!image.some(v=>v))return null;
    src.set(image);m.ink_run(0,depth,0,0);
    const scores=Float64Array.from(logits);
    if(shifts){
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
        m.ink_run(0,depth,dx,dy);
        for(let j=0;j<10;j++)scores[j]+=logits[j];
      }
      for(let j=0;j<10;j++)scores[j]/=5;
    }
    return rankInk(scores);
  }
  return {run,count,m,src};
}

function rankInk(scores){
  const order=[0,1,2,3,4,5,6,7,8,9].sort((a,b)=>scores[b]-scores[a]);
  const [best,second]=order;
  return {scores,best,second,margin:scores[best]-scores[second],order};
}
function pairInk(small,large){
  return {count:1,run(image){
    const a=small.run(image);
    if(!a)return null;
    const b=large.run(image);
    const joined=rankInk(a.scores.map((v,i)=>(v+b.scores[i])*.5));
    joined.parts=[a,b];
    return joined;
  }};
}

// UCI original tablet trajectories. Coordinates are stored losslessly as
// signed deltas. Point conversion follows the same path as a pointer event.
function openTraces(buffer){
  const raw=new Uint8Array(buffer);let at=0;
  function uint(){
    let v=0,d=1,b;
    do{
      if(at===raw.length||d>16384)throw Error('笔迹数据缺少字节');
      b=raw[at++];v+=(b&127)*d;d*=128;
    }while(b&128);
    return v;
  }
  function delta(){const t=uint();return t&1?-(t+1)/2:t/2;}
  const n=uint();
  if(n!==3498)throw Error('笔迹条数不符');
  const offsets=new Uint32Array(n),labels=new Uint8Array(n),zero=[];
  function read(draw){
    const strokes=[],count=uint();
    if(!count||count>32)throw Error('笔画数有误');
    for(let k=0;k<count;k++){
      let x=0,y=0;const points=[],size=uint();
      if(!size||size>512)throw Error('笔迹长度有误');
      for(let i=0;i<size;i++){
        x+=delta();y+=delta();
        if(draw)points.push([x*28/500-.5,27.5-y*28/500]);
      }
      if(draw)strokes.push(points);
    }
    return strokes;
  }
  for(let i=0;i<n;i++){
    labels[i]=raw[at++]&15;
    if(labels[i]>9)throw Error('手写标签有误');
    if(!labels[i])zero.push(i);
    uint();offsets[i]=at;read(false);
  }
  if(at!==raw.length)throw Error('笔迹数据长度有误');
  return {labels,n,zero,at(i){
    if(!Number.isInteger(i)||i<0||i>=n)throw RangeError('笔迹序号超出范围');
    at=offsets[i];return read(true);
  }};
}

if(typeof module!=='undefined')module.exports={rasterInk,makeInk,openTraces,pairInk,exampleStroke};
