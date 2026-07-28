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
 * Compte unique (PHASE 64-B) : ColiTrip n'a **pas** de « types de comptes »
 * séparés expéditeur/voyageur. L'inscription ne demande plus de choisir un rôle
 * (le web n'envoie plus ce champ ; défaut = `sender`). Le champ reste accepté,
 * optionnel, pour compatibilité ascendante : il n'ouvre **aucune** capacité
 * exclusive (un même compte peut envoyer un colis ET publier un trajet).
 * `admin`/`recipient` restent exclus de l'inscription publique.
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

  @ApiProperty({ example: 'ColiTrip' })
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
      'Optionnel (compte unique) : ColiTrip n’a pas de types de comptes séparés. ' +
      'Non fourni => « sender » par défaut. N’ouvre aucune capacité exclusive : ' +
      'un même compte envoie des colis ET publie des trajets. « admin » rejeté.',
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