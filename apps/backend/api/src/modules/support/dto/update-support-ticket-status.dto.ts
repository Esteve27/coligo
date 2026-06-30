import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../../database/entities/support-tickets.entity';

export class UpdateSupportTicketStatusDto {
  @IsEnum(SupportTicketStatus)
  status!: SupportTicketStatus;

  @IsOptional()
  @IsEnum(SupportTicketPriority)
  priority?: SupportTicketPriority;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminNote?: string;

  @IsOptional()
  @IsBoolean()
  assignToMe?: boolean;
}