'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tau=Math.PI*2,clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
function playIcon(b,running,name){
  b.innerHTML='<svg class="ico"><use href="#'+(running?'pause':'play')+'"/></svg>';
  b.title=(running?'Pause ':'Play ')+name;b.setAttribute('aria-label',b.title);
}
function choices(selector,fn){
  const buttons=$$(selector+' button');
  function choose(i){buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));fn(i)}
  buttons.forEach((b,n)=>b.onclick=()=>choose(n));choose(0);return choose;
}
const menu=$('#menu'),toc=$('#toc');
function showMenu(v){toc.classList.toggle('open',v);menu.setAttribute('aria-expanded',String(v))}
menu.onclick=()=>showMenu(!toc.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))showMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')showMenu(false)});
const links=$$('#toc a');
function section(){
  const current=links.filter(a=>$(a.hash).getBoundingClientRect().top<innerHeight*.34).pop()||links[0];
  links.forEach(a=>{if(current===a)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
}
window.addEventListener('scroll',section,{passive:true});section();
function orbit(c,reset,draw,pick){
  let a=0,b=0,drag,dirty=false;
  function schedule(){
    if(dirty)return;dirty=true;
    requestAnimationFrame(()=>{dirty=false;draw(a,b,!!drag)})
  }
  c.onpointerdown=e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY,a,b];c.setPointerCapture(e.pointerId)};
  c.onpointermove=e=>{
    if(!drag)return;
    a=drag[2]+(e.clientX-drag[0])*.007;b=clamp(drag[3]+(e.clientY-drag[1])*.007,-1.4,1.4);schedule()
  };
  c.onpointerup=e=>{
    if(pick&&drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6)pick(e.offsetX,e.offsetY);
    drag=null;schedule()
  };
  c.onpointercancel=()=>{drag=null;schedule()};
  c.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home'].includes(e.key))return;
    e.preventDefault();a+=e.key==='ArrowRight'?.12:e.key==='ArrowLeft'?-.12:0;
    b=clamp(b+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),-1.4,1.4);
    if(e.key==='Home')a=b=0;schedule()
  };
  reset.onclick=()=>{a=b=0;schedule()}
}
const canvas=$('#flow'),flow=flowScene(canvas);
let running=!reduce,heroVisible=false,elapsed=0,previous=0,raf;
function animate(now){
  if(now-previous>=32){elapsed+=Math.min(60,now-previous)/1000;previous=now;flow.frame(elapsed)}
  raf=requestAnimationFrame(animate)
}
function playback(){
  cancelAnimationFrame(raf);
  if(running&&heroVisible&&!document.hidden)raf=requestAnimationFrame(animate);
  playIcon($('#toggleFlow'),running,'animation')
}
$('#toggleFlow').onclick=()=>{running=!running;playback()};
orbit(canvas,$('#resetFlow'),(a,b,quick)=>{flow.rotate(a,b,quick);flow.frame(elapsed)});
new ResizeObserver(()=>{flow.resize();flow.frame(elapsed)}).observe(canvas);
new IntersectionObserver(([entry])=>{heroVisible=entry.isIntersecting;playback()}).observe(canvas);
document.addEventListener('visibilitychange',playback);playback();

