# v0.2 WhatsApp Connect + Catalog Sync + Vendor Storefront Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the two MVP non-negotiables — vendor WhatsApp catalog sync via Evolution API and a beautiful, SEO-optimized, ISR-rendered vendor storefront page.

**Architecture:** NestJS backend gains three new modules: `MediaModule` (Cloudinary), `WhatsappModule` (Evolution API sessions + webhooks), and `CatalogModule` (BullMQ catalog sync processor). Next.js frontend gains the `/boutique/[slug]` storefront with ISR and the dashboard WhatsApp connect flow with QR polling.

**Tech Stack:** NestJS + BullMQ + Cloudinary SDK, Evolution API (REST), Next.js 15 ISR, Tailwind CSS, Prisma, `@nestjs/bullmq`, `bullmq`, `cloudinary`, `axios`.

---

## File Map

```
apps/api/src/
├── media/
│   ├── media.module.ts
│   ├── media.service.ts            # Cloudinary upload (fromUrl + fromBuffer)
│   └── media.service.spec.ts
├── whatsapp/
│   ├── whatsapp.module.ts
│   ├── whatsapp.service.ts         # Evolution API client (create/qr/status/send)
│   ├── whatsapp.controller.ts      # POST /whatsapp/connect, GET /whatsapp/qr, GET /whatsapp/status, DELETE /whatsapp/disconnect
│   ├── whatsapp.webhook.controller.ts  # POST /whatsapp/webhook (public, no ClerkGuard)
│   └── whatsapp.service.spec.ts
├── catalog/
│   ├── catalog.module.ts
│   ├── catalog.service.ts          # Fetch catalog from Evolution API + upsert products
│   ├── catalog.processor.ts        # BullMQ processor for sync-wa-catalog job
│   └── catalog.service.spec.ts
├── product/
│   ├── product.module.ts
│   ├── product.service.ts          # findByVendorSlug, findById, create, update
│   ├── product.controller.ts       # GET /products?vendorSlug=, GET /products/:id
│   └── product.service.spec.ts
└── app.module.ts                   # MODIFY: add all new modules + BullMQ global config

apps/web/
├── lib/
│   └── api-client.ts               # Typed fetch wrapper for API calls
├── app/
│   └── boutique/
│       └── [slug]/
│           ├── page.tsx            # ISR storefront (generateStaticParams + revalidate 300)
│           └── loading.tsx         # Skeleton loading state
├── components/
│   └── storefront/
│       ├── VendorHero.tsx          # Photo, name, category, WhatsApp button
│       ├── ProductGrid.tsx         # Grid with category filter
│       └── ProductCard.tsx         # Image, name, price, Commander button
└── app/dashboard/
    └── whatsapp/
        └── page.tsx                # Connect WA page with QR code display
```

---

## Task 1: Install New Dependencies

**Files:**
- Modify: `apps/api/package.json`

- [ ] **Step 1: Add backend dependencies**

```bash
cd apps/api
pnpm add @nestjs/bullmq bullmq cloudinary axios
```

- [ ] **Step 2: Add frontend dependency**

```bash
cd apps/web
pnpm add axios
```

- [ ] **Step 3: Verify install**

```bash
cd apps/api && node -e "require('@nestjs/bullmq'); require('bullmq'); require('cloudinary'); require('axios'); console.log('all deps ok')"
```

Expected: `all deps ok`

- [ ] **Step 4: Commit**

```bash
git add apps/api/package.json apps/web/package.json
git commit -m "chore: add bullmq, cloudinary, axios dependencies"
```

---

## Task 2: MediaService — Cloudinary Upload

**Files:**
- Create: `apps/api/src/media/media.service.ts`
- Create: `apps/api/src/media/media.module.ts`
- Create: `apps/api/src/media/media.service.spec.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// apps/api/src/media/media.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { MediaService } from './media.service';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload: jest.fn(),
    },
  },
}));

import { v2 as cloudinary } from 'cloudinary';

describe('MediaService', () => {
  let service: MediaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MediaService],
    }).compile();
    service = module.get<MediaService>(MediaService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('uploadFromUrl returns secure_url', async () => {
    (cloudinary.uploader.upload as jest.Mock).mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/test/image.webp',
      public_id: 'wa-commerce/products/img1',
    });

    const result = await service.uploadFromUrl(
      'https://example.com/img.jpg',
      'wa-commerce/products/vendor1',
    );

    expect(result).toBe('https://res.cloudinary.com/test/image.webp');
    expect(cloudinary.uploader.upload).toHaveBeenCalledWith(
      'https://example.com/img.jpg',
      expect.objectContaining({ folder: 'wa-commerce/products/vendor1' }),
    );
  });

  it('uploadFromUrl returns null on error', async () => {
    (cloudinary.uploader.upload as jest.Mock).mockRejectedValue(new Error('network'));
    const result = await service.uploadFromUrl('https://bad.url/img.jpg', 'folder');
    expect(result).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/api && pnpm test -- --testPathPattern=media.service
```

Expected: FAIL — `MediaService` not found.

- [ ] **Step 3: Implement MediaService**

