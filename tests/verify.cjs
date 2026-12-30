/* Public tests exercise the same modules and assets as the web page.
   Node 20+ with WebAssembly SIMD. No network, microphone, GPU or downloads. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {rasterInk,makeInk,openTraces,pairInk,exampleStroke}=require('../web/ink.js');
const {makeCommands,readOfflineWave,analyseVoice}=require('../web/acoustics.js');
const {searchModel}=require('../web/search-worker.js');
const {lessonSample}=require('../tools/exhibit.cjs');
const {inkFeatures,inkKey}=require('../web/features.js');
const {patchLayout,patchBox,coverPatch,windowScales}=require('../web/patch.js');
const {decodePose,tipDistance}=require('../web/hand-view.js');
const rd=name=>fs.readFileSync(path.join(__dirname,'../assets/',name));
const binary=name=>Uint8Array.from(rd(name)).buffer;
const sha=data=>createHash('sha256').update(data).digest('hex');
const report={};

async function draw(){
  const t=openTraces(rd('ink/traces.bin'));
  assert.equal(t.n,3498);assert.equal(t.zero.length,363);
  assert.throws(()=>t.at(t.n),RangeError);
  assert.throws(()=>openTraces(rd('ink/traces.bin').subarray(0,-1)));
  assert.equal(rasterInk([]),null);
  assert.equal(rasterInk([[[3,3],[3.01,3.01]]]),null);
  assert.equal(rasterInk([[[7,5],[NaN,9]]]),null);
  const models=[];
  for(const [file,which,program] of [['ink','e','inkwasm'],['inkd','f','inkwide']]){
    const weights=rd('ink/'+file+'.bin');
    assert.equal(sha(weights),require('../evidence/training-'+which+'.json').sha256);
    const fast=await makeInk(rd('ink/'+program+'.wasm'),weights);
    const base=await makeInk(rd('ink/'+program+'Base.wasm'),weights);
    assert.equal(fast.run(new Uint8Array(784)),null);
    for(let k=0;k<t.n;k+=29){
      const img=rasterInk(t.at(k));
      assert.equal(fast.run(img).best,base.run(img).best);
    }
    models.push(fast);
  }
  const [e,f]=models;
  assert.equal(e.run(rasterInk(t.at(13),false)).best,6);
  assert.equal(e.run(rasterInk(t.at(13))).best,0);
  const pair=pairInk(e,f);
  for(const d of [0,6,8]){
    const s=exampleStroke(d),v=rasterInk(s);
    assert.equal(pair.run(v).best,d);
    for(const m of [.5,1,2,3]){
      const moved=s.map(line=>line.map(([x,y])=>[x*m+4,y*m-3]));
      const im=rasterInk(moved);
      assert.ok(Math.max(...v.map((x,i)=>Math.abs(x-im[i])))<=1);
    }
    assert.equal(inkFeatures(v)[0],8192);
  }
  const stats=['light','wide','both'].map(name=>({name,raw:0,fit:0,zero:0}));
  for(let k=0;k<t.n;k++){
    const strokes=t.at(k),label=t.labels[k];
    for(const fit of [false,true]){
      const q=pair.run(rasterInk(strokes,fit));
      [q?.parts[0],q?.parts[1],q].forEach((p,i)=>{
        if(p?.best!==label)return;
        stats[i][fit?'fit':'raw']++;
        if(fit&&label===0)stats[i].zero++;
      });
    }
  }
  assert.deepEqual(stats.map(x=>x.fit),[3457,3458,3460]);
  assert.deepEqual(stats.map(x=>x.zero),[363,363,363]);
  assert.equal(stats[0].raw,2114);assert.equal(stats[2].raw,2192);
  report.ink={test:t.n,zero:t.zero.length,stats};
}

async function search(){
  const data=rd('ink/learn.bin'),result=[];
  const trace=openTraces(rd('ink/traces.bin'));
  for(const [rule,full,initial,hits,step] of [[0,false,176,751,12],[1,false,118,682,12],[2,false,130,130,12],[0,true,176,968,137]]){
    const cfg={rule,seed:57,full,start:11,n:2048,warm:100,total:136,m0:.38,end:.07,temp:.003,keep:.15};
    const {best,line}=await searchModel(rd('ink/search.wasm'),data,cfg);
    assert.equal(line.length,full?153:13);
    assert.equal(line[0].hits,initial);
    assert.equal(best.hits,hits);assert.equal(best.step,step);
    if(full)assert.deepEqual(lessonSample(best,line),require('../web/lesson-data.js'));
    for(const row of line){
      assert.equal(row.key.length,57);
      for(const c of row.key)assert.ok(c>=' '&&c<='~'&&![34,92].includes(c.charCodeAt(0)));
    }
    if(!full){
      const scalar=await searchModel(rd('ink/searchBase.wasm'),data,cfg);
      assert.equal(scalar.best.key,best.key);
      assert.equal(scalar.best.hits,hits);
    }
    // Independent JS application of the selected key on the 14 test writers.
    // No labels from this group reach the search, even during model selection.
    let test=0;
    for(let i=0;i<trace.n;i++){
      const {best:prediction}=inkKey(rasterInk(trace.at(i)),best.key,rule);
      if(rule===2)assert.equal(prediction,0);
      test+=Number(prediction===trace.labels[i]);
    }
    result.push({rule:['int64','int32','real'][rule],rounds:line.length-1,initial,validation:hits,step,test});
  }
  report.search={seed:57,training:6246,validation:1248,test:3498,result};
}
function speech(){
  const weights=rd('audio/commands.f32'),base=rd('audio/commands-base.wasm'),fast=rd('audio/commands.wasm');
  assert.equal(sha(weights),require('../evidence/commands.json').model_sha256);
  const stop=readOfflineWave(binary('audio/stop.wav')),up=readOfflineWave(binary('audio/up.wav'));
  const detector=new Float32Array(binary('audio/silero.f32'));
  const together=new Float32Array(38000);
  together.set(stop);together.set(up,22000);
  const tracks=analyseVoice(together,detector);
  assert.equal(tracks.length,2);assert.ok(tracks[0].to<tracks[1].from);
  for(const wasm of [fast,base]){
    const predict=makeCommands(weights,wasm,base);
    const a=predict(stop),b=predict(up);
    assert.equal(a.best,8);assert.equal(b.best,2);
    assert.deepEqual(tracks.map(({start})=>predict(together.slice(start,start+16000)).best),[8,2]);
    for(let i=0;i<20;i++){
      const part=up.subarray(0,i*60+1);
      const short=predict(part),padded=new Float32Array(16000);
      padded.set(part);
      assert.deepEqual(short,predict(padded));
      assert.deepEqual(predict(stop),a);assert.deepEqual(predict(up),b);
    }
  }
  assert.equal(0,analyseVoice(new Float32Array(24000),detector).length);
  report.speech={recordings:['stop','up'],pair:tracks,rate:16000};
}
function patches(){
  let cases=0;
  for(const [w,h]of [[480,720],[720,480],[480,480],[480,560],[640,480]]){
    for(const level of windowScales.keys()){
      for(let y=-1;y<=h+50;y+=19)for(let x=-1;x<=w+50;x+=17){
        const q=patchLayout(w,h,level,x,y);
        const box=patchBox({w,h},q);
        assert.ok(q.index>=1&&q.index<=q.total);
        assert.ok(box.x>=0&&box.r<=w&&box.y>=0&&box.b<=h);
        assert.ok(box.r>box.x&&box.b>box.y);
        assert.equal(q.far.length,16);
        for(const [a,b]of q.far)assert.ok(q.x+a>=0&&q.x+a<q.cols&&q.y+b>=0&&q.y+b<q.rows);
        const next=patchLayout(w,h,level,q.cx+q.d*q.next,q.cy);
        assert.equal(Math.abs(q.x-next.x),1);assert.equal(q.y,next.y);
        cases++;
      }
    }
  }
  const rgb=new Uint8Array(9*11*3).fill(9);
  const cov=coverPatch({rgb,w:9},{x:2,y:3,r:7,b:8},[3,5,7]);
  for(let y=0;y<11;y++)for(let x=0;x<9;x++)for(let c=0;c<3;c++)
    assert.equal(cov[3*(y*9+x)+c],x>=2&&x<7&&y>=3&&y<8?[3,5,7][c]:9);
  assert.ok(rgb.every(i=>i===9));
  report.patches={scales:windowScales.length,cases};
}
function motion(){
  const {step,clips}=JSON.parse(rd('motion/index.json'));
  assert.equal(step,.02);assert.equal(clips.length,10);
  let frames=0;
  for(const clip of clips){
    const data=binary('motion/'+clip.id+'.bin');
    assert.equal(sha(new Uint8Array(data)),clip.sha256);
    assert.equal(data.byteLength,clip.frames*138);
    const track=new Int16Array(data),near=new Set();
    assert.throws(()=>decodePose(track,clip.frames),RangeError);
    for(let k=0;k<clip.frames;k++){
      const p=decodePose(track,k),d=tipDistance(p);
      const len=Math.hypot(...p[21].map((x,i)=>x-p[22][i]));
      assert.ok(Math.abs(len-230)<.018);
      assert.ok(d.every(x=>Number.isFinite(x)&&x>=0));
      near.add(d.indexOf(Math.min(...d)));frames++;
    }
    assert.ok(near.size>1);
  }
  assert.equal(frames,6702);
  report.motion={frames,clips:clips.length};
}
(async()=>{
  speech();patches();motion();await draw();await search();
  const output=JSON.stringify(report,null,2)+'\n';
  if(process.argv.includes('--save'))fs.writeFileSync(path.join(__dirname,'../evidence/public-checks.json'),output);
  else assert.deepEqual(report,require('../evidence/public-checks.json'));
  console.log(output);
})().catch(e=>{console.error(e);process.exitCode=1;});
