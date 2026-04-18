# WhatsApp Commerce Platform — Design Spec
**Date:** 2026-04-18  
**Market:** Bénin (Cotonou first), francophone West Africa  
**Currency:** XOF (FCFA)  
**Language:** French  

---

## 1. Project Vision

A platform that turns any vendor's WhatsApp presence into a shareable, SEO-indexed storefront. Vendors connect their WhatsApp number once — their catalog is imported automatically — and clients can browse, discover, and order with mobile money payment, all without leaving the web.

**MVP non-negotiables:**
1. Vendor storefront page — beautiful, shareable, SEO-optimized
2. WhatsApp Business catalog sync — products imported automatically on connect

---

## 2. Monorepo Structure

**Approach:** Turborepo monorepo with shared TypeScript types between frontend and backend.

```
/
├── apps/
│   ├── web/          # Next.js 15 (App Router) — storefront + vendor dashboard
│   └── api/          # NestJS + Fastify — REST API + WebSockets
├── packages/
│   ├── types/        # Shared TypeScript types (Vendor, Product, Order, Payment...)
│   ├── db/           # Prisma schema + generated client
│   └── config/       # Shared env validation (zod)
├── docker-compose.yml
└── turbo.json
```

**Docker Compose services:** PostgreSQL, Redis, Meilisearch, Evolution API, NestJS API, Next.js web.

---

## 3. Data Model

```sql
vendors
  id, slug, name, phone, whatsapp_session_id, photo_url,
  category_id, quartier, arrondissement,
  is_live (bool), clerk_user_id, created_at

products
  id, vendor_id, name, description, price (int FCFA),
  images (text[]), stock_status (available|out_of_stock),
  source (wa_catalog|manual), meilisearch_id, created_at

categories
  id, name_fr, slug

orders
  id, vendor_id, client_id (nullable), client_name, client_phone,
  status (pending|confirmed|paid|delivered|cancelled),
  total (int FCFA), whatsapp_notified_at, created_at

order_items
  id, order_id, product_id, quantity, unit_price

clients
  id, phone, name, clerk_user_id (nullable), quartier, created_at

payments
  id, order_id, provider (mtn|moov), provider_ref,
  status (initiated|success|failed), amount (int FCFA),
  webhook_received_at, created_at
```

**Key decisions:**
- Prices as integers — FCFA has no decimal places
- `products.source` tracks whether a product came from WA catalog sync or manual entry
- `clients.clerk_user_id` is nullable — guest checkout supported at MVP
- `vendor.slug` drives storefront URL: `/boutique/[slug]`

---

## 4. WhatsApp Catalog Sync

**Evolution API** runs as a self-hosted Docker container. Each vendor gets their own WA session instance.

**Onboarding flow:**
1. Vendor clicks "Connecter WhatsApp" in dashboard
2. API creates Evolution API instance for their phone number
3. Frontend polls for QR code → vendor scans once
4. Evolution API fires `connection.update` webhook → API marks session active
5. BullMQ job `sync-wa-catalog` queued immediately
6. Job calls Evolution API `/catalog` → fetches all products
7. Per product: download image → upload Cloudinary → create `products` row (`source: wa_catalog`) → index Meilisearch
8. Storefront goes live automatically when vendor has: name + photo + ≥1 product

**Ongoing sync:** BullMQ cron every 6 hours per active vendor. Manual re-sync available from dashboard.

**Individual vs Business WA:** Evolution API `/catalog` endpoint only works for WhatsApp Business accounts. For vendors with personal WhatsApp, the platform falls back to manual product entry — dashboard prompts them to add products manually after connecting.

**Session health:** BullMQ repeatable job checks session every 30 min. If session drops, vendor receives a WhatsApp message asking them to reconnect.

**Progressive profile completion:** Vendor goes live with B-tier profile (name + photo + ≥1 product). Dashboard then prompts to complete C-tier: category, quartier/arrondissement, description, ≥3 products.

---

## 5. Vendor Storefront

**URL:** `/boutique/[slug]` — server-rendered via Next.js `generateStaticParams`, ISR revalidation every 5 minutes.

**Page structure:**
- **Hero:** vendor photo, name, category badge, quartier, WhatsApp direct link button
- **Product grid:** filterable by subcategory, sorted by newest. Card: image, name, FCFA price, "Commander" CTA
- **About:** vendor description, active hours (optional C-tier field)
- **Sticky mobile CTA:** "Commander sur WhatsApp" — direct WA fallback always visible

**Order flow (from storefront):**
1. Client clicks "Commander" → drawer opens (no navigation)
2. Client enters name + phone number
3. Selects MTN Money or Moov Money
4. API creates `order` + `order_items` → initiates mobile money push payment
5. Payment success webhook → order status: `paid` → BullMQ job sends WhatsApp message to vendor with full order details
6. Client sees confirmation screen with order reference number

**SEO:** `<title>`, `<meta description>`, OpenGraph image per storefront so WhatsApp link previews render the vendor's photo and name.

---

## 6. Search & Discovery

