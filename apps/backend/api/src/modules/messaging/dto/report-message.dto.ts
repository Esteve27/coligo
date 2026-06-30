import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReportMessageDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  message?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  adminNote?: string;
}