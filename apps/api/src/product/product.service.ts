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
