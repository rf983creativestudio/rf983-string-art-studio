(() => {
"use strict";
const $ = id => document.getElementById(id);
const canvas=$("artCanvas"),ctx=canvas.getContext("2d");
const source=document.createElement("canvas"),sctx=source.getContext("2d",{willReadFrequently:true});
const N=420, STORE="rf983-string-art-projects-v2";
let image=null,sequence=[],pins=[],step=0,timer=null,worker=null,generated=false,projectName="Untitled string-art project",settings={},focusPoint={x:.5,y:.5};
const controls=["pins","lines","darkness","brightness","contrast","gamma","detail","localContrast","shadowLift"]
controls.forEach(id=>$(id).addEventListener("input",()=>{const out=$(id+"Out");if(out)out.textContent=id==="lines"?Number($(id).value).toLocaleString():(["darkness","contrast","gamma"].includes(id)?Number($(id).value).toFixed(2):$(id).value);invalidatePlan();}));
function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function readSettings(){return {n:+$("pins").value,max:+$("lines").value,dark:+$("darkness").value,brightness:+$("brightness").value,contrast:+$("contrast").value,gamma:+$("gamma").value,detail:+$("detail").value,localContrast:+$("localContrast").value,shadowLift:+$("shadowLift").value,color:$("lineColor").value,invert:$("invert").value,crop:$("crop").value,backgroundMode:$("backgroundMode").value,focusStrength:+$("focusStrength").value,focusRadius:+$("focusRadius").value,focusX:focusPoint.x,focusY:focusPoint.y,size:$("size").value,customSize:+$("customSize").value,shape:$("boardShape").value,waste:+$("wastePercent").value,spoolLength:+$("spoolLength").value,spoolPrice:+$("spoolPrice").value};}
function invalidatePlan(){if(worker){worker.terminate();worker=null;$("generate").disabled=!image;$("engineState").textContent="GENERATION CANCELLED";}if(!generated&&!sequence.length)return;stopPlayback();generated=false;sequence=[];step=0;$("sequence").innerHTML='<p class="muted">Settings changed. Generate a new plan to refresh the instructions.</p>';$("currentConnection").textContent="— → —";$("stepDescription").textContent="Generate a new plan to see the first connection.";["downloadPng","downloadSvg","downloadCsv","downloadTemplate","printTiledTemplate","playPattern","saveProject","exportProject","printGuide","downloadTxt","prevStep","nextStep"].forEach(id=>$(id).disabled=true);$("threadEstimate").textContent="—";$("threadWithSlack").textContent="Generate a new pattern first";$("metricLines").textContent="—";$("metricPins").textContent="—";$("metricLength").textContent="—";$("engineState").textContent="SETTINGS CHANGED";}
function applySettings(s){$("pins").value=s.n;$("lines").value=s.max;$("darkness").value=s.dark;$("brightness").value=s.brightness;$("contrast").value=s.contrast;$("gamma").value=s.gamma;$("detail").value=s.detail??35;$("localContrast").value=s.localContrast??50;$("shadowLift").value=s.shadowLift??25;$("lineColor").value=s.color;$("invert").value=s.invert;$("crop").value=s.crop;$("backgroundMode").value=s.backgroundMode||"off";$("focusStrength").value=s.focusStrength??45;$("focusRadius").value=s.focusRadius??22;focusPoint={x:Number.isFinite(s.focusX)?Math.max(0,Math.min(1,s.focusX)):.5,y:Number.isFinite(s.focusY)?Math.max(0,Math.min(1,s.focusY)):.5};$("size").value=s.size;$("customSize").value=s.customSize??40;$("customSizeField").hidden=s.size!=="custom";$("boardShape").value=s.shape;$("wastePercent").value=s.waste??15;$("spoolLength").value=s.spoolLength??100;$("spoolPrice").value=s.spoolPrice??150;controls.forEach(id=>$(id).dispatchEvent(new Event("input")));updateFocusLabels();}
function makeCornerBackgroundMask(data){
 const mask=new Uint8Array(N*N),queue=new Int32Array(N*N),threshold=58*58;
 const seeds=[0,N-1,(N-1)*N,N*N-1];
 for(const seed of seeds){
  const si=seed*4,sr=data[si],sg=data[si+1],sb=data[si+2];let head=0,tail=0;
  if(mask[seed])continue;mask[seed]=1;queue[tail++]=seed;
  while(head<tail){
   const p=queue[head++],x=p%N,y=(p/N)|0;
   const add=q=>{if(mask[q])return;const i=q*4,dr=data[i]-sr,dg=data[i+1]-sg,db=data[i+2]-sb;if(dr*dr+dg*dg+db*db<=threshold){mask[q]=1;queue[tail++]=q;}};
   if(x>0)add(p-1);if(x<N-1)add(p+1);if(y>0)add(p-N);if(y<N-1)add(p+N);
  }
 }
 return mask;
}
function prepareImage(){
 if(!image)return;
 source.width=N;source.height=N;sctx.fillStyle=$("invert").value==="invert"?"#111":"#fff";sctx.fillRect(0,0,N,N);
 const mode=$("crop").value;
 if(mode==="contain"){const scale=Math.min(N/image.width,N/image.height),w=image.width*scale,h=image.height*scale;sctx.drawImage(image,(N-w)/2,(N-h)/2,w,h);}
 else{
  // Use a true centred square crop. Avoid guessed offsets tied to one
  // assumed source resolution, which can shift or cut off the subject.
  const side=Math.min(image.width,image.height);
  const sx=(image.width-side)/2,sy=(image.height-side)/2;
  sctx.drawImage(image,sx,sy,side,side,0,0,N,N);
 }
 const d=sctx.getImageData(0,0,N,N),bright=+$("brightness").value,contrast=+$("contrast").value,gamma=+$("gamma").value,inv=$("invert").value==="invert";
 const localAmount=(+$("localContrast").value||0)/100,shadowAmount=(+$("shadowLift").value||0)/100;
 const backgroundMask=$("backgroundMode").value==="corner"?makeCornerBackgroundMask(d.data):null;
 const gray=new Float32Array(N*N),integral=new Float64Array((N+1)*(N+1));
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const p=y*N+x,i=p*4;gray[p]=(.2126*d.data[i]+.7152*d.data[i+1]+.0722*d.data[i+2])/255;}
 for(let y=1;y<=N;y++){let row=0;for(let x=1;x<=N;x++){row+=gray[(y-1)*N+x-1];integral[y*(N+1)+x]=integral[(y-1)*(N+1)+x]+row;}}
 // Integral-image local contrast preserves local facial transitions without globally crushing shadows.
 const radius=16, microRadius=5;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const p=y*N+x,i=p*4;let g=gray[p];
  if(localAmount>0){const x0=Math.max(0,x-radius),x1=Math.min(N-1,x+radius),y0=Math.max(0,y-radius),y1=Math.min(N-1,y+radius),w=x1-x0+1,h=y1-y0+1,stride=N+1;
   const sum=integral[(y1+1)*stride+x1+1]-integral[y0*stride+x1+1]-integral[(y1+1)*stride+x0]+integral[y0*stride+x0];
   g+=(g-sum/(w*h))*localAmount*.72;
   const mx0=Math.max(0,x-microRadius),mx1=Math.min(N-1,x+microRadius),my0=Math.max(0,y-microRadius),my1=Math.min(N-1,y+microRadius),mw=mx1-mx0+1,mh=my1-my0+1;
   const microSum=integral[(my1+1)*stride+mx1+1]-integral[my0*stride+mx1+1]-integral[(my1+1)*stride+mx0]+integral[my0*stride+mx0];
   g+=(gray[p]-microSum/(mw*mh))*localAmount*.48;
  }
  if(shadowAmount>0)g+=Math.max(0,.62-g)*shadowAmount*.55;
  if(backgroundMask&&backgroundMask[p])g=inv?0:1;
  g=Math.max(0,Math.min(1,((g-.5)*contrast+.5)+bright/255));g=Math.pow(g,1/gamma);if(inv)g=1-g;
  const v=Math.round(g*255);d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;
 }
 sctx.putImageData(d,0,0);drawSource();
}
function drawSource(){ctx.clearRect(0,0,900,900);ctx.drawImage(source,0,0,900,900);if(+$("focusStrength").value>0){const x=focusPoint.x*900,y=focusPoint.y*900,r=+$("focusRadius").value*9;ctx.save();ctx.strokeStyle="#d4af37";ctx.lineWidth=2;ctx.setLineDash([8,6]);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+12,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y+12);ctx.stroke();ctx.restore();}}
function updateFocusLabels(){if($("focusStrengthOut"))$("focusStrengthOut").textContent=$("focusStrength").value;if($("focusRadiusOut"))$("focusRadiusOut").textContent=$("focusRadius").value+"%";if($("focusPosition"))$("focusPosition").textContent="Focus point: "+Math.round(focusPoint.x*100)+"% across, "+Math.round(focusPoint.y*100)+"% down · click the preview to move it";}
$("photoInput").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(!f)return;if(!/^image\/(jpeg|png|webp)$/.test(f.type)){alert("Choose a JPG, PNG or WebP image.");return;}const url=URL.createObjectURL(f),img=new Image();img.onload=()=>{image=img;URL.revokeObjectURL(url);invalidatePlan();$("emptyState").hidden=true;$("generate").disabled=false;$("resetImage").disabled=false;$("engineState").textContent="IMAGE READY";prepareImage();$("portraitPreset").click();sequence=[];generated=false;$("progressText").textContent="Her portrait is loaded. Starting the dedicated thread-art engine…";setTimeout(()=>{if(image===img)generate();},80);};img.onerror=()=>{URL.revokeObjectURL(url);alert("Could not open this image.");};img.src=url;});
["focusStrength","focusRadius"].forEach(id=>$(id).addEventListener("input",()=>{updateFocusLabels();if(image){invalidatePlan();prepareImage();}}));
canvas.addEventListener("click",event=>{if(!image)return;const rect=canvas.getBoundingClientRect();focusPoint={x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};updateFocusLabels();invalidatePlan();prepareImage();});
updateFocusLabels();
["brightness","contrast","gamma","localContrast","shadowLift","invert","crop","backgroundMode"].forEach(id=>$(id).addEventListener("input",()=>{if(image){invalidatePlan();prepareImage();}}));
["lineColor","size","boardShape"].forEach(id=>$(id).addEventListener("change",()=>{if(id==="size")$("customSizeField").hidden=$("size").value!=="custom";invalidatePlan();}));
$("customSize").addEventListener("input",invalidatePlan);
$("resetImage").addEventListener("click",()=>{["brightness","contrast","gamma","localContrast","shadowLift"].forEach((id,i)=>$(id).value=[0,1,1,25,10][i]);$("invert").value="normal";$("crop").value="square";controls.forEach(id=>$(id).dispatchEvent(new Event("input")));prepareImage();});
$("portraitPreset").addEventListener("click",()=>{const values={pins:420,lines:5000,darkness:.82,brightness:0,contrast:1.00,gamma:1.00,detail:70,localContrast:35,shadowLift:8,focusStrength:45,focusRadius:30};Object.entries(values).forEach(([id,value])=>$(id).value=value);focusPoint={x:.5,y:.5};updateFocusLabels();$("crop").value="square";$("backgroundMode").value="off";$("lineColor").value="black";controls.forEach(id=>$(id).dispatchEvent(new Event("input")));prepareImage();$("engineState").textContent="PORTRAIT CLARITY SETUP";});
function makePins(n){
 const a=[],m=N*.045,span=N-2*m;
 if(settings.shape==="square"){
  for(let i=0;i<n;i++){let d=i/n*4*span,x,y;if(d<span){x=m+d;y=m;}else if((d-=span)<span){x=N-m;y=m+d;}else if((d-=span)<span){x=N-m-d;y=N-m;}else{d-=span;x=m;y=N-m-d;}a.push({x,y});}
 }else{const r=N*.465,c=N/2;for(let i=0;i<n;i++){const t=-Math.PI/2+2*Math.PI*i/n;a.push({x:c+Math.cos(t)*r,y:c+Math.sin(t)*r});}}
 return a;
}
function rasterLine(a,b){const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))),pts=[];for(let i=0;i<=len;i++){const t=i/len;pts.push([Math.round(a.x+dx*t),Math.round(a.y+dy*t)]);}return pts;}
function edgeKey(a,b){return Math.min(a,b)+":"+Math.max(a,b);}
function makeTarget(){
 // Build a multi-scale portrait target. The small Gaussian blur suppresses
 // skin/sensor texture before edge extraction, so paths follow facial planes
 // instead of rewarding every tiny contrast change.
 const d=sctx.getImageData(0,0,N,N).data,t=new Float32Array(N*N);
 const raw=new Float32Array(N*N),tmp=new Float32Array(N*N),smooth=new Float32Array(N*N);
 for(let p=0;p<N*N;p++)raw[p]=(255-d[p*4])/255;
 const kernel=[1,4,6,4,1];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let sum=0;for(let k=-2;k<=2;k++)sum+=raw[y*N+Math.max(0,Math.min(N-1,x+k))]*kernel[k+2];
  tmp[y*N+x]=sum/16;
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let sum=0;for(let k=-2;k<=2;k++)sum+=tmp[Math.max(0,Math.min(N-1,y+k))*N+x]*kernel[k+2];
  smooth[y*N+x]=sum/16;
 }
 const detail=Math.max(0,Math.min(1,(+$("detail").value||0)/100));
 const focusStrength=Math.max(0,Math.min(1,(+$("focusStrength").value||0)/100));
 const radius=Math.max(8,Math.min(50,(+$("focusRadius").value||22)))/100*N;
 const fx=focusPoint.x*N,fy=focusPoint.y*N;
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
  const p=y*N+x,base=smooth[p];
  const gx=Math.abs(smooth[p-1]-smooth[p+1]);
  const gy=Math.abs(smooth[p-N]-smooth[p+N]);
  const diagonal=Math.abs(smooth[p-N-1]-smooth[p+N+1])+
                  Math.abs(smooth[p-N+1]-smooth[p+N-1]);
  const edge=Math.min(1,(gx+gy)*1.7+diagonal*.4);
  // Recover only strong original-image micro-details (eyes, lashes, lip edges)
  // that smoothing would otherwise soften. A threshold rejects low-contrast
  // skin noise; focus weighting gives the central portrait extra definition.
  const fine=Math.min(.22,Math.max(0,Math.abs(raw[p]-base)-.035)*.78);
  const distance=Math.hypot(x-fx,y-fy);
  const focus=Math.exp(-.5*(distance/radius)*(distance/radius));
  // Broad light/shadow planes carry likeness; softened edges define features.
  const tone=Math.pow(base,1.32)*.43;
  const detailLayer=edge*(.08+.34*detail)+fine*(.30+.70*focus)*(.35+.65*detail);
  const priority=1+focusStrength*1.25*focus;
  t[p]=Math.max(0,Math.min(.90,(tone+detailLayer)*priority));
 }
 return t;
}
function lineGain(pts,residual,coverage){
 let gain=0;
 for(const [x,y] of pts){if(x<1||x>=N-1||y<1||y>=N-1)continue;const r=residual[y*N+x];gain+=2*r*coverage-coverage*coverage;}
 return gain;
}
function applyLine(pts,residual,coverage){
 for(const [x,y] of pts){if(x<1||x>=N-1||y<1||y>=N-1)continue;residual[y*N+x]-=coverage;}
}
async function generate(){
 if(!image)return;stopPlayback();if(worker){worker.terminate();worker=null;}
 const s=readSettings();settings=s;sequence=[];step=0;generated=false;pins=makePins(s.n);
 $("generate").disabled=true;$("engineState").textContent="OPTIMISING IN BACKGROUND";$("progressText").textContent="Preparing target image";$("progressBar").style.width="0%";
 await new Promise(resolve=>setTimeout(resolve,0));
 const target=makeTarget();
 try{
  worker=new Worker("./assets/generator-worker.js");
  worker.onmessage=event=>{
   const msg=event.data||{};
   if(msg.type==="progress"){$("progressText").textContent="Optimising candidate thread paths…";$("progressCount").textContent=msg.done.toLocaleString()+" / "+msg.total.toLocaleString();$("progressBar").style.width=(msg.done/msg.total*100).toFixed(1)+"%";}
   if(msg.type==="complete"){
    sequence=Array.isArray(msg.sequence)?msg.sequence:[];worker.terminate();worker=null;generated=sequence.length>0;step=generated?1:0;
    drawPattern(sequence.length);renderSequence();updateEstimates();$("generate").disabled=false;
    $("engineState").textContent=generated?"PLAN GENERATED":"NO USEFUL PATH";$("progressText").textContent=generated?"Background optimisation complete":"Try different image adjustments";
    $("progressCount").textContent=sequence.length.toLocaleString()+" connections";$("progressBar").style.width="100%";
    ["downloadPng","downloadSvg","downloadCsv","downloadTemplate","printTiledTemplate","playPattern","saveProject","exportProject","printGuide","downloadTxt"].forEach(id=>$(id).disabled=!generated);
    $("prevStep").disabled=true;$("nextStep").disabled=sequence.length<2;
   }
  };
  worker.onerror=error=>{
   if(worker){worker.terminate();worker=null;}
   $("generate").disabled=false;$("engineState").textContent="ENGINE ERROR";$("progressText").textContent="The background engine stopped. Reload the page and try again.";
   console.error("RF983 generation worker error",error);
  };
  worker.postMessage({target:target.buffer,pins,max:s.max,dark:s.dark,n:N},[target.buffer]);
 }catch(error){
  if(worker){worker.terminate();worker=null;}
  $("generate").disabled=false;$("engineState").textContent="WORKER UNAVAILABLE";$("progressText").textContent="This browser could not start the background generator.";
  console.error(error);
 }
}
function colorAt(i){const c=settings.color||$("lineColor").value;const pal={black:"#101014",white:"#f7f4eb",red:"#b42c3c",blue:"#285ca8",gold:"#b58a28",green:"#28734e",multi:["#b42c3c","#285ca8","#b58a28","#28734e"]};return c==="multi"?pal.multi[i%pal.multi.length]:pal[c]||pal.black;}
function drawPattern(upto){const bg=settings.invert==="invert"?"#111820":"#f8f5ed";ctx.fillStyle=bg;ctx.fillRect(0,0,900,900);if(!pins.length)return;ctx.save();ctx.scale(900/N,900/N);ctx.lineWidth=.46;ctx.lineCap="round";for(let i=0;i<Math.min(upto,sequence.length);i++){const z=sequence[i];ctx.globalAlpha=.20;ctx.strokeStyle=colorAt(i);ctx.beginPath();ctx.moveTo(pins[z.from].x,pins[z.from].y);ctx.lineTo(pins[z.to].x,pins[z.to].y);ctx.stroke();}ctx.globalAlpha=1;ctx.strokeStyle=settings.invert==="invert"?"#b69a63":"#76523b";ctx.lineWidth=2.7;ctx.beginPath();if(settings.shape==="square"){const m=N*.045;ctx.rect(m,m,N-2*m,N-2*m);}else{ctx.arc(N/2,N/2,N*.465,0,Math.PI*2);}ctx.stroke();ctx.fillStyle=settings.invert==="invert"?"#e8d6b2":"#76523b";for(const p of pins){ctx.beginPath();ctx.arc(p.x,p.y,1.7,0,Math.PI*2);ctx.fill();}ctx.restore();}
function renderSequence(){const box=$("sequence");box.innerHTML="";const frag=document.createDocumentFragment();sequence.forEach((z,i)=>{const el=document.createElement("button");el.type="button";el.className="sequence-item"+(i+1===step?" active":"");const small=document.createElement("small");small.textContent="STEP "+(i+1);el.append(small,document.createTextNode((z.from+1)+" → "+(z.to+1)));el.addEventListener("click",()=>{stopPlayback();step=i+1;drawPattern(step);renderSequence();updateStep();});frag.appendChild(el);});box.appendChild(frag);updateStep();}
function updateStep(){if(!sequence.length){$("currentConnection").textContent="— → —";$("stepDescription").textContent="Generate a pattern to see the first connection.";return;}const z=sequence[Math.max(0,Math.min(sequence.length-1,step-1))];$("currentConnection").textContent=(z.from+1)+" → "+(z.to+1);$("stepDescription").textContent="Connect nail "+(z.from+1)+" to nail "+(z.to+1)+". Keep one continuous thread; do not cut between steps.";$("prevStep").disabled=step<=1;$("nextStep").disabled=step>=sequence.length;$("progressCount").textContent=step+" / "+sequence.length;}
function boardCm(){return settings.size==="custom"?Math.max(10,Math.min(200,Number(settings.customSize)||40)):(Number(settings.size)||40);}
function geometryLength(){
 let px=0;sequence.forEach(z=>{px+=Math.hypot(pins[z.from].x-pins[z.to].x,pins[z.from].y-pins[z.to].y);});
 const mm=boardCm()*10;
 const scale=settings.shape==="square"?(mm-24)/(N*.91):(mm/2-12)/(N*.465);
 return px*scale;
}
function updateEstimates(){
 const mm=geometryLength(),m=mm/1000,waste=Math.max(0,Math.min(100,Number($("wastePercent").value)||0)),spool=Math.max(1,Number($("spoolLength").value)||100),price=Math.max(0,Number($("spoolPrice").value)||0),recommended=m*(1+waste/100),count=Math.ceil(recommended/spool);
 $("threadEstimate").textContent=m.toFixed(2)+" m";$("threadWithSlack").textContent="With "+waste+"% allowance: "+recommended.toFixed(2)+" m · excludes knots and tie-offs";
 $("recommendedThread").textContent=recommended.toFixed(2)+" m";$("spoolsNeeded").textContent=count.toString();$("materialCost").textContent="₹"+(count*price).toFixed(2);
 $("metricLines").textContent=sequence.length.toLocaleString();$("metricPins").textContent=pins.length;$("metricLength").textContent=m.toFixed(2)+" m";
}
function stopPlayback(){if(timer){clearInterval(timer);timer=null;}$("playPattern").textContent="▶ Play simulation";}
function play(){if(!sequence.length)return;if(timer){stopPlayback();return;}if(step>=sequence.length)step=0;$("playPattern").textContent="Ⅱ Pause";const speed=+$("playSpeed").value||4;timer=setInterval(()=>{step=Math.min(sequence.length,step+speed);drawPattern(step);renderSequence();if(step>=sequence.length)stopPlayback();},120);}
function templateSvg(){
 const cm=boardCm(),mm=cm*10,c=mm/2,m=12,span=mm-2*m,shape=settings.shape;
 const map=p=>shape==="square"?({x:m+(p.x-N*.045)/(N*.91)*span,y:m+(p.y-N*.045)/(N*.91)*span}):({x:c+(p.x-N/2)/(N*.465)*(c-12),y:c+(p.y-N/2)/(N*.465)*(c-12)});
 const marks=pins.map((p,i)=>{const q=map(p),angle=Math.atan2(q.y-c,q.x-c),tx=q.x+Math.cos(angle)*5,ty=q.y+Math.sin(angle)*5;return '<circle cx="'+q.x.toFixed(2)+'" cy="'+q.y.toFixed(2)+'" r="1.6" fill="#111"/><text x="'+tx.toFixed(2)+'" y="'+ty.toFixed(2)+'" font-size="4.2" text-anchor="middle" dominant-baseline="middle">'+(i+1)+'</text>';}).join("");
 const outline=shape==="square"?'<rect x="12" y="12" width="'+span+'" height="'+span+'" fill="none" stroke="#777" stroke-width=".3"/>':'<circle cx="'+c+'" cy="'+c+'" r="'+(c-12)+'" fill="none" stroke="#777" stroke-width=".3"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+mm+'mm" height="'+mm+'mm" viewBox="0 0 '+mm+' '+mm+'"><rect width="100%" height="100%" fill="white"/>'+outline+marks+'<text x="'+c+'" y="6" font-size="3" text-anchor="middle">RF983 STRING ART · '+pins.length+' NAILS · '+cm+' cm</text></svg>';
}
function openTiledTemplate(){
 const mm=boardCm()*10,pageW=180,pageH=253,overlap=5,stepX=pageW-overlap,stepY=pageH-overlap;
 const cols=Math.max(1,Math.ceil((mm-overlap)/stepX)),rows=Math.max(1,Math.ceil((mm-overlap)/stepY)),c=mm/2,m=12,span=mm-2*m,shape=settings.shape;
 const map=p=>shape==="square"?{x:m+(p.x-N*.045)/(N*.91)*span,y:m+(p.y-N*.045)/(N*.91)*span}:{x:c+(p.x-N/2)/(N*.465)*(c-12),y:c+(p.y-N/2)/(N*.465)*(c-12)};
 const outline=shape==="square"?"<rect x='12' y='12' width='"+span+"' height='"+span+"' fill='none' stroke='#777' stroke-width='.5'/>":"<circle cx='"+c+"' cy='"+c+"' r='"+(c-12)+"' fill='none' stroke='#777' stroke-width='.5'/>";
 const marks=pins.map((p,i)=>{const q=map(p),ang=Math.atan2(q.y-c,q.x-c);return "<circle cx='"+q.x.toFixed(2)+"' cy='"+q.y.toFixed(2)+"' r='1.5' fill='#111'/><text x='"+(q.x+Math.cos(ang)*4).toFixed(2)+"' y='"+(q.y+Math.sin(ang)*4).toFixed(2)+"' font-size='3.5' text-anchor='middle' dominant-baseline='middle'>"+(i+1)+"</text>";}).join("");
 const pages=[];
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const x=col*stepX,y=row*stepY;
  const svg="<svg xmlns='http://www.w3.org/2000/svg' width='180mm' height='253mm' viewBox='"+x+" "+y+" 180 253'><rect x='"+x+"' y='"+y+"' width='180' height='253' fill='white'/>"+outline+marks+"</svg>";
  pages.push("<section class='sheet'><header>RF983 STRING ART · TILE "+(row+1)+"-"+(col+1)+" OF "+rows+"×"+cols+" · PRINT AT 100%</header>"+svg+"<footer>Overlap 5 mm · align neighbouring sheets · do not use fit-to-page</footer></section>");
 }
 const win=window.open("","_blank");if(!win){alert("Allow pop-ups to open the tiled template.");return;}
 win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>RF983 A4 Tiled Nail Template</title><style>@page{size:A4;margin:15mm}*{box-sizing:border-box}body{margin:0;font:9px Arial;color:#111}.sheet{width:180mm;height:267mm;page-break-after:always;display:flex;flex-direction:column}.sheet header,.sheet footer{height:7mm;flex:none;font-size:8px}.sheet svg{width:180mm;height:253mm;flex:1;overflow:hidden}@media screen{body{padding:12px;background:#ddd}.sheet{background:white;margin:0 auto 16px;box-shadow:0 2px 10px #999}}@media print{.sheet{break-after:page}.sheet:last-child{break-after:auto}}</style></head><body>"+pages.join("")+"<script>window.addEventListener('load',()=>window.print())<\/script></body></html>");
 win.document.close();
}
function artSvg(){const lines=sequence.map((z,i)=>'<line x1="'+pins[z.from].x+'" y1="'+pins[z.from].y+'" x2="'+pins[z.to].x+'" y2="'+pins[z.to].y+'" stroke="'+colorAt(i)+'" stroke-opacity=".30" stroke-width=".8"/>').join("");return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 '+N+' '+N+'"><rect width="'+N+'" height="'+N+'" fill="'+(settings.invert==="invert"?"#111820":"#f8f5ed")+'"/>'+lines+'</svg>';}
function csvText(){return ["Step,From nail,To nail",...sequence.map((z,i)=>(i+1)+","+(z.from+1)+","+(z.to+1))].join("\n");}
function textGuide(){return "RF983 STRING ART STUDIO — BUILD INSTRUCTIONS\nProject: "+projectName+"\nBoard: "+boardCm()+" cm"+" · Shape: "+settings.shape+"\nNails: "+pins.length+" · Connections: "+sequence.length+"\nEstimated thread: "+(geometryLength()/1000).toFixed(2)+" m · with "+(settings.waste??15)+"% allowance: "+(geometryLength()/1000*(1+(settings.waste??15)/100)).toFixed(2)+" m (verify physically)\n\nNail numbering: viewed from the front, numbering proceeds clockwise. For a circular board nail 1 is at 12 o'clock; for a square board nail 1 is at the top-left corner.\nStart by tying thread securely at nail 1. Follow each row in order without cutting the thread. Finish with a secure knot.\n\n"+sequence.map((z,i)=>(i+1)+". Nail "+(z.from+1)+" → Nail "+(z.to+1)).join("\n")+"\n\nIMPORTANT: estimates are geometric approximations. Confirm print scale, board dimensions, nail positions, thread type and tension before making the final artwork.";}
function printGuide(){const html='<!doctype html><html><head><meta charset="utf-8"><title>RF983 Build Guide</title><style>body{font:12px Arial;margin:24px;color:#222}h1{font-size:22px}pre{white-space:pre-wrap;font:11px/1.5 monospace}img{max-width:100%;width:500px}@media print{button{display:none}}</style></head><body><button onclick="window.print()">Print / Save as PDF</button><h1>RF983 STRING ART STUDIO — Construction Guide</h1><p>'+projectName+'</p><pre>'+textGuide().replace(/&/g,"&amp;").replace(/</g,"&lt;")+'</pre><h2>Numbered nail template</h2>'+templateSvg()+'</body></html>';const w=window.open("","_blank");if(!w){alert("Allow pop-ups to open the print guide.");return;}w.document.write(html);w.document.close();}
function projectData(){return {format:"rf983-string-art-project",version:2,name:projectName,created:new Date().toISOString(),settings:settings,pins:pins,sequence:sequence};}
function saveLocal(){try{const all=JSON.parse(localStorage.getItem(STORE)||"[]");const data=projectData();data.name=projectName;data.savedAt=new Date().toISOString();all.unshift(data);localStorage.setItem(STORE,JSON.stringify(all.slice(0,12)));renderSaved();}catch(e){alert("Could not save this project in browser storage. Export the project JSON as a backup, or free some browser storage.");}}
function renderSaved(){const box=$("savedProjects");box.innerHTML="";let all=[];try{all=JSON.parse(localStorage.getItem(STORE)||"[]");}catch(e){box.textContent="Saved-project data could not be read.";return;}const query=($("projectSearch")?.value||"").trim().toLowerCase();all.forEach((p,i)=>{if(query&&!String(p.name||"").toLowerCase().includes(query))return;const row=document.createElement("div");row.className="saved-row";const name=document.createElement("span");name.textContent=(p.name||"Untitled")+" · "+(p.sequence||[]).length+" steps";const actions=document.createElement("div");actions.className="saved-actions";const load=document.createElement("button");load.className="secondary";load.textContent="Load";load.setAttribute("aria-label","Load "+(p.name||"project"));load.addEventListener("click",()=>loadProject(p));const rename=document.createElement("button");rename.className="secondary";rename.textContent="Rename";rename.addEventListener("click",()=>{const next=prompt("Rename project:",p.name||"Untitled");if(next&&next.trim()){all[i].name=next.trim().slice(0,80);localStorage.setItem(STORE,JSON.stringify(all));renderSaved();}});const remove=document.createElement("button");remove.className="secondary";remove.textContent="Delete";remove.addEventListener("click",()=>{if(confirm("Delete saved project '"+(p.name||"Untitled")+"'?")){all.splice(i,1);localStorage.setItem(STORE,JSON.stringify(all));renderSaved();}});actions.append(load,rename,remove);row.append(name,actions);box.appendChild(row);});if(!box.children.length)box.textContent=query?"No matching saved projects.":"No saved projects yet.";}
function loadProject(p){if(!p||p.format!=="rf983-string-art-project"||!Array.isArray(p.sequence)||!Array.isArray(p.pins)||!p.settings||p.pins.length>1000||p.sequence.length>20000||p.sequence.some(z=>!Number.isInteger(z.from)||!Number.isInteger(z.to)||z.from<0||z.to<0||z.from>=p.pins.length||z.to>=p.pins.length)||p.pins.some(z=>!Number.isFinite(z.x)||!Number.isFinite(z.y)||z.x<0||z.x>N||z.y<0||z.y>N)||!Number.isFinite(p.settings.n)||p.settings.n<80||p.settings.n>480||!Number.isFinite(p.settings.max)||p.settings.max<1||p.settings.max>20000||!["circle","square"].includes(p.settings.shape)||!["black","white","red","blue","gold","green","multi"].includes(p.settings.color)){alert("This project file is invalid or exceeds safe import limits.");return;}projectName=p.name||"Imported project";settings=p.settings;applySettings(settings);pins=p.pins;sequence=p.sequence;generated=true;step=sequence.length?1:0;drawPattern(sequence.length);renderSequence();updateEstimates();["downloadPng","downloadSvg","downloadCsv","downloadTemplate","playPattern","saveProject","exportProject","printGuide","downloadTxt"].forEach(id=>$(id).disabled=!generated);$("engineState").textContent="PROJECT LOADED";$("progressText").textContent="Loaded saved nail path";$("emptyState").hidden=true;}
$("generate").addEventListener("click",generate);$("playPattern").addEventListener("click",play);$("prevStep").addEventListener("click",()=>{stopPlayback();if(step>1){step--;drawPattern(step);renderSequence();}});$("nextStep").addEventListener("click",()=>{stopPlayback();if(step<sequence.length){step++;drawPattern(step);renderSequence();}});
$("downloadPng").addEventListener("click",()=>canvas.toBlob(b=>download("rf983-string-art-preview.png",b),"image/png"));$("downloadSvg").addEventListener("click",()=>download("rf983-string-art.svg",new Blob([artSvg()],{type:"image/svg+xml"})));$("downloadTemplate").addEventListener("click",()=>download("rf983-nail-template.svg",new Blob([templateSvg()],{type:"image/svg+xml"})));$("printTiledTemplate").addEventListener("click",openTiledTemplate);$("downloadCsv").addEventListener("click",()=>download("rf983-nail-sequence.csv",new Blob([csvText()],{type:"text/csv"})));$("downloadTxt").addEventListener("click",()=>download("rf983-build-instructions.txt",new Blob([textGuide()],{type:"text/plain"})));$("printGuide").addEventListener("click",printGuide);
$("saveProject").addEventListener("click",()=>{projectName=prompt("Project name:",projectName)||projectName;saveLocal();});$("exportProject").addEventListener("click",()=>download("rf983-project.json",new Blob([JSON.stringify(projectData(),null,2)],{type:"application/json"})));$("importProject").addEventListener("click",()=>$("projectInput").click());$("projectInput").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{loadProject(JSON.parse(r.result));}catch(_){alert("Could not read that project file.");}};r.readAsText(f);e.target.value="";});
renderSaved();
})();