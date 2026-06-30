import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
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
    example: 'https://example.com/passport-front.jpg',
  })
  @IsString()
  @IsNotEmpty()
  @IsUrl()
  documentFrontUrl!: string;

  @ApiPropertyOptional({
    example: 'https://example.com/passport-back.jpg',
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  documentBackUrl?: string;

  @ApiProperty({
    example: 'https://example.com/selfie.jpg',
  })
  @IsString()
  @IsNotEmpty()
  @IsUrl()
  selfieUrl!: string;
}