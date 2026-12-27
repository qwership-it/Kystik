import {animateScene} from "./animation";
let updateScene;
self.onmessage=({data})=>{
  if(data.layers)updateScene=animateScene(data);
  updateScene(data);
};