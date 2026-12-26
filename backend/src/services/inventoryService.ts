import { Types } from 'mongoose';
import { Product } from '../models/Product';
import { InventoryLog } from '../models/InventoryLog';
import { IOrder, Order } from '../models/Order';
import { AppError } from '../utils/AppError';

export const reserveVariantStock = async (params: {
  productId: Types.ObjectId | string;
  variantId?: Types.ObjectId | string;
  quantity: number;
  orderId: Types.ObjectId | string;
  performedBy?: Types.ObjectId | string;
}): Promise<void> => {
  const product = await Product.findById(params.productId);
  if (!product) {
    throw new AppError('Product not found for stock reservation', 404, 'PRODUCT_NOT_FOUND');
  }

  if (product.productType === 'digital') {
    return;
  }

  const targetVariantId = params.variantId
    ? new Types.ObjectId(params.variantId)
    : product.variants[0]?._id;

  if (!targetVariantId) {
    throw new AppError(`No purchasable variant found for ${product.title}`, 400, 'NO_VARIANT');
  }

  const existingVariant = product.variants.find(
    (v) => String(v._id) === String(targetVariantId)
  );
  if (!existingVariant) {
    throw new AppError(`Selected variant not found for ${product.title}`, 404, 'VARIANT_NOT_FOUND');
  }

  const prevAvail = existingVariant.availableStock;
  const prevReserved = existingVariant.reservedStock;

  const updated = await Product.findOneAndUpdate(
    {
      _id: product._id,
      variants: {
        $elemMatch: {
          _id: targetVariantId,
          isActive: true,
          availableStock: { $gte: params.quantity },
        },
      },
    },
    {
      $inc: {
        'variants.$.availableStock': -params.quantity,
        'variants.$.reservedStock': params.quantity,
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(
      `Insufficient stock for "${product.title}" (${existingVariant.label}). Available: ${prevAvail}`,
      409,
      'INSUFFICIENT_STOCK'
    );
  }

  const newVariant = updated.variants.find((v) => String(v._id) === String(targetVariantId));

  await InventoryLog.create({
    product: product._id,
    variantId: targetVariantId,
    sku: existingVariant.sku,
    actionType: 'reservation',
    quantityChange: -params.quantity,
    previousAvailable: prevAvail,
    newAvailable: newVariant ? newVariant.availableStock : prevAvail - params.quantity,
    previousReserved: prevReserved,
    newReserved: newVariant ? newVariant.reservedStock : prevReserved + params.quantity,
    order: new Types.ObjectId(params.orderId),
    performedBy: params.performedBy ? new Types.ObjectId(params.performedBy) : undefined,
    note: `Reserved ${params.quantity} unit(s) for pending order`,
  });
};

export const finalizeOrderStock = async (
  order: IOrder,
  performedBy?: Types.ObjectId | string
): Promise<boolean> => {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, inventoryFinalized: false },
    { $set: { inventoryFinalized: true, inventoryReserved: false } },
    { new: true }
  );

  if (!claimed) {
    return false;
  }

  for (const item of claimed.items) {
    if (item.productType === 'digital' || !item.product || !item.variantId) {
      if (item.product) {
        await Product.findByIdAndUpdate(item.product, { $inc: { soldCount: item.quantity } });
      }
      continue;
    }

    const product = await Product.findById(item.product);
    const variant = product?.variants.find((v) => String(v._id) === String(item.variantId));
    const prevAvail = variant?.availableStock ?? 0;
    const prevReserved = variant?.reservedStock ?? 0;

    // If reservation was active, deduct from reservedStock; otherwise safely deduct availableStock
    if (prevReserved >= item.quantity) {
      await Product.findOneAndUpdate(
        { _id: item.product, 'variants._id': item.variantId },
        {
          $inc: {
            'variants.$.reservedStock': -item.quantity,
            'variants.$.soldStock': item.quantity,
            soldCount: item.quantity,
          },
        }
      );
    } else {
      await Product.findOneAndUpdate(
        {
          _id: item.product,
          variants: {
            $elemMatch: { _id: item.variantId, availableStock: { $gte: item.quantity } },
          },
        },
        {
          $inc: {
            'variants.$.availableStock': -item.quantity,
            'variants.$.soldStock': item.quantity,
            soldCount: item.quantity,
          },
        }
      );
    }

    await InventoryLog.create({
      product: item.product,
      variantId: item.variantId,
      sku: item.sku,
      actionType: 'confirmation',
      quantityChange: -item.quantity,
      previousAvailable: prevAvail,
      newAvailable: prevReserved >= item.quantity ? prevAvail : Math.max(0, prevAvail - item.quantity),
      previousReserved: prevReserved,
      newReserved: prevReserved >= item.quantity ? prevReserved - item.quantity : prevReserved,
      order: claimed._id,
      performedBy: performedBy ? new Types.ObjectId(performedBy) : undefined,
      note: `Finalized inventory on payment confirmation for order ${claimed.orderNumber}`,
    });
  }

  return true;
};

