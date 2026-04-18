import { Test, TestingModule } from '@nestjs/testing';
import { WhatsappService } from './whatsapp.service';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

jest.mock('@wa-commerce/db', () => ({
  prisma: {
    vendor: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { prisma } from '@wa-commerce/db';
const mockPrisma = prisma as jest.Mocked<typeof prisma>;

describe('WhatsappService', () => {
  let service: WhatsappService;

  beforeEach(async () => {
    process.env.EVOLUTION_API_URL = 'http://localhost:8080';
    process.env.EVOLUTION_API_KEY = 'test-key';
    const module: TestingModule = await Test.createTestingModule({
      providers: [WhatsappService],
    }).compile();
    service = module.get<WhatsappService>(WhatsappService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('createInstance calls Evolution API with correct payload', async () => {
    mockedAxios.post = jest.fn().mockResolvedValue({
      data: { instance: { instanceName: 'vendor-v1', status: 'created' } },
    });
    (mockPrisma.vendor.update as jest.Mock) = jest.fn().mockResolvedValue({});

    await service.createInstance('v1', '+22961000000');

    expect(mockedAxios.post).toHaveBeenCalledWith(
      'http://localhost:8080/instance/create',
      expect.objectContaining({ instanceName: 'vendor-v1' }),
      expect.objectContaining({ headers: { apikey: 'test-key' } }),
    );
  });

  it('getQrCode returns base64 string', async () => {
    mockedAxios.get = jest.fn().mockResolvedValue({
      data: { base64: 'data:image/png;base64,abc123' },
    });

    const qr = await service.getQrCode('vendor-v1');
    expect(qr).toBe('data:image/png;base64,abc123');
  });

  it('getQrCode returns null when instance not ready', async () => {
    mockedAxios.get = jest.fn().mockRejectedValue({ response: { status: 404 } });
    const qr = await service.getQrCode('vendor-v1');
    expect(qr).toBeNull();
  });
});
