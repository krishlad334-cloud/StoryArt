export type NormalizedCropRect = readonly [number, number, number, number]; // [x0, y0, x1, y1] in image top-left UV [0..1]

export interface MultiPanelSpec {
  /** Exact normalized sub-rectangle [x0, y0Top, x1, y1Bottom] within the source image */
  crop: NormalizedCropRect;
  /** Physical width fraction relative to total arrangement width */
  widthFrac: number;
  /** Physical height relative to width */
  heightToWidth: number;
  /** Center X offset in units of arrangement width */
  centerXFrac: number;
  /** Center Y offset in units of arrangement width */
  centerYFrac: number;
}

/**
 * Known mockup photos where the product image shows a wall, bench, floor, or sofa around the canvas.
 * Cropping strictly to [x0, y0Top, x1, y1Bottom] ensures the 3D wall frame displays ONLY the painting.
 */
const SINGLE_CANVAS_CROP_RECTS: Record<string, NormalizedCropRect> = {
  '/images/impasto-terracotta-oak.jpg': [0.232, 0.230, 0.766, 0.773],
  '/images/canvas-earth-horizon.jpg': [0.205, 0.205, 0.789, 0.791],
  '/images/canvas-art/ochre-forest-abstract-canvas.jpg': [0.199, 0.204, 0.799, 0.799],
  '/images/canvas-art/coastal-horizon-canvas.jpg': [0.264, 0.238, 0.818, 0.622],
  '/images/canvas-art/travertine-arches-canvas.jpg': [0.233, 0.188, 0.768, 0.752],
  '/images/canvas-art/eucalyptus-detail-canvas.jpg': [0.248, 0.176, 0.742, 0.828],
  '/images/canvas-art/bauhaus-gallery-canvas.jpg': [0.218, 0.231, 0.782, 0.774],
  '/images/canvas-art/ink-minimalist-canvas.jpg': [0.187, 0.211, 0.790, 0.819],
  '/images/canvas-art/wildflower-meadow-canvas.jpg': [0.210, 0.205, 0.790, 0.780],
  '/images/canvas-art/soft-petal-abstract-canvas.jpeg': [0.165, 0.118, 0.842, 0.888],
  '/images/canvas-art/family-moments-gallery-canvas.jpeg': [0.200, 0.100, 0.398, 0.530],
  '/images/canvas-art/mother-child-warmth-impasto-canvas.jpg': [0.246, 0.071, 0.693, 0.519],
  '/images/canvas-art/royal-peacock-jharokha-canvas.jpg': [0.281, 0.071, 0.579, 0.518],
  '/images/canvas-art/divine-ganesha-impasto-canvas.jpg': [0.180, 0.220, 0.824, 0.650],
  '/images/limited-silkscreen-gold.jpg': [0.296, 0.252, 0.704, 0.742],
  '/images/nature-misty-meadow.jpg': [0.278, 0.340, 0.722, 0.660],
  '/images/botanical-sage-brass.jpg': [0.180, 0.160, 0.820, 0.840],
  '/images/vintage-colonnade-walnut.jpg': [0.170, 0.150, 0.830, 0.840],
  // 15 Curated Luxury Showroom Canvas Extractions (Zero bed/sofa/wall background bleed)
  '/images/showroom/01-rose-crimson-impasto.jpg': [0.282, 0.072, 0.800, 0.588],
  '/images/showroom/02-baroque-floral-brass-vase.jpg': [0.328, 0.072, 0.654, 0.560],
  '/images/showroom/03-dusk-rooftop-kites.jpg': [0.272, 0.072, 0.750, 0.550],
  '/images/showroom/04-kyoto-sumi-red-sun.jpg': [0.226, 0.122, 0.772, 0.668],
  '/images/showroom/05-sandstone-relief-minimal.jpg': [0.242, 0.072, 0.758, 0.588],
  '/images/showroom/06-vermilion-ember-impasto.jpg': [0.412, 0.162, 0.824, 0.574],
  '/images/showroom/07-golden-wisteria-mist.jpg': [0.262, 0.072, 0.754, 0.566],
  '/images/showroom/08-sindoor-peacock-folk.jpg': [0.320, 0.072, 0.662, 0.498],
  '/images/showroom/09-windswept-ink-bonsai.jpg': [0.408, 0.092, 0.772, 0.638],
  '/images/showroom/10-indigo-lunar-koi.jpg': [0.312, 0.072, 0.710, 0.568],
  '/images/showroom/11-seven-white-stallions.jpg': [0.134, 0.158, 0.828, 0.616],
  '/images/showroom/12-ocean-scull-rowing-crew.jpg': [0.158, 0.072, 0.846, 0.530],
  '/images/showroom/13-heritage-chakki-spinners.jpg': [0.356, 0.072, 0.824, 0.538],
  '/images/showroom/14-glacial-mountain-mist.jpg': [0.144, 0.136, 0.836, 0.596],
  '/images/showroom/15-mewar-jharokha-peacock.jpg': [0.282, 0.072, 0.578, 0.518],
};

