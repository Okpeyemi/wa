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
