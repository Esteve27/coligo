import { IsOptional, IsString, MaxLength } from 'class-validator';

export class MarkPayoutFailedDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
