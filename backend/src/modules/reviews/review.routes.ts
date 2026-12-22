import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Order } from '../../models/Order';
import { Product } from '../../models/Product';
import { Review } from '../../models/Review';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

const createReviewSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(5).max(1500),
  images: z
    .array(z.string().trim().min(1).max(600))
    .max(3)
    .optional(),
});

export const recalculateProductRating = async (productId: Types.ObjectId | string) => {
  const stats = await Review.aggregate([
    { $match: { product: new Types.ObjectId(productId), moderationStatus: 'approved' } },
    {
      $group: {
        _id: '$product',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const ratingAvg = stats[0]?.avg ? Number(stats[0].avg.toFixed(1)) : 0;
  const ratingCount = stats[0]?.count || 0;
  await Product.findByIdAndUpdate(productId, { $set: { ratingAvg, ratingCount } });
};

router.get(
  '/product/:productId',
  asyncHandler(async (req, res) => {
    const reviews = await Review.find({
      product: req.params.productId,
      moderationStatus: 'approved',
    })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, reviews);
  })
);

router.use(authenticate);

router.get(
  '/my-reviews',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const reviews = await Review.find({ user: req.user!._id })
      .populate('product', 'title slug images')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, reviews);
  })
);

router.post(
  '/',
  validateRequest({ body: createReviewSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { productId, orderId, rating, title, comment, images } = req.body;

    // Verify customer has an eligible paid/delivered purchase of this product
    const eligibleOrder = await Order.findOne({
      _id: orderId,
      user: req.user!._id,
      paymentStatus: 'paid',
      fulfillmentStatus: { $in: ['delivered', 'payment_confirmed', 'shipped', 'out_for_delivery'] },
      'items.product': new Types.ObjectId(productId),
    });

    if (!eligibleOrder) {
      throw new AppError(
        'Only customers with a verified completed purchase of this artwork can submit a review',
        403,
        'VERIFIED_PURCHASE_REQUIRED'
      );
    }

    const existing = await Review.findOne({
      product: productId,
      user: req.user!._id,
      order: orderId,
    });
    if (existing) {
      throw new AppError('You have already reviewed this purchase', 409, 'REVIEW_EXISTS');
    }

    const review = await Review.create({
      product: productId,
      user: req.user!._id,
      order: orderId,
      rating,
      title,
      comment,
      images: Array.isArray(images) ? images.slice(0, 3) : [],
      isVerifiedPurchase: true,
      moderationStatus: 'approved',
    });

    await recalculateProductRating(productId);
    const populated = await Review.findById(review._id).populate('user', 'name');
    return sendSuccess(res, populated, 'Thank you for sharing your review', 201);
  })
);

router.post(
  '/:reviewId/report',
  asyncHandler(async (req, res) => {
    const updated = await Review.findByIdAndUpdate(
      req.params.reviewId,
      { $inc: { reportedCount: 1 } },
      { new: true }
    );
    if (!updated) throw new AppError('Review not found', 404, 'REVIEW_NOT_FOUND');
    return sendSuccess(res, null, 'Review flagged for moderation');
  })
);

export default router;
