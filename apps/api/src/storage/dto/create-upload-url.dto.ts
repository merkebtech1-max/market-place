import { IsIn, IsInt, IsString, IsUUID, Max, Min } from 'class-validator';
import {
  ALLOWED_LISTING_IMAGE_TYPES,
  AllowedListingImageType,
  MAX_LISTING_IMAGE_SIZE,
} from '../../listings/constants/listing-image.constants.js';

export class CreateUploadUrlDto {
  @IsUUID()
  listingId!: string;

  @IsString()
  fileName!: string;

  @IsIn([...ALLOWED_LISTING_IMAGE_TYPES])
  contentType!: AllowedListingImageType;

  @IsInt()
  @Min(1)
  @Max(MAX_LISTING_IMAGE_SIZE)
  fileSize!: number;
}
