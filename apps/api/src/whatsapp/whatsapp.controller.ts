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
