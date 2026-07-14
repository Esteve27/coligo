import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { KycDocumentType } from '../../../database/entities/kyc-verifications.entity';

export class SubmitKycDto {
  @ApiProperty({
    example: 'passport',
    enum: KycDocumentType,
  })
  @IsEnum(KycDocumentType)
  documentType!: KycDocumentType;

  @ApiProperty({
    description: 'fileId renvoyé par POST /kyc/uploads (kind: document_front)',
    example: '2f1c9a7e-9d2f-4f0f-9a1e-6a2b3c4d5e6f',
  })
  @IsUUID()
  documentFrontFileId!: string;

  @ApiPropertyOptional({
    description: 'fileId renvoyé par POST /kyc/uploads (kind: document_back)',
  })
  @IsOptional()
  @IsUUID()
  documentBackFileId?: string;

  @ApiProperty({
    description:
      'fileId renvoyé par POST /kyc/uploads (kind: selfie_with_document). Obligatoire.',
  })
  @IsUUID()
  selfieWithDocumentFileId!: string;

  @ApiPropertyOptional({ example: 'X1234567' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  documentNumber?: string;

  @ApiPropertyOptional({ example: 'Canada' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  documentCountry?: string;

  @ApiPropertyOptional({ example: '2030-01-31' })
  @IsOptional()
  @IsDateString()
  documentExpirationDate?: string;
}
