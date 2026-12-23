import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middlewares/auth';
import { invalidateAllPublicCatalogCache } from '../../utils/memoryCache';
import adminAuctionsRoutes from './admin.auctions.routes';
import adminCatalogRoutes from './admin.catalog.routes';
import adminDashboardRoutes from './admin.dashboard.routes';
import adminEngagementRoutes from './admin.engagement.routes';
import adminOrdersRoutes from './admin.orders.routes';

const router = Router();

router.use(authenticate, requireAdmin);
router.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        invalidateAllPublicCatalogCache();
      }
    });
  }
  next();
});
router.use(adminDashboardRoutes);
router.use(adminCatalogRoutes);
router.use(adminOrdersRoutes);
router.use(adminAuctionsRoutes);
router.use(adminEngagementRoutes);

export default router;
