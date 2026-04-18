# v0.1 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bootstrap the Turborepo monorepo with shared packages, PostgreSQL schema, Clerk auth, NestJS API skeleton, and a protected vendor dashboard shell in Next.js.

**Architecture:** Turborepo monorepo with `apps/web` (Next.js 15) and `apps/api` (NestJS + Fastify), sharing types and Prisma client from `packages/`. All services run via Docker Compose locally.

**Tech Stack:** Node.js 20, pnpm 9, Turborepo, Next.js 15, NestJS 10 + Fastify, Prisma 5, PostgreSQL 16, Redis 7, Clerk, TypeScript 5, Zod, Docker Compose.

---

## File Map

```
/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── layout.tsx                  # Root layout with ClerkProvider
│   │   │   ├── page.tsx                    # Homepage placeholder
│   │   │   ├── dashboard/
│   │   │   │   ├── layout.tsx              # Protected layout (Clerk middleware)
│   │   │   │   └── page.tsx                # Vendor dashboard shell
│   │   │   └── sign-in/[[...sign-in]]/
│   │   │       └── page.tsx                # Clerk sign-in page
│   │   ├── middleware.ts                   # Clerk auth middleware
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   └── package.json
│   └── api/
│       ├── src/
│       │   ├── main.ts                     # Fastify bootstrap
│       │   ├── app.module.ts               # Root module
│       │   ├── vendor/
│       │   │   ├── vendor.module.ts
│       │   │   ├── vendor.controller.ts
│       │   │   ├── vendor.service.ts
│       │   │   └── vendor.controller.spec.ts
│       │   └── auth/
│       │       ├── auth.module.ts
│       │       ├── clerk.guard.ts          # JWT guard using Clerk public key
│       │       └── clerk.guard.spec.ts
│       ├── test/
│       │   └── app.e2e-spec.ts
│       └── package.json
├── packages/
│   ├── types/
│   │   ├── src/
│   │   │   ├── vendor.ts
│   │   │   ├── product.ts
│   │   │   ├── order.ts
│   │   │   ├── payment.ts
│   │   │   └── index.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   ├── db/
│   │   ├── prisma/
│   │   │   └── schema.prisma               # Full schema for all tables
│   │   ├── src/
│   │   │   └── index.ts                    # PrismaClient singleton export
│   │   ├── tsconfig.json
│   │   └── package.json
│   └── config/
│       ├── src/
│       │   ├── api.config.ts               # Zod-validated API env schema
│       │   └── web.config.ts               # Zod-validated web env schema
│       ├── tsconfig.json
│       └── package.json
├── docker-compose.yml
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
└── tsconfig.base.json
```

---

## Task 1: Monorepo Scaffold

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `tsconfig.base.json`
- Create: `.gitignore`
- Create: `.env.example`

- [ ] **Step 1: Install pnpm and create root package.json**

```bash
npm install -g pnpm@9
mkdir -p /home/darellchooks/Bureau/claude
cd /home/darellchooks/Bureau/claude
```

```json
// package.json
{
  "name": "wa-commerce-platform",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "test": "turbo test",
    "lint": "turbo lint"
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create pnpm-workspace.yaml**

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 3: Create turbo.json**

```json
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "test": {
      "dependsOn": ["^build"]
    },
    "lint": {}
  }
}
```

- [ ] **Step 4: Create tsconfig.base.json**

```json
// tsconfig.base.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 5: Create .gitignore**

```
node_modules/
.next/
dist/
.env
.env.local
*.log
.turbo/
```

- [ ] **Step 6: Create .env.example**

```bash
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/wa_commerce

# Redis
REDIS_URL=redis://localhost:6379

# Clerk
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_JWT_ISSUER=https://clerk.your-domain.com

# Cloudinary
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Meilisearch
MEILI_HOST=http://localhost:7700
MEILI_MASTER_KEY=

# Evolution API
EVOLUTION_API_URL=http://localhost:8080
EVOLUTION_API_KEY=
```

