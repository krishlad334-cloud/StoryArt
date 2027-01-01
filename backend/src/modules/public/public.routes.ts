import crypto from 'crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { env, integrationStatus } from '../../config/env';
import { authenticate } from '../../middlewares/auth';
import { inquiryRateLimiter, telemetryRateLimiter } from '../../middlewares/rateLimiter';
import { validateRequest } from '../../middlewares/validateRequest';
import { Auction } from '../../models/Auction';
import { Category } from '../../models/Category';
import { ContactInquiry, NewsletterSubscriber } from '../../models/Engagement';
import { HomepageSection } from '../../models/HomepageSection';
import { Order } from '../../models/Order';
import { Product } from '../../models/Product';
import { Setting } from '../../models/Setting';
import { Shipment } from '../../models/Shipment';
import { User } from '../../models/User';
import { sendEmail, wrapStoryArtEmail } from '../../services/emailService';
import { processAuctionLifecycle } from '../../services/auctionService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  canvasProductFilter,
  getCanvasCategoryIds,
  interleaveCanvasAndRollerBlinds,
} from '../../utils/canvasCatalog';
import { getOrSetCache } from '../../utils/memoryCache';
import { escapeHtml } from '../../utils/sanitize';

const CARD_PRODUCT_PROJECTION = '-description -seo -customizerOptions';

const router = Router();

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(20).optional(),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(3000),
  inquiryType: z
    .enum(['general', 'custom_framing', 'auction', 'order_support', 'wholesale'])
    .default('general'),
});

const newsletterSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  name: z.string().trim().max(100).optional(),
});

