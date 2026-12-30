'use strict';
labs.search=async({view,signal})=>{
  const [traceData,wasm,data]=await Promise.all(['traces.bin','search'+(simd?'':'Base')+'.wasm','learn.bin'].map(k=>bytes('assets/ink/'+k,signal)));
  if(signal.aborted)return;
  let worker=null,key='',method=0,ticket=0;
  view.innerHTML=`<div class="board searchBoard"><section class="pad">
    <h3>训练一个短程序</h3>
    <div class="trainOpts"><label>生成规则<select id="rule"><option value="0">64 位整数回绕</option><option value="1">32 位整数回绕</option><option value="2">普通乘方</option></select></label><label>随机种子<input type="number" id="seed" min="1" max="4294967295" value="57" inputmode="numeric"></label></div>
    <div class="actions"><button class="button" id="train">开始搜索</button><button id="newSeed" class="plain">换个种子</button></div>
    <label class="deep"><input type="checkbox" id="fullSearch">深入搜索 152 轮（仅 64 位）</label>
    <div class="keyPanel"><div class="between"><b id="iteration">等待搜索</b><button class="textlink" id="copyKey" disabled>复制字符</button></div>
     <pre id="shortKey">开始后会显示 57 个字符。橙色代表本轮换掉的字符。</pre></div>
    <progress id="steps" max="12" value="0"></progress>
    <p id="trainingMessage" class="caption" role="status">快速搜索 12 轮。浏览器用 6,246 份实写笔迹拟合，再用另外 1,248 份笔迹验证。</p>
    <button class="textlink" id="fastCase" type="button">复现首页字符 · 152 轮 →</button>
    <p id="caseRep" class="caption" role="status">固定种子 57 与 64 位规则，重新搜索后与首页的原串逐位核对。</p>
    <div id="compareRuns" hidden><h3>本次打开时的记录</h3></div>
   </section>
   ${paperHTML}</div>
   <article class="read"><h2>为什么短短一个字符，能给出十个权重？</h2>
   <p>把画布分为 7 行、8 列。56 个格子各记一次平均墨量，再加一个固定值，正好得到 57 个输入。每个位置对应一个字符。拿字符的编码做 11 到 20 次方，分别给 0 到 9 用。普通乘方很快会把大数推得更大。固定整数位宽后，超出的高位被丢弃，剩余位按带符号整数解释，十个权重就可以有正有负。</p>
   <div class="characterRead"><label>看第 <input type="number" min="1" max="57" value="1" id="inspectIndex"> 个字符</label><p class="caption" id="whichChar"></p><div class="dataList" id="weightBars"></div></div>
   <h2>程序是怎么挑字符的？</h2>
   <p>先随机填满 57 个位置。快速搜索每轮抽一批训练样本，依次尝试用 93 个候选替换各个位置的字符。程序只更新变动那一列对得分的影响，保留能改善分类的选择。把 57 组贡献相加，十类里总分最低的胜出。换种子能看到不同解，也可以用普通乘方做对照。</p>
   <p>深入搜索先调整各类别间的分差，再尝试成对换字符。最终从最后 17 轮里选验证得分最高的一轮，因此这个分数不能代替独立测试成绩。你可以直接在画板上试另一种写法。</p>
   <h2>灵感与区别</h2><p><a href="https://x.com/MilesCranmer/status/2137236204248764563"${linkOut}>Miles Cranmer 的短程序</a>启发了这个实验。这里的 7 × 8 区域特征、数位笔数据处理和搜索实现由本项目制作。57 个字符只是参数的一部分，特征提取、搜索代码及样本另计。这套实验展示一种可行的搜索过程，不能据此还原作者或 AI 当时的思考过程。</p></article>`;
  $('errorInk').hidden=true;
  const inspect=()=>{
    const index=Math.min(57,Math.max(1,Math.floor(+$('inspectIndex').value||1)))-1;
    if(!key){put('whichChar','先在上方开始搜索。');return;}
    const ch=key[index],code=ch.charCodeAt(0);
    put('whichChar','字符 '+(ch===' '?'空格':ch)+'，编码 '+code+'。每一行对应一个数字。');
    const marks=Array.from({length:10},(_,i)=>{
      const p=BigInt(code)**BigInt(i+11);
      return method===2?Number(p):Number(BigInt.asIntN(method===0?64:32,p))/2**(method===0?63:31);
    });
    const host=$('weightBars');host.replaceChildren();
    const high=Math.max(1,...marks.map(Math.abs));
    marks.forEach((x,i)=>{
      const r=node('div'),bar=node('i'),f=node('b');
      f.style.width=50*Math.abs(x)/high+'%';f.style.marginLeft=(x>=0?50:50-50*Math.abs(x)/high)+'%';f.style.background=x<0?'#dc5225':'#047463';
      bar.append(f);r.append(node('span',i),bar,node('strong',method===2?x.toExponential(2):x.toFixed(4)));host.append(r);
    });
  };
  $('inspectIndex').oninput=inspect;
  const paper=mountPaper(openTraces(traceData),img=>{
    put('answerName','57 字符的判断');
    const r=inkKey(img,key,method);
    return r||{best:'–',hint:'请先搜索出一组字符'};
  });paper.real(study.id);
  function stop(){
    worker?.terminate();worker=null;ticket++;
    $('fastCase').disabled=false;put('caseRep','');
    put('train',key?'再搜一次':'开始搜索');
    for(const id of ['rule','seed','newSeed'])$(id).disabled=false;
    $('fullSearch').disabled=$('rule').value!=='0';
  }
  function render(row,last=false){
    const prev=key;key=row.key;
    const box=$('shortKey');box.replaceChildren();
    for(let i=0;i<57;i++)box.append(node(prev&&prev[i]!==key[i]?'mark':'span',key[i]));
    put('iteration',(last?'已选第 ':'第 ')+row.step+' 轮');
    put('trainingMessage','验证集答对 '+fmt(row.hits)+' / 1,248（'+(100*row.hits/1248).toFixed(2)+'%）。'+(last?'可以直接在画板上试。':'本轮改动 '+row.change+' 位。'));
    $('copyKey').disabled=false;paper.render();inspect();
  }
  $('newSeed').onclick=()=>{$('seed').value=String(1+Math.floor(Math.random()*4294967294));};
  $('rule').onchange=()=>{const block=$('rule').value!=='0';$('fullSearch').disabled=block;if(block)$('fullSearch').checked=false;};
  $('copyKey').onclick=async()=>{
    try{await navigator.clipboard.writeText(key);if(!signal.aborted)put('copyKey','已复制');}
    catch{if(signal.aborted)return;const sel=window.getSelection(),range=document.createRange();range.selectNodeContents($('shortKey'));sel.removeAllRanges();sel.addRange(range);put('copyKey','已选中，请复制');}
  };
  $('train').onclick=()=>{
    if(worker){stop();put('trainingMessage','已停止，保留最后一次完成的判断。');return;}
    if(!$('seed').value||!$('seed').reportValidity())return;
    const full=$('fullSearch').checked,seed=+$('seed').value,rule=+$('rule').value;
    $('fastCase').disabled=true;
    put('caseRep',full&&seed===57?'正在复现首页的 57 个字符…':'');
    $('inspectIndex').value=13;
    method=rule;key='';paper.render();
    put('train','停止搜索');put('copyKey','复制字符');$('copyKey').disabled=true;
    put('shortKey','正在准备搜索…');put('trainingMessage','在本机计算…');
    $('steps').value=0;$('steps').max=full?152:12;
    for(const id of ['rule','seed','newSeed','fullSearch'])$(id).disabled=true;
    const stamp=++ticket;
    const failure=msg=>{if(stamp===ticket){stop();put('trainingMessage',msg);}};
    try{
      const w=worker=new Worker(moduleURL('search-worker'));
      w.onerror=()=>failure('这个浏览器无法启动搜索线程。');
      w.onmessage=({data:m})=>{
        if(stamp!==ticket)return;
        if(m.error){failure(m.error);return;}
        if(m.step){$('steps').value=m.step.step;render(m.step);}
        if(m.best){
          render(m.best,true);stop();
          if(full&&seed===57)put('caseRep',m.best.key===study.key?
            '核对通过，57 位全部相同。首页的 B 在第 13 位。':'这次结果与首页原串有差别，可核对浏览器和计算环境。');
          const list=$('compareRuns');list.hidden=false;
          const rec=node('p',(['64 位','32 位','普通乘方'][rule])+' · 种子 '+seed+' · '+(full?152:12)+' 轮 · '+fmt(m.best.hits)+' / 1,248');
          list.children[0].after(rec);if(list.children.length>7)list.lastChild.remove();
        }
      };
      w.postMessage({wasm,data,cfg:{full,seed,rule,start:11,n:2048,warm:100,total:136,m0:.38,end:.07,temp:.003,keep:.15}});
    }catch(e){failure(e.message);}
  };
  $('fastCase').onclick=()=>{
    if(worker)return;
    $('seed').value='57';$('rule').value='0';$('rule').onchange();$('fullSearch').checked=true;
    $('normalize').checked=true;paper.real(study.id);$('train').click();
  };
  inspect();signal.addEventListener('abort',()=>{ticket++;worker?.terminate();paper.cancel();},{once:true});
};
