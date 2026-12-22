import { Storage } from '@google-cloud/storage';
import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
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

let cachedGcsStorage: Storage | null = null;

const getGcsStorage = (): Storage => {
  if (cachedGcsStorage) return cachedGcsStorage;

  if (env.gcsProjectId && env.gcsClientEmail && env.gcsPrivateKey) {
    cachedGcsStorage = new Storage({
      projectId: env.gcsProjectId,
      credentials: {
        client_email: env.gcsClientEmail,
        private_key: env.gcsPrivateKey,
      },
    });
  } else if (env.gcsKeyFilePath) {
    cachedGcsStorage = new Storage({
      ...(env.gcsProjectId ? { projectId: env.gcsProjectId } : {}),
      keyFilename: env.gcsKeyFilePath,
    });
  } else {
    cachedGcsStorage = new Storage();
  }

  return cachedGcsStorage;
};

export interface UploadedImageResult {
  url: string;
  publicId: string;
  provider: 'gcs' | 'cloudinary' | 'local_fallback';
}

export const extractGcsObjectKey = (
  publicIdOrUrl: string,
  bucketName = env.gcsBucketName,
  publicBaseUrl = env.gcsPublicBaseUrl
): string | null => {
  if (!publicIdOrUrl || !bucketName) return null;

  const gsPrefix = `gs://${bucketName}/`;
  if (publicIdOrUrl.startsWith(gsPrefix)) {
    return publicIdOrUrl.slice(gsPrefix.length);
  }

  const normalizedBase = publicBaseUrl ? `${publicBaseUrl.replace(/\/+$/, '')}/` : '';
  if (normalizedBase && publicIdOrUrl.startsWith(normalizedBase)) {
    return decodeURIComponent(publicIdOrUrl.slice(normalizedBase.length).split('?')[0]);
  }

  const gcsDirectPrefix = `https://storage.googleapis.com/${bucketName}/`;
  if (publicIdOrUrl.startsWith(gcsDirectPrefix)) {
    return decodeURIComponent(publicIdOrUrl.slice(gcsDirectPrefix.length).split('?')[0]);
  }

  return null;
};

export const uploadPublicImage = async (
  fileBuffer: Buffer,
  folder = 'story-art/products'
): Promise<UploadedImageResult> => {
  const mimeType = detectImageMimeType(fileBuffer);
  if (!mimeType) {
    throw new AppError('The uploaded file is not a valid JPG, PNG, or WEBP image', 400, 'INVALID_FILE_TYPE');
  }

  const ext = MIME_TO_EXT[mimeType];
  const safeSubdir = folder.replace(/[^a-z0-9/_-]/gi, '').replace(/^\/+|\/+$/g, '') || 'story-art/products';
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

  if (integrationStatus.mediaProvider === 'gcs' && integrationStatus.gcsConfigured) {
    const objectKey = `${safeSubdir}/${fileName}`;
    const storage = getGcsStorage();
    const bucket = storage.bucket(env.gcsBucketName);
    const file = bucket.file(objectKey);

    await file.save(fileBuffer, {
      resumable: false,
      contentType: mimeType,
      metadata: {
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });

    if (env.gcsMakePublicAcl) {
      await file.makePublic().catch(() => undefined);
    }

    const encodedObjectKey = objectKey
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');

    return {
      url: `${env.gcsPublicBaseUrl}/${encodedObjectKey}`,
      publicId: `gs://${env.gcsBucketName}/${objectKey}`,
      provider: 'gcs',
    };
  }

  if (
    integrationStatus.cloudinaryConfigured &&
    integrationStatus.mediaProvider !== 'local_fallback'
  ) {
    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: safeSubdir,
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

  const maxAtlasMediaBytes = 5 * 1024 * 1024;
  if (fileBuffer.length > maxAtlasMediaBytes) {
    throw new AppError(
      'Image exceeds the 5 MB limit for MongoDB Atlas media storage. Please compress to WebP/JPG under 2 MB or enable Google Bucket / Cloudinary.',
      400,
      'IMAGE_TOO_LARGE_FOR_ATLAS'
    );
  }

  const uploadsRoot = path.resolve(process.cwd(), 'uploads', safeSubdir);
  await fs.mkdir(uploadsRoot, { recursive: true });

  const fullPath = path.join(uploadsRoot, fileName);
  await fs.writeFile(fullPath, fileBuffer);

  const relativePath = `/uploads/${safeSubdir}/${fileName}`.replace(/\\/g, '/');

  await MediaAsset.create({
    relativePath,
    mimeType,
    sizeBytes: fileBuffer.length,
    data: fileBuffer,
  });

  return {
    url: relativePath,
    publicId: relativePath,
    provider: 'local_fallback',
  };
};

export const deleteUploadedImage = async (publicId: string): Promise<void> => {
  if (!publicId) return;

  const gcsObjectKey = extractGcsObjectKey(publicId);
  if (gcsObjectKey && integrationStatus.gcsConfigured) {
    const storage = getGcsStorage();
    await storage
      .bucket(env.gcsBucketName)
      .file(gcsObjectKey)
      .delete({ ignoreNotFound: true })
      .catch(() => undefined);
    return;
  }

  if (
    integrationStatus.cloudinaryConfigured &&
    !publicId.startsWith('/uploads/') &&
    !publicId.startsWith('gs://')
  ) {
    await cloudinary.uploader.destroy(publicId).catch(() => undefined);
    return;
  }

  if (publicId.startsWith('/uploads/')) {
    const localPath = path.resolve(process.cwd(), publicId.replace(/^\/+/, ''));
    await fs.unlink(localPath).catch(() => undefined);
    await MediaAsset.deleteOne({ relativePath: publicId }).catch(() => undefined);
  }
};