- [ ] **Step 7: Install root dependencies and init git**

```bash
pnpm install
git init
git add .
git commit -m "chore: init monorepo with Turborepo"
```

---

## Task 2: Docker Compose

**Files:**
- Create: `docker-compose.yml`

- [ ] **Step 1: Create docker-compose.yml**

```yaml
# docker-compose.yml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: wa_commerce
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  meilisearch:
    image: getmeili/meilisearch:v1.8
    ports:
      - "7700:7700"
    environment:
      MEILI_MASTER_KEY: masterkey_dev
      MEILI_ENV: development
    volumes:
      - meili_data:/meili_data

  evolution-api:
    image: atendai/evolution-api:latest
    ports:
      - "8080:8080"
    environment:
      SERVER_URL: http://localhost:8080
      AUTHENTICATION_API_KEY: evo_dev_key
      DATABASE_ENABLED: "true"
      DATABASE_CONNECTION_URI: postgresql://postgres:postgres@postgres:5432/evolution
      REDIS_ENABLED: "true"
      REDIS_URI: redis://redis:6379
    depends_on:
      - postgres
      - redis
    volumes:
      - evolution_data:/evolution/instances

volumes:
  postgres_data:
  redis_data:
  meili_data:
  evolution_data:
```

- [ ] **Step 2: Start services and verify**

```bash
docker compose up -d postgres redis meilisearch
docker compose ps
```

Expected: postgres, redis, meilisearch all show `running`.

- [ ] **Step 3: Commit**

```bash
git add docker-compose.yml
git commit -m "chore: add Docker Compose with postgres, redis, meilisearch, evolution-api"
```

---

## Task 3: packages/config — Environment Validation

**Files:**
- Create: `packages/config/package.json`
- Create: `packages/config/tsconfig.json`
- Create: `packages/config/src/api.config.ts`
- Create: `packages/config/src/web.config.ts`
- Create: `packages/config/src/index.ts`

- [ ] **Step 1: Create packages/config/package.json**

```json
{
  "name": "@wa-commerce/config",
  "version": "0.0.1",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch"
  },
  "dependencies": {
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create packages/config/tsconfig.json**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create packages/config/src/api.config.ts**

```typescript
// packages/config/src/api.config.ts
import { z } from 'zod';

const apiEnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  CLERK_SECRET_KEY: z.string().min(1),
  CLERK_JWT_ISSUER: z.string().url(),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  MEILI_HOST: z.string().url(),
  MEILI_MASTER_KEY: z.string().min(1),
  EVOLUTION_API_URL: z.string().url(),
  EVOLUTION_API_KEY: z.string().min(1),
  PORT: z.coerce.number().default(3001),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export function validateApiEnv(env: NodeJS.ProcessEnv): ApiEnv {
  const result = apiEnvSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid API environment variables:\n${result.error.toString()}`);
  }
  return result.data;
}
```

- [ ] **Step 4: Create packages/config/src/web.config.ts**

```typescript
// packages/config/src/web.config.ts
import { z } from 'zod';

const webEnvSchema = z.object({
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:3001'),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export function validateWebEnv(env: NodeJS.ProcessEnv): WebEnv {
  const result = webEnvSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid web environment variables:\n${result.error.toString()}`);
  }
  return result.data;
}
```

- [ ] **Step 5: Create packages/config/src/index.ts**

```typescript
// packages/config/src/index.ts
export * from './api.config';
export * from './web.config';
```

- [ ] **Step 6: Build and commit**

```bash
cd packages/config && pnpm install && pnpm build
```

Expected: `dist/` folder created with `.js` and `.d.ts` files.

```bash
cd ../..
git add packages/config
git commit -m "feat: add config package with zod env validation"
```

---

## Task 4: packages/types — Shared TypeScript Types

**Files:**
- Create: `packages/types/package.json`
- Create: `packages/types/tsconfig.json`
- Create: `packages/types/src/vendor.ts`
- Create: `packages/types/src/product.ts`
- Create: `packages/types/src/order.ts`
- Create: `packages/types/src/payment.ts`
- Create: `packages/types/src/index.ts`

- [ ] **Step 1: Create packages/types/package.json**

```json
{
  "name": "@wa-commerce/types",
  "version": "0.0.1",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch"
  },
  "devDependencies": {
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create packages/types/tsconfig.json**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create packages/types/src/vendor.ts**

```typescript
// packages/types/src/vendor.ts
export type VendorStatus = 'pending' | 'live' | 'suspended';

export interface Vendor {
  id: string;
  slug: string;
  name: string;
  phone: string;
  whatsappSessionId: string | null;
  photoUrl: string | null;
  categoryId: string | null;
  quartier: string | null;
  arrondissement: string | null;
  isLive: boolean;
  clerkUserId: string;
  createdAt: Date;
}

export interface CreateVendorDto {
  name: string;
  phone: string;
  clerkUserId: string;
}

export interface UpdateVendorDto {
  name?: string;
  photoUrl?: string;
  categoryId?: string;
  quartier?: string;
  arrondissement?: string;
}
```

- [ ] **Step 4: Create packages/types/src/product.ts**

```typescript
// packages/types/src/product.ts
export type ProductSource = 'wa_catalog' | 'manual';
export type StockStatus = 'available' | 'out_of_stock';

export interface Product {
  id: string;
  vendorId: string;
  name: string;
  description: string | null;
  price: number; // integer, FCFA
  images: string[];
  stockStatus: StockStatus;
  source: ProductSource;
  meilisearchId: string | null;
  createdAt: Date;
}

export interface CreateProductDto {
  vendorId: string;
  name: string;
  description?: string;
  price: number;
  images?: string[];
  source: ProductSource;
}
```

- [ ] **Step 5: Create packages/types/src/order.ts**

```typescript
// packages/types/src/order.ts
export type OrderStatus = 'pending' | 'confirmed' | 'paid' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  vendorId: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  status: OrderStatus;
  total: number; // integer, FCFA
  whatsappNotifiedAt: Date | null;
  createdAt: Date;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: number; // integer, FCFA
}

export interface CreateOrderDto {
  vendorId: string;
  clientId?: string;
  clientName: string;
  clientPhone: string;
  items: Array<{ productId: string; quantity: number }>;
}
```

- [ ] **Step 6: Create packages/types/src/payment.ts**

```typescript
// packages/types/src/payment.ts
export type PaymentProvider = 'mtn' | 'moov';
export type PaymentStatus = 'initiated' | 'success' | 'failed';

export interface Payment {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  providerRef: string | null;
  status: PaymentStatus;
  amount: number; // integer, FCFA
  webhookReceivedAt: Date | null;
  createdAt: Date;
}

export interface InitiatePaymentDto {
  orderId: string;
  provider: PaymentProvider;
  amount: number;
  clientPhone: string;
}
```

- [ ] **Step 7: Create packages/types/src/index.ts**

```typescript
// packages/types/src/index.ts
export * from './vendor';
export * from './product';
export * from './order';
export * from './payment';
```

- [ ] **Step 8: Build and commit**

```bash
cd packages/types && pnpm install && pnpm build
cd ../..
git add packages/types
git commit -m "feat: add shared TypeScript types package"
```

---

## Task 5: packages/db — Prisma Schema + Client

**Files:**
- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/prisma/schema.prisma`
- Create: `packages/db/src/index.ts`

- [ ] **Step 1: Create packages/db/package.json**

```json
{
  "name": "@wa-commerce/db",
  "version": "0.0.1",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:push": "prisma db push",
    "db:studio": "prisma studio"
  },
  "dependencies": {
    "@prisma/client": "^5.14.0"
  },
  "devDependencies": {
    "prisma": "^5.14.0",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create packages/db/tsconfig.json**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create packages/db/prisma/schema.prisma**

```prisma
// packages/db/prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Vendor {
  id                 String    @id @default(cuid())
  slug               String    @unique
  name               String
  phone              String    @unique
  whatsappSessionId  String?
  photoUrl           String?
  categoryId         String?
  quartier           String?
  arrondissement     String?
  isLive             Boolean   @default(false)
  clerkUserId        String    @unique
  createdAt          DateTime  @default(now())

  category  Category? @relation(fields: [categoryId], references: [id])
  products  Product[]
  orders    Order[]

  @@index([slug])
  @@index([clerkUserId])
}

model Category {
  id      String   @id @default(cuid())
  nameFr  String
  slug    String   @unique
  vendors Vendor[]
  products Product[]
}

model Product {
  id             String      @id @default(cuid())
  vendorId       String
  categoryId     String?
  name           String
  description    String?
  price          Int         // FCFA, no decimals
  images         String[]
  stockStatus    StockStatus @default(available)
  source         ProductSource @default(manual)
  meilisearchId  String?
  createdAt      DateTime    @default(now())

  vendor     Vendor       @relation(fields: [vendorId], references: [id])
  category   Category?    @relation(fields: [categoryId], references: [id])
  orderItems OrderItem[]

  @@index([vendorId])
  @@index([categoryId])
}

model Client {
  id          String   @id @default(cuid())
  phone       String   @unique
  name        String
  clerkUserId String?  @unique
  quartier    String?
  createdAt   DateTime @default(now())

  orders Order[]
}

model Order {
  id                  String      @id @default(cuid())
  vendorId            String
  clientId            String?
  clientName          String
  clientPhone         String
  status              OrderStatus @default(pending)
  total               Int         // FCFA
  whatsappNotifiedAt  DateTime?
  createdAt           DateTime    @default(now())

  vendor   Vendor      @relation(fields: [vendorId], references: [id])
  client   Client?     @relation(fields: [clientId], references: [id])
  items    OrderItem[]
  payment  Payment?

  @@index([vendorId])
  @@index([status])
}

model OrderItem {
  id        String @id @default(cuid())
  orderId   String
  productId String
  quantity  Int
  unitPrice Int    // FCFA snapshot at time of order

  order   Order   @relation(fields: [orderId], references: [id])
  product Product @relation(fields: [productId], references: [id])
}

model Payment {
  id                String        @id @default(cuid())
  orderId           String        @unique
  provider          PaymentProvider
  providerRef       String?
  status            PaymentStatus @default(initiated)
  amount            Int           // FCFA
  webhookReceivedAt DateTime?
  createdAt         DateTime      @default(now())

  order Order @relation(fields: [orderId], references: [id])

  @@index([status])
}

enum StockStatus {
  available
  out_of_stock
}

enum ProductSource {
  wa_catalog
  manual
}

enum OrderStatus {
  pending
  confirmed
  paid
  delivered
  cancelled
}

enum PaymentProvider {
  mtn
  moov
}

enum PaymentStatus {
  initiated
  success
  failed
}
```

- [ ] **Step 4: Create packages/db/src/index.ts**

```typescript
// packages/db/src/index.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export * from '@prisma/client';
```

- [ ] **Step 5: Install, generate Prisma client, run migration**

Make sure `DATABASE_URL` is set in your local `.env`:
```bash
echo "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/wa_commerce" > .env
```

```bash
cd packages/db
pnpm install
pnpm db:generate
pnpm db:migrate --name init
```

Expected: `packages/db/prisma/migrations/` folder created. All 7 tables created in PostgreSQL.

- [ ] **Step 6: Verify tables exist**

```bash
docker compose exec postgres psql -U postgres -d wa_commerce -c "\dt"
```

Expected output includes: `vendors`, `products`, `categories`, `orders`, `order_items`, `clients`, `payments`.

- [ ] **Step 7: Build and commit**

```bash
pnpm build
cd ../..
git add packages/db
git commit -m "feat: add Prisma schema with full data model and initial migration"
```

---

## Task 6: apps/api — NestJS + Fastify Bootstrap

**Files:**
- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/main.ts`
- Create: `apps/api/src/app.module.ts`

- [ ] **Step 1: Create apps/api/package.json**

```json
{
  "name": "@wa-commerce/api",
  "version": "0.0.1",
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "test": "jest",
    "test:e2e": "jest --config ./test/jest-e2e.json"
  },
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/platform-fastify": "^10.0.0",
    "@nestjs/config": "^3.0.0",
    "@wa-commerce/config": "workspace:*",
    "@wa-commerce/db": "workspace:*",
    "@wa-commerce/types": "workspace:*",
    "reflect-metadata": "^0.2.0",
    "rxjs": "^7.8.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.0.0",
    "@nestjs/testing": "^10.0.0",
    "@types/jest": "^29.0.0",
    "@types/node": "^20.0.0",
    "jest": "^29.0.0",
    "ts-jest": "^29.0.0",
    "typescript": "^5.4.0"
  },
  "jest": {
    "moduleFileExtensions": ["js", "json", "ts"],
    "rootDir": "src",
    "testRegex": ".*\\.spec\\.ts$",
    "transform": { "^.+\\.(t|j)s$": "ts-jest" },
    "collectCoverageFrom": ["**/*.(t|j)s"],
    "coverageDirectory": "../coverage",
    "testEnvironment": "node"
  }
}
```

- [ ] **Step 2: Create apps/api/tsconfig.json**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src",
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true
  },
  "include": ["src", "test"]
}
```