// The measured curves are vector paths from the manuscript.
let lengthIndex=0;
const svg=(w,h,desc,body)=>'<svg role="img" aria-label="'+desc+'" viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
function label(x,y,t,c='#c8bcac',size=15,anchor='middle'){
  return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'" fill="'+c+'" font-family="Segoe UI,Arial,sans-serif">'+t+'</text>'
}
function path(d,c,w=1,attrs=''){
  return '<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linejoin="round" stroke-linecap="round" '+attrs+'/>'
}
function dot(x,y,r,c){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'}
const warm='#ffb559',cool='#56d6e0',ivory='#fff0d7';
function signal(){
  const p=[16,32,48][lengthIndex],box=$('#signal'),W=Math.max(300,box.clientWidth),H=W<600?223:274;
  const x=i=>29+i*(W-34)/96,y=v=>H-36-(H-78)*(v+.14)/2.34;
  let s='';
  for(let i=0;i<96;i+=p){
    s+='<rect x="'+x(i)+'" y="29" width="'+(x(p)-x(0)-1)+'" height="'+(H-60)+'" fill="'+(i/p%2?'#ffce9110':'#ffbf7622')+'"/>';
    s+=label(x(i+p/2),H-9,(i+1)+'–'+(i+p),'#d7cbb8',W<600?11.5:14)
  }
  for(let n of [0,1,2])s+=path('M29 '+y(n)+'H'+(W-5),'#ffffff20')+label(14,y(n)+5,n);
  series.forEach((arr,j)=>{
    const c=j?cool:warm,k=j?23:15,px=x(k+.5),py=y(arr[k]);
    s+=path(arr.map((v,i)=>(i?'L':'M')+x(i+.5)+' '+y(v)).join(''),c,2.1,j?'stroke-dasharray="5 4"':'');
    s+=dot(px,py,8,c+'33')+dot(px,py,4,c);
    let tx=px+(j?12:-12);
    s+=path('M'+px+' '+(py-6)+'V29L'+tx+' 21',c,1)+label(tx,15,'h '+(k+1),c,14)
  });
  box.innerHTML=svg(W,H,'96 ETTh1 hours grouped into '+(96/p)+' patches. On day one, temperature peaks at hour 16 and load peaks at hour 24.',s);
  $('#patchText').textContent=[
    'At 16 hours per patch, we get six tokens per channel. The first patch ends at the temperature peak. The next one contains the load peak.',
    'At 32 hours per patch, we get three tokens per channel. Both peaks now fall in the first patch, together with the eight hours that follow the load peak.',
    'At 48 hours per patch, we get two tokens per channel. Each summarizes two complete days. The first token covers both peaks and the following day’s fluctuations.'
  ][lengthIndex]
}
choices('#resolution',i=>{lengthIndex=i;signal()});
new ResizeObserver(signal).observe($('#signal'));

// Method schematic with a shared path, a fork into four views and late fusion.
const steps=[
  'We normalize the history and encode each value together with its first and second backward differences. Four learned filters give us distinct views of the same 96 hours.',
  'For each view, we form patches of 16, 32 and 48 hours. Within a scale, we share the two local blocks across views. Each view can adjust the scale and offset of the block outputs.',
  'We project each view to the forecast horizon and decode it. At each patch length, we weight these futures by the energy in the views and the horizon, then add them together.',
  'We combine the multiscale forecasts with linear forecasts to obtain the extension. A learned gate blends it with the frozen reference for each window. We use validation error to choose between this blend and the reference alone.'
];
let stage=0,methodRun=!reduce,timer,methodVisible=false;
function diagram(){
  const el=$('#diagram'),mobile=el.clientWidth<570,W=mobile?350:940,h=mobile?255:275,mid=125;
  const cols=[warm,cool,'#ad99ff','#ff887f'];
  const left=mobile?58:164,right=W-left,start=mobile?94:255,end=W-start,rows=[44,98,152,206];
  let s='';
  function wire(d,c,active){
    s+=path(d,c+(active?'a6':'47'),1.4);
    if(active)s+=path(d,ivory,2.6,'pathLength="101" class="pulse"')
  }
  function wave(x1,x2,y,i,c,amp){
    let d='';
    for(let j=0;j<=84;j++){const u=j/84;d+=(j?'L':'M')+(x1+u*(x2-x1))+' '+(y+amp*(.62*Math.sin(11*u+i)+.2*Math.sin(23*u+i*3)+.16*Math.sin(51*u)))}
    s+=path(d,c,1.9)
  }
  s+=label(left/2,88,'History',ivory,mobile?13:17)+label(W-left/2,88,'Forecast',ivory,mobile?13:17);
  wave(1,left,mid,1,ivory,23);wave(right,W-1,mid,2,warm,18);
  rows.forEach((y,i)=>{
    let c=cols[i];
    wire('M'+left+' 125C'+(left+23)+' 125 '+(start-22)+' '+y+' '+start+' '+y,c,stage===0);
    wire('M'+end+' '+y+'C'+(end+22)+' '+y+' '+(right-23)+' 125 '+right+' 125',c,stage===2||stage===3);
    const q=(end-start)*.36;
    wave(start,start+q,y,i,c,13);
    for(let j=0;j<6;j++){
      const dx=(end-start-2*q)/6;
      s+='<rect x="'+(start+q+dx*j+1)+'" y="'+(y-13)+'" rx="1.5" width="'+(dx-2)+'" height="26" stroke="'+c+'99" fill="'+c+(stage===1?'aa':'32')+'"/>'
    }
    wave(end-q,end,y,i+2,c,10);
    if(!mobile)s+=label(start-15,y-12,'Z'+'₁₂₃₄'[i],c,17);
    if(stage===1||stage===2)wire('M'+(stage===1?start:start+q)+' '+(y+17)+'H'+(stage===1?end-q:end),c,true);
  });
  wire('M'+left+' 125V245H'+right+'V125',warm,stage===3);
  s+='<rect x="'+(W/2-73)+'" y="230" width="146" height="26" rx="5" fill="#241c14" stroke="#987346"/>'+label(W/2,248,'Frozen AVP',warm,15);
  s+=dot(left,125,4,ivory)+dot(right,125,6,warm)+dot(right,125,3,'#34210e');
  el.innerHTML=svg(W,h,'Four temporal views pass through shared patch blocks, then merge into a forecast alongside a frozen AVP path.',s);
  $('#stageText').textContent=steps[stage]
}
const selectStage=choices('.stages',i=>{stage=i;diagram()});
function methodPlayback(){
  clearInterval(timer);
  if(methodRun&&methodVisible&&!document.hidden)timer=setInterval(()=>selectStage((stage+1)%4),9500);
  $('#pipeline').classList.toggle('paused',!methodRun||!methodVisible);
  playIcon($('#toggleMethod'),methodRun,'walkthrough')
}
$$('.stages button').forEach(b=>b.addEventListener('click',()=>{methodRun=false;methodPlayback()}));
$('#toggleMethod').onclick=()=>{methodRun=!methodRun;methodPlayback()};
document.addEventListener('visibilitychange',methodPlayback);
new ResizeObserver(diagram).observe($('#diagram'));
new IntersectionObserver(([e])=>{methodVisible=e.isIntersecting;methodPlayback()}).observe($('#pipeline'));methodPlayback();

// Hand-placed points for the distance illustration. No experimental inputs.
const points=[
 [-1.25,.55,.1],[-1.04,.66,.36],[-.88,.4,.08],[-1.36,.24,.32],[-1.25,.87,-.17],[-.99,.99,.25],[-.68,.7,.21],
 [.45,.9,-.5],[.77,.68,-.59],[1,.84,-.3],[1.25,.52,-.35],[.98,.42,-.72],[.51,.57,-.22],[1.17,1.11,-.23],
 [-.15,-.77,.43],[.23,-.83,.31],[.01,-.52,.19],[.09,-.58,.78],[-.41,-.46,.66],[.32,-.36,.48],[.55,-.68,.59]
];
const cloud=$('#cloud'),ctx=cloud.getContext('2d'),point=$('#point'),radius=$('#radius');
const pid=i=>String.fromCharCode(65+i), distance=(i,j)=>Math.hypot(...points[i].map((x,k)=>x-points[j][k]));
point.innerHTML=points.map((p,i)=>'<option value="'+i+'">History '+pid(i)+'</option>').join('');
let angle=0,tilt=0,coords=[],groups=[],edges=[];
function connect(){
  const r=Number(radius.value),idx=+point.value;
  edges=[];groups=points.map((_,i)=>i);
  let nearest=-1,dmin=Infinity;
  for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
    const d=distance(i,j);
    if((i===idx||j===idx)&&d<dmin){dmin=d;nearest=i===idx?j:i}
    if(d<=r){edges.push([i,j]);const a=groups[i],b=groups[j];groups=groups.map(x=>x===a?b:x)}
  }
  const labels=[...new Set(groups)];groups=groups.map(x=>labels.indexOf(x));
  $('#threshold').textContent=r.toFixed(2);
  $('#nGroups').textContent=labels.length+(labels.length===1?' group':' groups');
  $('#near').textContent='The nearest history to '+pid(idx)+' is '+pid(nearest)+', at distance '+dmin.toFixed(3)+'. '+(dmin<=r?'The two share an edge.':'The cutoff leaves them apart.');
  drawCloud()
}
function drawCloud(){
  const w=cloud.clientWidth,h=cloud.clientHeight,scale=Math.min(w/3.95,h/3.7),ratio=Math.min(devicePixelRatio,2);
  cloud.width=w*ratio;cloud.height=h*ratio;ctx.scale(ratio,ratio);
  const a=angle+.32,b=tilt+.28,{sin,cos}=Math;
  function project([x,y,z]){
    const xx=x*cos(a)-z*sin(a),zz=x*sin(a)+z*cos(a),yy=y*cos(b)-zz*sin(b),depth=zz*cos(b)+y*sin(b);
    const k=7/(7-depth);return [w/2+xx*scale*k,h*.47-yy*scale*k,k]
  }
  function line(p,q,c,width=1){
    ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()
  }
  for(let j=-4;j<=4;j++){
    line(project([-1.52,-1.1,j*.3]),project([1.52,-1.1,j*.3]),'#f6c38725');
    line(project([j*.38,-1.1,-1.2]),project([j*.38,-1.1,1.2]),'#f6c38725')
  }
  const origin=project([-1.52,-1.1,-1.2]);
  ctx.font='italic 16px Georgia';ctx.textAlign='center';ctx.fillStyle='#d6bd9c';
  [[1.52,-1.1,-1.2],[-1.52,1.15,-1.2],[-1.52,-1.1,1.2]].forEach((p,i)=>{
    const end=project(p);line(origin,end,'#ffdfa666');ctx.fillText(['x','y','z'][i],end[0],end[1]+(i===1?-6:15))
  });
  coords=points.map(project);
  const idx=Number(point.value),color=i=>['#69e4e1','#ae95ff','#ff817b','#ffbf69','#74baf7'][groups[i]]||'hsl('+groups[i]*97+' 60% 73%)';
  for(let [i,j] of edges){
    ctx.globalAlpha=i===idx||j===idx?.96:.44;line(coords[i],coords[j],color(i),i===idx||j===idx?2:1.2)
  }
  ctx.globalAlpha=1;
  for(let i of points.map((_,i)=>i).sort((a,b)=>coords[a][2]-coords[b][2])){
    const [x,y,k]=coords[i],r=(w<420?4.6:6)*k;
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color(i);ctx.shadowColor=color(i);ctx.shadowBlur=13;ctx.fill();ctx.shadowBlur=0;
    ctx.beginPath();ctx.arc(x-r*.22,y-r*.22,r*.42,0,tau);ctx.fillStyle='#fff7ddad';ctx.fill();
  }
  const [x,y]=coords[idx];ctx.strokeStyle=ivory;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(x,y,13,0,tau);ctx.stroke();
  ctx.font='16px Georgia';ctx.fillStyle=ivory;ctx.fillText(pid(idx),x,y-20)
}
radius.oninput=point.onchange=connect;connect();
orbit(cloud,$('#resetCloud'),(a,b)=>{angle=a;tilt=b;drawCloud()},(x,y)=>{
  const ds=coords.map(p=>Math.hypot(x-p[0],y-p[1])),min=Math.min(...ds);
  if(min<20){point.value=ds.indexOf(min);connect()}
});
new ResizeObserver(drawCloud).observe(cloud);

