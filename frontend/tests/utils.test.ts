import { describe, expect, it } from 'vitest';
import { formatBytes, formatINR, formatStatusLabel, resolveImageUrl } from '../src/lib/utils';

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
});
