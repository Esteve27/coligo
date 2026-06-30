import {
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { InsuranceLevel } from '../../../database/entities/parcels.entity';

export class UpdateParcelDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  weightKg?: number;

  @IsOptional()
  @IsNumber()
  declaredValueLocal?: number;

  @IsOptional()
  @IsString()
  declaredValueCurrency?: string;

  @IsOptional()
  @IsNumber()
  declaredValueUsd?: number;

  @IsOptional()
  @IsString()
  paymentCurrency?: string;

  @IsOptional()
  @IsNumber()
  exchangeRateFromUsd?: number;

  @IsOptional()
  @IsString()
  departureCountry?: string;

  @IsOptional()
  @IsString()
  departureCity?: string;

  @IsOptional()
  @IsString()
  arrivalCountry?: string;

  @IsOptional()
  @IsString()
  arrivalCity?: string;

  @IsOptional()
  @IsString()
  recipientName?: string;

  @IsOptional()
  @IsString()
  recipientPhone?: string;

  @IsOptional()
  @IsEnum(InsuranceLevel)
  insuranceLevel?: InsuranceLevel;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoUrls?: string[];

  @IsOptional()
  @IsString()
  safeScanVideoUrl?: string;

  @IsOptional()
  @IsString()
  specialInstructions?: string;

  @IsOptional()
  @IsBoolean()
  @Equals(true, {
    message:
      'Vous devez confirmer que le colis ne contient aucun objet interdit.',
  })
  complianceConfirmed?: boolean;
}