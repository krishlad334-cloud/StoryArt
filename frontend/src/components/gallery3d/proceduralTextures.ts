import * as THREE from 'three';

export interface ProceduralPbrSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface BotanicalLeafTextureSet {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, ProceduralPbrSet>();
const singleTextureCache = new Map<string, THREE.CanvasTexture>();
let leafTextureCache: BotanicalLeafTextureSet | null = null;

function isLowSpecClient(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (
    window.innerWidth < 768 ||
    (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) ||
    (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4)
  );
}

function getProceduralSize(desktopSize = 512): number {
  return isLowSpecClient() ? Math.min(256, desktopSize) : desktopSize;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy = isLowSpecClient() ? 2 : 4
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = anisotropy;
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Deterministic PRNG for procedural wood grain, fabric weave, and plaster variation. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Warm wide-plank natural honey oak flooring PBR set (albedo + grain bump + satin roughness). */
export function getWoodPlankTextures(repeatX = 5, repeatY = 5): ProceduralPbrSet {
  const key = `wood-${repeatX}-${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = getProceduralSize(512);
  const grainStrokeCount = size < 512 ? 32 : 72;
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
    const baseHue = 31 + (rand() - 0.5) * 4;
    const baseSat = 34 + (rand() - 0.5) * 7;
    const baseLit = 56 + (rand() - 0.5) * 8;

    ctx.fillStyle = `hsl(${baseHue}, ${baseSat}%, ${baseLit}%)`;
    ctx.fillRect(0, y0, size, plankH);

    // Satin lacquer roughness (105..138 -> ~0.41..0.54) so natural window light reflects softly
    const roughVal = 110 + Math.round(rand() * 26);
    rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
    rCtx.fillRect(0, y0, size, plankH);

    bCtx.fillStyle = 'rgb(140, 140, 140)';
    bCtx.fillRect(0, y0, size, plankH);

    // Organic oak grain waves along plank length
    for (let s = 0; s < grainStrokeCount; s += 1) {
      const sy = y0 + rand() * plankH;
      const alpha = 0.035 + rand() * 0.075;
      ctx.strokeStyle =
        rand() > 0.42
          ? `rgba(104, 70, 40, ${alpha})`
          : `rgba(229, 204, 168, ${alpha * 0.75})`;
      ctx.lineWidth = 0.9 + rand() * 2.0;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(
        size * 0.33,
        sy + (rand() - 0.5) * 5,
        size * 0.66,
        sy + (rand() - 0.5) * 5,
        size,
        sy + (rand() - 0.5) * 3
      );
      ctx.stroke();

      bCtx.strokeStyle = `rgba(98, 98, 98, ${alpha * 1.3})`;
      bCtx.lineWidth = 1.1;
      bCtx.beginPath();
      bCtx.moveTo(0, sy);
      bCtx.lineTo(size, sy);
      bCtx.stroke();
    }

    // Occasional subtle oak knot
    if (row % 2 === 0) {
      const kx = 70 + rand() * (size - 140);
      const ky = y0 + plankH * (0.3 + rand() * 0.4);
      const grad = ctx.createRadialGradient(kx, ky, 1, kx, ky, 8);
      grad.addColorStop(0, 'rgba(92, 62, 36, 0.36)');
      grad.addColorStop(1, 'rgba(92, 62, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Micro-bevel plank edge seam
    ctx.fillStyle = 'rgba(72, 48, 28, 0.36)';
    ctx.fillRect(0, y0, size, 1.8);
    bCtx.fillStyle = 'rgb(62, 62, 62)';
    bCtx.fillRect(0, y0, size, 2.2);
    rCtx.fillStyle = 'rgb(195, 195, 195)';
    rCtx.fillRect(0, y0, size, 2.2);

    // Staggered vertical plank end joint
    const jointX = ((row * 197 + 110) % (size - 80)) + 40;
    ctx.fillRect(jointX, y0, 1.8, plankH);
    bCtx.fillRect(jointX, y0, 2.2, plankH);
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Warm cream limewash / Venetian plaster wall PBR texture set with subtle organic troweled variation. */
export function getPlasterWallTextures(repeatX = 3, repeatY = 2): ProceduralPbrSet {
  const key = `plaster-${repeatX}-${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = getProceduralSize(512);
  const plasterSpotCount = size < 512 ? 220 : 650;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#F2EAE0';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(9012);
  for (let i = 0; i < plasterSpotCount; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 38;
    const bright = rand() > 0.48;
    const alpha = 0.03 + rand() * 0.04;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(
      0,
      bright ? `rgba(255, 251, 244, ${alpha})` : `rgba(216, 204, 184, ${alpha})`
    );
    grad.addColorStop(1, 'rgba(242, 234, 224, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = bright ? 'rgba(150, 150, 150, 0.05)' : 'rgba(110, 110, 110, 0.05)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.75, 0, Math.PI * 2);
    bCtx.fill();
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Honed warm champagne & travertine marble texture for coffee table / gallery surfaces. */
export function getMarbleTextures(repeatX = 2, repeatY = 2): ProceduralPbrSet {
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

  ctx.fillStyle = '#EFE7DA';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(72, 72, 72)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(132, 132, 132)';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(7331);
  for (let v = 0; v < 24; v += 1) {
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(176, 158, 132, 0.24)' : 'rgba(255, 252, 246, 0.34)';
    ctx.lineWidth = 0.8 + rand() * 2.2;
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

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Tactile bouclé & linen fabric weave texture for sofa, pillows & cushions. */
export function getCanvasWeaveTextures(toneHex = '#EFE8DC', repeat = 6): ProceduralPbrSet {
  const key = `weave-${toneHex}-${repeat}`;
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

  ctx.fillStyle = toneHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(6142);
  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.025)';
    ctx.fillRect(0, i, size, 1);
    ctx.fillRect(i, 0, 1, size);

    bCtx.fillStyle = 'rgba(195, 195, 195, 0.34)';
    bCtx.fillRect(0, i, size, 1.4);
    bCtx.fillStyle = 'rgba(75, 75, 75, 0.34)';
    bCtx.fillRect(i, 0, 1.4, size);
  }

  // Soft bouclé slub flecks
  for (let k = 0; k < 480; k += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright ? 'rgba(255, 252, 245, 0.16)' : 'rgba(145, 130, 110, 0.09)';
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 2);

    bCtx.fillStyle = bright ? 'rgba(215, 215, 215, 0.35)' : 'rgba(80, 80, 80, 0.3)';
    bCtx.fillRect(x, y, 2.5, 2.5);
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeat, repeat, true),
    bumpMap: configureTexture(bumpCanvas, repeat, repeat, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Textured woven wool & jute area carpet set for the beige living room rug. */
export function getRugWeaveTextures(repeatX = 12, repeatY = 9): ProceduralPbrSet {
  const key = `rug-${repeatX}-${repeatY}`;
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

  ctx.fillStyle = '#E6DDCC';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(2026);
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 6) {
      const shade = Math.round((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${228 + shade}, ${219 + shade}, ${202 + shade})`;
      ctx.fillRect(x + ((y / 4) % 2) * 3, y, 4.5, 2.6);

      const bump = 128 + shade * 2;
      bCtx.fillStyle = `rgb(${bump}, ${bump}, ${bump})`;
      bCtx.fillRect(x + ((y / 4) % 2) * 3, y, 4.5, 2.6);
    }
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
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

  const slats = 44;
  const slatW = width / slats;
  const rand = mulberry32(5512);

  for (let i = 0; i < slats; i += 1) {
    const x = i * slatW;
    const lit = 51 + (rand() - 0.5) * 9;
    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, `hsl(30, 38%, ${lit - 14}%)`);
    grad.addColorStop(0.5, `hsl(31, 40%, ${lit + 6}%)`);
    grad.addColorStop(1, `hsl(29, 36%, ${lit - 16}%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, height);

    const bGrad = bCtx.createLinearGradient(x, 0, x + slatW, 0);
    bGrad.addColorStop(0, '#424242');
    bGrad.addColorStop(0.5, '#E6E6E6');
    bGrad.addColorStop(1, '#3B3B3B');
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

/** Fine woven translucent voile texture for floor-to-ceiling sheer window curtains. */
export function getSheerCurtainTexture(): THREE.CanvasTexture {
  const key = 'sheer-voile';
  const cached = singleTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FCF9F2';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 2) {
    ctx.fillStyle = i % 4 === 0 ? 'rgba(235, 226, 210, 0.25)' : 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  const tex = configureTexture(canvas, 14, 10, true, 4);
  singleTextureCache.set(key, tex);
  return tex;
}

/** Soft downward gradient glow strip for architectural recessed ceiling LED cove light. */
export function getCoveGlowTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('cove-glow');
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(255, 241, 208, 0.68)');
  grad.addColorStop(0.22, 'rgba(255, 237, 198, 0.30)');
  grad.addColorStop(0.6, 'rgba(255, 235, 194, 0.07)');
  grad.addColorStop(1, 'rgba(255, 235, 194, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('cove-glow', tex);
  return tex;
}

/** Soft feathered radial sunlight bounce texture (eliminating any hard polygonal edges). */
export function getSoftSunPoolTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('soft-sun-pool');
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 246, 222, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 244, 214, 0.18)');
  grad.addColorStop(0.85, 'rgba(255, 242, 208, 0.04)');
  grad.addColorStop(1, 'rgba(255, 242, 208, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('soft-sun-pool', tex);
  return tex;
}

/** Soft exponential wall-wash halo alpha texture eliminating hard geometric light edges. */
export function getSoftHaloTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('soft-halo');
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
  singleTextureCache.set('soft-halo', tex);
  return tex;
}

/** Sunlit lush garden trees & bright warm daylight sky backdrop outside the right glass windows. */
export function getOutdoorFoliageTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('outdoor-foliage');
  if (cached) return cached;

  const width = getProceduralSize(512);
  const height = width;
  const foliageSpotCount = width < 512 ? 85 : 180;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#F4F8FA');
  sky.addColorStop(0.55, '#FAF6EA');
  sky.addColorStop(1, '#CED8C1');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const rand = mulberry32(8842);
  ctx.filter = 'blur(4px)';
  for (let i = 0; i < foliageSpotCount; i += 1) {
    const cx = rand() * width;
    const cy = height * 0.16 + rand() * (height * 0.8);
    const r = 12 + rand() * 34;
    const tone = rand();
    ctx.fillStyle =
      tone > 0.65
        ? 'rgba(142, 168, 98, 0.50)'
        : tone > 0.3
          ? 'rgba(92, 122, 68, 0.58)'
          : 'rgba(206, 219, 146, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('outdoor-foliage', tex);
  return tex;
}

/** Organic botanical leaf color + crisp silhouette alpha textures for natural plants & twigs. */
export function getBotanicalLeafTextures(): BotanicalLeafTextureSet {
  if (leafTextureCache) return leafTextureCache;

  const size = 128;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = size;
  alphaCanvas.height = size;
  const aCtx = alphaCanvas.getContext('2d')!;

  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#4B6747';
  ctx.fillRect(0, 0, size, size);

  // Tapered botanical leaf silhouette
  const drawLeafPath = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(size * 0.5, size * 0.94);
    c.bezierCurveTo(size * 0.14, size * 0.72, size * 0.18, size * 0.24, size * 0.5, size * 0.05);
    c.bezierCurveTo(size * 0.82, size * 0.24, size * 0.86, size * 0.72, size * 0.5, size * 0.94);
    c.closePath();
  };

  drawLeafPath(aCtx);
  aCtx.fillStyle = '#FFFFFF';
  aCtx.fill();

  const grad = ctx.createLinearGradient(0, size, size, 0);
  grad.addColorStop(0, '#365035');
  grad.addColorStop(0.55, '#4F6E4A');
  grad.addColorStop(1, '#6A885E');
  drawLeafPath(ctx);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle central midrib vein
  ctx.strokeStyle = 'rgba(165, 192, 145, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.92);
  ctx.lineTo(size * 0.5, size * 0.1);
  ctx.stroke();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.needsUpdate = true;

  leafTextureCache = { map, alphaMap };
  return leafTextureCache;
}

/** Smooth Gaussian-feathered rectangular drop-shadow texture for wall-mounted canvases. */
export function getCanvasDropShadowTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('canvas-drop-shadow');
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.filter = 'blur(22px)';
  ctx.fillStyle = 'rgba(26, 20, 14, 0.78)';
  ctx.fillRect(36, 36, size - 72, size - 72);
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('canvas-drop-shadow', tex);
  return tex;
}

/** Warm cream Calacatta-style polished gallery marble floor PBR set with mineral veining. */
export function getGalleryMarbleTextures(repeatX = 6, repeatY = 9): ProceduralPbrSet {
  const key = `gallery-marble-${repeatX}-${repeatY}`;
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

  ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(138, 138, 138)';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(64, 64, 64)'; // smooth polished stone finish (~0.25 roughness)
  rCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(7331);
  // Large-format 2x2 architectural slab grid
  const slabs = 2;
  const slabSize = size / slabs;

  for (let row = 0; row < slabs; row += 1) {
    for (let col = 0; col < slabs; col += 1) {
      const x0 = col * slabSize;
      const y0 = row * slabSize;
      const shade = 238 + Math.round((rand() - 0.5) * 8);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      ctx.fillRect(x0, y0, slabSize, slabSize);
    }
  }

  // Organic champagne & slate mineral veining across slabs
  for (let v = 0; v < 26; v += 1) {
    let px = rand() * size;
    let py = rand() * size;
    ctx.strokeStyle =
      v % 3 === 0 ? 'rgba(182, 166, 140, 0.24)' : 'rgba(155, 148, 136, 0.16)';
    ctx.lineWidth = 0.8 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let step = 0; step < 7; step += 1) {
      px += (rand() - 0.35) * 75;
      py += (rand() - 0.35) * 75;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Fine architectural hairline slab joints
  ctx.strokeStyle = 'rgba(176, 166, 148, 0.42)';
  ctx.lineWidth = 1.6;
  bCtx.strokeStyle = 'rgb(88, 88, 88)';
  bCtx.lineWidth = 2.0;
  rCtx.strokeStyle = 'rgb(165, 165, 165)';
  rCtx.lineWidth = 2.0;
  for (let k = 0; k < slabs; k += 1) {
    const pos = k * slabSize;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(pos, 0);
    bCtx.lineTo(pos, size);
    bCtx.moveTo(0, pos);
    bCtx.lineTo(size, pos);
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Soft 3-head downward ceiling spotlight scallop halo along gallery exhibition walls. */
export function getGallerySpotlightBeamTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('gallery-spotlight-beam-v3');
  if (cached) return cached;

  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const drawScallop = (cx: number, cy: number, rx: number, ry: number, peakAlpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 250, 234, ${peakAlpha})`);
    g.addColorStop(0.36, `rgba(255, 245, 218, ${(peakAlpha * 0.56).toFixed(3)})`);
    g.addColorStop(0.72, `rgba(255, 239, 206, ${(peakAlpha * 0.16).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 239, 206, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawScallop(w * 0.27, h * 0.22, w * 0.16, h * 0.24, 0.78);
  drawScallop(w * 0.50, h * 0.20, w * 0.18, h * 0.26, 0.86);
  drawScallop(w * 0.73, h * 0.22, w * 0.16, h * 0.24, 0.78);
  drawScallop(w * 0.50, h * 0.48, w * 0.41, h * 0.40, 0.46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('gallery-spotlight-beam-v3', tex);
  return tex;
}

/** Soft circular warm bulb halo corona rendered directly across live spotlight lenses. */
export function getSpotlightLensHaloTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('spotlight-lens-halo');
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0, 'rgba(255, 252, 235, 0.96)');
  g.addColorStop(0.28, 'rgba(255, 240, 196, 0.58)');
  g.addColorStop(0.62, 'rgba(255, 228, 165, 0.16)');
  g.addColorStop(1, 'rgba(255, 228, 165, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('spotlight-lens-halo', tex);
  return tex;
}

/** Feathered volumetric downward light ray texture for switched-on track spotlight heads. */
export function getSpotlightAirShaftTexture(): THREE.CanvasTexture {
  const cached = singleTextureCache.get('spotlight-air-shaft');
  if (cached) return cached;

  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let y = 0; y < h; y += 1) {
    const v = y / (h - 1); // 0 at spotlight lens, 1 at bottom tip
    const vFade =
      v < 0.06
        ? v / 0.06
        : v > 0.92
          ? 0
          : Math.pow(1 - (v - 0.06) / 0.86, 1.85);
    const halfWidth = 0.075 + v * 0.36;

    for (let x = 0; x < w; x += 1) {
      const u = Math.abs(x / (w - 1) - 0.5);
      const radial = u >= halfWidth ? 0 : Math.pow(Math.cos((u / halfWidth) * (Math.PI * 0.5)), 2.2);
      const alpha = Math.max(0, Math.min(255, Math.round(vFade * radial * 210)));
      const idx = (y * w + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 247;
      data[idx + 2] = 224;
      data[idx + 3] = alpha;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  singleTextureCache.set('spotlight-air-shaft', tex);
  return tex;
}

/** High-gloss polished architectural concrete / epoxy showroom floor texture set. */
export function getPolishedConcreteTextures(repeatX = 4, repeatY = 22): ProceduralPbrSet {
  const key = `polished-concrete-${repeatX}-${repeatY}`;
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

  ctx.fillStyle = '#6A655F';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(8421);
  for (let i = 0; i < 420; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 54;
    const light = rand() > 0.5;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(
      0,
      light ? 'rgba(138, 132, 124, 0.14)' : 'rgba(68, 65, 62, 0.14)'
    );
    g.addColorStop(1, 'rgba(105, 100, 94, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = light ? 'rgba(146,146,146,0.12)' : 'rgba(110,110,110,0.12)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle architectural expansion joint lines
  ctx.strokeStyle = 'rgba(48, 45, 42, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}

/** Rich woven crimson gallery wool pile carpet texture set for showroom floor runners. */
export function getRedGalleryCarpetTextures(repeatX = 10, repeatY = 88): ProceduralPbrSet {
  const key = `red-gallery-carpet-${repeatX}-${repeatY}`;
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

  ctx.fillStyle = '#8F1922';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128, 128, 128)';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(4923);
  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      const shade = Math.round((rand() - 0.5) * 26);
      const r = Math.min(255, Math.max(95, 146 + shade));
      const g = Math.min(90, Math.max(12, 24 + Math.round(shade * 0.25)));
      const b = Math.min(95, Math.max(16, 33 + Math.round(shade * 0.3)));
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x + ((y / 3) % 2), y, 2.4, 2.2);

      const bumpVal = 128 + shade * 2;
      bCtx.fillStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
      bCtx.fillRect(x + ((y / 3) % 2), y, 2.4, 2.2);
    }
  }

  // Subtle dark velvet sheen striations
  for (let i = 0; i < 160; i += 1) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 10 + rand() * 24;
    const light = rand() > 0.48;
    const grad = ctx.createRadialGradient(px, py, 1, px, py, rad);
    grad.addColorStop(
      0,
      light ? 'rgba(176, 40, 50, 0.14)' : 'rgba(92, 12, 18, 0.16)'
    );
    grad.addColorStop(1, 'rgba(143, 25, 34, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const result: ProceduralPbrSet = {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
  };
  textureCache.set(key, result);
  return result;
}
