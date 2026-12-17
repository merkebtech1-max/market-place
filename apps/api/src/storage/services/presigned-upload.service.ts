import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  STORAGE_IMAGE_EXTENSIONS,
  type AllowedStorageImageType,
} from '../constants/storage-image.constants.js';
import { storageScopePrefix, type StorageScope } from '../storage-scope.js';
import { R2ClientService } from './r2-client.service.js';

/** Presigned URL expiry in seconds. */
const PRESIGNED_URL_EXPIRY_SECONDS = 300; // 5 minutes

export interface PresignedUploadResult {
  /** Short-lived PUT URL the frontend uses to upload directly to R2. */
  uploadUrl: string;
  /** Stable key the backend later uses to locate and verify the object. */
  storageKey: string;
}

/**
 * Generates presigned PUT URLs so the frontend can upload directly to R2
 * without any credentials touching the client.
 */
@Injectable()
export class PresignedUploadService {
  private readonly logger = new Logger(PresignedUploadService.name);

  constructor(private readonly r2: R2ClientService) {}

  async generateUploadUrl(
    scope: StorageScope,
    contentType: AllowedStorageImageType,
    fileSize: number,
  ): Promise<PresignedUploadResult> {
    const extension = STORAGE_IMAGE_EXTENSIONS[contentType];
    const storageKey = `${storageScopePrefix(scope)}${randomUUID()}.${extension}`;

    try {
      const command = new PutObjectCommand({
        Bucket: this.r2.bucket,
        Key: storageKey,
        ContentType: contentType,
        ContentLength: fileSize,
      });

      const uploadUrl = await getSignedUrl(this.r2.client, command, {
        expiresIn: PRESIGNED_URL_EXPIRY_SECONDS,
      });

      this.logger.log(
        `Presigned URL generated: scope=${scope.kind}, ownerId=${scope.ownerId}, storageKey=${storageKey}`,
      );

      return { uploadUrl, storageKey };
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned URL for ${scope.kind}/${scope.ownerId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Could not generate upload URL. Please try again.',
      );
    }
  }
}
