"""Synthetic microphone variation for training only. No held-out audio is mixed in."""
import math,torch
import torch.nn.functional as F
class Augment:
    def __init__(self,device,wide=False,room=False):
        self.t=torch.arange(16000,device=device)[None,:]
        self.time=torch.arange(100,device=device)[None,:,None]
        self.band=torch.arange(48,device=device)[None,None,:]
        self.dev=device
        self.wide=wide
        self.room=room
        if wide:
            self.f=torch.arange(8001,device=device)[None,:]*2
            self.bank=None;self.counter=0
    def varied_background(self,B):
        # Filter generated noise to mimic fans, rumble, electrical buzz and
        # room/microphone response without taking any test background clips.
        if self.counter%60==0:
            n=384
            def rand():return torch.rand((n,1),device=self.dev)
            w=torch.randn(n,16000,device=self.dev)
            tilt=(self.f+15+180*rand())**(-1.35*rand()**.8)
            lowpass=1/(1+(self.f/(150+7500*rand().square()))**(2+4*rand()))
            texture=F.interpolate(torch.randn(n,1,22,device=self.dev),size=8001,mode='linear',align_corners=False)[:,0]
            z=torch.fft.irfft(torch.fft.rfft(w)*tilt*lowpass*torch.exp(texture*.6))
            z/=z.square().mean(dim=1,keepdim=True).sqrt()+1e-8
            self.bank=z
        self.counter+=1
        return self.bank[torch.randint(len(self.bank),(B,),device=self.dev)]
    def textures(self,examples):
        # Stationary, word-free textures using spectral shape from training
        # recordings only. Avoid the background tracks in the older test corpus.
        b=len(examples);d=self.dev
        s=examples.unfold(1,512,160)*torch.hann_window(512,device=d)
        e=torch.fft.rfft(s,n=512).abs()
        typical=e.mean(1)
        low=e.kthvalue(15,dim=1).values
        select=torch.rand(b,1,device=d)
        curves=torch.where(select<.7,low,typical)
        curve=F.interpolate(curves[:,None],size=8001,mode='linear',align_corners=False)[:,0]
        y=torch.fft.irfft(torch.fft.rfft(torch.randn(b,16000,device=d))*curve)
        return y/torch.sqrt(y.square().mean(1,keepdim=True)+1.e-9)
    def sound(self,x,y):
        B=len(x)
        def u():return torch.rand((B,1),device=x.device)
        t=self.t
        # Leave some examples in their original position; play others at
        # different speeds and offsets. Gather outside the waveform returns zero.
        shift=(u()-.5)*3900*(u()<.86)
        speed=1+(u()-.5)*.34*(u()<.83)
        p=(t-8000)*speed+8000+shift
        i=p.floor().long()
        z=F.pad(x,(1,1))
        body=z.gather(1,(i+1).clamp(0,16001))
        x=body+(p-i)*(z.gather(1,(i+2).clamp(0,16001))-body)
        for upper,scale in [(530,.43),(1680,.25),(2900,.14)]:
            delay=(38+u()*upper).long()
            x=x+(2*u()-1)*scale*(u()<.62)*x.gather(1,(t-delay).clamp_min(0))*(t>=delay)
        # Relative loudness ranges, including very soft speech.
        rms=(x.square().mean(1,keepdim=True)+1e-9).sqrt()
        is_noise=(y==10)[:,None]
        if self.room:
            bank=self.textures(x[:32])
            texture=bank[torch.randint(len(bank),(B,),device=self.dev)]
        x=x/rms*(~is_noise)
        white=torch.randn_like(x)
        low=F.interpolate(torch.randn((B,1,1500),device=x.device),size=16000,mode='linear',align_corners=False)[:,0]
        hum=torch.sin(t*(2*math.pi/16000)*(48+u()*233)+6*u())
        field=white*(.08+u())+low*(1.5*u())+hum*(u().square()*.7)
        if self.wide:
            field=torch.where(u()<.74,self.varied_background(B)+hum*(u()*.3),field)
        if self.room:
            a=F.interpolate(torch.randn(B,1,8,device=x.device),size=16000,mode='linear',align_corners=False)[:,0]
            field=torch.where(u()<.62,texture+.05*field,field)
            field=field*torch.exp(a*.30*u())*(.65+u())
        level=torch.where(is_noise,2.3*u(),(u()<.77)*10**(-1.8+u()*1.27))
        x=x+field*level
        # Short non-verbal sounds, distinct from the initial frication of a word.
        age=t-(u()*16000)
        amp=torch.exp(-age.clamp_min(0)/(28+u()*440))*(age>=0)
        tap=amp*(white*.42+hum*.58)
        x=x+tap*(.7+6*u())*(u()<torch.where(is_noise,.52,.13))
        x=x*(10**(-2.4+u()*1.68))
        return x.clamp_(-1,1)
    def spec(self,s):
        n=len(s);d=self.dev
        def u():return torch.rand(n,1,1,device=d)
        x=s[:,0]
        # Smooth simulated variations in microphone response.
        x=x+F.interpolate(torch.randn(n,1,6,device=d),size=48,mode='linear',align_corners=False)*.16
        offset=u()*48
        skip=(self.band>=offset)&(self.band<offset+u()*5)&(u()<.70)
        offset=u()*100
        skip=skip|((self.time>=offset)&(self.time<offset+u()*9)&(u()<.64))
        return x.masked_fill(skip,0)[:,None]
