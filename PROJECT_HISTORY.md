# STORY ART — Complete Project History, Architecture & Build Log

> **Live Storefront:** `https://www.storyart.studio`  
> **Backend API:** `https://api.storyart.studio`  
> **Studio Address:** Office No. 11–14, 6th Floor, Aatman Madhuram Arcade-2, Dindoli, Surat, Gujarat 394210  
> **Project Started:** 16 December 2026 (`16:31:31 +0530`, Commit `3b13e9b`)  
> **Last Updated:** 01 January 2027  
> **Repository Scale:** `161+` commits across full-stack `frontend/` + `backend/`

---

## 1. Project Overview

**STORY ART** ek full-stack, production-grade luxury **Canvas Art Gallery, Printed Roller Blinds, aur 7-Day Live Art Auction E-Commerce Platform** hai. Is project ka goal ek normal 2D shopping template ki jagah visitors ko ek realistic **3D Living Room & Luxury Art Gallery Walkthrough** dena tha jahan har scroll step par asli database se ek curated canvas artwork, uski pricing, dimensions aur Add-to-Cart experience sync ho — aur peeche ek complete Admin Studio, Razorpay payments, Shiprocket/AWB shipping, digital downloads vault, SEO/Google indexing, aur mobile app-style UX kaam kare.

---

## 2. Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend Framework** | Next.js 15 (`App Router`), React 19, TypeScript, Tailwind CSS |
| **3D Showroom & Motion** | Three.js, React Three Fiber (`@react-three/fiber`), Drei (`@react-three/drei`), GSAP + `ScrollTrigger`, Lenis, Framer Motion |
| **State & Data** | Zustand, TanStack React Query, React Hook Form + Zod |
| **Backend Server** | Node.js, Express 5, TypeScript, Mongoose (`MongoDB Atlas`) |
| **Real-time & Queues** | Socket.IO (live auction bidding & admin sync), BullMQ + `ioredis` (with automatic in-process fallback) |
| **Payments & Logistics** | Razorpay (Checkout + Webhooks + Refunds), Shiprocket + Manual AWB / `4×6` Thermal Label & Code 128 Barcode |
| **Documents & Media** | `pdfkit`, `pdf-lib`, `docx`, `pdfjs-dist`, `exceljs`, `sharp`, Cloudinary, Google Cloud Storage, MongoDB Atlas media metering |
| **Email & Auth** | JWT Access + Refresh Session Cookies/Bearer Auth, RBAC permissions, Nodemailer SMTP + Vercel HTTPS `/api/smtp-transport` relay |
| **Testing & Quality** | Vitest + Supertest + `mongodb-memory-server` (Backend), Vitest + ESLint + TypeScript + Playwright Chrome E2E (Frontend) |

---

## 3. Complete Chronological Development Journey (`16 Dec 2026` → `01 Jan 2027`)

### Phase 1: Foundation, Core E-Commerce & 7-Day Live Auctions (`16 Dec – 20 Dec 2026`)
- **Project Start (`16 Dec 2026`, `3b13e9b`, `0d8b92d`):** Monorepo initialize kiya gaya (`frontend/` aur `backend/`), environment validation, Render/Vercel deployment setup, aur cross-device Bearer + Cookie session architecture banaya gaya.
- **Database & Backend Modules (`16–19 Dec 2026`):** `24` Mongoose models aur `15` API modules banaye gaye — auth (register/login/OTP), products + size/material variants, categories, wishlist, cart with inventory reservation, orders, coupons, reviews, addresses, digital downloads, notifications, audit logs, aur public storefront APIs.
- **Live 7-Day Auctions (`17–19 Dec 2026`):** Published canvas products se auction lots create karna, live bid increments, Socket.IO real-time updates, 2-minute anti-sniping timer extension, aur winner checkout settlement workflow build kiya gaya.
- **Storefront & Admin Portal (`17–19 Dec 2026`):** Story Art Ivory/Terracotta/Sage/Warm Brown design theme ke saath customer pages (`/shop`, `/collections`, `/product/[slug]`, `/cart`, `/checkout`, `/account/*`, `/track-order`) aur Admin Portal (`/admin/dashboard`, `products`, `orders`, `customers`, `categories`, `coupons`, `inventory`, `shipping`, `payments`, `reviews`, `homepage`, `reports`, `settings`) launch kiye gaye.
- **WhatsApp & Reporting (`19 Dec 2026`, `90f55a3`):** Floating WhatsApp Art Concierge button aur Admin Reports email/export system add hua.

