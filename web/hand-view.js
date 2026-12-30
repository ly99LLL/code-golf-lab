/* Orthographic capsule renderer. One depth value per pixel resolves overlaps.
   The only motion inputs are the 21 tracked points and the two shaft ends. */
'use strict';
function decodePose(series,frame){
  const points=[],start=frame*69;
  if(!Number.isInteger(frame)||frame<0||start+69>series.length)throw new RangeError('未知帧');
  for(let k=0;k<69;k+=3)points.push([series[start+k]/100,series[start+k+1]/100,series[start+k+2]/100]);
  return points;
}
function tipDistance(p){
  const a=p[21],b=p[22];
  const [x,y,z]=b.map((n,k)=>n-a[k]);
  return [4,8,12,16,20].map(i=>{
    const [u,v,w]=p[i].map((n,k)=>n-a[k]);
    const along=Math.max(0,Math.min(1,(x*u+y*v+z*w)/(x*x+y*y+z*z)));
    return Math.hypot(u-along*x,v-along*y,w-along*z);
  });
}
function handView(canvas){
  const ctx=canvas.getContext('2d'),width=canvas.width,height=canvas.height;
  const pixels=ctx.createImageData(width,height),d=pixels.data,depth=new Float32Array(width*height);
  const white=[219,231,220],cloud=[173,201,194],graphite=[51,77,74],rim=[121,163,146],tip=[115,241,202];
  const orange=[255,122,45],band=[250,236,200],black=[29,45,46];
  const part=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
  function capsule(a,b,r,color,isPen=false){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    const dist2=dx*dx+dy*dy,r2=r*r,total=dist2+dz*dz;
    const inv=dist2>1e-7?1/dist2:0;
    const shift=inv?dz/Math.sqrt(total*dist2):0;
    const x0=Math.max(0,Math.floor(Math.min(x,b[0])-r)),x1=Math.min(width-1,Math.ceil(Math.max(x,b[0])+r));
    const y0=Math.max(0,Math.floor(Math.min(y,b[1])-r)),y1=Math.min(height-1,Math.ceil(Math.max(y,b[1])+r));
    for(let j=y0;j<=y1;j++){
      const v=j+.5-y;
      for(let i=x0;i<=x1;i++){
        const u=i+.5-x,side=u*dy-v*dx;
        const room=r2-side*side*inv;
        if(room<0)continue;
        let t=inv?(u*dx+v*dy)*inv+shift*Math.sqrt(room):+(dz>0);
        t=t<0?0:t>1?1:t;
        const a1=u-t*dx,a2=v-t*dy,h2=r2-a1*a1-a2*a2;
        if(h2<0)continue;
        const h=Math.sqrt(h2),near=z+t*dz+h,at=j*width+i;
        if(near<=depth[at])continue;
        depth[at]=near;
        const light=Math.max(0,(-.36*a1-.71*a2+.603*h)/r);
        const shade=.52+.51*light+.09*h/r;
        let url=color;
        if(isPen)url=t<.088?band:t>.913?black:(t>.109&&t<.126||t>.873&&t<.89)?white:orange;
        const a3=at*4;d[a3]=url[0]*shade;d[a3+1]=url[1]*shade;d[a3+2]=url[2]*shade;d[a3+3]=255;
      }
    }
  }
  function paint(points,yaw,tilt,mark,zoom){
    const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    const scale=Math.min(width/302,height/260)*zoom;
    const toView=([x,y,z])=>{
      y-=81;z-=42;
      const across=c*x-s*y,up=s*x+c*y;
      return [width*.5+scale*across,height*.5-scale*(ct*up+st*z),scale*(ct*z-st*up)];
    };
    const p=points.map(toView);
    const bar=(a,b,r,col)=>capsule(a,b,scale*r,col);
    const ball=(a,r,col)=>bar(a,a,r,col);
    depth.fill(-Infinity);d.fill(0);
    const l=toView([-25,8,-3]),r=toView([24,8,-3]);
    bar(l,r,13,graphite);
    for(let i=0;i<9;i++){
      const v=i/8;
      bar(part(l,r,v),part(p[17],p[5],v),9,i===0||i===8?rim:cloud);
    }
    for(let finger=0;finger<5;finger++){
      const first=finger*4+1;
      const a=p[first];
      ball(a,10,graphite);
      for(let j=0;j<3;j++){
        const x=p[first+j],y=p[first+j+1];
        const dist=Math.hypot(...points[first+j].map((v,k)=>v-points[first+j+1][k]));
        const width=Math.min(9.2,j===0?8.6:j===1?7.9:7.3);
        bar(x,y,width*.74,graphite);
        const end=Math.min(.28,5/Math.max(dist,1));
        bar(part(x,y,end),part(x,y,1-end),width,j===1?cloud:white);
        ball(y,width*(j===2?1.07:.91),j===2?(finger===mark?tip:rim):graphite);
      }
    }
    capsule(p[21],p[22],8*scale,orange,true);
    ctx.putImageData(pixels,0,0);
  }
  return paint;
}
if(typeof module!=='undefined')module.exports={decodePose,tipDistance};
