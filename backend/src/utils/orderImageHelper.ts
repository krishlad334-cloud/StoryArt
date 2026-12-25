import fs from 'fs';
import path from 'path';
import { MediaAsset } from '../models/MediaAsset';

const FALLBACK_CANVAS_IMAGES = [
  '/images/canvas-earth-horizon.jpg',
  '/images/impasto-terracotta-oak.jpg',
  '/images/canvas-art/coastal-horizon-canvas.jpg',
  '/images/canvas-art/emerald-mist-valleys-canvas.jpg',
  '/images/canvas-art/travertine-arches-canvas.jpg',
  '/images/canvas-art/ochre-forest-abstract-canvas.jpg',
];

const pickFallbackCanvasImage = (seed?: string): string => {
  const input = (seed || '').trim();
  if (!input) return FALLBACK_CANVAS_IMAGES[0];
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_CANVAS_IMAGES[hash % FALLBACK_CANVAS_IMAGES.length];
};

const extractUploadRelativePath = (rawUrl?: string | null): string | null => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim().replace(/\\/g, '/');
  if (!trimmed) return null;
  if (trimmed.startsWith('/uploads/')) {
    return trimmed.split('?')[0];
  }
  if (trimmed.startsWith('uploads/')) {
    return `/${trimmed.split('?')[0]}`;
  }
  const match = trimmed.match(/\/uploads\/[^?#\s]+/i);
  return match ? match[0] : null;
};

const hasLocalDiskFile = (relativeUploadPath: string): boolean => {
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  const candidate = path.resolve(uploadsRoot, relativeUploadPath.replace(/^\/uploads\/?/, ''));
  const rel = path.relative(uploadsRoot, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return false;
  try {
    return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
};

type LeanOrderItem = {
  product?: unknown;
  title?: string;
  slug?: string;
  sku?: string;
  image?: string;
  [key: string]: unknown;
};

type LeanOrderLike = {
  items?: LeanOrderItem[];
  [key: string]: unknown;
};

/**
 * Resolve reliable product artwork URLs on order line items:
 * 1. Keep verified existing snapshot/product images (disk uploads, MongoDB MediaAssets, bundled images, remote HTTPS).
 * 2. Heal stale/missing `/uploads/...` URLs (e.g. wiped ephemeral disk) from live Product images or curated gallery fallbacks.
 */
export async function hydrateOrderItemsWithValidImages<T extends LeanOrderLike>(orders: T[]): Promise<T[]> {
  if (!Array.isArray(orders) || orders.length === 0) return orders;

  const uploadPathSet = new Set<string>();

  for (const order of orders) {
    for (const item of order.items || []) {
      const snapshotUpload = extractUploadRelativePath(item.image);
      if (snapshotUpload) uploadPathSet.add(snapshotUpload);

      const pop =
        item.product && typeof item.product === 'object' && 'images' in item.product
          ? (item.product as { images?: Array<{ url?: string }> })
          : null;
      for (const img of pop?.images || []) {
        const prodUpload = extractUploadRelativePath(img.url);
        if (prodUpload) uploadPathSet.add(prodUpload);
      }
    }
  }

  const validUploadPaths = new Set<string>();
  const unresolvedPaths: string[] = [];

  for (const relPath of uploadPathSet) {
    if (hasLocalDiskFile(relPath)) {
      validUploadPaths.add(relPath);
    } else {
      unresolvedPaths.push(relPath);
    }
  }

  if (unresolvedPaths.length > 0) {
    try {
      const assets = await MediaAsset.find({ relativePath: { $in: unresolvedPaths } })
        .select('relativePath')
        .lean();
      for (const asset of assets) {
        if (asset.relativePath) validUploadPaths.add(asset.relativePath);
      }
    } catch {
      // Non-fatal: continue with verified local & bundled assets
    }
  }

  const isUsableUrl = (candidate?: string | null): candidate is string => {
    if (!candidate || typeof candidate !== 'string') return false;
    const trimmed = candidate.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return false;
    const uploadRel = extractUploadRelativePath(trimmed);
    if (uploadRel) {
      return validUploadPaths.has(uploadRel);
    }
    return true;
  };

  return orders.map((order) => ({
    ...order,
    items: (order.items || []).map((item) => {
      const pop =
        item.product && typeof item.product === 'object' && '_id' in item.product
          ? (item.product as {
              _id: unknown;
              slug?: string;
              images?: Array<{ url?: string; isPrimary?: boolean }>;
            })
          : null;

      const productSlug = item.slug || pop?.slug;
      const orderedProductUrls = [
        ...(pop?.images?.filter((img) => img.isPrimary).map((img) => img.url) || []),
        ...(pop?.images?.filter((img) => !img.isPrimary).map((img) => img.url) || []),
      ];

      let resolvedImage: string | undefined = isUsableUrl(item.image) ? item.image : undefined;
      if (!resolvedImage) {
        resolvedImage = orderedProductUrls.find((url) => isUsableUrl(url));
      }
      if (!resolvedImage) {
        resolvedImage = pickFallbackCanvasImage(productSlug || item.title || item.sku);
      }

      return {
        ...item,
        product: pop ? pop._id : item.product,
        slug: productSlug,
        image: resolvedImage,
      };
    }),
  }));
}
