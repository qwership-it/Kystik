import React,{useEffect,useRef,useState} from "react";
import {animateScene,scenes} from "./animation";
import {isPlanet} from "./planet";

export function Atmosphere({scene,motion,speed,paused,lightweight}){
 const globe=useRef(),rings=useRef(),sky=useRef(),atmosphere=useRef();
 const [fallback,setFallback]=useState(false);
 const update=useRef();
 const props=useRef();
 props.current={speed,paused,motion};
 const planet=isPlanet(scene),dynamic=motion&&(scene==="rain"||scene==="dunes");
 const weather=motion&&scenes.has(scene);
 const generation=[scene,lightweight,fallback,dynamic,weather].join("/");
 useEffect(()=>{
   const layers={};
   for(const [name,ref] of Object.entries({globe,rings,sky,atmosphere}))if(ref.current)layers[name]=ref.current;
   if(!Object.keys(layers).length)return;
   const opts={scene,lite:lightweight,width:innerWidth,height:innerHeight};
   const reduced=matchMedia("(prefers-reduced-motion: reduce)");
   let worker,url,stop,closed=false;
   const options=()=>({speed:props.current.speed,running:props.current.motion&&!props.current.paused&&!document.hidden&&!reduced.matches});
   function fail(){if(!closed)setFallback(true)}
   if(!fallback&&window.Worker&&window.OffscreenCanvas&&HTMLCanvasElement.prototype.transferControlToOffscreen){
     try{
       url=URL.createObjectURL(new Blob([KYSTIK_SCENE_SOURCE],{type:"text/javascript"}));
       worker=new Worker(url);
       worker.onerror=fail;
       const targets=Object.fromEntries(Object.entries(layers).map(([name,node])=>[name,node.transferControlToOffscreen()]));
       worker.postMessage({...opts,layers:targets,...options()},Object.values(targets));
       update.current=()=>worker.postMessage(options());
     }catch{worker?.terminate();if(url)URL.revokeObjectURL(url);fail();return}
   }else{
     const change=animateScene({...opts,layers});
     stop=()=>change({running:false});
     update.current=()=>change(options());
   }
   const sync=()=>update.current?.();
   sync();
   document.addEventListener("visibilitychange",sync);reduced.addEventListener("change",sync);
   return ()=>{
     closed=true;document.removeEventListener("visibilitychange",sync);reduced.removeEventListener("change",sync);
     if(worker){worker.terminate();URL.revokeObjectURL(url)}
     else stop?.();
     update.current=null;
   };
 },[generation]);
 useEffect(()=>update.current?.(),[speed,paused,motion]);
 return <React.Fragment key={generation}>
   {scene==="orbit"&&<canvas ref={rings} className="orbitDust" aria-hidden="true"/>}
   {planet&&<canvas ref={globe} className="globe" aria-hidden="true"/>}
   {dynamic&&<canvas ref={sky} className="liveBackdrop" aria-hidden="true"/>}
   {weather&&<canvas ref={atmosphere} className="atmosphere" aria-hidden="true"/>}
 </React.Fragment>;
}