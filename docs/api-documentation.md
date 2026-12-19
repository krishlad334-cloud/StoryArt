# STORY ART — REST API Documentation (`/api/v1`)

Base URL: `http://localhost:5000/api/v1`

All responses use the standard envelope:
```json
{
  "success": true,
  "message": "Success",
  "data": {}
}
```

## Authentication (`/auth`)
- `POST /auth/register` — Register collector account & set HTTP-only JWT cookies.
- `POST /auth/login` — Authenticate and issue rotated access/refresh cookies.
- `POST /auth/refresh` — Rotate refresh token family & issue new access token.
- `POST /auth/logout` — Revoke refresh token & clear cookies.
- `POST /auth/forgot-password` — Generate hashed password reset token.
- `POST /auth/reset-password` — Reset password & revoke active sessions.
- `POST /auth/verify-email` — Verify collector email address.
- `GET /auth/me` — Fetch authenticated profile & RBAC permissions.
- `PATCH /auth/profile` — Update name/mobile.
- `POST /auth/change-password` — Update password.

## Catalog & Storefront
- `GET /homepage` — Dynamic homepage sections, canvas categories and products, and live/scheduled canvas auctions.
- `GET /products` — Filterable catalog (`search`, `category`, `subcategory`, `minPrice`, `maxPrice`, `size`, `material`, `color`, `orientation`, `inStock`, `productType`, `sort`, `page`, `limit`).
- `GET /products/featured`, `/products/bestsellers`, `/products/new-arrivals`, `/products/limited-edition`
- `GET /products/:slug` & `GET /products/:slug/related`
- `POST /products/custom-frame-price` — Authoritative backend pricing for Custom Frame Builder.
- `GET /categories` & `GET /categories/:slug`

## Cart, Wishlist & Uploads
- `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId`, `POST /cart/coupon`, `DELETE /cart/coupon`, `POST /cart/merge`, `DELETE /cart`
- `GET /wishlist`, `POST /wishlist`, `DELETE /wishlist/:productId`
- `POST /uploads/custom-frame` (JPG/PNG/WEBP up to 10 MB)
- `POST /uploads/admin-media` (Admin authenticated upload)

## Orders, Payments & Digital Downloads
- `POST /orders` — Create physical, digital, or mixed order with atomic inventory reservation and server-side pricing. Blocks COD if digital items exist.
- `POST /orders/track-lookup` — Guest tracking lookup by `orderNumber` + `email`.
- `GET /orders`, `GET /orders/:orderId`, `GET /orders/:orderId/tracking`, `GET /orders/:orderId/invoice`, `POST /orders/:orderId/cancel`, `POST /orders/:orderId/return`
- `POST /payments/create` — Create idempotent Razorpay payment order.
- `POST /payments/verify` — Cryptographic HMAC-SHA256 signature verification, stock finalization, and digital download unlock.
- `POST /payments/webhook` — Verified Razorpay webhook handler with duplicate event deduplication.
- `GET /downloads` & `GET /downloads/:grantId/file` — Signed HMAC download stream enforcing payment verification, expiry, and max downloads.

## Canvas Live Auctions (`/auctions`)
- `GET /auctions` — List live, scheduled, and completed auction lots, including linked canvas product details.
- `GET /auctions/:auctionId` & `GET /auctions/:auctionId/bids`
- `POST /auctions/:auctionId/bids` — Authenticated atomic bid submission with anti-sniping extension and Socket.IO broadcast.
- `GET /auctions/my-bids` & `GET /auctions/won`
- `POST /auctions/:auctionId/checkout` — Winner settlement order generator.

## Admin Portal (`/admin`)
Protected by `authenticate` + `requireAdmin` + granular `requirePermission`:
- `GET /admin/dashboard` (daily, weekly, monthly, custom metrics + charts)
- `GET/POST/PATCH/DELETE /admin/products`, `/admin/categories`
- `GET /admin/inventory`, `POST /admin/inventory/adjust`
- `GET /admin/orders`, `PATCH /admin/orders/:id/status`, `POST /admin/orders/:id/refund`
- `GET /admin/payments`, `GET /admin/shipments`, `POST /admin/shipments/order/:orderId`, `PATCH /admin/shipments/:id`
- `GET /admin/auctions/canvas-products` — List published physical canvas products available for auction.
- `GET/POST/PATCH /admin/auctions`, `POST /admin/auctions/:id/publish`, `POST /admin/auctions/:id/cancel`, `GET /admin/auctions/:id/participants`
- New auction creation requires a published canvas `productId`; the backend derives its image gallery and calculates `endTime` from `startTime` plus `durationDays` (1–30).
- `GET /admin/customers`, `GET /admin/customers/:id`, `PATCH /admin/customers/:id/status`
- `GET/POST/PATCH/DELETE /admin/coupons`, `GET/PATCH /admin/reviews`, `GET/POST/PATCH/DELETE /admin/homepage`
- `GET/POST/PATCH /admin/digital-assets`, `POST /admin/download-grants/:id/revoke`
- `GET /admin/reports`, `GET /admin/reports/export?format=csv|xlsx`
- `POST /admin/reports/email?type=orders|payments&format=csv|xlsx` — Email the selected report attachment to `storyart777@gmail.com`. Requires the configured SMTP or Resend email provider.
- `GET/PATCH /admin/settings`, `GET /admin/roles`, `POST /admin/staff`, `PATCH /admin/roles/:userId`, `GET /admin/audit-logs`
