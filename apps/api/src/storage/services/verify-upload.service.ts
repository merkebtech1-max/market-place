import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { HeadObjectCommand } from '@aws-sdk/client-s3';
import {
  ALLOWED_LISTING_IMAGE_TYPES,
  MAX_LISTING_IMAGE_SIZE,
} from '../../../listings/constants/listing-image.constants.js';
import { R2ClientService } from './r2-client.service.js';

export interface VerifiedObjectInfo {
  contentType: string;
  size: number;
}

/**
 * Confirms that an object was actually uploaded to R2 after a presigned URL
 * was issued. Generating a presigned URL does not guarantee an upload
 * succeeded, so callers must verify before persisting metadata.
 *
 * Current checks: key ownership, object existence, declared content type,
 * and file size. These rely on R2 object metadata (HeadObject).
 *
 * TODO: Add actual image content validation.
 * HeadObject checks metadata only — a client can upload arbitrary bytes while
 * declaring the content type as image/jpeg. Future work should fetch a
 * byte range from the object (GetObject with Range: bytes=0-11) and verify the
 * file signature (magic bytes) against the declared type, then optionally
 * decode the image with a library such as sharp to confirm it is well-formed.
 */
@Injectable()
export class VerifyUploadService {
  private readonly logger = new Logger(VerifyUploadService.name);

  constructor(private readonly r2: R2ClientService) {}

  /**
   * Verifies the object exists in R2, belongs to the expected listing, and
   * passes content-type and size checks.
   *
   * @throws BadRequestException when the object is missing or invalid.
   * @throws InternalServerErrorException on unexpected R2 errors.
   */
  async verifyObject(
    storageKey: string,
    expectedListingId: string,
  ): Promise<VerifiedObjectInfo> {
    // Confirm the key belongs to the declared listing (guards against key
    // substitution attacks where a user confirms a key from a different listing).
    if (!storageKey.startsWith(`listings/${expectedListingId}/`)) {
      throw new BadRequestException(
        'The storage key does not belong to the specified listing.',
      );
    }

    let contentType: string | undefined;
    let contentLength: number | undefined;

    try {
      const response = await this.r2.client.send(
        new HeadObjectCommand({ Bucket: this.r2.bucket, Key: storageKey }),
      );
      contentType = response.ContentType;
      contentLength = response.ContentLength;
    } catch (error: any) {
      if (error?.name === 'NotFound' || error?.$metadata?.httpStatusCode === 404) {
        this.logger.warn(`Object not found in R2: storageKey=${storageKey}`);
        throw new BadRequestException(
          'The uploaded file could not be found. Please upload the file and try again.',
        );
      }

      this.logger.error(
        `HeadObject failed for storageKey=${storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Could not verify the uploaded file. Please try again.',
      );
    }

    if (!contentType || !(ALLOWED_LISTING_IMAGE_TYPES as readonly string[]).includes(contentType)) {
      throw new BadRequestException(
        `Unsupported file type: ${contentType ?? 'unknown'}. Allowed types: ${ALLOWED_LISTING_IMAGE_TYPES.join(', ')}.`,
      );
    }

    const size = contentLength ?? 0;
    if (size === 0) {
      throw new BadRequestException('The uploaded file appears to be empty.');
    }
    if (size > MAX_LISTING_IMAGE_SIZE) {
      throw new BadRequestException(
        `File exceeds the maximum allowed size of ${MAX_LISTING_IMAGE_SIZE / (1024 * 1024)} MB.`,
      );
    }

    this.logger.log(
      `Object verified: storageKey=${storageKey}, contentType=${contentType}, size=${size}`,
    );

    return { contentType, size };
  }
}
