// A parametric drawing of four temporal views. The geometry is schematic.
function flowScene(canvas) {
  const ctx=canvas.getContext('2d'), layer=document.createElement('canvas'), g=layer.getContext('2d');
  const {sin,cos,exp,PI}=Math, colors=['255,174,78','72,207,222','149,116,255','255,103,91'];
  let yaw=0,pitch=0,width,height,scale,seed=81;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const gauss=x=>exp(-x*x);
  function pos(q,u,v,r=0){
    const t=u*6.283, a=.35+q*.85, f=gauss((u-.54)/.32);
    // A long ribbon with a twisting cross-section and a changing vertical envelope.
    const twist=t*1.48+a+sin(t*1.74+a)*.7;
    let x=(u-.54)*1110+v*44*sin(t+a);
    let y=(q-1.5)*68*(.45+f*.75)+
      [ -124*gauss((u-.445)/.142)+180*gauss((u-.724)/.17)-28*gauss((u-.95)/.21),
         95*gauss((u-.335)/.14)-102*gauss((u-.589)/.135)+117*gauss((u-.805)/.14),
        -88*gauss((u-.34)/.135)+137*gauss((u-.56)/.14)-160*gauss((u-.83)/.147),
         80*gauss((u-.46)/.135)-59*gauss((u-.73)/.14)-125*gauss((u-.97)/.12)][q]
      +18*sin(t*2.43+q*.8)+58*gauss((u-.09)/.22);
    const broad=60+27*cos(t*2.19+q);
    y+=v*broad*cos(twist)+v*v*34*sin(t*2.5+a)+r;
    let z=92*sin(t*1.52+a)+v*99*sin(twist)+v*v*36*cos(t*2+a);
    let xx=x*cos(yaw)-z*sin(yaw),zz=x*sin(yaw)+z*cos(yaw);
    const yy=y*cos(pitch)-zz*sin(pitch);
    zz=zz*cos(pitch)+y*sin(pitch);
    const k=1500/(1500-zz);
    return [535+xx*k,354+yy*k,k];
  }
  function halo(c,x,y,size,color,alpha) {
    const grad=c.createRadialGradient(x,y,0,x,y,size);
    grad.addColorStop(0,'rgba('+color+','+alpha+')');grad.addColorStop(.22,'rgba('+color+','+(alpha*.42)+')');grad.addColorStop(1,'rgba('+color+',0)');
    c.fillStyle=grad;c.fillRect(x-size,y-size,size*2,size*2);
  }
  function paint(quick=false){
    seed=81;g.setTransform(scale,0,0,scale,0,0);
    g.clearRect(0,0,1000,720);g.globalCompositeOperation='lighter';
    halo(g,553,346,405,'161,65,14',.16);
    for(let i=0;i<2600;i++){
      let x=rand()*1020,y=rand()*672+12,S=rand()**5*1.55+.35;
      g.fillStyle='rgba(255,176,93,'+(.08+rand()*.5)*gauss((y-360)/249)+')';
      g.fillRect(x,y,S,S);
    }
    for (let q of [3,2,0,1]) {
      let col=colors[q];
      for(let j=0;j<=55;j++){
        const [x,y]=pos(q,j/55,.05);
        halo(g,x,y,92,col,.015);
      }
      for(let j=0;j<=(quick?26:62);j++){
        let v=j/(quick?26:62)*2-1;
        g.beginPath();
        for(let i=0;i<=200;i++){
          const [x,y]=pos(q,i/200,v);
          g.lineTo(x,y);
        }
        g.lineWidth=(j%13===0?.96:.52);g.strokeStyle='rgba('+col+','+((j%13===0?.46:.13)+rand()*.1)+')';g.stroke();
      }
      const n=quick?84:204;
      for(let j=0;j<=n;j++){
        for(let i=0;i<41;i++){
          let u=(j+.5*(i%2))/n,v=(i/40)*2-1;
          let [x,y,k]=pos(q,u,v);
          const s=(.8+rand()*.8)*k,lum=(.16+.74*rand())*(.8+.2*cos(i*.33+u*12));
          g.fillStyle='rgba('+col+','+lum+')';g.fillRect(x,y,s,s);
        }
      }
      if(!quick)for(let i=0;i<6100;i++){
        let u=rand(),v=(rand()-.5)*2.3;
        let [x,y,k]=pos(q,u,v,(rand()-.5)*rand()**2*135);
        x+=(rand()-.5)*22;
        const s=(.42+rand()**3*1.7)*k;
        g.fillStyle='rgba('+col+','+(.1+rand()**1.8*.68)+')';g.fillRect(x,y,s,s);
        if(s>1.95)halo(g,x,y,6,col,.21);
      }
      for(let v of [-.98,.18,.94]){
        g.beginPath();
        for(let j=0;j<=300;j++){let [x,y]=pos(q,j/300,v);g.lineTo(x,y)}
        for(let [w,b] of [[10,.025],[4,.075],[1.2,.64]]){g.lineWidth=w;g.strokeStyle='rgba('+col+','+b+')';g.stroke()}
      }
    }
    g.globalCompositeOperation='source-over';
  }
  function frame(t){
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
    ctx.drawImage(layer,0,0);ctx.setTransform(scale,0,0,scale,0,0);
    ctx.globalCompositeOperation='lighter';
    // Trace a slice across each curved surface and illuminate the history behind it.
    for(let q=0;q<4;q++){
      let u=(t*.105+.28+q*.065)%1;
      for(let strip=0;strip<10;strip++){
        let age=strip/10, at=u-.1*age;
        if(at<0)continue;
        ctx.beginPath();
        for(let n=0;n<=42;n++){
          const [x,y]=pos(q,at,n/21-1);
          ctx.lineTo(x,y);
        }
        ctx.lineWidth=strip===0?2.2:8;
        ctx.strokeStyle='rgba('+colors[q]+','+(strip===0?.95:.13*(1-age))+')';ctx.stroke();
      }
      // A moving crest follows each of the actual surface curves.
      for(let v of [-1,.18,1]){
        for(let j=0;j<22;j++){
          const tail=u-j*.006;
          if(tail<=0)break;
          const [x0,y0]=pos(q,tail,v),[x1,y1]=pos(q,Math.max(0,tail-.006),v);
          ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);
          ctx.lineWidth=2.4;ctx.strokeStyle='rgba(255,240,212,'+(.92*(1-j/22)**2)+')';ctx.stroke()
        }
        let [x,y]=pos(q,u,v);halo(ctx,x,y,23,colors[q],.95);
        ctx.fillStyle='#fff5df';ctx.beginPath();ctx.arc(x,y,3.3,0,PI*2);ctx.fill()
      }
    }
    for(let j=0;j<175;j++){
      const q=j%4,v=sin(j*103)*.99,u=(j*.61803+t*(.033+(j%7)*.003))%1;
      let [x,y,k]=pos(q,u,v);
      const lum=.6+.39*sin(16*u+v*3);
      if(j%5===0)halo(ctx,x,y,13,colors[q],lum*.55);
      ctx.fillStyle='rgba(255,241,219,'+lum+')';ctx.beginPath();ctx.arc(x,y,k*(j%5?1.15:2.2),0,PI*2);ctx.fill();
    }
    ctx.globalCompositeOperation='source-over';
    if(Math.abs(yaw)<.38&&Math.abs(pitch)<.26){
      ctx.globalAlpha=Math.min(1,(.38-Math.abs(yaw))*8,(.26-Math.abs(pitch))*12);
      for(let [q,u,v,dx,dy,label] of [[0,.353,.88,-45,-48,'Z₁'],[1,.59,-.91,42,-67,'Z₂'],[2,.812,.82,-38,-69,'Z₃'],[3,.49,.09,48,65,'Z₄']]){
        let [x,y]=pos(q,u,v);
        halo(ctx,x,y,18,colors[q],.85);ctx.fillStyle='#fff5cc';ctx.beginPath();ctx.arc(x,y,3.4,0,PI*2);ctx.fill();
        ctx.strokeStyle='#ffdcab99';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,7.2,0,PI*2);ctx.stroke();
        ctx.beginPath();ctx.moveTo(x,y+Math.sign(dy)*8);ctx.lineTo(x,y+dy*.62);ctx.lineTo(x+dx*.6,y+dy);ctx.lineTo(x+dx,y+dy);ctx.stroke();
        ctx.textAlign='center';ctx.font='italic 24px Georgia, serif';ctx.fillStyle=['#ffce8f','#92edf2','#c4b3ff','#ffada3'][q];ctx.fillText(label,x+dx+Math.sign(dx)*22,y+dy+6);
      }ctx.globalAlpha=1;
    }
  }
  function resize(){
    const nextWidth=Math.max(1,Math.min(2200,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio||1))));
    if(nextWidth===width)return;
    width=canvas.width=layer.width=nextWidth;
    height=canvas.height=layer.height=Math.round(width*.72);scale=width/1000;paint();
  }
  return {resize,frame,rotate:(a,b,quick)=>{yaw=a;pitch=b;paint(quick)}};
}
