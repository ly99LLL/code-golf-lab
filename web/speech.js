'use strict';
function labWave(samples,hz=16000){
  const n=samples.length,buf=new ArrayBuffer(44+2*n),d=new DataView(buf);
  const set=(i,value)=>d.setUint32(i,value,true),short=(i,v)=>d.setUint16(i,v,true);
  const write=(p,s)=>{for(let i=0;i<s.length;i++)d.setUint8(p+i,s.charCodeAt(i));};
  write(0,'RIFF');set(4,36+2*n);write(8,'WAVEfmt ');set(16,16);short(20,1);short(22,1);set(24,hz);set(28,hz*2);short(32,2);short(34,16);write(36,'data');set(40,2*n);
  for(let i=0;i<n;i++)d.setInt16(i*2+44,Math.max(-32768,Math.min(32767,Math.round(samples[i]*32768))),true);
  return buf;
}
labs.speech=async({view,signal})=>{
  const names=['yes','no','up','down','left','right','on','off','stop','go','静音','其他词'];
  const [model,fast,fallback,det]=await Promise.all(['commands.f32','commands.wasm','commands-base.wasm','silero.f32'].map(k=>bytes('assets/audio/'+k,signal)));
  if(signal.aborted)return;
  const predict=makeCommands(new Uint8Array(model),fast,fallback),vad=new Float32Array(det);
  view.innerHTML=`<div class="board speakBoard"><div class="pad">
  <h3>说一个英语词</h3>
  <div class="actions"><button id="record" class="button">开始录音</button><button class="plain" id="cancelMic" hidden>取消</button><button id="openAudio" class="plain">选择音频</button><input type="file" accept="audio/*,.wav" hidden id="audioFile"></div>
  <p id="micMsg" role="status" class="caption"></p><meter id="meter" hidden min="0" max="1" value="0" aria-label="当前音量"></meter>
  <div class="actions"><button class="plain" id="useStop">试听 stop</button><button class="plain" id="useUp">试听 up</button><button class="plain" id="usePair">两段人声</button></div>
  <div class="speechNow" id="speechNow" hidden><span>本次判断</span><output id="fastWord"></output></div>
  <div id="audioPanel" hidden>
   <div class="between"><b id="clipName"></b><span class="mono" id="duration"></span></div>
   <canvas id="waveform" width="940" height="208" aria-label="绿色区域是检测出的人声，橙框为当前选段。可点选位置"></canvas>
   <div class="between"><span>0 秒</span><b id="interval"></b></div>
   <input type="range" id="startTime" min="0" max="0" value="0" step="1" aria-label="手动移动识别片段">
   <p class="caption" id="selectionHelp"></p>
   <div class="actions" id="segments"></div>
   <div class="actions"><button id="playCut" class="button">回听选段</button><button id="playAll" class="plain">完整回放</button><button id="saveWav" class="plain">保存 WAV</button></div>
   <p class="caption" id="listening" role="status"></p>
   <figure class="spectrum">
    <div class="between"><b>模型看到的声音</b><small>100 × 48</small></div>
    <canvas width="100" height="48" id="melCanvas" role="img" aria-label="选段的标准化时频特征，时间从左到右，频率从下到上"></canvas>
    <p>从左到右是这一秒。上方是高频，下方是低频。橙色越亮，表示归一化后的值越高。</p>
    <p id="cutAnswer"></p>
   </figure>
  </div>
  <p class="caption">可说 yes、no、up、down、left、right、on、off、stop、go。也可导入音频，推荐 WAV。</p>
  </div>
  <div class="pad answerPad"><h3>本次判断</h3><p id="word" class="bigAnswer" role="status">–</p>
   <p class="caption" id="audioStamp">请试试一段声音</p>
   <div class="dataList" id="voiceScores"></div>
   <p class="caption">数字是模型原始分数，可能为负。最高分代表首选。两个候选接近时，建议先回听这次选段。</p>
  </div></div>
  <article class="read"><h2>电脑怎么从声音里找到一个词？</h2>
    <p>上面的波形适合看声音有多响，时频图则把声音拆成不同频率。分类器每隔 10 毫秒取一个约 25 毫秒的短片，把各频率的能量汇总成 48 个频带，取对数并归一化。一秒会得到 100 列。上面的小图直接使用了分类器的这一步计算结果。</p>
    <p>试着轮流播放 stop 和 up，留意开头的高频区域。stop 里的 /s/ 往往有一段持续的高频声，up 的开头以元音为主。网络从整张图里寻找时间和频率的组合。它只能在 10 个指令、静音和其他词之间选择，不能转写长句。</p>
    <h2>怎么确认它听到的是哪一声？</h2>
   <p>试试“两段人声”。点绿色标出的前后两段，再点“回听选段”。橙框和右侧判断使用同一段样本。开始下一次录音时，网页先清除旧分数，迟到的回调只有在录音编号仍然有效时才能显示。</p>
   <h2>找出人声与听懂单词，是两件事</h2>
   <p>Silero VAD 先估计哪些时段像人声，再结合音量变化找边界，尽量保留容易被切掉的轻辅音。录音默认选择最后一段，文件默认选择第一段。分类器单独读取 16 kHz 单声道的一秒音频，不足一秒时末尾补零。有噪声、发音变化或连续说话都可能让它出错。</p>
   <p>本页用本项目训练的指令识别器，样本来自 Pete Warden 的 Speech Commands。<a href="https://x.com/LotusDecoder/status/2137430681869492327"${linkOut}>LotusDecoder 的短程序演示</a>仅作原作参考。人声检测器和数据许可见<a href="#credits">制作与致谢</a>。</p></article>`;
  const status=s=>put('micMsg',s),mic=$('record'),cancel=$('cancelMic'),range=$('startTime');
  const canvas=$('waveform'),ctx=canvas.getContext('2d'),meter=$('meter');
  const secs=n=>(n/rate).toFixed(2);
  const Context=window.AudioContext||window.webkitAudioContext;
  let revision=0,count=0,current=null,capture=null,player=null;
  const live=id=>!signal.aborted&&revision===id;
  function silence(){
    if(!player)return;
    player.stop();player=null;
  }
  function reset(){
    revision++;silence();current=null;
    $('speechNow').hidden=true;put('fastWord','');
    $('audioPanel').hidden=true;$('voiceScores').replaceChildren();
    put('listening','');put('word','–');put('audioStamp','正在等待本次输入');
    return revision;
  }
  function release(c){
    if(!c)return;
    clearInterval(c.timer);clearTimeout(c.flush);
    if(c.tap?.port)c.tap.port.onmessage=null;
    else if(c.tap)c.tap.onaudioprocess=null;
    try{c.source?.disconnect();c.tap?.disconnect();}catch{}
    c.stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});
    if(c.audio&&c.audio.state!=='closed')c.audio.close().catch(()=>{});
    if(c===capture)capture=null;
  }
  function controls(){
    cancel.hidden=!capture;meter.hidden=!capture?.running;
    mic.disabled=!!capture&&!capture.running;
    mic.textContent=capture?(capture.running?'结束录音':capture.closing?'正在结束…':'等待授权…'):'开始录音';
    for(const k of ['openAudio','useStop','useUp','usePair'])$(k).disabled=!!capture;
  }
  function interrupt(text){
    if(!capture)return;
    reset();release(capture);controls();status(text);put('audioStamp','本次没有提交音频。');
  }
  function draw(){
    const {audio,start,regions}=current,n=audio.length,w=canvas.width,h=canvas.height,px=w/n;
    ctx.fillStyle='#122e2a';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#236859';
    for(const r of regions)ctx.fillRect(r.from*px,0,(r.to-r.from)*px,h);
    const width=Math.min(n,rate)*px;
    ctx.fillStyle='#ffb94c22';ctx.fillRect(start*px,0,width,h);
    let max=1e-4;
    for(const v of audio)max=Math.max(max,Math.abs(v));
    ctx.fillStyle='#d0ecdc';
    for(let i=0;i<w;i++){
      let amp=0;
      for(let j=Math.floor(i*n/w);j<Math.ceil((i+1)*n/w);j++)amp=Math.max(amp,Math.abs(audio[j]));
      const half=Math.max(1,Math.pow(amp/max,.78)*h*.435);
      ctx.fillRect(i,h/2-half,1,2*half);
    }
    ctx.strokeStyle='#ffb36f';ctx.lineWidth=5;ctx.strokeRect(start*px+2.5,2.5,Math.max(2,width-5),h-5);
  }
  function choose(start){
    const c=current;if(!c||!live(c.id))return;
    silence();put('listening','');
    c.start=clamp(Math.round(start),0,Math.max(0,c.audio.length-rate));
    const end=Math.min(c.audio.length,c.start+rate);
    c.part=c.audio.slice(c.start,end);
    const r=predict(c.part);
    range.value=c.start;
    const when=secs(c.start)+' – '+secs(end)+' 秒';
    const mute=!c.part.some(v=>v!==0);
    $('speechNow').hidden=false;put('fastWord',mute?'静音':names[r.best]);
    put('interval',when);put('word',mute?'静音':names[r.best]);put('audioStamp',c.label+' · '+when);
    if(mute)$('voiceScores').replaceChildren(node('p','这段的采样值全为零，请检查麦克风或换个位置。','caption'));
    else scoreRows($('voiceScores'),r.scores,names,12);
    const mel=$('melCanvas').getContext('2d'),pixels=mel.createImageData(100,48);
    for(let t=0;t<100;t++)for(let k=0;k<48;k++){
      const v=clamp((r.features[t*48+k]+1.1)/3.4,0,1);
      const i=((47-k)*100+t)*4;
      pixels.data[i]=15+240*v**1.5;
      pixels.data[i+1]=42+152*v;
      pixels.data[i+2]=39+53*Math.sin(v*Math.PI);
      pixels.data[i+3]=255;
    }
    mel.putImageData(pixels,0,0);
    put('cutAnswer','选段 '+when+' · 判断为 '+(mute?'静音':names[r.best]));
    draw();
    selectOne($('segments'),'data-from',String(c.start));
  }
  async function show(id,audio,label,recorded=false,autoplay=false,example=null){
    if(!live(id))return;
    if(!audio?.length)throw Error('没收到声音，请再录一次。');
    status('正在定位人声…');
    const detector=makeTracker(vad),probs=[];
    for(let i=0;i<audio.length;i+=512){
      if(probs.length%300===299){await new Promise(r=>setTimeout(r,0));if(!live(id))return;}
      probs.push(detector.push(audio.subarray(i,i+512)));
    }
    const regions=voiceRegions(audio,probs);
    current={id,audio,label,regions,example};
    $('audioPanel').hidden=false;put('clipName',label);put('duration',secs(audio.length)+' 秒');
    range.max=Math.max(0,audio.length-rate);range.disabled=audio.length<=rate;
    $('segments').replaceChildren();
    for(const [i,r]of regions.entries()){
      const b=node('button','第 '+(i+1)+' 段 · '+secs(r.from)+' 秒','plain');
      b.dataset.from=r.start;b.onclick=()=>{if(live(id))choose(r.start);};
      $('segments').append(b);
    }
    put('selectionHelp',(regions.length?'绿色标出 '+regions.length+' 段可能的人声。':'没找到清晰人声。')+(audio.length>rate?'点波形或拖动滑块移动橙框。':audio.length<rate?'不足一秒，打分时补零。':'橙框是完整的一秒。'));
    choose(regions.at(recorded?-1:0)?.start??Math.max(0,(audio.length-rate)/2));
    status(recorded?'录音结束，麦克风已关闭。':'当前音频只在本机处理。');
    if(autoplay)play(true);
  }
  function play(full){
    if(!current)return;
    const c=current;
    silence();
    put('listening',full?'正在播放完整声音…':'正在播放当前选段…');
    const handle=player=playClip(c.example,full?c.audio:c.part,failed=>{
      if(handle!==player||!live(c.id))return;
      player=null;
      put('listening',failed?'浏览器限制了播放。可点“保存 WAV”后收听。':'已播完。');
    });
  }
  $('playCut').onclick=()=>play(false);$('playAll').onclick=()=>play(true);
  $('saveWav').onclick=()=>{
    if(!current)return;
    const url=URL.createObjectURL(new Blob([labWave(current.audio)],{type:'audio/wav'}));
    const a=node('a');a.download='声音-'+current.id+'.wav';a.href=url;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),20000);
  };
  range.oninput=()=>choose(+range.value);
  canvas.onclick=e=>{if(current){const r=canvas.getBoundingClientRect();choose((e.clientX-r.left)/r.width*current.audio.length-rate/2);}};
  async function demo(tags,auto=true){
    const id=reset();status('正在打开示例…');
    try{
      const list=await Promise.all(tags.map(async tag=>readOfflineWave(await bytes('assets/audio/'+tag+'.wav',signal))));
      let a=list[0];
      if(list.length>1){a=new Float32Array(2*rate+6000);a.set(list[0]);a.set(list[1],rate+6000);}
      await show(id,a,'公开录音 · '+tags.join(' / '),false,auto,
        tags.length===1?'assets/audio/'+tags[0]+'.wav':null);
    }catch(e){if(live(id))status('示例打开失败。'+e.message);}
  }
  $('useStop').onclick=()=>demo(['stop']);$('useUp').onclick=()=>demo(['up']);$('usePair').onclick=()=>demo(['stop','up']);
  $('openAudio').onclick=()=>$('audioFile').click();
  $('audioFile').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f||capture)return;
    const id=reset();let device;
    try{
      status('正在读取声音…');
      const raw=await f.arrayBuffer();if(!live(id))return;
      let a=readOfflineWave(raw);
      if(!a){
        if(!Context)throw Error('请用 PCM WAV 文件。');
        device=new Context();
        const decoded=await device.decodeAudioData(raw);
        a=readOfflineWave(labWave(decoded.getChannelData(0),decoded.sampleRate));
      }
      await show(id,a,f.name);
    }catch(e){if(live(id))status('音频读取失败。请尝试 WAV。');}
    finally{if(device)device.close().catch(()=>{});}
  };

