import { Router } from 'express';
import { FilterQuery, SortOrder } from 'mongoose';
import { Category } from '../../models/Category';
import { DigitalAsset } from '../../models/DigitalAsset';
import { IProduct, Product } from '../../models/Product';
import { Review } from '../../models/Review';
import { calculateCustomFrameExtra } from '../../services/pricingService';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  canvasProductFilter,
  getCanvasCategoryIds,
  interleaveCanvasAndRollerBlinds,
} from '../../utils/canvasCatalog';

const router = Router();

const populateProduct = (query: any) =>
  query
    .populate('category', 'name slug')
    .populate('subcategory', 'name slug')
    .populate('digitalAsset', 'title fileFormat dimensionsLabel fileSizeBytes licenseType licenseText defaultDownloadLimit defaultExpiryDays');

router.get(
  '/featured',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit || 8));
    const canvasCategoryIds = await getCanvasCategoryIds();
    const items = await populateProduct(
      Product.find(
        canvasProductFilter({ status: 'published', isFeatured: true }, canvasCategoryIds)
      )
        .sort({ updatedAt: -1 })
        .limit(Math.min(32, limit * 2))
    ).lean();
    return sendSuccess(res, interleaveCanvasAndRollerBlinds(items).slice(0, limit));
  })
);

router.get(
  '/bestsellers',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit || 8));
    const canvasCategoryIds = await getCanvasCategoryIds();
    const items = await populateProduct(
      Product.find(
        canvasProductFilter({ status: 'published', isBestseller: true }, canvasCategoryIds)
      )
        .sort({ soldCount: -1, ratingAvg: -1 })
        .limit(Math.min(32, limit * 2))
    ).lean();
    return sendSuccess(res, interleaveCanvasAndRollerBlinds(items).slice(0, limit));
  })
);

router.get(
  '/new-arrivals',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit || 8));
    const canvasCategoryIds = await getCanvasCategoryIds();
    const items = await populateProduct(
      Product.find(
        canvasProductFilter({ status: 'published', isNewArrival: true }, canvasCategoryIds)
      )
        .sort({ createdAt: -1 })
        .limit(Math.min(32, limit * 2))
    ).lean();
    return sendSuccess(res, interleaveCanvasAndRollerBlinds(items).slice(0, limit));
  })
);

