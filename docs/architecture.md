# STORY ART — System Architecture

## Overview
STORY ART separates the storefront/admin presentation layer (`frontend/`) from the core commerce, auction, inventory, and payment engine (`backend/`). Next.js handles SSR/Client rendering and SEO while Express.js owns all business logic, MongoDB persistence, payment verification, and WebSocket broadcasting.

## Backend Layering (`backend/src/`)
1. **Configuration (`config/`)**: Typed environment registry (`env.ts`), MongoDB connection lifecycle (`database.ts`), Redis connection with graceful fallback (`redis.ts`).
2. **Models (`models/`)**: 21 Mongoose schemas enforcing unique indexes, compound indexes, and strict validation across users, catalog, orders, payments, shipments, auctions, bids, digital grants, CMS, and audit logs.
3. **Middlewares (`middlewares/`)**:
   - `authenticate` / `optionalAuth`: Extracts HTTP-only JWT `accessToken` cookies or Bearer headers.
   - `requireAdmin` / `requirePermission`: Role-Based Access Control across `super_admin`, `product_manager`, `order_manager`, and `inventory_manager`.
   - `validateRequest`: Zod schema enforcement for `body`, `query`, and `params`.
   - `rateLimiter`: Brute-force and bidding burst protection.
4. **Services (`services/`)**:
   - `inventoryService`: Atomic `$elemMatch` + `$gte` conditional updates preventing overselling during concurrent checkouts; logs every movement to `inventoryLogs`.
   - `auctionService`: Atomic optimistic-concurrency bid placement (`findOneAndUpdate` guarding `currentHighestBid` and `totalBidsCount`), server-side anti-sniping 2-minute extensions, automatic start/closure lifecycle, and outbid/winner alerts.
   - `razorpayService` & `orderLifecycleService`: Backend authoritative total computation, cryptographic HMAC-SHA256 payment & webhook signature verification, idempotency keys, and gated release of `DownloadGrant` digital downloads.
   - `shiprocketService`: Courier order dispatch, AWB sync, and tracking webhook processing.
5. **Real-Time & Background Jobs (`sockets/`, `jobs/`)**:
   - Socket.IO rooms (`auction:<auctionId>`, `user:<userId>`) broadcast live bids, countdown extensions, viewer counts, and outbid alerts.
   - BullMQ repeatable workers (with in-process fallback when Redis is absent) transition scheduled auctions, close expired auctions, and release expired inventory reservations.
