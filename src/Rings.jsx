import React, { useEffect, useRef } from "react";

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
  const flare = document.createElement('canvas');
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

export function Rings({ motion, speed, lightweight, paused }) {
  const canvas = useRef(null);
  const phase = useRef(0);
  const paint = useRef(null);
  useEffect(() => {
    paint.current = ringField(canvas.current,lightweight);
    paint.current(phase.current);
  },[lightweight]);
  useEffect(() => {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let frame, last;
    function tick(now) {
      const dt=now-last;
      if (!last || !lightweight || dt>=31) {
        if(last)phase.current+=Math.min(dt,65)*.001*speed;
        paint.current(phase.current);
        last=now;
      }
      frame=requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      last=0;
      if(motion && !paused && !document.hidden && !reduced.matches)
        frame=requestAnimationFrame(tick);
    }
    resume();
    document.addEventListener("visibilitychange",resume);
    reduced.addEventListener("change",resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange",resume);
      reduced.removeEventListener("change",resume);
    };
  },[motion, speed, lightweight, paused]);
  return <canvas aria-hidden="true" ref={canvas} className="orbitDust"/>;
}
