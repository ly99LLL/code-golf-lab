/* The same UI runs on Pages and in the downloadable standalone document. */
'use strict';
const fileData=document.getElementById('packedFiles');
const packedFiles=fileData?JSON.parse(fileData.textContent):null;
fileData?.remove();
const version='?v='+document.documentElement.dataset.revision;
const codeCache=new Map(),inlineUrls=new Map();

function decodeLocal(path){
  const s=packedFiles[path];
  if(!s)throw Error('缺少内置文件 '+path);
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);
  const binary=atob(s),out=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);
  return out;
}
async function bytes(path,signal){
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  if(packedFiles)return decodeLocal(path).buffer;
  const r=await fetch(path.startsWith('assets/')?path:path+version,{signal});
  if(!r.ok)throw Error('文件读取失败（'+r.status+'）');
  return r.arrayBuffer();
}
function resourceURL(path,type){
  return packedFiles?'data:'+type+';base64,'+packedFiles[path]:path;
}
// Use ordinary URLs for the public examples. Play local PCM directly where
// possible so browsers never need to fetch a user's recording.
function playClip(path,pcm,done){
  let audio,ctx,src,blobURL,watch,closed=false;
  function release(){
    clearTimeout(watch);
    if(src){src.onended=null;try{src.stop();src.disconnect();}catch{}src=null;}
    if(ctx){ctx.close().catch(()=>{});ctx=null;}
    if(audio){
      audio.onended=null;audio.onerror=null;audio.pause();
      audio.removeAttribute('src');audio.load();audio=null;
    }
    if(blobURL){URL.revokeObjectURL(blobURL);blobURL=null;}
  }
  function stop(){closed=true;release();}
  function finish(error){if(!closed){stop();done(error);}}
  function native(){
    if(closed||audio)return;
    release();
    try{
      const url=path?resourceURL(path,'audio/wav'):
        (blobURL=URL.createObjectURL(new Blob([labWave(pcm)],{type:'audio/wav'})));
      audio=new Audio(url);
      audio.onended=()=>finish(false);
      audio.onerror=()=>finish(true);
      audio.play().catch(()=>finish(true));
    }catch{queueMicrotask(()=>finish(true));}
  }
  const Context=window.AudioContext||window.webkitAudioContext;
  if(Context&&(!path||packedFiles)){
    try{
      const data=pcm||readOfflineWave(decodeLocal(path).buffer);
      ctx=new Context();
      const buffer=ctx.createBuffer(1,data.length,16000);
      buffer.getChannelData(0).set(data);
      src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);
      src.onended=()=>finish(false);
      const ready=ctx.resume();
      src.start();
      ready.catch(native);
      watch=setTimeout(()=>{if(ctx&&ctx.state!=='running')native();},1800);
    }catch{native();}
  }else native();
  return {stop};
}
function moduleURL(name){
  const path='web/'+name+'.js';
  if(!packedFiles)return path+version;
  if(!inlineUrls.has(name))inlineUrls.set(name,URL.createObjectURL(new Blob([decodeLocal(path)],{type:'text/javascript'})));
  return inlineUrls.get(name);
}
function loadCode(name){
  if(packedFiles)return;
  if(!codeCache.has(name)){
    const pending=new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.src=moduleURL(name);
      s.onload=resolve;
      s.onerror=()=>{codeCache.delete(name);s.remove();reject(Error('实验程序未载入'));};
      document.head.append(s);
    });
    codeCache.set(name,pending);
  }
  return codeCache.get(name);
}
function renderNotices(host,signal){
  const section=node('section',null,'permits');
  section.append(node('h2','许可与署名'),node('p','展开可查看各项声明。再次转发时请保留这些说明。'));
  const records=[
    ['mit','本项目 · MIT','LICENSE'],
    ['credits','第三方资料 · 完整来源与变更说明','CREDITS.md'],
    ['by','数据和语音示例 · CC BY 4.0','licenses/CC-BY-4.0.txt'],
    ['vad','Silero Team · MIT','licenses/Silero-MIT.txt'],
    ['motion','Unitree · BSD 3-Clause','licenses/Unitree-BSD-3-Clause.txt']
  ];
  for(const [key,label,path]of records){
    const panel=node('details'),pre=node('pre');
    panel.id='notice-'+key;
    panel.append(node('summary',label),pre);
    section.append(panel);
    if(packedFiles){pre.textContent=packedFiles.notices[path];continue;}
    let loaded=false;
    panel.ontoggle=async()=>{
      if(!panel.open||loaded||signal.aborted)return;
      loaded=true;pre.textContent='正在打开…';
      try{
        const text=new TextDecoder().decode(await bytes(path,signal));
        if(!signal.aborted)pre.textContent=text;
      }catch{
        if(signal.aborted)return;
        loaded=false;
        const a=node('a','在 GitHub 查看原文 ↗');
        a.href=repoURL+'/blob/main/'+path;a.rel='noopener noreferrer';a.target='_blank';
        pre.replaceChildren(a);
      }
    };
  }
  host.append(section);
}
