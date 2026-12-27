import {sky} from "./sky";
import {isPlanet,planetRenderer} from "./planet";

let thread,sequence=0,active,disabled=false;
const queue=[];
function fallback({scene,resolution,live,accept}){
  const image=document.createElement("canvas");
  sky(image,scene,resolution,live);
  if(resolution<.5 && isPlanet(scene)){
    const globe=document.createElement("canvas");
    planetRenderer(globe,scene,110)(0);
    image.getContext("2d").drawImage(globe,1219,506,722,722);
  }
  accept(image);
}
function dispatch(){
  if(active||!queue.length)return;
  const job=active=queue.shift();
  const {id,scene,resolution,live}=job;
  const fail=()=>{
    thread?.terminate();thread=null;disabled=true;
    if(!job.cancelled)fallback(job);
    active=null;
    requestAnimationFrame(dispatch);
  };
  if(disabled||!window.OffscreenCanvas||!window.Worker){fail();return}
  try{
    if(!thread){
      const url=URL.createObjectURL(new Blob([KYSTIK_SKY_SOURCE],{type:"text/javascript"}));
      try{thread=new Worker(url)}finally{URL.revokeObjectURL(url)}
    }
    thread.onerror=fail;
    thread.onmessage=({data})=>{
      if(!job.cancelled)job.accept(data.bitmap);
      else data.bitmap.close();
      active=null;
      thread.onmessage=thread.onerror=null;
      dispatch();
    };
    thread.postMessage({id,scene,resolution,live});
  }catch{fail()}
}
export function paintSky(scene,resolution,live,accept){
  const job={id:++sequence,scene,resolution,live,accept};
  if(resolution<.5)queue.push(job);else queue.unshift(job);
  dispatch();
  return ()=>{
    job.cancelled=true;
    const i=queue.indexOf(job);
    if(i>=0)queue.splice(i,1);
  };
}