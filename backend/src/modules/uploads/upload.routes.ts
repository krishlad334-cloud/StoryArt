import { Router } from 'express';
import multer from 'multer';
import { authenticate, optionalAuth, requireAdmin } from '../../middlewares/auth';
import { uploadPublicImage } from '../../services/cloudinaryService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';

const router = Router();

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(new AppError('Only JPG, PNG, and WEBP artwork images up to 10MB are allowed', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

router.post(
  '/custom-frame',
  optionalAuth,
  uploadImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('Please upload an artwork or photograph file', 400, 'FILE_REQUIRED');
    }

    const uploaded = await uploadPublicImage(
      req.file.buffer,
      'story-art/custom-frames'
    );

    return sendSuccess(
      res,
      {
        url: uploaded.url,
        publicId: uploaded.publicId,
        filename: req.file.originalname,
        sizeBytes: req.file.size,
        provider: uploaded.provider,
      },
      'Custom photo uploaded',
      201
    );
  })
);

router.post(
  '/admin-media',
  authenticate,
  requireAdmin,
  uploadImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('Image file is required', 400, 'FILE_REQUIRED');
    }
    const folder = typeof req.body?.folder === 'string' ? req.body.folder : 'story-art/gallery';
    const uploaded = await uploadPublicImage(req.file.buffer, folder);
    return sendSuccess(res, uploaded, 'Image uploaded', 201);
  })
);

router.post(
  '/review-media',
  authenticate,
  uploadImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('Review photo file is required', 400, 'FILE_REQUIRED');
    }
    const uploaded = await uploadPublicImage(req.file.buffer, 'story-art/reviews');
    return sendSuccess(res, uploaded, 'Review photo uploaded', 201);
  })
);

export default router;
