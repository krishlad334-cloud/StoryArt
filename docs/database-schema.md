# STORY ART — MongoDB Atlas Database Schema

## Collections
1. **users**: `name`, `email` (unique), `mobile`, `passwordHash`, `role`, `accountStatus`, `emailVerified`, `refreshTokens[]` (hashed rotating token families), `resetPasswordToken`, timestamps.
2. **addresses**: `user`, `label`, `fullName`, `phone`, `line1`, `line2`, `city`, `state`, `postalCode`, `country`, `isDefaultShipping`, `isDefaultBilling`.
3. **categories**: `name`, `slug` (unique), `description`, `parentCategory`, `image`, `displayOrder`, `isActive`, `seo`.
4. **products**: `title`, `slug` (unique), `shortDescription`, `description`, `productType` (`physical | digital | customizable`), `category`, `subcategory`, `images[]`, `basePrice`, `discountPrice`, `sku` (unique), `variants[]` (embedded SKU, size, color, material, price, `totalStock`, `availableStock`, `reservedStock`, `soldStock`, `lowStockThreshold`), `digitalAsset`, `customizerOptions`, `status`, `ratingAvg`, `ratingCount`, `soldCount`.
5. **carts**: `user` / `guestSessionId` (sparse unique), `items[]` (product, variantId, quantity, `customConfig`), `appliedCouponCode`.
6. **wishlists**: `user` (unique), `items[]`.
7. **orders**: `orderNumber` (unique), `user`, `guestEmail`, `orderType` (`physical | digital | mixed | auction`), `items[]` (price/variant/customConfig snapshots), `pricing` (subtotal, discountTotal, shippingFee, taxTotal, grandTotal), `shippingAddressSnapshot`, `billingAddressSnapshot`, `paymentMethod`, `paymentStatus`, `fulfillmentStatus`, `digitalFulfillmentStatus`, `auctionRef`, `reservationExpiresAt`, `inventoryReserved`, `inventoryFinalized`, `statusHistory[]`.
8. **payments**: `order`, `user`, `amount`, `currency`, `gateway` (`razorpay | cod`), `gatewayOrderId`, `gatewayPaymentId`, `gatewaySignature`, `idempotencyKey` (unique), `status`, `webhookEventIds[]`, `refundDetails`.
9. **shipments**: `order` (unique), `courierName`, `awbNumber`, `shiprocketOrderId`, `shiprocketShipmentId`, `currentStatus`, `estimatedDelivery`, `trackingHistory[]`.
10. **auctions**: optional `product` reference to a canvas product (legacy lots may be unlinked), `title`, `slug`, `artworkDetails`, `mainImage`, `galleryImages[]`, `startingBid`, `currentHighestBid`, `currentHighestBidder`, `reservePrice`, `minimumIncrement`, `startTime`, `endTime`, `durationDays`, `antiSnipingEnabled`, `status`, `winner`, `winningBidAmount`, `paymentDeadline`, `paymentStatus`, `paymentOrder`, `totalBidsCount`.
11. **bids**: `auction`, `bidder`, `amount`, `previousHighestBid`, `serverTimestamp`, `status`, `triggeredExtension`.
12. **reviews**: `product`, `user`, `order` (compound unique), `rating`, `title`, `comment`, `isVerifiedPurchase`, `moderationStatus`.
13. **coupons**: `code` (unique uppercase), `discountType`, `discountValue`, `minCartValue`, `maxDiscountAmount`, `startDate`, `expiryDate`, `usageLimit`, `usedCount`, `perCustomerLimit`, `firstOrderOnly`, `isActive`.
14. **inventoryLogs**: `product`, `variantId`, `sku`, `actionType`, `quantityChange`, `previousAvailable`, `newAvailable`, `previousReserved`, `newReserved`, `order`, `performedBy`, `note`.
15. **digitalAssets**: `title`, `product`, `storageType`, `storageKey`, `originalFilename`, `mimeType`, `fileFormat`, `dimensionsLabel`, `fileSizeBytes`, `licenseType`, `licenseText`, `defaultDownloadLimit`, `defaultExpiryDays`.
16. **downloadGrants**: `user`, `order`, `product`, `digitalAsset`, `grantToken` (unique), `maxDownloads`, `downloadsUsed`, `expiresAt`, `isRevoked`, `downloadHistory[]`.
17. **notifications**: `user`, `type`, `title`, `message`, `link`, `isRead`, `emailStatus`, `metadata`.
18. **homepageSections**: `sectionKey` (unique), `sectionType`, `title`, `subtitle`, `content`, `displayOrder`, `isVisible`.
19. **settings**: `key` (unique), `group`, `value`, `description`.
20. **auditLogs**: `actor`, `actorRole`, `action`, `resourceType`, `resourceId`, `beforeSnapshot`, `afterSnapshot`, `ipAddress`, `createdAt`.
21. **newsletterSubscribers** & **contactInquiries**: Validated marketing & customer support persistence.
