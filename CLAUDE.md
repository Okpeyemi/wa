# WA Commerce Platform — Claude Code Guide

WhatsApp commerce platform for Bénin (West Africa). Turborepo monorepo with Next.js 15, NestJS + Fastify, Prisma/PostgreSQL, Evolution API, Meilisearch, Redis/BullMQ, FedaPay payments.

## Project Structure

```
apps/web        Next.js 15 App Router — storefront + vendor dashboard
apps/api        NestJS + Fastify — REST API + WebSockets
packages/types  Shared TypeScript types (Vendor, Product, Order, Payment)
packages/db     Prisma schema + generated client
packages/config Zod-validated env schemas
```

## Dev Setup

```bash
# Start infrastructure
docker compose up -d postgres redis meilisearch

# Install dependencies
pnpm install

# Run migrations
cd packages/db && pnpm db:migrate

# Seed categories
pnpm db:seed

# Dev servers
pnpm dev   # runs both apps/web (port 3002) and apps/api (port 3001)
```

Environment: copy `.env.example` to `.env` and fill in Clerk, Cloudinary, Meilisearch, Evolution API keys.

PostgreSQL runs on port **5433** (not 5432 — conflict avoidance).

## Agent Roster

This project uses specialized agents. Invoke them by name via the Agent tool or `@agent-name`.

| Agent | Model | Role |
|-------|-------|------|
| `arch-agent` | Opus | Architecture decisions, spec reviews, data model changes |
| `whatsapp-agent` | Sonnet | Evolution API integration, catalog sync, session management |
| `frontend-agent` | Sonnet | Next.js pages, components, Tailwind/shadcn UI |
| `api-agent` | Sonnet | NestJS modules, REST endpoints, guards, DTOs |
| `data-agent` | Sonnet | Prisma schema, migrations, query optimization |
| `payment-agent` | Sonnet | FedaPay/MTN/Moov integration, webhook handling |
| `search-agent` | Haiku | Meilisearch indexing, BullMQ sync jobs |
| `media-agent` | Haiku | Cloudinary pipeline, image optimization |
| `infra-agent` | Haiku | Docker Compose, CI/CD, Nginx, deployment |
| `test-agent` | Haiku | Unit + integration tests across all modules |
| `seed-agent` | Haiku | Realistic Beninese test data generation |
| `monitoring-agent` | Haiku | Sentry, uptime checks, log aggregation |
| `review-agent` | Opus | Code review gate — must output `APPROVED` before commit |
| `commit-agent` | Haiku | Git commit + push + PR — only after `review-agent` outputs `APPROVED` |
| `github-agent` | Haiku | Issues, milestones, labels, tags, releases, project board |

## Coordination Rules

1. `arch-agent` owns the spec and plan — consult it for architectural decisions
2. `review-agent` is the mandatory gate before any feature is marked done
3. `commit-agent` only runs after `review-agent` explicitly outputs `APPROVED`
4. `github-agent` runs after a milestone is complete or when a new phase starts

## Key Conventions

- Prices always as integers (FCFA — no decimal places)
- French UI, XOF currency, Bénin-first market
- All vendor storefronts at `/boutique/[slug]` with ISR (revalidate: 300s)
- Guest checkout supported — `orders.client_id` is nullable
- WhatsApp Business catalog sync via Evolution API; personal WA falls back to manual entry
- Test command: `pnpm test` in `apps/api`

## Milestones

| Tag | Scope |
|-----|-------|
| v0.1.0 | Foundation (monorepo, DB, auth, dashboard shell) ✅ |
| v0.2.0 | WhatsApp connect + catalog sync + vendor storefront |
| v0.3.0 | Search + category browsing + location scoping |
| v0.4.0 | Order flow + FedaPay/MTN/Moov payments + WA notification |
| v0.5.0 | Real-time, monitoring, seed data, prod deploy |
