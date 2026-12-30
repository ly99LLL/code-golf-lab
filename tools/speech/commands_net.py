"""An independent microphone assistant. No data, weights or predictions from
the 562-byte classifier enter the network. Shape convention B x 1 x time x mel.
"""
import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np
NAMES='yes no up down left right on off stop go silence unknown'.split()
STAGES=[(16,1),(24,1),(40,2),(64,2)]
def mel_filters():
    mel=lambda f:2595*np.log10(1+f/700)
    hz=700*(10**(np.linspace(mel(65.),mel(7600.),50)/2595)-1.)
    f=16000*np.arange(257)[:,None]/512
    slopes=(f-hz)/(np.diff(hz,append=hz[-1]+1))
    lo=slopes[:,:48]
    hi=(hz[2:]-f)/(hz[2:]-hz[1:-1])
    w=np.maximum(0,np.minimum(lo,hi))
    return (w/np.maximum(w.sum(axis=0),1e-9)).astype(np.float32)
class Frontend(nn.Module):
    def __init__(self):
        super().__init__()
        self.register_buffer('mel',torch.from_numpy(mel_filters()))
        self.register_buffer('window',torch.hann_window(400,periodic=False))
    def forward(self,x):
        # Pre-emphasis and 25 ms Hann windows every 10 ms.
        high=F.pad(x[:,1:]-.94*x[:,:-1],(201,200))
        frames=high.unfold(1,400,160)[:,:100]*self.window
        z=torch.fft.rfft(frames,n=512)
        m=(z.real.square()+z.imag.square())@self.mel
        floor=m.amax(dim=(1,2),keepdim=True)*1e-7+1e-12
        f=torch.log(torch.maximum(m,floor))
        f=f-f.mean(dim=(1,2),keepdim=True)
        f=f-.40*f.mean(dim=1,keepdim=True)
        f=f*torch.rsqrt(f.square().mean(dim=(1,2),keepdim=True)+.7)
        return f[:,None]
def layer(a,b,k=3,s=1,last=False):
    conv=nn.Conv2d(a,b,k,stride=s,padding=k//2,bias=False)
    return nn.Sequential(conv,nn.BatchNorm2d(b),nn.Identity() if last else nn.ReLU(inplace=True))
class Basic(nn.Module):
    def __init__(self,n):
        super().__init__()
        self.a=layer(n,n)
        self.b=layer(n,n,last=True)
    def forward(self,x):return F.relu(x+self.b(self.a(x)),inplace=True)
class Commands(nn.Module):
    def __init__(self):
        super().__init__()
        block=[];prev=1
        for c,n in STAGES:
            block.append(layer(prev,c,5 if prev==1 else 3,2))
            block.extend(Basic(c)for i in range(n));prev=c
        self.encoder=nn.Sequential(*block)
        self.final=nn.Sequential(nn.Dropout(.15),nn.Linear(prev,12))
        for mod in self.modules():
            if isinstance(mod,nn.Conv2d):
                nn.init.kaiming_normal_(mod.weight,mode='fan_out',nonlinearity='relu')
            elif isinstance(mod,Basic):
                nn.init.constant_(mod.b[1].weight,.55)
    def forward(self,x):
        x=self.encoder(x)
        return self.final(x.mean(dim=(2,3)))
def parameter_count(m):return sum(p.numel() for p in m.parameters())
