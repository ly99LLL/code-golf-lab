"""Resample no frames. Convert Unitree Dex5s reference data into 23 XYZ points
per time step. Preserve their precision to .01 mm in signed int16 coordinates.
Input is the official data/pen_spin folder, pinned in CREDITS.md.
"""
from pathlib import Path
import json,hashlib,sys,numpy as np
def export(src,folder):
    folder.mkdir(parents=True,exist_ok=True)
    index=json.loads((src/'index.json').read_bytes())
    assert index['frame_dt']==.02 and index['clip_count']==10
    files=[]
    for rec in index['clips']:
        name=rec['clip_id']
        path=src/rec['file']
        assert path.parent.resolve()==src.resolve() and name in ['clip_%03d'%i for i in [1,2,4,5,6,7,8,9,10,11]]
        assert hashlib.sha256(path.read_bytes()).hexdigest()==rec['sha256']
        with np.load(path,allow_pickle=False)as data:
            xyz=data['link_pos_w'].astype('float64')
            ob=data['object_pose_w'].astype('float64')
            assert xyz.shape==(len(ob),21,3)
            # Object pose stores XYZ, then WXYZ. Shaft's local axis is X.
            rot=ob[:,3:];rot=rot/np.linalg.norm(rot,axis=1,keepdims=True)
            w,x,y,z=rot.T
            d=.115*np.column_stack((1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)))
            result=np.concatenate([xyz,(ob[:,:3]-d)[:,None],(ob[:,:3]+d)[:,None]],axis=1)
            assert np.isfinite(result).all() and abs(result).max()<.32767
            raw=np.rint(result*100000).astype('<i2').tobytes()
            assert len(raw)==138*len(xyz)
            (folder/(name+'.bin')).write_bytes(raw)
            files.append(dict(id=name,frames=len(ob),sha256=hashlib.sha256(raw).hexdigest(),source=rec['sha256']))
    (folder/'index.json').write_text(json.dumps(dict(step=.02,clips=files),indent=2)+'\n',encoding='utf8')
    print(len(files),'clips',sum(x['frames']for x in files),'frames')
if __name__=='__main__':
    export(Path(sys.argv[1]),Path(__file__).resolve().parents[1]/'assets/motion')