router.get(
  '/homepage',
  asyncHandler(async (_req, res) => {
    const payload = await getOrSetCache('homepage:v1', 15_000, async () => {
      await processAuctionLifecycle().catch(() => undefined);
      const canvasCategoryIds = await getCanvasCategoryIds();
      const [
        sections,
        allCategories,
        featured,
        bestsellers,
        newArrivals,
        limitedEdition,
        canvasPool,
        liveAuctions,
        publicSettingDocs,
      ] = await Promise.all([
        HomepageSection.find()
          .select('_id sectionKey sectionType title subtitle content displayOrder isVisible')
          .sort({ displayOrder: 1 })
          .lean(),
        Category.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
        Product.find(
          canvasProductFilter({ status: 'published', isFeatured: true }, canvasCategoryIds)
        )
          .select(CARD_PRODUCT_PROJECTION)
          .populate('category', 'name slug')
          .sort({ createdAt: -1 })
          .limit(24)
          .lean(),
        Product.find(
          canvasProductFilter({ status: 'published', isBestseller: true }, canvasCategoryIds)
        )
          .select(CARD_PRODUCT_PROJECTION)
          .populate('category', 'name slug')
          .sort({ soldCount: -1, createdAt: -1 })
          .limit(24)
          .lean(),
        Product.find(
          canvasProductFilter({ status: 'published', isNewArrival: true }, canvasCategoryIds)
        )
          .select(CARD_PRODUCT_PROJECTION)
          .populate('category', 'name slug')
          .sort({ createdAt: -1 })
          .limit(32)
          .lean(),
        Product.find(
          canvasProductFilter({ status: 'published', isLimitedEdition: true }, canvasCategoryIds)
        )
          .select(CARD_PRODUCT_PROJECTION)
          .populate('category', 'name slug')
          .sort({ createdAt: -1 })
          .limit(12)
          .lean(),
        Product.find(
          canvasProductFilter(
            {
              status: 'published',
              productType: 'physical',
              tags: { $nin: ['roller-blinds'] },
              slug: { $not: /roller-blind/i },
            },
            canvasCategoryIds
          )
        )
          .select(CARD_PRODUCT_PROJECTION)
          .populate('category', 'name slug')
          .sort({ isFeatured: -1, createdAt: -1 })
          .limit(200)
          .lean(),
        Auction.find({ status: { $in: ['live', 'scheduled'] } })
          .populate('product', 'title slug basePrice images availableSizes materials')
          .select('-reservePrice')
          .sort({ status: 1, startTime: 1 })
          .limit(3)
          .lean(),
        Setting.find({
          key: { $in: ['brand_name', 'brand_tagline', 'luxury_gallery_curation'] },
        }).lean(),
      ]);
      const rollerBlindsCat = allCategories.find((c) => c.slug === 'roller-blinds');
      const rollerBlinds = rollerBlindsCat
        ? await Product.find(
            canvasProductFilter(
              {
                status: 'published',
                $or: [{ category: rollerBlindsCat._id }, { subcategory: rollerBlindsCat._id }],
              },
              canvasCategoryIds
            )
          )
            .select(CARD_PRODUCT_PROJECTION)
            .populate('category', 'name slug')
            .sort({ isFeatured: -1, soldCount: -1 })
            .limit(4)
            .lean()
        : [];

      const [productCategoryIds, productSubcategoryIds] = await Promise.all([
        Product.distinct('category', canvasProductFilter({ status: 'published' }, canvasCategoryIds)),
        Product.distinct('subcategory', canvasProductFilter({ status: 'published' }, canvasCategoryIds)),
      ]);
      const usedCategoryIds = new Set(
        [...productCategoryIds, ...productSubcategoryIds].map((id) => String(id))
      );
      const categories = allCategories.filter(
        (category) =>
          usedCategoryIds.has(String(category._id)) &&
          !/frame|digital|template/i.test(category.slug)
      );

      const settingMap = new Map(publicSettingDocs.map((s) => [s.key, s.value]));
      const rawCuration = settingMap.get('luxury_gallery_curation') as
        | {
            livingRoomProductId?: string | null;
            bays?: Array<{
              bayIndex: number;
              productId?: string | null;
              customImageUrl?: string | null;
              customTitle?: string | null;
              customPrice?: number | null;
              cropRect?: [number, number, number, number] | null;
            }>;
          }
        | undefined;

      const pinnedIdStrings = new Set<string>();
      if (rawCuration?.livingRoomProductId && Types.ObjectId.isValid(rawCuration.livingRoomProductId)) {
        pinnedIdStrings.add(rawCuration.livingRoomProductId);
      }
      for (const bay of rawCuration?.bays || []) {
        if (bay?.productId && Types.ObjectId.isValid(bay.productId)) {
          pinnedIdStrings.add(bay.productId);
        }
      }
      const curatedGalleryProducts =
        pinnedIdStrings.size > 0
          ? await Product.find({
              _id: { $in: Array.from(pinnedIdStrings).map((id) => new Types.ObjectId(id)) },
              status: 'published',
            })
              .select(CARD_PRODUCT_PROJECTION)
              .populate('category', 'name slug')
              .lean()
          : [];

      const canvasCollection = canvasPool.filter(
        (item) =>
          !(
            typeof item.category === 'object' &&
            item.category !== null &&
            'slug' in item.category &&
            (item.category as { slug?: string }).slug === 'roller-blinds'
          )
      );

      return {
        sections,
        categories,
        featured: interleaveCanvasAndRollerBlinds(featured).slice(0, 12),
        bestsellers: interleaveCanvasAndRollerBlinds(bestsellers).slice(0, 12),
        newArrivals: interleaveCanvasAndRollerBlinds(newArrivals).slice(0, 16),
        limitedEdition,
        canvasCollection,
        curatedGalleryProducts,
        galleryCuration: rawCuration
          ? {
              livingRoomProductId: rawCuration.livingRoomProductId || null,
              bays: Array.isArray(rawCuration.bays) ? rawCuration.bays : [],
            }
          : null,
        rollerBlinds,
        liveAuctions,
        publicSettings: {
          brandName: String(settingMap.get('brand_name') || ''),
          brandTagline: String(settingMap.get('brand_tagline') || ''),
        },
      };
    });

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return sendSuccess(res, payload);
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const publicSettings = await getOrSetCache('settings:public', 60_000, () =>
      Setting.find({
        group: { $in: ['general', 'shipping', 'tax', 'auction'] },
      })
        .select('key value group -_id')
        .lean()
    );

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return sendSuccess(res, {
      settings: publicSettings,
      integrations: {
        razorpayConfigured: integrationStatus.razorpayConfigured,
        gcsConfigured: integrationStatus.gcsConfigured,
        cloudinaryConfigured: integrationStatus.cloudinaryConfigured,
        mediaProvider: integrationStatus.mediaProvider,
        shiprocketConfigured: integrationStatus.shiprocketConfigured,
        emailConfigured: integrationStatus.emailConfigured,
      },
      razorpayKeyId: env.razorpayKeyId || null,
    });
  })
);

const getAdminInquiryRecipients = async (): Promise<string[]> => {
  const admins = await User.find({ role: 'super_admin', accountStatus: 'active' })
    .select('email')
    .lean();
  const emails = new Set<string>();
  for (const admin of admins) {
    if (admin.email) emails.add(admin.email.toLowerCase().trim());
  }
  if (emails.size === 0) {
    const fallback = (process.env.ADMIN_EMAIL || env.smtpUser || '').toLowerCase().trim();
    if (fallback) emails.add(fallback);
  }
  return Array.from(emails);
};

