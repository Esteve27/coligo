import {
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateTripDto {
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
  @IsDateString()
  departureDate?: string;

  @IsOptional()
  @IsDateString()
  arrivalDate?: string;

  @IsOptional()
  @IsNumber()
  availableWeightKg?: number;

  @IsOptional()
  @IsNumber()
  pricePerKgLocal?: number;

  @IsOptional()
  @IsString()
  pricePerKgCurrency?: string;

  @IsOptional()
  @IsNumber()
  pricePerKgUsd?: number;

  @IsOptional()
  @IsNumber()
  grossAmountLocal?: number;

  @IsOptional()
  @IsNumber()
  platformCommissionRate?: number;

  @IsOptional()
  @IsNumber()
  platformFeeLocal?: number;

  @IsOptional()
  @IsNumber()
  travelerPayoutLocal?: number;

  @IsOptional()
  @IsNumber()
  grossAmountUsd?: number;

  @IsOptional()
  @IsNumber()
  platformFeeUsd?: number;

  @IsOptional()
  @IsNumber()
  travelerPayoutUsd?: number;

  @IsOptional()
  @IsString()
  paymentCurrency?: string;

  @IsOptional()
  @IsNumber()
  exchangeRateFromUsd?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  acceptedCategories?: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}