- [ ] **Step 3: Create apps/api/src/app.module.ts**

```typescript
// apps/api/src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { VendorModule } from './vendor/vendor.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    VendorModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 4: Create apps/api/src/main.ts**

```typescript
// apps/api/src/main.ts
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true }),
  );

  app.enableCors({ origin: process.env.WEB_URL ?? 'http://localhost:3000' });
  app.setGlobalPrefix('api');

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');
  console.log(`API running on http://localhost:${port}/api`);
}
bootstrap();
```

- [ ] **Step 5: Install and verify API starts**

```bash
cd apps/api && pnpm install
pnpm dev
```

Expected: `API running on http://localhost:3001/api` in console.

- [ ] **Step 6: Commit**

```bash
cd ../..
git add apps/api
git commit -m "feat: bootstrap NestJS API with Fastify adapter"
```

---

## Task 7: Clerk Auth Guard in NestJS

**Files:**
- Create: `apps/api/src/auth/auth.module.ts`
- Create: `apps/api/src/auth/clerk.guard.ts`
- Create: `apps/api/src/auth/clerk.guard.spec.ts`

- [ ] **Step 1: Write failing test for ClerkGuard**

```typescript
// apps/api/src/auth/clerk.guard.spec.ts
import { ClerkGuard } from './clerk.guard';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';

describe('ClerkGuard', () => {
  let guard: ClerkGuard;

  beforeEach(() => {
    guard = new ClerkGuard();
  });

  it('throws UnauthorizedException when no Authorization header', async () => {
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    } as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when token is malformed', async () => {
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization: 'Bearer not.a.jwt' } }),
      }),
    } as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm test -- --testPathPattern=clerk.guard
```

