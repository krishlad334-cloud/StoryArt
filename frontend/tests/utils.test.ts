import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatINR,
  formatInrAmountInWords,
  formatNumber,
  formatStatusLabel,
  getAuctionArtworkImage,
  getBackendOrigin,
  getCanvasArtworkImageUrl,
  getCanvasCategoryDescription,
  getCanvasCategoryImageUrl,
  getCanvasCategoryLabel,
  getCanvasProductDescription,
  getCanvasVariantLabel,
  isRollerBlindProduct,
  resolveBackendUrl,
  resolveImageUrl,
  resolveLocalhostUrl,
  resolveProductPrice,
} from '../src/lib/utils';

describe('STORY ART Frontend Utilities', () => {
  it('formats Indian Rupee amounts cleanly', () => {
    expect(formatINR(5490)).toContain('5,490');
    expect(formatINR(0)).toContain('0');
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2097152)).toBe('2.0 MB');
  });

  it('formats dates, times, and numbers consistently for India', () => {
    const timestamp = '2026-12-18T05:52:00.000Z';
    expect(formatDate(timestamp)).toBe('18 Dec 2026');
    expect(formatDateTime(timestamp)).toBe('18 Dec 2026, 11:22 AM');
    expect(formatNumber(1234567)).toBe('12,34,567');
  });

  it('formats order and auction statuses cleanly', () => {
    expect(formatStatusLabel('out_for_delivery')).toBe('Out For Delivery');
    expect(formatStatusLabel('awaiting_payment')).toBe('Awaiting Payment');
  });

  it('keeps local upload paths usable in the configured backend', () => {
    expect(resolveImageUrl('/uploads/story-art/gallery/art.jpg')).toBe(
      'http://localhost:5000/uploads/story-art/gallery/art.jpg'
    );
  });

  it('uses the page host for localhost backend URLs on another device', () => {
    expect(resolveLocalhostUrl('http://localhost:5000/api/v1', '192.168.1.25')).toBe(
      'http://192.168.1.25:5000/api/v1'
    );
    expect(resolveLocalhostUrl('https://api.example.com/api/v1', '192.168.1.25')).toBe(
      'https://api.example.com/api/v1'
    );
    expect(resolveLocalhostUrl('http://localhost:5000/api/v1', 'localhost')).toBe(
      'http://localhost:5000/api/v1'
    );
  });

  it('does not leak localhost upload hosts through the mixed HTTPS boundary', () => {
    expect(resolveImageUrl('http://localhost:5000/uploads/story-art/gallery/art.jpg')).toBe(
      'http://localhost:5000/uploads/story-art/gallery/art.jpg'
    );
  });

  it('prefers the linked canvas product image and falls back for legacy auctions', () => {
    expect(
      getAuctionArtworkImage({
        mainImage: '/images/legacy.jpg',
        product: {
          images: [
            { url: '/images/secondary.jpg' },
            { url: '/images/canvas-primary.jpg', isPrimary: true },
          ],
        },
      })
    ).toBe('/images/canvas-primary.jpg');
    expect(getAuctionArtworkImage({ mainImage: '/images/legacy.jpg' })).toBe(
      '/images/legacy.jpg'
    );
  });

  it('uses frame-free artwork and category images for the canvas storefront', () => {
    expect(
      getCanvasArtworkImageUrl(
        'terracotta-horizon-impasto-canvas',
        '/images/canvas-art/terracotta-horizon.svg'
      )
    ).toBe('/images/impasto-terracotta-oak.jpg');
    expect(getCanvasCategoryImageUrl('wall-art', '/images/canvas-art/hero-room.svg')).toBe(
      '/images/canvas-art/wall-art-living-room.jpg'
    );
    expect(resolveImageUrl('/images/canvas-art/hero-room.svg')).toBe(
      '/images/canvas-art/wall-art-living-room.jpg'
    );
    expect(getCanvasCategoryLabel('wall-art', 'Wall Art')).toBe('Canvas Wall Art');
    expect(getCanvasCategoryDescription('wall-art', 'Framed compositions.')).toContain(
      'unframed canvas'
    );
    expect(
      getCanvasVariantLabel('raw-linen-sienna-earth-canvas', '24×30 in · Walnut Canvas Trim')
    ).toBe('24×30 in · Gallery Wrap');
    expect(
      getCanvasProductDescription(
        'raw-linen-sienna-earth-canvas',
        'Canvas art finished in a walnut gallery trim.'
      )
    ).toMatch(/unframed/i);
  });

  it('converts INR bill totals into formal Indian Rupee words cleanly', () => {
    expect(formatInrAmountInWords(0)).toBe('Rupees Zero Only');
    expect(formatInrAmountInWords(5600)).toBe('Rupees Five Thousand Six Hundred Only');
    expect(formatInrAmountInWords(125040)).toBe(
      'Rupees One Lakh Twenty Five Thousand Forty Only'
    );
  });

  it('detects designer roller blind products reliably from category, tags, or slug', () => {
    expect(
      isRollerBlindProduct({
        slug: 'emerald-leaf-trellis-roller-blind',
        category: { slug: 'roller-blinds' },
      })
    ).toBe(true);
    expect(
      isRollerBlindProduct({
        slug: 'coastal-horizon-tranquility-canvas',
        tags: ['canvas', 'coastal'],
      })
    ).toBe(false);
  });

  it('resolves backend URLs safely across LAN and HTTPS deployments', () => {
    const prevWindow = globalThis.window;
    try {
      (globalThis as unknown as { window: { location: { protocol: string; hostname: string } } }).window = {
        location: { protocol: 'https:', hostname: 'storyart-beta.vercel.app' },
      };
      expect(resolveBackendUrl('http://localhost:5000/api/v1')).toBe(
        'https://storyart-backend.onrender.com/api/v1'
      );

      (globalThis as unknown as { window: { location: { protocol: string; hostname: string } } }).window = {
        location: { protocol: 'http:', hostname: '192.168.1.42' },
      };
      expect(resolveBackendUrl('http://localhost:5000/api/v1')).toBe(
        'http://192.168.1.42:5000/api/v1'
      );
    } finally {
      (globalThis as unknown as { window: typeof prevWindow }).window = prevWindow;
    }
  });

  it('normalizes NEXT_PUBLIC_API_URL with or without trailing /api/v1 cleanly', async () => {
    const prevApi = process.env.NEXT_PUBLIC_API_URL;
    const prevOrigin = process.env.NEXT_PUBLIC_BACKEND_ORIGIN;
    try {
      const { getApiBaseUrl } = await import('../src/lib/api');
      process.env.NEXT_PUBLIC_API_URL = 'https://api.storyart.studio';
      expect(getApiBaseUrl()).toBe('https://api.storyart.studio/api/v1');
      delete process.env.NEXT_PUBLIC_BACKEND_ORIGIN;
      expect(getBackendOriginForTest()).toBe('https://api.storyart.studio');

      process.env.NEXT_PUBLIC_API_URL = 'https://api.storyart.studio/api/v1/';
      expect(getApiBaseUrl()).toBe('https://api.storyart.studio/api/v1');
    } finally {
      if (prevApi === undefined) delete process.env.NEXT_PUBLIC_API_URL;
      else process.env.NEXT_PUBLIC_API_URL = prevApi;
      if (prevOrigin === undefined) delete process.env.NEXT_PUBLIC_BACKEND_ORIGIN;
      else process.env.NEXT_PUBLIC_BACKEND_ORIGIN = prevOrigin;
    }
  });

  it('heals missing, legacy, relative, and old backend host upload URLs cleanly', async () => {
    const { getFallbackCanvasImage } = await import('../src/lib/utils');
    expect(resolveImageUrl(null, 'Majestic Mountain')).toBe(
      getFallbackCanvasImage('Majestic Mountain')
    );
    expect(resolveImageUrl('undefined', 'Majestic Mountain')).toBe(
      getFallbackCanvasImage('Majestic Mountain')
    );
    expect(resolveImageUrl('images\\canvas-art\\coastal-horizon-canvas.jpg')).toBe(
      '/images/canvas-art/coastal-horizon-canvas.jpg'
    );
    expect(resolveImageUrl('uploads/story-art/gallery/art.jpg')).toBe(
      'http://localhost:5000/uploads/story-art/gallery/art.jpg'
    );
    expect(
      resolveImageUrl('https://storyart-backend.onrender.com/uploads/story-art/gallery/art.jpg')
    ).toBe('http://localhost:5000/uploads/story-art/gallery/art.jpg');
  });

  it('classifies 4GB/saveData vs 8GB+/12GB+ hardware tiers cleanly', async () => {
    const { detectDevicePerformanceTier } = await import('../src/lib/devicePerformance');
    const prevNav = globalThis.navigator;
    try {
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { deviceMemory: 4, hardwareConcurrency: 4 },
      });
      expect(detectDevicePerformanceTier()).toBe('lite');

      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { deviceMemory: 12, hardwareConcurrency: 12 },
      });
      expect(detectDevicePerformanceTier()).toBe('ultra');

      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: { deviceMemory: 8, hardwareConcurrency: 6, connection: { saveData: true } },
      });
      expect(detectDevicePerformanceTier()).toBe('lite');
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: prevNav,
      });
    }
  });

  it('guards against discount prices higher than or equal to base price', () => {
    expect(resolveProductPrice(4990, 5000)).toEqual({
      sellingPrice: 4990,
      originalPrice: null,
      hasDiscount: false,
    });
    expect(resolveProductPrice(6490, 5490)).toEqual({
      sellingPrice: 5490,
      originalPrice: 6490,
      hasDiscount: true,
    });
    expect(resolveProductPrice(4690, null)).toEqual({
      sellingPrice: 4690,
      originalPrice: null,
      hasDiscount: false,
    });
  });
});

function getBackendOriginForTest() {
  return getBackendOrigin();
}
