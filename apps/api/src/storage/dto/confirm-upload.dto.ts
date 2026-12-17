import { IsString, IsUUID, Matches } from 'class-validator';

export class ConfirmUploadDto {
  @IsUUID()
  listingId!: string;

  /** Must match the structured key pattern: listings/{uuid}/{uuid}.ext */
  @IsString()
  @Matches(/^listings\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/, {
    message: 'storageKey must be a valid listing image key',
  })
  storageKey!: string;
}