---

### Phase 2: Logistics Labels, Vercel SMTP Relay, Cloud Media & Live Payments (`21 Dec – 24 Dec 2026`)
- **Barcode & GST Invoice System (`21 Dec 2026`, `b9b3290`):** Custom Code 128 SVG barcode generation, `4×6` printable shipping labels, aur Tax Invoice PDF download integrate hua.
- **Vercel HTTPS SMTP Transport (`21 Dec 2026`, `20d4e9d`, `957add2`):** Render par outbound SMTP port blocks bypass karne ke liye Next.js route `POST /api/smtp-transport` banaya gaya taaki backend Render se Vercel HTTPS relay ke through reliably registration/forgot-password OTPs aur order emails bhej sake.
- **Media Upgrade & Storage Adapters (`22 Dec 2026`, `f8f2a41`, `45730a8`, `b35d2ad`):** Placeholder SVGs ki jagah real gallery canvas photography lagayi gayi, Google Cloud Storage bucket integration aur MongoDB Atlas media metering (`5MB` upload protection) add hui, aur branded `StoryArtLoader` (`SA` monogram) introduce hua.
- **Performance, Custom Domains & Razorpay Hardening (`23–24 Dec 2026`, `9463c59`, `d984d31`, `eff737e`, `03c381d`, `3d15d0b`):**
  - `https://www.storyart.studio` & `https://api.storyart.studio` domains + CORS normalization setup hua.
  - Client/backend micro-caching, MongoDB indexes, search debounce, aur `4GB–16GB` hardware-adaptive rendering add ki gayi.
  - Razorpay live UPI/card auto-capture hardening, cascading Indian State/City dropdowns, aur mandatory 6-digit PIN code validation checkout mein add hua.

---

### Phase 3: Unified Auth, Security Hardening, Bulk Importer & SEO Foundation (`25 Dec – 26 Dec 2026`)
- **Auth & Invoice Polishing (`25 Dec 2026`):** Email OTP verification streamlined, unified 3-row `/forgot-password` OTP flow, landing-first concierge routing, Admin Orders mein product thumbnail column, aur Tax Invoice PDF cleanup + self-healing `SafeImage` fallback add kiya gaya.
- **Mobile Studio Menu & Reports (`25 Dec 2026`, `42f9513`, `edc839f`):** Mobile Admin navigation ko grouped bottom-sheet `"Studio Menu"` mein redesign kiya gaya aur mobile Reports category tags ko symmetric `3×3` icon tile grid banaya gaya.
- **Full Security Audit (`26 Dec 2026`, `ea45d03`, `48e3f30`, `7f931c6`):** XSS sanitization, coupon/upload/query hardening, RBAC checks, prefetch redirect loop fix, aur sub-2-second login/registration transition optimize kiye gaye.
- **Bulk Catalog Import & 4-Up PDF/Word Export (`26 Dec 2026`, `a074571`, `0854ae2`, `118e3d1`, `6c6cc56`, `8909041`):**
  - `BulkImportModal`: Up to `100` photos ya multi-photo PDF catalogs se direct auto-extraction aur progressive 2-step batch product import (Canvas & Roller Blinds).
  - `ExportProductsModal`: 4-per-page print-ready `.pdf` aur editable `.docx` Word catalog export + Admin Products 25-per-page pagination.
  - Initial `storyart.studio` structured JSON-LD data, alt text, aur sitemap foundation (`644bfc9`).

