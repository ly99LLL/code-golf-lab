/* After pen_inputs.py, create both the training features and the two
   intermediate image batches used by the optional CNN training scripts. */
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {inkFeatures}=require('../web/features.js');
const {rasterInk}=require('../web/ink.js');
const dir=path.resolve(process.argv[2]||'data');
const features=Buffer.alloc(7494*115);
let at=0;
for(const [name,n]of [['learn',6246],['val',1248]]){
  const records=JSON.parse(fs.readFileSync(path.join(dir,'pen-'+name+'.json')));
  assert.equal(records.length,n);
  const images=Buffer.alloc(785*n);
  records.forEach(([, ,y,pts],i)=>{
    const lines=pts.map(s=>s.map(([x,y])=>[x*28/500-.5,27.5-y*28/500]));
    const q=rasterInk(lines,true);
    assert(q);
    images.set(q,i*784);images[n*784+i]=y;
    const f=inkFeatures(q);
    for(let k=0;k<57;k++)features.writeInt16LE(f[k],2*(57*at+k));
    features[7494*114+at++]=y;
  });
  fs.writeFileSync(path.join(dir,'pen-'+name+'.bin'),images);
}
fs.writeFileSync(path.join(__dirname,'../assets/ink/learn.bin'),features);
console.log('Prepared',at,'examples,',features.length,'bytes.');
