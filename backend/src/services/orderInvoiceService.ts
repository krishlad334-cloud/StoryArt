import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { Notification } from '../models/Notification';
import { IOrder, Order } from '../models/Order';
import { Payment } from '../models/Payment';
import { User } from '../models/User';
import { emitToUser } from '../sockets';
import { generateCode128Png } from '../utils/barcode';
import { EmailPayload, sendEmail, wrapStoryArtEmail } from './emailService';

export interface PaymentSnapshot {
  paymentMethod?: string;
  paymentSubMethod?: string;
  gateway?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  upiVpa?: string;
  upiReferenceNumber?: string;
  status?: string;
}

export interface OrderPaymentPresentation {
  modeLabel: string;
  fullStatusText: string;
  isUpi: boolean;
  transactionId?: string;
  gatewayOrderId?: string;
  upiVpa?: string;
  upiReferenceNumber?: string;
}

const escapeHtml = (input: string): string =>
  input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const formatInr = (amount: number): string =>
  `Rs. ${Number(amount || 0).toLocaleString('en-IN')}`;

export const formatOrderDateTimeIst = (dateInput: Date | string): {
  dateLabel: string;
  timeLabel: string;
  fullLabel: string;
} => {
  const date = new Date(dateInput);
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
  const timeLabel = `${new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date)} IST`;

  return {
    dateLabel,
    timeLabel,
    fullLabel: `${dateLabel}, ${timeLabel}`,
  };
};

/** Build consistent payment method, status, and UPI/transaction references for emails & PDFs. */
export const buildOrderPaymentPresentation = (
  order: Pick<IOrder, 'paymentMethod' | 'paymentStatus'>,
  payment?: PaymentSnapshot | null
): OrderPaymentPresentation => {
  const rawMethod = String(
    payment?.paymentSubMethod || payment?.paymentMethod || order.paymentMethod || 'online'
  );
  const lowerMethod = rawMethod.toLowerCase();
  const isCod = order.paymentMethod === 'cod' || lowerMethod.includes('cod') || lowerMethod.includes('cash on delivery');
  const isUpi =
    lowerMethod.includes('upi') ||
    lowerMethod.includes('gpay') ||
    lowerMethod.includes('google pay') ||
    Boolean(payment?.upiVpa) ||
    Boolean(payment?.upiReferenceNumber);

  let modeLabel = rawMethod;
  if (isCod) {
    modeLabel = 'Cash on Delivery (COD)';
  } else if (isUpi) {
    modeLabel = payment?.upiVpa
      ? `UPI / Google Pay (${payment.upiVpa})`
      : rawMethod.toLowerCase() === 'upi'
        ? 'UPI / Google Pay'
        : rawMethod;
  } else if (lowerMethod === 'card') {
    modeLabel = 'Credit / Debit Card';
  } else if (lowerMethod === 'netbanking') {
    modeLabel = 'Net Banking';
  } else if (lowerMethod === 'wallet') {
    modeLabel = 'Digital Wallet';
  } else if (lowerMethod === 'razorpay') {
    modeLabel = 'Online Payment (Razorpay)';
  }

  let fullStatusText = 'Payment Pending Verification';
  if (isCod) {
    fullStatusText =
      order.paymentStatus === 'paid'
        ? 'Cash on Delivery (COD) — Settled & Paid Upon Delivery'
        : 'Cash on Delivery (COD) — Pay Upon Delivery';
  } else if (order.paymentStatus === 'paid') {
    fullStatusText = isUpi
      ? `Paid via ${modeLabel} — Payment Confirmed Online`
      : `Paid via ${modeLabel} — Payment Confirmed`;
  } else if (order.paymentStatus === 'refunded' || order.paymentStatus === 'partially_refunded') {
    fullStatusText = `${modeLabel} — Refund Processed`;
  } else if (order.paymentStatus === 'failed') {
    fullStatusText = `${modeLabel} — Payment Attempt Failed`;
  } else {
    fullStatusText = `${modeLabel} — Awaiting Payment Confirmation`;
  }

  return {
    modeLabel,
    fullStatusText,
    isUpi,
    transactionId: payment?.gatewayPaymentId || payment?.gatewayOrderId || undefined,
    gatewayOrderId: payment?.gatewayOrderId || undefined,
    upiVpa: payment?.upiVpa || undefined,
    upiReferenceNumber: payment?.upiReferenceNumber || undefined,
  };
};

const isSupportedPdfImage = (buf: Buffer): boolean => {
  if (buf.length < 12) return false;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47;
  return isJpeg || isPng;
};

