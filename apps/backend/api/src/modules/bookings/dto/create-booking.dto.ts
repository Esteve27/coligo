import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import {
  BookingPaymentStatus,
  BookingStatus,
} from '../../../database/entities/bookings.entity';

export class CreateBookingDto {
  @IsOptional()
  @IsString()
  matchId?: string;

  @IsOptional()
  @IsString()
  parcelId?: string;

  @IsOptional()
  @IsString()
  tripId?: string;

  @IsOptional()
  @IsString()
  senderId?: string;

  @IsOptional()
  @IsString()
  travelerId?: string;

  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @IsOptional()
  @IsEnum(BookingPaymentStatus)
  paymentStatus?: BookingPaymentStatus;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  transportPriceLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformFeeLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformFixedFeeLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformCommissionLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformCommissionRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  travelerPayoutLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weightFeeLocal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  priceUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  transportPriceUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformFeeUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformFixedFeeUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  platformCommissionUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  travelerPayoutUsd?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weightFeeUsd?: number;
}