```typescript
// apps/api/src/media/media.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }

  async uploadFromUrl(url: string, folder: string): Promise<string | null> {
    try {
      const result = await cloudinary.uploader.upload(url, {
        folder,
        transformation: [{ fetch_format: 'auto', quality: 'auto', width: 800 }],
      });
      return result.secure_url;
    } catch (err) {
      this.logger.warn(`Failed to upload image from ${url}: ${(err as Error).message}`);
      return null;
    }
  }

  async uploadFromBuffer(buffer: Buffer, folder: string): Promise<string | null> {
    try {
      const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder }, (error, result) => {
          if (error || !result) reject(error);
          else resolve(result);
        }).end(buffer);
      });
      return result.secure_url;
    } catch (err) {
      this.logger.warn(`Failed to upload buffer: ${(err as Error).message}`);
      return null;
    }
  }
}
```

- [ ] **Step 4: Create MediaModule**

```typescript
// apps/api/src/media/media.module.ts
import { Module } from '@nestjs/common';
import { MediaService } from './media.service';

@Module({
  providers: [MediaService],
  exports: [MediaService],
})
export class MediaModule {}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd apps/api && pnpm test -- --testPathPattern=media.service
```

Expected: PASS — 3 tests passing.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/media
git commit -m "feat: add MediaService with Cloudinary upload"
```

---

## Task 3: ProductService + Controller

**Files:**
- Create: `apps/api/src/product/product.service.ts`
- Create: `apps/api/src/product/product.module.ts`
- Create: `apps/api/src/product/product.controller.ts`
- Create: `apps/api/src/product/product.service.spec.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// apps/api/src/product/product.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ProductService } from './product.service';

const mockPrisma = {
  product: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
  },
  vendor: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

jest.mock('@wa-commerce/db', () => ({ prisma: mockPrisma }));

describe('ProductService', () => {
  let service: ProductService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ProductService],
    }).compile();
    service = module.get<ProductService>(ProductService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findByVendorSlug returns products for existing vendor', async () => {
    mockPrisma.vendor.findUnique.mockResolvedValue({ id: 'v1', slug: 'chez-koffi' });
    mockPrisma.product.findMany.mockResolvedValue([
      { id: 'p1', name: 'Pagne wax', price: 5000, vendorId: 'v1' },
    ]);

    const result = await service.findByVendorSlug('chez-koffi');
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Pagne wax');
  });

  it('findByVendorSlug throws NotFoundException for unknown vendor', async () => {
    mockPrisma.vendor.findUnique.mockResolvedValue(null);
    await expect(service.findByVendorSlug('unknown')).rejects.toThrow(NotFoundException);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/api && pnpm test -- --testPathPattern=product.service
```

Expected: FAIL — `ProductService` not found.

- [ ] **Step 3: Implement ProductService**

```typescript
// apps/api/src/product/product.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@wa-commerce/db';
import { CreateProductDto, Product } from '@wa-commerce/types';

@Injectable()
export class ProductService {
  async findByVendorSlug(slug: string): Promise<Product[]> {
    const vendor = await prisma.vendor.findUnique({ where: { slug } });
    if (!vendor) throw new NotFoundException(`Vendor ${slug} not found`);

    return prisma.product.findMany({
      where: { vendorId: vendor.id },
      orderBy: { createdAt: 'desc' },
    }) as unknown as Product[];
  }

  async findById(id: string): Promise<Product> {
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product as unknown as Product;
  }

  async upsertFromCatalog(
    vendorId: string,
    catalogItem: { name: string; description?: string; price: number; imageUrl?: string },
    uploadedImageUrl: string | null,
  ): Promise<Product> {
    return prisma.product.upsert({
      where: {
        // use name+vendorId as natural key for WA catalog items
        id: `${vendorId}-${Buffer.from(catalogItem.name).toString('base64').slice(0, 20)}`,
      },
      update: {
        description: catalogItem.description,
        price: Math.round(catalogItem.price),
        images: uploadedImageUrl ? [uploadedImageUrl] : [],
      },
      create: {
        id: `${vendorId}-${Buffer.from(catalogItem.name).toString('base64').slice(0, 20)}`,
        vendorId,
        name: catalogItem.name,
        description: catalogItem.description,
        price: Math.round(catalogItem.price),
        images: uploadedImageUrl ? [uploadedImageUrl] : [],
        source: 'wa_catalog',
        stockStatus: 'available',
      },
    }) as unknown as Product;
  }

  async checkAndSetLive(vendorId: string): Promise<void> {
    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { _count: { select: { products: true } } },
    });
    if (!vendor) return;

    const hasMinProfile = vendor.name && vendor.photoUrl && (vendor as any)._count.products >= 1;
    if (hasMinProfile && !vendor.isLive) {
      await prisma.vendor.update({ where: { id: vendorId }, data: { isLive: true } });
    }
  }
}
```

- [ ] **Step 4: Create ProductController**

```typescript
// apps/api/src/product/product.controller.ts
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ProductService } from './product.service';

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  findByVendor(@Query('vendorSlug') vendorSlug: string) {
    return this.productService.findByVendorSlug(vendorSlug);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productService.findById(id);
  }
}
```

- [ ] **Step 5: Create ProductModule**

```typescript
// apps/api/src/product/product.module.ts
import { Module } from '@nestjs/common';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';

