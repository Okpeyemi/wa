import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@wa-commerce/db';
import { CreateVendorDto, UpdateVendorDto, Vendor } from '@wa-commerce/types';
import { slugify } from '../utils/slugify';

@Injectable()
export class VendorService {
  async findByClerkUserId(clerkUserId: string): Promise<Vendor> {
    const vendor = await prisma.vendor.findUnique({ where: { clerkUserId } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor as unknown as Vendor;
  }

  async findBySlug(slug: string): Promise<Vendor> {
    const vendor = await prisma.vendor.findUnique({ where: { slug } });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor as unknown as Vendor;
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
    }) as unknown as Promise<Vendor>;
  }

  async update(id: string, dto: UpdateVendorDto): Promise<Vendor> {
    return prisma.vendor.update({
      where: { id },
      data: dto,
    }) as unknown as Promise<Vendor>;
  }

  async findBySlugWithCategory(slug: string) {
    const vendor = await prisma.vendor.findUnique({
      where: { slug },
      include: { category: true },
    });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor;
  }
}
