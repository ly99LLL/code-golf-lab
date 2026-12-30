'use strict';
labs.pen=async({view,signal})=>{
  const manifest=JSON.parse(new TextDecoder().decode(await bytes('assets/motion/index.json',signal)));
  if(signal.aborted)return;
  const fingers=['拇指','食指','中指','无名指','小指'];
  view.innerHTML=`<div class="board penLab">
    <div class="pad night">
     <div class="between"><b>Dex5s · 参考动作</b><small>拖动可旋转视角</small></div>
     <div class="stage3d"><canvas width="720" height="600" id="hand" role="img" aria-label="五指机械手与橙色笔的三维骨架回放，白色和黑色标记笔的两端"></canvas></div>
     <div class="actions handControls"><button class="plain" data-eye="start">复位</button><button class="plain" data-eye="above">俯视</button><button class="plain" data-eye="side">侧面</button><button class="plain" id="smaller" aria-label="缩小">−</button><button class="plain" id="bigger" aria-label="放大">＋</button></div>
     <div class="between"><output id="penClock">0.00 秒</output><small id="frameId"></small></div>
     <input type="range" min="0" max="470" value="0" id="penScrub" aria-label="转笔时间轴">
     <div class="actions handControls"><button class="button" id="motionPlay">播放</button><button class="plain" id="motionPrev">前一帧</button><button class="plain" id="motionNext">后一帧</button>
      <select id="motionRate" aria-label="播放速度"><option value=".25">¼ 倍</option><option value=".5">½ 倍</option><option value="1" selected>1 倍</option><option value="2">2 倍</option></select>
     </div>
    </div>
    <div class="pad">
     <div class="between"><h3>对照十段动作</h3><select id="whichClip" aria-label="选择动作"></select></div>
     <p class="caption" id="motionStatus" role="status">正在载入动作…</p>
     <div class="metric"><span>此刻最近的指端</span><strong id="nearTip">–</strong></div>
     <div class="dataList" id="tipBars"></div>
     <p class="caption">每行表示指端跟踪点到笔中心线段的最短距离，单位为毫米。薄荷色标出最接近的一根。数值小不一定表示手指正在用力。</p>
     <div class="actions"><button class="plain" id="handoff">下一次换指 →</button></div>
     <p class="caption">点“下一次换指”会暂停在最近指端改变的那一帧。前后走几帧，再换到侧面看看。</p>
     <hr><p class="caption">由 ly99LLL 与 AI 共同制作浏览器渲染和测量。原始参考动作来自 <a class="textlink" href="https://github.com/unitreerobotics/unitree_dex5s_pen_spin/tree/c94e1e8496f743f469d14475475166b14923747c"${linkOut}>Unitree Robotics</a>。每秒 50 帧，三维外形由跟踪点简化绘制。</p>
    </div>
   </div>
   <article class="read">
    <h2>为什么转笔值得研究？</h2>
    <p>一根笔同时受重力和几根手指的作用。要转起来，手指要在离开笔中心的地方推一下，让笔获得转动。转过一段后，另一根手指要及时接住，再准备下一次发力。太早夹紧会阻碍转动，太晚可能失去支撑。慢放时盯住笔的白色一端，观察它越过手指的时间。拖动视角可以分清画面里的交叉与空间里的靠近。</p>
    <h2>365 字节说的是哪一部分？</h2>
    <p>在<a href="${original}/unitree"${linkOut}>翁家翌的接笔转笔实验</a>中，控制程序先读取一次来笔信息，再选择由八个手势组成的循环。22 个关节乘以 8 个手势，得到 176 个目标值。把它们量化，用字符表示，再循环调用，就不用逐帧保存整分钟的动作。365 字节只计算那段控制程序，物理引擎、机械手和评测器另计。</p>
    <p>上面的回放读取宇树公开的参考轨迹。本站没有运行那段 365 字节程序，也没有据此计算它能连续转多少圈。要了解接笔条件、成功标准和粗笔对照，可以直接查看<a href="${original.replace("/tree/","/blob/")}/unitree/README.md"${linkOut}>原作说明</a>。</p>
   </article>`;
  const draw=handView($('hand')),scrub=$('penScrub'),selector=$('whichClip'),rate=$('motionRate');
  const bars=fingers.map(name=>{
    const r=node('div'),bar=node('i'),fill=node('b'),num=node('strong');
    bar.append(fill);r.append(node('span',name),bar,num);$('tipBars').append(r);
    return {r,fill,num};
  });
  for(const [i,clip]of manifest.clips.entries())selector.add(new Option('片段 '+clip.id.slice(-3),String(i)));
  let timeline=null,intended=0,last=-1,playing=false,when=0,frame=0,yaw=-.25,pitch=.52,zoom=1,mouse,serial=0;
  const step=manifest.step;
  function render(force=false){
    if(!timeline||signal.aborted)return;
    const k=Math.max(0,Math.min(timeline.frames-1,Math.floor(intended)));
    if(!force&&k===last)return;
    const pts=decodePose(timeline.poses,k),ds=tipDistance(pts),near=ds.indexOf(Math.min(...ds));
    draw(pts,yaw,pitch,near,zoom);
    put('nearTip',fingers[near]);put('penClock',(k*step).toFixed(2)+' / '+((timeline.frames-1)*step).toFixed(2)+' 秒');put('frameId','第 '+(k+1)+' / '+timeline.frames+' 帧');
    bars.forEach(({r,fill,num},i)=>{
      num.textContent=ds[i].toFixed(1);
      fill.style.width=Math.min(100,ds[i])+'%';r.classList.toggle('nearest',i===near);
    });
    last=k;scrub.value=k;
  }
  function setPlaying(value){
    cancelAnimationFrame(frame);playing=!!(timeline&&value&&!signal.aborted);
    if(signal.aborted)return;
    put('motionPlay',playing?'暂停':'播放');
    if(playing){
      if(last>=timeline.frames-1)intended=0;
      when=performance.now();frame=requestAnimationFrame(tick);
    }
  }
  function tick(now){
    if(!playing||signal.aborted)return;
    intended+=Math.max(0,now-when)/1000/step*(+rate.value);when=now;render();
    if(intended>=timeline.frames-1)setPlaying(false);
    else frame=requestAnimationFrame(tick);
  }
  function jump(to){
    if(!timeline)return;
    setPlaying(false);intended=Math.max(0,Math.min(timeline.frames-1,to));render();
  }
  function controls(disabled){
    for(const k of ['motionPlay','motionPrev','motionNext','penScrub','handoff'])$(k).disabled=disabled;
  }
  async function change(){
    const id=++serial,selection=manifest.clips[+selector.value];
    setPlaying(false);timeline=null;controls(true);
    const canvas=$('hand');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    put('motionStatus','正在打开动作…');put('nearTip','–');put('penClock','–');put('frameId','');
    for(const {fill,num}of bars){num.textContent='–';fill.style.width=0;}
    try{
      const raw=await bytes('assets/motion/'+selection.id+'.bin',signal);
      if(signal.aborted||id!==serial)return;
      if(raw.byteLength!==selection.frames*138)throw Error('动作数据不完整');
      timeline={frames:selection.frames,poses:new Int16Array(raw)};
      controls(false);last=-1;scrub.max=timeline.frames-1;intended=0;
      put('motionStatus','每帧间隔 20 毫秒。白色和黑色分别标记笔的两端。');
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)intended=86;
      render(true);setPlaying(!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches);
    }catch(e){if(id===serial&&!signal.aborted)put('motionStatus','动作读取失败。请切换片段重试。');}
  }
  selector.onchange=change;
  $('motionPlay').onclick=()=>setPlaying(!playing);
  $('motionPrev').onclick=()=>jump(last-1);$('motionNext').onclick=()=>jump(last+1);
  $('handoff').onclick=()=>{
    if(!timeline)return;
    function nearest(k){const q=tipDistance(decodePose(timeline.poses,k));return q.indexOf(Math.min(...q));}
    for(let n=1;n<=timeline.frames;n++){
      const i=(last+n)%timeline.frames;
      if(i&&nearest(i)!==nearest(i-1)){jump(i);break;}
    }
  };
  scrub.oninput=()=>jump(+scrub.value);
  for(const b of $$('[data-eye]'))b.onclick=()=>{
    const views={start:[-.25,.52],above:[0,0],side:[1.32,.93]};
    [yaw,pitch]=views[b.dataset.eye];zoom=1;render(true);
  };
  $('bigger').onclick=()=>{zoom=Math.min(2.6,zoom*1.2);render(true);};
  $('smaller').onclick=()=>{zoom=Math.max(.55,zoom/1.2);render(true);};
  const canvas=$('hand');
  canvas.onpointerdown=e=>{if(e.isPrimary){mouse={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};canvas.setPointerCapture(e.pointerId);}};
  canvas.onpointermove=e=>{
    if(mouse?.id!==e.pointerId)return;
    yaw=mouse.yaw+(e.clientX-mouse.x)*.011;pitch=mouse.pitch+(e.clientY-mouse.y)*.011;render(true);
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>{mouse=null;};
  const hide=()=>{if(document.hidden)setPlaying(false);};
  document.addEventListener('visibilitychange',hide);
  signal.addEventListener('abort',()=>{setPlaying(false);document.removeEventListener('visibilitychange',hide);},{once:true});
  await change();
};
