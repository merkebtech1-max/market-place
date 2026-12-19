import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class ReorderStorageImagesDto {
  @IsUUID()
  listingId!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  imageIds!: string[];
}