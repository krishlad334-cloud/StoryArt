import { Router } from 'express';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { Address } from '../../models/Address';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { addPostalCodeIssue } from '../../validators/commerce.validators';

const router = Router();
router.use(authenticate);

const savedAddressBaseSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z
    .string({ required_error: 'PIN code is required' })
    .trim()
    .min(1, 'PIN code is required')
    .max(15),
  country: z.string().trim().min(2).max(60).default('India'),
  isDefaultShipping: z.boolean().optional(),
  isDefaultBilling: z.boolean().optional(),
});

const addressSchema = savedAddressBaseSchema.superRefine(addPostalCodeIssue);
const addressPatchSchema = savedAddressBaseSchema.partial().superRefine(addPostalCodeIssue);

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const addresses = await Address.find({ user: req.user!._id }).sort({
      isDefaultShipping: -1,
      createdAt: -1,
    });
    return sendSuccess(res, addresses);
  })
);

router.post(
  '/',
  validateRequest({ body: addressSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const count = await Address.countDocuments({ user: req.user!._id });
    const isDefaultShipping = req.body.isDefaultShipping ?? count === 0;
    const isDefaultBilling = req.body.isDefaultBilling ?? count === 0;

    if (isDefaultShipping) {
      await Address.updateMany({ user: req.user!._id }, { $set: { isDefaultShipping: false } });
    }
    if (isDefaultBilling) {
      await Address.updateMany({ user: req.user!._id }, { $set: { isDefaultBilling: false } });
    }

    const address = await Address.create({
      ...req.body,
      user: req.user!._id,
      isDefaultShipping,
      isDefaultBilling,
    });

    return sendSuccess(res, address, 'Address saved', 201);
  })
);

router.patch(
  '/:id',
  validateRequest({ body: addressPatchSchema }),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const address = await Address.findOne({ _id: req.params.id, user: req.user!._id });
    if (!address) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');

    if (req.body.isDefaultShipping) {
      await Address.updateMany({ user: req.user!._id }, { $set: { isDefaultShipping: false } });
    }
    if (req.body.isDefaultBilling) {
      await Address.updateMany({ user: req.user!._id }, { $set: { isDefaultBilling: false } });
    }

    Object.assign(address, req.body);
    await address.save();
    return sendSuccess(res, address, 'Address updated');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const deleted = await Address.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
    if (!deleted) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
    return sendSuccess(res, null, 'Address removed');
  })
);

export default router;
