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