@Module({
  controllers: [ProductController],
  providers: [ProductService],
  exports: [ProductService],
})
export class ProductModule {}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
cd apps/api && pnpm test -- --testPathPattern=product.service
```

Expected: PASS — 3 tests passing.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/product
git commit -m "feat: add ProductModule with findByVendorSlug and upsertFromCatalog"
```

---

## Task 4: WhatsAppService — Evolution API Client

**Files:**
- Create: `apps/api/src/whatsapp/whatsapp.service.ts`
- Create: `apps/api/src/whatsapp/whatsapp.module.ts`
- Create: `apps/api/src/whatsapp/whatsapp.service.spec.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// apps/api/src/whatsapp/whatsapp.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { WhatsappService } from './whatsapp.service';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const mockPrisma = {
  vendor: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};
jest.mock('@wa-commerce/db', () => ({ prisma: mockPrisma }));

describe('WhatsappService', () => {
  let service: WhatsappService;

  beforeEach(async () => {
    process.env.EVOLUTION_API_URL = 'http://localhost:8080';
    process.env.EVOLUTION_API_KEY = 'test-key';
    const module: TestingModule = await Test.createTestingModule({
      providers: [WhatsappService],
    }).compile();
    service = module.get<WhatsappService>(WhatsappService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('createInstance calls Evolution API with correct payload', async () => {
    mockedAxios.post = jest.fn().mockResolvedValue({
      data: { instance: { instanceName: 'vendor-v1', status: 'created' } },
    });

    await service.createInstance('v1', '+22961000000');

    expect(mockedAxios.post).toHaveBeenCalledWith(
      'http://localhost:8080/instance/create',
      expect.objectContaining({ instanceName: 'vendor-v1' }),
      expect.objectContaining({ headers: { apikey: 'test-key' } }),
    );
  });

  it('getQrCode returns base64 string', async () => {
    mockedAxios.get = jest.fn().mockResolvedValue({
      data: { base64: 'data:image/png;base64,abc123' },
    });

    const qr = await service.getQrCode('vendor-v1');
    expect(qr).toBe('data:image/png;base64,abc123');
  });

  it('getQrCode returns null when instance not ready', async () => {
    mockedAxios.get = jest.fn().mockRejectedValue({ response: { status: 404 } });
    const qr = await service.getQrCode('vendor-v1');
    expect(qr).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/api && pnpm test -- --testPathPattern=whatsapp.service
```

Expected: FAIL — `WhatsappService` not found.

- [ ] **Step 3: Implement WhatsappService**

```typescript
// apps/api/src/whatsapp/whatsapp.service.ts
import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { prisma } from '@wa-commerce/db';

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  private get apiUrl() {
    return process.env.EVOLUTION_API_URL ?? 'http://localhost:8080';
  }

  private get headers() {
    return { apikey: process.env.EVOLUTION_API_KEY ?? '' };
  }

  instanceName(vendorId: string) {
    return `vendor-${vendorId}`;
  }

  async createInstance(vendorId: string, phone: string): Promise<void> {
    const name = this.instanceName(vendorId);
    await axios.post(
      `${this.apiUrl}/instance/create`,
      {
        instanceName: name,
        number: phone.replace(/\D/g, ''),
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
        webhookUrl: `${process.env.API_PUBLIC_URL ?? 'http://localhost:3001'}/api/whatsapp/webhook`,
        webhookByEvents: true,
        webhookEvents: ['CONNECTION_UPDATE', 'QRCODE_UPDATED'],
      },
      { headers: this.headers },
    );
    await prisma.vendor.update({
      where: { id: vendorId },
      data: { whatsappSessionId: name },
    });
  }

  async getQrCode(instanceName: string): Promise<string | null> {
    try {
      const res = await axios.get(
        `${this.apiUrl}/instance/qrcode/${instanceName}?image=true`,
        { headers: this.headers },
      );
      return res.data?.base64 ?? null;
    } catch {
      return null;
    }
  }

  async getConnectionState(instanceName: string): Promise<'open' | 'connecting' | 'close'> {
    try {
      const res = await axios.get(
        `${this.apiUrl}/instance/connectionState/${instanceName}`,
        { headers: this.headers },
      );
      return res.data?.instance?.state ?? 'close';
    } catch {
      return 'close';
    }
  }

  async fetchCatalog(instanceName: string): Promise<Array<{
    id: string;
    name: string;
    description?: string;
    price: number;
    imageUrl?: string;
  }>> {
    try {
      const res = await axios.get(
        `${this.apiUrl}/catalog/find/${instanceName}`,
        { headers: this.headers },
      );
      const items = res.data?.catalog ?? [];
      return items.map((item: any) => ({
        id: item.id ?? item.productId,
        name: item.name ?? item.title,
        description: item.description,
        price: Number(item.price ?? 0),
        imageUrl: item.imageUrl ?? item.image,
      }));
    } catch (err) {
      this.logger.warn(`Failed to fetch catalog for ${instanceName}: ${(err as Error).message}`);
      return [];
    }
  }

  async sendTextMessage(instanceName: string, toPhone: string, text: string): Promise<void> {
    try {
      await axios.post(
        `${this.apiUrl}/message/sendText/${instanceName}`,
        { number: toPhone.replace(/\D/g, ''), text },
        { headers: this.headers },
      );
    } catch (err) {
      this.logger.warn(`Failed to send WA message: ${(err as Error).message}`);
    }
  }

  async deleteInstance(instanceName: string): Promise<void> {
    try {
      await axios.delete(
        `${this.apiUrl}/instance/delete/${instanceName}`,
        { headers: this.headers },
      );
    } catch (err) {
      this.logger.warn(`Failed to delete instance ${instanceName}: ${(err as Error).message}`);
    }
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/api && pnpm test -- --testPathPattern=whatsapp.service
```

