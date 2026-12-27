import { landscape } from "./landscapes";
export function drawMoreScenes(scene, { ctx, width, height, rand, halo, horizon, circle, live }) {
  if (scene === "city" || scene === "express") {
    const dusk = scene === "express";
    horizon(dusk ? ["#140f33","#553c79","#e37782","#35264a"] : ["#080b1b", "#1a1e40", "#4b3551", "#0d1226"]);
    if (dusk) {
      halo(1515,403,415,[[0,"#ffbf6a9c"],[1,"#0000"]]);
      circle(1515,403,144,"#ffeabf");
      for(let i=0;i<78;i++){
        const y=290+rand()*290;
        ctx.fillStyle=i%3?"#d782982c":"#60396728";
        ctx.fillRect(1080+rand()*672,y,120+rand()*220,rand()*8);
      }
    }
    halo(1410, 790, 710, [[0, "#cc70af52"], [1, "#0000"]]);
    for (let layer = 0; layer < 3; layer++) {
      const base = 835 + layer * 72;
      let left = -45;
      while (left < width) {
        const w = 36 + rand() * (69 + layer * 28);
        const h = 70 + rand() ** 1.5 * (200 + layer * 57);
        const roof = base - h;
        ctx.fillStyle = ["#20243f", "#131b32", "#0a1020"][layer];
        ctx.fillRect(left, roof, w, h + 18);
        ctx.fillRect(left + w * .28, roof - 10, w * .44, 13);
        const colors = ["#f3a5bd", "#8fd5fa", "#ffe4b2"];
        for (let x = left + 9; x < left + w - 7; x += 11) {
          for (let y = roof + 14; y < base; y += 14) {
            if (rand() > .27) continue;
            const glow = .18 + rand() * .5;
            ctx.globalAlpha = glow;
            ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
            ctx.fillRect(x, y, 4, 5);
          }
        }
        ctx.globalAlpha = 1;
        if (layer === 2 && rand() > .55) {
          ctx.fillStyle = "#83cef16b";
          ctx.fillRect(left + 3, roof + 5, 1, h * .55);
        }
        left += w + 4 + rand() * 15;
      }
    }
    const river = ctx.createLinearGradient(0, 980, 0, height);
    river.addColorStop(0, "#101126");
    river.addColorStop(1, "#05060f");
    ctx.fillStyle = river;
    ctx.fillRect(0, 980, width, height - 980);
    for (let i = 0; i < 390; i++) {
      const y = 983 + rand() * 217;
      const x = rand() * width;
      ctx.fillStyle = i % 2 ? "#b894f02e" : "#7fd6fa26";
      ctx.fillRect(x, y, 1 + rand() ** 2 * 57, 1 + rand() * 2);
    }
    if (dusk) {
      ctx.fillStyle = "#0a0c1a";
      ctx.fillRect(0,882,width,37);
      for (let x=54;x<width;x+=285) {
        ctx.fillRect(x,915,35,115);
        ctx.fillRect(x-19,915,72,13);
        ctx.fillRect(x+10,732,5,157);
        ctx.fillRect(x-27,732,79,6);
        for (let n=0;n<3;n++) {
          ctx.strokeStyle="#141326e0";
          ctx.lineWidth=2;
          ctx.beginPath();
          ctx.moveTo(x-273,735+n*15);
          ctx.quadraticCurveTo(x-135,755+n*15,x+12,735+n*15);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#ffb080";
      for(let x=20;x<width;x+=70) ctx.fillRect(x,889,5,3);
      return true;
    }
    if(live)return true;
    ctx.lineWidth = .7;
    ctx.strokeStyle = "#bcd3ec29";
    ctx.beginPath();
    for (let i = 0; i < 210; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const length = 8 + rand() * 39;
      ctx.moveTo(x, y);
      ctx.lineTo(x - length * .22, y + length);
    }
    ctx.stroke();
    return true;
  }

  if (scene === "blossom") {
    horizon(["#100e27", "#36213e", "#6a4358", "#161223"]);
    halo(1450, 580, 720, [[0, "#e697a56a"], [1, "#0000"]]);
    circle(1510, 377, 129, "#f5c2b9");
    function branch(x, y, length, angle, depth) {
      const endX = x + Math.cos(angle) * length;
      const endY = y + Math.sin(angle) * length;
      ctx.strokeStyle = depth > 3 ? "#170f20" : "#2f1e32";
      ctx.lineWidth = depth * depth * 1.5 + 1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (endX - x) * .28 + 24, y + (endY - y) * .64, endX, endY);
      ctx.stroke();
      if (depth > 0) {
        branch(endX, endY, length * (.66 + rand() * .1), angle - .49, depth - 1);
        branch(endX, endY, length * (.61 + rand() * .11), angle + .48, depth - 1);
        return;
      }
      const petals = ["#b87194", "#d597af", "#edbcce", "#7c506f"];
      for (let n = 0; n < 15; n++) {
        const petalsX = endX + (rand() - .5) * 92;
        const petalsY = endY + (rand() - .5) * 61;
        circle(petalsX, petalsY, 2 + rand() * 9, petals[n % petals.length]);
      }
    }
    branch(1817, 1169, 316, -1.99, 5);
    branch(1892, 870, 222, -2.57, 4);
    for (let n = 0; n < 78; n++) {
      const x = rand() * width;
      const y = 500 + rand() * 650;
      circle(x, y, 1 + rand() ** 3 * 4, "#ffcadd60");
    }
    return true;
  }

  if (scene === "topography") {
    horizon(["#0c171c", "#13262a", "#091015"]);
    const hills = [[1345, 730, "#66d1b3"], [560, 1340, "#88bfa1"], [1740, -180, "#6a9c92"]];
    for (const [x, y, color] of hills) {
      halo(x, y, 700, [[0, "#50c5a524"], [1, "#0000"]]);
      ctx.strokeStyle = color;
      for (let layer = 0; layer < 26; layer++) {
        const r = 62 + layer * 34;
        ctx.lineWidth = layer % 5 === 0 ? 2 : 1;
        ctx.globalAlpha = layer % 5 === 0 ? .62 : .28;
        ctx.beginPath();
        for (let angle = 0; angle <= Math.PI * 2 + .01; angle += .026) {
          const radius = r * (1 + .11 * Math.sin(angle * 3 + r / 480) + .09 * Math.cos(angle * 5 + r / 600));
          const px = x + Math.cos(angle) * radius;
          const py = y + Math.sin(angle) * radius * .75 + (px - x) * .12;
          if (!angle) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    return true;
  }

  return landscape(scene, { ctx, width, height, rand, halo, horizon, circle });
}