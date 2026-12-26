import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { authenticate, requireAdmin } from '../../middlewares/auth';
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

const ALLOWED_IMAGE_EXTENSIONS = new Set(['', '.jpg', '.jpeg', '.png', '.webp']);

const ALLOWED_ADMIN_UPLOAD_FOLDERS = new Set([
  'story-art/gallery',
  'story-art/products',
  'story-art/categories',
  'story-art/auctions',
  'story-art/banners',
  'story-art/homepage',
  'story-art/reviews',
  'story-art/custom-frames',
]);

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype) || !ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      cb(
        new AppError(
          'Only JPG, PNG, and WEBP artwork images up to 10MB are allowed',
          400,
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

router.post(
  '/custom-frame',
  authenticate,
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
        filename: path.basename(req.file.originalname || 'custom-artwork.jpg').slice(0, 120),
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
    const rawFolder =
      typeof req.body?.folder === 'string' && req.body.folder.trim()
        ? req.body.folder.trim().toLowerCase()
        : 'story-art/gallery';
    if (!ALLOWED_ADMIN_UPLOAD_FOLDERS.has(rawFolder)) {
      throw new AppError('Invalid upload folder target', 400, 'INVALID_UPLOAD_FOLDER');
    }
    const uploaded = await uploadPublicImage(req.file.buffer, rawFolder);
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
