import { describe, expect, it } from 'vitest';
import {
  computeActiveIndexFromScrollUnits,
  computeShowcaseScrollPose,
  getScrollUnitsForIndex,
} from '@/components/gallery3d/scrollProgressMath';
import {
  mapProductToFeaturedCanvas,
  resolveFeaturedCanvasProduct,
  resolveShowcaseCanvasProducts,
} from '@/components/gallery3d/showcaseCatalog';
import type { HomepagePayload } from '@/components/home/HomepageClient';
import type { Product } from '@/types';

function makeBaseProduct(overrides: Partial<Product> = {}): Product {
  return {
    _id: 'prod-1',
    title: 'Golden Abstract Horizon',
    slug: 'golden-abstract-horizon',
    shortDescription: 'Rich textured canvas',
    description: 'Full description',
    productType: 'physical',
    category: {
      _id: 'cat-1',
      name: 'Abstract Art',
      slug: 'abstract-art',
      displayOrder: 1,
      isActive: true,
    },
    tags: ['canvas'],
    images: [{ url: '/images/showcase/gold-abstract-horizon.jpg', alt: 'Gold Horizon', isPrimary: true }],
    basePrice: 3499,
    discountPrice: 2499,
    sku: 'SA-1',
    variants: [
      {
        _id: 'var-1',
        sku: 'SA-1-2436',
        label: '24×36 in · Gallery Wrap',
        size: '24x36 in',
        color: 'Gold',
        material: 'Belgian Linen Canvas',
        orientation: 'landscape',
        price: 3499,
        discountPrice: 2499,
        weightGrams: 1800,
        availableStock: 5,
        reservedStock: 0,
        soldStock: 1,
        totalStock: 6,
        lowStockThreshold: 2,
        isActive: true,
      },
    ],
    availableSizes: ['24x36 in'],
    materials: ['Belgian Linen Canvas'],
    colors: ['Gold'],
    orientation: 'landscape',
    deliveryEstimateDays: '5-7 days',
    isFeatured: true,
    isBestseller: false,
    isNewArrival: false,
    isLimitedEdition: false,
    status: 'published',
    ratingAvg: 4.9,
    ratingCount: 3,
    soldCount: 1,
    ...overrides,
  };
}

describe('Phase 3 real product mapping & validation', () => {
  it('maps real product fields accurately without inventing data', () => {
    const mapped = mapProductToFeaturedCanvas(makeBaseProduct());
    expect(mapped).not.toBeNull();
    expect(mapped?.id).toBe('prod-1');
    expect(mapped?.variantId).toBe('var-1');
    expect(mapped?.title).toBe('Golden Abstract Horizon');
    expect(mapped?.dimensionsLabel).toBe('24 × 36 Inches');
    expect(mapped?.sellingPrice).toBe(2499);
    expect(mapped?.originalPrice).toBe(3499);
    expect(mapped?.imageUrl).toBe('/images/showcase/gold-abstract-horizon.jpg');
    expect(mapped?.inStock).toBe(true);
  });

  it('does not invent dimensions when size fields are missing', () => {
    const p = makeBaseProduct({
      availableSizes: [],
      variants: [
        {
          ...makeBaseProduct().variants[0],
          size: '',
        },
      ],
    });
    const mapped = mapProductToFeaturedCanvas(p);
    expect(mapped?.dimensionsLabel).toBeNull();
  });

  it('handles missing product image gracefully', () => {
    const p = makeBaseProduct({ images: [] });
    const mapped = mapProductToFeaturedCanvas(p);
    expect(mapped?.hasProductImage).toBe(false);
    expect(mapped?.imageUrl).toBeNull();
  });

  it('guards against invalid prices and discountPrice >= basePrice', () => {
    const higherDiscount = makeBaseProduct({
      basePrice: 4990,
      discountPrice: 5000,
      variants: [
        {
          ...makeBaseProduct().variants[0],
          price: 4990,
          discountPrice: 5000,
        },
      ],
    });
    const mappedHigher = mapProductToFeaturedCanvas(higherDiscount);
    expect(mappedHigher?.sellingPrice).toBe(4990);
    expect(mappedHigher?.originalPrice).toBeNull();

    const zeroPrices = makeBaseProduct({
      basePrice: 0,
      discountPrice: -10,
      variants: [
        {
          ...makeBaseProduct().variants[0],
          price: 0,
          discountPrice: -10,
        },
      ],
    });
    const mappedInvalid = mapProductToFeaturedCanvas(zeroPrices);
    expect(mappedInvalid?.sellingPrice).toBeNull();
    expect(mappedInvalid?.originalPrice).toBeNull();
  });

  it('handles empty homepage payload and ignores roller blinds', () => {
    const empty: HomepagePayload = {
      sections: [],
      categories: [],
      featured: [],
      bestsellers: [],
      newArrivals: [],
      limitedEdition: [],
      liveAuctions: [],
    };
    expect(resolveFeaturedCanvasProduct(empty)).toBeNull();

    const onlyBlind = makeBaseProduct({
      slug: 'emerald-roller-blind',
      tags: ['roller-blinds'],
    });
    expect(
      resolveFeaturedCanvasProduct({
        ...empty,
        featured: [onlyBlind],
      })
    ).toBeNull();
  });
});

