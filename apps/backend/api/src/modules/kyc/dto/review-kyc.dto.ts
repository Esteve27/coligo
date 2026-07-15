import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { KycStatus } from '../../../database/entities/kyc-verifications.entity';

export class ReviewKycDto {
  @ApiProperty({
    example: 'approved',
    enum: KycStatus,
  })
  @IsEnum(KycStatus)
  status!: KycStatus;

  @ApiPropertyOptional({
    example: "Document trop flou pour valider l'identité.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  rejectionReason?: string;
}