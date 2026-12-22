import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSave = vi.fn().mockResolvedValue(undefined);
const mockMakePublic = vi.fn().mockResolvedValue(undefined);
const mockDelete = vi.fn().mockResolvedValue(undefined);
const mockFile = vi.fn(() => ({
  save: mockSave,
  makePublic: mockMakePublic,
  delete: mockDelete,
}));
const mockBucket = vi.fn(() => ({
  file: mockFile,
}));

vi.mock('@google-cloud/storage', () => ({
  Storage: vi.fn(() => ({
    bucket: mockBucket,
  })),
}));

const VALID_PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('Google Cloud Storage (GCS Bucket) & Media Storage Service', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env.NODE_ENV = 'test';
    process.env.STORAGE_PROVIDER = 'auto';
    process.env.GCS_BUCKET_NAME = 'storyart-gallery-test-bucket';
    process.env.GCS_PROJECT_ID = 'storyart-gcp-project';
    process.env.GCS_CLIENT_EMAIL = 'uploader@storyart-gcp-project.iam.gserviceaccount.com';
    process.env.GCS_PRIVATE_KEY = '-----BEGIN PRIVATE KEY-----\\nMOCKKEYLINE\\n-----END PRIVATE KEY-----\\n';
    delete process.env.GCS_CREDENTIALS_JSON;
    delete process.env.GCS_PUBLIC_BASE_URL;
    delete process.env.GCS_MAKE_PUBLIC;
  });

  it('normalizes escaped newlines in GCS private keys and parses JSON/base64 service account credentials', async () => {
    const { normalizePrivateKey, parseGcsServiceAccountJson, env, integrationStatus } = await import(
      '../src/config/env'
    );

    expect(normalizePrivateKey('line1\\nline2\\n')).toBe('line1\nline2\n');
    expect(env.gcsPrivateKey).toBe('-----BEGIN PRIVATE KEY-----\nMOCKKEYLINE\n-----END PRIVATE KEY-----\n');
    expect(integrationStatus.gcsConfigured).toBe(true);
    expect(integrationStatus.mediaProvider).toBe('gcs');

    const sampleJson = JSON.stringify({
      project_id: 'gcp-json-proj',
      client_email: 'sa@gcp-json-proj.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nJSONKEY\\n-----END PRIVATE KEY-----',
    });

    expect(parseGcsServiceAccountJson(sampleJson)).toEqual({
      projectId: 'gcp-json-proj',
      clientEmail: 'sa@gcp-json-proj.iam.gserviceaccount.com',
      privateKey: '-----BEGIN PRIVATE KEY-----\nJSONKEY\n-----END PRIVATE KEY-----',
    });

    const base64Json = Buffer.from(sampleJson, 'utf8').toString('base64');
    expect(parseGcsServiceAccountJson(base64Json).projectId).toBe('gcp-json-proj');
  });

  it('uploads verified image buffers to the configured GCS bucket and returns public storage.googleapis.com URLs', async () => {
    const { uploadPublicImage, extractGcsObjectKey, deleteUploadedImage } = await import(
      '../src/services/cloudinaryService'
    );

    const uploaded = await uploadPublicImage(VALID_PNG_HEADER, 'story-art/products');

    expect(uploaded.provider).toBe('gcs');
    expect(uploaded.url).toMatch(
      /^https:\/\/storage\.googleapis\.com\/storyart-gallery-test-bucket\/story-art\/products\/.+\.png$/
    );
    expect(uploaded.publicId).toMatch(
      /^gs:\/\/storyart-gallery-test-bucket\/story-art\/products\/.+\.png$/
    );

    expect(mockBucket).toHaveBeenCalledWith('storyart-gallery-test-bucket');
    expect(mockSave).toHaveBeenCalledWith(
      VALID_PNG_HEADER,
      expect.objectContaining({
        resumable: false,
        contentType: 'image/png',
      })
    );
    expect(mockMakePublic).not.toHaveBeenCalled();

    const parsedFromUrl = extractGcsObjectKey(uploaded.url);
    const parsedFromGs = extractGcsObjectKey(uploaded.publicId);
    expect(parsedFromUrl).toBeTruthy();
    expect(parsedFromUrl).toBe(parsedFromGs);

    await deleteUploadedImage(uploaded.publicId);
    expect(mockDelete).toHaveBeenCalledWith({ ignoreNotFound: true });
  });

  it('rejects non-image buffers before invoking Google Cloud Storage', async () => {
    const { uploadPublicImage } = await import('../src/services/cloudinaryService');

    await expect(
      uploadPublicImage(Buffer.from('not-an-image'), 'story-art/products')
    ).rejects.toThrow(/not a valid JPG, PNG, or WEBP image/i);

    expect(mockSave).not.toHaveBeenCalled();
  });

  it('defaults to MongoDB Atlas storage when cloud storage keys are absent and enforces 5 MB protection', async () => {
    delete process.env.GCS_BUCKET_NAME;
    delete process.env.GCS_PROJECT_ID;
    delete process.env.GCS_CLIENT_EMAIL;
    delete process.env.GCS_PRIVATE_KEY;

    const { integrationStatus } = await import('../src/config/env');
    expect(integrationStatus.gcsConfigured).toBe(false);
    expect(integrationStatus.cloudinaryConfigured).toBe(false);
    expect(integrationStatus.mediaProvider).toBe('local_fallback');

    const { uploadPublicImage } = await import('../src/services/cloudinaryService');
    const oversizedPng = Buffer.concat([
      VALID_PNG_HEADER,
      Buffer.alloc(5 * 1024 * 1024 + 100),
    ]);

    await expect(
      uploadPublicImage(oversizedPng, 'story-art/products')
    ).rejects.toThrow(/exceeds the 5 MB limit for MongoDB Atlas media storage/i);
  });
});
