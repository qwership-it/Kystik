import React,{useEffect,useRef} from "react";

// Author effects in the same 1920 × 1200 coordinates as the landscape.
// No full-resolution pixel readbacks. Small reusable light textures are made once.
const {sin,cos,PI}=Math;
const scenes=new Set(["wave","signal","eclipse","aurora","city","express","moonlake","ocean","sunset","sand","nebula","glacier"]);
function lightTexture(color){
  const c=document.createElement("canvas");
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
    const strip=document.createElement("canvas");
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
export function Atmosphere({scene,motion,speed,paused,lightweight}){
 const ref=useRef(),elapsed=useRef(0),paint=useRef(),enabled=motion&&scenes.has(scene);
 useEffect(()=>{
   if(!enabled)return;
   const node=ref.current,ctx=node.getContext("2d");
   const scale=lightweight ? .4 : Math.min(.85,Math.max(.55,innerWidth/1920));
   node.width=Math.round(1920*scale);node.height=Math.round(1200*scale);
   ctx.scale(node.width/1920,node.height/1200);
   ctx.globalCompositeOperation="lighter";
   paint.current=makePainter(ctx,scene,lightweight);
   paint.current(elapsed.current);
   return ()=>{paint.current=null};
 },[enabled,scene,lightweight]);
 useEffect(()=>{
   if(!enabled||paused)return;
   const node=ref.current,ctx=node.getContext("2d");
   const reduced=matchMedia("(prefers-reduced-motion: reduce)");
   let last=0,id;
   function tick(now){
     const dt=now-last;
     if(!last||dt>=(lightweight?32:15)){
       if(last)elapsed.current+=Math.min(60,dt)*speed/1000;
       ctx.clearRect(0,0,1920,1200);
       paint.current(elapsed.current);last=now;
     }
     id=requestAnimationFrame(tick);
   }
   function sync(){
     cancelAnimationFrame(id);last=0;
     if(!document.hidden&&!reduced.matches)id=requestAnimationFrame(tick);
   }
   sync();
   document.addEventListener("visibilitychange",sync);reduced.addEventListener("change",sync);
   return ()=>{cancelAnimationFrame(id);document.removeEventListener("visibilitychange",sync);reduced.removeEventListener("change",sync)};
 },[enabled,paused,speed,lightweight,scene]);
 return enabled?<canvas ref={ref} aria-hidden="true" className="atmosphere"/>:null;
}