Expected: FAIL — `ClerkGuard` not found.

- [ ] **Step 3: Implement ClerkGuard**

```typescript
// apps/api/src/auth/clerk.guard.ts
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';

@Injectable()
export class ClerkGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers['authorization'];

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }

    const token = authHeader.slice(7);
    const issuer = process.env.CLERK_JWT_ISSUER;

    if (!issuer) {
      throw new UnauthorizedException('Clerk JWT issuer not configured');
    }

    try {
      const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
      const { payload } = await jwtVerify(token, jwks, { issuer });
      request.auth = payload;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
```

- [ ] **Step 4: Add jose dependency**

```bash
cd apps/api && pnpm add jose
```

- [ ] **Step 5: Create auth.module.ts**

```typescript
// apps/api/src/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { ClerkGuard } from './clerk.guard';

@Module({
  providers: [ClerkGuard],
  exports: [ClerkGuard],
})
export class AuthModule {}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
cd apps/api && pnpm test -- --testPathPattern=clerk.guard
```

Expected: PASS — 2 tests passing.

- [ ] **Step 7: Commit**

```bash
cd ../..
git add apps/api/src/auth
git commit -m "feat: add Clerk JWT guard for NestJS API"
```

---

## Task 8: Vendor Module (NestJS)

**Files:**
- Create: `apps/api/src/vendor/vendor.module.ts`
- Create: `apps/api/src/vendor/vendor.service.ts`
- Create: `apps/api/src/vendor/vendor.controller.ts`
- Create: `apps/api/src/vendor/vendor.controller.spec.ts`

