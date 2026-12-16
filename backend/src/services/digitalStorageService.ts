import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';

const PRIVATE_ASSETS_DIR = path.resolve(process.cwd(), 'private-assets');

export const ensurePrivateAssetsDir = async (): Promise<void> => {
  await fs.mkdir(PRIVATE_ASSETS_DIR, { recursive: true });
};

export const savePrivateDigitalFile = async (
  buffer: Buffer,
  originalFilename: string
): Promise<{ storageKey: string; fileSizeBytes: number }> => {
  await ensurePrivateAssetsDir();
  const ext = path.extname(originalFilename) || '.pdf';
  const safeBase = path
    .basename(originalFilename, ext)
    .replace(/[^a-z0-9_-]/gi, '_')
    .slice(0, 48);
  const storageKey = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeBase}${ext}`;
  const targetPath = path.join(PRIVATE_ASSETS_DIR, storageKey);
  await fs.writeFile(targetPath, buffer);
  return {
    storageKey,
    fileSizeBytes: buffer.length,
  };
};

export const getPrivateAssetFullPath = (storageKey: string): string => {
  const sanitized = path.basename(storageKey);
  return path.join(PRIVATE_ASSETS_DIR, sanitized);
};

export const signGrantAccessUrl = (grantId: string, grantToken: string): string => {
  const sig = crypto
    .createHmac('sha256', env.downloadSigningSecret)
    .update(`${grantId}:${grantToken}`)
    .digest('hex');
  return `${env.appUrl}/api/v1/downloads/${grantId}/file?token=${encodeURIComponent(grantToken)}&sig=${sig}`;
};

export const verifyGrantSignature = (grantId: string, grantToken: string, sig: string): boolean => {
  const expected = crypto
    .createHmac('sha256', env.downloadSigningSecret)
    .update(`${grantId}:${grantToken}`)
    .digest('hex');
  if (expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
};
