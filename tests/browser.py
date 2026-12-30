"""Integration checks against a local server, or the public Pages site.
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
base = opt.url.rstrip('/') + '/'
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
                   locale='zh-CN', accept_downloads=True)
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.on('request', lambda r: requests.append((r.method, r.url)) if r.url.startswith('http') else None)
    t.on('response', lambda r: errors.append((r.status, r.url)) if r.status>=400 else None)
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
    order=['pen','digits','language','speech','vision','go']
    stage=loc('.spotShow')
    assert stage.get_attribute('data-current')=='pen'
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
    loc('.spotJump[data-topic=go]').press('ArrowRight')
    expect(stage).to_have_attribute('data-current','pen')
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
    go('search')
    for rule,score in [('0','751'),('1','682'),('2','130')]:
        loc('#rule').select_option(rule)
        click('train')
        expect(loc('#train')).to_have_text('再搜一次',timeout=35000)
        assert score in label('trainingMessage')
        assert len(loc('#shortKey').text_content())==57
    loc('#rule').select_option('0')
    loc('#fullSearch').check()
    click('train')
    go('speech')
    assert label('word')=='stop'
    click('useUp')
    expect(loc('#word')).to_have_text('up')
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
      const real=window.fetch, waitForOld=new Promise(resolve=>window.finishOld=resolve);
      window.fetch=async(...args)=>{
        const r=await real(...args);
        if(String(args[0]).endsWith('stop.wav')) await waitForOld;
        return r;
      };
      window.restoreRequest=()=>{window.fetch=real;window.finishOld()};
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
            ctx.decodeAudioData(await (await fetch('assets/audio/'+k+'.wav')).arrayBuffer())));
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
    go('vision')
    loc('#patchScale').select_option('8')
    click('patchNext')
    click('mask')
    assert '平均颜色' in label('maskWhat')
    loc('#imageFile').set_input_files(root/'assets/photos/coffee.png')
    expect(loc('#photoMsg')).to_contain_text('你的设备')
    assert loc('#mask').get_attribute('aria-pressed')=='false'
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
    go('notes')
    before=label('letterNow')
    loc('#codePoint').press('ArrowRight')
    assert label('letterNow')!=before and loc('.weightDemo b').count()==10
    go('credits')
    assert 'ly99LLL' in label('activeLab')
    assert 'MIT' in label('activeLab')
    go('home')
    assert not errors, errors
    for method,url in requests:
        assert method=='GET' and urlsplit(url).netloc==urlsplit(base).netloc,(method,url)
    print('PASS',opt.browser,opt.width,'px,',len(requests),'same-origin GET requests',base)
    b.close()
