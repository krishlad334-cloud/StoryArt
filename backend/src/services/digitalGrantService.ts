import crypto from 'crypto';
import { Types } from 'mongoose';
import { DigitalAsset } from '../models/DigitalAsset';
import { DownloadGrant } from '../models/DownloadGrant';
import { IOrder, Order } from '../models/Order';
import { Product } from '../models/Product';
import { dispatchNotification } from './notificationService';
import { env } from '../config/env';

export const releaseDigitalDownloadsForOrder = async (order: IOrder): Promise<void> => {
  const digitalItems = order.items.filter((i) => i.productType === 'digital');
  if (digitalItems.length === 0) return;

  if (order.paymentStatus !== 'paid') {
    return;
  }

  if (!order.user) {
    return;
  }

  let releasedAny = false;

  for (const item of digitalItems) {
    let assetId = item.digitalAsset;
    if (!assetId && item.product) {
      const prod = await Product.findById(item.product).select('digitalAsset');
      assetId = prod?.digitalAsset || undefined;
    }
    if (!assetId) continue;

    const asset = await DigitalAsset.findById(assetId);
    if (!asset || !asset.isActive) continue;

    const expiresAt = new Date(
      Date.now() + (asset.defaultExpiryDays || 30) * 24 * 60 * 60 * 1000
    );

    const existing = await DownloadGrant.findOne({
      order: order._id,
      product: item.product,
      digitalAsset: asset._id,
    });

    if (!existing) {
      await DownloadGrant.findOneAndUpdate(
        {
          order: order._id,
          product: item.product || asset.product,
          digitalAsset: asset._id,
        },
        {
          $setOnInsert: {
            user: new Types.ObjectId(order.user),
            order: order._id,
            product: item.product || asset.product,
            digitalAsset: asset._id,
            grantToken: crypto.randomBytes(24).toString('hex'),
            maxDownloads: asset.defaultDownloadLimit || 5,
            downloadsUsed: 0,
            expiresAt,
          },
        },
        { upsert: true, new: true }
      );
      releasedAny = true;
    }
  }

  if (releasedAny || order.digitalFulfillmentStatus !== 'released') {
    await Order.findByIdAndUpdate(order._id, {
      $set: { digitalFulfillmentStatus: 'released' },
    });

    await dispatchNotification({
      userId: order.user,
      type: 'digital_download',
      title: 'Your Digital Art Downloads Are Ready',
      message: `Digital artwork files for order ${order.orderNumber} are now unlocked in your Account Downloads.`,
      link: '/account/downloads',
      emailTo: order.shippingAddressSnapshot?.email || order.guestEmail,
      emailSubject: `Digital Downloads Unlocked — Order ${order.orderNumber}`,
      emailBodyHtml: `<p>Your payment for order <strong>${order.orderNumber}</strong> is verified and your high-resolution printable art files are now available for secure download.</p>`,
      ctaLabel: 'Open My Downloads',
      ctaUrl: `${env.frontendUrl}/account/downloads`,
    });
  }
};

export const revokeDigitalDownloadsForOrder = async (
  orderId: Types.ObjectId | string,
  reason = 'Order cancelled and refunded'
): Promise<void> => {
  const result = await DownloadGrant.updateMany(
    { order: orderId, isRevoked: false },
    { $set: { isRevoked: true, revokeReason: reason } }
  );
  if (result.modifiedCount > 0) {
    await Order.findByIdAndUpdate(orderId, {
      $set: { digitalFulfillmentStatus: 'revoked' },
    });
  }
};
