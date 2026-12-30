"""Train a small local handwriting recogniser. Only the training split is read."""
from pathlib import Path
import argparse, json, hashlib, os, time, math, struct, random
import numpy as np
import cv2
import torch
from torch import nn
from torch.nn import functional as F
cv2.setNumThreads(1)
# Polylines use a 10-by-16 writing grid. Separated strokes share the transform.
SHAPES=[
 [None],
 [[(2,4),(5,0),(5,16)],[(5,0),(5,16)],[(1,5),(5,0),(5,16)],[(2,4),(5,0),(5,16),None,(2,16),(8,16)]],
 [[(0,4),(1,2),(3,0),(7,0),(9,2),(10,4),(9,6),(7,9),(0,16),(10,16)],[(0,3),(2,1),(5,0),(8,1),(9,3),(8,7),(1,15),(0,16),(10,16)]],
 [[(0,1),(4,0),(8,0),(9,2),(8,5),(5,7),(3,8),(7,8),(9,10),(9,13),(7,15),(4,16),(1,15),(0,14)],[(0,1),(9,0),(3,7),(7,7),(9,9),(9,12),(8,14),(5,16),(2,16),(0,14)]],
 [[(7,16),(7,0),(0,11),(10,11)],[(2,0),(0,10),(10,10),None,(7,1),(7,16)],[(6,0),(0,11),(10,11),None,(7,2),(7,16)]],
 [[(10,0),(2,0),(1,7),(5,6),(8,7),(10,9),(10,12),(8,15),(5,16),(2,16),(0,14)],[(8,0),(1,0),(0,8),(3,7),(7,7),(9,9),(9,13),(7,15),(3,16),(0,15)]],
 [[(8,0),(5,1),(2,4),(0,9),(0,13),(2,15),(5,16),(8,15),(10,12),(9,9),(7,7),(4,7),(1,9),(0,11)],[(6,0),(2,5),(0,10),(0,13),(2,16),(7,16),(9,14),(9,10),(7,8),(4,8),(1,10)]],
 [[(0,0),(10,0),(3,16)],[(0,0),(10,0),(3,16),None,(2,8),(8,8)],[(0,3),(0,0),(10,0),(3,16)]],
 [[(5,8),(1,5),(1,2),(3,0),(7,0),(9,2),(9,5),(5,8),(1,10),(0,13),(2,16),(8,16),(10,13),(9,10),(5,8)]],
 [[(9,6),(8,2),(6,0),(3,0),(0,3),(0,6),(2,8),(6,8),(9,5),(9,10),(6,16)],[(9,3),(6,0),(2,0),(0,2),(0,6),(2,9),(6,9),(9,6),(9,1),(9,16)]]
]
def sketch(label,r):
    ps=r.choice(SHAPES[label])
    if label==0:
        phase=r.uniform(-2.2,-.9) if r.random()<.8 else r.uniform(0,6.28)
        span=r.uniform(.90,1.16);a=r.uniform(2.8,6.8)
        ps=[(5+a*math.cos(phase+i*span*.15708),8+8*math.sin(phase+i*span*.15708))for i in range(41)]
        if r.random()<.35:ps[-1]=(ps[-1][0]+r.uniform(-1.5,1.5),ps[-1][1]+r.uniform(0,2))
    if label==8 and r.random()<.5:
        ps=[(5+4.7*math.sin(i*.31416),8+8*math.sin(i*.15708))for i in range(41)]
    out=np.zeros((112,112),np.uint8)
    sx,sy=r.uniform(3.1,6.8),r.uniform(4.5,5.7)
    sl=r.uniform(-1.35,1.0);off=r.uniform(-4,4);w=r.randint(6,15)
    prev=None
    for point in ps:
        if point is None:prev=None;continue
        x,y=point;d=1.5 if label in (0,8) else 2.3
        p=(round(56+(x-5)*sx+(y-8)*sl+off+r.uniform(-d,d)),round(56+(y-8)*sy+r.uniform(-d,d)))
        if prev is not None:cv2.line(out,prev,p,255,w,cv2.LINE_AA)
        prev=p
    return cv2.resize(out,(28,28),interpolation=cv2.INTER_AREA)

