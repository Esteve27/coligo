import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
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

  /**
   * Provisoire : seules des URL http/https sont acceptées, jamais javascript:,
   * data: ou file:. Un upload de preuves privé remplacera ce champ.
   */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { each: true },
  )
  evidenceUrls?: string[];
}