import fs from 'fs';
import { Router } from 'express';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { DigitalAsset } from '../../models/DigitalAsset';
import { DownloadGrant } from '../../models/DownloadGrant';
import { Order } from '../../models/Order';
import {
  getPrivateAssetFullPath,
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
    const token = String(req.query.token || '');
    const sig = String(req.query.sig || '');

    if (!token || !sig || !verifyGrantSignature(String(req.params.grantId), token, sig)) {
      throw new AppError('Unauthorized or malformed download signature', 403, 'DOWNLOAD_UNAUTHORIZED');
    }

    const grant = await DownloadGrant.findOne({
      _id: req.params.grantId,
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
    if (!order || order.paymentStatus !== 'paid') {
      throw new AppError('Payment has not been verified for this digital download', 403, 'PAYMENT_NOT_VERIFIED');
    }

    const asset = await DigitalAsset.findById(grant.digitalAsset);
    if (!asset || !asset.isActive) {
      throw new AppError('Digital file unavailable', 404, 'ASSET_NOT_FOUND');
    }

    const filePath = getPrivateAssetFullPath(asset.storageKey);
    if (!fs.existsSync(filePath)) {
      throw new AppError('Master digital asset file missing from private vault', 404, 'FILE_MISSING');
    }

    grant.downloadsUsed += 1;
    grant.downloadHistory.push({
      downloadedAt: new Date(),
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    await grant.save();

    res.setHeader('Content-Type', asset.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asset.originalFilename.replace(/"/g, '')}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(filePath).pipe(res);
  })
);

export default router;
