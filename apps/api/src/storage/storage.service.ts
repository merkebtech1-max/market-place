import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { R2ClientService } from './services/r2-client.service.js';

/**
 * Central facade for R2 storage operations.
 * Handles server-side uploads and deletes. Presigned URL generation and
 * verification live in their own dedicated services.
 */
@Injectable()
export class StorageService {
  constructor(private readonly r2: R2ClientService) {}

  async upload(storageKey: string, buffer: Buffer, contentType: string): Promise<void> {
    try {
      await this.r2.client.send(
        new PutObjectCommand({
          Bucket: this.r2.bucket,
          Key: storageKey,
          Body: buffer,
          ContentType: contentType,
        }),
      );
    } catch {
      throw new InternalServerErrorException('Failed to upload file.');
    }
  }

  async delete(storageKey: string): Promise<void> {
    try {
      await this.r2.client.send(
        new DeleteObjectCommand({ Bucket: this.r2.bucket, Key: storageKey }),
      );
    } catch {
      throw new InternalServerErrorException('Failed to delete file.');
    }
  }
}
