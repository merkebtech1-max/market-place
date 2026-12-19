import { IsEnum, IsString, IsOptional, IsNotEmpty, MaxLength, ValidateIf, IsObject } from 'class-validator';

export enum AnnouncementAudience {
  ALL = 'ALL',
  USER = 'USER',
}

export class AdminAnnouncementDto {
  @IsEnum(AnnouncementAudience)
  audience: AnnouncementAudience;

  @ValidateIf((o) => o.audience === AnnouncementAudience.USER)
  @IsString()
  @IsNotEmpty()
  userId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titleEn: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titleAm: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  bodyEn: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  bodyAm: string;

  @IsOptional()
  @IsObject()
  data?: unknown;
}
