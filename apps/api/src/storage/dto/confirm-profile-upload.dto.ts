import { IsString, Matches } from 'class-validator';

export class ConfirmProfileUploadDto {
  /** Must match: profiles/{userId-v4}/{uuid-v4}.{jpg,jpeg,png,webp} */
  @IsString()
  @Matches(
    /^profiles\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/,
    {
      message: 'storageKey must be a valid profile image key',
    },
  )
  storageKey!: string;
}