- [ ] **Step 1: Write failing test for VendorController**

```typescript
// apps/api/src/vendor/vendor.controller.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { VendorController } from './vendor.controller';
import { VendorService } from './vendor.service';

const mockVendorService = {
  findByClerkUserId: jest.fn(),
  create: jest.fn(),
};

describe('VendorController', () => {
  let controller: VendorController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorController],
      providers: [{ provide: VendorService, useValue: mockVendorService }],
    }).compile();

    controller = module.get<VendorController>(VendorController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getMe returns vendor for authenticated user', async () => {
    const mockVendor = { id: '1', name: 'Test Vendor', clerkUserId: 'user_abc' };
    mockVendorService.findByClerkUserId.mockResolvedValue(mockVendor);

    const result = await controller.getMe({ auth: { sub: 'user_abc' } });
    expect(result).toEqual(mockVendor);
    expect(mockVendorService.findByClerkUserId).toHaveBeenCalledWith('user_abc');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd apps/api && pnpm test -- --testPathPattern=vendor.controller
```

Expected: FAIL — module not found.

- [ ] **Step 3: Create vendor.service.ts**

```typescript
// apps/api/src/vendor/vendor.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@wa-commerce/db';
import { CreateVendorDto, UpdateVendorDto, Vendor } from '@wa-commerce/types';
import { slugify } from '../utils/slugify';

@Injectable()
export class VendorService {
  async findByClerkUserId(clerkUserId: string): Promise<Vendor> {
    const vendor = await prisma.vendor.findUnique({ where: { clerkUserId } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor as Vendor;
  }

  async findBySlug(slug: string): Promise<Vendor> {
    const vendor = await prisma.vendor.findUnique({ where: { slug } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor as Vendor;
  }

  async create(dto: CreateVendorDto): Promise<Vendor> {
    const slug = slugify(dto.name);
    return prisma.vendor.create({
      data: {
        slug,
        name: dto.name,
        phone: dto.phone,
        clerkUserId: dto.clerkUserId,
      },
    }) as Promise<Vendor>;
  }

  async update(id: string, dto: UpdateVendorDto): Promise<Vendor> {
    return prisma.vendor.update({
      where: { id },
      data: dto,
    }) as Promise<Vendor>;
  }
}
```

- [ ] **Step 4: Create apps/api/src/utils/slugify.ts**

```typescript
// apps/api/src/utils/slugify.ts
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}
```

- [ ] **Step 5: Create vendor.controller.ts**

```typescript
// apps/api/src/vendor/vendor.controller.ts
import { Controller, Get, Patch, Body, UseGuards, Req } from '@nestjs/common';
import { VendorService } from './vendor.service';
import { ClerkGuard } from '../auth/clerk.guard';
import { UpdateVendorDto } from '@wa-commerce/types';

@Controller('vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get('me')
  @UseGuards(ClerkGuard)
  async getMe(@Req() req: { auth: { sub: string } }) {
    return this.vendorService.findByClerkUserId(req.auth.sub);
  }

  @Patch('me')
  @UseGuards(ClerkGuard)
  async updateMe(
    @Req() req: { auth: { sub: string } },
    @Body() dto: UpdateVendorDto,
  ) {
    const vendor = await this.vendorService.findByClerkUserId(req.auth.sub);
    return this.vendorService.update(vendor.id, dto);
  }
}
```

