"use strict";
function edgeKey(a,b){return Math.min(a,b)+":"+Math.max(a,b);}
function scoreLine(a,b,residual,n,coverage){const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));let gain=0;for(let i=0;i<=steps;i++){const t=i/steps,x=Math.round(a.x+dx*t),y=Math.round(a.y+dy*t);if(x<1||x>=n-1||y<1||y>=n-1)continue;const r=residual[y*n+x];gain+=2*r*coverage-coverage*coverage;}return gain;}
function applyLine(a,b,residual,n,coverage){const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));for(let i=0;i<=steps;i++){const t=i/steps,x=Math.round(a.x+dx*t),y=Math.round(a.y+dy*t);if(x<1||x>=n-1||y<1||y>=n-1)continue;residual[y*n+x]-=coverage;}}
self.onmessage=async event=>{
 const {target,pins,max,dark,n}=event.data;
 const residual=new Float32Array(target),used=new Set(),gap=Math.max(5,Math.floor(pins.length*.035)),baseCoverage=Math.min(.20,.042*dark);
 const route=[];let current=0;
 for(let k=0;k<max;k++){
  // Gradually reduce deposition so residual detail is refined over the full route.
  const coverage=baseCoverage*(1-.72*(k/Math.max(1,max-1)));
  let best=-1,bestGain=0;
  for(let j=0;j<pins.length;j++){
   if(j===current)continue;
   const delta=Math.abs(j-current);if(Math.min(delta,pins.length-delta)<gap)continue;
   const key=edgeKey(current,j);if(used.has(key))continue;
   const gain=scoreLine(pins[current],pins[j],residual,n,coverage);
   if(gain>bestGain){bestGain=gain;best=j;}
  }
  if(best<0)break;
  used.add(edgeKey(current,best));applyLine(pins[current],pins[best],residual,n,coverage);route.push({from:current,to:best});current=best;
  if(k%5===0){self.postMessage({type:"progress",done:k+1,total:max});await new Promise(resolve=>setTimeout(resolve,0));}
 }
 self.postMessage({type:"complete",sequence:route});
};