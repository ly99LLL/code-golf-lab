"""Extract the float32 parameters for the report's local voice activity detector.

Usage: python pack_vad.py silero_vad_16k_op15.onnx
Source: https://github.com/snakers4/silero-vad/tree/v6.2.1/src/silero_vad/data
The 16 kHz model is copyright (c) 2020-present Silero Team, MIT.
See the included licenses/Silero-MIT.txt. Requires numpy and onnx.
No classifier parameters, speech labels or test recordings are used here.
"""
from pathlib import Path
from hashlib import sha256
import sys
import numpy as np
import onnx
from onnx.numpy_helper import to_array

def export(source):
    sha = sha256(source.read_bytes()).hexdigest()
    if sha != '7ed98ddbad84ccac4cd0aeb3099049280713df825c610a8ed34543318f1b2c49':
        raise ValueError('Expected the 16k op15 model from v6.2.1')
    weights = {t.name: to_array(t) for t in onnx.load(source).graph.initializer}
    result = [weights['model.stft.forward_basis_buffer']]
    # Lay out each convolution in time-major order so each dot product is contiguous.
    for layer in range(4):
        base = f'model.encoder.{layer}.reparam_conv.'
        w = weights[base+'weight'].transpose(0,2,1)
        if layer == 3:
            w = w[:,1,:]   # The final layer sees only one time step and zero padding.
        result += [w, weights[base+'bias']]
    rnn = 'model.decoder.rnn.'
    result += [np.concatenate([weights[rnn+'weight_ih'], weights[rnn+'weight_hh']],axis=1),
               weights[rnn+'bias_ih'] + weights[rnn+'bias_hh'],
               weights['model.decoder.decoder.2.weight'],weights['model.decoder.decoder.2.bias']]
    return b''.join(a.astype('<f4').tobytes() for a in result)

if __name__ == '__main__':
    raw = export(Path(sys.argv[1]))
    (Path(__file__).resolve().parents[2]/'assets/audio/silero.f32').write_bytes(raw)
    print(len(raw), sha256(raw).hexdigest())
