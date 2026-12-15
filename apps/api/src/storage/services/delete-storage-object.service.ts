import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { R2ClientService } from './r2-client.service.js';

/**
 * Deletes a single object from R2. Designed to be reused by any service that
 * needs to remove storage objects (image deletion, orphan cleanup, etc.).
 *
 * Missing objects are treated as a successful deletion — R2 returns 204 for
 * both present and absent keys, consistent with S3 semantics.
 */
@Injectable()
export class DeleteStorageObjectService {
  private readonly logger = new Logger(DeleteStorageObjectService.name);

  constructor(private readonly r2: R2ClientService) {}

  async delete(storageKey: string): Promise<void> {
    try {
      await this.r2.client.send(
        new DeleteObjectCommand({ Bucket: this.r2.bucket, Key: storageKey }),
      );
      this.logger.log(`Deleted R2 object: storageKey=${storageKey}`);
    } catch (error) {
      this.logger.error(
        `Failed to delete R2 object: storageKey=${storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Failed to delete the storage object. Please try again.',
      );
    }
  }

  /**
   * Best-effort deletion that swallows errors. Useful for cleanup paths
   * where the primary operation has already succeeded.
   */
  async deleteSilently(storageKey: string): Promise<void> {
    try {
      await this.delete(storageKey);
    } catch (error) {
      this.logger.error(
        `[CLEANUP] Silent delete failed for storageKey=${storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
