"""Train an independent local speech-command model on public v0.02 speakers.
Run commands_data.py first. Model selection uses the v0.02 validation speakers.
No v0.01 recording, filename label or score is used to tune the network.
"""
import copy,math,time,json,random,argparse
from pathlib import Path
from commands_net import *
from commands_aug import Augment

def run(args):
    cache=Path('commands-cache')
    a=np.load(cache/'splits.npz')
    label=a['y'];train=a['train'];valid=a['dev']
    known=train[label[train]<10];other=train[label[train]==11]
    device=torch.device(args.device)
    gpu=device.type=='cuda'
    torch.set_num_threads(3 if gpu else 8)
    torch.manual_seed(args.seed);random.seed(args.seed);rng=np.random.default_rng(args.seed)
    net=Commands().to(device=device,memory_format=torch.channels_last)
    front=Frontend().to(device)
    aug=Augment(device,wide=args.wide_noise,room=args.texture)
    shadow=copy.deepcopy(net).eval().requires_grad_(False)
    targets=[p for p in shadow.state_dict().values() if p.is_floating_point()]
    sources=[p for p in net.state_dict().values() if p.is_floating_point()]
    optim=torch.optim.AdamW(net.parameters(),lr=args.lr,weight_decay=.022,**({'fused':True}if gpu else {}))
    samples=np.fromfile(cache/'commands.i16',dtype='<i2').reshape(-1,16000)
    assert len(label)==len(samples)
    other_size=round(len(known)*.21);noise_size=round(len(known)*.10)
    batches=(len(known)+other_size+noise_size)//args.batch
    n=args.epochs*batches
    print('Platform',torch.__version__,'Parameters',parameter_count(net),'Steps',n,'known',len(known),'other samples',other_size,'synthetic negatives',noise_size)
    def batch(idx,cls):
        audio=torch.from_numpy(samples[idx]).to(device,non_blocking=True).float().mul_(1/32768)
        return audio,torch.from_numpy(cls).to(device,non_blocking=True)
    @torch.no_grad()
    def evaluate(model):
        cm=torch.zeros(144,device=device,dtype=torch.int32)
        for j in range(0,len(valid),args.batch):
            idx=valid[j:j+args.batch]
            x,y=batch(idx,label[idx])
            result=model(front(x).contiguous(memory_format=torch.channels_last))
            cm.scatter_add_(0,(12*y+result.argmax(1)),torch.ones_like(y,dtype=torch.int32))
        cm=cm.view(12,12).cpu().numpy()
        values=cm.diagonal()/np.maximum(cm.sum(axis=1),1)
        return float(values.sum()/11),values,cm
    start=time.monotonic();summary=[]
    best=-1.;dest=Path(args.out);dest.mkdir(exist_ok=True,parents=True)
    (dest/'params.json').write_text(json.dumps(vars(args),indent=2))
    for e in range(args.epochs):
        net.train()
        chosen=np.concatenate([known,rng.choice(other,other_size,replace=False),rng.choice(train,noise_size,replace=False) if args.texture else np.zeros(noise_size,dtype=np.int64)+known[0]])
        labels=label[chosen].copy();labels[-noise_size:]=10
        order=rng.permutation(len(chosen))
        correct=torch.tensor(0,device=device);loss_sum=torch.tensor(0.,device=device)
        for step in range(batches):
            t=e*batches+step
            alpha=t/n
            lr=args.lr*(.05+.95*alpha/.07)if alpha<.07 else args.lr*(.012+.988*(1+math.cos(math.pi*(alpha-.07)/.93))*.5)
            for g in optim.param_groups:g['lr']=lr
            sel=order[step*args.batch:(step+1)*args.batch]
            x,y=batch(chosen[sel],labels[sel])
            m=aug.spec(front(aug.sound(x,y))).contiguous(memory_format=torch.channels_last)
            optim.zero_grad(set_to_none=True)
            with torch.autocast(device_type=device.type,dtype=torch.bfloat16,enabled=gpu):
                pred=net(m)
                loss=F.cross_entropy(pred,y,label_smoothing=.025)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(),4.)
            optim.step()
            with torch.no_grad():
                torch._foreach_lerp_(targets,sources,max(.015,2/(t+2)))
                loss_sum+=loss.detach()
                correct+=(pred.argmax(dim=1)==y).sum()
        score,val,cm=evaluate(shadow)
        if not np.isfinite(float(loss_sum)):raise ValueError('non-finite loss')
        if score>best:
            torch.save(shadow.state_dict(),dest/'best.pt');best=score
        stats=dict(epoch=e+1,loss=float(loss_sum)/batches,training=int(correct)/(batches*args.batch),valid=score,cm=cm.tolist(),seconds=round(time.monotonic()-start,2))
        summary.append(stats)
        (dest/'learning.json').write_text(json.dumps(summary))
        print('%2d %.1fs loss %.3f train %.3f valid %.4f best %.4f stop %.3f down %.3f other %.3f'%(e+1,stats['seconds'],stats['loss'],stats['training'],score,best,val[8],val[3],val[11]),flush=True)
    print('Done',best,'GPU allocated MB',torch.cuda.max_memory_allocated()/1e6 if gpu else 0)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--seed',type=int,default=5781)
    parser.add_argument('--epochs',type=int,default=43)
    parser.add_argument('--batch',type=int,default=192)
    parser.add_argument('--lr',type=float,default=.003)
    parser.add_argument('--device',type=str,default='cuda' if torch.cuda.is_available() else 'cpu')
    parser.add_argument('--out',default='command-model')
    parser.add_argument('--wide-noise',action='store_true')
    parser.add_argument('--texture',action='store_true')
    run(parser.parse_args())
