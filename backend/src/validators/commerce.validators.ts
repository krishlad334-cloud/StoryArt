import { z } from 'zod';
import {
  FRAME_DESIGN_FEE,
  MATERIAL_SURCHARGE,
  MAT_SURCHARGE,
  SIZE_SURCHARGE,
  isSafeOrderImageUrl,
} from '../services/pricingService';

export const customFrameConfigSchema = z.object({
  frameDesign: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .refine((val) => Object.hasOwn(FRAME_DESIGN_FEE, val), {
      message: 'Unsupported frame design selection',
    }),
  size: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .refine((val) => Object.hasOwn(SIZE_SURCHARGE, val), {
      message: 'Unsupported frame size selection',
    }),
  material: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .refine((val) => Object.hasOwn(MATERIAL_SURCHARGE, val), {
      message: 'Unsupported frame material selection',
    }),
  frameColor: z.string().trim().min(1).max(60),
  matOption: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((val) => Object.hasOwn(MAT_SURCHARGE, val), {
      message: 'Unsupported mat option selection',
    }),
  uploadedImageUrl: z
    .string()
    .trim()
    .max(600)
    .refine((val) => isSafeOrderImageUrl(val), {
      message: 'Custom image URL must use an approved Story Art upload or gallery path',
    })
    .optional(),
  uploadedImageFilename: z.string().trim().max(200).optional(),
  previewSummary: z.string().trim().max(400).optional(),
});

export const addCartItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  customConfig: customFrameConfigSchema.optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(20).optional(),
  variantId: z.string().optional(),
});

const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;

export function addPostalCodeIssue(
  data: { postalCode?: string; country?: string },
  ctx: z.RefinementCtx
): void {
  if (data.postalCode === undefined) return;
  const trimmed = data.postalCode.trim();
  if (!trimmed) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['postalCode'],
      message: 'PIN code is required',
    });
    return;
  }
  const country = (data.country || 'India').trim().toLowerCase();
  if (country === 'india' || country === 'in') {
    if (!INDIAN_PIN_REGEX.test(trimmed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['postalCode'],
        message: 'Please enter a valid 6-digit Indian PIN code',
      });
    }
    return;
  }
  if (trimmed.length < 4) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['postalCode'],
      message: 'Postal code must be at least 4 characters',
    });
  }
}

export const addressInputBaseSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  email: z
    .string()
    .trim()
    .email()
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? undefined : v)),
  line1: z.string().trim().min(3).max(200),
  line2: z
    .string()
    .trim()
    .max(200)
    .optional()
    .or(z.literal(''))
    .transform((v) => (v === '' ? undefined : v)),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z
    .string({ required_error: 'PIN code is required' })
    .trim()
    .min(1, 'PIN code is required')
    .max(15),
  country: z.string().trim().default('India'),
});

export const addressInputSchema = addressInputBaseSchema.superRefine(addPostalCodeIssue);

export const createOrderSchema = z.object({
  idempotencyKey: z.string().uuid().optional(),
  guestEmail: z.string().trim().email().optional(),
  guestPhone: z.string().trim().min(8).max(20).optional(),
  shippingAddress: addressInputSchema.optional(),
  billingAddress: addressInputSchema.optional(),
  shippingMethod: z.enum(['standard', 'express', 'digital_instant']).default('standard'),
  paymentMethod: z.enum(['razorpay', 'cod']),
  couponCode: z.string().trim().optional(),
  notes: z.string().trim().max(500).optional(),
  directItems: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional(),
        quantity: z.number().int().min(1).max(20),
        customConfig: customFrameConfigSchema.optional(),
      })
    )
    .optional(),
});

export const adjustInventorySchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  quantityDelta: z.number().int().refine((n) => n !== 0, 'Quantity change must be non-zero'),
  actionType: z.enum(['restock', 'adjustment']).default('adjustment'),
  note: z.string().trim().min(2).max(300),
});

export const updateDigitalAssetSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  licenseType: z.enum(['personal', 'commercial_extended']).optional(),
  licenseText: z.string().trim().min(5).max(1000).optional(),
  defaultDownloadLimit: z.number().int().min(1).max(100).optional(),
  defaultExpiryDays: z.number().int().min(1).max(3650).optional(),
  fileFormat: z.string().trim().min(2).max(120).optional(),
  dimensionsLabel: z.string().trim().min(2).max(120).optional(),
  version: z.string().trim().min(1).max(30).optional(),
  isActive: z.boolean().optional(),
});
