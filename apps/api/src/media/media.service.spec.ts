import { Test, TestingModule } from '@nestjs/testing';
import { MediaService } from './media.service';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload: jest.fn(),
    },
  },
}));

import { v2 as cloudinary } from 'cloudinary';

describe('MediaService', () => {
  let service: MediaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MediaService],
    }).compile();
    service = module.get<MediaService>(MediaService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('uploadFromUrl returns secure_url', async () => {
    (cloudinary.uploader.upload as jest.Mock).mockResolvedValue({
      secure_url: 'https://res.cloudinary.com/test/image.webp',
      public_id: 'wa-commerce/products/img1',
    });

    const result = await service.uploadFromUrl(
      'https://example.com/img.jpg',
      'wa-commerce/products/vendor1',
    );

    expect(result).toBe('https://res.cloudinary.com/test/image.webp');
    expect(cloudinary.uploader.upload).toHaveBeenCalledWith(
      'https://example.com/img.jpg',
      expect.objectContaining({ folder: 'wa-commerce/products/vendor1' }),
    );
  });

  it('uploadFromUrl returns null on error', async () => {
    (cloudinary.uploader.upload as jest.Mock).mockRejectedValue(new Error('network'));
    const result = await service.uploadFromUrl('https://bad.url/img.jpg', 'folder');
    expect(result).toBeNull();
  });
});