export const releaseOrderStock = async (
  order: IOrder,
  actionType: 'release' | 'cancellation' | 'return',
  note: string,
  performedBy?: Types.ObjectId | string
): Promise<void> => {
  const claimed = await Order.findOneAndUpdate(
    {
      _id: order._id,
      $or: [{ inventoryReserved: true }, { inventoryFinalized: true }],
    },
    { $set: { inventoryReserved: false, inventoryFinalized: false } },
    { new: false }
  );

  if (!claimed) return;

  const wasReserved = claimed.inventoryReserved;
  const wasFinalized = claimed.inventoryFinalized;

  for (const item of claimed.items) {
    if (item.productType === 'digital' || !item.product || !item.variantId) continue;
    const product = await Product.findById(item.product);
    const variant = product?.variants.find((v) => String(v._id) === String(item.variantId));
    if (!variant) continue;

    const prevAvail = variant.availableStock;
    const prevReserved = variant.reservedStock;

    if (wasReserved && prevReserved >= item.quantity) {
      await Product.findOneAndUpdate(
        { _id: item.product, 'variants._id': item.variantId },
        {
          $inc: {
            'variants.$.availableStock': item.quantity,
            'variants.$.reservedStock': -item.quantity,
          },
        }
      );
    } else if (wasFinalized) {
      await Product.findOneAndUpdate(
        { _id: item.product, 'variants._id': item.variantId },
        {
          $inc: {
            'variants.$.availableStock': item.quantity,
            'variants.$.soldStock': -Math.min(variant.soldStock, item.quantity),
            soldCount: -Math.min(product?.soldCount || 0, item.quantity),
          },
        }
      );
    }

    await InventoryLog.create({
      product: item.product,
      variantId: item.variantId,
      sku: item.sku,
      actionType,
      quantityChange: item.quantity,
      previousAvailable: prevAvail,
      newAvailable: prevAvail + item.quantity,
      previousReserved: prevReserved,
      newReserved: wasReserved ? Math.max(0, prevReserved - item.quantity) : prevReserved,
      order: claimed._id,
      performedBy: performedBy ? new Types.ObjectId(performedBy) : undefined,
      note,
    });
  }
};

export const adjustVariantStock = async (params: {
  productId: string;
  variantId: string;
  quantityDelta: number;
  actionType: 'restock' | 'adjustment';
  note: string;
  performedBy: Types.ObjectId | string;
}) => {
  const product = await Product.findById(params.productId);
  if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

  const variant = product.variants.find((v) => String(v._id) === params.variantId);
  if (!variant) throw new AppError('Variant not found', 404, 'VARIANT_NOT_FOUND');

  const prevAvail = variant.availableStock;
  const newAvail = prevAvail + params.quantityDelta;
  if (newAvail < 0) {
    throw new AppError('Available stock cannot go below zero', 400, 'INVALID_STOCK_ADJUSTMENT');
  }

  const newTotal = Math.max(0, variant.totalStock + params.quantityDelta);

  await Product.findOneAndUpdate(
    { _id: product._id, 'variants._id': variant._id },
    {
      $set: {
        'variants.$.availableStock': newAvail,
        'variants.$.totalStock': newTotal,
      },
    }
  );

  await InventoryLog.create({
    product: product._id,
    variantId: variant._id,
    sku: variant.sku,
    actionType: params.actionType,
    quantityChange: params.quantityDelta,
    previousAvailable: prevAvail,
    newAvailable: newAvail,
    previousReserved: variant.reservedStock,
    newReserved: variant.reservedStock,
    performedBy: new Types.ObjectId(params.performedBy),
    note: params.note,
  });

  return Product.findById(product._id);
};
