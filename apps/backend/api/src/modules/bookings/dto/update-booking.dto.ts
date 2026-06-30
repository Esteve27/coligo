import { IsEnum, IsOptional, IsString } from 'class-validator';
import {
  BookingPaymentStatus,
  BookingStatus,
} from '../../../database/entities/bookings.entity';

export class UpdateBookingDto {
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @IsOptional()
  @IsEnum(BookingPaymentStatus)
  paymentStatus?: BookingPaymentStatus;

  @IsOptional()
  @IsString()
  pickupCode?: string;

  @IsOptional()
  @IsString()
  deliveryCode?: string;
}