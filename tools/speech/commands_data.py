"""Prepare Speech Commands v0.02 for this project's microphone model.

Use the upstream archive as a stream. Do not unpack tar paths onto the filesystem.
Keep speakers of the v0.01 evaluation set out of fitting and validation. Class
10 (non-speech) is generated separately and never drawn from v0.01 evaluation audio.
"""
import re,hashlib,json,sys,wave,io,time,tarfile
from pathlib import Path
import numpy as np
from collections import Counter
LABELS='yes no up down left right on off stop go'.split()
HASH='af14739ee7dc311471de98f5f9d2c9191b18aedfe957f4a6ff791c709868ff58'
def digest(path):
    with path.open('rb')as f:
        h=hashlib.sha256()
        for a in iter(lambda:f.read(2**20),b''):h.update(a)
    return h.hexdigest()
def speaker(s):return re.search(r'([0-9a-f]{8})_nohash_',s)[1]
def prepare(archive,records,cache):
    if digest(archive)!=HASH:raise ValueError('Unexpected SHA-256 for the public speech_commands_v0.02.tar.gz file')
    cache.mkdir(exist_ok=True,parents=True)
    legacy=json.loads(records.read_bytes())
    excluded={speaker(s)for s,k,_ in legacy if k!=10}
    assert len(legacy)==3081 and len(excluded)==186
    print('Excluded v0.01 speakers',len(excluded))
    ids=[];heldout={};counts=Counter();t=time.monotonic()
    with tarfile.open(archive,'r|gz',bufsize=1024*1024)as tf,(cache/'commands.i16').open('wb')as data:
        for f in tf:
            if not f.isfile():continue
            name=f.name.lstrip('./')
            if name in ['validation_list.txt','testing_list.txt']:
                split='dev' if name.startswith('val') else 'test'
                entries=tf.extractfile(f).read().decode('utf8').splitlines()
                heldout[split]={speaker(s)for s in entries if s.strip()}
                continue
            if not name.endswith('.wav') or name.startswith('_background_noise_/'):continue
            sid=speaker(name)
            if sid in excluded:
                counts['excluded']+=1
                continue
            with wave.open(io.BytesIO(tf.extractfile(f).read()),'rb')as w:
                assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(1,2,16000)
                raw=w.readframes(16000)
            data.write(raw.ljust(32000,b'\0'))
            word=name.split('/')[0]
            ids.append([sid,LABELS.index(word) if word in LABELS else 11,name])
            if len(ids)%15000==0:print('Read',len(ids),round(time.monotonic()-t,1),flush=True)
    assert set(heldout)=={'dev','test'}
    assert not (heldout['dev'] & heldout['test'])
    df={k:[] for k in ['train','dev','test']}
    for i,(sid,y,name)in enumerate(ids):
        s='dev' if sid in heldout['dev'] else ('test' if sid in heldout['test'] else 'train')
        df[s].append(i)
    for k,v in df.items():
        counts[k]=[sum(1 for i in v if ids[i][1]==c) for c in range(12)]
        counts[k+'_speakers']=len({ids[i][0]for i in v})
        assert not {ids[i][0]for i in v} & excluded
    counts['total']=len(ids)
    print('Split',dict(counts))
    np.savez(cache/'splits.npz',y=np.array([i[1]for i in ids],np.int64),**{k:np.asarray(v,dtype=np.int64)for k,v in df.items()})
    (cache/'manifest.json').write_text(json.dumps(ids),encoding='utf8')
    (cache/'split-info.json').write_text(json.dumps(dict(counts),indent=2),encoding='utf8')
if __name__=='__main__':
    prepare(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else Path('sound/all.json'),Path('commands-cache'))
