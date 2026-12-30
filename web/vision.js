'use strict';
labs.vision=async({view,signal})=>{
  view.innerHTML=`<div class="board pictureLab">
  <div class="pad night"><div class="between"><h3>点照片选位置</h3><small id="sizeLabel"></small></div>
   <div class="photoMount"><canvas id="photo" width="720" height="480" tabindex="0" role="img" aria-label="金框标出当前区域，可用方向键移动"></canvas></div>
   <div class="actions choices"><button class="plain" data-pic="chelsea">虎斑猫</button><button class="plain" data-pic="coffee">咖啡</button><button class="plain" data-pic="camera">摄影师</button></div>
   <div class="actions"><button class="button" id="openPhoto">自己的照片</button><button class="plain" id="takePhoto">拍照</button>
   <input type="file" id="imageFile" accept="image/jpeg,image/png,image/webp,image/avif,image/heic" hidden><input type="file" id="imageCamera" accept="image/*" capture="environment" hidden></div>
   <p id="photoMsg" class="caption" role="status">正在载入示例…</p>
   <div class="between"><label>尺度　<select id="patchScale"></select></label><button id="mask" class="plain" aria-pressed="false">预览遮挡</button></div>
   <p class="caption" id="maskWhat"></p>
  </div>
  <div class="pad">
    <div class="patchViews"><figure><figcaption>局部 · 连续 4 × 4 格</figcaption><canvas id="patchNear" width="300" height="264" aria-label="相邻窗口共享三列"></canvas></figure>
     <figure><figcaption>周围 · 间隔 3 格</figcaption><canvas id="patchWide" width="264" height="264" aria-label="周围的 16 个取样点"></canvas></figure></div>
    <input type="range" id="patchSeek" aria-label="横向移动窗口" min="0" max="11" step="1" value="0">
    <div class="between"><b id="patchPos"></b><span class="meta" id="patchCount"></span></div>
    <div class="actions"><button class="plain" id="patchPrev">← 上一格</button><button class="plain" id="patchNext">下一格 →</button></div>
    <p id="patchSummary" class="caption" role="status"></p>
    <div class="overlap"><b>12 / 16</b><small>平移一格时重叠的格子</small></div>
    <p class="caption">金色实线框是这一块，青色虚线框是相邻的块。右图的点用更大的间隔观察背景。靠近边界时，一些采样点会重合。</p>
  </div></div>
  <article class="read"><h2>两个框为什么要叠在一起？</h2>
   <p>金框每行 4 格，共 4 行。点“下一格”后，新窗口会沿用原来的 3 列，只多看右边的 1 列。所以 16 格中有 12 格位置相同。若每格的颜色或边缘已经算过并且与窗口位置无关，就能直接复用。这个比例只表示取样位置的重合程度，不能直接换算成整个识别程序的加速倍数。</p>
   <h2>有了一个格子，为什么还要看周围？</h2>
   <p>猫眼里的一小块黄褐色也可能来自一片树叶。观察附近的纹路和边缘，可以把局部放回它所在的环境。两个视图分别表示密集取样和更宽的取样范围。画面是对应区域的放大图，真实特征还会统计颜色和边缘方向。</p>
   <h2>窗口小一点，看到的是什么？</h2>
   <p>试着把短边从 36 px 切换到 480 px。前者的一个窗口覆盖原图短边的三分之一，后者只覆盖四十分之一。打开“预览遮挡”后，金框对应区域会换成照片的平均颜色，原文件保持不变。换几个位置，观察不同线索消失后你还能否认出照片。</p>
   <p>取样设计参考翁家翌的<a href="${original}/imagenet/6.3/model"${linkOut}>图像实验</a>。本站只提供独立绘制的取块演示，没有包含原模型、参数或分类结果。三张示例照片的摄影者见<a href="#credits">致谢</a>。</p></article>`;
  const photo=$('photo'),ctx=photo.getContext('2d',{willReadFrequently:true}),clean=node('canvas'),base=clean.getContext('2d',{willReadFrequently:true});
  const level=$('patchScale'),mask=$('mask');
  let pos=null,model,point=null,serial=0,average,masked=false;
  for(const [i,s]of windowScales.entries())level.add(new Option('短边 '+s+' px',i));
  level.value='7';
  function paint(x,y){
    if(!model)return;
    const {w,h}=model;point=[x,y];
    pos=patchLayout(w,h,+level.value,x,y);
    ctx.drawImage(clean,0,0);showPatch(ctx,photo,clean,pos);
    const area=patchBox(model,pos);
    if(masked){
      ctx.drawImage(clean,0,0);
      ctx.fillStyle='rgb('+average.join(',')+')';ctx.fillRect(area.x,area.y,area.r-area.x,area.b-area.y);
    }
    mask.setAttribute('aria-pressed',String(masked));mask.textContent=masked?'恢复金框':'预览遮挡';
    put('maskWhat',(masked?'已用平均颜色遮住 ':'金框对应原图 ')+(area.r-area.x)+' × '+(area.b-area.y)+' 像素。'+(masked?'两张细节图仍保留遮挡前的内容。':''));
  }
  function move(x,y){if(pos)paint(pos.cx+pos.d*x,pos.cy+pos.d*y);}
  async function load(src,key){
    const token=++serial;put('photoMsg','正在读取图片…');
    const local=typeof src!=='string',url=local?URL.createObjectURL(src):src;
    try{
      const img=new Image();img.src=url;await img.decode();
      if(signal.aborted||token!==serial)return;
      const x=img.naturalWidth,y=img.naturalHeight,short=Math.min(x,y),long=Math.max(x,y);
      if(!short)throw Error('empty');
      const ratio=Math.min(9,Math.floor(6*long/short)),w=x>=y?80*ratio:480,h=x>=y?480:80*ratio;
      const cw=w*short/480,ch=h*short/480;
      photo.width=clean.width=w;photo.height=clean.height=h;
      base.fillStyle='#fff';base.fillRect(0,0,w,h);
      base.drawImage(img,(x-cw)/2,(y-ch)/2,cw,ch,0,0,w,h);
      const data=base.getImageData(0,0,w,h).data,tot=[0,0,0];
      for(let i=0;i<data.length;i+=4){tot[0]+=data[i];tot[1]+=data[i+1];tot[2]+=data[i+2];}
      average=tot.map(v=>Math.round(v/(w*h)));model={w,h};masked=false;
      put('sizeLabel',w+' × '+h+' px');
      put('photoMsg',local?'照片已在你的设备上读取。为演示不同尺度，画面经过居中裁剪。':'点照片或用方向键选位置。试试猫眼、胡须和背景。');
      selectOne(view,'data-pic',key);paint(key==='chelsea'?w*.373:w*.5,key==='chelsea'?h*.395:h*.5);
    }catch{if(token===serial&&!signal.aborted)put('photoMsg','图片读取失败，请改用 JPEG 或 PNG 文件。');}
    finally{if(local)URL.revokeObjectURL(url);}
  }
  const sample=k=>load(resourceURL('assets/photos/'+k+'.png','image/png'),k);
  for(const b of $$('[data-pic]'))b.onclick=()=>sample(b.dataset.pic);
  $('openPhoto').onclick=()=>$('imageFile').click();
  $('takePhoto').onclick=()=>$('imageCamera').click();
  $('imageCamera').onchange=$('imageFile').onchange=e=>{
    const f=e.target.files[0];e.target.value='';if(f)load(f,'');
  };
  $('patchNext').onclick=()=>move(1,0);$('patchPrev').onclick=()=>move(-1,0);
  $('patchSeek').oninput=e=>{if(pos)move(+e.target.value-pos.x,0);};
  level.onchange=()=>{if(point)paint(...point);};
  mask.onclick=()=>{if(point){masked=!masked;paint(...point);}};
  photo.onclick=e=>{
    if(!model)return;
    const box=photo.getBoundingClientRect();
    paint((e.clientX-box.left)*model.w/box.width,(e.clientY-box.top)*model.h/box.height);
  };
  photo.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(d){e.preventDefault();move(...d);}
  };
  await sample('chelsea');
};
