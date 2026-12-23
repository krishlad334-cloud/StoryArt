import { FilterQuery, Types } from 'mongoose';
import { Category } from '../models/Category';
import { IProduct } from '../models/Product';
import { getOrSetCache } from './memoryCache';

export async function getCanvasCategoryIds(): Promise<Types.ObjectId[]> {
  return getOrSetCache('canvas-cat-ids', 60_000, async () => {
    const canvasCategory = await Category.findOne({ slug: 'canvas-art' }).select('_id').lean();
    if (!canvasCategory) return [];

    const childIds = await Category.find({ parentCategory: canvasCategory._id }).distinct('_id');
    return [canvasCategory._id, ...childIds];
  });
}

export function canvasProductFilter(
  filter: FilterQuery<IProduct>,
  canvasCategoryIds: Types.ObjectId[]
): FilterQuery<IProduct> {
  return {
    ...filter,
    productType: 'physical',
    $and: [
      ...(filter.$and || []),
      {
        $or: [
          { materials: /canvas/i },
          { tags: /canvas/i },
          ...(canvasCategoryIds.length
            ? [
                { category: { $in: canvasCategoryIds } },
                { subcategory: { $in: canvasCategoryIds } },
              ]
            : []),
        ],
      },
    ],
  };
}

export function isRollerBlindItem(item: {
  slug?: string;
  tags?: string[];
  category?: unknown;
}): boolean {
  const catSlug =
    item.category && typeof item.category === 'object' && 'slug' in item.category
      ? String((item.category as { slug?: string }).slug || '')
      : '';
  if (catSlug === 'roller-blinds') return true;
  if (Array.isArray(item.tags) && item.tags.includes('roller-blinds')) return true;
  return Boolean(item.slug && /roller-blind/i.test(item.slug));
}

export function interleaveCanvasAndRollerBlinds<
  T extends { slug?: string; tags?: string[]; category?: unknown }
>(items: T[]): T[] {
  const canvases: T[] = [];
  const blinds: T[] = [];
  for (const item of items) {
    if (isRollerBlindItem(item)) blinds.push(item);
    else canvases.push(item);
  }
  const ordered: T[] = [];
  const maxLen = Math.max(canvases.length, blinds.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < canvases.length) ordered.push(canvases[i]);
    if (i < blinds.length) ordered.push(blinds[i]);
  }
  return ordered;
}
