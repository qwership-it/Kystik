import {planetRenderer} from "./planet";
const surface=()=>typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(1,1):document.createElement("canvas");
// Coordinates match the 361 px globe and the 0.131 projection in sky.js.
// The globe layer covers the far side; the front is exposed by its ring mask.
export function ringField(canvas, lite, preview=false) {
  const size = preview ? 384 : lite ? 864 : 1440;
  canvas.width = size;
  canvas.height = size * 7 / 48;
  const ctx = canvas.getContext("2d");
  ctx.scale(size / 1728, size / 1728);
  ctx.translate(864,126);
  let seed = 997;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const bands = [[478,512],[518,593],[600,620],[625,654],[688,716],[726,785],[797,848]];
  const grains = Array.from({length:lite ? 245 : 1030},(_,i) => {
    const [a,b] = bands[i % bands.length];
    const radius = a + rand() * (b-a);
    const ice = i % 19 === 0;
    return {
      radius, phase: rand()*Math.PI*2,
      omega: .32 * (550 / radius) ** 1.5,
      size: ice ? 2 + rand()*2.6 : .52 + 1.4*rand()**3,
      alpha:.24+rand()*.7, depth:(rand()-.5)*(ice?6:1.9),
      ice, trail:rand()**3 * (ice ? 9 : 38)
    };
  });
  const flare = surface();
  flare.width=flare.height=40;
  const lamp=flare.getContext('2d');
  const g=lamp.createRadialGradient(20,20,0,20,20,20);
  g.addColorStop(0,"#ffffff");g.addColorStop(.14,"#dbefffaa");
  g.addColorStop(.36,"#91ceff54");g.addColorStop(1,"#69aeff00");
  lamp.fillStyle=g;lamp.fillRect(0,0,40,40);
  const streams = [497,552,608,646,703,764,825].map((r,i) => ({
    r, speed:.32*(550/r)**1.5, angle:i*.94+.38
  }));
  function streak(r, angle, width, length, color) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    ctx.ellipse(0,0,r,r*.131,0,angle-length,angle);
    ctx.stroke();
  }
  return t => {
    ctx.clearRect(-864,-126,1728,252);
    // Bright clumps travel along the ellipse and disappear behind the globe.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-864,-126,1728,252);
    ctx.moveTo(-361,0);ctx.arc(0,0,361,Math.PI,2*Math.PI);
    ctx.closePath();
    ctx.clip("evenodd");
    ctx.lineCap="round";
    for(const {r,speed,angle} of streams) {
      const a=angle+t*speed;
      const x=r*Math.cos(a), y=.131*r*Math.sin(a);
      ctx.globalAlpha=.88;
      streak(r,a,6,.29,"#8acfff38");
      streak(r,a,3,.18,"#abd7ff7c");
      streak(r,a,1.8,.078,"#ebf7ffec");
      const radius=preview?36:21;
      ctx.drawImage(flare,x-radius,y-radius,radius*2,radius*2);
      ctx.fillStyle="#eff8ff";
      ctx.beginPath();ctx.arc(x,y,2.1,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle="#d6e7ff";
    for (const p of grains) {
      const angle=p.phase+t*p.omega;
      const cos=Math.cos(angle), sin=Math.sin(angle);
      const x=p.radius*cos, y=p.radius*.131*sin+p.depth;
      if (y<0 && x*x+y*y<361*361) continue;
      const r=p.size;
      const light=.77-.22*cos;
      ctx.globalAlpha=p.alpha*light;
      const length=1.2+Math.abs(sin)*p.trail;
      ctx.fillRect(x-length/2,y,length,r*.67);
      if (p.ice) {
        const f=(Math.cos(angle*11+3*p.phase)*.5+.5)**8;
        ctx.globalAlpha=.55+.45*f;
        ctx.drawImage(flare,x-11-r*f*2,y-11-r*f*2,22+r*f*4,22+r*f*4);
        ctx.fillStyle="#293a57";
        ctx.fillRect(x-r,y-r*.38,r*2,r*1.3);
        ctx.fillStyle="#d6e7ff";
        ctx.fillRect(x-r,y-r*.67,r*1.65,r*.82);
      }
    }
  };
}


// Author effects in the same 1920 × 1200 coordinates as the landscape.
// No full-resolution pixel readbacks. Small reusable light textures are made once.
const {sin,cos,PI}=Math;
export const scenes=new Set(["wave","signal","eclipse","aurora","city","express","moonlake","ocean","sunset","sand","nebula","glacier"]);
function lightTexture(color){
  const c=surface();
  c.width=c.height=96;
  const g=c.getContext("2d"),fill=g.createRadialGradient(48,48,0,48,48,48);
  fill.addColorStop(0,"#fff");fill.addColorStop(.09,color+"dd");
  fill.addColorStop(.34,color+"52");fill.addColorStop(1,color+"00");
  g.fillStyle=fill;g.fillRect(0,0,96,96);
  return c;
}
function makePainter(ctx,scene,lite){
  let seed=127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const gold=lightTexture("#ffb365"),blue=lightTexture("#6ad5ff"),pink=lightTexture("#ed82ff");
  const lights=[gold,blue,pink];
  function glow(tex,x,y,w,h,alpha){
    ctx.globalAlpha=Math.min(1,Math.max(0,alpha));
    ctx.drawImage(tex,x-w,y-h,w*2,h*2);
  }
  const points=Array.from({length:lite?75:210},()=>({
    x:random()*1920,y:random(),v:.25+random()*.72,p:random()*PI*2,r:random()
  }));
  function shimmer(t,x,y,width,depth,tex){
    for(const a of points){
      const phase=t*(1.4+a.v)+a.p;
      const spread=width*(.12+a.y);
      const center=x+(a.x/960-1)*spread+sin(phase)*18;
      const lineY=y+depth*a.y+sin(phase*1.35)*3;
      glow(tex,center,lineY,(8+a.r*44)*(.55+a.y),1.5+a.r*2,(.32+sin(phase)*.24)*(1-a.y*.8));
    }
  }
  if(scene==="wave")return t=>{
    const distance=(t*.42)%1;
    for(let i=0;i<17;i++){
      const depth=(i+distance)/17, y=830+370*depth**3;
      ctx.globalAlpha=sin(PI*depth)*.65;
      ctx.fillStyle="#ff83ee";ctx.fillRect(0,y,1920,1.3+depth*2);
      ctx.globalAlpha*=.25;ctx.fillRect(0,y-3,1920,8);
    }
    glow(pink,1420,830,670,44,.68+.13*sin(t*.71));
    glow(gold,1420,485,281,163,.22+.11*sin(t*.6));
    for(let i=0;i<35;i++){
      const a=points[i];
      glow(pink,a.x,50+a.y*335,5,5,.44+.38*sin(a.v*t*2+a.p));
    }
  };
  if(scene==="aurora"||scene==="glacier"){
    const strip=surface();
    strip.width=16;strip.height=256;
    const pen=strip.getContext("2d");
    for(let n=0;n<2;n++){
      const gradient=pen.createLinearGradient(0,0,0,256);
      gradient.addColorStop(0,"#4b7aff00");
      gradient.addColorStop(.42,n?"#9954fa28":"#2596ff20");
      gradient.addColorStop(.81,n?"#6a8fff75":"#50fabd83");
      gradient.addColorStop(.92,n?"#d394ffac":"#a1ffe7ad");
      gradient.addColorStop(1,"#63efaf00");
      pen.fillStyle=gradient;pen.fillRect(n*8,0,8,256);
    }
    return t=>{
      const step=lite?12:5;
      for(let j=1;j>=0;j--){
        for(let x=0;x<1920;x+=step){
          const u=x*.005+j*2+t*.23;
          const fold=sin(u*2.7-t*.59+sin(u*.9)*1.6);
          const base=(scene==="glacier"?350:475)+sin(u)*93+cos(u*1.75+t*.12)*47+fold*38-j*83;
          const length=310+75*cos(u*1.6-t*.17)+65*fold+13*sin(x*.31+t);
          ctx.globalAlpha=(scene==="glacier" ? .42 : .74)*(.62+.23*cos(u*4-t*.15)+.15*sin(x*.6+t*.47));
          ctx.drawImage(strip,2+j*8,0,4,256,x,base-length,step,length);
        }
      }
    };
  }
  if(scene==="eclipse")return t=>{
    ctx.save();ctx.translate(1450,644);
    ctx.strokeStyle="#ff9046";ctx.lineWidth=1.6;
    for(const a of points){
      const theta=a.p+t*(.012+a.v*.008);
      const x=cos(theta),y=sin(theta);
      const pulse=.5+.5*sin(a.p*4+t*a.v);
      const reach=312+65*a.r*pulse;
      ctx.globalAlpha=.12+.36*pulse;
      ctx.beginPath();ctx.moveTo(304*x,304*y);
      ctx.quadraticCurveTo(reach*x-10*y,reach*y+10*x,310*x-20*y,310*y+20*x);ctx.stroke();
    }
    const a=-.86+.25*sin(t*.27);
    glow(gold,304*cos(a),304*sin(a),152,152,.68+.22*sin(t*1.1));
    glow(gold,304*cos(a),304*sin(a),350,8,.6);
    ctx.restore();
  };
  if(scene==="city"||scene==="express")return t=>{
    // Reflect nearby towers and vehicle lights in the river.
    for(const a of points){
      const column=Math.floor(a.x/125),x=column*125+60+35*sin(column*3.1);
      const phase=t*a.v*2+a.p;
      glow(lights[column%3],x+(a.r-.5)*95+14*cos(phase),982+a.y*202+2*sin(phase),16+55*a.y,2+a.v*3,(.43+.32*sin(phase))*(1-.83*a.y));
    }
    if(scene==="city"){
      ctx.strokeStyle="#c7e9ff";ctx.lineWidth=1;
      for(const a of points){
        const y=((a.y*1420+t*(410+570*a.v))%1420)-120;
        const x=(a.x+210-y*.18)%2020-50;
        ctx.globalAlpha=.06+.35*a.r;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7*a.v,y+39*a.v);ctx.stroke();
      }
    }
  };
  if(scene==="signal")return t=>{
    const flash=Math.pow(.5+.5*cos(t*PI/6),7);
    glow(gold,1510,501,220,205,.36+.62*flash);
    glow(gold,1510,501,575,12,.12+.66*flash);
    shimmer(t,1510,855,133,109,gold);
  };
  if(scene==="moonlake")return t=>shimmer(t,1405,800,208,372,blue);
  if(scene==="ocean")return t=>{
    ctx.strokeStyle="#a5fffc";ctx.lineWidth=2;
    for(let i=0;i<14;i++){
      const x=90+i*139+48*sin(t*.54+i);
      ctx.globalAlpha=.055+.035*cos(t*.81+i);
      ctx.beginPath();ctx.moveTo(x,0);
      ctx.bezierCurveTo(x+45,150,x-82,270,x-130+95*cos(t*.65+i),480);ctx.stroke();
    }
    for(const a of points){
      const y=(a.y*1300+1300-t*(11+a.v*18)%1300)%1300-50;
      glow(blue,a.x+27*sin(t*a.v+a.p),y,3+a.v*6,3+a.v*6,.32+.24*sin(t+a.p));
    }
  };
  if(scene==="nebula")return t=>{
    for(const a of points){
      const pulse=Math.pow(.5+.5*sin(t*a.v+a.p),5),y=95+a.y*1010;
      const x=a.x+sin(t*.19+a.p)*10;
      const tex=a.r>.5?blue:pink;
      glow(tex,x,y,4+10*a.r,4+10*a.r,.17+pulse*.77);
      if(a.r>.86){glow(tex,x,y,39,2,pulse*.68);glow(tex,x,y,2,24,pulse*.68)}
    }
  };
  return t=>{
    const sand=scene==="sand";
    for(const a of points){
      const x=(a.x+t*(8+a.v*13))%2200-160;
      const y=275+a.y*401+14*cos(t*.3+a.p);
      glow(gold,x,y,75+135*a.v,3+9*a.r,.04+.048*sin(a.p+t*.27));
    }
    glow(gold,sand?1420:1480,sand?454:667,448,33,.22+.09*cos(t*.47));
  };
}

