/* Shared by browser worker and Node. No answer string or test images. */
async function searchModel(wasm, data, cfg, onTick=()=>{}) {
  if(data.byteLength!==861810) throw new Error("Wrong training file length");
  const {instance:{exports:s}}=await WebAssembly.instantiate(wasm);
  new Uint8Array(s.memory.buffer,s.input(),861810).set(new Uint8Array(data));
  const letters=()=>String.fromCharCode(...new Uint8Array(s.memory.buffer,s.letters(),57));
  const {seed,rule,start,full}=cfg;
  if(start!==11||![0,1,2].includes(rule)||(full&&rule!==0))throw new Error('Invalid search mode');
  if(s._initialize)s._initialize();
  const {n,warm,total,m0,end,temp,keep}=cfg;
  s.init(seed,rule,start);
  const line=[];
  const record=(step,change,phase)=>{
    const p={step,change,phase,hits:s.check(1),key:letters()};
    if(phase==='warm')p.aux=s.check_warm();
    line.push(p);onTick(p);
  };
  record(0,0,'initial');
  let audit=[];
  if(!full){
    for(let i=1;i<=12;i++){
      const changed=s.quick_sweep(i===1);
      if(i===1) {
        const v=new Uint16Array(s.memory.buffer,s.audit(),57*96);
        audit=Array.from({length:57},(_,j)=>Array.from(v.subarray(j*96,j*96+96)));
      }
      record(i,changed,'quick');
    }
  } else {
    s.center(keep);
    for(let i=0;i<total;i++){
      const first=i<warm;
      if(i===warm)s.restore();
      const t=first?i/warm:(i-warm)/(total-warm-1);
      const m=first?m0*(1-.35*t):end+(.72*m0-end)*(1-t);
      const cooling=Math.max(0,1-t/.92);
      const amp=temp*(cooling*cooling)*(first?1:.12);
      const changed=s.fine_sweep(n,+first,m,amp);
      if(changed<0)throw new Error('Batch size');
      record(i+1,changed,first?'warm':'fine');
    }
    for(let i=0;i<16;i++){
      const changed=s.pair_sweep(4096,.14-(.14-.045)*(i/15));
      record(total+i+1,changed,'pair');
    }
  }
  const best=full?line.slice(total).reduce((b,x)=>x.hits>b.hits?x:b):line.at(-1);
  return {cfg,line,audit,best};
}
if(typeof module!=='undefined')module.exports={searchModel};

if(typeof self!=='undefined')self.onmessage=async({data:m})=>{
 try{
   const {best}=await searchModel(m.wasm,m.data,m.cfg,step=>self.postMessage({step}));
   self.postMessage({best});
 }catch(e){self.postMessage({error:String(e.message||e)});}
};
