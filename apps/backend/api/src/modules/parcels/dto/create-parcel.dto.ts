import {
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { InsuranceLevel } from '../../../database/entities/parcels.entity';

export class CreateParcelDto {
  @IsString()
  @IsNotEmpty()
  senderId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;

  @IsNumber()
  @Min(0.1)
  weightKg!: number;

  @IsNumber()
  @Min(0)
  declaredValueLocal!: number;

  @IsString()
  @IsNotEmpty()
  declaredValueCurrency!: string;

  @IsNumber()
  @Min(0)
  declaredValueUsd!: number;

  @IsString()
  @IsNotEmpty()
  paymentCurrency!: string;

  @IsNumber()
  @Min(0)
  exchangeRateFromUsd!: number;

  @IsString()
  @IsNotEmpty()
  departureCountry!: string;

  @IsString()
  @IsNotEmpty()
  departureCity!: string;

  @IsString()
  @IsNotEmpty()
  arrivalCountry!: string;

  @IsString()
  @IsNotEmpty()
  arrivalCity!: string;

  @IsString()
  @IsNotEmpty()
  recipientName!: string;

  @IsString()
  @IsNotEmpty()
  recipientPhone!: string;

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

  @IsBoolean()
  @Equals(true, {
    message:
      'Vous devez confirmer que le colis ne contient aucun objet interdit.',
  })
  complianceConfirmed!: boolean;
}