/**
 * Multi-panel mockup images decomposed into physical separated 3D gallery-wrapped panels
 * so no mockup wall gaps or sofa sets are ever rendered inside the canvas frames.
 */
const MULTI_PANEL_SPECS: Record<string, MultiPanelSpec[]> = {
  '/images/hero-gallery.jpg': [
    { crop: [0.337, 0.156, 0.490, 0.502], widthFrac: 0.44, heightToWidth: 1.27, centerXFrac: -0.25, centerYFrac: 0 },
    { crop: [0.508, 0.156, 0.662, 0.502], widthFrac: 0.44, heightToWidth: 1.27, centerXFrac: 0.25, centerYFrac: 0 },
  ],
  '/images/canvas-art/golden-hour-canvas-duo.jpeg': [
    { crop: [0.106, 0.164, 0.476, 0.650], widthFrac: 0.44, heightToWidth: 1.31, centerXFrac: -0.25, centerYFrac: 0 },
    { crop: [0.508, 0.164, 0.880, 0.650], widthFrac: 0.44, heightToWidth: 1.31, centerXFrac: 0.25, centerYFrac: 0 },
  ],
  '/images/canvas-art/tuscan-triptych-canvas.jpg': [
    { crop: [0.132, 0.208, 0.351, 0.797], widthFrac: 0.305, heightToWidth: 1.51, centerXFrac: -0.34, centerYFrac: 0 },
    { crop: [0.389, 0.208, 0.607, 0.797], widthFrac: 0.305, heightToWidth: 1.51, centerXFrac: 0.0, centerYFrac: 0 },
    { crop: [0.643, 0.208, 0.867, 0.797], widthFrac: 0.305, heightToWidth: 1.51, centerXFrac: 0.34, centerYFrac: 0 },
  ],
  '/uploads/story-art/gallery/1797572909458-38558f08fdae.webp': [
    { crop: [0.045, 0.158, 0.200, 0.492], widthFrac: 0.175, heightToWidth: 1.82, centerXFrac: -0.408, centerYFrac: 0 },
    { crop: [0.223, 0.116, 0.383, 0.530], widthFrac: 0.180, heightToWidth: 2.18, centerXFrac: -0.208, centerYFrac: 0 },
    { crop: [0.404, 0.064, 0.589, 0.574], widthFrac: 0.206, heightToWidth: 2.34, centerXFrac: 0.0, centerYFrac: 0.008 },
    { crop: [0.611, 0.116, 0.770, 0.530], widthFrac: 0.180, heightToWidth: 2.18, centerXFrac: 0.208, centerYFrac: 0 },
    { crop: [0.792, 0.158, 0.951, 0.492], widthFrac: 0.175, heightToWidth: 1.82, centerXFrac: 0.408, centerYFrac: 0 },
  ],
  '/images/canvas-art/alpine-sunset-five-panel.jpeg': [
    { crop: [0.045, 0.158, 0.200, 0.492], widthFrac: 0.175, heightToWidth: 1.82, centerXFrac: -0.408, centerYFrac: 0 },
    { crop: [0.223, 0.116, 0.383, 0.530], widthFrac: 0.180, heightToWidth: 2.18, centerXFrac: -0.208, centerYFrac: 0 },
    { crop: [0.404, 0.064, 0.589, 0.574], widthFrac: 0.206, heightToWidth: 2.34, centerXFrac: 0.0, centerYFrac: 0.008 },
    { crop: [0.611, 0.116, 0.770, 0.530], widthFrac: 0.180, heightToWidth: 2.18, centerXFrac: 0.208, centerYFrac: 0 },
    { crop: [0.792, 0.158, 0.951, 0.492], widthFrac: 0.175, heightToWidth: 1.82, centerXFrac: 0.408, centerYFrac: 0 },
  ],
};

export function normalizeArtworkUrlPath(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return new URL(url).pathname;
    }
  } catch {
    // ignore invalid URL parse and normalize string directly
  }
  return url.split('?')[0];
}

export function getSingleArtworkCropRect(url?: string | null): NormalizedCropRect | null {
  const path = normalizeArtworkUrlPath(url);
  if (!path) return null;
  return SINGLE_CANVAS_CROP_RECTS[path] || null;
}

export function getMultiPanelSpecs(url?: string | null): MultiPanelSpec[] | null {
  const path = normalizeArtworkUrlPath(url);
  if (!path) return null;
  return MULTI_PANEL_SPECS[path] || null;
}
