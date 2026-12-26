import { Router } from 'express';
import { Types } from 'mongoose';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { Product } from '../../models/Product';
import { Wishlist } from '../../models/Wishlist';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const wishlist = await Wishlist.findOne({ user: req.user!._id })
      .populate({
        path: 'items.product',
        select: 'title slug images basePrice discountPrice productType status variants ratingAvg isLimitedEdition',
      })
      .lean();

    const items = (wishlist?.items || []).filter((item) => Boolean(item.product));
    return sendSuccess(res, items);
  })
);

router.post(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const productId = String(req.body?.productId || '');
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppError('Invalid product ID', 400, 'INVALID_ID');
    }

    const product = await Product.findOne({ _id: productId, status: 'published' });
    if (!product) {
      throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    }

    let wishlist = await Wishlist.findOne({ user: req.user!._id });
    if (!wishlist) {
      wishlist = await Wishlist.create({ user: req.user!._id, items: [] });
    }

    const exists = wishlist.items.some((i) => String(i.product) === productId);
    if (!exists) {
      wishlist.items.push({ product: product._id, addedAt: new Date() });
      await wishlist.save();
    }

    const populated = await Wishlist.findById(wishlist._id)
      .populate({
        path: 'items.product',
        select: 'title slug images basePrice discountPrice productType status variants ratingAvg isLimitedEdition',
      })
      .lean();

    return sendSuccess(res, populated?.items || [], 'Added to wishlist', 201);
  })
);

router.delete(
  '/:productId',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const productId = String(req.params.productId || '');
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppError('Invalid product ID', 400, 'INVALID_ID');
    }
    const wishlist = await Wishlist.findOneAndUpdate(
      { user: req.user!._id },
      { $pull: { items: { product: new Types.ObjectId(productId) } } },
      { new: true }
    )
      .populate({
        path: 'items.product',
        select: 'title slug images basePrice discountPrice productType status variants ratingAvg isLimitedEdition',
      })
      .lean();

    return sendSuccess(res, wishlist?.items || [], 'Removed from wishlist');
  })
);

export default router;