---

### Phase 4: Immersive 3D Living Room & Luxury Art Gallery Transformation (`28 Dec – 29 Dec 2026`)
Yahan poori homepage ko static landing page se ek cinematic **3D Showroom Experience** mein convert kiya gaya (`22` modules inside `frontend/src/components/gallery3d/`):

1. **3D Living Room Hall (`RoomEnvironment.tsx`, `SofaModel.tsx`, `LivingRoomScene.tsx`):** Cream/off-white central wall, architectural recessed warm ceiling lighting, wooden flooring, L-shaped cream sectional sofa + beige cushions, round fluted wooden coffee table, beige area rug, left floor lamp, indoor decorative plants, right floor-to-ceiling sheer curtain windows, aur natural sunlight/shadows.
2. **Physical Gallery-Wrapped Canvas (`CanvasFrame3D.tsx`, `LivingRoomCanvasMount.tsx`):** Unframed 3D stretcher depth wale canvases jo exact original aspect ratio maintain karte hain — frame borders remove karke pure canvas-wrap edges lagaye gaye.
3. **One-Canvas-Per-Scroll Showcase (`CanvasProductShowcase.tsx`, `ProductInfoPanel.tsx`, `ScrollAnimationController.tsx`):** Real MongoDB products se dynamically name, INR selling price (`₹`), original price, dimensions, `View Product` aur `Add to Cart` actions deterministic 1-scroll-1-canvas stepping + reverse scroll ke saath sync hue.
4. **Luxury 3D Art Gallery Walkthrough (`ArtGalleryScene.tsx`, `FinalGalleryScene.tsx`, `LuxuryFlowerPot.tsx`, `scrollProgressMath.ts`):**
   - Living room ke baad cinematic camera transition **Luxury Art Gallery Hall** mein le jaata hai — jahan user ko pehle poori gallery samne se dikhti hai (**red carpet runner**, gold ceiling accents, illuminated ceiling spotlights, dono sides par sofa sets aur real flower pots).
   - **Continuous U-Loop Camera Flow:** Left Wall bays -> Back Centerpiece widened hero canvas (`6th` artwork hero placement) -> Right Wall wapas front Hall ki taraf, aakhri mein `"Art That Defines Your Space"` finale ke saath.
   - **Clean Showroom HUD:** Gallery showroom mein enter hote hi top Navbar aur WhatsApp floating button automatically hide ho jaate hain taaki sirf artwork, price aur clean controls dikhein.
   - **PWA Manifest (`ad9009d`):** Web App Manifest add hua.

---

### Phase 5: Real Dynamic Admin Data, Gallery Wall CMS & Mobile App UI (`30 Dec – 31 Dec 2026`)
- **Zero Static Demo Data (`30 Dec 2026`, `88cd759`):** Admin side ke customers, orders, payments aur dashboard overview mein bache static sample/mock records reset/remove kiye gaye taaki sabhi KPIs aur tables 100% live MongoDB data se update hon.
- **Official Studio Address Integration (`30 Dec 2026`, `e622727`):** `Office No. 11–14, 6th Floor, Aatman Madhuram Arcade-2, Dindoli, Surat, Gujarat 394210` website footer, contact/policies aur invoice records mein add kiya gaya.
- **Single Main Branch Workflow (`30 Dec 2026`, `2816f9e`):** Staging/develop branch experiment hata kar wapas clean single `main` deployment workflow set kiya gaya.
- **Admin → 3D Luxury Gallery Manager (`30 Dec 2026`, `a6d9534`):** `/admin/gallery` page banaya gaya jahan `Gallery Wall` bays par lagi har current photo simple card grid mein dikhti hai aur Admin **Replace Photo** se apne device se koi bhi image upload karke permanently database mein update kar sakta hai (unnecessary reload/reset buttons remove karke clean UX rakha gaya).
- **Native Mobile App Experience (`31 Dec 2026`):**
  - Storefront ke mobile drawer ko Admin ke grouped bottom-sheet `"Studio Menu"` jaisa redesign kiya gaya, navbar mein direct Admin link add hua aur footer ka duplicate Admin button hataya gaya.
  - Redundant mobile header buttons aur unnecessary taglines (`"Canvas Art / For Your Home"`, `"Insured Pan-India Delivery · Secure Razorpay Payments"`, `"Every Frame Tells a Story"` defaults) hataye gaye.
