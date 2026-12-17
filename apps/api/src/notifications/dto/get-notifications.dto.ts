import { IsOptional, IsString, Max, Min } from 'class-validator';

export class GetNotificationsDto {
  @IsOptional()
  @Min(1)
  @Max(50)
  limit?: number;

  @IsOptional()
  @IsString()
  cursor?: string;
}