Expected: PASS — 4 tests passing.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/whatsapp/whatsapp.service.ts apps/api/src/whatsapp/whatsapp.service.spec.ts
git commit -m "feat: add WhatsappService — Evolution API client with create/qr/catalog/send"
```

---

## Task 5: WhatsApp Controller + Webhook

**Files:**
- Create: `apps/api/src/whatsapp/whatsapp.controller.ts`
- Create: `apps/api/src/whatsapp/whatsapp.webhook.controller.ts`
- Create: `apps/api/src/whatsapp/whatsapp.module.ts`

- [ ] **Step 1: Create WhatsappController (vendor-facing, protected)**

```typescript
// apps/api/src/whatsapp/whatsapp.controller.ts
import { Controller, Post, Get, Delete, Req, UseGuards, HttpCode } from '@nestjs/common';
import { WhatsappService } from './whatsapp.service';
import { VendorService } from '../vendor/vendor.service';
import { ClerkGuard } from '../auth/clerk.guard';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Controller('whatsapp')
@UseGuards(ClerkGuard)
export class WhatsappController {
  constructor(
    private readonly whatsappService: WhatsappService,
    private readonly vendorService: VendorService,
    @InjectQueue('catalog-sync') private readonly catalogQueue: Queue,
  ) {}

  @Post('connect')
  @HttpCode(200)
  async connect(@Req() req: { auth: { sub: string } }) {
    const vendor = await this.vendorService.findByClerkUserId(req.auth.sub);
    await this.whatsappService.createInstance(vendor.id, vendor.phone);
    return { message: 'Instance created. Scan the QR code.' };
  }

  @Get('qr')
  async getQr(@Req() req: { auth: { sub: string } }) {
    const vendor = await this.vendorService.findByClerkUserId(req.auth.sub);
    const qr = await this.whatsappService.getQrCode(
      this.whatsappService.instanceName(vendor.id),
    );
    return { qr };
  }

  @Get('status')
  async getStatus(@Req() req: { auth: { sub: string } }) {
    const vendor = await this.vendorService.findByClerkUserId(req.auth.sub);
    const state = await this.whatsappService.getConnectionState(
      this.whatsappService.instanceName(vendor.id),
    );
    return { state };
  }

  @Delete('disconnect')
  @HttpCode(200)
  async disconnect(@Req() req: { auth: { sub: string } }) {
    const vendor = await this.vendorService.findByClerkUserId(req.auth.sub);
    await this.whatsappService.deleteInstance(
      this.whatsappService.instanceName(vendor.id),
    );
    return { message: 'Disconnected.' };
  }
}
```

- [ ] **Step 2: Create WhatsApp webhook controller (public endpoint)**

```typescript
// apps/api/src/whatsapp/whatsapp.webhook.controller.ts
import { Controller, Post, Body, Logger } from '@nestjs/common';
import { prisma } from '@wa-commerce/db';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Controller('whatsapp/webhook')
export class WhatsappWebhookController {
  private readonly logger = new Logger(WhatsappWebhookController.name);

  constructor(@InjectQueue('catalog-sync') private readonly catalogQueue: Queue) {}

  @Post()
  async handleWebhook(@Body() body: any) {
    const event = body?.event;
    const instanceName: string = body?.instance ?? '';

    if (!instanceName.startsWith('vendor-')) return { ok: true };

    const vendorId = instanceName.replace('vendor-', '');

    if (event === 'connection.update') {
      const state = body?.data?.state;

      if (state === 'open') {
        this.logger.log(`Vendor ${vendorId} connected. Queuing catalog sync.`);
        await prisma.vendor.update({
          where: { id: vendorId },
          data: { whatsappSessionId: instanceName },
        });
        await this.catalogQueue.add('sync-wa-catalog', { vendorId }, {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
        });
      }

      if (state === 'close') {
        this.logger.warn(`Vendor ${vendorId} disconnected.`);
        await prisma.vendor.update({
          where: { id: vendorId },
          data: { isLive: false },
        });
      }
    }

    return { ok: true };
  }
}
```

- [ ] **Step 3: Create WhatsappModule**

```typescript
// apps/api/src/whatsapp/whatsapp.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { WhatsappService } from './whatsapp.service';
import { WhatsappController } from './whatsapp.controller';
import { WhatsappWebhookController } from './whatsapp.webhook.controller';
import { VendorModule } from '../vendor/vendor.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'catalog-sync' }),
    VendorModule,
  ],
  controllers: [WhatsappController, WhatsappWebhookController],
  providers: [WhatsappService],
  exports: [WhatsappService],
})
export class WhatsappModule {}
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/whatsapp
git commit -m "feat: add WhatsApp controllers and webhook handler"
```

---

## Task 6: CatalogService + BullMQ Processor

**Files:**
- Create: `apps/api/src/catalog/catalog.service.ts`
- Create: `apps/api/src/catalog/catalog.processor.ts`
- Create: `apps/api/src/catalog/catalog.module.ts`
- Create: `apps/api/src/catalog/catalog.service.spec.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// apps/api/src/catalog/catalog.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { CatalogService } from './catalog.service';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { MediaService } from '../media/media.service';
import { ProductService } from '../product/product.service';

