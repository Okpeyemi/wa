import { Test, TestingModule } from '@nestjs/testing';
import { CatalogService } from './catalog.service';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import { MediaService } from '../media/media.service';
import { ProductService } from '../product/product.service';

const mockWhatsapp = { fetchCatalog: jest.fn(), instanceName: jest.fn() };
const mockMedia = { uploadFromUrl: jest.fn() };
const mockProduct = { upsertFromCatalog: jest.fn(), checkAndSetLive: jest.fn() };

jest.mock('@wa-commerce/db', () => ({
  prisma: { vendor: { findUnique: jest.fn() } },
}));
import { prisma } from '@wa-commerce/db';

describe('CatalogService', () => {
  let service: CatalogService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CatalogService,
        { provide: WhatsappService, useValue: mockWhatsapp },
        { provide: MediaService, useValue: mockMedia },
        { provide: ProductService, useValue: mockProduct },
      ],
    }).compile();
    service = module.get<CatalogService>(CatalogService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('syncVendorCatalog uploads images and upserts products', async () => {
    (prisma.vendor.findUnique as jest.Mock).mockResolvedValue({
      id: 'v1',
      whatsappSessionId: 'vendor-v1',
    });
    mockWhatsapp.instanceName.mockReturnValue('vendor-v1');
    mockWhatsapp.fetchCatalog.mockResolvedValue([
      { id: 'c1', name: 'Pagne wax', price: 5000, imageUrl: 'https://wa.img/1.jpg' },
      { id: 'c2', name: 'Attiéké', price: 800, imageUrl: null },
    ]);
    mockMedia.uploadFromUrl.mockResolvedValue('https://res.cloudinary.com/img.webp');
    mockProduct.upsertFromCatalog.mockResolvedValue({ id: 'p1' });
    mockProduct.checkAndSetLive.mockResolvedValue(undefined);

    await service.syncVendorCatalog('v1');

    expect(mockWhatsapp.fetchCatalog).toHaveBeenCalledWith('vendor-v1');
    expect(mockProduct.upsertFromCatalog).toHaveBeenCalledTimes(2);
    expect(mockProduct.checkAndSetLive).toHaveBeenCalledWith('v1');
  });

  it('syncVendorCatalog exits early when vendor has no session', async () => {
    (prisma.vendor.findUnique as jest.Mock).mockResolvedValue({
      id: 'v1',
      whatsappSessionId: null,
    });
    await service.syncVendorCatalog('v1');
    expect(mockWhatsapp.fetchCatalog).not.toHaveBeenCalled();
  });
});