function push(c,buffer){
    if(!live(c.id)||c!==capture||!buffer.length)return;
    c.chunks.push(buffer);c.samples+=buffer.length;
    let peak=0;for(const x of buffer)peak=Math.max(peak,Math.abs(x));
    meter.value=Math.min(1,peak*3.6);
  }
  async function finish(c){
    if(!live(c.id)||c!==capture)return;
    const hz=c.audio.sampleRate;
    release(c);controls();
    try{
      const raw=new Float32Array(c.samples);let at=0;
      for(const q of c.chunks){raw.set(q,at);at+=q.length;}
      const audio=hz===rate?raw:readOfflineWave(labWave(raw,hz));
      await show(c.id,audio,'第 '+c.no+' 次录音',true);
    }catch(e){if(live(c.id))status('麦克风已关闭。'+e.message);}
  }
  async function record(){
    if(capture){
      const c=capture;if(!c.running)return;
      c.running=false;c.closing=true;clearInterval(c.timer);controls();
      if(c.tap.port){
        c.tap.port.postMessage('flush');
        c.flush=setTimeout(()=>finish(c),260);
      }else finish(c);
      return;
    }
    if(!Context||!navigator.mediaDevices?.getUserMedia){status('此浏览器无法使用麦克风。可以选 WAV 文件或点示例。');return;}
    const id=reset(),c=capture={id,chunks:[],samples:0};controls();status('允许麦克风后等计时开始再说。');
    try{
      c.audio=new Context();
      const resume=c.audio.resume().catch(()=>{});
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
      if(!live(id)){stream.getTracks().forEach(t=>t.stop());return;}
      c.stream=stream;await resume;if(!live(id))return;
      if(c.audio.state!=='running')throw Error('音频设备没有开始工作');
      c.source=c.audio.createMediaStreamSource(stream);
      if(c.audio.audioWorklet&&window.AudioWorkletNode){
        try{
          await c.audio.audioWorklet.addModule(moduleURL('recorder'));
          if(!live(id))return;
          c.tap=new AudioWorkletNode(c.audio,'lab-capture');
          c.tap.port.onmessage=e=>{if(e.data==='end')finish(c);else push(c,e.data);};
        }catch{if(!live(id))return;}
      }
      if(!c.tap){
        c.tap=c.audio.createScriptProcessor(2048,1,1);
        c.tap.onaudioprocess=e=>push(c,e.inputBuffer.getChannelData(0).slice());
      }
      for(const tr of stream.getTracks())tr.onended=()=>{if(capture===c)interrupt('麦克风断开，已取消录音。');};
      c.source.connect(c.tap);c.tap.connect(c.audio.destination);
      c.running=true;c.no=++count;controls();
      const update=()=>{if(live(id)&&c.running)status('第 '+c.no+' 次录音 · '+(c.samples/c.audio.sampleRate).toFixed(1)+' 秒。说完后点“结束录音”。');};
      update();c.timer=setInterval(update,100);
    }catch(e){if(live(id))interrupt('麦克风未开启。请检查设备和权限，或选择音频文件。');}
  }
  mic.onclick=record;cancel.onclick=()=>interrupt('已取消，未保留本次录音。');
  const hide=()=>{if(document.hidden){silence();interrupt('页面已切到后台，录音已取消。');}};
  document.addEventListener('visibilitychange',hide);
  signal.addEventListener('abort',()=>{
    revision++;silence();release(capture);document.removeEventListener('visibilitychange',hide);
  },{once:true});
  controls();await demo(['stop'],false);
};
