import {
  Body,
  Controller,
  Delete,
  Logger,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../auth/jwt/jwt-token.service.js';
import { StorageImageService } from './services/storage-image.service.js';
import { ProfileImageService } from './services/profile-image.service.js';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto.js';
import { ConfirmUploadDto } from './dto/confirm-upload.dto.js';
import { ReorderStorageImagesDto } from './dto/reorder-storage-images.dto.js';
import { CreateProfileUploadUrlDto } from './dto/create-profile-upload-url.dto.js';
import { ConfirmProfileUploadDto } from './dto/confirm-profile-upload.dto.js';

@Controller('storage')
export class StorageController {
  private readonly logger = new Logger(StorageController.name);

  constructor(
    private readonly storageImage: StorageImageService,
    private readonly profileImage: ProfileImageService,
  ) {}

  @Post('upload-url')
  @UseGuards(AuthGuard('jwt'))
  async requestUploadUrl(
    @Body() dto: CreateUploadUrlDto,
    @CurrentUser() user: TokenPayload,
  ) {
    this.logger.log(`[REQUEST] POST /storage/upload-url — userId=${user.sub}, listingId=${dto.listingId}`);
    const result = await this.storageImage.requestUploadUrl(dto, user.sub);
    this.logger.log(`[RESPONSE] POST /storage/upload-url — storageKey=${result.storageKey}`);
    return { success: true, uploadUrl: result.uploadUrl, storageKey: result.storageKey };
  }

  @Post('confirm-upload')
  @UseGuards(AuthGuard('jwt'))
  async confirmUpload(
    @Body() dto: ConfirmUploadDto,
    @CurrentUser() user: TokenPayload,
  ) {
    this.logger.log(`[REQUEST] POST /storage/confirm-upload — userId=${user.sub}, listingId=${dto.listingId}`);
    const image = await this.storageImage.confirmUpload(dto, user.sub);
    this.logger.log(`[RESPONSE] POST /storage/confirm-upload — imageId=${image.id}`);
    return { success: true, image };
  }

  @Post('profile/upload-url')
  @UseGuards(AuthGuard('jwt'))
  async requestProfileUploadUrl(
    @Body() dto: CreateProfileUploadUrlDto,
    @CurrentUser() user: TokenPayload,
  ) {
    this.logger.log(`[REQUEST] POST /storage/profile/upload-url — userId=${user.sub}`);
    const result = await this.profileImage.requestUploadUrl(dto, user.sub);
    this.logger.log(`[RESPONSE] POST /storage/profile/upload-url — storageKey=${result.storageKey}`);
    return { success: true, uploadUrl: result.uploadUrl, storageKey: result.storageKey };
  }

  @Post('profile/confirm-upload')
  @UseGuards(AuthGuard('jwt'))
  async confirmProfileUpload(
    @Body() dto: ConfirmProfileUploadDto,
    @CurrentUser() user: TokenPayload,
  ) {
    this.logger.log(`[REQUEST] POST /storage/profile/confirm-upload — userId=${user.sub}`);
    const result = await this.profileImage.confirmUpload(dto, user.sub);
    this.logger.log(`[RESPONSE] POST /storage/profile/confirm-upload — avatarKey=${result.avatarKey}`);
    return { success: true, avatarKey: result.avatarKey };
  }

  // Declared before the generic DELETE :imageId route so "profile/avatar" is
  // not mistaken for an image ID.
  @Delete('profile/avatar')
  @UseGuards(AuthGuard('jwt'))
  async deleteProfileAvatar(@CurrentUser() user: TokenPayload) {
    this.logger.log(`[REQUEST] DELETE /storage/profile/avatar — userId=${user.sub}`);
    await this.profileImage.deleteAvatar(user.sub);
    return { success: true, message: 'Profile photo removed successfully.' };
  }

  @Delete(':imageId')
  @UseGuards(AuthGuard('jwt'))
  async deleteImage(
    @Param('imageId') imageId: string,
    @CurrentUser() user: TokenPayload,
  ) {
    this.logger.log(`[REQUEST] DELETE /storage/${imageId} — userId=${user.sub}`);
    await this.storageImage.deleteImage(imageId, user.sub);
    this.logger.log(`[RESPONSE] DELETE /storage/${imageId} — deleted`);
    return { success: true, message: 'Image deleted successfully.' };
  }

  @Patch('reorder')
  @UseGuards(AuthGuard('jwt'))
  async reorderImages(
    @Body() dto: ReorderStorageImagesDto,
    @CurrentUser() user: TokenPayload,
  ) {
    this.logger.log(`[REQUEST] PATCH /storage/reorder — userId=${user.sub}, listingId=${dto.listingId}`);
    const images = await this.storageImage.reorderImages(dto, user.sub);
    this.logger.log(`[RESPONSE] PATCH /storage/reorder — count=${images.length}`);
    return { success: true, message: 'Images reordered successfully.', images };
  }
}
