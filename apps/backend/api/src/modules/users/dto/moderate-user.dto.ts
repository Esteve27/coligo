import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { UserAccountStatus } from '../../../database/entities/users.entity';

export class ModerateUserDto {
  @IsEnum(UserAccountStatus)
  status!: UserAccountStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  adminNote?: string;

  @IsOptional()
  @IsISO8601()
  restrictedUntil?: string;
}