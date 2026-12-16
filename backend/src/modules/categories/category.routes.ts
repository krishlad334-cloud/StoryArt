import { Router } from 'express';
import { Category } from '../../models/Category';
import { Product } from '../../models/Product';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    return sendSuccess(res, categories);
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!category) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }
    const subcategories = await Category.find({
      parentCategory: category._id,
      isActive: true,
    })
      .sort({ displayOrder: 1 })
      .lean();

    const productCount = await Product.countDocuments({
      $or: [{ category: category._id }, { subcategory: category._id }],
      status: 'published',
    });

    return sendSuccess(res, {
      ...category,
      subcategories,
      productCount,
    });
  })
);

export default router;
