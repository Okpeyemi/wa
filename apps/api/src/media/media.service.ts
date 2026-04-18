import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }

  async uploadFromUrl(url: string, folder: string): Promise<string | null> {
    try {
      const result = await cloudinary.uploader.upload(url, {
        folder,
        transformation: [{ fetch_format: 'auto', quality: 'auto', width: 800 }],
      });
      return result.secure_url;
    } catch (err) {
      this.logger.warn(`Failed to upload image from ${url}: ${(err as Error).message}`);
      return null;
    }
  }

  async uploadFromBuffer(buffer: Buffer, folder: string): Promise<string | null> {
    try {
      const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        cloudinary.uploader.upload_stream({ folder }, (error, result) => {
          if (error || !result) reject(error ?? new Error('upload_stream returned no result'));
          else resolve(result);
        }).end(buffer);
      });
      return result.secure_url;
    } catch (err) {
      this.logger.warn(`Failed to upload buffer: ${(err as Error).message}`);
      return null;
    }
  }
}
