import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  SupportTicketCategory,
  SupportTicketPriority,
} from '../../../database/entities/support-tickets.entity';

export class CreateSupportTicketDto {
  @IsEnum(SupportTicketCategory)
  category!: SupportTicketCategory;

  @IsOptional()
  @IsEnum(SupportTicketPriority)
  priority?: SupportTicketPriority;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  subject!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  description!: string;

  @IsOptional()
  @IsString()
  relatedBookingId?: string;

  @IsOptional()
  @IsString()
  relatedParcelId?: string;

  @IsOptional()
  @IsString()
  relatedTripId?: string;

  @IsOptional()
  @IsString()
  relatedPaymentId?: string;

  @IsOptional()
  @IsString()
  relatedDisputeId?: string;
}