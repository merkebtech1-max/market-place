import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ALLOWED_PROFILE_IMAGE_TYPES,
  MAX_PROFILE_IMAGE_SIZE,
  type AllowedProfileImageType,
} from '../constants/storage-profile.constants.js';

/** The owner is always the authenticated user — never accepted from the client. */
export class CreateProfileUploadUrlDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileName!: string;

  @IsIn([...ALLOWED_PROFILE_IMAGE_TYPES])
  contentType!: AllowedProfileImageType;

  @IsInt()
  @Min(1)
  @Max(MAX_PROFILE_IMAGE_SIZE)
  fileSize!: number;
}
