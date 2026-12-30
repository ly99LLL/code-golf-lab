"""Original UNIPEN paths from the pen digit data (Alpaydin & Alimoglu, UCI).
Only --fetch reads the network. Keep writer ids for the independent split.
Source https://doi.org/10.24432/C5MG6K licensed CC BY 4.0.
"""
from pathlib import Path
from unlzw3 import unlzw
import os,io,zipfile,json,sys,collections,hashlib,re,urllib.request,argparse
root=Path(__file__).resolve().parents[1]
url='https://archive.ics.uci.edu/static/public/81/pen+based+recognition+of+handwritten+digits.zip'
digest='1e02bea023613c2b11c9492f6f34caf975420455934f3527d270cee9a1f03b64'
def decode(z,split):
    raw=unlzw(z.read('pendigits-orig.'+split+'.Z')).decode('ascii')
    examples=[]
    for item in raw.split('.SEGMENT DIGIT')[1:]:
        label=int(re.search(r'"(\d)"',item).group(1))
        check,writer,num=map(int,re.search(r'\.COMMENT\s+(\d+)\s+(\d+)\s+(\d+)',item).groups())
        assert check==label
        strokes=[]
        for line in re.findall(r'\.PEN_DOWN(.*?)\.PEN_UP',item,flags=re.S):
            pts=[list(map(int,p.split()))for p in line.strip().splitlines()if p.strip()]
            if pts:strokes.append(pts)
        assert strokes and all(len(p)==2 for stroke in strokes for p in stroke)
        examples.append([writer,num,label,strokes])
    assert len(examples)==(7494 if split=='tra'else 3498)
    return examples

def encode(examples):
    buf=bytearray()
    def unsigned(v):
        while v>=128:
            buf.append(128|(v&127));v>>=7
        buf.append(v)
    def signed(v):unsigned(v*2 if v>=0 else -2*v-1)
    unsigned(len(examples))
    for writer,num,label,strokes in examples:
        buf.append(label+writer*16)
        unsigned(num)
        unsigned(len(strokes))
        for stroke in strokes:
            unsigned(len(stroke))
            x=y=0
            for px,py in stroke:
                signed(px-x);signed(py-y)
                x=px;y=py
    return bytes(buf)
def write(directory,data,kind):
    dest=directory/('pen-'+kind+'.json')
    dest.write_bytes(json.dumps(data,separators=(',',':')).encode('ascii'))
    print(kind,len(data),sorted(set(i[0]for i in data)),dest.stat().st_size)
def prepare(archive,directory,fetch=False):
    if archive.exists():data=archive.read_bytes()
    elif fetch:
        with urllib.request.urlopen(url,timeout=65)as req:data=req.read()
    else:raise FileNotFoundError('Provide pendigits.zip or give --fetch')
    if hashlib.sha256(data).hexdigest()!=digest:raise ValueError('Unexpected UCI archive')
    with zipfile.ZipFile(io.BytesIO(data))as z:
        train=decode(z,'tra')
        test=decode(z,'tes')
        writers=sorted(set(i[0]for i in train))
        outside=set(i[0]for i in test)
        # The original train/test files number writers separately, each from 1.
        # UCI documents the two sets as writer-independent.
        assert writers==list(range(1,31)) and outside==set(range(1,15))
        assert not {str(q[3])for q in train}.intersection(str(q[3])for q in test)
        directory.mkdir(exist_ok=True,parents=True)
        write(directory,[r for r in train if r[0]in writers[:-5]],'learn')
        write(directory,[r for r in train if r[0]in writers[-5:]],'val')
        write(directory,test,'test')
        (directory/'traces.bin').write_bytes(encode(test))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive',nargs='?',type=Path,default=root/'data/pendigits.zip')
    p.add_argument('--out',type=Path,default=root/'data')
    p.add_argument('--fetch',action='store_true')
    a=p.parse_args()
    prepare(a.archive,a.out,a.fetch)
