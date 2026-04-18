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
