'use strict';
const paperHTML=`<div class="pad night inkPad">
  <div class="between"><span id="whichInk">在格子里写一个数字</span><small>28 × 28</small></div>
  <div class="paper"><canvas id="drawDigit" width="448" height="448" aria-label="数字书写区，支持手指或鼠标"></canvas><span id="drawGuide">在这里写</span></div>
  <div class="between"><label><input id="normalize" type="checkbox" checked>自动居中</label><div class="actions"><button class="plain" id="undoStroke">撤一笔</button><button class="plain" id="eraseInk">清空</button></div></div>
  <div class="inkResult"><canvas width="28" height="28" id="modelView" aria-label="实际送给识别器的像素"></canvas><div><b id="answerName">识别结果</b><small id="inkCaption">画一个数字或选个样本</small></div><strong id="digitValue" role="status">–</strong></div>
  <div class="actions choices"><button class="plain" data-digit="0">小号 0</button><button class="plain" data-digit="6">试试 6</button><button class="plain" data-digit="8">试试 8</button><button class="plain" id="showZero">换个 0</button></div>
  <div class="actions choices"><button class="plain" id="randomInk">随机实写</button><button class="plain" id="errorInk">看错例</button><small id="sampleInfo"></small></div>
</div>`;
function mountPaper(traces,judge){
  const canvas=$('drawDigit'),surface=canvas.getContext('2d'),thumb=$('modelView').getContext('2d');
  const data=thumb.createImageData(28,28),fit=$('normalize');
  const zero=[13,37,58,124,285,416,538,982,1333,1403,1445,1458,1670,1731,1744,1826,1837,2148,2194,2401,2430,2446,2476,2632];
  let strokes=[],source='手写',index=null,example=false,selected=0,dragging=-1,frame=0;
  function render(){
    cancelAnimationFrame(frame);frame=0;
    const inUse=strokes.length>0;
    const raw=inUse?rasterInk(strokes,false):null;
    const after=fit.checked&&inUse?rasterInk(strokes):raw;
    surface.fillStyle='#102624';surface.fillRect(0,0,448,448);
    for(let i=0;i<784;i++){
      const c=raw?.[i]||0,q=after?.[i]||0;
      surface.fillStyle='rgb('+(22+c*.89)+','+(46+c*.8)+','+(42+c*.72)+')';
      surface.fillRect(i%28*16,(i/28|0)*16,15.6,15.6);
      data.data.set([18+q*.92,32+q*.86,28+q*.8,255],4*i);
    }
    thumb.putImageData(data,0,0);
    $('drawGuide').hidden=inUse;
    $('undoStroke').disabled=!inUse;$('eraseInk').disabled=!inUse;
    put('whichInk',inUse?source:'在格子里写一个数字');
    put('sampleInfo',index===null?'':'实写 #'+index+' · 真值 '+traces.labels[index]);
    const result=judge(after,fit.checked,index);
    put('digitValue',result?.best??'–');
    put('inkCaption',!inUse?'画一个数字或选个样本':!after?'再多写一点':result?.hint||(fit.checked?'已按笔迹居中':'保留原来位置'));
  }
  function set(lines,name,number=null){
    strokes=lines;source=name;example=strokes.length>0;index=number;dragging=-1;render();
  }
  function position(e){
    const rect=canvas.getBoundingClientRect();
    const rel=x=>Math.max(0,Math.min(27,x*28-.5));
    return [rel((e.clientX-rect.left)/rect.width),rel((e.clientY-rect.top)/rect.height)];
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||dragging>=0)return;
    if(example){strokes=[];example=false;}
    index=null;source='手写';dragging=e.pointerId;
    canvas.setPointerCapture(dragging);
    strokes.push([position(e)]);render();
  };
  function append(e){
    if(e.pointerId!==dragging)return;
    const points=strokes.at(-1),p=position(e),last=points.at(-1);
    if((last[0]-p[0])**2+(last[1]-p[1])**2>.001)points.push(p);
  }
  canvas.onpointermove=e=>{
    if(dragging!==e.pointerId)return;
    for(const point of e.getCoalescedEvents?.()||[])append(point);
    append(e);if(!frame)frame=requestAnimationFrame(render);
  };
  canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{
    if(dragging!==e.pointerId)return;
    if(e.type==='pointerup')append(e);
    dragging=-1;render();
  };
  fit.onchange=render;
  $('eraseInk').onclick=()=>set([],'手写');
  $('undoStroke').onclick=()=>{strokes.pop();source='手写';index=null;example=false;dragging=-1;render();};
  for(const b of $$('[data-digit]'))b.onclick=()=>set(exampleStroke(+b.dataset.digit),'示例 · '+b.dataset.digit);
  const real=i=>set(traces.at(i),'数位笔实写',i);
  $('showZero').onclick=()=>{if(index===zero[selected%zero.length])selected++;real(zero[selected++%zero.length]);};
  $('randomInk').onclick=()=>real(Math.floor(Math.random()*traces.n));
  return {real,render,cancel:()=>cancelAnimationFrame(frame)};
}
labs.digits=async({view,signal})=>{
  const load=k=>bytes('assets/ink/'+k,signal);
  const [data,small,wide,codeA,codeB]=await Promise.all(['traces.bin','ink.bin','inkd.bin','inkwasm'+(simd?'':'Base')+'.wasm','inkwide'+(simd?'':'Base')+'.wasm'].map(load));
  const [a,b]=await Promise.all([makeInk(codeA,small),makeInk(codeB,wide)]);
  if(signal.aborted)return;
  const nets=[a,b,pairInk(a,b)],traces=openTraces(data),n=traces.n;
  let mode=matchMedia('(max-width:760px)').matches?0:2;
  view.innerHTML=`<div class="board">${paperHTML}<div class="pad">
    <div class="between"><h3>三种判断</h3><span id="howFast" class="meta mono"></span></div>
    <div class="segment netChoice" aria-label="手写模型"><button data-net="0">轻量版</button><button data-net="1">宽网络</button><button data-net="2">联合判断</button></div>
    <p id="netHelp" class="caption"></p>
    <div id="ranks" class="dataList"></div><p class="caption">条形长度只比较这一次的分数，不能当作概率。</p>
    <div class="compareNets" id="compareNets"><div>轻量版<b>–</b></div><div>宽网络<b>–</b></div><div>联合判断<b>–</b></div></div>
    <div class="actions"><button class="plain" id="nextConflict">看分歧样本</button><button class="plain" id="testPen">复测 3,498 份</button></div>
    <progress id="checkProgress" max="3498" value="0" hidden></progress>
    <p id="checkHint" class="caption" role="status">复测会依次重画 14 位书写者的测试笔迹，同时对照原位置和居中结果。</p>
    <hr><a class="textlink" href="#search">试试只用 57 个字符做判断 →</a>
  </div></div>
  <article class="read">
   <h2>现在换了哪一种识别方法？</h2>
   <p>首页把手写图分成 56 格，一个格子只保留一个平均数。这里的卷积网络会把一个小窗口扫过图片，在不同位置寻找相似的边缘。后面的层再组合这些边缘，识别弧线、封闭的圈和交叉处。十个候选中，网络选原始分数最高的一个。首页那套字符模型按最低分选，两种分数不能混用。</p>
   <h2>为什么会把 0 当成 6 或 8？</h2>
   <p>点“换个 0”，关掉自动居中，观察绿色小图。圈很小或偏下时，几个像素就能改变形状。上边的收笔可能像 6 的钩子，交叠处可能像 8 的腰。自动居中会先按比例放大或缩小原始轨迹，再用统一的笔宽重画。它保留宽高比，也保留交叉处。</p>
   <p>“换个 0”选用了轻量版在原位置误判成 6 或 8 的 24 份笔迹。它们适合演示同一条笔迹前后的变化。完整测试用上全部 3,498 份，包含 363 个零。</p>
   <h2>更大的模型一定更准吗？</h2>
   <p>轻量版和宽网络都是这里重新训练的卷积网络。它们从边缘、弯曲和连接里找线索。联合判断把两组原始得分取平均。一个人写的 3 可能恰好在两个模型的分界线上。点“看分歧样本”能找到这类例子，点“看错例”还能看到它们一起失手。</p>
   <p>手机默认轻量版，电脑默认联合判断。三个选项在两端都能切换。资料来自 <a href="https://doi.org/10.24432/C5MG6K"${linkOut}>UCI 数位笔数据集</a>，已将点坐标编码并重绘。原版短程序的作者和独立训练记录见<a href="#credits">制作与致谢</a>。</p>
  </article>`;
  const names=['轻量版','宽网络','联合判断'];
  const judge=(img,fit)=>{
    const t=performance.now(),r=nets[2].run(img),answers=[...(r?.parts||[null,null]),r];
    put('howFast',r?'三项共 '+(performance.now()-t).toFixed(2)+' ms':'');
    $$('#compareNets b').forEach((o,k)=>o.textContent=answers[k]?.best??'–');
    put('answerName',names[mode]);
    $('ranks').replaceChildren();
    if(!r)return null;
    const out=answers[mode];scoreRows($('ranks'),out.scores);
    return {best:out.best,hint:out.margin<1.2?'也可能是 '+out.second:fit?'已按笔迹居中':'保留原来位置'};
  };
  const paper=mountPaper(traces,judge);
  let run=0,running=false,find=0;
  function cancel(){
    run++;running=false;put('testPen','复测 3,498 份');$('checkProgress').hidden=true;
  }
  function choose(k){
    cancel();mode=k;selectOne(view,'data-net',String(k));
    put('netHelp',['参数 50,396 字节，适合手机。','参数 150,056 字节，每层使用更多通道。','同时用轻量版和宽网络，逐项取平均再排序。'][mode]);
    put('checkHint','点击复测，对比全部测试笔迹居中前后的结果。');paper.render();
  }
  for(const button of $$('[data-net]'))button.onclick=()=>choose(+button.dataset.net);
  choose(mode);paper.real(study.id);
  function seek(different){
    $('normalize').checked=true;
    for(let i=0;i<n;i++){
      const k=find++%n,y=traces.labels[k],r=nets[2].run(rasterInk(traces.at(k)));
      if(r&&(different?r.parts[0].best!==r.parts[1].best:[...r.parts,r][mode].best!==y)){paper.real(k);break;}
    }
  }
  $('nextConflict').onclick=()=>seek(true);
  $('errorInk').onclick=()=>seek(false);
  $('testPen').onclick=async()=>{
    if(running){cancel();put('checkHint','复测已停止。');return;}
    const ticket=++run,net=nets[mode],progress=$('checkProgress');
    running=true;put('testPen','停止复测');progress.hidden=false;progress.value=0;
    let ok=0,raw=0,zero=0,zeros=0;
    for(let i=0;i<n;i++){
      if(i%36===0){
        if(signal.aborted||ticket!==run)return;
        progress.value=i;put('checkHint','已复测 '+fmt(i)+' / '+fmt(n));
        await new Promise(resolve=>setTimeout(resolve,0));
        if(signal.aborted||ticket!==run)return;
      }
      const lines=traces.at(i),y=traces.labels[i];
      const k=net.run(rasterInk(lines))?.best;
      ok+=+(k===y);raw+=+(net.run(rasterInk(lines,false))?.best===y);
      if(y===0){zero+=+(k===0);zeros++;}
    }
    cancel();
    put('checkHint',names[mode]+'在原位置答对 '+fmt(raw)+' 份，居中后答对 '+fmt(ok)+' / '+fmt(n)+'（'+(100*ok/n).toFixed(2)+'%），其中 0 认对 '+zero+' / '+zeros+'。');
  };
  signal.addEventListener('abort',()=>{run++;paper.cancel();},{once:true});
};
