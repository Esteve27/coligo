import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../../database/entities/users.entity';

/**
 * Rôles qu'un visiteur peut s'attribuer lui-même via l'inscription publique.
 * `admin` et `recipient` en sont volontairement exclus : un compte
 * d'administration ne se crée jamais depuis une requête publique.
 */
export const PUBLIC_REGISTRATION_ROLES = [
  UserRole.SENDER,
  UserRole.TRAVELER,
] as const;

export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export class RegisterDto {
  @ApiProperty({ example: 'Admin' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName!: string;

  @ApiProperty({ example: 'ColiGo' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lastName!: string;

  @ApiProperty({ example: 'admin@test.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Admin12345!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({
    example: UserRole.SENDER,
    enum: [...PUBLIC_REGISTRATION_ROLES],
    default: UserRole.SENDER,
    description:
      'Rôle choisi à l’inscription : « sender » ou « traveler ». Toute autre ' +
      'valeur (dont « admin ») est rejetée. Par défaut : « sender ».',
  })
  @IsOptional()
  @IsIn(PUBLIC_REGISTRATION_ROLES, {
    message: 'Le rôle doit être « sender » ou « traveler ».',
  })
  role?: PublicRegistrationRole;

  @ApiPropertyOptional({ example: '+15145550000' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'Canada' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @ApiPropertyOptional({ example: 'Québec' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;
}