const resolveLocalImagePath = (rawUrl?: string): string | null => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const cleanPath = rawUrl.split('?')[0].replace(/^\/+/, '');
  const candidates = [
    path.resolve(process.cwd(), '../frontend/public', cleanPath),
    path.resolve(process.cwd(), 'frontend/public', cleanPath),
    path.resolve(process.cwd(), cleanPath),
    path.resolve(process.cwd(), 'uploads', cleanPath.replace(/^uploads\//, '')),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
};

const loadProductImageAsset = async (
  rawUrl?: string
): Promise<{ buffer: Buffer; mime: string; pdfSupported: boolean; publicUrl?: string } | null> => {
  if (!rawUrl) return null;

  const localPath = resolveLocalImagePath(rawUrl);
  if (localPath) {
    try {
      const buffer = fs.readFileSync(localPath);
      const ext = path.extname(localPath).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : 'image/jpeg';
      return {
        buffer,
        mime,
        pdfSupported: isSupportedPdfImage(buffer),
        publicUrl: `${env.frontendUrl}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`,
      };
    } catch {
      return null;
    }
  }

  if (/^https?:\/\//i.test(rawUrl)) {
    const fetchUrl =
      rawUrl.includes('res.cloudinary.com') && /\.webp(\?|$)/i.test(rawUrl)
        ? rawUrl.replace('/upload/', '/upload/f_jpg/')
        : rawUrl;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(fetchUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const buffer = Buffer.from(await res.arrayBuffer());
        const mime = res.headers.get('content-type') || 'image/jpeg';
        return {
          buffer,
          mime,
          pdfSupported: isSupportedPdfImage(buffer),
          publicUrl: rawUrl,
        };
      }
    } catch {
      return { buffer: Buffer.alloc(0), mime: 'image/jpeg', pdfSupported: false, publicUrl: rawUrl };
    }
    return { buffer: Buffer.alloc(0), mime: 'image/jpeg', pdfSupported: false, publicUrl: rawUrl };
  }

  return null;
};

/** Generate a downloadable Indian e-commerce PDF Tax Invoice with images, full payment refs & Code 128 barcodes. */
export const generateOrderInvoicePdf = async (
  order: IOrder,
  payment?: PaymentSnapshot | null
): Promise<Buffer> => {
  const paymentMeta = buildOrderPaymentPresentation(order, payment);
  const { dateLabel, timeLabel } = formatOrderDateTimeIst(order.createdAt || new Date());
  const orderBarcodePng = generateCode128Png(order.orderNumber, {
    moduleWidth: 2,
    height: 40,
    marginModules: 6,
  });

  const itemAssets = await Promise.all(
    order.items.map(async (item) => ({
      imageAsset: await loadProductImageAsset(item.image),
      skuBarcodePng: generateCode128Png(item.sku || order.orderNumber, {
        moduleWidth: 1,
        height: 24,
        marginModules: 4,
      }),
    }))
  );

  const logoPath = resolveLocalImagePath('/images/brand/storyart-mark.png');
  const shipping = order.shippingAddressSnapshot;
  const billing = order.billingAddressSnapshot || order.shippingAddressSnapshot;
  const buyerName = billing?.fullName || shipping?.fullName || 'Valued Collector';
  const buyerEmail = billing?.email || order.guestEmail || shipping?.email || '';
  const buyerPhone = billing?.phone || order.guestPhone || shipping?.phone || '';

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageLeft = 36;
    const contentWidth = 523;
    let y = 36;

    // Header
    if (logoPath) {
      try {
        doc.image(logoPath, pageLeft, y, { width: 32, height: 32 });
      } catch {
        // Skip logo if unreadable
      }
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(16)
      .fillColor('#183D34')
      .text('STORY ART', pageLeft + (logoPath ? 40 : 0), y + 2);
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#4D5A52')
      .text('Every Frame Tells a Story · Canvas Art & Fine Decor', pageLeft + (logoPath ? 40 : 0), y + 21);
    doc
      .fontSize(7.5)
      .text(
        'Kala Ghoda Heritage Precinct, Fort, Mumbai 400001 · concierge@storyart.gallery',
        pageLeft,
        y + 38
      );

    // Right Invoice Title & Order Barcode
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#111827')
      .text('TAX INVOICE / RETAIL BILL', 330, y, { width: 229, align: 'right' });
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#4B5563')
      .text(`Invoice No: INV-${order.orderNumber}`, 330, y + 17, { width: 229, align: 'right' })
      .text(`Order ID: ${order.orderNumber}`, 330, y + 28, { width: 229, align: 'right' })
      .text(`Order Date: ${dateLabel}  |  Time: ${timeLabel}`, 300, y + 39, {
        width: 259,
        align: 'right',
      });

    doc.image(orderBarcodePng, 392, y + 52, { width: 167, height: 26 });
    doc
      .font('Courier-Bold')
      .fontSize(7.5)
      .fillColor('#111827')
      .text(order.orderNumber, 392, y + 80, { width: 167, align: 'center' });

    y += 96;
    doc.moveTo(pageLeft, y).lineTo(pageLeft + contentWidth, y).lineWidth(1.5).strokeColor('#183D34').stroke();
    y += 10;

    // Billing & Shipping & Payment Status Strip
    const boxHeight = 82;
    doc.rect(pageLeft, y, 256, boxHeight).lineWidth(0.75).strokeColor('#DBD2C1').stroke();
    doc.rect(pageLeft + 266, y, 257, boxHeight).lineWidth(0.75).strokeColor('#DBD2C1').stroke();

    doc.rect(pageLeft, y, 256, 16).fillColor('#F7F2E7').fill();
    doc.rect(pageLeft + 266, y, 257, 16).fillColor('#F7F2E7').fill();

    doc.font('Helvetica-Bold').fontSize(8).fillColor('#183D34').text('BILL TO & SHIPPING ADDRESS', pageLeft + 8, y + 4);
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#183D34').text('PAYMENT & TRANSACTION SUMMARY', pageLeft + 274, y + 4);

    let leftY = y + 22;
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#111827').text(buyerName, pageLeft + 8, leftY, { width: 240 });
    leftY += 12;
    const dest = shipping || billing;
    if (dest) {
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#374151')
        .text(`${dest.line1}${dest.line2 ? `, ${dest.line2}` : ''}`, pageLeft + 8, leftY, { width: 240 });
      leftY += 18;
      doc.text(`${dest.city}, ${dest.state} - ${dest.postalCode}`, pageLeft + 8, leftY, { width: 240 });
      leftY += 10;
    }
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#4B5563')
      .text(
        `${buyerPhone ? `Phone: ${buyerPhone}` : ''}${buyerPhone && buyerEmail ? '  ·  ' : ''}${buyerEmail}`,
        pageLeft + 8,
        leftY,
        { width: 240 }
      );

    let rightY = y + 22;
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#183D34')
      .text(paymentMeta.fullStatusText, pageLeft + 274, rightY, { width: 241 });
    rightY += 14;
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#374151')
      .text(`Payment Method: ${paymentMeta.modeLabel}`, pageLeft + 274, rightY, { width: 241 });
    rightY += 11;
    doc.text(`Order ID: ${order.orderNumber}`, pageLeft + 274, rightY, { width: 241 });
    rightY += 11;
    if (paymentMeta.transactionId) {
      doc.text(`Transaction ID: ${paymentMeta.transactionId}`, pageLeft + 274, rightY, { width: 241 });
      rightY += 11;
    }
    if (paymentMeta.upiReferenceNumber) {
      doc.text(`UPI Ref No. (RRN): ${paymentMeta.upiReferenceNumber}`, pageLeft + 274, rightY, {
        width: 241,
      });
    }

    y += boxHeight + 14;

    // Items Table Header
    doc.rect(pageLeft, y, contentWidth, 18).fillColor('#183D34').fill();
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF');
    doc.text('SL', pageLeft + 6, y + 5, { width: 20 });
    doc.text('PRODUCT & BARCODE', pageLeft + 30, y + 5, { width: 295 });
    doc.text('QTY', pageLeft + 330, y + 5, { width: 35, align: 'center' });
    doc.text('UNIT RATE', pageLeft + 370, y + 5, { width: 70, align: 'right' });
    doc.text('TOTAL', pageLeft + 446, y + 5, { width: 70, align: 'right' });
    y += 18;

    order.items.forEach((item, idx) => {
      const rowHeight = 62;
      if (y + rowHeight > 740) {
        doc.addPage();
        y = 36;
      }

      doc.rect(pageLeft, y, contentWidth, rowHeight).lineWidth(0.5).strokeColor('#E5E7EB').stroke();
      doc.font('Helvetica').fontSize(8.5).fillColor('#374151').text(String(idx + 1), pageLeft + 6, y + 10, { width: 20 });

      const asset = itemAssets[idx];
      if (asset?.imageAsset?.pdfSupported) {
        try {
          doc.image(asset.imageAsset.buffer, pageLeft + 30, y + 7, { fit: [42, 46] });
        } catch {
          // Ignore malformed asset image
        }
      }

      const textX = asset?.imageAsset?.pdfSupported ? pageLeft + 79 : pageLeft + 30;
      const textWidth = asset?.imageAsset?.pdfSupported ? 245 : 294;

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#111827').text(item.title, textX, y + 7, {
        width: textWidth,
        ellipsis: true,
      });
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#4B5563')
        .text(
          `${item.variantLabel ? `${item.variantLabel} · ` : ''}SKU: ${item.sku}`,
          textX,
          y + 19,
          { width: textWidth, ellipsis: true }
        );

      try {
        doc.image(asset.skuBarcodePng, textX, y + 31, { width: 120, height: 18 });
        doc.font('Courier').fontSize(6.5).fillColor('#374151').text(item.sku, textX, y + 50, {
          width: 120,
        });
      } catch {
        // Ignore barcode error
      }

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#111827')
        .text(String(item.quantity), pageLeft + 330, y + 14, { width: 35, align: 'center' })
        .text(formatInr(item.effectiveUnitPrice), pageLeft + 370, y + 14, {
          width: 70,
          align: 'right',
        });
      doc
        .font('Helvetica-Bold')
        .text(formatInr(item.lineTotal), pageLeft + 446, y + 14, { width: 70, align: 'right' });

      y += rowHeight;
    });

    y += 14;
    if (y + 120 > 780) {
      doc.addPage();
      y = 36;
    }

    // Totals Block
    const totalsX = pageLeft + 305;
    const totalsW = 218;
    const rows: Array<[string, string, boolean?]> = [
      ['Items Subtotal', formatInr(order.pricing.subtotal)],
      ...(order.pricing.discountTotal > 0
        ? [[`Coupon Discount${order.pricing.couponCode ? ` (${order.pricing.couponCode})` : ''}`, `-${formatInr(order.pricing.discountTotal)}`] as [string, string]]
        : []),
      [`GST / Taxes (${order.pricing.taxRatePercent}%)`, formatInr(order.pricing.taxTotal)],
      ['Shipping & Gallery Packaging', order.pricing.shippingFee === 0 ? 'FREE' : formatInr(order.pricing.shippingFee)],
      ['GRAND TOTAL (INR)', formatInr(order.pricing.grandTotal), true],
    ];

    rows.forEach(([label, val, bold]) => {
      doc.rect(totalsX, y, totalsW, 18).lineWidth(0.5).strokeColor('#DBD2C1').stroke();
      if (bold) {
        doc.rect(totalsX, y, totalsW, 18).fillColor('#F7F2E7').fill();
      }
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(bold ? 9 : 8)
        .fillColor('#111827')
        .text(label, totalsX + 8, y + 5, { width: 125 })
        .text(val, totalsX + 135, y + 5, { width: 75, align: 'right' });
      y += 18;
    });

    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#6B7280')
      .text(
        'Computer-generated Tax Invoice from STORY ART Gallery Atelier. Thank you for collecting with us.',
        pageLeft,
        Math.max(y + 18, 750),
        { width: contentWidth, align: 'center' }
      );

    doc.end();
  });
};

