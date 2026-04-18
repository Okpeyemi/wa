import { Test, TestingModule } from '@nestjs/testing';
import { VendorController } from './vendor.controller';
import { VendorService } from './vendor.service';

const mockVendorService = {
  findByClerkUserId: jest.fn(),
  create: jest.fn(),
};

describe('VendorController', () => {
  let controller: VendorController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VendorController],
      providers: [{ provide: VendorService, useValue: mockVendorService }],
    }).compile();

    controller = module.get<VendorController>(VendorController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getMe returns vendor for authenticated user', async () => {
    const mockVendor = { id: '1', name: 'Test Vendor', clerkUserId: 'user_abc' };
    mockVendorService.findByClerkUserId.mockResolvedValue(mockVendor);

    const result = await controller.getMe({ auth: { sub: 'user_abc' } });
    expect(result).toEqual(mockVendor);
    expect(mockVendorService.findByClerkUserId).toHaveBeenCalledWith('user_abc');
  });
});