- [ ] **Step 6: Create vendor.module.ts**

```typescript
// apps/api/src/vendor/vendor.module.ts
import { Module } from '@nestjs/common';
import { VendorController } from './vendor.controller';
import { VendorService } from './vendor.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [VendorController],
  providers: [VendorService],
  exports: [VendorService],
})
export class VendorModule {}
```

- [ ] **Step 7: Run tests to verify they pass**

```bash
cd apps/api && pnpm test -- --testPathPattern=vendor.controller
```

Expected: PASS — 2 tests passing.

- [ ] **Step 8: Commit**

```bash
cd ../..
git add apps/api/src/vendor apps/api/src/utils
git commit -m "feat: add VendorModule with GET/PATCH me endpoints"
```

---

## Task 9: apps/web — Next.js 15 Bootstrap

**Files:**
- Create: `apps/web/package.json`
- Create: `apps/web/next.config.ts`
- Create: `apps/web/tailwind.config.ts`
- Create: `apps/web/middleware.ts`
- Create: `apps/web/app/layout.tsx`
- Create: `apps/web/app/page.tsx`

- [ ] **Step 1: Create apps/web/package.json**

```json
{
  "name": "@wa-commerce/web",
  "version": "0.0.1",
  "scripts": {
    "dev": "next dev --port 3000",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "@clerk/nextjs": "^5.0.0",
    "@wa-commerce/types": "workspace:*",
    "next": "^15.0.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "typescript": "^5.4.0"
  }
}
```

- [ ] **Step 2: Create apps/web/next.config.ts**

```typescript
// apps/web/next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@wa-commerce/types'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
};

export default nextConfig;
```

- [ ] **Step 3: Create apps/web/tailwind.config.ts**

```typescript
// apps/web/tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          500: '#22c55e',
          900: '#14532d',
        },
      },
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 4: Create apps/web/middleware.ts**

```typescript
// apps/web/middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isProtectedRoute = createRouteMatcher(['/dashboard(.*)']);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) await auth.protect();
});

export const config = {
  matcher: ['/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)', '/(api|trpc)(.*)'],
};
```

- [ ] **Step 5: Create apps/web/app/layout.tsx**

```tsx
// apps/web/app/layout.tsx
import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { frFR } from '@clerk/localizations';
import './globals.css';

