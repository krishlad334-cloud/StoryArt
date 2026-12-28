import { describe, expect, it } from 'vitest';
import {
  mapProductToFeaturedCanvas,
  resolveFeaturedCanvasProduct,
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
