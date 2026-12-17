import { Module } from '@nestjs/common';
import { R2ClientService } from './services/r2-client.service.js';
import { PresignedUploadService } from './services/presigned-upload.service.js';
import { VerifyUploadService } from './services/verify-upload.service.js';
import { DeleteStorageObjectService } from './services/delete-storage-object.service.js';
import { StorageImageService } from './services/storage-image.service.js';
import { ProfileImageService } from './services/profile-image.service.js';
import { OrphanCleanupService } from './services/orphan-cleanup.service.js';
import { StorageService } from './storage.service.js';
import { StorageController } from './storage.controller.js';

@Module({
  controllers: [StorageController],
  providers: [
    R2ClientService,
    PresignedUploadService,
    VerifyUploadService,
    DeleteStorageObjectService,
    StorageImageService,
    ProfileImageService,
    OrphanCleanupService,
    StorageService,
  ],
  exports: [
    StorageService,
    StorageImageService,
    ProfileImageService,
    PresignedUploadService,
    VerifyUploadService,
    DeleteStorageObjectService,
  ],
})
export class StorageModule {}
