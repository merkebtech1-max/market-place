import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { AllowedListingImageType } from '../constants/storage-image.constants.js';
import {
  ALLOWED_LISTING_IMAGE_TYPES,
  MAX_LISTING_IMAGE_SIZE,
} from '../constants/storage-image.constants.js';

export class CreateUploadUrlDto {
  @IsUUID()
  listingId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileName!: string;

  @IsIn([...ALLOWED_LISTING_IMAGE_TYPES])
  contentType!: AllowedListingImageType;

  @IsInt()
  @Min(1)
  @Max(MAX_LISTING_IMAGE_SIZE)
  fileSize!: number;
}
