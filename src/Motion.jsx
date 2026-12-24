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

export const LiveScene = React.memo(function LiveScene({ scene, motion, speed, lightweight, paused }) {
  const kind = weather[scene];
  return <>
    {scene === "orbit" && <Rings {...{ motion, speed, lightweight, paused }} />}
    {isPlanet(scene) && <Globe {...{ scene, motion, speed, lightweight, paused }} />}
    {motion && !lightweight && isPlanet(scene) && <div className="moonTrack" aria-hidden="true"><i /></div>}
    {!lightweight && <Details scene={scene} />}
    {motion && kind && <Particles kind={kind} lightweight={lightweight} />}
    {motion && scene === "signal" && <div className="lightBeam" />}
    {motion && scene === "eclipse" && <div className="corona" />}
    {motion && scene === "nebula" && <div className="borealis" />}
  </>;
});
