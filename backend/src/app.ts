import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors, { CorsOptions } from 'cors';
import crypto from 'crypto';
import express, { Request, Response } from 'express';
import fs from 'fs/promises';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import path from 'path';
import { env, integrationStatus } from './config/env';
import { isAllowedCorsOrigin } from './config/cors';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { generalApiLimiter } from './middlewares/rateLimiter';
import addressRoutes from './modules/addresses/address.routes';
import adminRoutes from './modules/admin';
import auctionRoutes from './modules/auctions/auction.routes';
import authRoutes from './modules/auth/auth.routes';
import cartRoutes from './modules/cart/cart.routes';
import categoryRoutes from './modules/categories/category.routes';
import downloadRoutes from './modules/downloads/download.routes';
import notificationRoutes from './modules/notifications/notification.routes';
import orderRoutes from './modules/orders/order.routes';
import paymentRoutes from './modules/payments/payment.routes';
import productRoutes from './modules/products/product.routes';
import publicRoutes from './modules/public/public.routes';
import reviewRoutes from './modules/reviews/review.routes';
import uploadRoutes from './modules/uploads/upload.routes';
import wishlistRoutes from './modules/wishlist/wishlist.routes';
import { sendSuccess } from './utils/apiResponse';
import { sanitizeObject } from './utils/sanitize';
import { MediaAsset } from './models/MediaAsset';
import { detectImageMimeType } from './utils/imageMime';

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req: Request & { requestId?: string }, res, next) => {
    const rawHeaderId = String(req.headers['x-request-id'] || '')
      .replace(/[^a-zA-Z0-9._-]/g, '')
      .slice(0, 64);
    const requestId = rawHeaderId || crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
      callback(null, isAllowedCorsOrigin(origin, env.corsOrigins, env.isProd));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-guest-session-id',
      'x-razorpay-signature',
      'x-request-id',
    ],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 86400,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(compression());
  app.use(cookieParser());

  if (!env.isTest) {
    app.use(morgan('dev'));
  }

  app.use(
    express.json({
      limit: '2mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        if (req.originalUrl.includes('/api/v1/payments/webhook')) {
          req.rawBody = buf;
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Sanitize incoming JSON, query parameters, and route params against NoSQL operators and script payloads
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = sanitizeObject(req.query) as typeof req.query;
    }
    if (req.params && typeof req.params === 'object') {
      req.params = sanitizeObject(req.params) as typeof req.params;
    }
    next();
  });

  app.use('/api', generalApiLimiter);

  // Serve image content using its actual format, even when an older filename has the wrong extension.
  app.get('/uploads/*', async (req, res, next) => {
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const relativePath = req.path.replace(/^\/uploads\/?/, '');
    const filePath = path.resolve(uploadsRoot, relativePath);
    const relativeFilePath = path.relative(uploadsRoot, filePath);
    if (relativeFilePath.startsWith('..') || path.isAbsolute(relativeFilePath)) {
      next();
      return;
    }

    let data: Buffer;
    try {
      data = await fs.readFile(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        next(error);
        return;
      }

      const assetPath = `/uploads/${relativeFilePath.replace(/\\/g, '/')}`;
      const asset = await MediaAsset.findOne({ relativePath: assetPath }).select('+data').lean();
      if (!asset?.data) {
        next();
        return;
      }
      const rawData = asset.data as unknown;
      data = Buffer.isBuffer(rawData)
        ? rawData
        : Buffer.from(
            (rawData as { buffer?: Uint8Array })?.buffer ?? (rawData as Uint8Array)
          );
    }

    const detectedMime = detectImageMimeType(data);
    if (!detectedMime) {
      res.status(415).json({
        success: false,
        message: 'Unsupported or corrupted image format',
        code: 'UNSUPPORTED_MEDIA_TYPE',
      });
      return;
    }

    const etag = `"${data.length.toString(16)}-${crypto.createHash('sha1').update(data).digest('hex').slice(0, 16)}"`;
    res.setHeader('Content-Type', detectedMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'");
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', etag);

    const ifNoneMatch = req.headers['if-none-match'];
    if (ifNoneMatch && (ifNoneMatch === etag || ifNoneMatch.split(',').map((s) => s.trim()).includes(etag))) {
      res.status(304).end();
      return;
    }

    res.send(data);
  });

  const sendHealthStatus = (_req: Request, res: Response) => {
    const readyState = mongoose.connection.readyState;
    const dbConnected = readyState === 1;
    return sendSuccess(res, {
      status: dbConnected ? 'ok' : 'degraded',
      service: 'story-art-backend',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        connected: dbConnected,
        state: mongoose.STATES[readyState] || 'unknown',
        name: mongoose.connection.name || null,
      },
      integrations: integrationStatus,
    });
  };

  app.get('/api/health', sendHealthStatus);
  app.get('/api/v1/health', sendHealthStatus);

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/addresses', addressRoutes);
  app.use('/api/v1/categories', categoryRoutes);
  app.use('/api/v1/products', productRoutes);
  app.use('/api/v1/cart', cartRoutes);
  app.use('/api/v1/wishlist', wishlistRoutes);
  app.use('/api/v1/uploads', uploadRoutes);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1/payments', paymentRoutes);
  app.use('/api/v1/auctions', auctionRoutes);
  app.use('/api/v1/reviews', reviewRoutes);
  app.use('/api/v1/downloads', downloadRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1', publicRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
