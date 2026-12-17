import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env, integrationStatus } from '../config/env';
import { MediaAsset } from '../models/MediaAsset';
import { AppError } from '../utils/AppError';
import { detectImageMimeType } from '../utils/imageMime';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

if (integrationStatus.cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export interface UploadedImageResult {
  url: string;
  publicId: string;
  provider: 'cloudinary' | 'local_fallback';
}

export const uploadPublicImage = async (
  fileBuffer: Buffer,
  folder = 'story-art/products'
): Promise<UploadedImageResult> => {
  const mimeType = detectImageMimeType(fileBuffer);
  if (!mimeType) {
    throw new AppError('The uploaded file is not a valid JPG, PNG, or WEBP image', 400, 'INVALID_FILE_TYPE');
  }

  if (integrationStatus.cloudinaryConfigured) {
    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        },
        (error, res) => {
          if (error || !res) {
            reject(error || new Error('Cloudinary upload failed'));
            return;
          }
          resolve({ secure_url: res.secure_url, public_id: res.public_id });
        }
      );
      stream.end(fileBuffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      provider: 'cloudinary',
    };
  }

  const ext = MIME_TO_EXT[mimeType];
  const safeSubdir = folder.replace(/[^a-z0-9/_-]/gi, '');
  const uploadsRoot = path.resolve(process.cwd(), 'uploads', safeSubdir);
  await fs.mkdir(uploadsRoot, { recursive: true });

  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(uploadsRoot, fileName);
  await fs.writeFile(fullPath, fileBuffer);

  const relativePath = `/uploads/${safeSubdir}/${fileName}`.replace(/\\/g, '/');

  if (fileBuffer.length <= 10 * 1024 * 1024) {
    await MediaAsset.create({
      relativePath,
      mimeType,
      sizeBytes: fileBuffer.length,
      data: fileBuffer,
    });
  }

  return {
    url: relativePath,
    publicId: relativePath,
    provider: 'local_fallback',
  };
};

export const deleteUploadedImage = async (publicId: string): Promise<void> => {
  if (!publicId) return;
  if (integrationStatus.cloudinaryConfigured && !publicId.startsWith('/uploads/')) {
    await cloudinary.uploader.destroy(publicId).catch(() => undefined);
    return;
  }
  if (publicId.startsWith('/uploads/')) {
    const localPath = path.resolve(process.cwd(), publicId.replace(/^\/+/, ''));
    await fs.unlink(localPath).catch(() => undefined);
    await MediaAsset.deleteOne({ relativePath: publicId }).catch(() => undefined);
  }
};