const notifyAdminsOfVisitorInquiry = async (params: {
  visitorEmail: string;
  visitorName?: string;
  subject: string;
  title: string;
  detailsHtml: string;
  textSummary: string;
}): Promise<void> => {
  const recipients = await getAdminInquiryRecipients();
  if (recipients.length === 0) return;

  const html = wrapStoryArtEmail(
    params.title,
    `<p>A visitor submitted an inquiry on STORY ART:</p>
     <div style="margin:16px 0;padding:14px 16px;background:#F8F4EC;border:1px solid #E8D8C5;border-radius:3px;">
       <p style="margin:0 0 6px;"><strong>Email:</strong> ${escapeHtml(params.visitorEmail)}</p>
       ${params.visitorName ? `<p style="margin:0 0 6px;"><strong>Name:</strong> ${escapeHtml(params.visitorName)}</p>` : ''}
       ${params.detailsHtml}
       <p style="margin:6px 0 0;font-size:12px;color:#6E7D78;">Received: ${escapeHtml(
         new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
       )} IST</p>
     </div>`,
    {
      label: 'View Inquiries in Admin Panel',
      url: `${env.frontendUrl}/admin/customers`,
    }
  );

  await Promise.all(
    recipients.map((adminEmail) =>
      sendEmail({
        to: adminEmail,
        subject: params.subject,
        html,
        text: params.textSummary,
      }).catch(() => undefined)
    )
  );
};

router.post(
  '/contact',
  authenticate,
  validateRequest({ body: contactSchema }),
  asyncHandler(async (req, res) => {
    const inquiry = await ContactInquiry.create(req.body);
    await Promise.all([
      sendEmail({
        to: req.body.email,
        subject: `We Received Your Inquiry — ${req.body.subject}`,
        html: wrapStoryArtEmail(
          'Thank You for Reaching Out to STORY ART',
          `<p>Dear ${escapeHtml(req.body.name)},</p><p>Our gallery curators have received your inquiry ("${escapeHtml(req.body.subject)}") and will reply within 1 business day.</p>`
        ),
      }).catch(() => undefined),
      notifyAdminsOfVisitorInquiry({
        visitorEmail: req.body.email,
        visitorName: req.body.name,
        subject: `New Gallery Inquiry: ${req.body.subject}`,
        title: 'New Collector Contact Inquiry',
        detailsHtml: `<p style="margin:0 0 6px;"><strong>Type:</strong> ${escapeHtml(req.body.inquiryType)}</p><p style="margin:0;"><strong>Message:</strong> ${escapeHtml(req.body.message)}</p>`,
        textSummary: `New inquiry from ${req.body.name} (${req.body.email}): ${req.body.subject} — ${req.body.message}`,
      }),
    ]);
    return sendSuccess(res, inquiry, 'Thank you. Our gallery concierge will contact you shortly.', 201);
  })
);

router.post(
  '/newsletter',
  inquiryRateLimiter,
  validateRequest({ body: newsletterSchema }),
  asyncHandler(async (req, res) => {
    const subscriberEmail = req.body.email.toLowerCase().trim();
    const derivedName = req.body.name?.trim() || subscriberEmail.split('@')[0] || 'Collector';

    let existing = await NewsletterSubscriber.findOne({ email: subscriberEmail });
    const createdNew = !existing;
    if (existing) {
      existing.isSubscribed = true;
      await existing.save();
    } else {
      existing = await NewsletterSubscriber.create({
        email: subscriberEmail,
        name: req.body.name?.trim(),
        source: 'landing_collector_list',
      });
    }

    const recentWindowStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentSameEmailInquiry = await ContactInquiry.exists({
      email: subscriberEmail,
      subject: 'Private Collector List Inquiry',
      createdAt: { $gte: recentWindowStart },
    });

    if (!recentSameEmailInquiry) {
      await ContactInquiry.create({
        name: derivedName,
        email: subscriberEmail,
        subject: 'Private Collector List Inquiry',
        message: `Collector submitted ${subscriberEmail} via the landing page Private Collector List form.`,
        inquiryType: 'general',
      }).catch(() => undefined);

      await Promise.all([
        notifyAdminsOfVisitorInquiry({
          visitorEmail: subscriberEmail,
          visitorName: req.body.name?.trim(),
          subject: `New Collector Inquiry from ${subscriberEmail}`,
          title: 'New Landing Page Collector Email Inquiry',
          detailsHtml: `<p style="margin:0 0 6px;"><strong>Source:</strong> Private Collector List (Landing Page)</p><p style="margin:0;"><strong>Status:</strong> Subscribed &amp; logged in Admin Inquiries</p>`,
          textSummary: `New landing page collector email inquiry from ${subscriberEmail}. View in ${env.frontendUrl}/admin/customers`,
        }),
        sendEmail({
          to: subscriberEmail,
          subject: 'Welcome to the STORY ART Private Collector List',
          html: wrapStoryArtEmail(
            'Welcome to STORY ART',
            `<p>Thank you for joining the STORY ART Private Collector List (${escapeHtml(subscriberEmail)}).</p><p>Our gallery team has received your email and will share private auction previews, new canvas editions, and bespoke sizing guidance with you.</p>`,
            { label: 'Explore Canvas Collection', url: `${env.frontendUrl}/shop` }
          ),
          text: 'Thank you for joining the STORY ART Private Collector List. Our team has received your inquiry.',
        }).catch(() => undefined),
      ]);
    }

    return sendSuccess(
      res,
      existing,
      'Thank you! Your inquiry has been sent to our gallery team.',
      createdNew ? 201 : 200
    );
  })
);

