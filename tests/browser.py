"""Integration checks on a local server, GitHub Pages, or an offline HTML path.
Python 3.11, Playwright. Audio comes from the two credited examples.
"""
import argparse, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:8000/')
parser.add_argument('--browser', choices=['chromium', 'chrome', 'webkit'], default='chromium')
parser.add_argument('--width', type=int, default=390)
parser.add_argument('--motion', action='store_true', help='Also watch a full autoplay cycle.')
opt = parser.parse_args()
if not __debug__:
    raise SystemExit('Run Python with assertions enabled.')
offline = not opt.url.startswith(('https://','http://'))
base = Path(opt.url).resolve().as_uri() if offline else opt.url.rstrip('/')+'/'
errors, requests = [], []
with sync_playwright() as pw:
    engine = pw.webkit if opt.browser == 'webkit' else pw.chromium
    args = {} if opt.browser == 'webkit' else {'args': ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream']}
    if opt.browser == 'chrome':
        system = Path(os.environ.get('ProgramFiles','/'))/'Google/Chrome/Application/chrome.exe'
        if system.is_file():
            args['executable_path'] = str(system)
        else:
            args['channel'] = 'chrome'
    b = engine.launch(headless=True, **args)
    t = b.new_page(viewport={'width': opt.width, 'height': 900},
                   is_mobile=opt.width<=740, has_touch=opt.width<=740,
                   reduced_motion='no-preference' if opt.motion else 'reduce',
                   locale='zh-CN', accept_downloads=True, offline=offline)
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.on('request', lambda r: requests.append((r.method, r.url)) if r.url.startswith('http') else None)
    t.on('response', lambda r: errors.append((r.status, r.url)) if r.status>=400 else None)
    t.on('pageerror',lambda e:print('error',e,flush=True))
    t.set_default_timeout(25000)
    loc = t.locator
    def click(name):
        loc('#'+name).click()
    def label(name):
        return loc('#'+name).inner_text()
    def fits():
        assert t.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), t.url
    def go(name):
        t.evaluate('(page)=>location.hash=page',name)
        t.wait_for_function("""name=>here===name&&(name==='home'||document.getElementById('activeLab').getAttribute('aria-busy')==='false')""",arg=name)
        assert not loc('p.error').count(), loc('p.error').inner_text()
        fits()
    t.goto(base)
    t.wait_for_selector('.spotPanel[aria-hidden=false]')
    assert loc('.tile').count()==6 and loc('.tile.external').count()==2
    assert loc('.tile-language').get_attribute('href')=='https://github.com/krisgale34/micro-langid'
    assert loc('.tile-go').get_attribute('href').endswith('/go')
    order=['digits','speech','vision','pen','language','go']
    stage=loc('.spotShow')
    assert stage.get_attribute('data-current')=='digits'
    fits()
    for field in ['.intro h1','.intro p:first-of-type','#readLesson','#tryWriting','#sampleStop','#trySpeech']:
        box=loc(field).bounding_box()
        assert box and 0<=box['y'] and box['y']+box['height']<=min(900,568 if opt.width<=760 else 900), (field,box)
    assert '读懂原理' in label('readLesson') and '直接试玩' in label('tryWriting')
    assert loc('#readLesson').get_attribute('href')=='#notes'
    assert loc('#tryWriting').get_attribute('href')=='#digits'
    assert loc('#trySpeech').get_attribute('href')=='#speech'
    assert loc('#topics .tile').count()==4 and loc('#sources .tile').count()==2
    assert loc('#downloadLab').count()==int(not offline)
    if opt.motion:
        for k in order[1:]+order[:1]:
            expect(stage).to_have_attribute('data-current',k,timeout=8500)
        loc('.spotPause').click()
    expect(loc('.spotPause')).to_have_attribute('aria-label','播放轮播')
    for k in order:
        loc('.spotJump[data-topic="'+k+'"]').click()
        expect(stage).to_have_attribute('data-current',k)
        active=loc('.spotPanel[aria-hidden=false] a')
        assert active.get_attribute('href')==loc('.tile-'+k).get_attribute('href')
        fits()
    # Verify actual sample playback before loading any audio models.
    t.evaluate("""()=>{
        window.played={};
        const Context=window.AudioContext||window.webkitAudioContext;
        if(Context){
            const create=Context.prototype.createBufferSource;
            Context.prototype.createBufferSource=function(...args){
                const source=create.apply(this,args),start=source.start;
                source.start=function(...args){
                    played.duration=this.buffer.duration;played.started=true;
                    this.addEventListener('ended',()=>{played.ended=true},{once:true});
                    return start.apply(this,args);
                };
                return source;
            };
        }
        const start=HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play=function(...args){
            this.addEventListener('playing',()=>{played.duration=this.duration;played.started=true},{once:true});
            this.addEventListener('ended',()=>{played.ended=true},{once:true});
            return start.apply(this,args);
        }
    }""")
    click('sampleStop')
    t.wait_for_function("played.ended||!$('sampleHint').hidden",timeout=15000)
    if t.evaluate("played.ended"):
        assert t.evaluate("played.started&&Math.abs(played.duration-1)<.02")
        assert loc('#sampleHint').is_hidden()
    else:
        # Some WinCairo builds have no Web Audio or data/blob media playback.
        # The standalone document must still offer the exact sample for saving.
        assert offline and not t.evaluate("!!(window.AudioContext||window.webkitAudioContext)")
        import base64
        save=loc('#saveStop')
        assert save.is_visible() and save.get_attribute('download')=='stop.wav'
        assert base64.b64decode(save.get_attribute('href').split(',')[1])==(root/'assets/audio/stop.wav').read_bytes()
        print('No Web Audio in this engine. Verified offline WAV fallback.',flush=True)
    assert loc('#sampleStop').get_attribute('aria-pressed')=='false'
    assert not any('commands.f32' in u for _,u in requests)
    click('trySpeech')
    expect(loc('#word')).to_have_text('stop',timeout=25000)
    assert label('fastWord')=='stop' if opt.width<=760 else loc('#speechNow').is_hidden()
    click('useUp')
    expect(loc('#word')).to_have_text('up')
    assert loc('#fastWord').text_content()=='up'
    if not offline or t.evaluate("!!(window.AudioContext||window.webkitAudioContext)"):
        click('playCut')
        expect(loc('#listening')).to_have_text('已播完。',timeout=15000)
    go('home')
    click('tryWriting')
    t.wait_for_selector('#drawDigit')
    assert t.url.endswith('#digits')
    # A new stroke must replace the displayed example with the user's own input.
    import math
    loc('#drawDigit').scroll_into_view_if_needed()
    box=loc('#drawDigit').bounding_box()
    for j in range(49):
        x=box['x']+box['width']*(.5+.21*math.cos(j*math.pi/24))
        y=box['y']+box['height']*(.5+.3*math.sin(j*math.pi/24))
        t.mouse.move(x,y)
        if not j:t.mouse.down()
    t.mouse.up()
    expect(loc('#whichInk')).to_have_text('手写')
    expect(loc('#digitValue')).to_have_text('0')
    go('home')
    assert loc('#caseKey').text_content()==t.evaluate("study.key")
    for char,guess in [('B','0'),('4','6'),('Q','8')]:
        loc('#homeLetters [data-letter="'+char+'"]').click()
        assert label('caseGuess')==guess and loc('#caseKey mark').text_content()==char
        assert len(loc('#caseKey').text_content())==57
    click('readLesson')
    t.wait_for_selector('#codePoint')
    assert '8' in label('decision')
    assert len(t.locator('#scoreTable .winner').all())==1
    loc('#allScores').click()
    assert loc('#scoreTable tr:visible').count()==10
    for c,k in [('4','6'),('Q','8'),('B','0')]:
        loc('#scoreLetters [data-letter="'+c+'"]').click()
        assert loc('#scoreTable .winner th').text_content().startswith(k)
    t.evaluate("""()=>{for(let i=0;i<93;i++){
      const x=$('codePoint');x.value=i;x.dispatchEvent(new Event('input'));
      const p=$('caseGuess').textContent,t=$('scoreTable');
      if(!t.querySelector('.winner th').textContent.startsWith(p))throw Error('choice');
      for(const row of t.rows){
        const cells=Array.from(row.cells).slice(1).map(x=>Number(x.textContent.replace('−','-')));
        if(Math.abs(cells[0]+cells[1]-cells[2])>.00101)throw Error('sum');
      }
    }}""")
    loc('#articleLetters [data-letter=B]').click()
    for k,v in [('0','176'),('115','987'),('137','968'),('152','959')]:
        loc('[data-round="'+k+'"]').click()
        assert label('historyHits').startswith(v)
    fits()
    loc('.bar nav a[href="#menu"]').click()
    t.wait_for_selector('#menu')
    t.wait_for_timeout(180)
    assert 0<=loc('#menu').bounding_box()['y']<245,loc('#menu').bounding_box()
    go('home')
    print('home and tutorial ok',flush=True)
    loc('.spotJump[data-topic=go]').press('ArrowRight')
    expect(stage).to_have_attribute('data-current','digits')
    loc('.spotJump[data-topic=digits]').click()
    loc('.spotPanel[aria-hidden=false] a').click()
    t.wait_for_selector('#testPen')
    assert t.url.endswith('#digits')
    loc('[data-net="0"]').click()
    expect(loc('#digitValue')).to_have_text('0')
    loc('#normalize').uncheck()
    expect(loc('#digitValue')).to_have_text('6')
    loc('#normalize').check()
    expect(loc('#digitValue')).to_have_text('0')
    click('testPen')
    expect(loc('#checkHint')).to_contain_text('3,457',timeout=45000)
    loc('[data-net="2"]').click()
    for n in ['0','6','8']:
        loc('[data-digit="'+n+'"]').click()
        assert label('digitValue')==n
    click('eraseInk')
    assert label('digitValue')=='–'
    print('digits ok',flush=True)
    go('search')
    for rule,score in [('0','751'),('1','682'),('2','130')]:
        loc('#rule').select_option(rule)
        click('train')
        expect(loc('#train')).to_have_text('再搜一次',timeout=35000)
        assert score in label('trainingMessage')
        assert len(loc('#shortKey').text_content())==57
    click('fastCase')
    expect(loc('#train')).to_have_text('再搜一次',timeout=65000)
    assert '57 位全部相同' in label('caseRep'),label('caseRep')
    assert '968' in label('trainingMessage')
    assert label('digitValue')=='0'
    loc('#rule').select_option('0')
    loc('#fullSearch').check()
    click('train')
    print('search ok',flush=True)
    go('speech')
    assert label('word')=='stop'
    m=t.evaluate("$('melCanvas').toDataURL()")
    assert 'stop' in label('cutAnswer')
    click('useUp')
    expect(loc('#word')).to_have_text('up')
    assert t.evaluate("$('melCanvas').toDataURL()")!=m and 'up' in label('cutAnswer')
    click('usePair')
    expect(loc('#segments button')).to_have_count(2)
    assert label('word')=='stop'
    loc('#segments button').last.click()
    assert label('word')=='up'
    loc('#audioFile').set_input_files(root/'assets/audio/stop.wav')
    expect(loc('#audioStamp')).to_contain_text('stop.wav')
    assert label('word')=='stop'
    zero=(root/'assets/audio/up.wav').read_bytes()[:44]+bytes(32000)
    loc('#audioFile').set_input_files({'name':'quiet.wav','mimeType':'audio/wav','buffer':zero})
    expect(loc('#word')).to_have_text('静音')
    # A delayed old request must not overwrite a newer one.
    t.evaluate("""async()=>{
      const real=window.bytes, waitForOld=new Promise(resolve=>window.finishOld=resolve);
      window.bytes=async(...args)=>{
        const r=await real(...args);
        if(String(args[0]).endsWith('stop.wav')) await waitForOld;
        return r;
      };
      window.restoreRequest=()=>{window.bytes=real;window.finishOld()};
    }""")
    click('useStop')
    click('useUp')
    expect(loc('#word')).to_have_text('up')
    t.evaluate('restoreRequest()')
    t.wait_for_timeout(220)
    assert label('word')=='up'
    if opt.browser!='webkit':
        # Each start obtains a fresh synthetic MediaStream. Never request hardware.
        t.evaluate("""async()=>{
          const ctx=window.demoCtx=new AudioContext();await ctx.resume();
          const samples=await Promise.all(['stop','up'].map(async k=>
            ctx.decodeAudioData(await bytes('assets/audio/'+k+'.wav'))));
          window.testTracks=[];
          navigator.mediaDevices.getUserMedia=async()=>{
            const bus=ctx.createMediaStreamDestination(), src=ctx.createBufferSource();
            src.buffer=samples[testTracks.length%2];src.connect(bus);
            testTracks.push(bus.stream.getAudioTracks()[0]);
            window.startExample=()=>src.start(ctx.currentTime+.15);
            return bus.stream;
          };
        }""")
        for i,k in enumerate(['stop','up'],1):
            click('record')
            expect(loc('#record')).to_have_text('结束录音')
            assert label('word')=='–' and not loc('#voiceScores>*').count()
            t.evaluate('startExample()')
            t.wait_for_timeout(1550)
            click('record')
            expect(loc('#audioStamp')).to_contain_text('第 '+str(i)+' 次录音')
            assert label('word')==k, [label('word'),label('micMsg')]
            assert t.evaluate('testTracks.every(t=>t.readyState==="ended")')
        click('record')
        expect(loc('#record')).to_have_text('结束录音')
        click('cancelMic')
        assert label('word')=='–'
        assert t.evaluate('testTracks.every(t=>t.readyState==="ended")')
        t.evaluate('demoCtx.close()')
    print('speech ok',flush=True)
    go('vision')
    loc('#patchScale').select_option('8')
    click('patchNext')
    click('mask')
    assert '平均颜色' in label('maskWhat')
    loc('#imageFile').set_input_files(root/'assets/photos/coffee.png')
    expect(loc('#photoMsg')).to_contain_text('你的设备')
    assert loc('#mask').get_attribute('aria-pressed')=='false'
    print('vision ok',flush=True)
    go('pen')
    assert loc('#whichClip option').count()==10
    if label('motionPlay')=='暂停':
        click('motionPlay')
    loc('#penScrub').evaluate("input=>{input.value=86;input.dispatchEvent(new Event('input'))}")
    click('motionNext')
    assert loc('#penScrub').input_value()=='87'
    click('handoff')
    assert loc('#penScrub').input_value()!='87'
    for j in [9,0]:
        loc('#whichClip').select_option(str(j))
        expect(loc('#motionPlay')).to_be_enabled()
        assert label('nearTip')!='–'
    print('pen ok',flush=True)
    go('notes')
    before=label('letterNow')
    loc('#codePoint').press('ArrowRight')
    assert label('letterNow')!=before and loc('.weightDemo b').count()==10
    go('credits')
    assert 'ly99LLL' in label('activeLab')
    assert 'MIT' in label('activeLab')
    assert loc('#localNotices details').count()==5
    loc('#notice-credits summary').click()
    expect(loc('#notice-credits pre')).to_contain_text('制作、来源与许可',timeout=20000)
    for key in ['mit','vad','motion','by']:
        loc('[data-notice="'+key+'"]').first.click()
        t.wait_for_function('k=>document.querySelector("#notice-"+k+" pre").textContent.length>=950',arg=key)
        assert loc('#notice-'+key).evaluate('n=>n.open')
        fits()
    t.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:s=>{window.copied=s;return Promise.resolve()}},configurable:true})")
    click('copyPage')
    assert t.evaluate('window.copied')=='https://ly99lll.github.io/code-golf-lab/#credits'
    go('home')
    t.evaluate("Object.defineProperty(navigator,'clipboard',{value:null,configurable:true})")
    click('copyPage')
    assert loc('#shareMsg input').input_value()=='https://ly99lll.github.io/code-golf-lab/'
    assert not errors, errors
    if offline:
        assert not requests, requests
    for method,url in requests:
        assert method=='GET' and urlsplit(url).netloc==urlsplit(base).netloc,(method,url)
    print('PASS',opt.browser,opt.width,'px,',len(requests),'same-origin GET requests',base)
    b.close()
