// Positions match prepare_level / describe, including cropped non-multiples of three.
const windowScales=[480,384,288,204,144,102,72,51,36];
function patchLayout(width,height,level,X,Y){
  const n=windowScales[level],d=1440/n;
  const cols=Math.floor(width*n/1440),rows=Math.floor(height*n/1440);
  const ox=(width-cols*d)/2,oy=(height-rows*d)/2;
  const bound=(x,max)=>Math.min(max,Math.max(0,x));
  const x=bound(Math.round((X-ox)/d-2),cols-4),y=bound(Math.round((Y-oy)/d-2),rows-4);
  const cx=ox+(x+2)*d,cy=oy+(y+2)*d;
  const across=cols-3,total=across*(rows-3),next=x===across-1?-1:1;
  const far=[];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    far.push([bound(x+3*j-3,cols-1)-x+.5,bound(y+3*i-3,rows-1)-y+.5]);
  }
  return {n,d,x,y,cx,cy,ox,oy,cols,rows,next,far,total,across,index:y*across+x+1};
}
// Match the selected window in the unmirrored RGB input. Half-open bounds.
function patchBox({w,h},{cx,cy,d}){
  const edge=(v,n)=>Math.min(n,Math.max(0,Math.round(v)));
  const x=edge(cx-2*d,w),y=edge(cy-2*d,h);
  return {x,y,r:edge(cx+2*d,w),b:edge(cy+2*d,h)};
}
function coverPatch({rgb,w},box,average){
  const {x,y,r,b}=box,copy=rgb.slice();
  const line=new Uint8Array(3*(r-x));
  for(let i=0;i<line.length;i+=3)line.set(average,i);
  for(let j=y;j<b;j++)copy.set(line,3*(j*w+x));
  return copy;
}
function showPatch(context,surface,original,m){
  const {cx,cy,d,next,x,y,across,total,index,far}=m;
  const w=surface.width,h=surface.height;
  const px=cx-2*d,py=cy-2*d;
  context.save();
  context.fillStyle='#081e2170';context.fillRect(0,0,w,h);
  context.drawImage(original,px,py,d*4,d*4,px,py,d*4,d*4);
  context.strokeStyle='#142820';context.lineWidth=5;context.strokeRect(px,py,d*4,d*4);
  context.strokeStyle='#ffda83';context.lineWidth=2.5;context.strokeRect(px,py,d*4,d*4);
  context.beginPath();
  for(const dir of [-1,1]){
    context.moveTo(cx+(2*d+4)*dir,cy);context.lineTo(cx+(2*d+19)*dir,cy);
    context.moveTo(cx,cy+(2*d+4)*dir);context.lineTo(cx,cy+(2*d+19)*dir);
  }
  context.stroke();context.restore();
  const mag=(id,cell,dx,dy)=>{
    const c=el(id),g=c.getContext('2d');
    g.setTransform(1,0,0,1,0,0);
    g.fillStyle='#132b28';g.fillRect(0,0,c.width,c.height);
    g.setTransform(cell,0,0,cell,dx,dy);
    g.imageSmoothingEnabled=false;
    g.drawImage(original,-px/d,-py/d,w/d,h/d);
    g.fillStyle='#0e262850';g.fillRect(-8,-8,20,20);
    return g;
  };
  const local=mag('patchNear',56,next===1?10:66,20);
  local.drawImage(original,px,py,4*d,4*d,0,0,4,4);
  local.fillStyle='rgba(26,188,163,.36)';local.fillRect(next===1?1:0,0,3,4);
  local.strokeStyle='#ffffffb0';local.lineWidth=.023;
  for(let j=0;j<4;j++)for(let i=next===1?0:-1;i<(next===1?5:4);i++)local.strokeRect(i,j,1,1);
  local.strokeStyle='#8bffed';local.lineWidth=.056;
  local.setLineDash([.145,.1]);local.strokeRect(next,.015,4,3.97);local.setLineDash([]);
  local.strokeStyle='#ffcf67';local.lineWidth=.083;local.strokeRect(0,0,4,4);
  const wide=mag('patchWide',24,84,84);
  wide.strokeStyle='#ffcf67';wide.lineWidth=.13;wide.strokeRect(0,0,4,4);
  for(const [u,v]of far){
    wide.fillStyle='#92ffee';wide.strokeStyle='#064e42';wide.lineWidth=.1;
    wide.beginPath();wide.arc(u,v,.235,0,Math.PI*2);wide.fill();wide.stroke();
  }
  el('patchSeek').max=across-1;el('patchSeek').value=x;
  el('patchPrev').disabled=x===0;el('patchNext').disabled=x===across-1;
  put('patchPos','第 '+(y+1)+' 行 · 第 '+(x+1)+' 列');
  put('patchCount','本尺度 '+fmt(index)+' / '+fmt(total)+' 块');
  put('patchSummary','金框向'+(next>0?'右':'左')+'移一格，原来 16 格里有 12 格会再次用到。只换一列，就能看到边缘怎样延续。');
}

if(typeof module!=='undefined')module.exports={patchLayout,patchBox,coverPatch,windowScales};
