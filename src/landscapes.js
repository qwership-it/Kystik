// All geometry is in the same 1920 x 1200 space as the live effects.
export function landscape(scene, { ctx: c, width, height, rand, halo, horizon, circle }) {
  const preview = c.canvas.width < 600;
  const poly = (color,...points) => {
    c.fillStyle=color;
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fill();
  };
  function pine(x,y,h,color) {
    c.fillStyle=color;
    c.fillRect(x-h*.017,y-h,h*.034,h+1);
    const n=preview?7:16;
    for(let i=0;i<n;i++){
      const d=(i+1)/n, z=y-h+d*h*.88;
      const r=h*(.035+.147*d);
      poly(color,x,z-h*.123,x+r*(.66+.48*rand()),z+.04*h,x+.4*r,z,
        x+.75*r,z+.05*h,x,z+.019*h,x-.8*r,z+.064*h,x-.44*r,z,x-r*(.66+.46*rand()),z+.044*h);
    }
  }
  if(scene==="moonlake"){
    horizon(["#02071a","#263974","#9f8cab","#172747"]);
    halo(1395,316,570,[[0,"#c7e9ffe8"],[.3,"#80b7ff61"],[1,"#4256af00"]]);
    for(let i=0;i<(preview?260:1150);i++){
      const x=rand()*width,y=rand()*600;
      circle(x,y,.4+rand()**6*1.6,"#dbe9ff7d");
    }
    const moon=c.createRadialGradient(1351,252,4,1395,316,126);
    moon.addColorStop(0,"#ffffff");moon.addColorStop(1,"#b8d4ff");
    circle(1395,316,126,moon);
    for(let i=0;i<115;i++){
      const a=rand()*6.283,d=rand()**.5*110;
      circle(1395+d*Math.cos(a),316+d*Math.sin(a),1+rand()**3*16,"#526daf21");
    }
    for(let l=0;l<4;l++){
      const outline=[];
      for(let x=0;x<=width;x+=5){
        const y=510+l*66+76*Math.cos(x*.006+l*2.7)+42*Math.cos(x*.014+l*3)+
          14*Math.cos(x*.047)+4*rand()+110*Math.exp(-((x-1400)**2)/135000);
        outline.push(x,Math.min(781,y));
      }
      poly(["#646e9a","#424f7c","#26365d","#142448"][l],0,790,...outline,1920,790);
    }
    const water=c.createLinearGradient(0,782,0,height);
    water.addColorStop(0,"#465e8c"); water.addColorStop(.42,"#203661");water.addColorStop(1,"#061326");
    c.fillStyle=water;c.fillRect(0,782,width,418);
    halo(1395,902,362,[[0,"#adbfff61"],[1,"#0000"]]);
    for(let i=0;i<(preview?350:2000);i++){
      const y=782+rand()*418, dx=y-782, x=rand()<.52?1395+(rand()-.5)*(130+1.12*dx):rand()*width;
      c.fillStyle=Math.abs(x-1395)<92+.14*dx?"#dceaff74":"#809ee644";
      const w=2+rand()**2*(10+dx*.17);
      c.fillRect(x-w*.5,y,w,.6+rand()*1.7);
    }
    // A cabin and the wooded shore, with broken amber reflections.
    for(let side of [-1,1]){
      const total=side<0?660:440;
      for(let d=0;d<total;d+=preview?22:10){
        const x=side<0?d:1920-d;
        const h=(1-d/total)**.76*(100+rand()*365)+26;
        pine(x,802+rand()*12,h,"#0b1930");
        poly("#0a152c70",x-14,810,x+17,810,x,815+h*.58);
      }
    }
    poly("#071324",0,744,648,801,782,827,190,876,0,924);
    poly("#071324",1410,821,1550,793,1720,774,1920,721,1920,914,1720,835);
    const wood="#181828";
    poly(wood,1550,793,1550,738,1616,686,1680,742,1680,793);
    poly("#212038",1680,793,1680,742,1762,730,1762,780);
    poly("#080e1f",1534,749,1616,674,1720,674,1774,737,1675,750,1616,695);
    poly("#90acc8",1534,749,1616,674,1720,674,1618,680);
    c.fillStyle="#10152b";c.fillRect(1695,649,17,51);
    for(const x of [1570,1610,1650,1710,1734]){
      c.fillStyle="#ffe5a0";c.fillRect(x,750,12,17);
      halo(x+5,758,49,[[0,"#ffa633ba"],[1,"#ff760000"]]);
      for(let n=0;n<21;n++){
        c.fillStyle="#ffc36659";c.fillRect(x+(rand()-.5)*38,844+n*6,rand()*22,2);
      }
    }
    for (let i=0;i<12;i++) pine(1850+rand()*96,868,240+rand()*380,"#040e1d");
    return true;
  }
  if(scene==="fireflies"){
    horizon(["#021018","#0c2731","#24665a","#06141b"]);
    halo(1420,572,675,[[0,"#c6da7668"],[.45,"#60c99230"],[1,"#0000"]]);
    for(let l=0;l<3;l++){
      const color=["#12333377","#0926269c","#051921dc"][l];
      for(let j=0;j<20-l*5;j++){
        const x=rand()*width, dx=(rand()-.5)*190,w=13+rand()*(26+l*14);
        if(Math.abs(x-1460)<175&&l===2)continue;
        poly(color,x-w,1060,x+dx-w*.33,0,x+dx+w*.33,0,x+w,1060);
        for(let i=0;i<5;i++){
          const y=140+rand()*418,ox=x+dx*(1-y/1060);
          poly(color,ox,y+44,ox+(rand()-.5)*466,y-185,ox,y-5);
        }
      }
      const floor=725+l*123;
      const coords=[];
      for(let x=0;x<=width;x+=4)coords.push(x,floor+65*Math.sin(x*.006+l)+rand()*13);
      poly(["#0e352e","#09241f","#06191b"][l],0,height,...coords,width,height);
    }
    for(let i=0;i<(preview?260:1350);i++){
      const x=rand()*width,y=919+rand()*335,h=18+rand()**2*170;
      const end=x+rand()*78-39;
      poly(i%2?"#10352b":"#031214",x-2,y,end,y-h,x+2,y);
      if(i%11===0)circle(end,y-h,2+rand()*3,"#80a56a9e");
    }
    // Forking canopy and small clusters of leaves.
    function branch(x,y,len,angle,depth){
      const X=x+Math.cos(angle)*len,Y=y+Math.sin(angle)*len;
      c.lineCap="round";c.lineWidth=1+depth**2*1.85;c.strokeStyle="#041418";
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(X-x)*.6,y+(Y-y)*.34,X,Y);c.stroke();
      if(depth<3)for(let k=0;k<(preview?4:16);k++){
        c.fillStyle=k%3?"#061c1a":"#10372b";
        c.beginPath();c.ellipse(X+(rand()-.5)*95,Y+(rand()-.5)*66,4+rand()*17,3+rand()*6,rand()*3,0,Math.PI*2);c.fill();
      }
      if(depth>0)for(let s of [-1,1])branch(X,Y,len*(.63+rand()*.16),angle+s*(.25+rand()*.57),depth-1);
    }
    branch(-85,1090,410,-1.27,6);branch(1980,980,412,-1.83,6);
    branch(1980,133,345,3.04,5);branch(-20,94,320,.31,5);
    for(let i=0;i<112;i++){
      const x=rand()*width,y=260+rand()*820,r=.7+3.1*rand()**5;
      halo(x,y,r*10,[[0,"#ebff8399"],[1,"#0000"]]);circle(x,y,r,"#fff992");
    }
    return true;
  }
  if(scene==="obsidian"){
    horizon(["#050616","#261546","#69568d","#0a0a19"]);
    halo(1470,573,615,[[0,"#fbd0ffa1"],[.45,"#9960ed88"],[1,"#0000"]]);
    for(let i=0;i<750;i++)circle(rand()*width,rand()*690,.4+rand()**4*1.4,"#e3bafa88");
    for(let i=0;i<44;i++){
      const x=(i*383)%1940,y=805+i*7,w=38+rand()*104;
      const h=(.3+rand()*.7)*(135+585*Math.abs(x-1150)/1160)+ (i===6?275:0);
      const tx=x+(rand()-.5)*h*.71,ty=y-h;
      const g=c.createLinearGradient(tx,ty,x,y);
      g.addColorStop(0,"#d4c3ff");g.addColorStop(.13,"#6956b3");g.addColorStop(.48,"#382668");g.addColorStop(1,"#09091d");
      poly(g,x-w,y,tx,ty,x+w*.17,y+86);
      poly("#120e2c",tx,ty,x+w,y+38,x+w*.17,y+86);
      poly("#ffc6fe6c",x-w,y,tx,ty,x-w*.92,y);
      poly("#88ddff42",tx,ty,x+w*.17,y+86,x+w*.13,y+86);
      poly("#cbadff36",tx,ty,x+w,y+38,tx+w*.26,ty+h*.43);
      poly("#09082188",x-w,y,x+w*.4,y-h*.27,x+w,y+38,x,y+190);
      if(i%4===0)halo(tx,ty,33,[[0,"#ffc6ffab"],[1,"#0000"]]);
    }
    const floor=c.createLinearGradient(0,893,0,1200);
    floor.addColorStop(0,"#111134");floor.addColorStop(1,"#060617");
    c.fillStyle=floor;c.fillRect(0,893,width,307);
    const source=document.createElement("canvas");
    source.width=c.canvas.width;source.height=c.canvas.height;
    source.getContext("2d").drawImage(c.canvas,0,0);
    const step=preview?7:2;
    for(let y=0;y<307;y+=step){
      c.globalAlpha=.76-y*.0019;
      const off=(rand()-.5)*(4+y*.14)+Math.sin(y*.35)*y*.035;
      c.drawImage(source,0,(890-y)*source.height/height,source.width,step*source.height/height,off,893+y,width,step+1);
    }
    c.globalAlpha=1;
    return true;
  }
  return false;
}
