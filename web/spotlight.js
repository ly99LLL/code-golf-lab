/* A single carousel for hosted, offline, desktop and subset editions.
   Drawings are original, schematic SVGs. They are not classifier outputs. */
'use strict';
function spotArt(id){
  const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  let art='';
  if(id==='digits'){
    const points=[[71,39],[111,32],[150,38],[145,56],[132,73],[116,94],[104,116],[95,145]];
    const grid=seq(18,j=>seq(20,i=>{
      const d=Math.min(...points.slice(1).map(([x,y],k)=>{
        const [a,b]=points[k],dx=x-a,dy=y-b,t=Math.min(1,Math.max(0,((10*i-a)*dx+(10*j-b)*dy)/(dx*dx+dy*dy)));
        return Math.hypot(a+t*dx-10*i,b+t*dy-10*j);
      }));
      if(i<3||j<1)return '';
      return '<rect x="'+(i*10-4)+'" y="'+(j*10-4)+'" width="8.8" height="8.8" rx="1" fill="'+(d<17?'#91eed6':'#ceeadd')+'" opacity="'+(d<17?Math.max(.15,1-d/20):.064)+'"/>';
    }));
    art=grid+'<path class="inkLine" d="M71 39Q117 26 150 38Q151 48 134 69Q111 98 95 145" pathLength="1" fill="none" stroke="#ffcb84" stroke-linejoin="round" stroke-width="11" stroke-linecap="round"/><path d="M32 32V10H54M172 10H194V32M194 148V170H172M54 170H32V148" stroke="#97ead0" stroke-width="2" fill="none"/>';
  }else if(id==='language'){
    art=[['Hello','EN',17,20,-6,'#ffcc85'],['你好','ZH',55,66,5,'#a1ecd3'],['こんにちは','JA',29,117,-3,'#f9f6e8']].map(([word,tag,x,y,rot,col],i)=>
      '<g transform="translate('+x+' '+y+') rotate('+rot+' 73 26)"><g class="paperFall paper'+i+'"><rect width="150" height="49" rx="7" fill="'+col+'"/><text x="13" y="32" fill="#102d2b" font-size="'+(i===2?18:24)+'" font-weight="700">'+word+'</text><text x="119" y="30" font-size="12" font-family="monospace" font-weight="bold" fill="#285749">'+tag+'</text></g></g>').join('');
  }else if(id==='speech'){
    const lengths=[4,8,5,15,25,40,24,49,73,52,22,15,28,50,76,104,88,139,112,63,90,108,79,36,29,46,64,50,30,15,9,22,13,9,4];
    art='<path d="M25 20H204M25 90H204M25 160H204" stroke="#ffffff30" stroke-dasharray="2 4"/><rect x="76" y="15" width="97" height="150" fill="#78e5bf12" rx="8" stroke="#91eacc" stroke-width="1.4"/>'+
    lengths.map((h,i)=>'<rect class="ampBar" x="'+(25+i*5.25)+'" y="'+(90-h/2)+'" width="3.5" height="'+h+'" rx="1.7" fill="'+(i>9&&i<28?'#ffca84':'#91d7c0')+'" style="animation-delay:-'+(i%8)*.137+'s"/>').join('');
  }else if(id==='vision'){
    art='<g transform="translate(19 0)"><path fill="#fbc483" d="M28 89L33 9 79 37 127 36 176 13 176 96 158 142 106 168 53 147Z"/><path fill="#db7a4e" d="M37 67L39 25 69 49ZM143 46L169 26 168 70Z"/><path fill="#fff5db" d="M61 122L103 111 148 119 131 152 106 168 79 153Z"/><path fill="#263c36" d="M46 80Q58 66 87 89Q61 109 46 80M163 80Q150 66 123 89Q150 109 163 80M95 108H118L106 120Z"/><path d="M105 120V131L96 139M105 131L115 139M75 116L12 105M75 125L8 133M140 116L196 103M140 125L196 130" stroke="#284139" fill="none" stroke-width="2.5"/><g class="eyeFrame"><rect x="28" y="48" width="80" height="80" fill="#00776733" stroke="#113c34" stroke-width="5"/><path d="M48 48V128M68 48V128M88 48V128M28 68H108M28 88H108M28 108H108" stroke="#faffdf" opacity=".82" /><rect x="28" y="48" width="80" height="80" fill="none" stroke="#baffe5" stroke-width="3"/></g></g>';
  }else if(id==='go'){
    art='<g transform="translate(31 7) rotate(5 83 83)"><rect width="166" height="166" rx="9" fill="#edb974"/>'+seq(9,i=>'<path d="M11 '+(11+i*18)+'H155M'+(11+i*18)+' 11V155" stroke="#57371d" stroke-width="1" opacity=".8"/>')+
      [[3,2],[3,3],[4,4],[2,3],[4,2],[5,3],[4,3],[4,5],[2,1],[3,4],[5,5],[2,4],[5,2],[6,2],[6,4],[5,4],[6,3]].map(([x,y],i)=>{
        const cx=11+x*18,cy=11+y*18;
        return '<g'+(i===16?' class="goMove"':'')+'><circle cx="'+cx+'" cy="'+(cy+2)+'" r="8.4" fill="#60370988"/><circle cx="'+cx+'" cy="'+cy+'" r="8.4" fill="'+(i%2?'#fffcf2':'#183632')+'"/>'+(i===16?'<circle cx="'+cx+'" cy="'+cy+'" r="3.7" fill="none" stroke="#ff9860" stroke-width="2"/>':'')+'</g>';
      }).join('')+'</g>';
  }else{
    art='<g transform="translate(28 14) rotate(-22 100 90)"><ellipse cx="96" cy="80" rx="89" ry="34" fill="none" stroke="#94e5c1" stroke-dasharray="4 5" stroke-width="2"/><g fill="#cde5df" stroke="#193f3a" stroke-width="3"><path d="M61 149L48 102 70 79 130 81 139 125 114 157Z"/>'+[0,1,2,3].map((i)=>'<rect x="'+(49+23*i)+'" y="'+(39-Math.sin(i)*15)+'" rx="8" width="20" height="62"/>').join('')+'<rect transform="rotate(-42 44 108)" x="38" y="66" width="23" height="67" rx="9"/></g><g class="orangeStick"><rect x="3" y="64" rx="5" width="187" height="15" fill="#ff883e"/><rect x="5" y="64" width="16" height="15" rx="3" fill="#f9f5e6"/><rect x="170" y="64" width="17" height="15" rx="3" fill="#233c36"/></g><path d="M87 80L87 62L102 60L102 81" fill="#e2eeec" stroke="#193f3a" stroke-width="2"/></g>';
  }
  return '<svg viewBox="0 0 230 180" aria-hidden="true" class="spotArt" focusable="false">'+art+'</svg>';
}
function spotSlide(item){
  const a=document.createElement('a');
  a.href=item.href||'#'+item.id;
  if(item.external){a.target='_blank';a.rel='noopener noreferrer';}
  a.className='spotIllustrated spot-'+item.id;
  a.innerHTML='<div class="spotCopy"><span class="spotTag"><i></i></span><h2></h2><span class="spotGo"></span></div>'+spotArt(item.id);
  a.querySelector('.spotTag').append(item.tag);
  a.querySelector('h2').append(item.lines[0],document.createElement('br'),item.lines[1]);
  const action=a.querySelector('.spotGo');action.textContent=item.action;
  const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');
  arrow.textContent=item.external?'↗':'→';action.append(arrow);
  return a;
}

