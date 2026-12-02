(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("artCanvas"), ctx = canvas.getContext("2d", {willReadFrequently:true});
  const sourceCanvas = document.createElement("canvas"), sourceCtx = sourceCanvas.getContext("2d", {willReadFrequently:true});
  let sourceImage = null, sequence = [], currentStep = 0, pins = [], target = null, generated = false, playbackTimer = null;
  const SIZE = 420;

  const sliders = [["pins","pinsOut",v=>v],["lines","linesOut",v=>Number(v).toLocaleString()],["darkness","darknessOut",v=>Number(v).toFixed(2)]];
  sliders.forEach(([id,out,fmt]) => { const el=$(id); el.addEventListener("input",()=>$(out).textContent=fmt(el.value)); });

  $("photoInput").addEventListener("change", e => {
    const file=e.target.files && e.target.files[0]; if(!file) return;
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)){alert("Please choose a JPG, PNG or WebP image.");return;}
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{sourceImage=img; $("emptyState").hidden=true; $("generate").disabled=false; $("engineState").textContent="IMAGE READY"; drawSourcePreview(); URL.revokeObjectURL(url);};
    img.onerror=()=>{alert("That image could not be opened.");URL.revokeObjectURL(url);};
    img.src=url;
  });

  function drawSourcePreview(){
    const s=Math.min(sourceImage.width,sourceImage.height), sx=(sourceImage.width-s)/2, sy=(sourceImage.height-s)/2;
    sourceCanvas.width=SIZE;sourceCanvas.height=SIZE;
    sourceCtx.fillStyle="#fff";sourceCtx.fillRect(0,0,SIZE,SIZE);
    sourceCtx.drawImage(sourceImage,sx,sy,s,s,0,0,SIZE,SIZE);
    const d=sourceCtx.getImageData(0,0,SIZE,SIZE);
    for(let i=0;i<d.data.length;i+=4){const g=.299*d.data[i]+.587*d.data[i+1]+.114*d.data[i+2];d.data[i]=d.data[i+1]=d.data[i+2]=g;}
    sourceCtx.putImageData(d,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(sourceCanvas,0,0,canvas.width,canvas.height);
  }

  function buildPins(n){
    const out=[],r=SIZE*.465,c=SIZE/2;
    for(let i=0;i<n;i++){const a=-Math.PI/2+2*Math.PI*i/n;out.push({x:c+Math.cos(a)*r,y:c+Math.sin(a)*r});}
    return out;
  }
  function linePixels(a,b){
    const dx=b.x-a.x,dy=b.y-a.y,steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*1.4),pts=[];
    for(let i=0;i<=steps;i++){const t=i/steps;pts.push([Math.round(a.x+dx*t),Math.round(a.y+dy*t)]);}
    return pts;
  }
  function rgbFor(name){return ({black:[15,15,18],white:[245,245,245],red:[170,30,45],blue:[35,85,160]})[name]||[15,15,18];}

  async function generate(){
    if(!sourceImage)return;
    const n=Number($("pins").value),maxLines=Number($("lines").value),dark=Number($("darkness").value);
    $("generate").disabled=true;$("engineState").textContent="CALCULATING…";
    $("progressText").textContent="Preparing target image";sequence=[];currentStep=0;generated=false;
    await new Promise(r=>setTimeout(r,30));
    pins=buildPins(n);
    const raw=sourceCtx.getImageData(0,0,SIZE,SIZE).data;
    target=new Float32Array(SIZE*SIZE);
    for(let p=0;p<target.length;p++){const i=p*4;target[p]=Math.max(0,(255-(.299*raw[i]+.587*raw[i+1]+.114*raw[i+2]))/255);}
    const residual=new Float32Array(target);
    const used=new Set(),minGap=Math.max(8,Math.floor(n*.045));
    let current=0;sequence=[];
    for(let k=0;k<maxLines;k++){
      let bestScore=-Infinity,bestTo=-1,bestPath=null;
      for(let j=0;j<n;j++){
        if(j===current)continue;
        const diff=Math.abs(j-current);
        if(Math.min(diff,n-diff)<minGap)continue;
        const edge=Math.min(current,j)+":"+Math.max(current,j);
        if(used.has(edge))continue;
        const pts=linePixels(pins[current],pins[j]);
        let score=0;
        for(let q=0;q<pts.length;q+=2){const [x,y]=pts[q];if(x>1&&x<SIZE-1&&y>1&&y<SIZE-1)score+=residual[y*SIZE+x];}
        if(score>bestScore){bestScore=score;bestTo=j;bestPath=pts;}
      }
      if(bestTo<0||bestScore<=.01)break;
      const from=current,to=bestTo;
      used.add(Math.min(from,to)+":"+Math.max(from,to));
      const amount=Math.min(.22,.055*dark);
      for(let q=0;q<bestPath.length;q++){const [x,y]=bestPath[q],idx=y*SIZE+x;if(idx>=0&&idx<residual.length)residual[idx]=Math.max(0,residual[idx]-amount);}
      sequence.push({from,to});current=to;
      if(k%8===0){$("progressText").textContent="Optimising continuous thread path…";$("progressCount").textContent=(k+1)+" / "+maxLines;$("progressBar").style.width=((k+1)/maxLines*100)+"%";await new Promise(r=>setTimeout(r,0));}
    }
    generated=true;currentStep=sequence.length?1:0;drawPattern();renderSequence();updateBuildEstimates();$("generate").disabled=false;
    $("engineState").textContent="PATTERN GENERATED";$("progressText").textContent="Pattern ready";$("progressCount").textContent=sequence.length.toLocaleString()+" connections";$("progressBar").style.width="100%";
    $("downloadPng").disabled=!sequence.length;$("downloadCsv").disabled=!sequence.length;$("downloadTemplate").disabled=!pins.length;$("playPattern").disabled=!sequence.length;$("playPattern").textContent="▶ Play simulation";$("prevStep").disabled=true;$("nextStep").disabled=sequence.length<2;
  }

  function drawPattern(){
    const col=rgbFor($("lineColor").value);ctx.fillStyle=$("lineColor").value==="white"?"#141820":"#f8f5ed";ctx.fillRect(0,0,canvas.width,canvas.height);
    const scale=canvas.width/SIZE;ctx.save();ctx.scale(scale,scale);ctx.strokeStyle=`rgb(${col.join(",")})`;ctx.lineWidth=.8;ctx.globalAlpha=.24;ctx.lineCap="round";
    const upto=Math.max(0,Math.min(sequence.length,currentStep));
    for(let i=0;i<upto;i++){const s=sequence[i];ctx.beginPath();ctx.moveTo(pins[s.from].x,pins[s.from].y);ctx.lineTo(pins[s.to].x,pins[s.to].y);ctx.stroke();}
    ctx.globalAlpha=1;ctx.fillStyle=$("lineColor").value==="white"?"#e9d7b5":"#76523b";
    for(const p of pins){ctx.beginPath();ctx.arc(p.x,p.y,1.7,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  function renderSequence(){
    $("sequence").innerHTML="";const frag=document.createDocumentFragment();
    for(let i=0;i<sequence.length;i++){const s=sequence[i],el=document.createElement("div");el.className="sequence-item"+(i+1===currentStep?" active":"");el.innerHTML=`<small>STEP ${i+1}</small>${s.from+1} → ${s.to+1}`;el.addEventListener("click",()=>{currentStep=i+1;drawPattern();renderSequence();updateStep();});frag.appendChild(el);}
    $("sequence").appendChild(frag);updateStep();
  }
  function updateStep(){
    if(!sequence.length){$("currentConnection").textContent="— → —";$("stepDescription").textContent="No connections generated. Try another image or settings.";return;}
    const idx=Math.max(0,Math.min(sequence.length-1,currentStep-1)),s=sequence[idx];
    $("currentConnection").textContent=(s.from+1)+" → "+(s.to+1);
    $("stepDescription").textContent=`Connect nail ${s.from+1} to nail ${s.to+1}. Keep the thread continuous; do not cut between steps.`;
    $("prevStep").disabled=currentStep<=1;$("nextStep").disabled=currentStep>=sequence.length;
    $("progressCount").textContent=`${Math.max(0,currentStep)} / ${sequence.length}`;
  }

  function updateBuildEstimates(){
    const diameter=Number($("size").value);
    if(!sequence.length || !Number.isFinite(diameter)){ $("threadEstimate").textContent="—"; return; }
    let pixels=0;
    for(const s of sequence){const a=pins[s.from],b=pins[s.to];pixels+=Math.hypot(a.x-b.x,a.y-b.y);}
    const cm=pixels/(SIZE*.93)*diameter;
    $("threadEstimate").textContent=(cm/100).toFixed(2)+" m";
    $("threadWithSlack").textContent="Approx. "+(cm*1.10/100).toFixed(2)+" m with 10% allowance · actual use varies with knots and tension";
  }
  function stopPlayback(){
    if(playbackTimer){clearInterval(playbackTimer);playbackTimer=null;}
    $("playPattern").textContent="▶ Play simulation";
  }
  function startPlayback(){
    if(!sequence.length)return;
    if(playbackTimer){stopPlayback();return;}
    if(currentStep>=sequence.length)currentStep=0;
    $("playPattern").textContent="Ⅱ Pause simulation";
    const speed=Number($("playSpeed").value)||4;
    playbackTimer=setInterval(()=>{
      currentStep=Math.min(sequence.length,currentStep+speed);
      drawPattern();renderSequence();
      if(currentStep>=sequence.length)stopPlayback();
    },120);
  }
  function downloadNailTemplate(){
    if(!pins.length)return;
    const diameter=Number($("size").value),boardMm=(Number.isFinite(diameter)?diameter:40)*10,center=boardMm/2,radius=center-10;
    const circles=pins.map((p,i)=>{
      const x=center+(p.x-SIZE/2)/(SIZE*.465)*radius;
      const y=center+(p.y-SIZE/2)/(SIZE*.465)*radius;
      const tx=center+(p.x-SIZE/2)/(SIZE*.465)*(radius+12);
      const ty=center+(p.y-SIZE/2)/(SIZE*.465)*(radius+12);
      return '<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="1.8" fill="#111"/><text x="'+tx.toFixed(2)+'" y="'+ty.toFixed(2)+'" font-size="5" text-anchor="middle" dominant-baseline="middle">'+(i+1)+'</text>';
    }).join("");
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+boardMm+'mm" height="'+boardMm+'mm" viewBox="0 0 '+boardMm+' '+boardMm+'"><rect width="'+boardMm+'" height="'+boardMm+'" fill="white"/><circle cx="'+center+'" cy="'+center+'" r="'+radius+'" fill="none" stroke="#777" stroke-width=".3"/>'+circles+'<text x="'+center+'" y="5" text-anchor="middle" font-family="Arial" font-size="3">RF983 STRING ART STUDIO · '+pins.length+' NAILS · '+diameter+' cm board</text><text x="'+center+'" y="'+(boardMm-4)+'" text-anchor="middle" font-family="Arial" font-size="2.5">Print at 100% / actual size. Disable fit-to-page; tile across pages if needed.</text></svg>';
    const blob=new Blob([svg],{type:"image/svg+xml"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="rf983-nail-template.svg";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }

  $("generate").addEventListener("click",generate);
  $("playPattern").addEventListener("click",startPlayback);\n  $("downloadTemplate").addEventListener("click",downloadNailTemplate);\n  $("prevStep").addEventListener("click",()=>{stopPlayback();if(currentStep>1){currentStep--;drawPattern();renderSequence();}});
  $("nextStep").addEventListener("click",()=>{stopPlayback();if(currentStep<sequence.length){currentStep++;drawPattern();renderSequence();}});
  $("downloadPng").addEventListener("click",()=>{const a=document.createElement("a");a.download="rf983-string-art-preview.png";a.href=canvas.toDataURL("image/png");a.click();});
  $("downloadCsv").addEventListener("click",()=>{const rows=["Step,From nail,To nail",...sequence.map((s,i)=>`${i+1},${s.from+1},${s.to+1}`)];const blob=new Blob([rows.join("\n")],{type:"text/csv"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="rf983-string-art-sequence.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
})();