router.get(
  '/limited-edition',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Number(req.query.limit || 8));
    const canvasCategoryIds = await getCanvasCategoryIds();
    const items = await populateProduct(
      Product.find(
        canvasProductFilter({ status: 'published', isLimitedEdition: true }, canvasCategoryIds)
      )
        .sort({ createdAt: -1 })
        .limit(limit)
    ).lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/custom-frame-price',
  asyncHandler(async (req, res) => {
    const { productId, frameDesign, size, material, frameColor, matOption } = req.body || {};
    let base = 1800;
    if (productId) {
      const prod = await Product.findById(productId).select('basePrice discountPrice');
      if (prod) base = prod.discountPrice ?? prod.basePrice;
    }
    const extra = calculateCustomFrameExtra({ frameDesign, size, material, frameColor, matOption });
    return sendSuccess(res, {
      basePrice: base,
      customizationExtra: extra,
      totalUnitPrice: base + extra,
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      search,
      category,
      subcategory,
      minPrice,
      maxPrice,
      size,
      material,
      color,
      orientation,
      inStock,
      productType,
      featured,
      bestseller,
      newArrival,
      limitedEdition,
      sort = 'newest',
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IProduct> = { status: 'published' };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { shortDescription: regex }, { tags: regex }, { sku: regex }];
    }

    if (category) {
      const catDoc = await Category.findOne({ slug: category.toLowerCase() }).select('_id');
      if (catDoc) {
        const subIds = await Category.find({ parentCategory: catDoc._id }).distinct('_id');
        filter.$and = [
          ...(filter.$and || []),
          {
            $or: [
              { category: { $in: [catDoc._id, ...subIds] } },
              { subcategory: catDoc._id },
            ],
          },
        ];
      } else if (/^[a-f\d]{24}$/i.test(category)) {
        filter.$and = [
          ...(filter.$and || []),
          { $or: [{ category }, { subcategory: category }] },
        ];
      } else {
        return sendSuccess(res, [], 'Products fetched', 200, {
          page: 1,
          limit: Number(limit),
          total: 0,
          totalPages: 0,
        });
      }
    }

    if (subcategory) {
      const subDoc = await Category.findOne({ slug: subcategory.toLowerCase() }).select('_id');
      if (subDoc) {
        filter.subcategory = subDoc._id;
      } else if (/^[a-f\d]{24}$/i.test(subcategory)) {
        filter.subcategory = subcategory;
      }
    }

    if (minPrice || maxPrice) {
      filter.basePrice = {};
      if (minPrice) filter.basePrice.$gte = Number(minPrice);
      if (maxPrice) filter.basePrice.$lte = Number(maxPrice);
    }

    if (size) filter.availableSizes = { $in: size.split(',').map((s) => s.trim()) };
    if (material) filter.materials = { $in: material.split(',').map((s) => s.trim()) };
    if (color) filter.colors = { $in: color.split(',').map((s) => s.trim()) };
    if (orientation) filter.orientation = orientation as IProduct['orientation'];
    if (productType) filter.productType = productType as IProduct['productType'];
    if (featured === 'true') filter.isFeatured = true;
    if (bestseller === 'true') filter.isBestseller = true;
    if (newArrival === 'true') filter.isNewArrival = true;
    if (limitedEdition === 'true') filter.isLimitedEdition = true;

    if (inStock === 'true') {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { productType: 'digital' },
            { 'variants.availableStock': { $gt: 0 } },
          ],
        },
      ];
    }

    const sortMap: Record<string, Record<string, SortOrder>> = {
      newest: { createdAt: -1 },
      price_asc: { basePrice: 1 },
      price_desc: { basePrice: -1 },
      popularity: { ratingAvg: -1, soldCount: -1 },
      bestselling: { soldCount: -1, createdAt: -1 },
    };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(48, Math.max(1, Number(limit) || 12));
    const skip = (pageNum - 1) * limitNum;
    const publicFilter = canvasProductFilter(filter, await getCanvasCategoryIds());

    const shouldInterleaveDefault = !category && !search && sort === 'newest';
    let items: any[] = [];
    let total = 0;

    if (shouldInterleaveDefault) {
      const allItems = await populateProduct(
        Product.find(publicFilter).sort(sortMap.newest)
      ).lean();
      const interleaved = interleaveCanvasAndRollerBlinds(allItems);
      total = interleaved.length;
      items = interleaved.slice(skip, skip + limitNum);
    } else {
      [items, total] = await Promise.all([
        populateProduct(
          Product.find(publicFilter)
            .sort(sortMap[sort] || sortMap.newest)
            .skip(skip)
            .limit(limitNum)
        ).lean(),
        Product.countDocuments(publicFilter),
      ]);
    }

    return sendSuccess(res, items, 'Products fetched', 200, {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  })
);

router.get(
  '/:slug/related',
  asyncHandler(async (req, res) => {
    const canvasCategoryIds = await getCanvasCategoryIds();
    const product = await Product.findOne(
      canvasProductFilter({ slug: req.params.slug, status: 'published' }, canvasCategoryIds)
    );
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const related = await populateProduct(
      Product.find(
        canvasProductFilter(
          {
            _id: { $ne: product._id },
            status: 'published',
            $or: [{ category: product.category }, { productType: product.productType }],
          },
          canvasCategoryIds
        )
      )
        .sort({ isFeatured: -1, soldCount: -1 })
        .limit(4)
    ).lean();

    return sendSuccess(res, related);
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const canvasCategoryIds = await getCanvasCategoryIds();
    const product = await populateProduct(
      Product.findOne(
        canvasProductFilter({ slug: req.params.slug, status: 'published' }, canvasCategoryIds)
      )
    ).lean();

    if (!product) {
      throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    }

    const reviews = await Review.find({
      product: product._id,
      moderationStatus: 'approved',
    })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return sendSuccess(res, {
      product,
      reviews,
      digitalMetadata:
        product.productType === 'digital' && product.digitalAsset
          ? await DigitalAsset.findById(product.digitalAsset)
              .select('title fileFormat dimensionsLabel fileSizeBytes licenseType licenseText defaultDownloadLimit defaultExpiryDays version')
              .lean()
          : null,
    });
  })
);

export default router;
