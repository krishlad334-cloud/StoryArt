import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middlewares/auth';
import adminAuctionsRoutes from './admin.auctions.routes';
import adminCatalogRoutes from './admin.catalog.routes';
import adminDashboardRoutes from './admin.dashboard.routes';
import adminEngagementRoutes from './admin.engagement.routes';
import adminOrdersRoutes from './admin.orders.routes';

const router = Router();

router.use(authenticate, requireAdmin);
router.use(adminDashboardRoutes);
router.use(adminCatalogRoutes);
router.use(adminOrdersRoutes);
router.use(adminAuctionsRoutes);
router.use(adminEngagementRoutes);

export default router;
