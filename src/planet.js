// The surface wraps in longitude. Only the texture moves; the sunlight and ring shadows stay fixed.
const palettes = {
  terra: [[4, 14, 33], [32, 113, 166], [243, 251, 255]],
  orbit: [[6, 12, 27], [78, 126, 181], [224, 242, 255]],
  titania: [[5, 23, 45], [19, 157, 179], [201, 255, 246]],
  vulcan: [[30, 8, 17], [183, 63, 26], [255, 210, 117]],
};
export const isPlanet = scene => Object.hasOwn(palettes, scene);

const surfaces = new Map();
const span = 512;
const rows = 256;
function surface(scene) {
  if (surfaces.has(scene)) return surfaces.get(scene);
  let seed = scene.length * 313;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const field = new Float32Array(span * rows);
  for (let scale = 4; scale <= 256; scale *= 2) {
    const grid = Float32Array.from({ length: scale * (scale + 1) }, () => random() - .5);
    const amplitude = 1.65 / Math.sqrt(scale);
    for (let y = 0; y < rows; y++) {
      const v = y * scale / rows;
      const line = Math.floor(v) * scale;
      const dy = v % 1;
      for (let x = 0; x < span; x++) {
        const u = x * scale / span;
        const left = line + Math.floor(u);
        const right = line + (Math.floor(u) + 1) % scale;
        const dx = u % 1;
        const a = grid[left] * (1 - dx) + grid[right] * dx;
        const b = grid[left + scale] * (1 - dx) + grid[right + scale] * dx;
        field[y * span + x] += (a * (1 - dy) + b * dy) * amplitude;
      }
    }
  }
  const map = new Uint8ClampedArray(field.length);
  for (let i = 0; i < field.length; i++) {
    const y = Math.floor(i / span);
    const noise = field[i];
    const band = y + noise * 17;
    const clouds = 29 * Math.sin(band * .55) + 11 * Math.sin(band * 2.2);
    if (scene === "terra") {
      const polar = Math.abs(y / rows - .5) * 2;
      const x = i % span;
      const shore = noise + .12 * Math.cos(x * Math.PI / 32 + y / 12) + .05 * Math.sin(y / 5);
      const land = shore > .045;
      const vapor = field[((y + 84 + Math.floor(12 * Math.sin(.035 * x + 5 * noise))) & 255) * span + ((x + 140) & 511)];
      const clouds = Math.min(1, Math.max(0, (vapor + .1 * Math.sin(band * .73) - .11) * 4.5));
      const ground = land ? 98 + 100 * shore + 15 * Math.cos(y * .14) : 69 + 100 * shore;
      const ice = Math.max(0, Math.min(1, (polar - .67 + noise * .16) * 7));
      const cover = Math.max(ice, clouds);
      const value = Math.max(5,Math.min(177,ground)) * (1 - cover) + (231 + noise * 21) * cover;
      map[i] = land && shore < .165 && cover < .14 && random() < .24 ? 255 : Math.min(240,value);
    } else if (scene === "vulcan") {
      map[i] = 62 + noise * 89 + Math.max(0, 1 - Math.abs(noise) * 23) * 195;
    } else if (scene === "titania") {
      map[i] = 103 + Math.tanh(noise * 9) * 69 + clouds * .64;
    } else {
      map[i] = 105 + noise * 190 + clouds + 12 * Math.sin(band * 5);
    }
  }
  surfaces.set(scene, map);
  return map;
}

function colorTable(scene) {
  const tones = palettes[scene];
  const colors = new Uint32Array(256 * 128);
  const terrain = [[4,25,66],[12,59,135],[37,159,192],[50,116,76],[115,155,100],[203,175,126],[176,201,212],[232,247,255],[255,255,255]];
  for (let i = 0; i < colors.length; i++) {
    const light = (i >> 8) / 115;
    const level = i & 255;
    const base = level >> 7;
    const blend = (level & 127) / 128;
    const intensity = scene === "vulcan" && level > 136 ? Math.max(light, level / 255) : light;
    let color = 0xff000000;
    for (let c = 0; c < 3; c++) {
      let value = (tones[base][c] * (1 - blend) + tones[base + 1][c] * blend) * intensity;
      if (scene === "terra") {
        const part = level >> 5, frac = (level & 31) / 32;
        value = (terrain[part][c] * (1 - frac) + terrain[part + 1][c] * frac) * light;
        if (level > 240) value += [235,166,64][c] * (1-light) * (level-240)/15;
      }
      color |= Math.min(255, Math.floor(tones[0][c] * .6 + value)) << (8 * c);
    }
    colors[i] = color;
  }
  return colors;
}

export function planetRenderer(canvas, scene, size) {
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const frame = ctx.createImageData(size, size);
  const pixels = new Uint32Array(frame.data.buffer);
  const texture = surface(scene);
  const colors = colorTable(scene);
  const longitude = new Uint32Array(pixels.length);
  const latitude = new Uint32Array(pixels.length);
  const lighting = new Uint16Array(pixels.length);
  const positions = new Uint32Array(pixels.length);
  let count = 0;
  for (let i = 0; i < pixels.length; i++) {
    const x = (2 * (i % size) + 1) / size - 1;
    const y = (2 * Math.floor(i / size) + 1) / size - 1;
    const radius = x * x + y * y;
    if (radius >= .988) continue;
    const z = Math.sqrt(1 - radius);
    const u = x * .909 - y * .417;
    const v = x * .417 + y * .909;
    const ring = u * u + (v / .131) ** 2;
    if (scene === "orbit" && v > 0 && ring > 1.7 && ring < 5.59) continue;
    const sun = Math.max(0, -.62 * x - .72 * y + .21 * z);
    const rim = (1 - z) ** 3;
    const light = Math.min(127, Math.floor(10 + sun * 103 + rim * 41));
    positions[count] = i;
    longitude[count] = (Math.atan2(u, z) / (Math.PI * 2) + .5) * span * 256;
    latitude[count] = Math.floor((Math.asin(v) / Math.PI + .5) * (rows - 1)) * span;
    lighting[count] = light << 8;
    count++;
  }

  return phase => {
    const offset = Math.floor(phase * span * 256);
    for (let i = 0; i < count; i++) {
      const u = longitude[i] + offset;
      const x = (u >> 8) & 511;
      const start = latitude[i];
      const a = texture[start + x];
      const b = texture[start + ((x + 1) & 511)];
      const value = scene === "terra" && (a > 240 || b > 240)
        ? ((u & 255) < 128 ? a : b) : a + (((b - a) * (u & 255)) >> 8);
      pixels[positions[i]] = colors[lighting[i] + value];
    }
    ctx.putImageData(frame, 0, 0);
  };
}