const clientErrorSchema = z.object({
  message: z.string().trim().min(1).max(400),
  digest: z.string().trim().max(120).optional(),
  path: z.string().trim().max(240).optional(),
  source: z.string().trim().max(80).optional(),
});

router.post(
  '/telemetry/client-error',
  telemetryRateLimiter,
  validateRequest({ body: clientErrorSchema }),
  asyncHandler(async (req, res) => {
    if (!env.isTest) {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          event: 'frontend_client_error',
          source: req.body.source || 'error_boundary',
          path: req.body.path || '/',
          digest: req.body.digest || null,
          message: req.body.message,
          userAgent: String(req.headers['user-agent'] || '').slice(0, 180),
        })
      );
    }
    return sendSuccess(res, { recorded: true }, 'Client error logged');
  })
);

router.post(
  '/webhooks/shiprocket',
  asyncHandler(async (req, res) => {
    if (!env.shiprocketWebhookToken) {
      throw new AppError(
        'Shiprocket webhook verification token is not configured on the server',
        503,
        'WEBHOOK_TOKEN_UNCONFIGURED'
      );
    }
    const incomingToken = String(req.headers['x-api-key'] || '');
    const expectedDigest = crypto
      .createHash('sha256')
      .update(env.shiprocketWebhookToken)
      .digest();
    const receivedDigest = crypto
      .createHash('sha256')
      .update(incomingToken)
      .digest();
    if (!incomingToken || !crypto.timingSafeEqual(expectedDigest, receivedDigest)) {
      throw new AppError('Invalid Shiprocket webhook token', 401, 'INVALID_WEBHOOK_TOKEN');
    }

    const awb = String(req.body?.awb || req.body?.awb_code || '');
    const currentStatus = String(req.body?.current_status || '').toLowerCase();
    if (!awb) return sendSuccess(res, { received: true, ignored: true });

    const shipment = await Shipment.findOne({ awbNumber: awb });
    if (!shipment) return sendSuccess(res, { received: true, unmatched: true });

    shipment.currentStatus = currentStatus || shipment.currentStatus;
    shipment.trackingHistory.push({
      status: currentStatus || 'in_transit',
      location: String(req.body?.current_location || 'Transit Hub'),
      description: String(req.body?.shipment_status || `Courier status: ${currentStatus}`),
      timestamp: new Date(),
    });
    await shipment.save();

    if (currentStatus.includes('delivered')) {
      await Order.findByIdAndUpdate(shipment.order, {
        $set: { fulfillmentStatus: 'delivered' },
        $push: {
          statusHistory: {
            status: 'delivered',
            note: `Courier delivered (AWB ${awb})`,
            timestamp: new Date(),
          },
        },
      });
    } else if (currentStatus.includes('out for delivery')) {
      await Order.findByIdAndUpdate(shipment.order, {
        $set: { fulfillmentStatus: 'out_for_delivery' },
        $push: {
          statusHistory: {
            status: 'out_for_delivery',
            note: `Out for delivery (AWB ${awb})`,
            timestamp: new Date(),
          },
        },
      });
    }

    return sendSuccess(res, { received: true });
  })
);

export default router;
