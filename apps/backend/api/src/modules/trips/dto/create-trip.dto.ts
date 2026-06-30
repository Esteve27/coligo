import {
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateTripDto {
  @IsString()
  @IsNotEmpty()
  travelerId!: string;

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

  @IsDateString()
  departureDate!: string;

  @IsDateString()
  arrivalDate!: string;

  @IsNumber()
  @Min(0.1)
  availableWeightKg!: number;

  @IsNumber()
  @Min(0)
  pricePerKgLocal!: number;

  @IsString()
  @IsNotEmpty()
  pricePerKgCurrency!: string;

  @IsNumber()
  @Min(0)
  pricePerKgUsd!: number;

  @IsNumber()
  @Min(0)
  grossAmountLocal!: number;

  @IsNumber()
  @Min(0)
  platformCommissionRate!: number;

  @IsNumber()
  @Min(0)
  platformFeeLocal!: number;

  @IsNumber()
  @Min(0)
  travelerPayoutLocal!: number;

  @IsNumber()
  @Min(0)
  grossAmountUsd!: number;

  @IsNumber()
  @Min(0)
  platformFeeUsd!: number;

  @IsNumber()
  @Min(0)
  travelerPayoutUsd!: number;

  @IsString()
  @IsNotEmpty()
  paymentCurrency!: string;

  @IsNumber()
  @Min(0)
  exchangeRateFromUsd!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  acceptedCategories?: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}