def model(wide=False):
    layers=[]
    dims=[1,24,32,48,64,96] if wide else [1,12,16,32,32,64]
    for z,(i,j) in enumerate(zip(dims[:4],dims[1:5])):
        layers.extend([nn.Conv2d(i,j,3,bias=False),nn.BatchNorm2d(j),nn.ReLU(inplace=True)])
        if z in [1,3]:layers.extend([nn.MaxPool2d(2),nn.Dropout2d(.08)])
    return nn.Sequential(*layers,nn.Flatten(),nn.Linear(dims[4]*16,dims[5],bias=False),nn.BatchNorm1d(dims[5]),
                         nn.ReLU(inplace=True),nn.Dropout(.20),nn.Linear(dims[5],10))
def encode(net):
    buf=bytearray()
    for i,layer in enumerate(net):
        if not isinstance(layer,(nn.Conv2d,nn.Linear)):continue
        v=layer.weight.detach().numpy()
        if layer.bias is None:
            bn=net[i+1]
            scale=(bn.weight*torch.rsqrt(bn.running_var+bn.eps)).detach().numpy()
            bias=bn.bias.detach().numpy()-scale*bn.running_mean.numpy()
            v=v*scale.reshape([-1]+[1]*(v.ndim-1))
        else:bias=layer.bias.detach().numpy()
        if v.ndim==4:v=v.transpose(0,2,3,1)
        elif v.shape[1]>=512:v=v.reshape(len(bias),-1,4,4).transpose(0,2,3,1)
        v=v.reshape((len(bias),-1))
        scales=np.max(np.abs(v),axis=1)/127
        quant=np.rint(v/scales[:,None]).clip(-127,127).astype(np.int8)
        buf.extend(bias.astype('<f4').tobytes())
        buf.extend(scales.astype('<f4').tobytes())
        buf.extend(quant.T.tobytes())
    return buf

def augment(x, g, heavy):
    n=x.size(0)
    jitter=(torch.rand(n,6,generator=g)*2-1)
    a,b,c,d,e,f=jitter.unbind(1)
    angle=.215*a
    if heavy:angle=angle*1.2
    scale=1+b*.115
    tx,ty=d*.11,e*.11
    mat=torch.stack((scale+.10*c, -angle+f*.12,tx,angle, scale,ty),1).reshape(-1,2,3)
    grid=F.affine_grid(mat,x.size(),align_corners=False)
    img=F.grid_sample(x,grid,mode='bilinear',align_corners=False)
    if heavy:
        # Small elastic warps and variable stroke widths.
        n0=n//5
        disp=F.interpolate(torch.randn(n0,2,4,4,generator=g),size=28,mode='bicubic',align_corners=False)
        img[:n0]=F.grid_sample(x[:n0],grid[:n0]+disp.permute(0,2,3,1)*.048,align_corners=False)
    m=n//6
    s=(torch.rand(m,1,1,1,generator=g)*.52)
    img[:m]=torch.lerp(img[:m],F.max_pool2d(img[:m],3,1,1),s)
    img[m:2*m]=torch.lerp(img[m:2*m],-F.max_pool2d(-img[m:2*m],3,1,1),s*.84)
    img[-m:]=x[-m:]
    return img.contiguous(memory_format=torch.channels_last)

