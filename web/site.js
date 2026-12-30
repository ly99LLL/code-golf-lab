'use strict';
const $=id=>document.getElementById(id);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const put=(id,text)=>{$(id).textContent=text;};
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const fmt=(x,places=0)=>x.toLocaleString('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
const linkOut=' target="_blank" rel="noopener noreferrer"';
const repoURL='https://github.com/ly99LLL/code-golf-lab';
const original='https://github.com/Trinkle23897/beating-neural-nets/tree/bbf62bc062c414a93d293769867ca0a9adfae2ae';
const definitions=[
 {id:'digits',tag:'手写数字',subtitle:'自己写一个 0，比较居中前后。',lines:['写个 7，','能认对吗？'],action:'写个数字',kind:'手写识别',title:'小小的圈，为什么像个 6？',lead:'写一个数字，或直接试“换个 0”。绿色小图就是识别器实际看到的 28 × 28 像素。'},
 {id:'language',tag:'语种识别',subtitle:'前往 micro-langid，看字符怎样投票。',lines:['一行字，','哪种语言？'],external:true,href:'https://github.com/krisgale34/micro-langid',action:'看原作',kind:'micro-langid'},
 {id:'speech',tag:'语音指令',subtitle:'挑出有声音的一秒，听它认得准不准。',lines:['只听一秒，','能听懂吗？'],action:'试试语音',kind:'英语指令',title:'你说的是 stop，还是 up？',lead:'试试公开录音，或自己说一个英语指令。录音起止由你决定，声音只在浏览器中处理。'},
 {id:'vision',tag:'图像取块',subtitle:'挪动一格，看看哪部分能重复使用。',lines:['看一张图，','先看哪里？'],action:'移动取景框',kind:'取块示意',title:'为什么相邻两块有三列相同？',lead:'点一下照片，金框就会跟到那里。点“下一格”看窗口如何移动。这里可以试取块和遮挡，不运行原作者的千类模型。'},
 {id:'pen',tag:'机械手转笔',subtitle:'拖动时间轴，放慢看手指如何交接。',lines:['五根手指，','怎样转笔？'],action:'看动作回放',kind:'三维回放',title:'转笔时，哪根手指先松开？',lead:'这是宇树 Dex5s 的动作数据。转动视角、暂停或逐帧观察，看看橙色笔的两端怎样换位。'},
 {id:'go',tag:'十九路围棋',subtitle:'前往翁家翌的项目，查看棋手与评测。',lines:['下一手，','落在哪里？'],external:true,href:original+'/go',action:'看原作',kind:'Skill19'}
];
const extra=[
 {id:'search',tag:'字符搜索',title:'从零开始，找出 57 个字符',lead:'一个字符决定十个数。试着让程序只换一个位置，保留更有用的组合。这是本项目用数位笔数据做的独立实验。'},
 {id:'notes',tag:'原理与验证',title:'少写几行，真的会更快吗？',lead:'把代码有多短、执行有多快和识别有多准分开比较。下面列出能自己动手核对的例子。'},
 {id:'credits',tag:'制作与致谢',title:'谁做了什么？',lead:'ly99LLL 策划和制作了这个交互项目，使用 AI 辅助编程、训练、测试和撰写说明。原作者、数据提供者与本项目的贡献分别列在下面。'}
];
const pages=Object.fromEntries([...definitions,...extra].map(q=>[q.id,q]));
const codeCache=new Map();
async function bytes(path,signal){
  const r=await fetch(path,{signal});
  if(!r.ok)throw Error('文件读取失败（'+r.status+'）');
  return r.arrayBuffer();
}
const simd=typeof WebAssembly==='object'&&WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
function loadCode(key){
  if(!codeCache.has(key)){
    const p=new Promise((resolve,reject)=>{
      const s=node('script');s.src='web/'+key+'.js';
      s.onload=resolve;s.onerror=()=>{codeCache.delete(key);s.remove();reject(Error('实验程序未载入'));};
      document.head.append(s);
    });codeCache.set(key,p);
  }
  return codeCache.get(key);
}
const labs={},modules={digits:['ink','features','digits'],search:['ink','features','digits','search'],speech:['acoustics','speech'],vision:['patch','vision'],pen:['hand-view','pen'],notes:['notes'],credits:['notes']};
const view=$('activeLab'),home=$('home'),lesson=$('lesson');
const carousel=mountSpotlight($('spotSlot'),[4,0,1,2,3,5].map(i=>definitions[i]));
for(const [i,item] of definitions.entries()){
  const a=node('a',null,'tile tile-'+item.id);a.href=item.href||'#'+item.id;
  if(item.external){a.rel='noopener noreferrer';a.target='_blank';a.classList.add('external');}
  a.innerHTML='<div class="tileTop"><span>0'+(i+1)+'</span><small>'+(item.external?'看原作 ↗':'可试玩')+'</small></div><div class="tileArt">'+spotArt(item.id)+'</div><div class="tileTitle"><b>'+item.tag+'</b><span aria-hidden="true">'+(item.external?'↗':'→')+'</span></div><p>'+item.subtitle+'</p>';
  $('topics').append(a);
}
let active,homeY=0,here='';
async function route(){
  let id=location.hash.slice(1);
  if(id==='content'){$('content').focus();return;}
  if(!Object.hasOwn(modules,id))id='home';
  if(id===here&&id==='home')return;
  if(here==='home')homeY=scrollY;
  here=id;
  $('shareMsg').hidden=true;
  put('copyPage','复制本页链接');
  active?.abort();
  const session=active=new AbortController(),signal=session.signal;
  const front=id==='home';
  home.hidden=!front;lesson.hidden=front;carousel.show(front);
  view.replaceChildren();
  const goal=['credits','notes'].includes(id)?id:'home';
  for(const a of $$('.top nav a'))a.hash==='#'+goal?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
  document.title=front?'乱码实验室 · 把“乱码”跑起来':pages[id].tag+' · 乱码实验室';
  window.scrollTo(0,front?homeY:0);
  if(front)return;
  const item=pages[id];put('sectionId',item.tag);put('pageTitle',item.title);put('pageLead',item.lead);
  $('sourceLink').hidden=id==='credits';
  $('nextLinks').replaceChildren();
  const order=['digits','search','speech','vision','pen','notes','credits','home'];
  const next=order[order.indexOf(id)+1];
  for(const k of (next==='home'?['home']:['home',next])){
    const a=node('a',k==='home'?'← 全部主题':'继续看'+pages[k].tag+' →');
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
    view.replaceChildren(node('p','载入中断。请检查网络与浏览器。'+error.message,'error'),again);
    console.error(error);
  }
}
if('scrollRestoration'in history)history.scrollRestoration='manual';
addEventListener('hashchange',route);
addEventListener('pagehide',()=>{active?.abort();carousel.show(false);});
addEventListener('pageshow',e=>{if(e.persisted){here='';route();}});
route();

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
  const url=new URL(location.href),which=here,scope=active;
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
