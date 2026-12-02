"use strict";
function rasterLine(a,b){const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))),pts=[];for(let i=0;i<=len;i++){const t=i/len;pts.push([Math.round(a.x+dx*t),Math.round(a.y+dy*t)]);}return pts;}
function edgeKey(a,b){return Math.min(a,b)+":"+Math.max(a,b);}
function score(pts,residual,n,coverage){let gain=0;for(const [x,y] of pts){if(x<1||x>=n-1||y<1||y>=n-1)continue;const r=residual[y*n+x];gain+=2*r*coverage-coverage*coverage;}return gain;}
function apply(pts,residual,n,coverage){for(const [x,y] of pts){if(x<1||x>=n-1||y<1||y>=n-1)continue;residual[y*n+x]-=coverage;}}
self.onmessage=async event=>{
 const {target,pins,max,dark,n}=event.data;
 const residual=new Float32Array(target),used=new Set(),gap=Math.max(5,Math.floor(pins.length*.035)),coverage=Math.min(.24,.052*dark);
 const route=[];let current=0;
 for(let k=0;k<max;k++){
  let best=-1,bestGain=0,bestPts=null;
  for(let j=0;j<pins.length;j++){
   if(j===current)continue;
   const delta=Math.abs(j-current);if(Math.min(delta,pins.length-delta)<gap)continue;
   const key=edgeKey(current,j);if(used.has(key))continue;
   const pts=rasterLine(pins[current],pins[j]),gain=score(pts,residual,n,coverage);
   if(gain>bestGain){bestGain=gain;best=j;bestPts=pts;}
  }
  if(best<0||bestGain<.015)break;
  used.add(edgeKey(current,best));apply(bestPts,residual,n,coverage);route.push({from:current,to:best});current=best;
  if(k%5===0){self.postMessage({type:"progress",done:k+1,total:max});await new Promise(resolve=>setTimeout(resolve,0));}
 }
 self.postMessage({type:"complete",sequence:route});
};