function mountSpotlight(slot,items,{large=false,delay=5800}={}){
  if(!items.length){slot.hidden=true;return;}
  const make=(tag,cls,label)=>{
    const n=document.createElement(tag);n.className=cls;
    if(label)n.setAttribute('aria-label',label);return n;
  };
  const frame=make('section','spotShow'+(large?' spotLarge':''),'推荐实验');
  frame.setAttribute('aria-roledescription','轮播');
  slot.before(frame);
  const stage=make('div','spotWindow'),nav=make('div','spotControls');
  const number=make('span','spotCount'),pips=make('div','spotPips','切换实验');
  pips.setAttribute('role','group');
  const pause=make('button','spotPause','暂停轮播');
  pause.type='button';
  const speak=make('span','spotA11y');speak.setAttribute('aria-live','polite');
  const slides=items.map((item,i)=>{
    const link=item.element||spotSlide(item);
    const shell=make('div','spotPanel');
    shell.dataset.topic=item.id;shell.setAttribute('role','group');
    shell.setAttribute('aria-label',(i+1)+' / '+items.length+'　'+item.tag);
    shell.append(link);stage.append(shell);return shell;
  });
  const selectors=items.map((item,i)=>{
    const b=make('button','spotJump','显示'+item.tag);b.type='button';
    b.dataset.topic=item.id;b.title=item.tag;
    b.append(make('i','spotDash'));
    b.onclick=()=>change(i,i<at?-1:1,true);pips.append(b);return b;
  });
  if(!stage.contains(slot))slot.remove();
  number.setAttribute('aria-hidden','true');
  nav.append(number,pips,pause,speak);nav.hidden=items.length<2;
  frame.append(stage,nav);
  const count=slides.length,motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const wrap=i=>(i%count+count)%count;
  let at=0,paused=motion.matches,inView=true,shown=true,hover=false,hidden=false,drag=null,until=0,timer=0,tween=[],filling;
  const id=n=>String(n).padStart(2,'0');
  const offset=distance=>'translate3d('+distance+'%,0,0)';
  function clock(){
    clearTimeout(timer);filling?.cancel();
    const play=count>1&&shown&&inView&&!paused&&!hidden&&!document.hidden&&!hover&&!drag&&!stage.contains(document.activeElement);
    frame.classList.toggle('spotRunning',play);
    const label=paused?'播放轮播':'暂停轮播';
    pause.setAttribute('aria-label',label);pause.title=label;
    pause.classList.toggle('spotPlay',paused);
    if(!play)return;
    if(!motion.matches)filling=selectors[at].firstChild.animate?.([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:delay,fill:'forwards'});
    timer=setTimeout(()=>change(wrap(at+1),1),delay);
  }
  function cancelMotion(){
    for(const item of tween)item.cancel();
    tween=[];
  }
  function mark(){
    number.textContent=id(at+1)+' / '+id(count);frame.dataset.current=items[at].id;
    slides.forEach((n,i)=>{
      const on=i===at;
      n.classList.toggle('spotSelected',on);n.inert=!on;
      n.setAttribute('aria-hidden',String(!on));
      selectors[i].setAttribute('aria-pressed',String(on));
      n.style.transform='';n.style.visibility='';
    });
  }
  function change(index,dir,user=false,dx=0){
    const from=at;
    cancelMotion();at=wrap(index);mark();
    if(user)speak.textContent=items[at].tag;
    if((from!==at||dx)&&!motion.matches&&stage.animate){
      const old=slides[from],next=slides[from===at?wrap(at+dir):at];
      const slide=(n,a,b)=>n.animate([{transform:offset(a),visibility:'visible'},{transform:offset(b),visibility:'visible'}],
        {duration:dx?295:580,easing:'cubic-bezier(.22,.63,.26,1)'});
      tween=[slide(old,dx,from===at?0:-100*dir),slide(next,100*dir+dx,from===at?100*dir:0)];
    }
    clock();
  }
  pause.onclick=()=>{paused=!paused;clock();};
  frame.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||count<2)return;
    const targets={ArrowRight:at+1,ArrowLeft:at-1,Home:0,End:count-1};
    if(!Object.hasOwn(targets,e.key))return;
    e.preventDefault();
    const pos=targets[e.key],inNav=nav.contains(e.target);change(pos,pos<at?-1:1,true);
    if(inNav)selectors[at].focus({preventScroll:true});
    else slides[at].querySelector('a,button')?.focus({preventScroll:true});
  });
  stage.addEventListener('dragstart',e=>e.preventDefault());
  stage.addEventListener('click',e=>{
    if(e.detail&&performance.now()<until){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||count<2||e.target.closest('button,canvas,input'))return;
    until=0;drag={x:e.clientX,y:e.clientY,id:e.pointerId,start:performance.now(),width:stage.clientWidth,moved:false,delta:0};
    clock();
  });
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const d=e.clientX-drag.x,y=e.clientY-drag.y;
    if(!drag.moved){
      if(Math.max(Math.abs(d),Math.abs(y))<7)return;
      if(Math.abs(y)>Math.abs(d)){drag=null;clock();return;}
      drag.moved=true;cancelMotion();
      try{stage.setPointerCapture(e.pointerId);}catch{}
    }
    e.preventDefault();until=performance.now()+440;
    const dx=drag.delta=Math.min(100,Math.max(-100,d/Math.max(1,drag.width)*100));
    const side=dx<0?1:-1;
    slides.forEach((n,i)=>{
      const pos=i===at?0:i===wrap(at+side)?side:null;
      n.style.visibility=pos===null?'hidden':'visible';
      if(pos!==null)n.style.transform=offset(dx+100*pos);
    });
  }
  function end(e){
    if(!drag||drag.id!==e.pointerId)return;
    const {delta,moved,width,start}=drag;drag=null;
    if(!moved){clock();return;}
    until=performance.now()+410;
    const side=delta<0?1:-1;
    const speed=Math.abs(delta)*width/100/Math.max(performance.now()-start,1);
    const carry=e.type==='pointerup'&&(Math.abs(delta)>15||(Math.abs(delta)>4&&speed>.42));
    change(carry?at+side:at,side,carry,delta);
  }
  stage.addEventListener('pointermove',move,{passive:false});
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(evt,end);
  stage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;clock();}});
  stage.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;clock();}});
  stage.addEventListener('focusin',clock);stage.addEventListener('focusout',()=>queueMicrotask(clock));
  window.addEventListener('blur',()=>{drag=null;mark();clock();});
  document.addEventListener('visibilitychange',clock);
  window.addEventListener('pageshow',()=>{hidden=false;clock();});
  window.addEventListener('pagehide',()=>{hidden=true;clock();});
  motion.addEventListener?.('change',()=>{if(motion.matches){cancelMotion();paused=true;clock();}});
  if('IntersectionObserver'in window){
    new IntersectionObserver(entries=>{inView=entries[entries.length-1].isIntersecting;clock();},{threshold:0}).observe(frame);
  }
  mark();clock();
  return {show(yes){shown=yes;if(!yes){drag=null;hover=false;cancelMotion();mark();}clock();}};
}
