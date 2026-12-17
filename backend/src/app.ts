import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Request } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { env, integrationStatus } from './config/env';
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

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        const isLocalDevelopmentOrigin =
          !env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || '');

        if (!origin || env.corsOrigins.includes(origin) || isLocalDevelopmentOrigin) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );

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

  // Sanitize incoming JSON payloads against NoSQL operators and XSS scripts
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeObject(req.body);
    }
    next();
  });

  app.use('/api', generalApiLimiter);

  // Publicly uploaded non-sensitive images (disk first, MongoDB MediaAsset fallback for ephemeral containers)
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
  app.get('/uploads/*', async (req, res, next) => {
    try {
      const relativePath = req.path.startsWith('/uploads') ? req.path : `/uploads${req.path}`;
      const asset = await MediaAsset.findOne({ relativePath }).select('+data').lean();
      if (!asset?.data) {
        next();
        return;
      }
      res.setHeader('Content-Type', asset.mimeType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(asset.data);
    } catch {
      next();
    }
  });

  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(res, {
      status: 'ok',
      service: 'story-art-backend',
      timestamp: new Date().toISOString(),
      integrations: integrationStatus,
    });
  });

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