function backdrop(canvas,scene,lightweight){
  const rain=scene==="rain";
  const w=canvas.width=lightweight?864:1536, h=canvas.height=w*5/8;
  const ctx=canvas.getContext("2d");

  // Cache glyph trails in an atlas. Each frame only moves the strips.
  const atlas=surface();
  atlas.width=24*32;atlas.height=620;
  if(rain){
    const pen=atlas.getContext("2d");
    pen.font="16px monospace";pen.textAlign="center";
    for(let i=0;i<32;i++)for(let j=0;j<30;j++){
      pen.globalAlpha=Math.pow((j+1)/30,1.8);
      pen.fillStyle=j===29?"#defff2":j>=27?"#7afbb7":"#43d99f";
      pen.fillText(String.fromCharCode((j+i)%3?0xff66+Math.floor(Math.random()*52):48+Math.floor(Math.random()*10)),12+i*24,20*j+19);
    }
  }
  const strips=Array.from({length:lightweight?78:142},(_,i)=>({
    x:(i*1186.63)%1920,start:i*373.774%1920,rate:57+(i*71.37)%144,depth:.58+(i*7.37)%0.42
  }));
  function render(t){
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.scale(w/1920,h/1200);
    if(rain){
      for(const [i,s] of strips.entries()){
        const end=(s.start+t*s.rate)%1920;
        ctx.globalAlpha=s.depth**1.5*.98;
        ctx.drawImage(atlas,24*((i+Math.floor(t*1.25+i*.47))%32),0,24,620,s.x,end-620*s.depth,24*s.depth,620*s.depth);
      }
    }else{
      const layers=lightweight?44:86;
      for(let i=0;i<layers;i++){
        const d=i/layers, phase=d*3+t*.21;
        const y=610+460*d+Math.cos(phase)*80;
        ctx.beginPath();
        ctx.moveTo(-50,y+125*Math.sin(phase));
        ctx.bezierCurveTo(470,y+490*Math.cos(phase),490,y-680+190*Math.sin(phase),930,y-250+300*Math.sin(phase));
        ctx.bezierCurveTo(1400,y+420*Math.cos(phase),1370,y+420*Math.sin(phase),2000,y-180+160*Math.cos(phase));
        ctx.strokeStyle=i%8?"#be9eff":"#ededff";
        ctx.globalAlpha=.09+.43*Math.sin(d*14-t*.44)**8;
        ctx.lineWidth=i%8?1.1:1.55;ctx.stroke();
      }
    }
    ctx.restore();
  }

  return render;
}
export function animateScene({scene,lite,width,height,layers}){
  const draw=[];
  if(layers.rings)draw.push(ringField(layers.rings,lite));
  if(layers.globe){
    const render=planetRenderer(layers.globe,scene,lite?252:Math.min(508,Math.max(336,Math.round(height*.52))));
    draw.push(t=>render((t/48)%1));
  }
  if(layers.sky)draw.push(backdrop(layers.sky,scene,lite));
  if(layers.atmosphere){
    const node=layers.atmosphere,ctx=node.getContext("2d");
    const scale=lite ? .4 : Math.min(.8,Math.max(.5,width/1920));
    node.width=Math.round(1920*scale);node.height=Math.round(1200*scale);
    ctx.scale(node.width/1920,node.height/1200);
    ctx.globalCompositeOperation="lighter";
    const paint=makePainter(ctx,scene,lite);
    draw.push(t=>{ctx.clearRect(0,0,1920,1200);paint(t)});
  }
  let last=0,time=0,frame,speed=1;
  function paint(){for(const render of draw)render(time)}
  function tick(now){
    const dt=now-last;
    if(!last||dt>=(lite?30:12)){
      if(last)time+=Math.min(dt,65)*speed/1000;
      paint();last=now;
    }
    frame=requestAnimationFrame(tick);
  }
  paint();
  return opts=>{
    speed=opts.speed;
    cancelAnimationFrame(frame);
    last=0;
    if(opts.running)frame=requestAnimationFrame(tick);
  };
}