- **Auth Race Fixes & Separated Audit Logs (`31 Dec 2026`, `688bd9b`):**
  - `Immutable Admin Audit Logs` ko Settings se nikal kar sidebar mein `Reports & Export` ke niche dedicated `/admin/audit-logs` route banaya gaya.
  - `StoryArtLoader` ka Next.js fixed-position scroll warning aur `/admin/dashboard` ke duplicate `401 Unauthorized` refresh race conditions fix kiye gaye (`hasUsableSession()`, `authMutationEpoch`, proactive JWT refresh).

---

### Phase 6: Google Search Readiness, Server Resilience & Mobile Polish (`01 Jan 2027`)
- **Google Search `SA` Favicon Visibility:** `<head>` mein explicit static `<link rel="icon">` / `48×48`, `96×96`, `192×192`, `/favicon.ico`, `/apple-icon.png` declarations aur `next.config.ts` `htmlLimitedBots` add kiya taaki `Googlebot` aur `Googlebot-Image` ko direct `HTTP 200` aur logo icons milein (generic globe symbol fix).
- **SMTP Transport Diagnostics & Render Cold-Start Resilience:** Registration OTP error diagnostics improve hue aur frontend API client mein automatic wake-up retries (`WAKEUP_RETRY_DELAYS_MS = [1500, 3000, 5000]`) + `wakingServer` indicator add hua jab Render backend sleep se wake ho raha ho.
- **Full Production SEO & Route Audit:**
  - Root canonical leak fix kiya aur `/shop`, `/collections`, `/auction`, `/about`, `/faq`, `/contact`, `/policies/[slug]` ko unique titles, descriptions aur per-page canonicals diye.
  - `policies/[slug]` par `dynamicParams = false` + `404`, `product/[slug]` par `notFound()` + `noindex` soft-404 guard, `/customize` par `308 -> /shop`, aur `middleware.ts` se unknown URLs ko `/login` redirect karne wala catch-all bug fix kiya.
  - `sitemap.ts` ko full paginated product catalog (`105` products + live auctions) ke saath upgrade kiya.
  - Private routes par `X-Robots-Tag: noindex, nofollow` aur favicon assets par long-lived `Cache-Control` add kiya.
  - Backend `GET /settings` par `.select('key value group -_id')` projection aur `POST /newsletter` par IP rate-limiter + 24h email deduplication lagaya.
- **Mobile Button Proportions Refinement:** Admin aur Account ke sabhi oversized full-width stacked action buttons (`Export`, `Bulk Import`, `+ Add Product`, `Orders` actions, `Auctions`, `Homepage CMS`, `Reports`, `Categories`, `Coupons`, `Inventory`, `Shipping`, `Customers`, `Reviews`, `BulkImportModal`, `Account Orders`, aur shared `Button` mobile heights) compact inline/wrapping proportions (`32px–36px`) mein polish kiye gaye.

---

## 4. Architecture Inventory