**Meilisearch index `products`:**
- Searchable attributes: `name`, `description`, `vendor_name`, `tags`
- Filterable: `category_slug`, `vendor_quartier`, `price` (range)
- Sortable: `created_at`, `price`
- Typo tolerance: enabled (essential for informal French + local product names)

**Homepage:** Category grid (Alimentation, Textile, Électronique, Beauté, Services, Artisanat...).

**Location scoping:**
- First visit: modal asks client to select their quartier (Akpakpa, Cadjehoun, Fidjrossè, Dantokpa, etc.)
- Stored in `localStorage` + cookie for SSR
- Search defaults to local quartier, expandable to full Cotonou or national
- Geolocation API used as auto-detect fallback

**Browse flow:** `/` → category grid → `/categorie/[slug]` (server-rendered, location-scoped) → product page → order drawer.

---

## 7. Auth

**Clerk** handles all authentication.

- **Vendors:** email/password + email OTP. Next.js middleware protects `/dashboard/*`. JWT verified in NestJS via Clerk public key.
- **Clients:** phone OTP only. Guest checkout available (name + phone, no account required) for MVP.

---

## 8. Real-time

**Socket.io** on NestJS:
- Vendor dashboard: live order notifications (new order → bell + order appears instantly)
- Vendor online indicator on storefront: green dot based on dashboard last-seen ping every 60s

---

## 9. Payments

**Providers for Bénin:** FedaPay (primary — aggregates MTN Money and Moov Money under one API, built for francophone West Africa). Direct MTN/Moov APIs used only if FedaPay integration fails or is unavailable.

**Flow:**
1. Client selects provider → API initiates push payment request to client's phone
2. Client approves on phone
3. Provider fires success/failure webhook to API
4. API verifies webhook signature → updates `payments` + `orders` tables
5. On success: vendor WhatsApp notification dispatched via BullMQ

---

## 10. Infrastructure

**Hetzner CX21** (€4.15/mo, 4GB RAM) — sufficient for early traction.

```yaml
# docker-compose.yml services
postgres, redis, meilisearch, evolution-api, api, web
```

- **Cloudflare:** SSL termination, CDN for static assets, DDoS protection
- **Cloudinary:** all media (vendor photos, product images, WA catalog images)
- **CI/CD:** GitHub Actions → push to `main` → Docker build → SSH deploy → `docker compose up -d`
- **Backups:** daily `pg_dump` to Cloudflare R2

**Redis roles:** (1) BullMQ job queue transport, (2) vendor storefront cache (TTL 5 min), (3) JWT refresh token store.

---

## 11. Multi-Agent Development Architecture

Each agent is scoped to one domain. Model assigned by task complexity. **No agent bypasses hooks or force-pushes.**

| Agent | Role | Model |
|-------|------|-------|
| **arch-agent** | Architecture decisions, spec reviews, data model changes | Opus |
| **whatsapp-agent** | Evolution API integration, catalog sync, session management | Sonnet |
| **frontend-agent** | Next.js pages, components, Tailwind/shadcn UI | Sonnet |
| **api-agent** | NestJS modules, REST endpoints, guards, DTOs | Sonnet |
| **data-agent** | Prisma schema, migrations, query optimization | Sonnet |
| **payment-agent** | MTN/Moov/FedaPay API integration, webhook handling, reconciliation | Sonnet |
| **search-agent** | Meilisearch indexing, sync jobs, BullMQ workers | Haiku |
| **media-agent** | Cloudinary upload pipeline, image optimization, WA image extraction | Haiku |
| **infra-agent** | Docker Compose, CI/CD, Nginx config, deployment scripts | Haiku |
| **test-agent** | Unit + integration tests across all modules | Haiku |
| **seed-agent** | Realistic Beninese test data (vendors, products, quartiers, orders) | Haiku |
| **monitoring-agent** | Sentry setup, uptime checks, log aggregation, alerts | Haiku |
| **review-agent** | Code review before any merge, security audit | Opus |
| **commit-agent** | Commit, push, open PR — only after `review-agent` outputs `APPROVED` | Haiku |
| **github-agent** | Issues, milestones, labels, tags, releases, project board | Haiku |

**Coordination rules:**
- `arch-agent` (Opus) owns the spec and implementation plan
- All agents receive scoped tasks from the plan
- `review-agent` (Opus) is the mandatory gate before any feature is marked done
- `commit-agent` only runs when `review-agent` explicitly outputs `APPROVED`
- `github-agent` runs after `commit-agent` completes a milestone, or on demand from `arch-agent`

---

## 12. MVP Phasing

| Milestone | Features | Tag |
|-----------|----------|-----|
| v0.1 | Monorepo setup, DB schema, Clerk auth, vendor dashboard shell | `v0.1.0` |
| v0.2 | WhatsApp connect + catalog sync + storefront page | `v0.2.0` |
| v0.3 | Search, category browsing, location scoping | `v0.3.0` |
| v0.4 | Order flow + FedaPay/MTN/Moov payment + vendor WA notification | `v0.4.0` |
| v0.5 | Real-time (Socket.io), monitoring, seed data, prod deploy | `v0.5.0` |
