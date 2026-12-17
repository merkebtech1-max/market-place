import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import {
  ALLOWED_STORAGE_IMAGE_TYPES,
  MAX_LISTING_IMAGE_SIZE,
} from '../constants/storage-image.constants.js';
import { isStorageKeyForScope, type StorageScope } from '../storage-scope.js';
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
 * Current checks: key ownership, object existence, declared content type and
 * size (HeadObject), plus the real file signature from a small byte range.
 * Signature checking prevents arbitrary bytes uploaded as "image/jpeg" from
 * being accepted. Dimensions are not decoded here; sharp remains future work.
 */
@Injectable()
export class VerifyUploadService {
  private readonly logger = new Logger(VerifyUploadService.name);

  constructor(private readonly r2: R2ClientService) {}

  /**
   * Verifies the object exists in R2, belongs to the expected scope (listing
   * or profile), and passes content-type and size checks.
   *
   * @throws BadRequestException when the object is missing or invalid.
   * @throws InternalServerErrorException on unexpected R2 errors.
   */
  async verifyObject(
    storageKey: string,
    scope: StorageScope,
    maxSize: number = MAX_LISTING_IMAGE_SIZE,
  ): Promise<VerifiedObjectInfo> {
    // Confirm the key belongs to the declared owner (guards against key
    // substitution attacks where a user confirms a key from another scope).
    if (!isStorageKeyForScope(storageKey, scope)) {
      throw new BadRequestException(
        'The storage key does not belong to the specified owner.',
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

    if (!contentType || !(ALLOWED_STORAGE_IMAGE_TYPES as readonly string[]).includes(contentType)) {
      throw new BadRequestException(
        `Unsupported file type: ${contentType ?? 'unknown'}. Allowed types: ${ALLOWED_STORAGE_IMAGE_TYPES.join(', ')}.`,
      );
    }

    const size = contentLength ?? 0;
    if (size === 0) {
      throw new BadRequestException('The uploaded file appears to be empty.');
    }
    if (size > maxSize) {
      throw new BadRequestException(
        `File exceeds the maximum allowed size of ${maxSize / (1024 * 1024)} MB.`,
      );
    }

    // Metadata can be forged by the uploader. Read the first bytes and check
    // the actual file signature against the declared content type.
    try {
      const response = await this.r2.client.send(
        new GetObjectCommand({
          Bucket: this.r2.bucket,
          Key: storageKey,
          Range: 'bytes=0-11',
        }),
      );
      const bytes = response.Body
        ? await response.Body.transformToByteArray()
        : new Uint8Array();
      if (!hasImageSignature(bytes, contentType)) {
        throw new BadRequestException(
          'The uploaded file does not match its declared image type.',
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error(
        `Signature check failed for storageKey=${storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Could not verify the uploaded file. Please try again.',
      );
    }

    this.logger.log(
      `Object verified: storageKey=${storageKey}, contentType=${contentType}, size=${size}`,
    );

    return { contentType, size };
  }
}

/** Checks magic bytes for the three formats accepted by the storage module. */
function hasImageSignature(bytes: Uint8Array, contentType: string): boolean {
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...bytes.subarray(start, end));

  switch (contentType) {
    case 'image/jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/png':
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        ascii(1, 4) === 'PNG' &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case 'image/webp':
      return bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
    default:
      return false;
  }
}
