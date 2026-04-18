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

jest.mock('@wa-commerce/db', () => ({
  prisma: {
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
  },
}));

import { prisma } from '@wa-commerce/db';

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
    (prisma.vendor.findUnique as jest.Mock).mockResolvedValue({ id: 'v1', slug: 'chez-koffi' });
    (prisma.product.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1', name: 'Pagne wax', price: 5000, vendorId: 'v1' },
    ]);

    const result = await service.findByVendorSlug('chez-koffi');
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Pagne wax');
  });

  it('findByVendorSlug throws NotFoundException for unknown vendor', async () => {
    (prisma.vendor.findUnique as jest.Mock).mockResolvedValue(null);
    await expect(service.findByVendorSlug('unknown')).rejects.toThrow(NotFoundException);
  });
});
