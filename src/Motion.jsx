import React from "react";
import { Atmosphere } from "./Atmosphere";
import { Details } from "./Details";
import { isPlanet } from "./planet";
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

export const LiveScene = React.memo(function LiveScene({ scene, motion, speed, lightweight, paused }) {
  const kind = weather[scene];
  if(motion&&(scene==="rain"||scene==="dunes"))return <Atmosphere {...{scene,motion,speed,paused,lightweight}}/>;
  return <>
    <Atmosphere {...{scene,motion,speed,paused,lightweight}}/>
    {motion && !lightweight && isPlanet(scene) && <div className="moonTrack" aria-hidden="true"><i /></div>}
    {!lightweight && <Details scene={scene} />}
    {motion && kind && !["wave","city","signal"].includes(scene) && <Particles kind={kind} lightweight={lightweight} />}
    {motion && scene === "signal" && <div className="lightBeam" />}
    {motion && scene === "eclipse" && <div className="corona" />}
    {motion && scene === "nebula" && <div className="borealis" />}
  </>;
});