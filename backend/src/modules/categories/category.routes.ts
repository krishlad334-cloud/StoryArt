import { Router } from 'express';
import { Category } from '../../models/Category';
import { Product } from '../../models/Product';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { canvasProductFilter, getCanvasCategoryIds } from '../../utils/canvasCatalog';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const canvasCategoryIds = await getCanvasCategoryIds();
    const publicFilter = canvasProductFilter({ status: 'published' }, canvasCategoryIds);
    const [categories, productCategoryIds, productSubcategoryIds] = await Promise.all([
      Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
        .lean(),
      Product.distinct('category', publicFilter),
      Product.distinct('subcategory', publicFilter),
    ]);
    const usedCategoryIds = new Set(
      [...productCategoryIds, ...productSubcategoryIds].map((id) => String(id))
    );
    return sendSuccess(
      res,
      categories.filter(
        (category) =>
          usedCategoryIds.has(String(category._id)) &&
          !/frame|digital|template/i.test(category.slug)
      )
    );
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!category || /frame|digital|template/i.test(category.slug)) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }
    const canvasCategoryIds = await getCanvasCategoryIds();
    const productFilter = canvasProductFilter(
      {
        $or: [{ category: category._id }, { subcategory: category._id }],
        status: 'published',
      },
      canvasCategoryIds
    );
    const [subcategories, productCount] = await Promise.all([
      Category.find({ parentCategory: category._id, isActive: true })
        .sort({ displayOrder: 1 })
        .lean(),
      Product.countDocuments(productFilter),
    ]);

    if (!productCount) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    return sendSuccess(res, {
      ...category,
      subcategories,
      productCount,
    });
  })
);

export default router;
