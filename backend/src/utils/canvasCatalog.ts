import { FilterQuery, Types } from 'mongoose';
import { Category } from '../models/Category';
import { IProduct } from '../models/Product';

export async function getCanvasCategoryIds(): Promise<Types.ObjectId[]> {
  const canvasCategory = await Category.findOne({ slug: 'canvas-art' }).select('_id').lean();
  if (!canvasCategory) return [];

  const childIds = await Category.find({ parentCategory: canvasCategory._id }).distinct('_id');
  return [canvasCategory._id, ...childIds];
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
