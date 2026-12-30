/* The trained key and its scores come from this project's own seed-57 run.
   The example was chosen after training, to show sensitivity. */
const study=(()=>{
  const {key,curve,id}=lessonData;
  const index=12,alphabet=Array.from({length:95},(_,i)=>i+32).filter(n=>n!==34&&n!==92);
  const presets=['B','4','Q'];
  const image=Uint8Array.from(lessonData.image),features=inkFeatures(image);
  const fraction=features[index]/8192;
  let letter=key[index];
  function weights(ch){
    return Array.from({length:10},(_,i)=>Number(BigInt.asIntN(64,BigInt(ch.charCodeAt(0))**BigInt(i+11)))/2**63);
  }
  function label(c){return c===' '?'空格':c;}
  function buttons(target,callback){
    target.replaceChildren();
    for(const c of presets){
      const b=node('button',c,'swap');
      b.type='button';b.dataset.letter=c;b.onclick=()=>callback(c);
      b.setAttribute('aria-label','将第 13 个字符换成 '+c);
      target.append(b);
    }
  }
  function plot(canvas,grid=false){
    const ctx=canvas.getContext('2d'),n=canvas.width/28;
    ctx.fillStyle='#102e28';ctx.fillRect(0,0,n*28,n*28);
    for(let i=0;i<(grid?56:784);i++){
      const v=grid?features[i+1]/8192:image[i]/255;
      if(!v)continue;
      ctx.fillStyle='rgb('+[20+226*v,54+200*v,47+190*v].map(Math.round).join(',')+')';
      if(grid){
        const x=Math.floor(i%8*3.5),end=Math.floor((i%8+1)*3.5);
        ctx.fillRect(n*x,n*4*Math.floor(i/8),n*(end-x),4*n);
      }else ctx.fillRect(n*(i%28),n*Math.floor(i/28),n,n);
    }
    if(n===1)return;
    if(grid){
      ctx.lineWidth=1.7;ctx.strokeStyle='rgba(178,226,197,.35)';
      for(let i=1;i<8;i++){
        const left=n*Math.floor(i*3.5);
        ctx.beginPath();ctx.moveTo(left,0);ctx.lineTo(left,n*28);ctx.stroke();
        ctx.beginPath();ctx.moveTo(0,i*4*n);ctx.lineTo(28*n,i*4*n);ctx.stroke();
      }
    }
    ctx.strokeStyle='#ff9956';ctx.lineWidth=5;
    ctx.strokeRect(10*n,4*n,4*n,4*n);
  }
  function change(c){
    letter=c;
    const current=key.slice(0,index)+c+key.slice(index+1);
    const answer=inkKey(image,current);
    const root=$('caseKey');
    root.replaceChildren();
    for(let i=0;i<3;i++){
      const row=node('span');
      if(i===0){
        row.append(current.slice(0,index),node('mark',c),current.slice(index+1,19));
      }else row.textContent=current.slice(19*i,19*i+19);
      root.append(row);
    }
    for(const b of $$('button[data-letter]'))b.setAttribute('aria-pressed',String(b.dataset.letter===c));
    put('caseGuess',answer.best);
    $('caseGuess').classList.toggle('miss',answer.best!==0);
    put('caseReason',c==='B'?'B 是训练得到的原值。点 4 或 Q 试一试。':
      '换成 '+label(c)+' 后，'+answer.best+' 的分数最低，所以模型选了 '+answer.best+'。');
    return answer;
  }
  function boot(){
    plot($('caseInk'));buttons($('homeLetters'),change);change(letter);
  }
  function explainWeights(){
    const slider=$('codePoint'),stat=$('scoreTable');
    const valueStr=n=>Math.abs(n)<.0005?'0.000':n.toFixed(3).replace('-','−');
    plot($('pixels'),false);plot($('blocks'),true);
    const pretty=(100*fraction).toFixed(1)+'%';
    put('inkFrac',pretty);
    put('fraction',fraction.toFixed(3));
    const fixed=inkKey(image,key),bWeights=weights('B');
    function show(){
      const c=String.fromCharCode(alphabet[+slider.value]);
      const output=change(c),w=weights(c);
      put('letterNow',label(c)+' · 编码 '+c.charCodeAt(0));
      const chart=node('div',null,'weightDemo');
      for(const [digit,v]of w.entries()){
        const col=node('div'),bar=node('b'),t=node('i');
        bar.style.height=Math.abs(v)*50+'%';
        if(v<0){bar.style.top='50%';bar.style.background='var(--hot)';}
        else bar.style.bottom='50%';
        t.append(bar);col.append(t,node('strong',digit),node('span',v.toFixed(2).replace('-','−')));
        col.title='数字 '+digit+' 的权重 '+valueStr(v);
        col.setAttribute('aria-label',col.title);chart.append(col);
      }
      $('wrapChart').replaceChildren(chart);
      put('caseFactor','第 13 位用 '+label(c)+' 时，给数字 0 的这一项约为 '+fraction.toFixed(3)+' × ('+valueStr(w[0])+') ≈ '+valueStr(fraction*w[0])+'。');
      stat.replaceChildren();
      for(const d of [0,6,8,1,2,3,4,5,7,9]){
        const tr=node('tr'),subtotal=fixed.score[d]/8192-bWeights[d]*fraction;
        tr.classList.toggle('winner',d===output.best);
        tr.classList.toggle('extraScore',![0,6,8,output.best].includes(d));
        tr.append(node('th',d===output.best?d+' ✓':d),node('td',valueStr(subtotal)),node('td',valueStr(w[d]*fraction)),node('td',valueStr(output.score[d]/8192)));
        stat.append(tr);
      }
      put('decision','预测为 '+output.best+'。十个总分里，'+output.best+' 的分数最低。');
      put('scoreChar',label(c));
    }
    const pick=c=>{slider.value=alphabet.indexOf(c.charCodeAt(0));show();};
    buttons($('articleLetters'),pick);buttons($('scoreLetters'),pick);
    $('allScores').onclick=()=>{
      const expanded=stat.classList.toggle('expanded');
      $('allScores').setAttribute('aria-expanded',String(expanded));
      put('allScores',expanded?'只看重点':'看全部 10 类');
    };
    slider.oninput=show;pick(letter);
  }
  function historyPlot(){
    const canvas=$('searchHistory'),ctx=canvas.getContext('2d');
    const slider=$('searchFrame'),x=k=>94+k*658/(curve.length-1),y=v=>274-v*238/1248;
    function replay(){
      const choice=+slider.value;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.lineWidth=1;ctx.font='29px monospace';ctx.textAlign='right';
      for(const n of [0,600,1200]){
        ctx.fillStyle='#546c64';ctx.fillText(n,84,y(n)+9);
        ctx.strokeStyle='#c8d4ca';ctx.beginPath();ctx.moveTo(94,y(n));ctx.lineTo(752,y(n));ctx.stroke();
      }
      function line(end,color,w){
        ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();
        for(let i=0;i<=end;i++)ctx.lineTo(x(i),y(curve[i]));
        ctx.stroke();
      }
      line(curve.length-1,'#9ebbb1',3);line(choice,'#007465',4);
      ctx.textAlign='center';ctx.fillStyle='#52665f';
      for(const i of [0,50,100,152])ctx.fillText(i,x(i),311);
      ctx.strokeStyle='#d35425';ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(x(choice),y(curve[choice]));ctx.lineTo(x(choice),274);ctx.stroke();
      ctx.fillStyle='#d35425';ctx.beginPath();ctx.arc(x(choice),y(curve[choice]),8,0,2*Math.PI);ctx.fill();
      put('historyStep','第 '+choice+' 轮');
      put('historyHits',curve[choice]+' / 1,248');
      put('historyHint',choice===0?'起点是一串由种子 57 生成的随机字符。':choice===137?'最后 17 个候选中，这一轮最早取得最高验证分。首页用的就是这串。':choice===115?'这一轮答对 987 份，是全程最高。它不在约定的最后 17 个候选里。':choice<=100?'先对墨量减去部分平均值，练习拉开类别分差。图中按原输入验证，成绩会有波动。':choice<=136?'继续逐位调整。每次换一个位置，其他字符保持不变。':'最后试着一次换两个字符。结束得晚不保证分数更高。');
      for(const b of $$('[data-round]'))b.setAttribute('aria-pressed',String(+b.dataset.round===choice));
    }
    for(const b of $$('[data-round]'))b.onclick=()=>{slider.value=b.dataset.round;replay();};
    slider.oninput=replay;replay();
  }
  return {boot,key,explainWeights,historyPlot,id};
})();
