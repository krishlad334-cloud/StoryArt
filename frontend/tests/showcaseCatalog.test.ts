import { describe, expect, it } from 'vitest';
import {
  getMultiPanelSpecs,
  getSingleArtworkCropRect,
} from '@/components/gallery3d/artworkCrops';
import {
  computeActiveIndexFromScrollUnits,
  computeGalleryExperienceState,
  computePhase5CameraPose,
  computeShowcaseScrollPose,
  getScrollUnitsForGalleryCollection,
  getScrollUnitsForGalleryOverview,
  getScrollUnitsForIndex,
  getTotalExperienceUnits,
} from '@/components/gallery3d/scrollProgressMath';
import {
  mapProductToFeaturedCanvas,
  resolveFeaturedCanvasProduct,
  resolveGalleryCollections,
  resolveLivingRoomShowcaseProducts,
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

describe('Phase 5 artwork crop isolation, gallery collections & camera spline', () => {
  it('isolates single canvas crops and splits multi-panel mockups cleanly without sofa backgrounds', () => {
    const impastoCrop = getSingleArtworkCropRect('/images/impasto-terracotta-oak.jpg');
    expect(impastoCrop).not.toBeNull();
    expect(impastoCrop![0]).toBeGreaterThan(0.2);

    const fivePiecePanels = getMultiPanelSpecs(
      'http://localhost:5000/uploads/story-art/gallery/1797572909458-38558f08fdae.webp'
    );
    expect(fivePiecePanels).toHaveLength(5);
    // All 5 panels must stay above y=0.58 so no sofa/coffee table appears
    for (const p of fivePiecePanels!) {
      expect(p.crop[3]).toBeLessThan(0.58);
    }

    const triptychPanels = getMultiPanelSpecs('/images/canvas-art/tuscan-triptych-canvas.jpg');
    expect(triptychPanels).toHaveLength(3);

    expect(getSingleArtworkCropRect('/images/canvas-art/divine-ganesha-impasto-canvas.jpg')).not.toBeNull();
    expect(getSingleArtworkCropRect('/images/canvas-art/mother-child-warmth-impasto-canvas.jpg')).not.toBeNull();
    expect(getSingleArtworkCropRect('/images/canvas-art/royal-peacock-jharokha-canvas.jpg')).not.toBeNull();
    expect(getMultiPanelSpecs('/images/hero-gallery.jpg')).toHaveLength(2);
    expect(getMultiPanelSpecs('/images/canvas-art/golden-hour-canvas-duo.jpeg')).toHaveLength(2);
  });

  it('anchors Divine Ganesha on center north wall, Royal Peacock & Mother Warmth on west bays, and retires old mockup bays', () => {
    const curatedPool = [
      makeBaseProduct({
        _id: 'ret-1',
        title: 'Botanical Eucalyptus Diptych Canvas Set',
        slug: 'botanical-eucalyptus-diptych-canvas',
      }),
      makeBaseProduct({
        _id: 'ret-2',
        title: 'Silver Eucalyptus Brushwork Canvas',
        slug: 'silver-eucalyptus-brushwork-canvas',
      }),
      makeBaseProduct({
        _id: 'ret-3',
        title: 'Coastal Horizon Tranquility Canvas',
        slug: 'coastal-horizon-tranquility-canvas',
      }),
      makeBaseProduct({
        _id: 'bay-ganesha',
        title: 'Divine Ganesha Crimson & Gold Impasto Canvas',
        slug: 'divine-ganesha-impasto-canvas',
        orientation: 'landscape',
      }),
      makeBaseProduct({
        _id: 'bay-mother',
        title: "Mother's Warmth Terracotta Impasto Canvas",
        slug: 'mothers-warmth-impasto-canvas',
        orientation: 'square',
      }),
      makeBaseProduct({
        _id: 'bay-peacock',
        title: 'Royal Peacock Jharokha Miniature Canvas',
        slug: 'royal-peacock-jharokha-canvas',
        orientation: 'portrait',
      }),
      ...Array.from({ length: 12 }, (_, i) =>
        makeBaseProduct({
          _id: `extra-${i}`,
          title: `Gallery Bay Work ${i + 1}`,
          slug: `gallery-bay-work-${i + 1}`,
        })
      ),
    ];

    const cols = resolveGalleryCollections({
      sections: [],
      categories: [],
      canvasCollection: curatedPool,
      featured: [],
      bestsellers: [],
      newArrivals: [],
      limitedEdition: [],
      liveAuctions: [],
    });

    expect(cols).toHaveLength(15);
    expect(cols[7].artworks[0].slug).toBe('divine-ganesha-impasto-canvas');
    expect(cols[1].artworks[0].slug).toBe('royal-peacock-jharokha-canvas');
    expect(cols[6].artworks[0].slug).toBe('mothers-warmth-impasto-canvas');
    const slugs = cols.map((c) => c.artworks[0].slug);
    expect(slugs).not.toContain('botanical-eucalyptus-diptych-canvas');
    expect(slugs).not.toContain('silver-eucalyptus-brushwork-canvas');
    expect(slugs).not.toContain('coastal-horizon-tranquility-canvas');
  });

  it('keeps only the 5-piece canvas centerpiece on the front living room wall', () => {
    const artworks = Array.from({ length: 7 }, (_, i) =>
      makeBaseProduct({
        _id: `art-${i + 1}`,
        title:
          i === 5
            ? 'Majestic Mountain Sunset – 5-Piece Canvas Wall Art'
            : `Canvas Artwork ${i + 1}`,
        slug:
          i === 5
            ? 'majestic-mountain-sunset-5-piece-canvas-wall-art'
            : `canvas-artwork-${i + 1}`,
      })
    );
    const payload: HomepagePayload = {
      sections: [],
      categories: [],
      bestsellers: artworks.slice(0, 4),
      featured: artworks.slice(4),
      limitedEdition: [],
      newArrivals: [],
      liveAuctions: [],
    };

    const livingList = resolveLivingRoomShowcaseProducts(payload);
    expect(livingList).toHaveLength(1);
    expect(livingList[0].slug).toBe('majestic-mountain-sunset-5-piece-canvas-wall-art');
  });

  it('resolves all 15 luxury showroom bays from real DB products & returns [] when catalog is empty', () => {
    const centerpiece = makeBaseProduct({
      _id: 'center-5p',
      title: 'Majestic Mountain Sunset – 5-Piece Canvas Wall Art',
      slug: 'majestic-mountain-sunset-5-piece-canvas-wall-art',
    });
    const galleryWorks = Array.from({ length: 15 }, (_, i) =>
      makeBaseProduct({
        _id: `bay-prod-${i + 1}`,
        title: `Curated Gallery Canvas ${i + 1}`,
        slug: `curated-gallery-canvas-${i + 1}`,
        images: [
          {
            url: `/uploads/story-art/gallery/artwork-${i + 1}.jpg`,
            alt: `Curated Gallery Canvas ${i + 1}`,
            isPrimary: true,
          },
        ],
      })
    );
    const payload: HomepagePayload = {
      sections: [],
      categories: [
        { _id: 'c1', name: 'Abstract Canvas', slug: 'abstract-art', displayOrder: 1, isActive: true },
      ],
      canvasCollection: galleryWorks,
      bestsellers: [centerpiece],
      featured: [],
      newArrivals: [],
      limitedEdition: [],
      liveAuctions: [],
    };

    const collections = resolveGalleryCollections(payload);
    expect(collections).toHaveLength(15);
    expect(collections[0].artworks[0].title).toBe('Curated Gallery Canvas 1');
    expect(collections[0].artworks[0].imageUrl).toMatch(
      /\/uploads\/story-art\/gallery\/artwork-1\.jpg$/
    );
    expect(collections[14].artworks[0].title).toBe('Curated Gallery Canvas 15');
    // Verify U-shaped continuous perimeter walk: West wall 0..6, North center 7, East wall back 8..14
    expect(collections[0].artworks[0].rotationY).toBeGreaterThan(0);
    expect(collections[6].artworks[0].rotationY).toBeGreaterThan(0);
    expect(collections[7].artworks[0].rotationY).toBe(0);
    expect(collections[8].artworks[0].rotationY).toBeLessThan(0);
    expect(collections[14].artworks[0].rotationY).toBeLessThan(0);

    for (let i = 0; i < collections.length; i += 1) {
      const col = collections[i];
      expect(col.artworks).toHaveLength(1);
      expect(col.artworks[0].sellingPrice).toBe(2499);
      expect(col.artworks[0].slug).toBe(`curated-gallery-canvas-${i + 1}`);
      expect(col.href).toBe(`/product/curated-gallery-canvas-${i + 1}`);
    }

    // Empty catalog returns [] rather than inventing static paintings or fake prices
    const emptyGallery = resolveGalleryCollections({
      sections: [],
      categories: [],
      bestsellers: [],
      featured: [],
      limitedEdition: [],
      newArrivals: [],
      canvasCollection: [],
      liveAuctions: [],
    });
    expect(emptyGallery).toEqual([]);

    const livingCount = 1;
    const galleryCount = collections.length;
    const totalUnits = getTotalExperienceUnits(livingCount, galleryCount);
    expect(totalUnits).toBeCloseTo(18.8, 2);

    expect(computeGalleryExperienceState(0, livingCount, galleryCount).sceneId).toBe('living-room');
    expect(computeGalleryExperienceState(1.4, livingCount, galleryCount).sceneId).toBe('transition');
    expect(
      computeGalleryExperienceState(
        getScrollUnitsForGalleryOverview(livingCount, galleryCount),
        livingCount,
        galleryCount
      )
    ).toMatchObject({ sceneId: 'art-gallery', activeCollectionIndex: -1, showProductPanel: false });
    expect(
      computeGalleryExperienceState(
        getScrollUnitsForGalleryCollection(7, livingCount, galleryCount),
        livingCount,
        galleryCount
      )
    ).toMatchObject({ sceneId: 'art-gallery', activeCollectionIndex: 7, showProductPanel: false });
    expect(computeGalleryExperienceState(totalUnits - 0.25, livingCount, galleryCount).sceneId).toBe(
      'final-showcase'
    );

    // Every sampled camera pose across all 15 chambers must be finite and have non-zero look vector
    for (let u = 0; u <= totalUnits; u += 0.35) {
      const cam = computePhase5CameraPose(u, livingCount, false, false, galleryCount);
      const dx = cam.target[0] - cam.position[0];
      const dy = cam.target[1] - cam.position[1];
      const dz = cam.target[2] - cam.position[2];
      const dist = Math.hypot(dx, dy, dz);
      expect(Number.isFinite(dist)).toBe(true);
      expect(dist).toBeGreaterThan(1.0);
    }
  });

  it('applies admin galleryCuration overrides cleanly for living room wall, product swap, custom image, price, and crop', () => {
    const customCenter = makeBaseProduct({
      _id: 'custom-center-99',
      title: 'Custom Pinned Heritage Artwork',
      slug: 'custom-pinned-heritage-artwork',
      images: [{ url: '/images/canvas-art/wildflower-meadow-canvas.jpg', alt: 'Heritage', isPrimary: true }],
    });
    const basePool = Array.from({ length: 15 }, (_, i) =>
      makeBaseProduct({
        _id: `pool-${i}`,
        title: `Pool Art ${i}`,
        slug: `pool-art-${i}`,
      })
    );

    const payload: HomepagePayload = {
      sections: [],
      categories: [],
      canvasCollection: basePool,
      curatedGalleryProducts: [customCenter],
      featured: [],
      bestsellers: [],
      newArrivals: [],
      limitedEdition: [],
      liveAuctions: [],
      galleryCuration: {
        livingRoomProductId: 'custom-center-99',
        bays: [
          {
            bayIndex: 7,
            productId: 'custom-center-99',
            customImageUrl: '/images/canvas-art/royal-peacock-jharokha-canvas.jpg',
            customTitle: 'Admin Center Wall Title',
            customPrice: 7777,
            cropRect: [0.281, 0.071, 0.579, 0.518],
          },
        ],
      },
    };

    const living = resolveLivingRoomShowcaseProducts(payload);
    expect(living).toHaveLength(1);
    expect(living[0].id).toBe('custom-center-99');

    const bays = resolveGalleryCollections(payload, 15);
    expect(bays[7].artworks[0].title).toBe('Admin Center Wall Title');
    expect(bays[7].artworks[0].sellingPrice).toBe(7777);
    expect(bays[7].artworks[0].imageUrl).toBe('/images/canvas-art/royal-peacock-jharokha-canvas.jpg');
    expect(bays[7].artworks[0].cropRect).toEqual([0.281, 0.071, 0.579, 0.518]);
    expect(bays[7].href).toBe('/product/custom-pinned-heritage-artwork');

    // Prioritizes isFeatured artworks ahead of non-featured artworks consistently between Admin and Storefront
    const livingCenterpiece = makeBaseProduct({
      _id: 'living-cp',
      title: 'Majestic Mountain Sunset – 5-Piece Canvas Wall Art',
      slug: 'majestic-mountain-sunset-5-piece-canvas-wall-art',
      isFeatured: true,
    });
    const mixedFeaturedPool: Product[] = [
      makeBaseProduct({
        _id: 'nonfeat-new',
        title: 'Unfeatured Recent Study',
        slug: 'unfeatured-recent-study',
        isFeatured: false,
      }),
      makeBaseProduct({
        _id: 'feat-curated',
        title: 'Featured Curated Study',
        slug: 'featured-curated-study',
        isFeatured: true,
      }),
    ];
    const mixedCols = resolveGalleryCollections(
      {
        sections: [],
        categories: [],
        canvasCollection: [livingCenterpiece, ...mixedFeaturedPool],
        featured: [livingCenterpiece, mixedFeaturedPool[1]],
        bestsellers: [livingCenterpiece],
        newArrivals: [],
        limitedEdition: [],
        liveAuctions: [],
      },
      15
    );
    expect(mixedCols[0].artworks[0].slug).toBe('featured-curated-study');
    expect(mixedCols[1].artworks[0].slug).toBe('unfeatured-recent-study');
  });
});
