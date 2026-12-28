import * as THREE from 'three';

export interface ProceduralPbrSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

const textureCache = new Map<string, ProceduralPbrSet>();

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Deterministic PRNG for procedural grain and plaster noise. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Warm French oak plank flooring texture set (color + grain bump + satin roughness). */
export function getWoodPlankTextures(repeatX = 5, repeatY = 5): ProceduralPbrSet {
  const key = `wood-${repeatX}-${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = mulberry32(4219);
  const planks = 6;
  const plankH = size / planks;

  for (let row = 0; row < planks; row += 1) {
    const y0 = row * plankH;
    const baseHue = 29 + (rand() - 0.5) * 4;
    const baseSat = 30 + (rand() - 0.5) * 6;
    const baseLit = 52 + (rand() - 0.5) * 9;

    ctx.fillStyle = `hsl(${baseHue}, ${baseSat}%, ${baseLit}%)`;
    ctx.fillRect(0, y0, size, plankH);

    rCtx.fillStyle = `rgb(${155 + Math.round(rand() * 25)}, ${155 + Math.round(rand() * 25)}, ${155 + Math.round(rand() * 25)})`;
    rCtx.fillRect(0, y0, size, plankH);

    bCtx.fillStyle = 'rgb(142, 142, 142)';
    bCtx.fillRect(0, y0, size, plankH);

    // Subtle lengthwise oak fibers
    for (let s = 0; s < 58; s += 1) {
      const sy = y0 + rand() * plankH;
      const alpha = 0.04 + rand() * 0.08;
      ctx.fillStyle = rand() > 0.45 ? `rgba(88, 59, 34, ${alpha})` : `rgba(218, 192, 158, ${alpha * 0.7})`;
      ctx.fillRect(0, sy, size, 1 + rand() * 2.2);

      bCtx.fillStyle = `rgba(95, 95, 95, ${alpha * 1.4})`;
      bCtx.fillRect(0, sy, size, 1.2);
    }

    // Horizontal bevel seam
    ctx.fillStyle = 'rgba(65, 44, 26, 0.42)';
    ctx.fillRect(0, y0, size, 2);
    bCtx.fillStyle = 'rgb(55, 55, 55)';
    bCtx.fillRect(0, y0, size, 2.5);

    // Staggered vertical end joint
    const jointX = ((row * 197 + 110) % (size - 80)) + 40;
    ctx.fillRect(jointX, y0, 2, plankH);
    bCtx.fillRect(jointX, y0, 2.5, plankH);
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Warm cream limewash / Venetian plaster wall PBR texture set. */
export function getPlasterWallTextures(repeatX = 3, repeatY = 2): ProceduralPbrSet {
  const key = `plaster-${repeatX}-${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#F3ECE0';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(9012);
  for (let i = 0; i < 420; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 24;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255, 251, 244, 0.08)' : 'rgba(218, 206, 186, 0.09)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = bright ? 'rgba(155, 155, 155, 0.08)' : 'rgba(105, 105, 105, 0.08)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    bCtx.fill();
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Honed warm champagne & travertine marble texture for gallery floor & pedestals. */
export function getMarbleTextures(repeatX = 3, repeatY = 6): ProceduralPbrSet {
  const key = `marble-${repeatX}-${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#EAE2D4';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(75, 75, 75)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(132, 132, 132)';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(7331);
  // Subtle organic mineral veins
  for (let v = 0; v < 22; v += 1) {
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(176, 158, 132, 0.25)' : 'rgba(255, 252, 246, 0.35)';
    ctx.lineWidth = 0.8 + rand() * 2.4;
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 10; s += 1) {
      x += (rand() - 0.35) * 65;
      y += (rand() - 0.45) * 55;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Tile grout lines (2x2 large museum slabs)
  ctx.strokeStyle = 'rgba(175, 165, 148, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size / 2 - 2, size / 2 - 2);
  ctx.strokeRect(size / 2 + 1, 1, size / 2 - 2, size / 2 - 2);
  ctx.strokeRect(1, size / 2 + 1, size / 2 - 2, size / 2 - 2);
  ctx.strokeRect(size / 2 + 1, size / 2 + 1, size / 2 - 2, size / 2 - 2);

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Woven linen/bouclé fabric texture for sofa, pillows, area rug & raw canvas weave. */
export function getCanvasWeaveTextures(toneHex = '#EFE8DC', repeat = 6): ProceduralPbrSet {
  const key = `weave-${toneHex}-${repeat}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = toneHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
    ctx.fillRect(0, i, size, 1);
    ctx.fillRect(i, 0, 1, size);

    bCtx.fillStyle = 'rgba(205, 205, 205, 0.35)';
    bCtx.fillRect(0, i, size, 1.5);
    bCtx.fillStyle = 'rgba(75, 75, 75, 0.35)';
    bCtx.fillRect(i, 0, 1.5, size);
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeat, repeat, true),
    bumpMap: configureTexture(bumpCanvas, repeat, repeat, false),
  };
  textureCache.set(key, result);
  return result;
}

const haloCache = new Map<string, THREE.CanvasTexture>();

