import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MAX_PROFILE_IMAGE_SIZE } from '../constants/storage-profile.constants.js';
import { isStorageKeyForScope, profileScope } from '../storage-scope.js';
import { CreateProfileUploadUrlDto } from '../dto/create-profile-upload-url.dto.js';
import { ConfirmProfileUploadDto } from '../dto/confirm-profile-upload.dto.js';
import { PresignedUploadService, PresignedUploadResult } from './presigned-upload.service.js';
import { VerifyUploadService } from './verify-upload.service.js';
import { DeleteStorageObjectService } from './delete-storage-object.service.js';

export interface ProfileUploadResult extends PresignedUploadResult {}

export interface ConfirmProfileUploadResult {
  avatarKey: string;
}

/**
 * Owns the profile picture lifecycle. Business rules are deliberately kept
 * separate from listing photos, but R2 access is reused from the shared
 * presign/verify/delete services in this module.
 */
@Injectable()
export class ProfileImageService {
  private readonly logger = new Logger(ProfileImageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly presignedUpload: PresignedUploadService,
    private readonly verifyUpload: VerifyUploadService,
    private readonly deleteObject: DeleteStorageObjectService,
  ) {}

  async requestUploadUrl(
    dto: CreateProfileUploadUrlDto,
    userId: string,
  ): Promise<ProfileUploadResult> {
    this.logger.log(`[START] requestUploadUrl — userId=${userId}`);
    // Enforce the profile limit here as well as in the DTO: a service called
    // directly must never issue a URL the confirmation step would reject.
    if (dto.fileSize > MAX_PROFILE_IMAGE_SIZE) {
      throw new BadRequestException(
        `Profile photos must be ${MAX_PROFILE_IMAGE_SIZE / (1024 * 1024)} MB or smaller.`,
      );
    }
    await this.assertUserExists(userId);

    const result = await this.presignedUpload.generateUploadUrl(
      profileScope(userId),
      dto.contentType,
      dto.fileSize,
    );
    this.logger.log(`[SUCCESS] requestUploadUrl — storageKey=${result.storageKey}`);
    return result;
  }

  async confirmUpload(
    dto: ConfirmProfileUploadDto,
    userId: string,
  ): Promise<ConfirmProfileUploadResult> {
    this.logger.log(
      `[START] confirmUpload — userId=${userId}, storageKey=${dto.storageKey}`,
    );

    const scope = profileScope(userId);

    // The storage key is client-supplied, so check ownership before touching
    // R2 or the database.
    if (!isStorageKeyForScope(dto.storageKey, scope)) {
      throw new BadRequestException(
        'The storage key does not belong to your profile.',
      );
    }
    await this.assertUserExists(userId);

    // Idempotency: a retried confirmation returns the stored key without
    // re-verifying the object or triggering another replace.
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarKey: true },
    });
    if (!existing) throw new NotFoundException(`User ${userId} not found.`);
    if (existing.avatarKey === dto.storageKey) {
      this.logger.log('[IDEMPOTENT] confirmUpload — avatar key already stored');
      return { avatarKey: dto.storageKey };
    }

    // Fail before any database change: if the upload is missing or invalid,
    // the user's current avatar stays exactly as it was.
    await this.verifyUpload.verifyObject(
      dto.storageKey,
      scope,
      MAX_PROFILE_IMAGE_SIZE,
    );

    const previousKey = await this.prisma.$transaction(async (tx) => {
      // Serialise simultaneous replacements for the same user.
      await tx.$queryRaw`
        SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE
      `;
      const current = await tx.user.findUnique({
        where: { id: userId },
        select: { avatarKey: true },
      });
      if (!current) throw new NotFoundException(`User ${userId} not found.`);

      // A concurrent request may have stored this exact key already.
      if (current.avatarKey === dto.storageKey) return null;

      await tx.user.update({
        where: { id: userId },
        data: { avatarKey: dto.storageKey },
      });
      return current.avatarKey;
    });

    // The database now references the new object. Only then remove the old
    // one; failures are logged and left to the orphan cleanup job.
    if (previousKey && isStorageKeyForScope(previousKey, scope)) {
      await this.deleteObject.deleteSilently(previousKey);
    }

    this.logger.log(`[SUCCESS] confirmUpload — avatarKey=${dto.storageKey}`);
    return { avatarKey: dto.storageKey };
  }

  async deleteAvatar(userId: string): Promise<void> {
    this.logger.log(`[START] deleteAvatar — userId=${userId}`);
    const scope = profileScope(userId);

    // Read-and-clear must be atomic with respect to confirmUpload(): both hold
    // the user row lock, so a replacement either commits before this clears it
    // (and we delete the newly stored key) or commits after (and the new key
    // remains the stored avatar). Neither ordering leaves an orphan.
    const previousKey = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE
      `;
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { avatarKey: true },
      });
      if (!user) throw new NotFoundException(`User ${userId} not found.`);
      if (!user.avatarKey) return null;

      await tx.user.update({
        where: { id: userId },
        data: { avatarKey: null },
      });
      return user.avatarKey;
    });

    // R2 deletion happens after the DB commit. Failures are logged and left
    // to the orphan cleanup job — the user's intent has already succeeded.
    if (previousKey && isStorageKeyForScope(previousKey, scope)) {
      await this.deleteObject.deleteSilently(previousKey);
    } else if (!previousKey) {
      this.logger.log('[IDEMPOTENT] deleteAvatar — no avatar stored');
    }
    this.logger.log(`[SUCCESS] deleteAvatar — userId=${userId}`);
  }

  private async assertUserExists(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found.`);
  }
}
