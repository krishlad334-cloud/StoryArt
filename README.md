# STORY ART — Every Frame Tells a Story

A full-stack E-commerce and canvas auction platform built with **Next.js (App Router + TypeScript)**, **Node.js + Express.js (TypeScript)**, **MongoDB Atlas + Mongoose**, **Socket.IO**, **BullMQ + Redis**, **Razorpay**, **Shiprocket**, and **Cloudinary**.

---

## 1. Monorepo Architecture

```text
STORY-ART/
├── frontend/          # Next.js 15 App Router + TypeScript + Tailwind CSS + Framer Motion + GSAP
├── backend/           # Express.js + TypeScript + Mongoose + Socket.IO + BullMQ REST API
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── api-documentation.md
├── package.json       # Workspace orchestration scripts
└── README.md
```

---

## 2. Official Brand Palette & Design Tokens

| Role | Name | Hex |
|---|---|---|
| Main Background | Warm Ivory | `#F8F4EC` |
| Primary Accent | Soft Terracotta | `#D8A878` |
| Secondary Accent / Success | Sage Green | `#A8B5A0` |
| Cards & Secondary Sections | Champagne Beige | `#E8D8C5` |
| Typography & Primary CTA | Warm Brown | `#675548` |
| Elevated Surfaces & Product Cards | Pure White | `#FFFFFF` |

Typography: **Cormorant Garamond** (editorial headings) paired with **Manrope** (UI, commerce & admin).

---

## 3. Prerequisites

- **Node.js** v20+ (tested on v24.x) & **npm** v10+
- **MongoDB Atlas** cluster URI (or local MongoDB Community Server)
- **Redis** instance (optional locally — the backend automatically activates an in-process queue fallback when Redis is unavailable, and connects to BullMQ when `REDIS_URL` is configured)

---

## 4. Environment Configuration

Copy the `.env.example` templates before starting:

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env.local
```

### Third-Party Services Setup
1. **MongoDB Atlas**: Create a free/dedicated M0+ cluster, allowlist only your backend server's outbound IP (or use private networking), and set `MONGODB_URI` in `backend/.env`. Avoid opening database access to `0.0.0.0/0`.
2. **Cloudinary**: Create an API key/secret in Cloudinary Console and set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. (When unset in local development, image uploads store safely under `backend/uploads/`.)
3. **Razorpay (India)**: Obtain Test/Live keys and a webhook secret from Razorpay Dashboard. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` only in the backend environment. Configure `payment.captured`, `payment.failed`, and `order.paid` events to `https://<your-backend>/api/v1/payments/webhook`. Razorpay Checkout offers the payment methods enabled for your merchant account; UPI (including GPay) availability depends on Razorpay account and device eligibility.
4. **Shiprocket**: Configure `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`, `SHIPROCKET_PICKUP_LOCATION` for automated pan-India courier creation & tracking webhooks (`POST /api/v1/webhooks/shiprocket`). Manual courier/AWB tracking updates remain available in Admin Shipping when unconfigured.
5. **Email Provider**: Configure either `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` or `EMAIL_PROVIDER=smtp` + `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
6. **Redis**: Set `REDIS_URL` (e.g., Upstash or Render Redis) for distributed BullMQ scheduled auction & reservation expiration workers.

---

## 5. Development & Database Initialization

Install dependencies:
```bash
npm --prefix backend install
npm --prefix frontend install
```

For local development and tests only, seed demo categories, artwork, digital masters, auctions, coupons, homepage sections, and demo accounts:
```bash
npm run seed
```

Create or reset a Super Admin account explicitly:
```bash
npm --prefix backend run create-admin
```
Set `ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` in the environment before running the command. The password must be 8–128 characters; it is hashed before storage, and existing refresh sessions are revoked.

Admins can sign in with their username or email address. Collector accounts continue to use email.

### Canvas Auctions
In Admin → Canvas Auctions, select a published physical canvas product to create a lot. The auction uses the product's catalog image gallery and links back to the product; set the opening bid, optional reserve, minimum increment, start time, and duration (1–30 days). The end time is calculated from the start time and duration, and live or scheduled lots appear on the storefront homepage and auction pages.

### Local Demo Accounts (from `npm run seed` — never use in production)
- **Super Admin**: `admin@storyart.gallery` / `StoryArtAdmin!2026`
- **Product Manager**: `curator@storyart.gallery` / `StoryArtAdmin!2026`
- **Collector 1**: `collector@storyart.gallery` / `Collector!2026`
- **Collector 2**: `ananya@storyart.gallery` / `Collector!2026`

Start development servers (single command from root, or two separate terminals):
```bash
# Start both backend & frontend together
npm run dev

# Or run separately:
npm run dev:backend
npm run dev:frontend
```
- Use `npm run dev:local` instead to point the backend at local MongoDB without changing `backend/.env`.
- Set `LOCAL_MONGODB_URI` to override the default local MongoDB URI.
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api/v1/health`

### Open the local site on another device
For a phone or another computer on the same Wi-Fi, find the development computer's IPv4 address with `ipconfig` on Windows. Start the frontend so it accepts LAN connections:
```bash
npm --prefix frontend run dev -- --hostname 0.0.0.0
```
Then open `http://<computer-ip>:3000` on the other device. The development frontend automatically directs localhost API and Socket.IO settings to the hostname used to open the site. The backend allows private-network origins during development; production CORS remains restricted to `CORS_ORIGINS`.

If the site or API cannot be reached, allow inbound TCP ports `3000` and `5000` through the development computer's firewall and make sure both devices are on the same non-guest network. Verify the backend first at `http://<computer-ip>:5000/api/v1/health`. Keep the development frontend and backend on the same computer unless you explicitly set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BACKEND_ORIGIN`, and `NEXT_PUBLIC_SOCKET_URL` to the backend host.

---

## 6. Production Build Commands

```bash
npm run build:backend
npm run build:frontend
```

---

## 7. Testing & Quality Assurance

Run backend TypeScript verification & Vitest + Supertest integration suite (uses `mongodb-memory-server`):
```bash
npm run typecheck:backend
npm run test:backend
```

Run frontend TypeScript check & Vitest unit tests:
```bash
npm run typecheck:frontend
npm run test:frontend
```

Run Playwright E2E & responsive checks (320px–1920px):
```bash
npm --prefix frontend run test:e2e
```

The COD checkout E2E test creates an order and is skipped by default. Set
`E2E_ALLOW_ORDER_MUTATIONS=true` only when the backend points to an isolated test database.
Set `E2E_ADMIN_LOGIN_ID` and `E2E_ADMIN_PASSWORD` for the admin browser test account.

---

## 8. Deployment Guide

### Backend on Render
1. Create a new **Web Service** on Render pointing to the `backend` root directory.
2. Build Command: `npm install && npm run build`
3. Start Command: `npm start`
4. Add all environment variables from `backend/.env.example` (set `NODE_ENV=production`, `CORS_ORIGINS=https://your-vercel-domain.vercel.app`, `FRONTEND_URL=https://your-vercel-domain.vercel.app`, `APP_URL=https://your-render-service.onrender.com`).

### Frontend on Vercel
1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Build Command: `npm run build`
3. Set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_BACKEND_ORIGIN`, and `NEXT_PUBLIC_SITE_URL`. Keep all Razorpay credentials in the backend environment; the checkout key ID is returned by the backend.
# StoryArt
