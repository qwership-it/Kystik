import {sky} from "./sky";
import {planetRenderer,isPlanet} from "./planet";

self.onmessage=({data:{id,scene,resolution,live}})=>{
  const image=new OffscreenCanvas(1,1);
  sky(image,scene,resolution,live);
  if(resolution<.5 && isPlanet(scene)){
    const globe=new OffscreenCanvas(1,1);
    planetRenderer(globe,scene,110)(0);
    image.getContext("2d").drawImage(globe,1219,506,722,722);
  }
  const bitmap=image.transferToImageBitmap();
  self.postMessage({id,bitmap},[bitmap]);
};