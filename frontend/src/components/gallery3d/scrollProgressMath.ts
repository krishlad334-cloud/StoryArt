import type { GallerySceneId } from './types';

export const CANVAS_TARGET_POS = {
  x: 0.25,
  y: 2.08,
  z: 0.012,
} as const;

export const SCROLL_SWAP_OFFSET = 0.78;
export const SCROLL_TRANSITION_HALF = 0.16;

export const GALLERY_TRANSITION_UNITS = 1.1;
export const GALLERY_COLLECTION_UNIT = 1.0;
export const GALLERY_FINAL_UNITS = 1.1;

export const GALLERY_CHAMBER_STEP_Z = 6.4;
export const GALLERY_FIRST_CHAMBER_Z = 0.0;
export const GALLERY_WALL_WEST_X = -18.14;
export const GALLERY_WALL_EAST_X = -8.86;
export const GALLERY_AXIS_X = -13.5;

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

export interface GalleryExperienceState {
  sceneId: GallerySceneId;
  activeLivingIndex: number;
  activeCollectionIndex: number;
  showProductPanel: boolean;
  inGalleryStage: boolean;
}

export interface ExperienceCameraPose {
  position: [number, number, number];
  target: [number, number, number];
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

function lerpVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Total normalized scroll units spanning all Living Room artworks + Transition +
 * 5 Gallery Collections + Final Vista Section.
 */
export function getTotalExperienceUnits(livingCount: number, galleryCount: number): number {
  const safeLiving = Math.max(0, livingCount);
  if (galleryCount <= 0) return safeLiving;
  return Number(
    (safeLiving + GALLERY_TRANSITION_UNITS + galleryCount * GALLERY_COLLECTION_UNIT + GALLERY_FINAL_UNITS).toFixed(3)
  );
}

/**
 * Returns the continuous resting scroll unit coordinate for a specific living room artwork index.
 */
export function getScrollUnitsForIndex(index: number, itemCount: number): number {
  if (itemCount <= 1 || index <= 0) return 0;
  const clampedIdx = Math.min(itemCount - 1, index);
  return clampedIdx === itemCount - 1 ? clampedIdx + 0.35 : clampedIdx + 0.28;
}

/**
 * Returns the resting scroll unit coordinate centered cleanly inside a given Gallery Collection bay.
 */
export function getScrollUnitsForGalleryCollection(
  collectionIndex: number,
  livingCount: number,
  galleryCount: number
): number {
  const safeLiving = Math.max(0, livingCount);
  if (galleryCount <= 0) return safeLiving;
  const clamped = Math.max(0, Math.min(galleryCount - 1, collectionIndex));
  return Number((safeLiving + GALLERY_TRANSITION_UNITS + clamped + 0.56).toFixed(3));
}

/**
 * Resolves the active Living Room product index for continuous scroll progress u.
 * Transitions swap between index k and k + 1 at u = k + 0.78 when opacity reaches 0.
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
 * Computes deterministic, reversible Living Room wall canvas pose.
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
  const enterStart = activeIndex - (1 - SCROLL_SWAP_OFFSET);
  const enterEnd = enterStart + SCROLL_TRANSITION_HALF;
  const exitStart = activeIndex + (SCROLL_SWAP_OFFSET - SCROLL_TRANSITION_HALF);
  const exitEnd = activeIndex + SCROLL_SWAP_OFFSET;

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

/**
 * Classifies active experience scene & UI overlay visibility across Living Room -> Portal Transition ->
 * 5 Gallery Collections -> Final Gallery Section.
 */
export function computeGalleryExperienceState(
  scrollUnits: number,
  livingCount: number,
  galleryCount: number
): GalleryExperienceState {
  const safeLiving = Math.max(0, livingCount);
  const activeLivingIndex = computeActiveIndexFromScrollUnits(scrollUnits, safeLiving);

  if (galleryCount <= 0 || scrollUnits <= safeLiving + 0.02) {
    return {
      sceneId: 'living-room',
      activeLivingIndex,
      activeCollectionIndex: -1,
      showProductPanel: safeLiving > 0,
      inGalleryStage: scrollUnits >= safeLiving - 0.5,
    };
  }

  const galleryStart = safeLiving + GALLERY_TRANSITION_UNITS;
  const finalStart = galleryStart + galleryCount * GALLERY_COLLECTION_UNIT;

  if (scrollUnits < galleryStart - 0.1) {
    return {
      sceneId: 'transition',
      activeLivingIndex: Math.max(0, safeLiving - 1),
      activeCollectionIndex: 0,
      showProductPanel: false,
      inGalleryStage: true,
    };
  }

  if (scrollUnits < finalStart - 0.15) {
    const g = Math.max(0, scrollUnits - galleryStart);
    const activeCollectionIndex = Math.min(galleryCount - 1, Math.max(0, Math.floor(g)));
    return {
      sceneId: 'art-gallery',
      activeLivingIndex: Math.max(0, safeLiving - 1),
      activeCollectionIndex,
      showProductPanel: false,
      inGalleryStage: true,
    };
  }

  return {
    sceneId: 'final-showcase',
    activeLivingIndex: Math.max(0, safeLiving - 1),
    activeCollectionIndex: Math.max(0, galleryCount - 1),
    showProductPanel: false,
    inGalleryStage: true,
  };
}

interface CameraKeyframe {
  uOffset: number; // relative to livingCount
  pos: [number, number, number];
  look: [number, number, number];
}

/**
 * Computes continuous, reversible 3D camera position & lookAt target across:
 * Living Room (single widened panoramic focal piece) -> Travertine Portal ->
 * Dramatic Mirrored Contemporary Art Gallery Corridor (facing ONE canvas per scroll stop) -> End Vista.
 */
export function computePhase5CameraPose(
  scrollUnits: number,
  livingCount: number,
  isMobile: boolean,
  reducedMotion = false,
  galleryCount = 15
): ExperienceCameraPose {
  const safeLiving = Math.max(0, livingCount);
  const safeGalleryCount = Math.max(1, galleryCount);
  const baseLivingPos: [number, number, number] = [0.35, isMobile ? 1.44 : 1.48, isMobile ? 9.85 : 7.42];
  const baseLivingLook: [number, number, number] = [0.25, isMobile ? 0.88 : 1.38, 0.35];

  if (scrollUnits <= safeLiving) {
    const swayX = !reducedMotion && safeLiving > 1 ? Math.sin(scrollUnits * 1.1) * 0.095 : 0;
    const breatheZ = !reducedMotion && safeLiving > 1 ? Math.sin(scrollUnits * Math.PI) * -0.12 : 0;
    return {
      position: [baseLivingPos[0] + swayX, baseLivingPos[1], baseLivingPos[2] + breatheZ],
      target: baseLivingLook,
    };
  }

  const mobStep = isMobile ? 0.55 : 0;
  const keyframes: CameraKeyframe[] = [
    { uOffset: 0.0, pos: baseLivingPos, look: baseLivingLook },
    // Glide gracefully through the left travertine archway portal (x=-3.95, z=6.15..9.65)
    { uOffset: 0.34, pos: [-0.45, 1.60, 8.05], look: [-4.9, 1.76, 7.82] },
    { uOffset: 0.68, pos: [-5.6, 1.68, 7.55], look: [GALLERY_AXIS_X, 1.80, 4.0] },
    // Grand sweeping perspective down the high-gloss mirrored museum gallery corridor
    { uOffset: 0.96, pos: [GALLERY_AXIS_X, 1.62, 6.2], look: [GALLERY_AXIS_X, 1.82, -36.0] },
  ];

  for (let k = 0; k < safeGalleryCount; k += 1) {
    const baseU = GALLERY_TRANSITION_UNITS + k;
    const chamberZ = GALLERY_FIRST_CHAMBER_Z - k * GALLERY_CHAMBER_STEP_Z;
    const isFinalNorthBay = k === safeGalleryCount - 1;
    const isWestWall = k % 2 === 0;

    if (isFinalNorthBay) {
      // End wall centerpiece centered down the mirrored museum runway
      const artZ = chamberZ - 4.4;
      const camZ = chamberZ + 1.85 + (isMobile ? 0.95 : 0);
      keyframes.push(
        {
          uOffset: baseU + 0.32,
          pos: [GALLERY_AXIS_X, isMobile ? 1.64 : 1.68, camZ],
          look: [GALLERY_AXIS_X, 2.16, artZ],
        },
        {
          uOffset: baseU + 0.80,
          pos: [GALLERY_AXIS_X, isMobile ? 1.64 : 1.68, camZ],
          look: [GALLERY_AXIS_X, 2.16, artZ],
        }
      );
    } else {
      const artX = isWestWall ? GALLERY_WALL_WEST_X : GALLERY_WALL_EAST_X;
      const camY = isMobile ? 1.62 : 1.66;

      if (k > 0) {
        // Advance straight along central mirrored runway before turning cleanly onto artwork k
        keyframes.push({
          uOffset: baseU + 0.14,
          pos: [GALLERY_AXIS_X, 1.66, chamberZ + 1.9],
          look: [GALLERY_AXIS_X, 1.84, chamberZ - 18.0],
        });
      }

      // Square-on architectural museum framing across corridor (7.1m away, capturing floor mirror, sculpted sofa/mattress, single canvas, AND working overhead ceiling spotlights)
      const wideCamX = isWestWall ? -11.15 + mobStep * 0.6 : -15.85 - mobStep * 0.6;
      const wideLookY = isMobile ? 2.08 : 2.25;
      keyframes.push(
        {
          uOffset: baseU + 0.36,
          pos: [wideCamX, camY, chamberZ],
          look: [artX, wideLookY, chamberZ],
        },
        {
          uOffset: baseU + 0.78,
          pos: [wideCamX, camY, chamberZ],
          look: [artX, wideLookY, chamberZ],
        },
        // Pivot smoothly out along central runway looking forward toward next artworks
        {
          uOffset: baseU + 0.96,
          pos: [GALLERY_AXIS_X, 1.66, chamberZ - 1.3],
          look: [GALLERY_AXIS_X, 1.96, chamberZ - 22.0],
        }
      );
    }
  }

  // Final serene museum vista looking down toward end wall masterpiece
  const finalChamberZ = GALLERY_FIRST_CHAMBER_Z - (safeGalleryCount - 1) * GALLERY_CHAMBER_STEP_Z;
  const finalArtZ = finalChamberZ - 4.4;
  const finalStartU = GALLERY_TRANSITION_UNITS + safeGalleryCount;
  keyframes.push(
    {
      uOffset: finalStartU + 0.55,
      pos: [GALLERY_AXIS_X, 1.76, finalChamberZ + 3.2 + (isMobile ? 0.8 : 0)],
      look: [GALLERY_AXIS_X, 1.92, finalArtZ],
    },
    {
      uOffset: finalStartU + GALLERY_FINAL_UNITS + 0.25,
      pos: [GALLERY_AXIS_X, 1.76, finalChamberZ + 3.2 + (isMobile ? 0.8 : 0)],
      look: [GALLERY_AXIS_X, 1.92, finalArtZ],
    }
  );

  const offset = Math.max(0, scrollUnits - safeLiving);
  for (let i = 0; i < keyframes.length - 1; i += 1) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (offset >= a.uOffset && offset <= b.uOffset) {
      const span = Math.max(1e-4, b.uOffset - a.uOffset);
      const t = smoothstep01((offset - a.uOffset) / span);
      return {
        position: lerpVec3(a.pos, b.pos, t),
        target: lerpVec3(a.look, b.look, t),
      };
    }
  }

  const last = keyframes[keyframes.length - 1];
  return { position: [...last.pos], target: [...last.look] };
}