function table(head,rows){
  return '<table><thead><tr>'+head.map(n=>'<th scope="col">'+n+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>'
}
choices('#metric',m=>{
  $('#metricInfo').textContent=m?'Mean absolute error gives each deviation weight in proportion to its size. Lower is better.':'Mean squared error gives larger misses more weight. Lower is better.';
  $('#resultTable').innerHTML=table(['Dataset','LatentFlow','TimePro','Reduction'],scores.map(row=>{
    const f=row.five,k=m*2,d=(1-f[k]/f[k+4])*100;
    const cell=(n,best)=>'<td class="'+(best?'best':'')+'">'+f[n]+' <small>± '+f[n+1]+'</small></td>';
    return '<tr><th scope="row">'+row.name+'</th>'+cell(k,d>0)+cell(k+4,d<0)+'<td class="delta '+(d<0?'neg':'')+'"><span><b style="width:'+Math.abs(d)*20+'%"></b></span><em>'+(d<0?'−':'')+Math.abs(d).toFixed(2)+'%</em></td></tr>'
  }));
  $('#resultText').textContent=m?'Mean absolute error falls from 0.35243 to 0.34968 across the seven datasets. We obtain lower absolute error in 98 of 140 paired comparisons. On ETTm1, the negative reduction indicates that TimePro has lower error.':'Across all seven datasets, mean squared error falls from 0.35136 to 0.34597. The reduction is largest on Weather, where we forecast 21 variables measured every ten minutes.'
});
const dataset=$('#dataset');
dataset.innerHTML=scores.map((row,i)=>'<option value="'+i+'">'+row.name+'</option>').reverse().join('');
function models(){
  const row=scores[+dataset.value];
  const names=['LatentFlow (full)','TimePro','VPNet','xCPD-DLinear','DLinear','iTransformer','TimeMixer'];
  const rows=names.map((name,i)=>[name,...row.full.map(m=>m[i])]);
  if(row.name==='Overall')rows.push(['LatentFlow (10 epochs)','0.35361','0.35608']);
  $('#models').innerHTML=table(['Model','MSE','MAE'],rows.sort((a,b)=>a[1]-b[1]).map(r=>'<tr><th scope="row">'+r[0]+'</th>'+r.slice(1).map((v,i)=>'<td class="'+(+v===Math.min(...row.full[i])?'best':'')+'">'+v+'</td>').join('')+'</tr>'))
}
dataset.value=7;dataset.onchange=models;models();
$('#copyCite').onclick=async()=>{
  const text=$('#bib').textContent,display=$('#copyCite span');
  try{await navigator.clipboard.writeText(text);display.textContent='Copied'}
  catch{
    const range=document.createRange();range.selectNodeContents($('#bib'));
    const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
    display.textContent=document.execCommand('copy')?'Copied':'Select and copy'
  }
  setTimeout(()=>display.textContent='Copy BibTeX',2400)
};

// Preprint Table 3, aligned to the column order of Table 1.
const profiles=[
 ['LatentFlow',14.177,1.356,98.015],['TimePro',61.091,7.237,66.100],
 ['VPNet',1.210,.672,49.016],['xCPD-DLinear',2.864,4.476,67.872],
 ['DLinear',.327,.065,33.347],['iTransformer',1.983,.321,45.799],['TimeMixer',3.290,.225,142.956]
];
const costs=$('#costs'),pen=costs.getContext('2d'),model=$('#model');
model.innerHTML=profiles.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('');
let costAngle=0,costTilt=0,locations=[];
function plotCosts(){
  const pick=+model.value,rec=profiles[pick],mse=scores[7].full[0];
  $('#costValues').innerHTML=['Test MSE','Latency','Parameters','Peak memory'].map((s,i)=>'<dt>'+s+'</dt><dd>'+[mse[pick],rec[1].toFixed(3)+' ms',rec[2].toFixed(3)+' M',rec[3].toFixed(3)+' MiB'][i]+'</dd>').join('');
  const w=costs.clientWidth,h=costs.clientHeight,d=Math.min(devicePixelRatio,2);
  costs.width=w*d;costs.height=h*d;pen.scale(d,d);
  const sc=Math.min(w/4.65,h/3.72),a=costAngle-.58,b=costTilt+.36,{cos,sin}=Math;
  function project(x,y,z){
    const u=x*cos(a)+z*sin(a),v=z*cos(a)-x*sin(a);
    return [w/2+u*sc,h*.44+sc*(v*sin(b)-y*cos(b))]
  }
  function line(p,q,c='#f4cca440',weight=1){
    pen.beginPath();pen.moveTo(...p);pen.lineTo(...q);pen.strokeStyle=c;pen.lineWidth=weight;pen.stroke()
  }
  function text(t,[x,y],color='#dec9b4',align='center',px=13){
    pen.font=px+'px Segoe UI, Arial';pen.textAlign=align;pen.fillStyle=color;
    const l=pen.measureText(t).width;
    pen.fillText(t,clamp(x,align==='left'?2:align==='right'?l:l/2,w-(align==='right'?2:align==='left'?l:l/2)),clamp(y,14,h-3))
  }
  for(let i=0;i<=3;i++){
    const x=-1.5+i,z=1.05-i*.7;
    line(project(x,-1,1.05),project(x,-1,-1.05));line(project(-1.5,-1,z),project(1.5,-1,z));
    const [u,v]=project(x,-1,1.05),[s,t]=project(-1.5,-1,z);
    text(['0.1','1','10','100'][i],[u+3,v+18]);text(['0.01','0.1','1','10'][i],[s-7,t-3],'#dec9b4','right')
  }
  const o=project(-1.5,-1,1.05);
  line(o,project(-1.5,1,1.05),'#ffdbb097');
  for(let j=0;j<5;j++){
    const p=project(-1.5,j*.5-1,1.05);
    if(j>0)text((.34+j*.02).toFixed(2),[p[0]-8,p[1]+4],undefined,'right');
    line(p,project(1.5,j*.5-1,1.05),'#ffcc9a1c')
  }
  const [u,v]=project(0,-1,1.05),[x,y]=project(-1.5,-1,0),[l,t]=project(-1.5,1,1.05);
  text('Latency (ms)',[u+10,v+43],ivory);text('Params (M)',[x+15,y-32],ivory);text('MSE',[l,t-13],ivory);
  locations=profiles.map((r,i)=>{
    const X=Math.log10(r[1])-.5,Y=(Number(mse[i])-.34)*25-1,Z=-(Math.log10(r[2])+.5)*.7;
    const p=project(X,Y,Z),foot=project(X,-1,Z);
    const c=['#72e0e7','#ffb965','#ab9aff','#f88caa','#94d495','#80baff','#ff8e75'][i];
    pen.setLineDash([3,4]);line(foot,p,c+'99');pen.setLineDash([]);
    pen.beginPath();pen.ellipse(...foot,4,2,0,0,tau);pen.fillStyle=c;pen.fill();
    return p
  });
  const offsets=[[7,-18],[2,-16],[-28,-13],[0,-14],[0,-15],[48,22],[32,-18]];
  locations.forEach((p,i)=>{
    const c=['#72e0e7','#ffb965','#ab9aff','#f88caa','#94d495','#80baff','#ff8e75'][i];
    pen.fillStyle=c;pen.shadowColor=c;pen.shadowBlur=14;pen.beginPath();pen.arc(...p,pick===i?7:5,0,tau);pen.fill();pen.shadowBlur=0;
    if(i===pick){pen.beginPath();pen.arc(...p,11,0,tau);pen.strokeStyle=c;pen.stroke()}
    if((w>=545&&Math.abs(costAngle)<.15&&Math.abs(costTilt)<.15)||i===pick)text(profiles[i][0],[p[0]+offsets[i][0],p[1]+offsets[i][1]],c,'center',14)
  })
}
model.value='0';model.onchange=plotCosts;
orbit(costs,$('#resetCosts'),(a,b)=>{costAngle=a;costTilt=b;plotCosts()},(x,y)=>{
  const ds=locations.map(p=>Math.hypot(x-p[0],y-p[1])),m=Math.min(...ds);
  if(m<19){model.value=ds.indexOf(m);plotCosts()}
});
new ResizeObserver(plotCosts).observe(costs);plotCosts();