const mockWhatsapp = { fetchCatalog: jest.fn(), instanceName: jest.fn() };
const mockMedia = { uploadFromUrl: jest.fn() };
const mockProduct = { upsertFromCatalog: jest.fn(), checkAndSetLive: jest.fn() };

jest.mock('@wa-commerce/db', () => ({
  prisma: { vendor: { findUnique: jest.fn() } },
}));
import { prisma } from '@wa-commerce/db';

describe('CatalogService', () => {
  let service: CatalogService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CatalogService,
        { provide: WhatsappService, useValue: mockWhatsapp },
        { provide: MediaService, useValue: mockMedia },
        { provide: ProductService, useValue: mockProduct },
      ],
    }).compile();
    service = module.get<CatalogService>(CatalogService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('syncVendorCatalog uploads images and upserts products', async () => {
    (prisma.vendor.findUnique as jest.Mock).mockResolvedValue({
      id: 'v1',
      whatsappSessionId: 'vendor-v1',
    });
    mockWhatsapp.instanceName.mockReturnValue('vendor-v1');
    mockWhatsapp.fetchCatalog.mockResolvedValue([
      { id: 'c1', name: 'Pagne wax', price: 5000, imageUrl: 'https://wa.img/1.jpg' },
      { id: 'c2', name: 'Attiéké', price: 800, imageUrl: null },
    ]);
    mockMedia.uploadFromUrl.mockResolvedValue('https://res.cloudinary.com/img.webp');
    mockProduct.upsertFromCatalog.mockResolvedValue({ id: 'p1' });
    mockProduct.checkAndSetLive.mockResolvedValue(undefined);

    await service.syncVendorCatalog('v1');

    expect(mockWhatsapp.fetchCatalog).toHaveBeenCalledWith('vendor-v1');
    expect(mockProduct.upsertFromCatalog).toHaveBeenCalledTimes(2);
    expect(mockProduct.checkAndSetLive).toHaveBeenCalledWith('v1');
  });

  it('syncVendorCatalog exits early when vendor has no session', async () => {
    (prisma.vendor.findUnique as jest.Mock).mockResolvedValue({
      id: 'v1',
      whatsappSessionId: null,
    });
    await service.syncVendorCatalog('v1');
    expect(mockWhatsapp.fetchCatalog).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/api && pnpm test -- --testPathPattern=catalog.service
```

Expected: FAIL — `CatalogService` not found.

- [ ] **Step 3: Implement CatalogService**

```typescript
// apps/api/src/catalog/catalog.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { prisma } from '@wa-commerce/db';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { MediaService } from '../media/media.service';
import { ProductService } from '../product/product.service';

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    private readonly whatsappService: WhatsappService,
    private readonly mediaService: MediaService,
    private readonly productService: ProductService,
  ) {}

  async syncVendorCatalog(vendorId: string): Promise<void> {
    const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
    if (!vendor?.whatsappSessionId) {
      this.logger.warn(`Vendor ${vendorId} has no WA session — skipping sync`);
      return;
    }

    const items = await this.whatsappService.fetchCatalog(vendor.whatsappSessionId);
    this.logger.log(`Syncing ${items.length} catalog items for vendor ${vendorId}`);

    for (const item of items) {
      let imageUrl: string | null = null;
      if (item.imageUrl) {
        imageUrl = await this.mediaService.uploadFromUrl(
          item.imageUrl,
          `wa-commerce/products/${vendorId}`,
        );
      }
      await this.productService.upsertFromCatalog(vendorId, item, imageUrl);
    }

    await this.productService.checkAndSetLive(vendorId);
    this.logger.log(`Catalog sync complete for vendor ${vendorId}`);
  }
}
```

- [ ] **Step 4: Implement CatalogProcessor**

```typescript
// apps/api/src/catalog/catalog.processor.ts
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CatalogService } from './catalog.service';

@Processor('catalog-sync')
export class CatalogProcessor extends WorkerHost {
  private readonly logger = new Logger(CatalogProcessor.name);

  constructor(private readonly catalogService: CatalogService) {
    super();
  }