export const metadata: Metadata = {
  title: 'WA Commerce — Trouvez vos boutiques au Bénin',
  description: 'Découvrez et commandez auprès des meilleurs vendeurs WhatsApp au Bénin.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider localization={frFR}>
      <html lang="fr">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

- [ ] **Step 6: Create apps/web/app/globals.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 7: Create apps/web/app/page.tsx**

```tsx
// apps/web/app/page.tsx
export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          WA Commerce Bénin
        </h1>
        <p className="text-lg text-gray-600">
          Trouvez vos boutiques WhatsApp préférées
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 8: Install and verify Next.js starts**

```bash
cd apps/web && pnpm install
# Add your Clerk keys to .env.local
echo "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_..." >> .env.local
echo "CLERK_SECRET_KEY=sk_test_..." >> .env.local
pnpm dev
```

Expected: Next.js running at `http://localhost:3000`.

- [ ] **Step 9: Commit**

```bash
cd ../..
git add apps/web
git commit -m "feat: bootstrap Next.js 15 with Clerk auth and Tailwind"
```

---

## Task 10: Vendor Dashboard Shell

**Files:**
- Create: `apps/web/app/dashboard/layout.tsx`
- Create: `apps/web/app/dashboard/page.tsx`
- Create: `apps/web/app/sign-in/[[...sign-in]]/page.tsx`

- [ ] **Step 1: Create sign-in page**

```tsx
// apps/web/app/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
    </div>
  );
}
```

- [ ] **Step 2: Create dashboard layout**

```tsx
// apps/web/app/dashboard/layout.tsx
import { UserButton } from '@clerk/nextjs';
import Link from 'next/link';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <Link href="/dashboard" className="font-semibold text-gray-900">
          Ma Boutique
        </Link>
        <UserButton afterSignOutUrl="/" />
      </nav>
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
```

- [ ] **Step 3: Create dashboard home page**

```tsx
// apps/web/app/dashboard/page.tsx
import { auth } from '@clerk/nextjs/server';

export default async function DashboardPage() {
  const { userId } = await auth();

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Tableau de bord</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-medium text-gray-700 mb-1">Produits</h2>
          <p className="text-3xl font-bold text-gray-900">0</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-medium text-gray-700 mb-1">Commandes</h2>
          <p className="text-3xl font-bold text-gray-900">0</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-medium text-gray-700 mb-1">Statut boutique</h2>
          <p className="text-sm font-medium text-orange-500">Profil incomplet</p>
        </div>
      </div>

      <div className="mt-8 bg-green-50 border border-green-200 rounded-xl p-6">
        <h2 className="font-semibold text-green-900 mb-2">
          Connectez votre WhatsApp
        </h2>
        <p className="text-green-700 text-sm mb-4">
          Connectez votre compte WhatsApp Business pour importer automatiquement votre catalogue.
        </p>
        <button className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
          Connecter WhatsApp
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Navigate to dashboard and verify auth protection**

```bash
# Open http://localhost:3000/dashboard
# Should redirect to sign-in page
# After signing in with Clerk, should show dashboard shell
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/dashboard apps/web/app/sign-in
git commit -m "feat: add vendor dashboard shell with Clerk auth protection"
```

---

## Task 11: Wire VendorModule into AppModule + Seed Categories

**Files:**
- Modify: `apps/api/src/app.module.ts`
- Create: `packages/db/prisma/seed.ts`

- [ ] **Step 1: Update app.module.ts to include AuthModule**

```typescript
// apps/api/src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { VendorModule } from './vendor/vendor.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    VendorModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 2: Create database seed with Beninese categories**

```typescript
// packages/db/prisma/seed.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { nameFr: 'Alimentation', slug: 'alimentation' },
    { nameFr: 'Textile & Mode', slug: 'textile-mode' },
    { nameFr: 'Électronique', slug: 'electronique' },
    { nameFr: 'Beauté & Cosmétiques', slug: 'beaute-cosmetiques' },
    { nameFr: 'Artisanat', slug: 'artisanat' },
    { nameFr: 'Mobilier & Décoration', slug: 'mobilier-decoration' },
    { nameFr: 'Services', slug: 'services' },
    { nameFr: 'Agriculture', slug: 'agriculture' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  console.log('Seed complete — 8 categories created.');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

- [ ] **Step 3: Add seed script to packages/db/package.json**

In `packages/db/package.json`, add to `scripts`:
```json
"db:seed": "ts-node prisma/seed.ts"
```

Add to `devDependencies`:
```json
"ts-node": "^10.9.0"
```

- [ ] **Step 4: Run seed**

```bash
cd packages/db && pnpm install && pnpm db:seed
```

Expected: `Seed complete — 8 categories created.`

- [ ] **Step 5: Final commit and tag**

```bash
cd ../..
git add .
git commit -m "feat: wire modules, seed Beninese categories — v0.1 complete"
git tag v0.1.0
```

---

## Self-Review Checklist

- [x] All spec data model fields present in Prisma schema
- [x] `orders.client_name` + `orders.client_phone` included for guest checkout
- [x] `products.source` enum covers `wa_catalog` and `manual`
- [x] Clerk auth protects `/dashboard/*` via middleware
- [x] Shared types match Prisma schema field names (camelCase)
- [x] `slugify` handles French accents (NFD normalization)
- [x] All 8 Beninese categories seeded
- [x] No TBD or TODO placeholders remaining
