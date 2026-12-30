"""Bundle the same website for offline use. Python 3.10+, standard library only.

Run python tools/offline.py to refresh offline.html or pass --check to compare.
Only named, redistributable resources from this repository can be included.
"""
import argparse
import base64
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'offline.html'
DEFERRED = ['digits', 'search', 'acoustics', 'speech', 'patch', 'vision',
            'hand-view', 'pen', 'notes']
NOTICES = ['LICENSE', 'CREDITS.md', 'licenses/CC-BY-4.0.txt',
           'licenses/Silero-MIT.txt', 'licenses/Unitree-BSD-3-Clause.txt']

def read(name):
    return (ROOT / name).read_text(encoding='utf-8')

def encoded(name):
    return base64.b64encode((ROOT/name).read_bytes()).decode('ascii')

def resources():
    files = [
        'web/recorder.js', 'web/search-worker.js', 'assets/motion/index.json',
        'assets/photos/camera.png', 'assets/photos/chelsea.png', 'assets/photos/coffee.png'
    ]
    files.extend('assets/audio/'+name for name in (
        'stop.wav', 'up.wav', 'commands.f32', 'silero.f32', 'commands.wasm', 'commands-base.wasm'))
    files.extend('assets/ink/'+name for name in ('ink.bin', 'inkd.bin', 'learn.bin', 'traces.bin'))
    files.extend('assets/ink/'+name+suffix+'.wasm'
                 for name in ('inkwide', 'inkwasm', 'search') for suffix in ('', 'Base'))
    files.extend('assets/motion/clip_%03d.bin' % k for k in (1, 2, 4, 5, 6, 7, 8, 9, 10, 11))
    data = {path: encoded(path) for path in files}
    data['notices'] = {path: read(path) for path in NOTICES}
    return json.dumps(data, separators=(',', ':'), ensure_ascii=False).replace('<', r'\u003c')

def render():
    page = read('index.html')
    scripts = []
    def take(match):
        scripts.append(match[1])
        return ''
    def style(match):
        return '<style>\n'+read(match[1])+'</style>'
    page = re.sub(r'<link rel="stylesheet" href="(web/[\w-]+\.css)(?:\?[^"]*)?">', style, page)
    page = re.sub(r'<script src="(web/[\w-]+\.js)(?:\?[^"]*)?" defer></script>\n?', take, page)
    if not scripts or scripts[-1] != 'web/site.js':
        raise RuntimeError('Check the entry points in index.html')
    scripts.extend('web/'+name+'.js' for name in DEFERRED)
    page = page.replace('web/mark.svg', 'data:image/svg+xml;base64,'+encoded('web/mark.svg'))
    page = re.sub(r'(?m)^<meta (?:property="og:|name="twitter:).*?\n', '', page)
    page = re.sub(r'<a id="downloadLab"[^>]*>[^<]*</a>', '', page)
    page = page.replace('分享的链接只打开页面，不含你的笔迹、录音或照片。',
                        '可转发此文件，也可复制同一页面的在线链接。你的笔迹、录音和照片不会随之分享。')
    page = page.replace('<body>', '''<body>
<aside id="previewHint" class="wrap">
  <h2>乱码实验室 · 原理与试玩</h2>
  <p>如果文件预览停留在这里，请保存 HTML 后用浏览器打开，也可以直接访问在线版。</p>
  <a class="textlink" href="https://ly99lll.github.io/code-golf-lab/">打开在线版 ↗</a>
</aside>''')
    if re.search(r'<script\s+src|<link rel="stylesheet"|src="web/|id="downloadLab"', page):
        raise RuntimeError('An external dependency remains in the template')
    sources = '\n;\n'.join(read(file) for file in scripts)
    if re.search('</script', sources, re.I):
        raise RuntimeError('Inline script needs escaping')
    extra = '<script type="application/json" id="packedFiles">'+resources()+'</script>\n'
    extra += '<script>\n'+sources+'\n</script>\n'
    return page.replace('</body>', extra+'</body>').encode('utf-8')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='check the existing file without changing it')
    options = parser.parse_args()
    output = render()
    if options.check:
        if not OUTPUT.exists() or OUTPUT.read_bytes() != output:
            raise SystemExit('Run python tools/offline.py to refresh the download.')
        print('Offline copy matches source.')
    else:
        OUTPUT.write_bytes(output)
        print(OUTPUT.name, len(output), 'bytes')

if __name__ == '__main__':
    main()
