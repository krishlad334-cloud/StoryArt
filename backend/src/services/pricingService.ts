import mongoose from 'mongoose';
import { env } from '../config/env';
import { ICustomFrameConfig } from '../models/Cart';
import { Setting } from '../models/Setting';

export interface RuntimePricingConfig {
  taxRatePercent: number;
  freeShippingThreshold: number;
  defaultShippingFee: number;
}

export interface StudioBillingProfile {
  brandName: string;
  brandTagline: string;
  legalName: string;
  gstin?: string;
  hsnCode?: string;
  whatsappNumber?: string;
  codMaxOrderAmount: number;
  address: string;
}

export const STUDIO_FULL_ADDRESS =
  'Office no 11-14, 6th Floor, Aatman Madhuram Arcade-2, Dindoli, Surat, Gujarat 394210, India';

const INDIAN_GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const isValidIndianGstin = (value: string): boolean => {
  const cleaned = value.trim().toUpperCase();
  if (!cleaned) return true;
  return INDIAN_GSTIN_REGEX.test(cleaned);
};

const PRICING_CACHE_TTL_MS = 30_000;
let pricingCache: { value: RuntimePricingConfig; expiresAt: number } | null = null;
let studioProfileCache: { value: StudioBillingProfile; expiresAt: number } | null = null;

/** Clears cached platform tax, shipping, and studio billing settings after Admin updates settings. */
export const invalidatePricingConfigCache = (): void => {
  pricingCache = null;
  studioProfileCache = null;
};

/** Loads live studio legal/billing configuration from Admin settings without hardcoded placeholder GSTINs. */
export const getStudioBillingProfile = async (): Promise<StudioBillingProfile> => {
  const fallback: StudioBillingProfile = {
    brandName: 'STORY ART',
    brandTagline: 'Every Frame Tells a Story',
    legalName: 'STORY ART Gallery & Framing Atelier',
    codMaxOrderAmount: 0,
    address: STUDIO_FULL_ADDRESS,
  };

  if (studioProfileCache && studioProfileCache.expiresAt > Date.now()) {
    return studioProfileCache.value;
  }

  if (mongoose.connection.readyState !== 1) {
    return fallback;
  }

  try {
    const docs = await Setting.find({
      key: {
        $in: [
          'brand_name',
          'brand_tagline',
          'studio_legal_name',
          'studio_gstin',
          'studio_hsn_code',
          'whatsapp_number',
          'cod_max_order_amount',
        ],
      },
    })
      .select('key value')
      .lean();

    const map = new Map(docs.map((d) => [d.key, d.value]));
    const rawGstin = String(map.get('studio_gstin') || '').trim().toUpperCase();
    const rawHsn = String(map.get('studio_hsn_code') || '').trim();
    const rawWhatsapp = String(map.get('whatsapp_number') || '').replace(/[^0-9]/g, '');
    const rawCodCap = Number(map.get('cod_max_order_amount'));

    const resolved: StudioBillingProfile = {
      brandName: String(map.get('brand_name') || '').trim() || fallback.brandName,
      brandTagline: String(map.get('brand_tagline') || '').trim() || fallback.brandTagline,
      legalName: String(map.get('studio_legal_name') || '').trim() || fallback.legalName,
      ...(rawGstin && isValidIndianGstin(rawGstin) ? { gstin: rawGstin } : {}),
      ...(rawHsn ? { hsnCode: rawHsn } : {}),
      ...(rawWhatsapp ? { whatsappNumber: rawWhatsapp } : {}),
      codMaxOrderAmount: Number.isFinite(rawCodCap) && rawCodCap > 0 ? Math.round(rawCodCap) : 0,
      address: STUDIO_FULL_ADDRESS,
    };

    studioProfileCache = { value: resolved, expiresAt: Date.now() + PRICING_CACHE_TTL_MS };
    return resolved;
  } catch {
    return fallback;
  }
};

/** Loads live tax & shipping configuration from Admin settings with env defaults fallback. */
export const getRuntimePricingConfig = async (): Promise<RuntimePricingConfig> => {
  const fallback: RuntimePricingConfig = {
    taxRatePercent: env.taxRatePercent,
    freeShippingThreshold: env.freeShippingThreshold,
    defaultShippingFee: env.defaultShippingFee,
  };

  if (pricingCache && pricingCache.expiresAt > Date.now()) {
    return pricingCache.value;
  }

  if (mongoose.connection.readyState !== 1) {
    return fallback;
  }

  try {
    const docs = await Setting.find({
      key: { $in: ['tax_rate_percent', 'free_shipping_threshold', 'default_shipping_fee'] },
    })
      .select('key value')
      .lean();

    const map = new Map(docs.map((d) => [d.key, Number(d.value)]));
    const resolved: RuntimePricingConfig = {
      taxRatePercent: Number.isFinite(map.get('tax_rate_percent'))
        ? Number(map.get('tax_rate_percent'))
        : fallback.taxRatePercent,
      freeShippingThreshold: Number.isFinite(map.get('free_shipping_threshold'))
        ? Number(map.get('free_shipping_threshold'))
        : fallback.freeShippingThreshold,
      defaultShippingFee: Number.isFinite(map.get('default_shipping_fee'))
        ? Number(map.get('default_shipping_fee'))
        : fallback.defaultShippingFee,
    };

    pricingCache = { value: resolved, expiresAt: Date.now() + PRICING_CACHE_TTL_MS };
    return resolved;
  } catch {
    return fallback;
  }
};

