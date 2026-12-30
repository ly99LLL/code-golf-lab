'use strict';
const $=id=>document.getElementById(id);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const put=(id,text)=>{$(id).textContent=text;};
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const fmt=(x,places=0)=>x.toLocaleString('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
const linkOut=' target="_blank" rel="noopener noreferrer"';
const repoURL='https://github.com/ly99LLL/code-golf-lab';
const original='https://github.com/Trinkle23897/beating-neural-nets/tree/bbf62bc062c414a93d293769867ca0a9adfae2ae';
const themes=[
 {id:'digits',tag:'手写数字',subtitle:'自己写一个 0，比较居中前后。',lines:['写个 7，','能认对吗？'],action:'写个数字',kind:'手写识别',title:'写一个数字，它会猜几？',lead:'直接写就能替换示例。也可选轻量版，开关“自动居中”，看 0 和 6 怎样切换。'},
 {id:'language',tag:'语种识别',subtitle:'前往 micro-langid，看字符怎样投票。',lines:['一行字，','哪种语言？'],external:true,href:'https://github.com/krisgale34/micro-langid',action:'看原作',kind:'micro-langid'},
 {id:'speech',tag:'语音指令',subtitle:'听一听 stop 和 up，也可以自己说。',lines:['只听一秒，','认得出 stop？'],action:'试试语音',kind:'英语指令',title:'你说的是 stop，还是 up？',lead:'点“试听 stop”或“试听 up”，观察声音和判断如何变化。想试自己的声音，可以手动开始和结束录音。'},
 {id:'vision',tag:'图像取块',subtitle:'挪动一格，看看哪部分能重复使用。',lines:['看一张图，','先看哪里？'],action:'移动取景框',kind:'取块示意',title:'为什么相邻两块有三列相同？',lead:'点一下照片，金框就会跟到那里。点“下一格”看窗口如何移动。这里可以试取块和遮挡，不运行原作者的千类模型。'},
 {id:'pen',tag:'机械手转笔',subtitle:'拖动时间轴，放慢看手指如何交接。',lines:['五根手指，','怎样转笔？'],action:'看动作回放',kind:'三维回放',title:'转笔时，手指怎样交接？',lead:'手指夹得太紧，笔转不起来。松得太早，笔就会掉。这里回放宇树 Dex5s 的参考动作。点“下一次换指”，看看哪根手指最接近笔。'},
 {id:'go',tag:'十九路围棋',subtitle:'前往翁家翌的项目，查看棋手与评测。',lines:['下一手，','落在哪里？'],external:true,href:original+'/go',action:'看原作',kind:'Skill19'}
];
const definitions=[0,2,3,4,1,5].map(i=>themes[i]);
const extra=[
 {id:'search',tag:'字符搜索',title:'从零开始，找出 57 个字符',lead:'点“开始搜索”体验快速版，或点“复现首页字符”重跑深入搜索。它用笔迹练习，逐个替换字符。分数和字符都在本机算出。'},
 {id:'notes',tag:'原理与试玩',title:'一串字符怎么认出手写的 0？',lead:'从首页的同一个 0 出发，依次看清图像怎样变成数字、字符怎样决定权重，以及搜索时怎样少算几步。'},
 {id:'credits',tag:'制作与致谢',title:'谁做了什么？',lead:'ly99LLL 策划和制作了这个交互项目，使用 AI 辅助编程、训练、测试和撰写说明。原作者、数据提供者与本项目的贡献分别列在下面。'}
];
const pages=Object.fromEntries([...definitions,...extra].map(q=>[q.id,q]));
const simd=typeof WebAssembly==='object'&&WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
const labs={},modules={digits:['digits'],search:['digits','search'],speech:['acoustics','speech'],vision:['patch','vision'],pen:['hand-view','pen'],notes:['notes'],credits:['notes']};
const view=$('activeLab'),home=$('home'),lesson=$('lesson');
const carousel=mountSpotlight($('spotSlot'),definitions);
for(const [i,item] of definitions.entries()){
  const a=node('a',null,'tile tile-'+item.id);a.href=item.href||'#'+item.id;
  if(item.external){a.rel='noopener noreferrer';a.target='_blank';a.classList.add('external');}
  a.innerHTML='<div class="tileTop"><span>0'+(i+1)+'</span><small>'+(item.external?'看原作 ↗':'可试玩')+'</small></div><div class="tileArt">'+spotArt(item.id)+'</div><div class="tileTitle"><b>'+item.tag+'</b><span aria-hidden="true">'+(item.external?'↗':'→')+'</span></div><p>'+item.subtitle+'</p>';
  $(item.external?'sources':'topics').append(a);
}
let active,homeY=0,here='';
async function route(){
  let id=location.hash.slice(1);
  if(id==='content'){$('content').focus();return;}
  const menu=id==='menu';
  if(!Object.hasOwn(modules,id))id='home';
  if(id!=='home')stopPreview();
  const scrollMenu=()=>{if(here==='home'&&location.hash==='#menu')$('menu').scrollIntoView({block:'start'});};
  if(id===here&&id==='home'){if(menu)scrollMenu();else window.scrollTo(0,0);return;}
  if(here==='home')homeY=scrollY;
  here=id;
  $('shareMsg').hidden=true;
  put('copyPage','复制本页链接');
  active?.abort();
  const session=active=new AbortController(),signal=session.signal;
  const front=id==='home';lesson.dataset.name=id;
  home.hidden=!front;lesson.hidden=front;carousel.show(front);
  view.replaceChildren();
  const goal=['credits','notes'].includes(id)?id:'menu';
  for(const a of $$('.top nav a'))a.hash==='#'+goal?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
  document.title=front?'乱码实验室 · 原理与试玩':pages[id].tag+' · 乱码实验室';
  window.scrollTo(0,front?homeY:0);
  if(front){if(menu)requestAnimationFrame(scrollMenu);return;}
  const item=pages[id];put('sectionId',item.tag);put('pageTitle',item.title);put('pageLead',item.lead);
  $('sourceLink').hidden=id==='credits';
  $('nextLinks').replaceChildren();
  const order=['notes','search','digits','speech','vision','pen','credits','home'];
  const next=order[order.indexOf(id)+1];
  for(const k of (next==='home'?['home']:['home',next])){
    const a=node('a',k==='home'?'← 回到首页':pages[k].tag+' →');
    a.href='#'+k;$('nextLinks').append(a);
  }
  view.setAttribute('aria-busy','true');view.append(node('p','正在载入本项实验…','waiting'));
  try{
    await Promise.all(modules[id].map(loadCode));
    if(signal.aborted)return;
    view.replaceChildren();
    await labs[id]({signal,view});
    if(!signal.aborted)view.setAttribute('aria-busy','false');
  }catch(error){
    if(signal.aborted)return;
    view.setAttribute('aria-busy','false');
    const again=node('button','重新加载','button');again.onclick=()=>route();
    view.replaceChildren(node('p','载入中断。请检查浏览器或重新打开文件。'+error.message,'error'),again);
    console.error(error);
  }
}
if('scrollRestoration'in history)history.scrollRestoration='manual';
addEventListener('hashchange',route);
addEventListener('pagehide',()=>{active?.abort();carousel.show(false);});
addEventListener('pageshow',e=>{if(e.persisted){here='';route();}});

function scoreRows(target,scores,names,number=3){
  const low=Math.min(...scores),span=Math.max(...scores)-low||1;
  const items=Array.from(scores,(v,i)=>[i,v]).sort((a,b)=>b[1]-a[1]).slice(0,number);
  const host=document.createDocumentFragment();
  for(const [i,v]of items){
    const row=node('div'),bar=node('i'),fill=node('b');
    fill.style.width=100*(v-low)/span+'%';bar.append(fill);
    row.append(node('span',names?names[i]:i),bar,node('strong',v.toFixed(2)));host.append(row);
  }
  target.replaceChildren(host);
}
function selectOne(scope,attr,key){
  for(const target of scope.querySelectorAll('['+attr+']'))target.setAttribute('aria-pressed',String(target.getAttribute(attr)===key));
}
const el=$;
$('copyPage').onclick=async()=>{
  const url=new URL('https://ly99lll.github.io/code-golf-lab/'),which=here,scope=active;
  url.hash=which==='home'?'':which;
  url.search='';
  const msg=$('shareMsg');
  msg.hidden=true;
  try{
    await navigator.clipboard.writeText(url.href);
    if(scope!==active)return;
    put('copyPage','链接已复制');
    setTimeout(()=>{if(scope===active)put('copyPage','复制本页链接');},3000);
  }catch{
    if(scope!==active)return;
    const field=node('input');
    field.value=url.href;field.readOnly=true;field.setAttribute('aria-label','本页链接');
    msg.hidden=false;msg.replaceChildren('请选择并复制下方链接',field);
    field.focus();field.select();
  }
};

// One tap plays only the credited example. No microphone or model is needed here.
const preview=$('sampleStop'),previewWave=$('sampleWave');
let previewAudio=null;
for(const peak of lessonData.peaks){
  const bar=node('i');bar.style.height=Math.max(10,peak)+'%';previewWave.append(bar);
}
function stopPreview(failed=false){
  previewAudio?.stop();previewAudio=null;
  preview.setAttribute('aria-pressed','false');
  put('sampleLabel','试听 stop');
  $('sampleHint').hidden=!failed;
  if(failed){
    const save=node('a','保存 stop 原声（WAV）');
    save.id='saveStop';save.download='stop.wav';save.href=resourceURL('assets/audio/stop.wav','audio/wav');
    $('sampleHint').replaceChildren('浏览器限制了播放。',save,'，或点“语音识别”看结果。');
  }
}
preview.onclick=()=>{
  if(previewAudio){stopPreview();return;}
  preview.setAttribute('aria-pressed','true');
  put('sampleLabel','停止试听');
  $('sampleHint').hidden=true;
  previewAudio=playClip('assets/audio/stop.wav',null,stopPreview);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview();});
addEventListener('pagehide',()=>stopPreview());
document.addEventListener('DOMContentLoaded',()=>{
  study.boot();
  route();
  const hint=$('previewHint');
  if(hint)hint.hidden=true;
},{once:true});
