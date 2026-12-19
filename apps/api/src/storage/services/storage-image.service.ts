import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ListingStatus } from '../../generated/prisma/enums.js';
import { ListingImageModel } from '../../generated/prisma/models/ListingImage.js';
import { Prisma } from '../../generated/prisma/client.js';
import { MAX_LISTING_IMAGES } from '../constants/storage-image.constants.js';
import { hasActiveTransaction } from '../../common/helpers/listing-transaction.js';
import { listingScope } from '../storage-scope.js';
import { PresignedUploadService, PresignedUploadResult } from './presigned-upload.service.js';
import { VerifyUploadService } from './verify-upload.service.js';
import { DeleteStorageObjectService } from './delete-storage-object.service.js';
import { CreateUploadUrlDto } from '../dto/create-upload-url.dto.js';
import { ConfirmUploadDto } from '../dto/confirm-upload.dto.js';
import { ReorderStorageImagesDto } from '../dto/reorder-storage-images.dto.js';

export interface RequestUploadUrlResult extends PresignedUploadResult {}

/**
 * Owns all business logic for the storage image lifecycle:
 * - Authorisation and listing ownership checks
 * - Image count enforcement (concurrent-safe at confirmation)
 * - Presigned URL generation
 * - Upload verification and idempotent metadata persistence
 * - Image deletion with position compaction
 */
@Injectable()
export class StorageImageService {
  private readonly logger = new Logger(StorageImageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly presignedUpload: PresignedUploadService,
    private readonly verifyUpload: VerifyUploadService,
    private readonly deleteObject: DeleteStorageObjectService,
  ) {}

  // ─── Request presigned upload URL ──────────────────────────────────────────

  async requestUploadUrl(
    dto: CreateUploadUrlDto,
    userId: string,
  ): Promise<RequestUploadUrlResult> {
    this.logger.log(
      `[START] requestUploadUrl — userId=${userId}, listingId=${dto.listingId}`,
    );

    await this.assertEditableAndOwned(dto.listingId, userId);

    // Optimistic count check — prevents issuing a URL when the limit is already
    // reached. The authoritative enforcement happens inside the confirmUpload
    // transaction after acquiring a row lock.
    const existingCount = await this.prisma.listingImage.count({
      where: { listingId: dto.listingId },
    });
    if (existingCount >= MAX_LISTING_IMAGES) {
      throw new BadRequestException(
        `A listing can have at most ${MAX_LISTING_IMAGES} images.`,
      );
    }

    const result = await this.presignedUpload.generateUploadUrl(
      listingScope(dto.listingId),
      dto.contentType,
      dto.fileSize,
    );

    this.logger.log(`[SUCCESS] requestUploadUrl — storageKey=${result.storageKey}`);
    return result;
  }

  // ─── Confirm upload ─────────────────────────────────────────────────────────

