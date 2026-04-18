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
