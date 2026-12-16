import { Router } from 'express';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { Notification } from '../../models/Notification';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ user: req.user!._id }).sort({ createdAt: -1 }).limit(40).lean(),
      Notification.countDocuments({ user: req.user!._id, isRead: false }),
    ]);

    return sendSuccess(res, { items, unreadCount });
  })
);

router.patch(
  '/read-all',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await Notification.updateMany({ user: req.user!._id, isRead: false }, { $set: { isRead: true } });
    return sendSuccess(res, { unreadCount: 0 }, 'All notifications marked as read');
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user!._id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!updated) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
    return sendSuccess(res, updated);
  })
);

export default router;
