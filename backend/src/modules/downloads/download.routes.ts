import { Router } from 'express';
import { Types } from 'mongoose';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { DigitalAsset } from '../../models/DigitalAsset';
import { DownloadGrant } from '../../models/DownloadGrant';
import { Order } from '../../models/Order';
import {
  readPrivateAssetContent,
  signGrantAccessUrl,
  verifyGrantSignature,
} from '../../services/digitalStorageService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const grants = await DownloadGrant.find({ user: req.user!._id })
      .populate('product', 'title slug images')
      .populate('order', 'orderNumber paymentStatus createdAt')
      .populate('digitalAsset', 'title fileFormat dimensionsLabel fileSizeBytes licenseType licenseText version')
      .sort({ createdAt: -1 })
      .lean();

    const mapped = grants.map((grant) => ({
      ...grant,
      remainingDownloads: Math.max(0, grant.maxDownloads - grant.downloadsUsed),
      isExpired: new Date() > new Date(grant.expiresAt),
      secureDownloadUrl:
        !grant.isRevoked &&
        grant.downloadsUsed < grant.maxDownloads &&
        new Date() <= new Date(grant.expiresAt)
          ? signGrantAccessUrl(String(grant._id), grant.grantToken)
          : null,
    }));

    return sendSuccess(res, mapped);
  })
);

router.get(
  '/:grantId/file',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const grantId = String(req.params.grantId || '');
    const token = String(req.query.token || '');
    const sig = String(req.query.sig || '');

    if (
      !Types.ObjectId.isValid(grantId) ||
      !token ||
      !sig ||
      !verifyGrantSignature(grantId, token, sig)
    ) {
      throw new AppError('Unauthorized or malformed download signature', 403, 'DOWNLOAD_UNAUTHORIZED');
    }

    const grant = await DownloadGrant.findOne({
      _id: grantId,
      grantToken: token,
    });

    if (!grant) {
      throw new AppError('Download grant not found', 404, 'GRANT_NOT_FOUND');
    }

    if (grant.isRevoked) {
      throw new AppError('Access to this digital asset has been revoked', 403, 'GRANT_REVOKED');
    }

    if (new Date() > grant.expiresAt) {
      throw new AppError('This download link has expired', 403, 'GRANT_EXPIRED');
    }

    if (grant.downloadsUsed >= grant.maxDownloads) {
      throw new AppError('Download limit reached for this purchase', 403, 'DOWNLOAD_LIMIT_REACHED');
    }

    const order = await Order.findById(grant.order);
    if (!order || order.paymentStatus !== 'paid' || String(order.user) !== String(grant.user)) {
      throw new AppError('Payment has not been verified for this digital download', 403, 'PAYMENT_NOT_VERIFIED');
    }

    const asset = await DigitalAsset.findById(grant.digitalAsset).select('+inlineData');
    if (!asset || !asset.isActive) {
      throw new AppError('Digital file unavailable', 404, 'ASSET_NOT_FOUND');
    }

    const fileBuffer = await readPrivateAssetContent(asset.storageKey, asset.inlineData);
    if (!fileBuffer) {
      throw new AppError('Master digital asset file missing from private vault', 404, 'FILE_MISSING');
    }

    const claimedGrant = await DownloadGrant.findOneAndUpdate(
      {
        _id: grant._id,
        grantToken: token,
        isRevoked: false,
        expiresAt: { $gt: new Date() },
        $expr: { $lt: ['$downloadsUsed', '$maxDownloads'] },
      },
      {
        $inc: { downloadsUsed: 1 },
        $push: {
          downloadHistory: {
            downloadedAt: new Date(),
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
          },
        },
      },
      { new: true }
    );

    if (!claimedGrant) {
      throw new AppError('Download limit reached for this purchase', 403, 'DOWNLOAD_LIMIT_REACHED');
    }

    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asset.originalFilename.replace(/["\r\n]/g, '')}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(fileBuffer);
  })
);

export default router;