export const FRAME_DESIGN_FEE: Record<string, number> = {
  'Gallery Minimal': 0,
  'Classic Bevel': 350,
  'Floating Shadowbox': 650,
  'Heritage Fillet': 850,
};

export const SIZE_SURCHARGE: Record<string, number> = {
  '8x10 in': 0,
  '12x16 in': 450,
  '18x24 in': 950,
  '24x36 in': 1650,
  '30x40 in': 2350,
};

export const MATERIAL_SURCHARGE: Record<string, number> = {
  'Solid White Oak': 450,
  'American Walnut': 650,
  'Brushed Champagne Metal': 500,
  'Museum Clear Acrylic': 750,
};

export const MAT_SURCHARGE: Record<string, number> = {
  'No Mat': 0,
  'Warm Ivory Museum Mat (2 in)': 300,
  'Deep Gallery Mat (3 in)': 480,
  'Float Mount Raised': 600,
};

const getOwnFee = (table: Record<string, number>, key: string | undefined, fallback: number): number => {
  if (!key || !Object.hasOwn(table, key)) {
    return fallback;
  }
  return table[key];
};

export const calculateCustomFrameExtra = (config?: Partial<ICustomFrameConfig>): number => {
  if (!config) return 0;
  const designFee = getOwnFee(FRAME_DESIGN_FEE, config.frameDesign, 0);
  const sizeFee = getOwnFee(SIZE_SURCHARGE, config.size, 450);
  const materialFee = getOwnFee(MATERIAL_SURCHARGE, config.material, 450);
  const matFee = getOwnFee(MAT_SURCHARGE, config.matOption, 0);
  return designFee + sizeFee + materialFee + matFee;
};

const TRUSTED_IMAGE_EXTERNAL_HOSTS = new Set([
  'storage.googleapis.com',
  'res.cloudinary.com',
  'storyart-backend.onrender.com',
  'api.storyart.studio',
  'storyart-beta.vercel.app',
  'storyart.studio',
  'www.storyart.studio',
]);

/** Restrict custom and invoice image URLs to local gallery/upload paths or verified storage origins (SSRF guard). */
export const isSafeOrderImageUrl = (rawUrl?: string): boolean => {
  if (!rawUrl) return true;
  const cleaned = rawUrl.trim().replace(/\\/g, '/');
  if (!cleaned) return false;

  if (cleaned.startsWith('/uploads/') || cleaned.startsWith('/images/')) {
    return !cleaned.includes('..');
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (TRUSTED_IMAGE_EXTERNAL_HOSTS.has(hostname) || hostname.endsWith('.storage.googleapis.com')) {
      return true;
    }
    const configuredOrigins = [env.appUrl, env.frontendUrl, env.gcsPublicBaseUrl]
      .filter(Boolean)
      .map((origin) => {
        try {
          return new URL(origin).origin;
        } catch {
          return '';
        }
      })
      .filter(Boolean);
    return configuredOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
};

export const calculateShippingFee = (params: {
  hasPhysicalItems: boolean;
  physicalSubtotalAfterDiscount: number;
  shippingMethod: string;
  config?: Partial<RuntimePricingConfig>;
}): number => {
  if (!params.hasPhysicalItems) {
    return 0;
  }
  if (params.shippingMethod === 'express') {
    return 399;
  }
  const threshold = params.config?.freeShippingThreshold ?? env.freeShippingThreshold;
  const standardFee = params.config?.defaultShippingFee ?? env.defaultShippingFee;
  if (params.physicalSubtotalAfterDiscount >= threshold) {
    return 0;
  }
  return standardFee;
};

export const calculateOrderTotals = (params: {
  subtotal: number;
  discountTotal: number;
  hasPhysicalItems: boolean;
  physicalSubtotal: number;
  shippingMethod: string;
  config?: Partial<RuntimePricingConfig>;
}) => {
  const discountedSubtotal = Math.max(0, params.subtotal - params.discountTotal);
  const physicalShare =
    params.subtotal > 0 ? params.physicalSubtotal / params.subtotal : 0;
  const physicalSubtotalAfterDiscount = Math.round(discountedSubtotal * physicalShare);

  const shippingFee = calculateShippingFee({
    hasPhysicalItems: params.hasPhysicalItems,
    physicalSubtotalAfterDiscount,
    shippingMethod: params.shippingMethod,
    config: params.config,
  });

  const freeShippingThreshold =
    params.config?.freeShippingThreshold ?? env.freeShippingThreshold;
  const taxRatePercent = params.config?.taxRatePercent ?? env.taxRatePercent;
  const taxTotal = Math.round((discountedSubtotal * taxRatePercent) / 100);
  const grandTotal = Math.max(0, discountedSubtotal + shippingFee + taxTotal);

  return {
    subtotal: params.subtotal,
    discountTotal: params.discountTotal,
    shippingFee,
    freeShippingThreshold,
    taxRatePercent,
    taxTotal,
    grandTotal,
    currency: 'INR',
  };
};
