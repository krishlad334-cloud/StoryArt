import { Router } from 'express';
import { authenticate } from '../../middlewares/auth';
import { Category } from '../../models/Category';
import { Product } from '../../models/Product';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { canvasProductFilter, getCanvasCategoryIds } from '../../utils/canvasCatalog';
import { getOrSetCache } from '../../utils/memoryCache';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const visibleCategories = await getOrSetCache('categories:list', 30_000, async () => {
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
      return categories.filter(
        (category) =>
          usedCategoryIds.has(String(category._id)) &&
          !/frame|digital|template/i.test(category.slug)
      );
    });
    res.setHeader('Cache-Control', 'private, no-store');
    return sendSuccess(res, visibleCategories);
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const data = await getOrSetCache(`categories:slug:${slug}`, 30_000, async () => {
      const category = await Category.findOne({ slug, isActive: true }).lean();
      if (!category || /frame|digital|template/i.test(category.slug)) {
        return null;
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
        return null;
      }

      return {
        ...category,
        subcategories,
        productCount,
      };
    });

    if (!data) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }

    res.setHeader('Cache-Control', 'private, no-store');
    return sendSuccess(res, data);
  })
);

export default router;