/** Soft exponential wall-wash halo alpha texture eliminating hard geometric light edges. */
export function getSoftHaloTexture(): THREE.CanvasTexture {
  const cached = haloCache.get('soft-halo');
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 245, 218, 0.52)');
  grad.addColorStop(0.45, 'rgba(255, 243, 212, 0.22)');
  grad.addColorStop(0.85, 'rgba(255, 242, 208, 0.04)');
  grad.addColorStop(1, 'rgba(255, 242, 208, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  haloCache.set('soft-halo', tex);
  return tex;
}

const extraTextureCache = new Map<string, THREE.CanvasTexture>();

/** Angled sunlit window beam & dappled foliage shadow pattern for the central plaster wall. */
export function getSunlitWindowBeamTexture(): THREE.CanvasTexture {
  const cached = extraTextureCache.get('sunlit-beam');
  if (cached) return cached;

  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  // Diagonal afternoon sun trapezoid cast from right-side glass doors
  const beamGrad = ctx.createLinearGradient(width, 60, 40, height);
  beamGrad.addColorStop(0, 'rgba(255, 248, 228, 0.58)');
  beamGrad.addColorStop(0.55, 'rgba(255, 245, 220, 0.34)');
  beamGrad.addColorStop(1, 'rgba(255, 243, 212, 0)');

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.96, 40);
  ctx.lineTo(width, 40);
  ctx.lineTo(width, height * 0.96);
  ctx.lineTo(width * 0.08, height * 0.96);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical aluminum window mullion shadows breaking the beam
  ctx.fillStyle = 'rgba(182, 168, 145, 0.16)';
  ctx.fillRect(width * 0.52, 85, 10, height * 0.78);
  ctx.fillRect(width * 0.79, 45, 10, height * 0.85);

  // Soft organic leaf / tree-branch shadow silhouettes inside the sunlit area
  const rand = mulberry32(3108);
  ctx.filter = 'blur(5px)';
  for (let i = 0; i < 42; i += 1) {
    const cx = width * 0.42 + rand() * (width * 0.52);
    const cy = height * 0.34 + rand() * (height * 0.54);
    const rx = 5 + rand() * 14;
    const ry = 3 + rand() * 7;
    const rot = -0.6 + rand() * 0.9;
    ctx.fillStyle = `rgba(148, 134, 112, ${0.07 + rand() * 0.08})`;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  extraTextureCache.set('sunlit-beam', tex);
  return tex;
}

/** Soft downward gradient glow strip for architectural recessed ceiling LED cove light. */
export function getCoveGlowTexture(): THREE.CanvasTexture {
  const cached = extraTextureCache.get('cove-glow');
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(255, 240, 206, 0.72)');
  grad.addColorStop(0.18, 'rgba(255, 236, 198, 0.36)');
  grad.addColorStop(0.55, 'rgba(255, 234, 194, 0.09)');
  grad.addColorStop(1, 'rgba(255, 234, 194, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  extraTextureCache.set('cove-glow', tex);
  return tex;
}

/** Sunlit lush garden trees & bright daylight sky backdrop outside right-side glass doors. */
export function getOutdoorFoliageTexture(): THREE.CanvasTexture {
  const cached = extraTextureCache.get('outdoor-foliage');
  if (cached) return cached;

  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#EDF3F6');
  sky.addColorStop(0.58, '#F6F4E8');
  sky.addColorStop(1, '#CBD4BF');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const rand = mulberry32(8842);
  ctx.filter = 'blur(4px)';
  for (let i = 0; i < 160; i += 1) {
    const cx = rand() * width;
    const cy = height * 0.12 + rand() * (height * 0.85);
    const r = 12 + rand() * 34;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(136, 162, 92, 0.55)'
        : tone > 0.3
          ? 'rgba(89, 118, 63, 0.65)'
          : 'rgba(198, 212, 134, 0.48)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  extraTextureCache.set('outdoor-foliage', tex);
  return tex;
}

/** Vertical fluted golden oak wood slat texture for the round coffee table base. */
export function getFlutedWoodTexture(): ProceduralPbrSet {
  const key = 'fluted-wood';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const width = 512;
  const height = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  const slats = 48;
  const slatW = width / slats;
  const rand = mulberry32(5512);

  for (let i = 0; i < slats; i += 1) {
    const x = i * slatW;
    const lit = 48 + (rand() - 0.5) * 10;
    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, `hsl(30, 42%, ${lit - 14}%)`);
    grad.addColorStop(0.5, `hsl(31, 44%, ${lit + 6}%)`);
    grad.addColorStop(1, `hsl(29, 40%, ${lit - 16}%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, height);

    const bGrad = bCtx.createLinearGradient(x, 0, x + slatW, 0);
    bGrad.addColorStop(0, '#454545');
    bGrad.addColorStop(0.5, '#E8E8E8');
    bGrad.addColorStop(1, '#3D3D3D');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, slatW, height);
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, 2, 1, true),
    bumpMap: configureTexture(bumpCanvas, 2, 1, false),
  };
  textureCache.set(key, result);
  return result;
}
