import { Atmosphere } from "./Atmosphere";
import React, { useEffect, useRef } from "react";
import { Rings } from "./Rings";
import { Details } from "./Details";
import { isPlanet, planetRenderer } from "./planet";

function Globe({ scene, motion, speed, lightweight, paused }) {
  const globe = useRef(null);
  const phase = useRef(0);
  const render = useRef(null);
  useEffect(() => {
    const size = lightweight ? 252 : Math.min(544, Math.max(336, Math.round(innerHeight * .54)));
    render.current = planetRenderer(globe.current, scene, size);
    render.current(phase.current);
    return () => { render.current = null; };
  }, [scene, lightweight]);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let last = 0;
    let frame;
    function tick(time) {
      const elapsed = last ? Math.min(60, time - last) : 0;
      if (!last || !lightweight || elapsed >= 31) {
        phase.current = (phase.current + elapsed * speed / 48000) % 1;
        render.current(phase.current);
        last = time;
      }
      frame = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!paused && motion && !document.hidden && !reduced.matches)
        frame = requestAnimationFrame(tick);
    }
    resume();
    document.addEventListener("visibilitychange", resume);
    reduced.addEventListener("change", resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", resume);
      reduced.removeEventListener("change", resume);
    };
  }, [motion, speed, lightweight, paused]);
  return <canvas className="globe" ref={globe} />;
}

const weather = {
  express: "dust", city: "shower", blossom: "petals", glacier: "snow", ember: "embers", vulcan: "embers",
  fireflies: "lanterns", forest: "lanterns", rain: "codeRain", ocean: "bubbles",
  moonlake: "ripples", signal: "ripples", sand: "dust", sunset: "dust", wave: "gridPulse",
  pearl: "glints", lotus: "petals", obsidian: "glints", topography: "glints",
  dunes: "glints", aurora: "snow", nebula: "glints", eclipse: "embers",
};

function Particles({ kind, lightweight }) {
  const count = lightweight ? 9 : kind === "shower" ? 52 : 26;
  return <div className={"particles " + kind}>
    {Array.from({ length: count }, (_, i) => {
      const duration = .68 + (i * .397 % 1);
      return <i key={i} style={{
        "--duration": duration,
        "--delay": -(i * .613 % 1),
        "--size": .45 + (i * .359 % 1),
        left: (i * 61.803 + 3) % 100 + "%",
        top: (i * 39.157 + 8) % 100 + "%",
      }}>{kind === "codeRain" ? ((i + 1) * 15713).toString(16).toUpperCase() : null}</i>;
    })}
  </div>;
}

function LiveBackdrop({scene,speed,paused,lightweight}){
 const ref=useRef();
 const phase=useRef(0);
 useEffect(()=>{
  const canvas=ref.current, rain=scene==="rain";
  const w=canvas.width=lightweight?864:1536, h=canvas.height=w*5/8;
  const ctx=canvas.getContext("2d");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  // Cache glyph trails in an atlas. Each frame only moves the strips.
  const atlas=document.createElement("canvas");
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
  let frame,last=0;
  function tick(now){
    if(!last||now-last>=(lightweight?31:0)){
      if(last)phase.current+=Math.min(now-last,52)*speed/1000;
      render(phase.current);last=now;
    }
    frame=requestAnimationFrame(tick);
  }
  function resume(){
    cancelAnimationFrame(frame);last=0;
    render(phase.current);
    if(!paused&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(tick);
  }
  resume();
  document.addEventListener("visibilitychange",resume);
  reduced.addEventListener("change",resume);
  return ()=>{cancelAnimationFrame(frame);document.removeEventListener("visibilitychange",resume);reduced.removeEventListener("change",resume)};
 },[scene,paused,lightweight,speed]);
 return <canvas aria-hidden="true" ref={ref} className="liveBackdrop"/>;
}

export const LiveScene = React.memo(function LiveScene({ scene, motion, speed, lightweight, paused }) {
  const kind = weather[scene];
  if(motion&&(scene==="rain"||scene==="dunes"))return <LiveBackdrop {...{scene,speed,paused,lightweight}}/>;
  return <>
    <Atmosphere {...{scene,motion,speed,paused,lightweight}}/>
    {scene === "orbit" && <Rings {...{ motion, speed, lightweight, paused }} />}
    {isPlanet(scene) && <Globe {...{ scene, motion, speed, lightweight, paused }} />}
    {motion && !lightweight && isPlanet(scene) && <div className="moonTrack" aria-hidden="true"><i /></div>}
    {!lightweight && <Details scene={scene} />}
    {motion && kind && !["wave","city","signal"].includes(scene) && <Particles kind={kind} lightweight={lightweight} />}
    {motion && scene === "signal" && <div className="lightBeam" />}
    {motion && scene === "eclipse" && <div className="corona" />}
    {motion && scene === "nebula" && <div className="borealis" />}
  </>;
});