/**
 * Send order confirmation notification + rich HTML confirmation email with attached PDF invoice
 * and inline scannable barcode + product photos. Safe against duplicate calls per order.
 */
export const dispatchOrderConfirmationWithInvoice = async (
  orderOrId: IOrder | Types.ObjectId | string,
  options?: { trigger?: 'cod_placed' | 'payment_confirmed' }
): Promise<void> => {
  const orderId = typeof orderOrId === 'object' && '_id' in orderOrId ? orderOrId._id : orderOrId;

  const claimedOrder = await Order.findOneAndUpdate(
    { _id: orderId, confirmationEmailSentAt: { $exists: false } },
    { $set: { confirmationEmailSentAt: new Date() } },
    { new: true }
  );
  if (!claimedOrder) {
    return;
  }

  const payment = claimedOrder.paymentRef
    ? await Payment.findById(claimedOrder.paymentRef).lean()
    : await Payment.findOne({ order: claimedOrder._id }).sort({ createdAt: -1 }).lean();

  const user = claimedOrder.user
    ? await User.findById(claimedOrder.user).select('name email').lean()
    : null;

  const recipientEmail =
    user?.email ||
    claimedOrder.guestEmail ||
    claimedOrder.shippingAddressSnapshot?.email ||
    claimedOrder.billingAddressSnapshot?.email;

  const recipientName =
    user?.name ||
    claimedOrder.shippingAddressSnapshot?.fullName ||
    claimedOrder.billingAddressSnapshot?.fullName ||
    'Valued Collector';

  const paymentMeta = buildOrderPaymentPresentation(claimedOrder, payment);
  const { dateLabel, timeLabel } = formatOrderDateTimeIst(claimedOrder.createdAt || new Date());

  const isCod = options?.trigger === 'cod_placed' || claimedOrder.paymentMethod === 'cod';
  const notifTitle = isCod
    ? `Order Placed — ${claimedOrder.orderNumber}`
    : `Payment Confirmed — ${claimedOrder.orderNumber}`;
  const notifMessage = isCod
    ? `Your Cash on Delivery order of ₹${claimedOrder.pricing.grandTotal.toLocaleString('en-IN')} is confirmed.`
    : `Your payment of ₹${claimedOrder.pricing.grandTotal.toLocaleString('en-IN')} via ${paymentMeta.modeLabel} has been confirmed.`;

  // Persist & emit in-app notification for registered customers
  let notificationId: Types.ObjectId | null = null;
  if (claimedOrder.user) {
    const notif = await Notification.create({
      user: claimedOrder.user,
      type: isCod ? 'order' : 'payment',
      title: notifTitle,
      message: notifMessage,
      link: `/account/orders/${claimedOrder._id}`,
      emailStatus: recipientEmail ? 'pending' : 'skipped',
    });
    notificationId = notif._id as Types.ObjectId;
    emitToUser(String(claimedOrder.user), 'notification:new', {
      _id: notif._id,
      type: notif.type,
      title: notif.title,
      message: notif.message,
      link: notif.link,
      isRead: notif.isRead,
      createdAt: notif.createdAt,
    });
  }

  if (!recipientEmail) {
    return;
  }

  const runEmailTask = async () => {
    try {
      const pdfBuffer = await generateOrderInvoicePdf(claimedOrder, payment);
      const orderBarcodePng = generateCode128Png(claimedOrder.orderNumber, {
        moduleWidth: 2,
        height: 44,
        marginModules: 6,
      });
      const orderBarcodeCid = `order-barcode-${claimedOrder.orderNumber}`;

      const attachments: NonNullable<EmailPayload['attachments']> = [
        {
          filename: `STORYART-Invoice-${claimedOrder.orderNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
        {
          filename: `barcode-${claimedOrder.orderNumber}.png`,
          content: orderBarcodePng,
          contentType: 'image/png',
          cid: orderBarcodeCid,
        },
      ];

      const itemRowsHtml = (
        await Promise.all(
          claimedOrder.items.map(async (item, idx) => {
            const skuBarcodeCid = `sku-barcode-${idx}-${claimedOrder.orderNumber}`;
            const skuBarcodePng = generateCode128Png(item.sku || claimedOrder.orderNumber, {
              moduleWidth: 1,
              height: 24,
              marginModules: 4,
            });
            attachments.push({
              filename: `sku-${idx}.png`,
              content: skuBarcodePng,
              contentType: 'image/png',
              cid: skuBarcodeCid,
            });

            const imageAsset = await loadProductImageAsset(item.image);
            let productImgSrc = '';
            if (imageAsset && imageAsset.buffer.length > 0 && env.emailProvider === 'smtp' && !env.brevoApiKey && !env.resendApiKey) {
              const prodCid = `product-img-${idx}-${claimedOrder.orderNumber}`;
              attachments.push({
                filename: `product-${idx}.jpg`,
                content: imageAsset.buffer,
                contentType: imageAsset.mime,
                cid: prodCid,
              });
              productImgSrc = `cid:${prodCid}`;
            } else if (imageAsset?.publicUrl && /^https?:\/\//i.test(imageAsset.publicUrl)) {
              productImgSrc = imageAsset.publicUrl;
            }

            return `
            <tr>
              <td style="padding:12px 10px;border-bottom:1px solid #EAE2D3;vertical-align:top;">
                <table cellpadding="0" cellspacing="0" border="0" width="100%">
                  <tr>
                    ${
                      productImgSrc
                        ? `<td width="64" valign="top" style="padding-right:10px;">
                            <img src="${escapeHtml(productImgSrc)}" alt="${escapeHtml(item.title)}" width="54" height="54" style="display:block;object-fit:cover;border:1px solid #DBD2C1;border-radius:3px;" />
                          </td>`
                        : ''
                    }
                    <td valign="top">
                      <div style="font-weight:bold;color:#183D34;font-size:13px;">${escapeHtml(item.title)}</div>
                      <div style="font-size:11px;color:#4D5A52;margin-top:2px;">
                        ${item.variantLabel ? `${escapeHtml(item.variantLabel)} &middot; ` : ''}SKU: ${escapeHtml(item.sku)} &middot; Qty: ${item.quantity}
                      </div>
                      <div style="margin-top:6px;">
                        <img src="cid:${skuBarcodeCid}" alt="Barcode ${escapeHtml(item.sku)}" height="22" style="display:block;" />
                      </div>
                    </td>
                    <td align="right" valign="top" style="font-weight:bold;color:#183D34;font-size:13px;white-space:nowrap;">
                      &#8377;${Number(item.lineTotal).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>`;
          })
        )
      ).join('');

      const emailBodyHtml = `
        <p style="margin:0 0 12px 0;">Hello ${escapeHtml(recipientName)},</p>
        <p style="margin:0 0 16px 0;">Thank you for collecting with <strong>STORY ART</strong>. Your official Tax Invoice PDF (<strong>STORYART-Invoice-${escapeHtml(claimedOrder.orderNumber)}.pdf</strong>) is attached to this email.</p>

        <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#FAF6ED;border:1px solid #DBD2C1;margin-bottom:18px;">
          <tr>
            <td style="padding:14px 16px;font-size:12px;line-height:1.6;">
              <div><strong>Order ID:</strong> <span style="font-family:monospace;">${escapeHtml(claimedOrder.orderNumber)}</span></div>
              <div><strong>Order Date &amp; Time:</strong> ${escapeHtml(dateLabel)}, ${escapeHtml(timeLabel)}</div>
              <div><strong>Payment Mode &amp; Status:</strong> ${escapeHtml(paymentMeta.fullStatusText)}</div>
              ${paymentMeta.transactionId ? `<div><strong>Transaction ID:</strong> <span style="font-family:monospace;">${escapeHtml(paymentMeta.transactionId)}</span></div>` : ''}
              ${paymentMeta.upiReferenceNumber ? `<div><strong>UPI Reference No. (RRN):</strong> <span style="font-family:monospace;">${escapeHtml(paymentMeta.upiReferenceNumber)}</span></div>` : ''}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:0 16px 14px 16px;">
              <img src="cid:${orderBarcodeCid}" alt="Order Barcode ${escapeHtml(claimedOrder.orderNumber)}" height="38" style="display:block;margin:0 auto;" />
              <div style="font-family:monospace;font-size:10px;color:#4D5A52;margin-top:3px;">${escapeHtml(claimedOrder.orderNumber)}</div>
            </td>
          </tr>
        </table>

        <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #EAE2D3;background:#FFFFFF;margin-bottom:16px;">
          ${itemRowsHtml}
          <tr>
            <td style="padding:12px 14px;background:#F7F2E7;font-size:13px;">
              <div style="display:flex;justify-content:space-between;">
                <strong>Grand Total (incl. GST &amp; Shipping):</strong>
                <strong style="margin-left:12px;">&#8377;${claimedOrder.pricing.grandTotal.toLocaleString('en-IN')}</strong>
              </div>
            </td>
          </tr>
        </table>
      `;

      const html = wrapStoryArtEmail(
        notifTitle,
        emailBodyHtml,
        {
          label: 'Track Order',
          url: `${env.frontendUrl}/orders/${claimedOrder._id}/track`,
        }
      );

      const emailRes = await sendEmail({
        to: recipientEmail,
        subject: `${notifTitle} — Official Tax Invoice Attached`,
        html,
        text: `${notifTitle} | Date: ${dateLabel}, ${timeLabel} | Payment: ${paymentMeta.fullStatusText} | Total: INR ${claimedOrder.pricing.grandTotal}`,
        attachments,
      });

      if (notificationId) {
        await Notification.findByIdAndUpdate(notificationId, {
          $set: { emailStatus: emailRes.status },
        }).catch(() => undefined);
      }
    } catch (err) {
      console.error('[InvoiceEmail] Failed dispatching order bill:', err);
      if (notificationId) {
        await Notification.findByIdAndUpdate(notificationId, {
          $set: { emailStatus: 'failed' },
        }).catch(() => undefined);
      }
    }
  };

  if (env.isTest) {
    await runEmailTask();
  } else {
    setImmediate(() => {
      void runEmailTask();
    });
  }
};
