import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { DisputeReason } from '../../../database/entities/disputes.entity';

export class CreateDisputeDto {
  @IsUUID()
  bookingId!: string;

  @IsEnum(DisputeReason)
  reason!: DisputeReason;

  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  message!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  evidenceUrls?: string[];
}