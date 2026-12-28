export const CANVAS_TARGET_POS = {
  x: 0.35,
  y: 2.04,
  z: 0.012,
} as const;

export const SCROLL_SWAP_OFFSET = 0.78;
export const SCROLL_TRANSITION_HALF = 0.16;

export interface CanvasScrollPose {
  activeIndex: number;
  phase: 'entering' | 'settled' | 'exiting';
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  opacity: number;
  shadowOpacity: number;
  shadowScale: number;
  lightIntensity: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Resolves the exact active product index for a continuous scroll progress u in [0, itemCount].
 * Transitions swap between index k and k + 1 at u = k + 0.78 while canvas opacity reaches 0.
 */
export function computeActiveIndexFromScrollUnits(
  scrollUnits: number,
  itemCount: number
): number {
  if (itemCount <= 1) return 0;
  const clamped = Math.max(0, Math.min(itemCount, scrollUnits));
  return Math.min(itemCount - 1, Math.max(0, Math.floor(clamped + 0.22 + 1e-6)));
}

/**
 * Returns a clean resting scroll progress coordinate centered on the given artwork index.
 */
export function getScrollUnitsForIndex(index: number, itemCount: number): number {
  if (itemCount <= 1 || index <= 0) return 0;
  const clampedIdx = Math.min(itemCount - 1, index);
  return clampedIdx === itemCount - 1 ? clampedIdx + 0.35 : clampedIdx + 0.28;
}

/**
 * Computes deterministic, fully reversible 3D canvas position, rotation, opacity,
 * spotlight intensity, and wall drop shadow for any continuous scroll progress u in [0, itemCount].
 */
export function computeShowcaseScrollPose(
  scrollUnits: number,
  itemCount: number,
  reducedMotion = false
): CanvasScrollPose {
  const activeIndex = computeActiveIndexFromScrollUnits(scrollUnits, itemCount);
  if (itemCount <= 0) {
    return {
      activeIndex: 0,
      phase: 'settled',
      x: CANVAS_TARGET_POS.x,
      y: CANVAS_TARGET_POS.y,
      z: CANVAS_TARGET_POS.z,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      opacity: 0,
      shadowOpacity: 0,
      shadowScale: 1,
      lightIntensity: 0.85,
    };
  }

  if (itemCount === 1) {
    return {
      activeIndex: 0,
      phase: 'settled',
      x: CANVAS_TARGET_POS.x,
      y: CANVAS_TARGET_POS.y,
      z: CANVAS_TARGET_POS.z,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      opacity: 1,
      shadowOpacity: 0.56,
      shadowScale: 1,
      lightIntensity: 0.85,
    };
  }

  const u = Math.max(0, Math.min(itemCount, scrollUnits));
  const enterStart = activeIndex - (1 - SCROLL_SWAP_OFFSET); // k - 0.22
  const enterEnd = enterStart + SCROLL_TRANSITION_HALF; // k - 0.06
  const exitStart = activeIndex + (SCROLL_SWAP_OFFSET - SCROLL_TRANSITION_HALF); // k + 0.62
  const exitEnd = activeIndex + SCROLL_SWAP_OFFSET; // k + 0.78

  // Entering phase (for artworks 1..N-1 right after previous fades out)
  if (activeIndex > 0 && u >= enterStart && u < enterEnd) {
    const raw = (u - enterStart) / SCROLL_TRANSITION_HALF;
    const t = smoothstep01(raw);
    const op = clamp01(raw / 0.36);

    if (reducedMotion) {
      return {
        activeIndex,
        phase: 'entering',
        x: CANVAS_TARGET_POS.x,
        y: CANVAS_TARGET_POS.y,
        z: CANVAS_TARGET_POS.z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        opacity: op,
        shadowOpacity: lerp(0.16, 0.56, op),
        shadowScale: 1,
        lightIntensity: lerp(0.45, 0.85, op),
      };
    }

    return {
      activeIndex,
      phase: 'entering',
      x: lerp(0.84, CANVAS_TARGET_POS.x, t),
      y: lerp(2.22, CANVAS_TARGET_POS.y, t),
      z: lerp(0.88, CANVAS_TARGET_POS.z, t),
      rotX: lerp(0.05, 0, t),
      rotY: lerp(-0.32, 0, t),
      rotZ: lerp(0.024, 0, t),
      opacity: op,
      shadowOpacity: lerp(0.14, 0.56, t) * op,
      shadowScale: lerp(1.3, 1.0, t),
      lightIntensity: lerp(0.32, 0.85, t),
    };
  }

  // Exiting phase (for artworks 0..N-2 just before activeIndex switches to k+1)
  if (activeIndex < itemCount - 1 && u > exitStart && u < exitEnd) {
    const raw = (u - exitStart) / SCROLL_TRANSITION_HALF;
    const t = smoothstep01(raw);
    const fadeOut = 1 - clamp01((raw - 0.64) / 0.36);

    if (reducedMotion) {
      return {
        activeIndex,
        phase: 'exiting',
        x: CANVAS_TARGET_POS.x,
        y: CANVAS_TARGET_POS.y,
        z: CANVAS_TARGET_POS.z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        opacity: fadeOut,
        shadowOpacity: lerp(0.56, 0.16, 1 - fadeOut),
        shadowScale: 1,
        lightIntensity: lerp(0.85, 0.45, 1 - fadeOut),
      };
    }

    return {
      activeIndex,
      phase: 'exiting',
      x: lerp(CANVAS_TARGET_POS.x, -0.2, t),
      y: lerp(CANVAS_TARGET_POS.y, 2.18, t),
      z: lerp(CANVAS_TARGET_POS.z, 0.86, t),
      rotX: lerp(0, 0.04, t),
      rotY: lerp(0, 0.32, t),
      rotZ: lerp(0, -0.022, t),
      opacity: fadeOut,
      shadowOpacity: lerp(0.56, 0.12, t) * fadeOut,
      shadowScale: lerp(1.0, 1.3, t),
      lightIntensity: lerp(0.85, 0.32, t),
    };
  }

  // Settled flat against the living room central wall
  return {
    activeIndex,
    phase: 'settled',
    x: CANVAS_TARGET_POS.x,
    y: CANVAS_TARGET_POS.y,
    z: CANVAS_TARGET_POS.z,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    opacity: 1,
    shadowOpacity: 0.56,
    shadowScale: 1,
    lightIntensity: 0.85,
  };
}
