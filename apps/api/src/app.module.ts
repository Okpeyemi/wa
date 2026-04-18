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
