"""Prepare the Speech Commands v0.01 test set for audit and speaker exclusion.
Use the public archive linked in REPRODUCE.md. Never extract arbitrary paths.
"""
from pathlib import Path
import io, json, tarfile, wave, hashlib, sys

words = 'yes no up down left right on off stop go _silence_ _unknown_'.split()
examples = {'stop/68dd409e_nohash_0.wav', 'up/43fc47a7_nohash_0.wav'}
expected = 'baa084f6b62c91de660ff0588ae4dfc4e4d534aa99ac0e5f406cba75836cbd00'

def prepare(path, dest):
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError('Expected the original v0.01 test archive')
    dest.mkdir(exist_ok=True, parents=True)
    found, rows = set(), []
    with tarfile.open(path, 'r|gz') as archive, (dest/'test.i16').open('wb') as out:
        for entry in archive:
            if not entry.isfile() or not entry.name.endswith('.wav'):
                continue
            name = entry.name.removeprefix('./')
            word = name.split('/')[0]
            with wave.open(io.BytesIO(archive.extractfile(entry).read()), 'rb') as src:
                assert src.getparams()[:3] == (1, 2, 16000)
                pcm = src.readframes(16000).ljust(32000, b'\0')
            out.write(pcm)
            rows.append([name, words.index(word), None])
            if name in examples:
                found.add(name)
                with wave.open(str(dest/(word+'.wav')), 'wb') as wav:
                    wav.setparams((1, 2, 16000, 0, 'NONE', 'not compressed'))
                    wav.writeframes(pcm)
    assert found == examples and len(rows) == 3081
    (dest/'all.json').write_text(json.dumps(rows), encoding='utf-8')
    print('Prepared', len(rows), 'examples in', dest)

if __name__=='__main__':
    prepare(Path(sys.argv[1]), Path(sys.argv[2] if len(sys.argv)>2 else 'sound'))
