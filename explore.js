'use strict';
const violet='#af9aff',coral='#ff8b80',inks=[warm,cool,violet,coral];

// A reader's selection stays put while they inspect it. Re-entering the
// drawing starts its demonstration again, without a separate transport UI.
function loop(target,duration,render,{input,start=0,interval=33}={}){
  const slider=input?$(input):null;
  let visible=false,manual=false,last=0,job=0,time=start;
  function draw(t){
    time=t;
    if(slider){
      const min=+slider.min,step=Number(slider.step)||1;
      slider.value=min+Math.round(t*(+slider.max-min)/step)*step
    }
    render(t)
  }
  function tick(now){
    if(now-last>=interval){
      const dt=last?Math.min(now-last,100):0;last=now;
      draw((time+dt/duration)%1)
    }
    job=requestAnimationFrame(tick)
  }
  function hold(){manual=true;cancelAnimationFrame(job)}
  function restart(t=start){
    cancelAnimationFrame(job);
    manual=false;last=0;
    draw(t);
    if(visible)job=requestAnimationFrame(tick)
  }
  if(slider){
    slider.addEventListener('pointerdown',hold);
    slider.addEventListener('input',()=>{
      hold();draw((+slider.value-slider.min)/(slider.max-slider.min))
    })
  }
  onScreen($(target),active=>{
    visible=active;
    if(!visible){cancelAnimationFrame(job);return}
    restart(manual?start:time)
  });
  draw(start);
  return {draw,hold,restart,refresh(){draw(time)}}
}