  async confirmUpload(
    dto: ConfirmUploadDto,
    userId: string,
  ): Promise<ListingImageModel> {
    this.logger.log(
      `[START] confirmUpload — userId=${userId}, listingId=${dto.listingId}, storageKey=${dto.storageKey}`,
    );

    // Ownership check before touching R2 — the caller must own the listing the
    // storageKey claims to belong to. Done before verifyObject so we don't
    // issue HeadObject requests for keys the user has no rights to.
    await this.assertEditableAndOwned(dto.listingId, userId);

    // Idempotency: if this storageKey is already recorded for this listing,
    // return the existing row immediately without hitting R2 or the database
    // again. This handles duplicate confirmation requests (e.g. a retry before
    // the first response arrived) safely and cheaply.
    const existing = await this.prisma.listingImage.findFirst({
      where: { listingId: dto.listingId, storageKey: dto.storageKey },
    });
    if (existing) {
      this.logger.log(
        `[IDEMPOTENT] confirmUpload — storageKey already recorded, returning existing imageId=${existing.id}`,
      );
      return existing;
    }

    // Verify the object exists in R2 and passes content-type/size checks.
    // verifyObject also re-confirms the key prefix belongs to this listing,
    // guarding against key substitution (a user supplying a valid key from a
    // different listing they own or don't own).
    await this.verifyUpload.verifyObject(dto.storageKey, listingScope(dto.listingId));

    // Concurrent-safe insertion: lock the listing row so simultaneous
    // confirmUpload calls are serialised. We re-count after acquiring the lock
    // to close the TOCTOU gap — two requests both passing the optimistic check
    // in requestUploadUrl would otherwise both insert successfully.
    let image: ListingImageModel;
    try {
      image = await this.prisma.$transaction(async (tx) => {
        // Reservation creation updates this same row. Taking the lock first
        // serializes confirmation against reservation creation.
        await this.lockListing(tx, dto.listingId);
        await this.assertEditableAndOwned(dto.listingId, userId, tx);

        // Re-check idempotency inside the lock. The pre-transaction check
        // handles the common case cheaply, but two simultaneous requests can
        // both pass it and both reach this point. The second one will find the
        // row the first just inserted and return it instead of inserting again.
        const duplicate = await tx.listingImage.findFirst({
          where: { listingId: dto.listingId, storageKey: dto.storageKey },
        });
        if (duplicate) {
          this.logger.log(
            `[IDEMPOTENT] confirmUpload (inside lock) — storageKey already recorded, returning existing imageId=${duplicate.id}`,
          );
          return duplicate;
        }

        const count = await tx.listingImage.count({
          where: { listingId: dto.listingId },
        });

        if (count >= MAX_LISTING_IMAGES) {
          throw new BadRequestException(
            `A listing can have at most ${MAX_LISTING_IMAGES} images.`,
          );
        }

        return tx.listingImage.create({
          data: {
            listingId: dto.listingId,
            storageKey: dto.storageKey,
            position: count,
          },
        });
      });
    } catch (error) {
      if (error instanceof BadRequestException) {
        // Image limit was exceeded after acquiring the lock — the uploaded
        // object is now unneeded. Clean it up before surfacing the error.
        await this.deleteObject.deleteSilently(dto.storageKey);
        throw error;
      }

      // P2002 — unique constraint violation on storageKey.
      // This should not normally be reachable: the idempotency checks inside
      // and outside the lock mean a duplicate insert is caught before it
      // reaches the database. If it does fire (e.g. a constraint added after
      // the in-memory check ran), we distinguish two cases:
      //   • Same listing  → treat as idempotent, return the existing row.
      //   • Different record → the key is already in use elsewhere, conflict.
      if (isPrismaError(error, 'P2002')) {
        const claimed = await this.prisma.listingImage.findUnique({
          where: { storageKey: dto.storageKey },
        });

        if (claimed && claimed.listingId === dto.listingId) {
          this.logger.warn(
            `[P2002-IDEMPOTENT] storageKey already recorded for this listing — returning existing imageId=${claimed.id}`,
          );
          return claimed;
        }

        this.logger.warn(
          `[P2002-CONFLICT] storageKey already belongs to a different record: storageKey=${dto.storageKey}`,
        );
        throw new ConflictException(
          'This storage key is already in use. Please request a new upload URL.',
        );
      }

      // Any other failure (DB connectivity, constraint, etc.) — we cannot
      // reliably determine whether the transaction committed before the
      // connection dropped. Deleting the R2 object here could remove a file
      // that the DB actually recorded, leaving a broken reference. The
      // scheduled orphan cleanup will remove it if no DB record exists.
      this.logger.error(
        `[ERROR] DB insert failed after upload verification — potential orphaned R2 object: storageKey=${dto.storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to save the image at this time. Please try again.',
      );
    }

    this.logger.log(
      `[SUCCESS] confirmUpload — imageId=${image.id}, position=${image.position}`,
    );
    return image;
  }

  // ─── Delete image ───────────────────────────────────────────────────────────

  async deleteImage(imageId: string, userId: string): Promise<void> {
    this.logger.log(`[START] deleteImage — imageId=${imageId}, userId=${userId}`);

    // The storageKey is read from the DB, not supplied by the client —
    // no risk of an arbitrary key being targeted for deletion.
    const image = await this.prisma.listingImage.findUnique({
      where: { id: imageId },
      select: { id: true, listingId: true, storageKey: true },
    });
    if (!image) {
      throw new NotFoundException(`Image ${imageId} not found.`);
    }

    await this.assertEditableAndOwned(image.listingId, userId);

    // DB deletion and position compaction run in a single transaction so the
    // listing never has a gap in its position sequence. The count is checked
    // inside the transaction after the row lock to prevent a race where two
    // concurrent deletions both remove the last remaining photo.
    try {
      await this.prisma.$transaction(async (tx) => {
        // Use the same Listing row lock as reservation creation, then recheck
        // transaction eligibility while that lock is held.
        await this.lockListing(tx, image.listingId);
        const currentStatus = await this.assertEditableAndOwned(
          image.listingId,
          userId,
          tx,
        );

        // Idempotency: a concurrent request may have already deleted this row
        // by the time we acquire the lock. If it's gone, the caller's intent
        // is fulfilled — return cleanly rather than surfacing a confusing error.
        const still = await tx.listingImage.findUnique({
          where: { id: imageId },
          select: { id: true },
        });
        if (!still) {
          this.logger.warn(
            `[IDEMPOTENT] deleteImage — image already deleted by concurrent request: imageId=${imageId}`,
          );
          return;
        }

        // Drafts may reach zero photos while being assembled, but a published
        // listing must always keep at least one. Re-read the status inside the
        // lock so a concurrent publish/delete cannot slip past this check.
        if (currentStatus !== ListingStatus.DRAFT) {
          const count = await tx.listingImage.count({
            where: { listingId: image.listingId },
          });
          if (count <= 1) {
            throw new BadRequestException(
              'A published listing must keep at least one photo.',
            );
          }
        }

        await tx.listingImage.delete({ where: { id: imageId } });

        const remaining = await tx.listingImage.findMany({
          where: { listingId: image.listingId },
          orderBy: { position: 'asc' },
          select: { id: true },
        });
        for (let i = 0; i < remaining.length; i++) {
          await tx.listingImage.update({
            where: { id: remaining[i].id },
            data: { position: i },
          });
        }
      });
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      this.logger.error(
        `[ERROR] deleteImage transaction failed: imageId=${imageId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to delete the image at this time. Please try again.',
      );
    }

    // R2 deletion happens after the transaction commits. If it fails, the DB
    // record is already gone — log the orphan for future cleanup.
    // We do not re-throw: the user's intent has succeeded at the data layer.
    await this.deleteObject.delete(image.storageKey).catch((error) => {
      this.logger.error(
        `[ORPHAN] R2 object not deleted after DB record removed — requires manual cleanup: storageKey=${image.storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
    });

    this.logger.log(
      `[SUCCESS] deleteImage — imageId=${imageId}, storageKey=${image.storageKey}`,
    );
  }

  // ─── Reorder images ────────────────────────────────────────────────────────

  async reorderImages(
    dto: ReorderStorageImagesDto,
    userId: string,
  ): Promise<ListingImageModel[]> {
    this.logger.log(
      `[START] reorderImages — listingId=${dto.listingId}, userId=${userId}`,
    );

    await this.assertEditableAndOwned(dto.listingId, userId);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockListing(tx, dto.listingId);
        await this.assertEditableAndOwned(dto.listingId, userId, tx);

        const existing = await tx.listingImage.findMany({
          where: { listingId: dto.listingId },
          orderBy: { position: 'asc' },
        });

        if (existing.length === 0) {
          throw new BadRequestException('This listing has no images to reorder.');
        }
        if (dto.imageIds.length !== existing.length) {
          throw new BadRequestException(
            'The new order must include every image of the listing exactly once.',
          );
        }

        const existingIds = new Set(existing.map((image) => image.id));
        if (new Set(dto.imageIds).size !== dto.imageIds.length) {
          throw new BadRequestException('The new order contains duplicate images.');
        }
        for (const imageId of dto.imageIds) {
          if (!existingIds.has(imageId)) {
            throw new BadRequestException(
              `Image with ID ${imageId} is not part of this listing.`,
            );
          }
        }

        const updated: ListingImageModel[] = [];
        for (let position = 0; position < dto.imageIds.length; position += 1) {
          const image = await tx.listingImage.update({
            where: { id: dto.imageIds[position] },
            data: { position },
          });
          updated.push(image);
        }

        this.logger.log(
          `[SUCCESS] reorderImages — listingId=${dto.listingId}, count=${updated.length}`,
        );
        return updated;
      });
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      this.logger.error(
        `[ERROR] reorderImages failed — listingId=${dto.listingId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to reorder the images at this time. Please try again.',
      );
    }
  }

  // ─── Shared helpers ─────────────────────────────────────────────────────────

  private async assertEditableAndOwned(
    listingId: string,
    userId: string,
    db: Pick<Prisma.TransactionClient, 'listing' | 'reservation'> = this.prisma,
  ): Promise<ListingStatus> {
    const listing = await db.listing.findUnique({
      where: { id: listingId },
      select: { sellerId: true, status: true },
    });

    if (!listing) {
      throw new NotFoundException(`Listing ${listingId} not found.`);
    }
    if (listing.sellerId !== userId) {
      throw new ForbiddenException(
        'You can only manage images on your own listings.',
      );
    }

    // Published listings may still have their photos curated, but not while a
    // transaction (reservation/dispute) is in progress.
    if (await hasActiveTransaction(db, listingId)) {
      throw new ConflictException(
        'Listing photos cannot be changed while a transaction is in progress.',
      );
    }

    return listing.status;
  }

  private async lockListing(
    tx: Prisma.TransactionClient,
    listingId: string,
  ): Promise<void> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Listing" WHERE id = ${listingId} FOR UPDATE
    `;
    if (rows.length === 0) {
      throw new NotFoundException(`Listing ${listingId} not found.`);
    }
  }
}

/** Narrows an unknown caught value to a Prisma error with a specific code. */
function isPrismaError(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as Record<string, unknown>)['code'] === code
  );
}
