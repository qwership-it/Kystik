import { drawScene } from "./scenes";

export function sky(canvas, scene, resolution = 1, live = false) {
  let seed = 547;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const width = 1920, height = 1200;
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  const ctx = canvas.getContext("2d");
  ctx.scale(resolution, resolution);
  ctx.fillStyle = "#05070c";
  ctx.fillRect(0, 0, width, height);
  function halo(x, y, r, colors) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach(([stop, color]) => glow.addColorStop(stop, color));
    ctx.fillStyle = glow;
    if(colors.at(-1)[1].length===7)ctx.fillRect(0,0,width,height);
    else ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  if (scene === "photo" || scene === "black") return;
  if(live&&scene==="rain"){
    const night=ctx.createLinearGradient(0,0,0,height);
    night.addColorStop(0,"#020906");night.addColorStop(.65,"#071d17");night.addColorStop(1,"#010909");
    ctx.fillStyle=night;ctx.fillRect(0,0,width,height);return;
  }
  if (drawScene(scene, ctx, width, height, rand, halo, live)) return;
  if (scene === "sunset") {
    const dusk = ctx.createLinearGradient(0, 0, 0, height);
    ["#100f27", "#412344", "#b85358", "#ffa871", "#703861"].forEach((c, i) =>
      dusk.addColorStop([0, 0.31, 0.52, 0.67, 1][i], c),
    );
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
    halo(1480, 667, 520, [
      [0, "#ffb96cde"],
      [1, "#fb643500"],
    ]);
    ctx.fillStyle = "#ffdda0";
    ctx.beginPath();
    ctx.arc(1480, 667, 136, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = [
        "#a75561",
        "#85445b",
        "#593350",
        "#392641",
        "#261d38",
        "#14142b",
        "#0e101e",
        "#090b14",
      ][i];
      ctx.beginPath();
      ctx.moveTo(0, height);
      let noise = 0;
      for (let x = 0; x <= width; x++) {
        noise = noise * 0.982 + rand() * 5 - 2.5;
        ctx.lineTo(
          x,
          710 +
            60 * i +
            85 * Math.sin(x * 0.006 + i * 3) +
            32 * Math.sin(x * 0.017 + i * 2) +
            noise,
        );
      }
      ctx.lineTo(width, height);
      ctx.fill();
    }
    return;
  }
  if (scene === "dunes") {
    halo(1380, 790, 1140, [
      [0, "#3e2464"],
      [1, "#090815"],
    ]);
    halo(180,420,940,[[0,"#4c357963"],[1,"#37165e00"]]);
    if(live)return;
    for (let i = 0; i < 610; i += resolution < .5 ? 4 : 1) {
      ctx.beginPath();
      for (let x = 0; x < width + 8; x += resolution < .5 ? 22 : 7) {
        const y =
          660 +
          i * 0.78 +
          238 * Math.cos(x * 0.0036 + i * 0.0034) +
          112 * Math.sin(x * 0.006 - i * 0.003);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        "rgba(190,158,255," +
        (0.03 + 0.42 * Math.pow(Math.sin(i * 0.027), 8)) +
        ")";
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
    return;
  }
  if (scene === "aurora") {
    halo(1370, 640, 1150, [
      [0, "#144657"],
      [1, "#040712"],
    ]);
    if(!live)for (let x = 0; x < width; x += 2) {
      const base =
        490 +
        105 * Math.cos(x / 176) +
        53 * Math.sin(x / 92) +
        35 * Math.sin(x / 63);
      const g = ctx.createLinearGradient(x, base - 420, x, base + 30);
      g.addColorStop(0, "#4749ff00");
      g.addColorStop(0.63, "#39a9c650");
      g.addColorStop(0.9, "#73f8bf92");
      g.addColorStop(1, "#19eeb300");
      ctx.globalAlpha = 0.42 + 0.42 * rand();
      ctx.fillStyle = g;
      ctx.fillRect(x, base - 420, 2, 450);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ["#091724", "#07101c", "#030811"][i];
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 2)
        ctx.lineTo(
          x,
          838 +
            i * 107 +
            Math.sin(x * 0.009 + i * 7) * 70 +
            Math.cos(x * 0.003 + i) * 110 -
            rand() * 12,
        );
      ctx.lineTo(width, height);
      ctx.fill();
    }
    return;
  }
  halo(1550, 820, 1030, [
    [0, scene === "vulcan" ? "#703626" : scene === "titania" ? "#135766" : "#2d425d"],
    [0.7, "#0b1321"],
    [1, "#05070c00"],
  ]);
  for (let n = 0; n < (resolution < .5 ? 350 : 1500); n++) {
    const x = rand() * width,
      y = rand() * height,
      r = rand() ** 6 * 1.35 + 0.25;
    ctx.fillStyle = "rgba(216,232,255," + (0.08 + rand() * 0.63) + ")";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.49)
      halo(x, y, 10, [
        [0, "#c8dcff8a"],
        [1, "#a2cdff00"],
      ]);
  }
  ctx.save();
  ctx.translate(1580, 867);
  ctx.rotate(-0.43);
  function rings(start) {
    const steps = resolution < .5 ? 210 : 740;
    for (let i = 0; i < steps; i++) {
      const radius = 473 + rand() * 380;
      if (radius > 663 && radius < 683) continue;
      const light =
        (0.025 + 0.32 * rand() ** 4) * (1 - Math.abs(radius - 642) / 250);
      ctx.strokeStyle = "rgba(185,207,238," + Math.min(.95, light * (1000 / steps)) + ")";
      ctx.lineWidth = 0.2 + rand() * 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.131, 0, start, start + Math.PI);
      ctx.stroke();
    }
  }
  if (scene === "orbit") rings(Math.PI);
  const r = 361;
  halo(0, 0, r * 1.38, [
    [0, "#0000"],
    [0.705, scene === "vulcan" ? "#ff824686" : scene === "titania" ? "#8efffa91" : "#b7d7ff70"],
    [0.74, scene === "vulcan" ? "#fe682433" : scene === "titania" ? "#77eaff33" : "#7ca8f125"],
    [1, "#0000"],
  ]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  const planet = ctx.createRadialGradient(122, 221, 90, 116, 194, 595);
  [
    "#05070d",
    "#080b13",
    "#0b111c",
    "#131d2b",
    "#243348",
    "#57738d",
    "#cce6ff",
  ].forEach((c, i) =>
    planet.addColorStop([0, 0.46, 0.74, 0.85, 0.92, 0.975, 1][i], c),
  );
  ctx.fillStyle = scene === "vulcan" ? "#4c170e" : scene === "titania" ? "#075060" : planet;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  for (let n = 0; n < (resolution < .5 ? 160 : 450); n++) {
    const y = rand() * 2 * r - r;
    ctx.strokeStyle = "rgba(127,149,181," + (0.004 + 0.045 * rand() ** 5) + ")";
    ctx.lineWidth = rand() * 2;
    ctx.beginPath();
    ctx.ellipse(0, y, r, r * 0.12, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  if (scene === "orbit") rings(0);
  ctx.restore();
  halo(0, 1080, 1100, [
    [0, "#111d36"],
    [1, "#0000"],
  ]);
}