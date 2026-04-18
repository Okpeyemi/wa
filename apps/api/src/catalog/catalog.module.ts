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
