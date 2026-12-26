import * as THREE from 'three';

export interface ProceduralTextures {
  asphaltWet: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  cobbleDark: THREE.CanvasTexture;
  bumpCobble: THREE.CanvasTexture;
  concreteGrime: THREE.CanvasTexture;
  stuccoWall: THREE.CanvasTexture;
  bumpStucco: THREE.CanvasTexture;
  popcornCeiling: THREE.CanvasTexture;
  tunnelTile: THREE.CanvasTexture;
  tunnelTileGraffiti: THREE.CanvasTexture;
  bumpTile: THREE.CanvasTexture;
  tunnelFloor: THREE.CanvasTexture;
  ballastDark: THREE.CanvasTexture;
  bumpBallast: THREE.CanvasTexture;
  forestDirt: THREE.CanvasTexture;
  yellowSidingGrime: THREE.CanvasTexture;
  yellowBoothSiding: THREE.CanvasTexture;
  bluePolyDark: THREE.CanvasTexture;
  blueBarrier: THREE.CanvasTexture;
  ledClock0314: THREE.CanvasTexture;
  stationSign: THREE.CanvasTexture;
  exitSign: THREE.CanvasTexture;
  newspaper: THREE.CanvasTexture;
  ratushaWallDark: THREE.CanvasTexture;
  ratushaClockDial: THREE.CanvasTexture;
  panelWallDark: THREE.CanvasTexture;
  whiteStuccoDark: THREE.CanvasTexture;
  slateRoofDark: THREE.CanvasTexture;
  waterBlack: THREE.CanvasTexture;
  barkDark: THREE.CanvasTexture;
  bumpBark: THREE.CanvasTexture;
  spruceBranch: THREE.CanvasTexture;
  autumnTwigBranch: THREE.CanvasTexture;
  rustHeavy: THREE.CanvasTexture;
  bloodFlesh: THREE.CanvasTexture;
  bloodyDress: THREE.CanvasTexture;
  stormSky: THREE.CanvasTexture;
  phoneKeypadTex: THREE.CanvasTexture;
  phoneScreenCanvas: HTMLCanvasElement;
  phoneScreenCtx: CanvasRenderingContext2D;
  phoneScreenTex: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  updatePhoneScreen: (sender: string, text: string, time: string, battery: number) => void;
  disposeAll: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Fast deterministic integer hash for sharp tileable pixel-level fBm grain (zero blurry rects!)
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTile(x: number, y: number, size: number, octaves: number, baseFreq: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += tileNoise((x / size) * freq, (y / size) * freq, freq, seed + o * 17) * amp;
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Bake crisp high-frequency pixel noise + directional streaks right into ImageData */
function bakePixelGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  grainAmt: number,
  contrast: number,
  seed: number,
) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const gFine = (hash2(x, y, seed) - 0.5) * grainAmt;
      const gMid = (tileNoise(x * 0.25, y * 0.25, 128, seed + 9) - 0.5) * grainAmt * 0.65;
      const delta = gFine + gMid;
      for (let c = 0; c < 3; c++) {
        let v = d[i + c] + delta;
        v = (v - 128) * contrast + 128;
        d[i + c] = Math.max(0, Math.min(255, v));
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Synthesize crisp grayscale micro-bump map from pixel fBm */
function makePixelNoiseCanvas(
  size: number,
  baseFreq: number,
  octaves: number,
  seed: number,
  colorFn: (n: number, fine: number, x: number, y: number) => [number, number, number],
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbmTile(x, y, size, octaves, baseFreq, seed);
      const fine = hash2(x, y, seed + 101);
      const [r, g, b] = colorFn(n, fine, x, y);
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function addDrips(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, color = 'rgba(0,0,0,0.42)') {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = Math.floor(Math.random() * w);
    const y = Math.floor(Math.random() * h * 0.45);
    const len = 28 + Math.random() * (h * 0.65);
    const rw = 1 + Math.random() * 3;
    ctx.fillRect(x, y, rw, len);
  }
}

function addCracks(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, alpha = 0.62) {
  ctx.strokeStyle = `rgba(4,5,4,${alpha})`;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < count; i++) {
    let x = Math.random() * w;
    let y = Math.random() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (Math.random() - 0.5) * 42;
      y += (Math.random() - 0.5) * 42;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function addBlackGraffiti(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(4,5,4,0.92)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawTag = (tx: number, ty: number, scale: number, rot: number) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-60, 10);
    ctx.bezierCurveTo(-45, -40, -10, 45, 5, -25);
    ctx.bezierCurveTo(20, -55, 40, 35, 65, -18);
    ctx.moveTo(-45, 22);
    ctx.lineTo(58, -12);
    ctx.moveTo(-30, -32);
    ctx.lineTo(-18, 38);
    ctx.lineTo(15, 18);
    ctx.moveTo(22, -30);
    ctx.lineTo(38, 42);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let d = 0; d < 7; d++) {
      const dx = -50 + Math.random() * 110;
      ctx.beginPath();
      ctx.moveTo(dx, 10 + Math.random() * 16);
      ctx.lineTo(dx, 32 + Math.random() * 34);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawTag(w * 0.34, h * 0.42, 1.38, -0.06);
  drawTag(w * 0.68, h * 0.64, 1.15, 0.08);
  drawTag(w * 0.52, h * 0.25, 0.92, -0.14);

  ctx.fillStyle = 'rgba(6,6,5,0.85)';
  ctx.font = 'bold 30px "IBM Plex Mono", monospace';
  ctx.fillText('03:14', w * 0.14, h * 0.72);
  ctx.font = 'bold 21px "IBM Plex Mono", monospace';
  ctx.fillText('ВЫХОДА НЕТ', w * 0.44, h * 0.86);
  ctx.restore();
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const all: THREE.Texture[] = [];

  const finalize = (c: HTMLCanvasElement, rx = 1, ry = 1, isColor = true, nearest = false): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(c);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = Math.min(16, Math.max(4, maxAnisotropy));
    tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
    all.push(tex);
    return tex;
  };

  // 1. Razor-sharp wet desolate asphalt with sharp aggregate gravel grit
  const asC = makePixelNoiseCanvas(512, 8, 5, 11, (n, f) => {
    const puddle = n < 0.36 ? 0.58 : 1.0;
    const base = (24 + n * 28 + (f - 0.5) * 34) * puddle;
    return [base, base + 1, base + 3];
  });
  const asCtx = asC.getContext('2d')!;
  addCracks(asCtx, 512, 512, 16, 0.72);
  bakePixelGrain(asCtx, 512, 512, 22, 1.18, 13);
  const asphaltWet = finalize(asC, 14, 14);

  // 2. Worn crosswalk stripes
  const [cwC, cw] = makeCanvas(512, 256);
  cw.drawImage(asC, 0, 0, 512, 256);
  for (let x = 24; x < 512; x += 72) {
    cw.fillStyle = 'rgba(148,144,132,0.58)';
    cw.fillRect(x, 18, 42, 220);
  }
  bakePixelGrain(cw, 512, 256, 32, 1.22, 19);
  const crosswalk = finalize(cwC, 1, 1);

  // 3. Sharp wet Old Town cobblestone + paired deep bump map (matching cf0341fd...jpg!)
  const [cbC, cb] = makeCanvas(512, 512);
  const [cbcB, cbB] = makeCanvas(512, 512);
  cb.fillStyle = '#090a0b';
  cb.fillRect(0, 0, 512, 512);
  cbB.fillStyle = '#121212';
  cbB.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 20; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 17; c++) {
      const x = c * 32 + off;
      const y = r * 26;
      const v = 34 + Math.floor(hash2(c + 10, r, 31) * 38);
      cb.fillStyle = `rgb(${v + 4},${v + 3},${v})`;
      cb.fillRect(x + 2, y + 2, 27, 21);
      // Bright edge highlight so flashlight catches cobble bevels!
      cb.fillStyle = `rgba(180,180,170,0.12)`;
      cb.fillRect(x + 2, y + 2, 27, 2);
      const bv = 135 + Math.floor(hash2(c + 10, r, 37) * 105);
      cbB.fillStyle = `rgb(${bv},${bv},${bv})`;
      cbB.fillRect(x + 2, y + 2, 27, 21);
    }
  }
  bakePixelGrain(cb, 512, 512, 34, 1.24, 41);
  bakePixelGrain(cbB, 512, 512, 38, 1.25, 43);
  const cobbleDark = finalize(cbC, 12, 12);
  const bumpCobble = finalize(cbcB, 12, 12, false);

  // 4. Heavy gritty concrete with sharp panel seams & stains
  const coC = makePixelNoiseCanvas(512, 6, 5, 51, (n, f) => {
    const base = 46 + n * 42 + (f - 0.5) * 32;
    return [base + 2, base + 2, base];
  });
  const co = coC.getContext('2d')!;
  for (let y = 0; y < 512; y += 128) {
    co.fillStyle = 'rgba(6,7,6,0.72)';
    co.fillRect(0, y, 512, 4);
  }
  for (let x = 0; x < 512; x += 128) {
    co.fillStyle = 'rgba(6,7,6,0.52)';
    co.fillRect(x, 0, 3, 512);
  }
  addDrips(co, 512, 512, 120, 'rgba(6,7,5,0.45)');
  addCracks(co, 512, 512, 18, 0.72);
  bakePixelGrain(co, 512, 512, 26, 1.22, 53);
  const concreteGrime = finalize(coC, 2, 2);

  // 5. Heavy Cry of Fear roughcast pitted stucco wall + DEEP bump (exact 0a5cb909...jpg!)
  const stC = makePixelNoiseCanvas(512, 16, 5, 61, (n, f) => {
    const pit = Math.pow(n, 1.45);
    const v = 28 + pit * 92 + (f - 0.5) * 44;
    return [v + 6, v + 3, v - 4];
  });
  const stCtx = stC.getContext('2d')!;
  addDrips(stCtx, 512, 512, 70, 'rgba(10,9,6,0.38)');
  bakePixelGrain(stCtx, 512, 512, 34, 1.32, 67);
  const stuccoWall = finalize(stC, 2, 1);

  const stBC = makePixelNoiseCanvas(512, 16, 5, 61, (n, f) => {
    const pit = Math.pow(n, 1.8) * 240 + (f - 0.5) * 60;
    return [pit, pit, pit];
  });
  const bumpStucco = finalize(stBC, 2, 1, false);

  // 6. Fine uniform textured popcorn ceiling (exact 0a5cb909...jpg & 54441555...jpg, no blotches!)
  const pcC = makePixelNoiseCanvas(512, 42, 4, 71, (n, f) => {
    const grit = (n - 0.5) * 34 + (f - 0.5) * 46;
    const v = 54 + grit;
    return [v + 2, v + 1, v - 3];
  });
  bakePixelGrain(pcC.getContext('2d')!, 512, 512, 26, 1.18, 73);
  const popcornCeiling = finalize(pcC, 3, 9);

  // 7. Olive-moss underground tunnel ceramic tile + crisp deep tile grout bump!
  const makeTunnelTileBase = (withGraffiti: boolean): HTMLCanvasElement => {
    const tc = makePixelNoiseCanvas(512, 10, 4, 83, (n, f) => {
      const v = 50 + n * 34 + (f - 0.5) * 26;
      return [v * 0.94, v, v * 0.62];
    });
    const t = tc.getContext('2d')!;
    const tileS = 64;
    for (let y = 0; y < 512; y += tileS) {
      for (let x = 0; x < 512; x += tileS) {
        const shift = (hash2(x, y, 89) - 0.5) * 28;
        t.fillStyle = shift > 0 ? `rgba(175,180,120,${shift / 240})` : `rgba(8,10,5,${-shift / 120})`;
        t.fillRect(x + 3, y + 3, tileS - 6, tileS - 6);
        // Subtle bevel specular edge for flashlight
        t.fillStyle = 'rgba(205,210,160,0.12)';
        t.fillRect(x + 3, y + 3, tileS - 6, 2);
        t.fillRect(x + 3, y + 3, 2, tileS - 6);
      }
    }
    t.strokeStyle = 'rgba(4,5,3,0.95)';
    t.lineWidth = 4;
    for (let i = 0; i <= 512; i += tileS) {
      t.beginPath(); t.moveTo(i, 0); t.lineTo(i, 512); t.stroke();
      t.beginPath(); t.moveTo(0, i); t.lineTo(512, i); t.stroke();
    }
    addDrips(t, 512, 512, 90, 'rgba(6,8,3,0.44)');
    bakePixelGrain(t, 512, 512, 24, 1.24, 91);
    if (withGraffiti) addBlackGraffiti(t, 512, 512);
    return tc;
  };
  const tunnelTile = finalize(makeTunnelTileBase(false), 3, 1);
  const tunnelTileGraffiti = finalize(makeTunnelTileBase(true), 2, 1);

  const [tbC, tb] = makeCanvas(512, 512);
  tb.fillStyle = '#cfcfcf';
  tb.fillRect(0, 0, 512, 512);
  tb.strokeStyle = '#080808';
  tb.lineWidth = 5;
  for (let i = 0; i <= 512; i += 64) {
    tb.beginPath(); tb.moveTo(i, 0); tb.lineTo(i, 512); tb.stroke();
    tb.beginPath(); tb.moveTo(0, i); tb.lineTo(512, i); tb.stroke();
  }
  bakePixelGrain(tb, 512, 512, 28, 1.25, 97);
  const bumpTile = finalize(tbC, 3, 1, false);

  // 8. Gritty cracked tunnel floor with dark litter
  const tfC = makePixelNoiseCanvas(512, 14, 5, 103, (n, f) => {
    const v = 30 + n * 44 + (f - 0.5) * 34;
    return [v + 3, v + 2, v - 4];
  });
  const tf = tfC.getContext('2d')!;
  tf.strokeStyle = 'rgba(4,5,3,0.75)';
  tf.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    tf.beginPath(); tf.moveTo(i, 0); tf.lineTo(i, 512); tf.stroke();
    tf.beginPath(); tf.moveTo(0, i); tf.lineTo(512, i); tf.stroke();
  }
  addCracks(tf, 512, 512, 18, 0.7);
  bakePixelGrain(tf, 512, 512, 28, 1.22, 107);
  const tunnelFloor = finalize(tfC, 2, 8);

  // 9. Razor-sharp crushed granite railway ballast gravel + paired bump!
  const blC = makePixelNoiseCanvas(512, 32, 4, 113, (n, f) => {
    const stone = (n * 0.55 + f * 0.45);
    const v = 22 + stone * 68;
    return [v + 6, v + 1, v - 6];
  });
  bakePixelGrain(blC.getContext('2d')!, 512, 512, 48, 1.38, 127);
  const ballastDark = finalize(blC, 6, 22);

  const blBC = makePixelNoiseCanvas(512, 32, 4, 113, (n, f) => {
    const v = (n * 0.5 + f * 0.5) * 255;
    return [v, v, v];
  });
  const bumpBallast = finalize(blBC, 6, 22, false);

  // 10. Cry of Fear crisp forest dirt with pine needles & scattered dead leaves (exact 1c93ed8e...jpg!)
  const fdC = makePixelNoiseCanvas(512, 18, 5, 131, (n, f) => {
    const v = 24 + n * 44 + (f - 0.5) * 32;
    return [v * 0.95, v * 0.88, v * 0.62];
  });
  const fd = fdC.getContext('2d')!;
  // Scattered dry brown/ochre leaves & twigs
  for (let i = 0; i < 650; i++) {
    const lx = Math.random() * 512;
    const ly = Math.random() * 512;
    const isTwig = Math.random() > 0.65;
    fd.save();
    fd.translate(lx, ly);
    fd.rotate(Math.random() * Math.PI * 2);
    if (isTwig) {
      fd.fillStyle = Math.random() > 0.5 ? 'rgba(65,52,32,0.85)' : 'rgba(26,22,14,0.88)';
      fd.fillRect(-6, -0.7, 12 + Math.random() * 10, 1.4);
    } else {
      fd.fillStyle = Math.random() > 0.45 ? 'rgba(92,70,40,0.82)' : 'rgba(54,48,26,0.82)';
      fd.beginPath();
      fd.ellipse(0, 0, 2 + Math.random() * 4.5, 1.2 + Math.random() * 2.2, 0, 0, Math.PI * 2);
      fd.fill();
    }
    fd.restore();
  }
  bakePixelGrain(fd, 512, 512, 30, 1.24, 137);
  const forestDirt = finalize(fdC, 12, 12);

  // 11. Weathered Luchesa yellow siding + brighter horizontal booth siding (exact image_3c716df1.png!)
  const makeYellowSiding = (hexBase: string, grimeAlpha: number): THREE.CanvasTexture => {
    const [ysC, ys] = makeCanvas(512, 512);
    ys.fillStyle = hexBase;
    ys.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 14) {
      ys.fillStyle = x % 28 === 0 ? 'rgba(0,0,0,0.34)' : 'rgba(235,220,140,0.12)';
      ys.fillRect(x, 0, 4, 512);
    }
    addDrips(ys, 512, 512, 85, `rgba(12,10,4,${grimeAlpha})`);
    bakePixelGrain(ys, 512, 512, 24, 1.22, 149);
    return finalize(ysC, 2, 1);
  };
  const yellowSidingGrime = makeYellowSiding('#7b6e34', 0.42);

  const [ybC, yb] = makeCanvas(512, 512);
  yb.fillStyle = '#b49c36';
  yb.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 22) {
    yb.fillStyle = 'rgba(0,0,0,0.38)';
    yb.fillRect(0, y, 512, 3);
    yb.fillStyle = 'rgba(245,232,145,0.16)';
    yb.fillRect(0, y + 3, 512, 2);
  }
  addDrips(yb, 512, 512, 55, 'rgba(18,14,4,0.32)');
  bakePixelGrain(yb, 512, 512, 22, 1.2, 151);
  const yellowBoothSiding = finalize(ybC, 1, 1);

  // 12. Dark cobalt polycarbonate canopy & corrugated blue barrier (image_3c716df1.png!)
  const [bpC, bp] = makeCanvas(512, 512);
  bp.fillStyle = '#193259';
  bp.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 22) {
    bp.fillStyle = 'rgba(150,185,230,0.11)';
    bp.fillRect(x, 0, 3, 512);
    bp.fillStyle = 'rgba(0,0,0,0.52)';
    bp.fillRect(x + 19, 0, 3, 512);
  }
  addDrips(bp, 512, 512, 65, 'rgba(4,6,10,0.48)');
  bakePixelGrain(bp, 512, 512, 20, 1.18, 157);
  const bluePolyDark = finalize(bpC, 3, 2);

  const [bbC, bb] = makeCanvas(512, 256);
  bb.fillStyle = '#153b73';
  bb.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 16) {
    bb.fillStyle = 'rgba(0,0,0,0.4)';
    bb.fillRect(x, 0, 4, 256);
    bb.fillStyle = 'rgba(150,190,245,0.12)';
    bb.fillRect(x + 4, 0, 2, 256);
  }
  bakePixelGrain(bb, 512, 256, 20, 1.2, 163);
  const blueBarrier = finalize(bbC, 4, 1);

  // 13. Crimson LED clock frozen at 03:14
  const [ckC, ck] = makeCanvas(256, 96);
  ck.fillStyle = '#070404';
  ck.fillRect(0, 0, 256, 96);
  ck.strokeStyle = '#252121';
  ck.lineWidth = 8;
  ck.strokeRect(4, 4, 248, 88);
  ck.fillStyle = '#ee241c';
  ck.font = 'bold 64px "IBM Plex Mono", monospace';
  ck.textAlign = 'center';
  ck.textBaseline = 'middle';
  ck.shadowColor = '#c9120c';
  ck.shadowBlur = 12;
  ck.fillText('03:14', 128, 52);
  const ledClock0314 = finalize(ckC, 1, 1);

  // 14. Station sign «СТАНЦЫЯ ЛУЧОСА · ВІЦЕБСК»
  const [snC, sn] = makeCanvas(512, 96);
  sn.fillStyle = '#12294d';
  sn.fillRect(0, 0, 512, 96);
  sn.strokeStyle = '#9aa0a6';
  sn.lineWidth = 6;
  sn.strokeRect(6, 6, 500, 84);
  sn.fillStyle = '#dad8cf';
  sn.font = 'bold 34px "Oswald", sans-serif';
  sn.textAlign = 'center';
  sn.textBaseline = 'middle';
  sn.fillText('СТАНЦЫЯ ЛУЧОСА · ВІЦЕБСК', 256, 51);
  bakePixelGrain(sn, 512, 96, 18, 1.18, 167);
  const stationSign = finalize(snC, 1, 1);

  // 15. Glowing green «ВЫХОД» sign (matching 0a5cb909...jpg!)
  const [exC, ex] = makeCanvas(256, 96);
  ex.fillStyle = '#18b85b';
  ex.fillRect(0, 0, 256, 96);
  ex.strokeStyle = '#eafff2';
  ex.lineWidth = 8;
  ex.strokeRect(8, 8, 240, 80);
  ex.fillStyle = '#f2fff7';
  ex.font = 'bold 46px "Oswald", sans-serif';
  ex.textAlign = 'center';
  ex.textBaseline = 'middle';
  ex.fillText('ВЫХОД →', 128, 50);
  const exitSign = finalize(exC, 1, 1, true, true);

  // 16. Dirty crumpled newspaper prop (exact 0a5cb909...jpg!)
  const [npC, np] = makeCanvas(256, 320);
  np.fillStyle = '#7e7a6d';
  np.fillRect(0, 0, 256, 320);
  np.fillStyle = '#201e1a';
  np.fillRect(18, 18, 220, 32);
  np.fillStyle = '#38342e';
  np.fillRect(18, 66, 102, 86);
  for (let y = 68; y < 296; y += 11) {
    np.fillStyle = 'rgba(26,24,20,0.72)';
    const sx = y < 160 ? 132 : 18;
    np.fillRect(sx, y, y < 160 ? 104 : 220, 5);
  }
  bakePixelGrain(np, 256, 320, 32, 1.24, 173);
  const newspaper = finalize(npC, 1, 1);

  // 17. Crisp dark Baroque Ratusha facade
  const [rwC, rw] = makeCanvas(512, 512);
  rw.fillStyle = '#686152';
  rw.fillRect(0, 0, 512, 512);
  rw.fillStyle = '#7e796e';
  rw.fillRect(0, 0, 512, 26);
  rw.fillRect(0, 240, 512, 18);
  rw.fillRect(0, 480, 512, 32);
  for (let i = 0; i < 4; i++) {
    const px = i * 128;
    rw.fillStyle = '#7c786e';
    rw.fillRect(px, 0, 18, 512);
    rw.fillRect(px + 110, 0, 18, 512);
    for (const wy of [60, 292]) {
      const cx = px + 64;
      rw.fillStyle = '#827e74';
      rw.fillRect(cx - 28, wy + 20, 56, 132);
      rw.beginPath(); rw.arc(cx, wy + 20, 28, Math.PI, 0); rw.fill();
      const glow = (i + wy) % 7 === 0;
      rw.fillStyle = glow ? '#4f3f22' : '#080b0e';
      rw.fillRect(cx - 21, wy + 22, 42, 124);
      rw.beginPath(); rw.arc(cx, wy + 22, 21, Math.PI, 0); rw.fill();
      rw.fillStyle = '#5c5950';
      rw.fillRect(cx - 2, wy + 2, 4, 144);
      rw.fillRect(cx - 21, wy + 62, 42, 4);
      rw.fillRect(cx - 21, wy + 104, 42, 4);
    }
  }
  addDrips(rw, 512, 512, 95, 'rgba(8,7,5,0.48)');
  bakePixelGrain(rw, 512, 512, 26, 1.24, 179);
  const ratushaWallDark = finalize(rwC, 2, 1);

  // 18. Ratusha clock dial stopped at 03:14
  const [rcC, rc] = makeCanvas(256, 256);
  rc.fillStyle = '#bbb5a2';
  rc.beginPath(); rc.arc(128, 128, 120, 0, Math.PI * 2); rc.fill();
  rc.strokeStyle = '#181612';
  rc.lineWidth = 10;
  rc.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    rc.beginPath();
    rc.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
    rc.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    rc.strokeStyle = '#11100c';
    rc.lineWidth = 6;
    rc.stroke();
  }
  const hAngle = ((3 + 14 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  rc.beginPath(); rc.moveTo(128, 128);
  rc.lineTo(128 + Math.cos(hAngle) * 58, 128 + Math.sin(hAngle) * 58);
  rc.strokeStyle = '#0e0c09'; rc.lineWidth = 10; rc.stroke();
  const mAngle = (14 / 60) * Math.PI * 2 - Math.PI / 2;
  rc.beginPath(); rc.moveTo(128, 128);
  rc.lineTo(128 + Math.cos(mAngle) * 86, 128 + Math.sin(mAngle) * 86);
  rc.strokeStyle = '#851a18'; rc.lineWidth = 6; rc.stroke();
  bakePixelGrain(rc, 256, 256, 20, 1.2, 181);
  const ratushaClockDial = finalize(rcC, 1, 1);

  // 19. Crisp Soviet panel wall blocks
  const [pnC, pn] = makeCanvas(512, 512);
  pn.fillStyle = '#40454a';
  pn.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const px = c * 85;
      const py = r * 85;
      pn.strokeStyle = '#121518';
      pn.lineWidth = 4;
      pn.strokeRect(px, py, 85, 85);
      const lit = (r * 7 + c * 13) % 15 === 0;
      pn.fillStyle = lit ? '#8c692e' : '#080a0d';
      pn.fillRect(px + 22, py + 20, 40, 44);
      pn.fillStyle = '#1f2326';
      pn.fillRect(px + 41, py + 20, 3, 44);
      pn.fillRect(px + 22, py + 38, 40, 3);
    }
  }
  addDrips(pn, 512, 512, 110, 'rgba(6,7,8,0.52)');
  bakePixelGrain(pn, 512, 512, 26, 1.26, 191);
  const panelWallDark = finalize(pnC, 2, 1);

  // 20. White stucco dark + Slate roof + Water
  const wsC = makePixelNoiseCanvas(512, 10, 5, 193, (n, f) => {
    const v = 86 + n * 40 + (f - 0.5) * 30;
    return [v + 2, v, v - 5];
  });
  addDrips(wsC.getContext('2d')!, 512, 512, 95, 'rgba(15,13,10,0.4)');
  bakePixelGrain(wsC.getContext('2d')!, 512, 512, 24, 1.2, 197);
  const whiteStuccoDark = finalize(wsC, 2, 1);

  const srC = makePixelNoiseCanvas(512, 14, 4, 199, (n, f) => {
    const v = 26 + n * 28 + (f - 0.5) * 20;
    return [v, v + 8, v + 6];
  });
  const sr = srC.getContext('2d')!;
  for (let x = 0; x < 512; x += 22) {
    sr.fillStyle = 'rgba(0,0,0,0.48)';
    sr.fillRect(x, 0, 3, 512);
  }
  bakePixelGrain(sr, 512, 512, 22, 1.2, 211);
  const slateRoofDark = finalize(srC, 3, 2);

  const [wtC, wt] = makeCanvas(512, 512);
  wt.fillStyle = '#06080a';
  wt.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 200; i++) {
    wt.fillStyle = `rgba(110,126,140,${0.03 + Math.random() * 0.05})`;
    wt.fillRect(Math.random() * 512, Math.random() * 512, 32 + Math.random() * 90, 2);
  }
  const waterBlack = finalize(wtC, 4, 4);

  // 21. Crisp rough furrowed tree bark + bump (1c93ed8e...jpg!)
  const bkC = makePixelNoiseCanvas(256, 10, 5, 223, (n, f, x) => {
    const furrow = Math.sin(x * 0.35 + n * 5) * 0.5 + 0.5;
    const v = 16 + furrow * 36 + (f - 0.5) * 26;
    return [v + 6, v + 2, v - 4];
  });
  bakePixelGrain(bkC.getContext('2d')!, 256, 512, 28, 1.32, 227);
  const barkDark = finalize(bkC, 1, 2);

  const bkBC = makePixelNoiseCanvas(256, 10, 5, 223, (n, f, x) => {
    const v = (Math.sin(x * 0.35 + n * 5) * 0.5 + 0.5) * 220 + (f - 0.5) * 55;
    return [v, v, v];
  });
  const bumpBark = finalize(bkBC, 1, 2, false);

  // 22. Alpha-cutout Cry of Fear SPURCE pine branch card (NO more cardboard cones!)
  const [spC, sp] = makeCanvas(256, 256);
  sp.clearRect(0, 0, 256, 256);
  // Central dark woody branch stem
  sp.strokeStyle = '#1b140d';
  sp.lineWidth = 6;
  sp.beginPath();
  sp.moveTo(128, 252);
  sp.lineTo(128, 16);
  sp.stroke();
  // Radiating dark spruce twigs + sharp needle tufts
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const sy = 236 - t * 212;
    const span = (1 - t * 0.72) * 116;
    for (const side of [-1, 1]) {
      const ex = 128 + side * span * (0.65 + Math.random() * 0.35);
      const ey = sy - 14 - Math.random() * 24;
      sp.strokeStyle = `rgb(${20 + Math.floor(Math.random() * 14)},${34 + Math.floor(Math.random() * 22)},${18 + Math.floor(Math.random() * 12)})`;
      sp.lineWidth = 3.2;
      sp.beginPath(); sp.moveTo(128, sy); sp.lineTo(ex, ey); sp.stroke();
      // Dense sharp needles along twig
      for (let nd = 0; nd < 22; nd++) {
        const u = nd / 21;
        const nx = 128 + (ex - 128) * u;
        const ny = sy + (ey - sy) * u;
        const g = 34 + Math.floor(Math.random() * 38);
        sp.strokeStyle = `rgba(${18 + Math.floor(g * 0.45)},${g + 8},${16 + Math.floor(g * 0.35)},0.95)`;
        sp.lineWidth = 1.8;
        const ang = (Math.random() - 0.5) * 1.9 + (side > 0 ? -0.4 : Math.PI + 0.4);
        sp.beginPath();
        sp.moveTo(nx, ny);
        sp.lineTo(nx + Math.cos(ang) * (9 + Math.random() * 11), ny + Math.sin(ang) * (9 + Math.random() * 11));
        sp.stroke();
      }
    }
  }
  const spruceBranch = finalize(spC, 1, 1, true, false);
  spruceBranch.wrapS = THREE.ClampToEdgeWrapping;
  spruceBranch.wrapT = THREE.ClampToEdgeWrapping;

  // 23. Alpha-cutout bare autumn birch/aspen twigs (real Luchesa photo image_3c716df1.png!)
  const [atC, at] = makeCanvas(256, 256);
  at.clearRect(0, 0, 256, 256);
  const drawBranch = (x: number, y: number, ang: number, len: number, width: number, depth: number) => {
    if (depth <= 0 || len < 8) return;
    const nx = x + Math.cos(ang) * len;
    const ny = y + Math.sin(ang) * len;
    at.strokeStyle = depth > 2 ? '#1e1913' : '#2d241a';
    at.lineWidth = width;
    at.beginPath(); at.moveTo(x, y); at.lineTo(nx, ny); at.stroke();
    if (depth <= 2) {
      // Sparse dead autumn russet-ochre leaf remnants
      for (let l = 0; l < 4; l++) {
        at.fillStyle = Math.random() > 0.5 ? 'rgba(98,74,28,0.88)' : 'rgba(68,52,24,0.82)';
        at.beginPath();
        at.ellipse(nx + (Math.random() - 0.5) * 16, ny + (Math.random() - 0.5) * 16, 4.5, 2.5, Math.random() * Math.PI, 0, Math.PI * 2);
        at.fill();
      }
    }
    drawBranch(nx, ny, ang - 0.42 - Math.random() * 0.25, len * 0.72, width * 0.68, depth - 1);
    drawBranch(nx, ny, ang + 0.38 + Math.random() * 0.25, len * 0.7, width * 0.68, depth - 1);
  };
  drawBranch(128, 252, -Math.PI / 2, 74, 6.5, 4);
  const autumnTwigBranch = finalize(atC, 1, 1);
  autumnTwigBranch.wrapS = THREE.ClampToEdgeWrapping;
  autumnTwigBranch.wrapT = THREE.ClampToEdgeWrapping;

  // 24. Corrugated weathered oxidized iron & blood-mottled flesh & grimy hospital gown
  const rmC = makePixelNoiseCanvas(512, 18, 5, 229, (n, f, x) => {
    const rib = Math.sin((x / 512) * Math.PI * 2 * 26) * 10;
    const ox = Math.max(0, n - 0.42) * 1.15;
    const r = 34 + rib + n * 24 + ox * 42 + (f - 0.5) * 26;
    const g = 26 + rib * 0.7 + n * 18 + ox * 14 + (f - 0.5) * 18;
    const b = 22 + rib * 0.5 + n * 14 + (f - 0.5) * 16;
    return [r, g, b];
  });
  addDrips(rmC.getContext('2d')!, 512, 512, 130, 'rgba(8,5,3,0.48)');
  bakePixelGrain(rmC.getContext('2d')!, 512, 512, 24, 1.2, 233);
  const rustHeavy = finalize(rmC, 2, 1);

  const bfC = makePixelNoiseCanvas(256, 12, 4, 239, (n, f) => {
    const blood = n > 0.66;
    if (blood) return [96 + (f - 0.5) * 26, 14, 14];
    const v = 108 + n * 26 + (f - 0.5) * 24;
    return [v, v - 8, v - 14];
  });
  bakePixelGrain(bfC.getContext('2d')!, 256, 256, 24, 1.22, 241);
  const bloodFlesh = finalize(bfC, 1, 1);

  const bdC = makePixelNoiseCanvas(256, 12, 4, 251, (n, f, x, y) => {
    const fold = Math.sin((x / 256) * Math.PI * 2 * 7 + n * 1.8) * 14;
    const bottomGrime = Math.pow(y / 256, 1.5) * 62;
    const bloodShoulder = Math.hypot(x - 66, y - 56) < 42 && n > 0.36;
    const bloodChest = Math.hypot(x - 134, y - 108) < 32 && n > 0.48;
    const bloodHem = y > 175 && n > 0.62;
    if (bloodShoulder || bloodChest || bloodHem) return [88 + (f - 0.5) * 28, 16, 14];
    const v = 122 + fold - bottomGrime + (n - 0.5) * 32 + (f - 0.5) * 24;
    return [v, v - 5, v - 14];
  });
  const bdCtx = bdC.getContext('2d')!;
  bdCtx.fillStyle = 'rgba(22,18,14,0.68)';
  bdCtx.fillRect(0, 118, 256, 14);
  addDrips(bdCtx, 256, 256, 45, 'rgba(32,20,16,0.34)');
  bakePixelGrain(bdCtx, 256, 256, 22, 1.22, 257);
  const bloodyDress = finalize(bdC, 1, 1);

  // 25. Pitch-black moody storm sky (matching cf0341fd...jpg!)
  const [skC, sk] = makeCanvas(1024, 512);
  const sg = sk.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0.0, '#040507');
  sg.addColorStop(0.45, '#0b0e13');
  sg.addColorStop(0.75, '#191d23');
  sg.addColorStop(1.0, '#07080a');
  sk.fillStyle = sg;
  sk.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 220; i++) {
    const cx = Math.random() * 1024;
    const cy = Math.random() * 440;
    const rad = 40 + Math.random() * 150;
    const cg = sk.createRadialGradient(cx, cy, 4, cx, cy, rad);
    cg.addColorStop(0, Math.random() > 0.48 ? 'rgba(48,54,62,0.16)' : 'rgba(2,3,4,0.32)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    sk.fillStyle = cg;
    sk.beginPath();
    sk.ellipse(cx, cy, rad * 1.9, rad * 0.48, (Math.random() - 0.5) * 0.15, 0, Math.PI * 2);
    sk.fill();
  }
  const stormSky = finalize(skC, 1, 1);

  // 26. Photo-accurate Sony Ericsson W610i dark keypad texture (0a5cb909...jpg!)
  const [kpC, kp] = makeCanvas(192, 192);
  kp.fillStyle = '#090a0c';
  kp.fillRect(0, 0, 192, 192);
  // Subtle curved glossy black face
  kp.strokeStyle = '#1b1d22';
  kp.lineWidth = 4;
  kp.strokeRect(4, 4, 184, 184);
  // Soft keys & glowing orange center D-pad ring
  kp.strokeStyle = '#e87e22';
  kp.lineWidth = 5;
  kp.beginPath(); kp.arc(96, 38, 22, 0, Math.PI * 2); kp.stroke();
  kp.fillStyle = '#d9761e';
  kp.beginPath(); kp.arc(96, 38, 10, 0, Math.PI * 2); kp.fill();
  // Corner function buttons
  kp.strokeStyle = '#e07a22';
  kp.lineWidth = 2.5;
  for (const [cx, cy] of [[32, 34], [160, 34], [32, 62], [160, 62]]) {
    kp.beginPath(); kp.arc(cx, cy, 10, 0, Math.PI * 2); kp.stroke();
  }
  // Crisp backlit orange keypad digits 1..9, *, 0, #
  const rows = [
    ['1', '2 ABC', '3 DEF'],
    ['4 GHI', '5 JKL', '6 MNO'],
    ['7 PQRS', '8 TUV', '9 WXYZ'],
    ['* +', '0 _', '#'],
  ];
  kp.font = 'bold 14px "IBM Plex Mono", monospace';
  kp.textAlign = 'center';
  kp.textBaseline = 'middle';
  rows.forEach((r, ri) => {
    const y = 92 + ri * 24;
    r.forEach((label, ci) => {
      const x = 36 + ci * 60;
      kp.fillStyle = '#141518';
      kp.fillRect(x - 24, y - 9, 48, 18);
      kp.fillStyle = '#f08b32';
      kp.shadowColor = '#d66914';
      kp.shadowBlur = 4;
      kp.fillText(label, x, y);
      kp.shadowBlur = 0;
    });
  });
  const phoneKeypadTex = finalize(kpC, 1, 1, true, true);

  // 27. Dynamic pale cold backlit LCD screen texture
  const [phoneScreenCanvas, phoneScreenCtx] = makeCanvas(192, 224);
  const phoneScreenTex = new THREE.CanvasTexture(phoneScreenCanvas);
  phoneScreenTex.colorSpace = THREE.SRGBColorSpace;
  phoneScreenTex.minFilter = THREE.LinearFilter;
  phoneScreenTex.magFilter = THREE.NearestFilter;
  all.push(phoneScreenTex);

  const updatePhoneScreen = (sender: string, text: string, time: string, battery: number) => {
    const ctx = phoneScreenCtx;
    ctx.fillStyle = '#d3dfd9';
    ctx.fillRect(0, 0, 192, 224);
    ctx.fillStyle = '#8b9991';
    ctx.fillRect(0, 0, 192, 24);
    ctx.fillStyle = '#151916';
    ctx.font = 'bold 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(time, 8, 17);
    ctx.strokeStyle = '#151916';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(150, 6, 30, 12);
    ctx.fillRect(152, 8, Math.max(0, Math.round((battery / 100) * 26)), 8);

    ctx.fillStyle = '#191f1a';
    ctx.font = 'bold 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(sender, 96, 48);
    ctx.fillRect(14, 56, 164, 2);

    ctx.textAlign = 'left';
    ctx.font = '14px "IBM Plex Mono", monospace';
    const words = text.split(' ');
    let line = '';
    let y = 78;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 164) {
        ctx.fillText(line, 14, y);
        line = w;
        y += 20;
        if (y > 184) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 188) ctx.fillText(line, 14, y);

    ctx.fillStyle = '#7e8d84';
    ctx.fillRect(0, 196, 192, 28);
    ctx.fillStyle = '#111412';
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText('TAB Читать', 8, 215);
    ctx.textAlign = 'right';
    ctx.fillText('F Свет', 184, 215);
    phoneScreenTex.needsUpdate = true;
  };
  updatePhoneScreen('Мама', 'Где ты? Последний поезд уже прошёл. Возвращайся скорее, на улице темно.', '03:14', 100);

  // 28. Soft contact shadow disc
  const [shC, sh] = makeCanvas(128, 128);
  const shG = sh.createRadialGradient(64, 64, 6, 64, 64, 60);
  shG.addColorStop(0, 'rgba(0,0,0,0.88)');
  shG.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  shG.addColorStop(1, 'rgba(0,0,0,0)');
  sh.fillStyle = shG;
  sh.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  all.push(contactShadow);

  return {
    asphaltWet,
    crosswalk,
    cobbleDark,
    bumpCobble,
    concreteGrime,
    stuccoWall,
    bumpStucco,
    popcornCeiling,
    tunnelTile,
    tunnelTileGraffiti,
    bumpTile,
    tunnelFloor,
    ballastDark,
    bumpBallast,
    forestDirt,
    yellowSidingGrime,
    yellowBoothSiding,
    bluePolyDark,
    blueBarrier,
    ledClock0314,
    stationSign,
    exitSign,
    newspaper,
    ratushaWallDark,
    ratushaClockDial,
    panelWallDark,
    whiteStuccoDark,
    slateRoofDark,
    waterBlack,
    barkDark,
    bumpBark,
    spruceBranch,
    autumnTwigBranch,
    rustHeavy,
    bloodFlesh,
    bloodyDress,
    stormSky,
    phoneKeypadTex,
    phoneScreenCanvas,
    phoneScreenCtx,
    phoneScreenTex,
    contactShadow,
    updatePhoneScreen,
    disposeAll: () => {
      for (const t of all) t.dispose();
    },
  };
}
