import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatINR,
  formatStatusLabel,
  getCanvasArtworkImageUrl,
  getCanvasCategoryDescription,
  getCanvasCategoryImageUrl,
  getCanvasCategoryLabel,
  getCanvasProductDescription,
  getCanvasVariantLabel,
  resolveImageUrl,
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

  it('formats order and auction statuses cleanly', () => {
    expect(formatStatusLabel('out_for_delivery')).toBe('Out For Delivery');
    expect(formatStatusLabel('awaiting_payment')).toBe('Awaiting Payment');
  });

  it('keeps local upload paths usable in the configured backend', () => {
    expect(resolveImageUrl('/uploads/story-art/gallery/art.jpg')).toBe(
      'http://localhost:5000/uploads/story-art/gallery/art.jpg'
    );
  });

  it('does not leak localhost upload hosts through the mixed HTTPS boundary', () => {
    expect(resolveImageUrl('http://localhost:5000/uploads/story-art/gallery/art.jpg')).toBe(
      'http://localhost:5000/uploads/story-art/gallery/art.jpg'
    );
  });

  it('uses frame-free artwork and category images for the canvas storefront', () => {
    expect(
      getCanvasArtworkImageUrl(
        'terracotta-horizon-impasto-canvas',
        '/images/impasto-terracotta-oak.jpg'
      )
    ).toBe('/images/canvas-art/terracotta-horizon.svg');
    expect(getCanvasCategoryImageUrl('wall-art', '/images/hero-gallery.jpg')).toBe(
      '/images/canvas-art/hero-room.svg'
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
});