  async process(job: Job<{ vendorId: string }>): Promise<void> {
    this.logger.log(`Processing catalog sync for vendor ${job.data.vendorId}`);
    await this.catalogService.syncVendorCatalog(job.data.vendorId);
  }
}
```

- [ ] **Step 5: Create CatalogModule**

```typescript
// apps/api/src/catalog/catalog.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CatalogService } from './catalog.service';
import { CatalogProcessor } from './catalog.processor';
import { WhatsappModule } from '../whatsapp/whatsapp.module';
import { MediaModule } from '../media/media.module';
import { ProductModule } from '../product/product.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'catalog-sync' }),
    WhatsappModule,
    MediaModule,
    ProductModule,
  ],
  providers: [CatalogService, CatalogProcessor],
  exports: [CatalogService],
})
export class CatalogModule {}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
cd apps/api && pnpm test -- --testPathPattern=catalog.service
```

Expected: PASS — 3 tests passing.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/catalog
git commit -m "feat: add CatalogService with BullMQ processor for WhatsApp catalog sync"
```

---

## Task 7: Wire Everything Into AppModule

**Files:**
- Modify: `apps/api/src/app.module.ts`

- [ ] **Step 1: Update AppModule with BullMQ global config and all new modules**

```typescript
// apps/api/src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { AuthModule } from './auth/auth.module';
import { VendorModule } from './vendor/vendor.module';
import { MediaModule } from './media/media.module';
import { WhatsappModule } from './whatsapp/whatsapp.module';
import { CatalogModule } from './catalog/catalog.module';
import { ProductModule } from './product/product.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
      },
    }),
    AuthModule,
    VendorModule,
    MediaModule,
    WhatsappModule,
    CatalogModule,
    ProductModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 2: Update .env.example with new vars**

Add to `.env.example`:
```bash
# API public URL (for Evolution API webhooks)
API_PUBLIC_URL=http://localhost:3001

# Redis (for BullMQ)
REDIS_HOST=localhost
REDIS_PORT=6379
```

- [ ] **Step 3: Run all tests**

```bash
cd apps/api && pnpm test
```

Expected: All test suites passing (8+ tests total).

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/app.module.ts .env.example
git commit -m "feat: wire BullMQ global config and all new modules into AppModule"
```

---

## Task 8: API Client for Next.js

**Files:**
- Create: `apps/web/lib/api-client.ts`

- [ ] **Step 1: Create typed API client**

```typescript
// apps/web/lib/api-client.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API ${path} failed: ${error}`);
  }
  return res.json();
}

export type VendorStorefront = {
  id: string;
  slug: string;
  name: string;
  photoUrl: string | null;
  quartier: string | null;
  arrondissement: string | null;
  phone: string;
  isLive: boolean;
  category: { nameFr: string; slug: string } | null;
};

export type ProductPublic = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  images: string[];
  stockStatus: 'available' | 'out_of_stock';
};

export const apiClient = {
  getVendorBySlug: (slug: string) =>
    apiFetch<VendorStorefront>(`/vendors/by-slug/${slug}`),

  getVendorProducts: (vendorSlug: string) =>
    apiFetch<ProductPublic[]>(`/products?vendorSlug=${vendorSlug}`),

  getWhatsappQr: (token: string) =>
    apiFetch<{ qr: string | null }>('/whatsapp/qr', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  getWhatsappStatus: (token: string) =>
    apiFetch<{ state: 'open' | 'connecting' | 'close' }>('/whatsapp/status', {
      headers: { Authorization: `Bearer ${token}` },
    }),

  connectWhatsapp: (token: string) =>
    apiFetch<{ message: string }>('/whatsapp/connect', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),
};
```

- [ ] **Step 2: Add public vendor endpoint to API**

The `apiClient.getVendorBySlug` needs a `GET /vendors/by-slug/:slug` endpoint. Add it to `apps/api/src/vendor/vendor.controller.ts`:

```typescript
// apps/api/src/vendor/vendor.controller.ts
import { Controller, Get, Patch, Body, UseGuards, Req, Param } from '@nestjs/common';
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

  @Get('by-slug/:slug')
  async getBySlug(@Param('slug') slug: string) {
    return this.vendorService.findBySlugWithCategory(slug);
  }
}
```

- [ ] **Step 3: Add findBySlugWithCategory to VendorService**

Add this method to `apps/api/src/vendor/vendor.service.ts`:

```typescript
async findBySlugWithCategory(slug: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { slug },
    include: { category: true },
  });
  if (!vendor) throw new NotFoundException('Vendor not found');
  return vendor;
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/lib/api-client.ts apps/api/src/vendor/vendor.controller.ts apps/api/src/vendor/vendor.service.ts
git commit -m "feat: add typed API client for Next.js + public vendor by-slug endpoint"
```

---

## Task 9: Vendor Storefront Page (ISR)

**Files:**
- Create: `apps/web/app/boutique/[slug]/page.tsx`
- Create: `apps/web/app/boutique/[slug]/loading.tsx`
- Create: `apps/web/components/storefront/VendorHero.tsx`
- Create: `apps/web/components/storefront/ProductGrid.tsx`
- Create: `apps/web/components/storefront/ProductCard.tsx`

- [ ] **Step 1: Create VendorHero component**

```typescript
// apps/web/components/storefront/VendorHero.tsx
import Image from 'next/image';
import type { VendorStorefront } from '@/lib/api-client';