### A. Backend (`c:\StoryArt\backend\src`)
- **Models (`24`):** `Address`, `Auction`, `AuditLog`, `Bid`, `Cart`, `Category`, `Coupon`, `CouponRedemption`, `DigitalAsset`, `DownloadGrant`, `Engagement`, `HomepageSection`, `InventoryLog`, `MediaAsset`, `Notification`, `Order`, `Payment`, `Product`, `RegistrationOtp`, `Review`, `Setting`, `Shipment`, `User`, `Wishlist`.
- **Modules (`15`):** `addresses`, `admin`, `auctions`, `auth`, `cart`, `categories`, `downloads`, `notifications`, `orders`, `payments`, `products`, `public`, `reviews`, `uploads`, `wishlist`.

### B. Frontend (`c:\StoryArt\frontend\src`)
- **Storefront Routes (`(store)/`):** `/` (`landing`), `/shop`, `/collections`, `/product/[slug]`, `/auction`, `/auction/[id]`, `/about`, `/faq`, `/contact`, `/track-order`, `/orders/[id]/track`, `/policies/[slug]`, `/cart`, `/checkout`, `/customize` (`308 -> /shop`).
- **Auth Routes (`(auth)/`):** `/login`, `/register`, `/forgot-password`, `/reset-password`.
- **Collector Account Routes (`/account/*`):** `/account/profile`, `/account/orders`, `/account/orders/[id]`, `/account/addresses`, `/account/wishlist`, `/account/downloads`, `/account/my-auctions`.
- **Admin Studio Routes (`/admin/*`):** `/admin/login`, `/admin/dashboard`, `/admin/products`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/payments`, `/admin/shipping`, `/admin/customers`, `/admin/auctions`, `/admin/coupons`, `/admin/reviews`, `/admin/gallery`, `/admin/homepage`, `/admin/reports`, `/admin/audit-logs`, `/admin/settings`.
- **3D Engine (`components/gallery3d/`):** `GalleryWorldCanvas`, `ScrollAnimationController`, `LivingRoomShowcase`, `LivingRoomScene`, `LivingRoomCanvasMount`, `RoomEnvironment`, `SofaModel`, `LuxuryFlowerPot`, `CanvasFrame3D`, `FramedCanvas3D`, `CanvasProductShowcase`, `ArtGalleryScene`, `FinalGalleryScene`, `ProductInfoPanel`, `GalleryOverlayHud`, `GalleryFallbackShowcase`, `proceduralTextures`, `useArtworkTexture`, `artworkCrops`, `scrollProgressMath`, `showcaseCatalog`, `types`.

---

## 5. Latest Verified Production Test Baseline (`01 Jan 2027`)

- **Backend (`c:\StoryArt\backend`):** `tsc --noEmit`, `npm run build`, aur `npm test` — **10 test files / 58 tests passed**.
- **Frontend Static & Unit Checks (`c:\StoryArt\frontend`):** `tsc --noEmit` (`0` errors), `eslint .` (`0` errors), `vitest run` — **6 test files / 43 tests passed**.
- **Frontend Production Build (`.env.local`):** `npm run build` — **52/52 routes compiled cleanly**.
- **Chrome Headless Audits Verified:**
  - Googlebot & Favicon delivery (`200 OK` on `/`, `/favicon.ico`, PNG icons, `robots.txt`, `sitemap.xml`).
  - SEO route titles & canonical verification (`8/8` unique public route metadata + proper `404` / `noindex`).
  - 22 routes × 7 viewports (`320px` to `3440px`) clip/overlap audit — zero issues, zero console/page errors.
  - Admin mobile action buttons & toolbar layout audit across `375×812` and `320×568` — zero horizontal overflow, compact buttons verified visually via screenshot.

---

## 6. Deployment Notes

1. `main` branch par changes push karte hi **Vercel** (frontend) aur **Render** (backend) dono production deployments trigger karte hain.
2. Live deployment ke baad **Google Search Console** mein `https://www.storyart.studio/` aur `https://www.storyart.studio/sitemap.xml` ko re-index karwana ensure karta hai ki Google search results mein `SA` favicon, fresh titles, canonicals, aur poora catalog jaldi update ho jaaye.