def run(args):
    start=time.monotonic()
    torch.set_num_threads(args.threads)
    torch.manual_seed(args.seed);g=torch.Generator().manual_seed(args.seed)
    rng=random.Random(args.seed)
    p=Path(args.archive)
    if hashlib.sha256(p.read_bytes()).hexdigest()!='731c5ac602752760c8e48fbffcf8c3b850d9dc2a2aedcf2cc48468fc17b673d1':
        raise ValueError('Require original Keras MNIST archive')
    data=np.load(p)
    x=torch.tensor(data['x_train'][:,None]).float().div_(255)
    y=torch.tensor(data['y_train']).long()
    # Hold out the last 6000 training images for selection, never use x_test.
    xv,yv=x[54000:],y[54000:]
    nart=args.sketches
    print(torch.__version__,args,flush=True)
    art=np.stack([sketch(i%10,rng)for i in range(nart)])
    xx=torch.cat([x[:54000],torch.tensor(art[:,None]).float().div_(255)])
    yy=torch.cat([y[:54000],torch.arange(nart)%10])
    extra=None
    if args.tablet:
        def load_strokes(split):
            raw=np.fromfile(Path(args.tablet)/('pen-'+split+'.bin'),dtype=np.uint8)
            n=len(raw)//785
            assert n==(6246 if split=='learn'else 1248)
            return torch.tensor(raw[:n*784].reshape(n,1,28,28)).float().div_(255),torch.tensor(raw[n*784:]).long()
        tx,ty=load_strokes('learn')
        xx=torch.cat([xx,tx.repeat(args.repeats,1,1,1)])
        yy=torch.cat([yy,ty.repeat(args.repeats)])
        extra=load_strokes('val')
    print('prepared',xx.shape,flush=True)
    net=model(args.wide).to(memory_format=torch.channels_last)
    opt=torch.optim.AdamW(net.parameters(),lr=.002,weight_decay=.007)
    n=args.epochs
    steps=math.ceil(len(xx)/args.batch)
    sch=torch.optim.lr_scheduler.OneCycleLR(opt,.0045,epochs=n,steps_per_epoch=steps,pct_start=.14,div_factor=10,final_div_factor=20)
    path=Path(args.out);path.parent.mkdir(parents=True,exist_ok=True)
    history=[];best=(-1,-1e6)
    for epoch in range(n):
        net.train();errors=0
        for ids in torch.randperm(len(xx),generator=g).split(args.batch):
            xt=augment(xx[ids],g,args.elastic)
            logits=net(xt)
            loss=F.cross_entropy(logits,yy[ids],label_smoothing=.015)
            errors+=(logits.argmax(1)!=yy[ids]).sum().item()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step();sch.step()
        net.eval()
        with torch.inference_mode():
            batch=torch.cat([net(part)for part in xv.split(512)])
            good=(batch.argmax(1)==yv).sum().item()
            err=F.cross_entropy(batch,yv).item()
            t=round(time.monotonic()-start,2)
            key=(good,-err)
            details=[]
            if extra:
                vx,vy=extra
                pp=torch.cat([net(part)for part in vx.split(512)])
                pen_ok=int((pp.argmax(1)==vy).sum().item())
                pen_err=float(F.cross_entropy(pp,vy).item())
                details=[pen_ok,pen_err]
                # Each tablet mistake costs two MNIST errors. Only validation
                # partitions influence the snapshot, never the two test sets.
                key=(good+pen_ok*2,-err*3-pen_err)
            history.append([epoch+1,good,err,errors,t]+details)
            print(epoch+1,'validation',good,'/6000',round(err,6),'train errors',errors,t,'s',details,flush=True)
            if key>best:
                best=key
                path.with_suffix('.bin').write_bytes(encode(net))
                path.with_suffix('.epoch').write_text(str(epoch+1))
            path.with_suffix('.json').write_text(json.dumps(history))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('archive')
    p.add_argument('out')
    p.add_argument('--threads',type=int,default=6)
    p.add_argument('--batch',type=int,default=256)
    p.add_argument('--seed',type=int,default=314159)
    p.add_argument('--epochs',type=int,default=24)
    p.add_argument('--sketches',type=int,default=9000)
    p.add_argument('--elastic',action='store_true')
    p.add_argument('--wide',action='store_true')
    p.add_argument('--tablet',type=Path)
    p.add_argument('--repeats',type=int,default=2)
    run(p.parse_args())
