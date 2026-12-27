import { drawMoreScenes } from "./more-scenes";

export function drawScene(scene, ctx, width, height, rand, halo, live=false) {
  function horizon(colors) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  function circle(x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function stars(count, hue) {
    for (let i = 0; i < count; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const radius = 0.3 + rand() ** 10 * 2.4;
      circle(x, y, radius, `hsla(${hue}, 86%, 89%, ${0.04 + rand() * 0.58})`);
    }
  }

  function ridges(colors, start, step, peaks) {
    for (const [layer, color] of colors.entries()) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 8) {
        const profile = peaks * Math.cos(x * .0035 + layer * 1.8);
        const detail = 37 * Math.sin(x * .015 + layer) + 10 * Math.cos(x * .063 - layer);
        ctx.lineTo(x, start + layer * step + profile + detail);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (scene === "wave") {
    horizon(["#0b0625", "#40165e", "#c84a8c", "#220945", "#0d0820"]);
    halo(1420, 558, 605, [[0, "#ff539dbb"], [1, "#fa237000"]]);
    ctx.save();
    ctx.beginPath();
    ctx.arc(1420, 575, 226, 0, Math.PI * 2);
    ctx.clip();
    const sun = ctx.createLinearGradient(0, 340, 0, 790);
    sun.addColorStop(0, "#ffe290");
    sun.addColorStop(1, "#ff478e");
    ctx.fillStyle = sun;
    for (let y = 340; y < 800; y += 30) ctx.fillRect(1180, y, 480, Math.min(31, 33 - (y - 340) / 22));
    ctx.restore();
    ridges(["#481954", "#24123e"], 725, 65, 110);
    ctx.fillStyle = "#0e0921";
    ctx.fillRect(0, 830, width, 370);
    ctx.beginPath();
    for (let n = -32; n <= 32; n++) {
      ctx.moveTo(970 + n * 28, 830);
      ctx.lineTo(970 + n * 210, height);
    }
    if(!live)for (let y = 1; y < 370; y *= 1.35) {
      ctx.moveTo(0, 830 + y);
      ctx.lineTo(width, 830 + y);
    }
    ctx.strokeStyle = "#db65ec77";
    ctx.lineWidth = 2;
    ctx.stroke();
    return true;
  }

  if (scene === "signal") {
    horizon(["#030819", "#142c47", "#4b6879", "#081626"]);
    stars(470, 210);
    ctx.fillStyle = "#0c2435";
    ctx.fillRect(0, 825, width, 375);
    for (let i = 0; i < 1450; i++) {
      const x = rand() * width;
      ctx.fillStyle = Math.abs(x - 1510) < 70 ? "#ffe6b558" : "#93c3d92b";
      ctx.fillRect(x, 825 + rand() * 375, 4 + rand() * 74, rand() * 2);
    }
    if(!live){
    const beam = ctx.createLinearGradient(1500, 0, 260, 0);
    beam.addColorStop(0, "#ffe8a6aa");
    beam.addColorStop(1, "#ffdf9300");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(1510, 502);
    ctx.lineTo(240, 230);
    ctx.lineTo(240, 570);
    ctx.fill();
    }
    ctx.fillStyle = "#091425";
    ctx.beginPath();
    ctx.moveTo(1450, 850);
    ctx.lineTo(1480, 530);
    ctx.lineTo(1540, 530);
    ctx.lineTo(1570, 850);
    ctx.fill();
    ctx.fillRect(1460, 521, 100, 14);
    ctx.fillRect(1474, 465, 72, 10);
    ctx.fillRect(1499, 435, 22, 38);
    ctx.fillStyle = "#ffda8b";
    ctx.fillRect(1485, 475, 50, 46);
    ctx.fillRect(1490, 630, 11, 24);
    halo(1510, 501, 164, [[0, "#fff8d5"], [.27, "#ffbd5266"], [1, "#ffbb5000"]]);
    ridges(["#0a1422"], 960, 0, 165);
    return true;
  }

  if (scene === "sand") {
    horizon(["#19102a", "#995147", "#ffcb81", "#74392e"]);
    halo(1420, 454, 485, [[0, "#ffcd96"], [1, "#ff9d4800"]]);
    circle(1420, 454, 108, "#fff1bd");
    for (let i = 0; i < 7; i++) {
      const dune = ctx.createLinearGradient(0, 430 + i * 95, 0, 760 + i * 95);
      dune.addColorStop(0, ["#ffb56b","#e48451","#c06242","#a04436","#732f29","#48202b","#2c1822"][i]);
      dune.addColorStop(1, "#1c1120");
      ctx.fillStyle = dune;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 4) {
        ctx.lineTo(x, 590 + i * 98 + 94 * Math.cos(x / 311 + i * 2.6) + 35 * Math.sin(x / 158 + i));
      }
      ctx.lineTo(width, height);
      ctx.fill();
    }
    return true;
  }

  if (scene === "pearl" || scene === "lotus") {
    const flower = scene === "lotus";
    horizon(flower ? ["#120b18", "#32152c", "#160c1b"] : ["#070e26", "#212a50", "#050b1b"]);
    const tones = flower ? ["#ff6794", "#ffa7ca", "#b94cbd"] : ["#91fffd", "#a0b6ff", "#cc90ff"];
    ctx.save();
    ctx.translate(1440, 790);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 12; i++) {
      ctx.rotate(flower ? Math.PI / 6 : .37);
      const gradient = ctx.createLinearGradient(0, 0, 0, -690);
      const tint = tones[i % 3];
      gradient.addColorStop(0, tint + "02");
      gradient.addColorStop(.76, tint + "23");
      gradient.addColorStop(1, tint + "a8");
      ctx.fillStyle = gradient;
      ctx.strokeStyle = tint + "50";
      ctx.beginPath();
      if (flower) {
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-210, -160, -82, -435, 0, -545);
        ctx.bezierCurveTo(160, -350, 173, -190, 0, 0);
      } else {
        ctx.ellipse(62, -240, 277 + i * 11, 449, .56, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    halo(1440, 790, 180, [[0, flower ? "#ffb976bb" : "#74d1ff44"], [1, "#0000"]]);
    return true;
  }

  if (scene === "rain") {
    horizon(["#020805", "#092018", "#020c0b"]);
    ctx.font = "19px monospace";
    for (let x = 0; x < width; x += 26) {
      const end = rand() * 1840;
      const light = rand() ** 2;
      for (let j = 0; j < 34; j++) {
        const y = end - j * 25;
        if (y < 0 || y > height) continue;
        ctx.globalAlpha = (.12 + light * .78) * (1 - j / 34);
        ctx.fillStyle = j ? "#48d698" : "#dcffee";
        ctx.fillText(Math.floor(rand() * 16).toString(16).toUpperCase(), x, y);
      }
    }
    ctx.globalAlpha = 1;
    return true;
  }

  if (scene === "nebula") {
    horizon(["#0b081c", "#150b26", "#090816"]);
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 80; i++) {
      const x = width * (.27 + rand() * .76);
      const y = 880 - x * .25 + 120 * Math.sin(x / 205) + (rand() - .5) * 370;
      const tint = i % 3 === 0 ? "#483c8a47" : i % 2 ? "#861a7549" : "#c627563d";
      halo(x, y, 65 + rand() * 430, [[0, tint], [1, "#0000"]]);
    }
    ctx.globalCompositeOperation = "source-over";
    stars(1700, 289);
    return true;
  }

  if (scene === "eclipse") {
    horizon(["#090709", "#180904", "#090509"]);
    const x = 1450, y = 644;
    halo(x, y, 755, [[0, "#ff80275e"], [.58, "#ad320b47"], [1, "#0000"]]);
    stars(650, 37);
    halo(x, y, 398, [[0, "#0000"], [.71, "#0000"], [.76, "#ffead0"], [.85, "#df4f246c"], [1, "#0000"]]);
    circle(x, y, 303, "#09070c");
    halo(x + 196, y - 230, 197, [[0, "#fff5d5"], [.12, "#ffac54a0"], [1, "#0000"]]);
    return true;
  }

  if (scene === "ocean") {
    horizon(["#09575c", "#0a344e", "#071529", "#030812"]);
    const light = ctx.createLinearGradient(0, 0, 0, height);
    light.addColorStop(0, "#7cfbe347");
    light.addColorStop(1, "#7cfbe300");
    ctx.fillStyle = light;
    for (let i = 0; i < 28; i++) {
      const x = 420 + rand() * 1510;
      const length = 400 + rand() * 810;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 35 + rand() * 90, 0);
      ctx.lineTo(x - length * .53, length);
      ctx.closePath();
      ctx.fill();
    }
    stars(840, 174);
    ridges(["#0c2940", "#091c30", "#06101e"], 908, 106, 92);
    return true;
  }

  if (scene === "glacier") {
    horizon(["#0b1626", "#224763", "#7896a4", "#132539"]);
    halo(1330, 490, 655, [[0, "#c8edff41"], [1, "#0000"]]);
    circle(1485, 287, 72, "#e1f3fa");
    for (let layer = 0; layer < 4; layer++) {
      const floor = 900 + layer * 104;
      const faces = ["#537486", "#304e65", "#22394d", "#142538"];
      const snow = ["#b2cbd8", "#86adbc", "#567e91", "#3b6078"];
      for (let x = layer * 115 - 390; x < width; x += 255) {
        const tip = floor - 265 - rand() * 235;
        const peak = x + 150 + rand() * 145;
        ctx.fillStyle = faces[layer];
        ctx.beginPath();
        ctx.moveTo(x, floor);
        ctx.lineTo(peak, tip);
        ctx.lineTo(peak + 290, floor);
        ctx.lineTo(peak + 118, height);
        ctx.lineTo(x, height);
        ctx.fill();
        ctx.fillStyle = snow[layer];
        ctx.beginPath();
        ctx.moveTo(peak, tip);
        ctx.lineTo(peak + 97, floor - (floor - tip) * .63);
        ctx.lineTo(peak + 24, tip + (floor - tip) * .22);
        ctx.lineTo(peak - 29, tip + (floor - tip) * .40);
        ctx.lineTo(peak - 70, tip + (floor - tip) * .41);
        ctx.closePath();
        ctx.fill();
      }
    }
    return true;
  }

  if (scene === "forest") {
    horizon(["#071d20", "#163530", "#49665a", "#10201b"]);
    halo(1430, 680, 610, [[0, "#b0d2a471"], [1, "#0000"]]);
    for (let layer = 0; layer < 5; layer++) {
      ctx.fillStyle = ["#2f5044", "#244034", "#1a3329", "#12251f", "#0b1a16"][layer];
      for (let x = -50; x < width + 60; x += 20 + rand() * 37) {
        const ground = 760 + layer * 118 + 65 * Math.cos(x / 228 + layer);
        const top = ground - 100 - rand() * 275 - layer * 20;
        const span = (ground - top) / 5;
        ctx.beginPath();
        ctx.moveTo(x - span, ground);
        for (let tier = 4; tier >= 1; tier--) {
          ctx.lineTo(x - span * tier / 5, top + (ground - top) * tier / 5);
          ctx.lineTo(x, top + (ground - top) * (tier - .9) / 5);
        }
        ctx.lineTo(x, top);
        for (let tier = 1; tier <= 4; tier++) {
          ctx.lineTo(x + span * tier / 5, top + (ground - top) * tier / 5);
          ctx.lineTo(x + span * tier / 10, top + (ground - top) * (tier + .28) / 5);
        }
        ctx.lineTo(x + span, ground);
        ctx.lineTo(x + span, height);
        ctx.lineTo(x - span, height);
        ctx.fill();
      }
    }
    return true;
  }

  if (scene === "ember") {
    horizon(["#1a1021", "#431c2c", "#8e3927", "#271423"]);
    halo(1470, 678, 670, [[0, "#ffac4c81"], [.42, "#d94e2756"], [1, "#0000"]]);
    stars(430, 32);
    ridges(["#7d3e2e", "#572b30", "#3c2030", "#291928", "#18101e"], 710, 125, 82);
    for (let i = 0; i < 300; i++) {
      const x = rand() * width;
      const y = 680 + rand() * 520;
      circle(x, y, .4 + rand() ** 4 * 3, `rgba(255,154,92,${rand() * .58})`);
    }
    return true;
  }

  return drawMoreScenes(scene, { ctx, width, height, rand, halo, horizon, circle, live });
}