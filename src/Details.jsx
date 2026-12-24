import React from "react";
import "./details.css";

function Jelly({ index }) {
  const gradient = "bell" + index;
  return <svg className={"jelly jelly"+index} viewBox="0 0 170 260" aria-hidden="true">
    <defs>
      <radialGradient id={gradient} cx=".55" cy=".87" r=".82">
        <stop stopColor="#92ffe4" stopOpacity=".08"/>
        <stop offset=".65" stopColor="#8edfff" stopOpacity=".48"/>
        <stop offset="1" stopColor="#cdfff3" stopOpacity=".92"/>
      </radialGradient>
    </defs>
    {[0,1,2].map(n => <g className={"tendrils arm"+n} key={n}>
      {Array.from({length:6},(_,i) => {
        const x=34+i*17+n*6;
        return <path key={i} d={"M"+x+" 76 q-18 17 2 38 t1 37 t-7 32 t"+(i%2?-6:6)+" "+(18+n*13)}
          fill="none" stroke={n===1?"#c5f9ff":"#6ff6eb"} strokeOpacity={.13+i*.076}
          strokeLinecap="round" strokeWidth={n===1?2.3:.85}/>;
      })}
    </g>)}
    <g className="jellyBell">
      <path d="M17 85 C24 -6 146 -6 153 85 Q147 99 134 88 Q120 100 105 85 Q86 98 67 85 Q52 99 38 87 Q23 99 17 85Z"
        fill={"url(#"+gradient+")"} stroke="#bffff4" strokeWidth="1.5" />
      {Array.from({length:9},(_,i)=><path key={i}
        d={"M85 17 Q"+(20+16*i)+" 18 "+(20+16*i)+" 86"} fill="none" stroke="#dcfff987" />)}
      {Array.from({length:40},(_,i)=><circle key={i} cx={38+(i*29%95)} cy={49+(i*17%34)}
        r={.5+i%3*.55} fill="#e1fffaba"/>)}
      <ellipse cx="85" cy="82" rx="66" ry="9" stroke="#adfcec" fill="#64d8f250"/>
    </g>
  </svg>;
}

const flockScenes=["blossom","sand","glacier","sunset","signal","moonlake","forest"];
export const Details = React.memo(function Details({scene}) {
  if(scene==="fireflies")return <>
    <div className="mistBank"/>
    {[0,1,2,3,4,5].map(i=><div key={i} className="woodLamp" style={{
      left:[12,23,29,71,81,91][i]+"%",top:[31,44,26,34,25,48][i]+"%",
      "--lag":(-i*1.41)+"s","--lamp":(i%3)*.28+.57
    }}><i/></div>)}
  </>;
  if(scene==="obsidian")return <>
    <div className="prismBeach"/>
    {Array.from({length:10},(_,i)=><div key={i} className="prism" style={{
      left:(i*17.71+6)%94+"%",top:13+(i*29.31)%40+"%",
      "--lag":-i*1.7+"s","--size":.24+(i*7%11)*.091
    }}><i/></div>)}
  </>;
  if (scene==="ocean") return <div aria-hidden="true">
    <div className="sunShafts"/>{[1,2,3].map(i=><Jelly key={i} index={i}/>)}
  </div>;
  if (scene==="express") return <>
    <div className="haze"/>
    <div aria-hidden="true" className="expressTrain">
      {Array.from({length:6},(_,i)=><i key={i}/>)}
    </div>
    <div className="trainGlow"/>
  </>;
  if (scene==="city") return <><div className="airTraffic"/><div className="cityWater"/></>;
  if (flockScenes.includes(scene)) return <>
    <div className="haze"/>
    <div className="flock" aria-hidden="true">{Array.from({length:7},(_,i)=>
      <i key={i} style={{left:i*11+"%",top:(i%2 ? 19 : 6)+Math.abs(i-3)*14+"%","--i":i}}/>)}</div>
    {scene==="moonlake" && <>
      <div className="glitterPath"/><div className="mistBank"/>
      <div className="cabinLight"/><div className="cabinWater"/>
      <div className="lakeBoat"><i/><b/></div>
    </>}
  </>;
  if (scene==="topography") return <div className="radarSweep"/>;
  if (scene==="aurora") return <div className="polarCurtain"/>;
  if (scene==="terra"||scene==="orbit"||scene==="titania"||scene==="vulcan")
    return <><div className="planetRim"/><div className="stellarMist"/></>;
  if (scene==="wave") return <div className="sunPulse"/>;
  if (scene==="nebula"||scene==="eclipse") return <div className="stellarMist"/>;
  return null;
});