describe('Phase 4 multi-artwork scroll showcase resolution & pose math', () => {
  it('resolves curated non-blind physical canvas collection across sections up to maxItems', () => {
    const blind = makeBaseProduct({
      _id: 'blind-1',
      slug: 'leaf-roller-blind',
      tags: ['roller-blinds'],
    });
    const artworks = Array.from({ length: 7 }, (_, i) =>
      makeBaseProduct({
        _id: `art-${i + 1}`,
        title: `Canvas Artwork ${i + 1}`,
        slug: `canvas-artwork-${i + 1}`,
      })
    );
    const payload: HomepagePayload = {
      sections: [],
      categories: [],
      bestsellers: [artworks[0], blind, artworks[1], artworks[0]], // duplicate & roller blind should be skipped
      featured: [artworks[2], artworks[3]],
      limitedEdition: [artworks[4]],
      newArrivals: [artworks[5], artworks[6]],
      liveAuctions: [],
    };

    const list = resolveShowcaseCanvasProducts(payload, 6);
    expect(list).toHaveLength(6);
    expect(list.map((p) => p.id)).toEqual([
      'art-1',
      'art-2',
      'art-3',
      'art-4',
      'art-5',
      'art-6',
    ]);
  });

  it('transitions one artwork at a time forward and backward with opacity 0 at swap boundary', () => {
    const total = 6;
    expect(computeActiveIndexFromScrollUnits(0, total)).toBe(0);
    expect(computeActiveIndexFromScrollUnits(0.62, total)).toBe(0);
    expect(computeActiveIndexFromScrollUnits(0.779, total)).toBe(0);
    expect(computeActiveIndexFromScrollUnits(0.78, total)).toBe(1);
    expect(computeActiveIndexFromScrollUnits(1.78, total)).toBe(2);
    expect(computeActiveIndexFromScrollUnits(5.0, total)).toBe(5);
    expect(computeActiveIndexFromScrollUnits(6.0, total)).toBe(5);

    const settled0 = computeShowcaseScrollPose(0, total);
    expect(settled0.phase).toBe('settled');
    expect(settled0.opacity).toBe(1);
    expect(settled0.rotY).toBe(0);

    const exiting0End = computeShowcaseScrollPose(0.7799, total);
    expect(exiting0End.activeIndex).toBe(0);
    expect(exiting0End.phase).toBe('exiting');
    expect(exiting0End.opacity).toBeLessThan(0.01);

    const entering1Start = computeShowcaseScrollPose(0.78, total);
    expect(entering1Start.activeIndex).toBe(1);
    expect(entering1Start.phase).toBe('entering');
    expect(entering1Start.opacity).toBe(0);

    const settled1 = computeShowcaseScrollPose(getScrollUnitsForIndex(1, total), total);
    expect(settled1.activeIndex).toBe(1);
    expect(settled1.phase).toBe('settled');
    expect(settled1.opacity).toBe(1);

    // Reverse scroll back to 0 restores exact product & pose
    const reverseTo0 = computeShowcaseScrollPose(getScrollUnitsForIndex(0, total), total);
    expect(reverseTo0.activeIndex).toBe(0);
    expect(reverseTo0.phase).toBe('settled');
    expect(reverseTo0.opacity).toBe(1);

    // Final product stays settled cleanly across its final plateau
    const lastSettled = computeShowcaseScrollPose(total - 0.1, total);
    expect(lastSettled.activeIndex).toBe(total - 1);
    expect(lastSettled.phase).toBe('settled');
    expect(lastSettled.opacity).toBe(1);
  });
});
