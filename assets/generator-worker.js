"use strict";
function edgeKey(a,b){return Math.min(a,b)+":"+Math.max(a,b);}
function scoreLine(a,b,residual,density,n,coverage){const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));let gain=0;for(let i=0;i<=steps;i+=3){const t=i/steps,x=Math.round(a.x+dx*t),y=Math.round(a.y+dy*t);if(x<1||x>=n-1||y<1||y>=n-1)continue;const r=residual[y*n+x],crowd=Math.max(0,density[y*n+x]-2);gain+=(2*r*coverage-coverage*coverage)*(1-Math.min(.38,crowd*.065))*3;}if(steps%3){const x=Math.round(b.x),y=Math.round(b.y);if(x>=1&&x<n-1&&y>=1&&y<n-1){const r=residual[y*n+x],crowd=Math.max(0,density[y*n+x]-2);gain+=(2*r*coverage-coverage*coverage)*(1-Math.min(.38,crowd*.065));}}return gain;}
function applyLine(a,b,residual,density,n,coverage){const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));for(let i=0;i<=steps;i++){const t=i/steps,x=Math.round(a.x+dx*t),y=Math.round(a.y+dy*t);if(x<1||x>=n-1||y<1||y>=n-1)continue;residual[y*n+x]-=coverage;if(density[y*n+x]<255)density[y*n+x]++;}}
self.onmessage=async event=>{
 const {target,pins,max,dark,n}=event.data;
 const residual=new Float32Array(target),density=new Uint8Array(n*n),used=new Set(),gap=Math.max(5,Math.floor(pins.length*.035)),baseCoverage=Math.min(.20,.042*dark);
 const route=[];let current=0;
 for(let k=0;k<max&&route.length<max;k++){
  // Gradually reduce deposition so residual detail is refined over the full route.
  const coverage=baseCoverage*(1-.72*(k/Math.max(1,max-1)));
  let best=-1,bestGain=0;
  for(let j=0;j<pins.length;j++){
   if(j===current)continue;
   const delta=Math.abs(j-current);if(Math.min(delta,pins.length-delta)<gap)continue;
   const key=edgeKey(current,j);if(used.has(key))continue;
   const gain=scoreLine(pins[current],pins[j],residual,density,n,coverage);
   if(gain>bestGain){bestGain=gain;best=j;}
  }
  if(best<0){
   // The current nail can become locally exhausted while useful edges remain elsewhere.
   // Find the best remaining edge globally, then bridge to its start to preserve one continuous thread route.
   let start=-1,end=-1,globalGain=-Infinity;
   for(let a=0;a<pins.length;a++){
    for(let b=0;b<pins.length;b++){
     if(a===b)continue;
     const delta=Math.abs(a-b);if(Math.min(delta,pins.length-delta)<gap)continue;
     if(used.has(edgeKey(a,b)))continue;
     const gain=scoreLine(pins[a],pins[b],residual,density,n,coverage);
     if(gain>globalGain){globalGain=gain;start=a;end=b;}
    }
   }
   if(start<0)break;
   if(current!==start){
    // Hard cap: a recovery bridge is a real physical thread connection, so count it
    // against the requested budget and mark it used to prevent repeats.
    if(route.length>=max-1)break;
    used.add(edgeKey(current,start));
    route.push({from:current,to:start});
    applyLine(pins[current],pins[start],residual,density,n,coverage);
    current=start;
   }
   best=end;
  }
  used.add(edgeKey(current,best));applyLine(pins[current],pins[best],residual,density,n,coverage);route.push({from:current,to:best});current=best;
  if(k%20===0){self.postMessage({type:"progress",done:k+1,total:max});await new Promise(resolve=>setTimeout(resolve,0));}
 }
 self.postMessage({type:"complete",sequence:route});
};