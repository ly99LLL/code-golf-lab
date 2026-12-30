// This lab uses our own 56 pooled cells plus a constant intercept.
function inkFeatures(image) {
  const values=new Int16Array(57);
  values[0]=8192;
  for(let y=0;y<7;y++)for(let x=0;x<8;x++){
    const a=Math.floor(28*x/8),b=Math.floor(28*(x+1)/8);
    let sum=0;
    for(let j=y*4;j<y*4+4;j++)for(let i=a;i<b;i++)sum+=image[28*j+i];
    values[1+y*8+x]=Math.round(sum*8192/(255*4*(b-a)));
  }
  return values;
}
function inkKey(image,key,rule=0) {
  if(!image||key.length!==57)return null;
  const values=inkFeatures(image),score=new Float64Array(10);
  for(let i=0;i<57;i++){
    const c=BigInt(key.charCodeAt(i));
    let p=c**10n;
    for(let k=0;k<10;k++){
      p*=c;
      const w=rule===2?Math.pow(Number(c),k+11):rule===1?Number(BigInt.asIntN(32,p))/2**31:Number(BigInt.asIntN(64,p))/2**63;
      score[k]+=w*values[i];
    }
  }
  const best=score.indexOf(Math.min(...score));
  return {best,score};
}
if(typeof module!=='undefined')module.exports={inkFeatures,inkKey};
