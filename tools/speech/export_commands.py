"""Fold batch normalization into convolutions and export portable float32.
For a complete local audit pass the folder containing commands-cache and
a raw evaluation PCM file. No training or selection uses the test labels.
"""
import hashlib,sys,time,json
from pathlib import Path
from commands_net import *
def encode(net):
    phase=np.arange(256)*(2*np.pi/512)
    data=[np.hanning(400),np.cos(phase),-np.sin(phase),mel_filters().T]
    def layer(block):
        conv,bn=block[0:2]
        gain=bn.weight*torch.rsqrt(bn.running_var+bn.eps)
        bias=bn.bias-bn.running_mean*gain
        kernel=conv.weight*gain[:,None,None,None]
        oc,ic,k,_=kernel.shape
        data.append(bias.detach().cpu().numpy())
        data.append(kernel.detach().cpu().numpy().reshape(oc//8,8,ic,k,k).transpose(0,3,4,2,1))
    for mod in net.encoder:
        if isinstance(mod,Basic):layer(mod.a);layer(mod.b)
        else:layer(mod)
    data.extend([net.final[1].bias.detach().cpu().numpy(),net.final[1].weight.detach().cpu().numpy()])
    return b''.join(a.astype('<f4').tobytes(order='C') for a in data)
def report(name,logits,y):
    yhat=logits.argmax(axis=1)
    matrix=np.bincount(12*y+yhat,minlength=144).reshape(12,12)
    hit=np.trace(matrix)
    print(name,'matched',hit,len(y),'rate',round(hit/len(y),5),'stop, down, up')
    for i in [8,3,2]:print(NAMES[i],matrix[i].tolist(),round(matrix[i,i]/matrix[i].sum(),4))
    return {'n':len(y),'hits':int(hit),'matrix':matrix.tolist()}
@torch.inference_mode()
def run(base,raw=None,labels=None):
    torch.set_num_threads(4)
    net=Commands().eval()
    net.load_state_dict(torch.load(base/'best.pt',map_location='cpu',weights_only=True))
    data=encode(net);out=base/'commands.f32';out.write_bytes(data)
    print('Model',len(data)//4,'values',hashlib.sha256(data).hexdigest(),flush=True)
    front=Frontend().eval()
    if raw is None:return
    device='cuda' if torch.cuda.is_available() else 'cpu'
    if device=='cuda':
        torch.backends.cudnn.allow_tf32=False
        torch.backends.cuda.matmul.allow_tf32=False
    net=net.to(device);front=front.to(device)
    def infer(x):
        merged=[]
        for j in range(0,len(x),128):
            audio=torch.from_numpy(x[j:j+128]).to(device).float()/32768
            m=front(audio)
            merged.append(net(m).cpu().numpy())
        return np.concatenate(merged)
    x=np.fromfile(raw,dtype='<i2').reshape(-1,16000)
    y=np.asarray([i for _,i,_ in json.loads(labels.read_bytes())])
    preds=infer(x)
    stats={'old_test':report('v0.01',preds,y)}
    preds.astype('<f4').tofile(base/'baseline-logits.f32')
    x2=Path('commands-cache')
    if x2.exists():
        z=np.load(x2/'splits.npz')
        tst=z['test']
        voices=np.memmap(x2/'commands.i16',dtype='<i2',mode='r').reshape(-1,16000)[tst]
        stats['new_test']=report('v0.02 remaining test',infer(voices),z['y'][tst])
    (base/'results.json').write_text(json.dumps(stats,indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
