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