// Bar animations should run when their plotted values become visible.
for(const el of $$('#resultTable,#windowPlot,#schedule,#gains,#forest,#matrix,#costs')){
  onScreen(el,visible=>el.classList.toggle('in-view',visible))
}
const box=(x,y,w,h,c,r=4,stroke='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+stroke+'"/>';
const line=(x,y,u,v,c,sw=1,attr='')=>path('M'+x+' '+y+'L'+u+' '+v,c,sw,attr);
const curve=(x1,x2,fn,n=64)=>Array.from({length:n+1},(_,j)=>(j?'L':'M')+(x1+(x2-x1)*j/n).toFixed(2)+' '+fn(j/n).toFixed(2)).join('');
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const diagramSVG=(id,w,h,description,s)=>{$(id).innerHTML=svg(w,h,description,s)};
const watch=(id,fn)=>observeSize($(id),fn);
const compact=id=>$(id).clientWidth<610;
let lastHour=-1;
const tracer=loop('#signal',27000,()=>{
  if(lastHour!==$('#hour').value){lastHour=$('#hour').value;signal()}
},{input:'#hour',start:15/95});
$('#signal').onclick=e=>{
  const rect=$('#signal').getBoundingClientRect();
  $('#hour').value=clamp(Math.floor((e.clientX-rect.left-29)*96/(rect.width-34))+1,1,96);
  tracer.hold();tracer.draw((+$('#hour').value-1)/95)
};
let kernel=7;
function lattice(){
  const narrow=compact('#field'),W=narrow?420:930,H=narrow?288:322,px=(W-74)/37;
  const v=+$('#depth').value/100,k=(kernel-1)/2,block=v===0?0:v<=1?1:2;
  const project=(i,j,z)=>[W*.5+(i+.49*j)*px,H*.5+4+i*px*.068+j*(narrow?19:22)-z];
  let s='';
  function tile(i,j,z,fill,edge){
    const points=[[-.46,-.44],[.46,-.44],[.46,.44],[-.46,.44]].map(([x,y])=>project(i+x,j+y,z));
    const d=points.map(p=>p.join(',')).join(' ');
    return '<polygon points="'+d+'" fill="'+fill+'" stroke="'+edge+'" stroke-width=".7"/>'
  }
  for(let j=-4;j<=4;j++)for(let i=-16;i<=16;i++){
    const layer=i===0&&j===0?0:Math.abs(i)<=k&&Math.abs(j)<=1?1:Math.abs(i)<=k*2&&Math.abs(j)<=2?2:3;
    const a=layer===0?1:layer===3?0:ease((v-layer+1)*1.6-.58*Math.max(Math.abs(i)/(k*layer||1),Math.abs(j)/layer));
    const c=[warm,cool,violet,'#ffffff'][layer];
    s+=tile(i,j,0,'#24242b','#42404a');
    if(a){
      const z=a*(layer===0?31:layer===1?19:10);
      let [x,y]=project(i,j,0);
      s+='<g opacity="'+a+'">'+line(x,y,x,y-z,c+'66',px*.69)+tile(i,j,z,c+(layer===0?'ff':layer===1?'c5':'b1'),c)+'</g>'
    }
  }
  const [cx,cy]=project(0,0,31);
  s+=dot(cx,cy,9,'#ffe8ba50')+dot(cx,cy,3.7,ivory);
  s+=line(cx,cy-8,cx,28,'#ffcc8199')+label(cx,20,'Target token',warm,15);
  s+=label(W*.5,H-5,'33 variables',ivory,15)+label(8,H-32,'9 patches',ivory,14,'start');
  diagramSVG('#field',W,H,'Two layers of information flow on the variable and patch grid',s);
  $('#blockRead').textContent=block?'Block '+block+' of 2':'Input';
  $('#spanCount').textContent=(1+4*k)+' variables × 5 patches after two blocks';
  $('#spanText').textContent='At width '+kernel+', one block can read '+kernel+(kernel===1?' variable':' variables')+' across three patch positions. Two blocks can reach '+(1+4*k)+(k?' variables':' variable')+' across five positions. '+(k?'At the edges, the available measurements limit this span.':'All the information stays on one row when we hold the routing weights fixed.')
}
const spread=loop('#field',8600,lattice,{input:'#depth',interval:60});
choices('#widths',i=>{
  kernel=[1,3,7,17][i];
  spread.restart(motionPreference.matches?1:0)
},2);
watch('#field',lattice);

// Four distinct transformations, with the time cursor shared by every view.
let stage=-1;
function walkthrough(t){
  const n=Math.min(3,Math.floor(t*4)),u=t*4-n,m=compact('#diagram'),W=m?370:920,H=m?338:330;
  const X=m?23:61,B=W-X,C=W*.5,sz=m?13:16;
  if(stage!==n){
    stage=n;$$('.stages button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    $('#stageText').textContent=steps[n]
  }
  $('#timeRead').textContent=['Encode','Patch','Decode','Blend'][n]+' · '+(n+1)+' / 4';
  let s='';
  const wave=(x,i)=>.63*Math.sin(10*x+i*.48)+.23*Math.sin(23*x+i)+.17*Math.cos(44*x+i*.61);
  const rail=(x,end,y,h,i,c,progress)=>{
    const f=r=>y+wave(r,i)*h;
    s+=line(x,y,end,y,'#ffffff15')+path(curve(x,end,f),c+'4d',1.3);
    const v=x+(end-x)*progress;
    s+=path(curve(x,v,r=>f(r*progress)),c,2.2)+dot(v,f(progress),7,c+'24')+dot(v,f(progress),3,c)
  };
  if(n===0){
    const orig=r=>68-34*(series[0][Math.round(r*95)]-1.5);
    s+=label(X,19,'96 hourly observations',ivory,sz,'start')+path(curve(X,B,orig,95),ivory,1.9);
    const xx=X+(B-X)*u;
    s+=line(xx,33,xx,306,'#ffdc9e66',1.3,'stroke-dasharray="4 4"')+dot(xx,orig(u),5,warm);
    s+=box(X,101,B-X,32,'#29212a',5,'#645064')+label(C,122,'Causal encoder  +  centered filters',ivory,sz);
    inks.forEach((c,i)=>{
      const y=164+i*43;
      rail(X+26,B,y,14,i,c,u);s+=label(X,y+5,'Z'+'₁₂₃₄'[i],c,sz,'start')
    })
  }else if(n===1){
    s+=label(X,23,'Same view, three patch lengths',ivory,sz+1,'start');
    [16,32,48].forEach((p,i)=>{
      const N=96/p,w=(B-X)/N,y=65+i*92;
      s+=label(X,y-8,p+' hours',inks[i],sz,'start')+label(B,y-8,N+' tokens',inks[i],sz,'end');
      for(let j=0;j<N;j++){
        const v=ease((u-j*.055)*2.2),pad=2+(w*.31-2)*v;
        s+=box(X+j*w+pad,y,w-2*pad,47,inks[i]+'25',5,inks[i]+'88');
        s+='<g opacity="'+(1-v)+'">'+path(curve(X+j*w+3,X+(j+1)*w-3,r=>y+24+wave((r+j)/N,0)*17),inks[i],2)+'</g>';
        for(let z=0;z<5;z++){
          const h=9+20*Math.abs(Math.sin(z*3.5+j+i));
          s+=box(X+(j+.5)*w+(z-2)*w*.06-w*.018,y+23-h/2,w*.036,h,inks[i]+Math.round(v*218).toString(16).padStart(2,'0'),1)
        }
      }
    })
  }else if(n===2){
    const a=W*.33,b=W*.57;
    s+=label(X,21,'Views',ivory,sz,'start')+label(C,21,'Shared blocks',ivory,sz)+label(B,21,'Futures',ivory,sz,'end');
    [a+.025*W,b-.018*W].forEach((x,i)=>{
      s+=box(x,39,W*.084,241,'#af9aff13',7,'#af9aff80')+label(x+W*.042,305,'B'+(i+1),violet,sz)
    });
    inks.forEach((c,i)=>{
      const y=75+i*56;
      rail(X,a-8,y,15,i,c,Math.min(1,u*3));
      const x0=a-8,x1=b+.105*W;
      s+=line(x0,y,x1,y,c+'70',2);
      for(let j=0;j<7;j++){
        let p=clamp((u-.19)*2.1-j*.044,0,1);
        s+=dot(x0+(x1-x0)*p,y,4,c)
      }
      rail(x1,B,y,17,i+1,c,ease((u-.55)*2.65))
    })
  }else{
    const a=W*.34,b=W*.64,y=146;
    inks.forEach((c,i)=>{
      const yy=50+i*54;
      rail(X,a,yy,13,i+1,c,1);
      const d='M'+a+' '+yy+' C'+C+' '+yy+' '+(C-12)+' '+y+' '+b+' '+y;
      s+=path(d,c+'55',1.7)+path(d,c,3,'pathLength="100" stroke-dasharray="10 90" stroke-dashoffset="'+(-u*100)+'"')
    });
    s+=label(X,19,'Decoded views',ivory,sz,'start')+label(B,92,'Blend',ivory,sz,'end');
    s+=path('M'+X+' 286H'+b+'V'+y,warm,1.6)+label(X,271,'Frozen AVP reference',warm,sz,'start');
    s+=dot(b,y,12,'#ffbf7844')+dot(b,y,5,warm);
    rail(b,B,y,31,2,ivory,ease((u-.22)*1.5));
    s+=label(B,204,'Forecast',ivory,sz,'end')
  }
  diagramSVG('#diagram',W,H,steps[n],s)
}
const walk=loop('#diagram',32000,walkthrough,{input:'#scrub',start:motionPreference.matches?.2:0});
$$('.stages button').forEach((b,i)=>b.onclick=()=>{walk.restart((i+(motionPreference.matches?.8:0))/4)});
watch('#diagram',walk.refresh);

// The two-view example in Figure 3. Both quantities are evaluated exactly.
let linear=false;
function fusion(){
  const w=+$('#weight').value/100,mean=w*2,early=linear?mean*2:mean**2,late=4*w;
  const X=v=>45+v*193,Y=v=>292-v*63;
  let s='';
  for(let y=0;y<=4;y++)s+=line(45,Y(y),431,Y(y),'#ffffff20')+label(24,Y(y)+5,y);
  for(let x=0;x<=2;x++)s+=label(X(x),316,x);
  const x=X(mean);
  s+=path(curve(45,431,v=>Y(linear?4*v:4*v*v)),cool,3);
  s+=line(45,292,431,40,violet,2.4,'stroke-dasharray="7 6"')+line(x,292,x,Y(late),'#fff1cf70',1,'stroke-dasharray="3 4"');
  s+=line(x,Y(early),x,Y(late),warm,3)+dot(x,Y(late),8,violet)+dot(x,Y(early),6,cool);
  s+=label(45,20,'Forecast',ivory,15,'start')+label(431,340,'Mean input',ivory,15,'end');
  diagramSVG('#parabola',468,350,'Average of forecasts compared with forecast of the mean',s);
  $('#wt').textContent=Math.round(w*100)+'%';
  $('#fusionRead').innerHTML=[['Average first',early,cool],['Forecast first',late,violet],['Difference',late-early,warm]].map(([name,v,c])=>'<div>'+name+'<b style="color:'+c+'">'+v.toFixed(3)+'</b></div>').join('');
  $('#fusionText').textContent=linear?'The line and its chord coincide. With the rule F(z) = 2z, the two orders agree at every weight.':'The turquoise curve gives the forecast of the average input. The violet chord joins the forecasts at 0 and 2. At a mean input of '+mean.toFixed(2)+', the two answers differ by '+(late-early).toFixed(3)+'.'
}
choices('#rule',i=>{linear=!!i;fusion()});
function sweepValue(id,target,duration,valueAt,update){
  const input=$(id);
  const motion=loop(target,duration,t=>{
    if(input.disabled)return;
    const next=valueAt(t);
    if(+input.value!==next){input.value=next;update()}
  });
  input.addEventListener('pointerdown',motion.hold);
  input.addEventListener('input',motion.hold);
  return motion
}
$('#weight').oninput=fusion;
sweepValue('#weight','#parabola',16000,t=>Math.round(50+50*Math.sin(t*tau)),fusion);
function blend(){
  const m=compact('#blendPlot'),W=m?350:930,H=245,l=10,r=W-12,x=W*.31,g=+$('#gate').value/100;
  const base=t=>135-35*Math.sin(9*t)-t*26,ext=t=>base(t)-54*Math.sin(7*t)*Math.sin(3*t)-34*t;
  const served=t=>base(t)+(ext(t)-base(t))*g;
  let s=box(x,32,r-x,H-46,'#8776ff09')+label(l,20,'History',ivory,14,'start')+label(r,20,'Illustrative future',ivory,14,'end');
  for(let j=0;j<5;j++)s+=line(l,43+j*43,r,43+j*43,'#ffffff14');
  s+=path(curve(l,x,t=>135+44*Math.sin((1-t)*9)+13*Math.sin((1-t)*40)),ivory,2.2)+line(x,33,x,H-16,'#ffefd19c',1,'stroke-dasharray="5 5"');
  s+=path(curve(x,r,base),warm,2.4);
  if(!bypass){
    for(let j=1;j<42;j++){const t=j/42,p=x+(r-x)*t;s+=line(p,base(t),p,served(t),cool+'3d',2)}
    s+=path(curve(x,r,ext),violet,2.3,'stroke-dasharray="5 6"')
  }
  s+=path(curve(x,r,bypass?base:served),cool,3.2)+dot(r,bypass?base(1):served(1),5,cool);
  diagramSVG('#blendPlot',W,H,'Illustrative correction to the reference forecast',s);
  $('#gateValue').textContent=bypass?'Bypassed':'g = '+g.toFixed(2);
  $('#gateText').textContent=bypass?'Validation has chosen the reference for this task. We skip the extension, and the served prediction follows the reference exactly.':'We compute both forecasts and move '+Math.round(g*100)+'% of the way from the reference toward the adapted prediction.'
}
let bypass=false;
const gateMotion=sweepValue('#gate','#blendPlot',14000,t=>Math.round(50+50*Math.sin(t*tau-Math.asin(.3))),blend);
$('#gate').oninput=blend;
choices('#route',i=>{
  bypass=!!i;$('#gate').disabled=bypass;
  if(bypass)gateMotion.hold();else gateMotion.restart();
  $('.routeLegend').classList.toggle('bypassed',bypass);blend()
});
watch('#blendPlot',blend);

// The initial cutoff of 0.52 shows three groups. Sweep past the first
// bridges, then contract the neighborhood so readers see groups separate.
const sweep=sweepValue('#radius','#cloud',22000,t=>+(0.83+0.8*Math.sin(t*tau-Math.asin(.31/.8))).toFixed(2),connect);
for(const el of [point,cloud])el.addEventListener('pointerdown',sweep.hold);
point.addEventListener('change',sweep.hold);
cloud.addEventListener('keydown',sweep.hold);

// Appendix H, Table 12. Each bit represents one architectural property.
const architectures=[
 ['DLinear','00001001','We separate the history of E into a moving average and a residual. We project both forward and add the results. The other sensors play no part in this forecast.','How much could the other detectors help? On Traffic, adding a graph correction to DLinear lowers mean squared error from 0.63402 to 0.55313 at seed 42. Select xCPD-DLinear to follow that correction.'],
 ['iTransformer','01010001','We represent each sensor’s history by one token. E compares its token with every other token, giving A a direct route to E wherever we place it.','The two models are close on ETTh1 at seed 42. Mean squared error is 0.45452 for iTransformer and 0.45391 for LatentFlow. On Electricity the gap widens to 0.21524 versus 0.18289.'],
 ['TimeMixer','10001001','We combine fine and coarse versions of the history of E. In the configuration we evaluate, each sensor draws on its own readings at every resolution.','Both models use several time resolutions. Only LatentFlow can bring other detectors into the forecast for E here. On Traffic at seed 42, mean squared error is 0.62202 for TimeMixer and 0.45626 for LatentFlow.'],
 ['TimePro','01010000','We scan the sensors in both directions. Each scan brings E a summary of the sensors it has visited. Shuffle the rows to change which readings enter each summary.','Portable TimePro is the strongest external baseline on average. We use a PyTorch loop over channels, so its measured latency reflects that implementation.'],
 ['xCPD-DLinear','0101100?','We start with a separate DLinear forecast for each sensor. We then use the graph to correct those forecasts together. A can influence E through this correction.','The graph helps on Traffic, where mean squared error falls from 0.63402 to 0.55313. On ETTh2 the same change raises error from 0.54950 to 0.55972. We average the four horizons at seed 42.'],
 ['VPNet','01100000','We divide each history into six patches of 16 steps. Each local block passes information from the adjacent rows toward E.','LatentFlow has lower mean squared error than VPNet on all 28 tasks at seed 42. We examine patch length and neighborhood width separately in the component study.'],
 ['AVP','11111000','We combine three patch lengths, four kernel widths, a direct projection and the linear bank. This first forecast becomes the frozen reference.','Across five seeds, the reference reaches 0.350452 MSE. Validation-selected LatentFlow lowers it to 0.345968. The difference includes both adapting the field blocks and using the temporal views.'],
 ['Direct','11111010','We adapt a second copy of the local forecaster on the input history itself. Validation selects the blend or the frozen reference, just as in LatentFlow.','Across five seeds, mean squared error is 0.346188 for Direct and 0.345968 for LatentFlow. The larger difference lies in memory use. Direct needs 47.9% less peak memory to forecast one window.'],
 ['LatentFlow','11111110']
];
const properties=[
 ['Multiscale','Does the model examine the same history at several time resolutions?'],
 ['Channel mixing','Can the input of one variable affect a forecast for another?'],
 ['Local field','Does the method apply spatial kernels to a variable-by-patch grid?'],
 ['Wide reach','Can information travel beyond a five-channel neighborhood?'],
 ['Linear paths','Does the architecture explicitly extrapolate individual series with linear maps?'],
 ['Latent views','Does the model forecast learned temporal coordinates separately?'],
 ['Fallback','Can validation choose to skip the entire extension?'],
 ['Equivariance','If we shuffle the sensors, do the forecasts follow the same shuffle?']
];
const feature=$('#feature');
feature.innerHTML=properties.map(([p],i)=>'<option value="'+i+'">'+p+'</option>').join('');
feature.value='1';
let selectedModel=5,shuffled=false,traceTime=.35;
const propertyMarks={
  '1':['Yes','M4 12l5 5L20 6'],
  '0':['No','M5 5l14 14M19 5L5 19'],
  '?':['Conditional','M4 12h16']
};
function propertyCell(value,highlight){
  const [label,d]=propertyMarks[value];
  return `<td class="${highlight?'marked':''}" title="${label}"><svg class="ico property-mark" role="img" aria-label="${label}" viewBox="0 0 24 24"><path d="${d}"/></svg></td>`
}
function matrix(){
  const j=Number(feature.value);
  $('#featureText').textContent=properties[j][1];
  const headings=properties.map(([p],i)=>`<button data-col="${i}" aria-pressed="${j===i}">${p}</button>`);
  const rows=architectures.map(([name,bits],k)=>{
    const cells=[...bits].map((value,i)=>propertyCell(value,i===j)).join('');
    return `<tr class="${[selectedModel,8].includes(k)?'chosen':''}"><th scope="row">${name}</th>${cells}</tr>`
  });
  $('#matrix').innerHTML=table(['Method',...headings],rows);
  $$('#matrix button').forEach((b,i)=>b.onclick=()=>{feature.value=i;matrix();$$('#matrix button')[i].focus({preventScroll:true})})
}
feature.onchange=matrix;
function architecture(k,t){
  const names=shuffled?'CGBIFAEHD':'ABCDEFGHI',row=names.indexOf('E');
  const Y=i=>30+i*30,y=Y(row),color=k===8?cool:violet;
  let s='',mode=k===0||k===2?'self':k===3?'scan':k===4?'graph':k===1?'all':'local';
  const x=333;
  function wire(x1,y1,x2,y2,c,d){
    let u=(t+d)%1,mid=(x1+x2)/2;
    const a=x1+(x2-x1)*(1.5*u-1.5*u*u+u*u*u),b=y1+(y2-y1)*ease(u);
    return path('M'+x1+' '+y1+' C'+mid+' '+y1+' '+mid+' '+y2+' '+x2+' '+y2,c+'94',1.5)+dot(a,b,6,c+'2a')+dot(a,b,2.8,c)
  }
  for(let i=0;i<9;i++){
    const v=Y(i),id=names.charCodeAt(i)-65;
    const active=mode==='self'?i===row:k===5?Math.abs(i-row)<=2:mode==='graph'?['A','F','B','E','H'].includes(names[i]):true;
    const c=i===row?warm:active?color:'#77717a';
    s+=label(13,v+5,names[i],c,15)+path(curve(32,116,u=>v+6*Math.sin(9*u+id)+3*Math.sin(23*u+.7*id),42),c,1.6);
    if(!active)continue;
    if(mode==='local'&&Math.abs(i-row)<=1)s+=box(126,v-13,114,26,'#ffc4770d',4,'#ffce8366');
    if(mode==='scan'){
      s+=line(122,v,195,v,c+'80')+dot(195,v,4,c);
      if(i!==row)s+=wire(195,v,195,Y(i+(i<row?1:-1)),c,(i<row?-i:i)/10+1);
    }else if(mode==='local'){
      const layers=k===5?[6]:[12,6,3];
      layers.forEach((n,b)=>{for(let j=0;j<n;j++)s+=box(135+j*99/n,v-7+b*6,99/n-2,layers.length===1?14:4,inks[b]+'bc',1)});
      s+=wire(238,v,x,y,c,i*.067)
    }else if(mode==='graph'){
      const h=175+30*Math.sin(id*8);
      s+=wire(120,v,h,v,c,0)+dot(h,v,5,c)+wire(h,v,254,y,c,i*.05);
    }else if(k===2){
      for(let j=-1;j<=1;j++)s+=wire(121,v,214,y+j*37,inks[j+1],.3)+wire(214,y+j*37,x,y,inks[j+1],.7)
    }else s+=wire(121,v,x,y,c,i*.08)
  }
  if(mode==='scan'||mode==='graph')s+=wire(mode==='scan'?195:254,y,x,y,color,0);
  s+=dot(x,y,8,color)+dot(x,y,4,ivory);
  const lanes=k===8?4:k===7?2:1;
  for(let i=0;i<lanes;i++){
    const off=(i-(lanes-1)/2)*18,c=lanes===1?color:inks[i];
    s+=wire(x,y,370,y+off,c,.45)+wire(370,y+off,417,y,c,.88)
  }
  s+=dot(417,y,7,ivory)+label(417,y-17,'E',ivory,15);
  return svg(446,302,'Illustrative '+architectures[k][0]+' paths into E, ordered '+names,s)
}
function illustrate(t){
  traceTime=t;
  $('#otherDrawing').innerHTML=architecture(selectedModel,t);
  $('#lfDrawing').innerHTML=architecture(8,t)
}
loop('.twins',3900,illustrate);
function describeModel(){
  const [name,,logic,note]=architectures[selectedModel];
  $('#otherTitle').textContent=name;
  $('#otherLogic').textContent=logic;
  const neighbors=shuffled?'F, E and H':'D, E and F';
  $('#compareText').textContent=(selectedModel===5?'The first width-three kernel around E reads '+neighbors+'. The second block can reach five rows. ':'')+note;
  matrix();illustrate(traceTime)
}
$('#families').innerHTML=architectures.slice(0,-1).map(([n])=>'<button>'+n+'</button>').join('');
choices('#families',i=>{selectedModel=i;describeModel()},5);
$('#permutation').onclick=()=>{
  shuffled=!shuffled;$('#permutation').setAttribute('aria-pressed',String(shuffled));
  $('#permutation').textContent=shuffled?'Restore order':'Shuffle sensors';describeModel()
};

// Dataset clocks and training schedules.
const record=$('#record'),records=[
 ['ETTh1',60,7,'16, 32 and 48'],['ETTh2',60,7,'16, 32 and 48'],['ETTm1',15,7,'8, 24 and 48'],['ETTm2',15,7,'8, 16 and 32'],['Weather',10,21,'8, 16 and 32'],['Electricity',60,321,'8, 16 and 32'],['Traffic',60,862,'8, 16 and 32']
];
record.innerHTML=records.map(([n],i)=>'<option value="'+i+'">'+n+'</option>').join('');
record.value='0';
let horizon=96;
function windowPlot(){
  const [name,cadence,count,patches]=records[+record.value],m=compact('#windowPlot'),W=m?355:900;
  let s='',end=18+(W-36)*96/(96+horizon);
  const format=steps=>{let hours=steps*cadence/60;return hours%24===0?hours/24+(hours===24?' day':' days'):hours+' hours'};
  s+=label(18,30,'96 observed',warm,15,'start')+label(W-18,30,horizon+' forecast',cool,15,'end');
  for(let i=0;i<3;i++){
    let y=55+i*25;
    s+=box(18,y,end-18,17,warm+'bf',2)+box(end+3,y,W-end-21,17,cool+'b8',2);
    for(let j=1;j<=(96+horizon)/24;j++){
      const x=18+j*(W-36)*24/(96+horizon);
      s+=line(x,y,x,y+17,'#16151888',1.5)
    }
  }
  s+=line(end+1,46,end+1,133,ivory,2)+label(18,156,format(96),ivory,15,'start')+label(W-18,156,format(horizon),ivory,15,'end');
  diagramSVG('#windowPlot',W,180,'History and prediction intervals',s);
  $('#sampleText').textContent='On '+name+', we sample '+count+' channels every '+cadence+' minutes. The history contains '+format(96)+' of readings, with patch lengths of '+patches+' steps. The next '+horizon+' readings cover '+format(horizon)+'. Each division marks 24 steps.'
}
choices('#horizon',i=>{horizon=[96,192,336,720][i];windowPlot()});record.onchange=windowPlot;watch('#windowPlot',windowPlot);
choices('#budget',i=>{
  const total=i?10:42;
  const rows=i?[[4,2,4]]:[[10,2,10],[10,0,10]];
  $('#schedule').classList.toggle('capped',!!i);
  $('#schedule').innerHTML='<div class="trainingKey"><span>Reference</span><span>Density head</span><span>Extension</span></div>'+rows.map((r,k)=>'<div class="epochRow">'+r.map((len,j)=>'<div>'+Array.from({length:len},(_,n)=>'<i style="--delay:'+((n+j*3)*25)+'ms;--tint:'+inks[j]+'"></i>').join('')+'</div>').join('')+'</div>').join('')+'<div class="readout"><span>One tile per epoch</span><span>'+total+' trial-epochs</span></div>';
  $('#budgetText').textContent=i?'We use one learning rate. Four epochs for the reference, two for the density head and four for adaptation bring the entire fit to ten epochs.':'The selected model follows a 22-epoch schedule. We try two learning rates for each ten-epoch forecasting stage and fit the density head once for two epochs. Counting every trial brings the total to 42 epochs.'
});
choices('#selection',i=>{
  const delta=i?[.004264,.004484]:[.003240,.004322];
  $('#gains').innerHTML=['Direct','LatentFlow'].map((n,j)=>'<div class="gainRow"><div class="bar">'+n+'<strong>'+(.350452-delta[j]).toFixed(6)+' MSE</strong></div><div class="track"><span style="width:'+([.003240,.004322][j]*20000)+'%"></span><b style="width:'+(i?[20.48,3.24][j]:0)+'%"></b></div><small>Reduction of '+delta[j].toFixed(6)+'</small></div>').join('')+'<div class="legend gainKey"><span>Fitting the blend</span><span>Validation selection</span></div>';
  $('#gainText').textContent=i?'By retaining the reference on selected tasks, we save an additional 0.001024 MSE for Direct and 0.000162 for LatentFlow. Both bars show reductions relative to AVP.':'Using the blend on every task reduces average MSE by 0.003240 for Direct and 0.004322 for LatentFlow. Both bars use the same reference and scale.'
},1);
const studies=[
 [['Width 1',4.52,2.27,6.63],['Width 3',2.20,1.37,2.88],['Width 7',1.59,.72,2.58],['Width 17',.14,-.49,.83],['Static mixture',-.09,-1.36,1.69],['One patch length',2.34,.69,3.61],['No linear bank',1.29,-.96,3.79],['No direct projection',-.44,-1.67,.8]],
 [['One patch length',.75,-.07,2.19],['No linear bank',.04,-.08,.24],['No direct projection',0,-.05,.04],['Early fusion',.02,-.01,.07],['No causal encoder',.03,-.05,.15],['One coordinate',.07,-.16,.28],['No modulation',.01,-.04,.1],['Uniform weights',-.01,-.1,.11],['No reconstruction loss',.03,-.03,.11],['No density loss',.07,-.16,.34],['Frozen blocks',1.14,-.19,3.52],['Update one block',.47,-.13,1.51]]
];
choices('#study',i=>{
  const from=i?-1:-2,to=i?4:7,X=v=>100*(v-from)/(to-from),fmt=v=>(v>0?'+':'')+v.toFixed(2)+'%';
  $('#forest').innerHTML='<div class="axis"><span>'+from+'%</span><span>+'+to+'%</span></div>'+studies[i].map(([title,value,low,high],j)=>
    '<button class="estimate" style="--tint:'+(low>0?cool:violet)+';--delay:'+j*33+'ms"><span>'+title+'</span><span class="range"><i style="left:'+X(0)+'%"></i><b style="left:'+X(low)+'%;width:'+(X(high)-X(low))+'%"></b><em style="left:'+X(value)+'%"></em></span><span>'+fmt(value)+'</span></button>').join('');
  choices('#forest',j=>{
    const [title,value,low,high]=studies[i][j];
    $('#ablationText').textContent=title+' changes paired MSE by '+fmt(value)+' across '+(i?28:8)+' tasks. The interval runs from '+fmt(low)+' to '+fmt(high)+'. '+(low>0?'The full reference has lower error throughout this interval.':'The interval includes zero, so the direction of the difference remains uncertain.')
  })
});