export function VendorHero({ vendor }: { vendor: VendorStorefront }) {
  const waUrl = `https://wa.me/${vendor.phone.replace(/\D/g, '')}`;

  return (
    <div className="bg-white border-b border-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-start gap-6">
          <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-gray-100 flex-shrink-0">
            {vendor.photoUrl ? (
              <Image src={vendor.photoUrl} alt={vendor.name} fill className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400 text-3xl font-bold">
                {vendor.name[0]}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-gray-900 truncate">{vendor.name}</h1>
            {vendor.category && (
              <span className="inline-block mt-1 px-2 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                {vendor.category.nameFr}
              </span>
            )}
            {vendor.quartier && (
              <p className="mt-1 text-sm text-gray-500">📍 {vendor.quartier}</p>
            )}
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              Contacter sur WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create ProductCard component**

```typescript
// apps/web/components/storefront/ProductCard.tsx
import Image from 'next/image';
import type { ProductPublic } from '@/lib/api-client';

export function ProductCard({ product }: { product: ProductPublic }) {
  const formattedPrice = product.price.toLocaleString('fr-FR') + ' FCFA';

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative aspect-square bg-gray-100">
        {product.images[0] ? (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 50vw, 33vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 text-4xl">
            🛍️
          </div>
        )}
        {product.stockStatus === 'out_of_stock' && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="text-white text-sm font-medium">Épuisé</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="font-medium text-gray-900 text-sm line-clamp-2">{product.name}</h3>
        <p className="mt-1 text-green-700 font-semibold text-sm">{formattedPrice}</p>
        <button
          disabled={product.stockStatus === 'out_of_stock'}
          className="mt-2 w-full py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Commander
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create ProductGrid component**

```typescript
// apps/web/components/storefront/ProductGrid.tsx
import { ProductCard } from './ProductCard';
import type { ProductPublic } from '@/lib/api-client';

export function ProductGrid({ products }: { products: ProductPublic[] }) {
  if (products.length === 0) {
    return (
      <div className="py-16 text-center text-gray-400">
        <p className="text-lg">Aucun produit disponible pour l'instant.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Create storefront page (ISR)**

```typescript
// apps/web/app/boutique/[slug]/page.tsx
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { VendorHero } from '@/components/storefront/VendorHero';
import { ProductGrid } from '@/components/storefront/ProductGrid';

export const revalidate = 300;

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  try {
    const vendor = await apiClient.getVendorBySlug(slug);
    return {
      title: `${vendor.name} — WA Commerce Bénin`,
      description: `Découvrez les produits de ${vendor.name}${vendor.quartier ? ` à ${vendor.quartier}` : ''}.`,
      openGraph: {
        title: vendor.name,
        description: `Boutique WhatsApp de ${vendor.name}`,
        images: vendor.photoUrl ? [vendor.photoUrl] : [],
      },
    };
  } catch {
    return { title: 'Boutique — WA Commerce' };
  }
}

export default async function StorefrontPage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let vendor, products;
  try {
    [vendor, products] = await Promise.all([
      apiClient.getVendorBySlug(slug),
      apiClient.getVendorProducts(slug),
    ]);
  } catch {
    notFound();
  }

  if (!vendor.isLive) notFound();

  const waUrl = `https://wa.me/${vendor.phone.replace(/\D/g, '')}`;

  return (
    <div className="min-h-screen bg-gray-50">
      <VendorHero vendor={vendor} />
      <div className="max-w-4xl mx-auto">
        <ProductGrid products={products} />
      </div>

      {/* Sticky mobile WhatsApp CTA */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200 md:hidden">
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3 bg-green-600 text-white font-semibold rounded-xl"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
          Commander sur WhatsApp
        </a>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create loading skeleton**

```typescript
// apps/web/app/boutique/[slug]/loading.tsx
export default function StorefrontLoading() {
  return (
    <div className="min-h-screen bg-gray-50 animate-pulse">
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-8 flex gap-6">
          <div className="w-24 h-24 rounded-2xl bg-gray-200 flex-shrink-0" />
          <div className="flex-1">
            <div className="h-7 bg-gray-200 rounded w-48 mb-2" />
            <div className="h-4 bg-gray-200 rounded w-24 mb-2" />
            <div className="h-4 bg-gray-200 rounded w-32" />
          </div>
        </div>
      </div>
      <div className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="aspect-square bg-gray-200" />
            <div className="p-3">
              <div className="h-4 bg-gray-200 rounded mb-1" />
              <div className="h-3 bg-gray-200 rounded w-20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/app/boutique apps/web/components/storefront apps/web/lib/api-client.ts
git commit -m "feat: add vendor storefront page with ISR, VendorHero, ProductGrid"
```

---

## Task 10: Dashboard WhatsApp Connect Page

**Files:**
- Create: `apps/web/app/dashboard/whatsapp/page.tsx`

- [ ] **Step 1: Create the WhatsApp connect page**

```typescript
// apps/web/app/dashboard/whatsapp/page.tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { apiClient } from '@/lib/api-client';

type State = 'idle' | 'connecting' | 'polling_qr' | 'connected' | 'error';

export default function WhatsappConnectPage() {
  const { getToken } = useAuth();
  const [state, setState] = useState<State>('idle');
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pollStatus = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    try {
      const { state: connState } = await apiClient.getWhatsappStatus(token);
      if (connState === 'open') {
        setState('connected');
        return;
      }
      const { qr: qrData } = await apiClient.getWhatsappQr(token);
      setQr(qrData);
    } catch {
      // keep polling
    }
  }, [getToken]);

  useEffect(() => {
    if (state !== 'polling_qr') return;
    const interval = setInterval(pollStatus, 3000);
    return () => clearInterval(interval);
  }, [state, pollStatus]);

  async function handleConnect() {
    setState('connecting');
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await apiClient.connectWhatsapp(token);
      setState('polling_qr');
    } catch (err) {
      setError((err as Error).message);
      setState('error');
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Connecter WhatsApp</h1>
      <p className="text-gray-500 mb-8">
        Connectez votre WhatsApp Business pour importer automatiquement votre catalogue de produits.
      </p>

      {state === 'idle' && (
        <button
          onClick={handleConnect}
          className="w-full py-3 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 transition-colors"
        >
          Connecter WhatsApp
        </button>
      )}

      {state === 'connecting' && (
        <div className="text-center py-8 text-gray-500">
          <div className="animate-spin w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full mx-auto mb-4" />
          Création de la session...
        </div>
      )}

      {state === 'polling_qr' && (
        <div className="text-center">
          {qr ? (
            <>
              <p className="text-sm text-gray-600 mb-4">
                Ouvrez WhatsApp → Appareils connectés → Scanner ce QR code
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="QR Code WhatsApp" className="mx-auto rounded-xl border border-gray-200 w-64 h-64" />
              <p className="mt-4 text-xs text-gray-400 animate-pulse">En attente du scan...</p>
            </>
          ) : (
            <div className="py-8 text-gray-500">
              <div className="animate-spin w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full mx-auto mb-4" />
              Génération du QR code...
            </div>
          )}
        </div>
      )}

      {state === 'connected' && (
        <div className="text-center py-8">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">WhatsApp connecté !</h2>
          <p className="text-gray-500">
            Votre catalogue est en cours d'importation. Votre boutique sera en ligne dans quelques minutes.
          </p>
        </div>
      )}

      {state === 'error' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700">
          <p className="font-medium">Erreur de connexion</p>
          <p className="text-sm mt-1">{error}</p>
          <button
            onClick={() => setState('idle')}
            className="mt-3 text-sm font-medium underline"
          >
            Réessayer
          </button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Add link to dashboard home page**

Update `apps/web/app/dashboard/page.tsx` — replace the "Connecter WhatsApp" button:

```typescript
// apps/web/app/dashboard/page.tsx
import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';

export default async function DashboardPage() {
  await auth();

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
        <Link
          href="/dashboard/whatsapp"
          className="inline-block bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
        >
          Connecter WhatsApp
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/dashboard/whatsapp apps/web/app/dashboard/page.tsx
git commit -m "feat: add dashboard WhatsApp connect page with QR code polling"
```

---

## Task 11: Run Full Test Suite + Tag v0.2.0

- [ ] **Step 1: Run all API tests**

```bash
cd apps/api && pnpm test
```

Expected output:
```
PASS src/auth/clerk.guard.spec.ts
PASS src/vendor/vendor.controller.spec.ts
PASS src/media/media.service.spec.ts
PASS src/product/product.service.spec.ts
PASS src/whatsapp/whatsapp.service.spec.ts
PASS src/catalog/catalog.service.spec.ts

Test Suites: 6 passed, 6 total
Tests:       14 passed, 14 total
```

- [ ] **Step 2: Verify Next.js builds without errors**

```bash
cd apps/web && pnpm build 2>&1 | tail -10
```

Expected: Build completes. No TypeScript errors.

- [ ] **Step 3: Final commit and tag**

```bash
git add -A
git commit -m "feat: v0.2 complete — WhatsApp connect, catalog sync, vendor storefront"
git tag v0.2.0
git push origin main --tags
```

---

## Self-Review

**Spec coverage check:**
- [x] Evolution API instance create → Task 4 + 5
- [x] QR code polling → Task 5 (controller) + 10 (frontend)
- [x] `connection.update` webhook → Task 5 (webhook controller)
- [x] `sync-wa-catalog` BullMQ job queued on connect → Task 5
- [x] Catalog fetch + image upload + product upsert → Task 6
- [x] `checkAndSetLive` after sync → Task 3 + 6
- [x] Personal WA fallback (no catalog) → handled by `fetchCatalog` returning `[]`
- [x] Vendor storefront ISR `/boutique/[slug]` → Task 9
- [x] VendorHero with photo, name, category, quartier, WhatsApp button → Task 9
- [x] ProductGrid + ProductCard with FCFA price → Task 9
- [x] Sticky mobile WhatsApp CTA → Task 9
- [x] OpenGraph meta per storefront → Task 9
- [x] `isLive = false` vendors return 404 → Task 9

**No placeholders found.**

**Type consistency confirmed:** `VendorStorefront`, `ProductPublic`, `apiClient.*` methods used consistently across Tasks 8, 9, 10.
