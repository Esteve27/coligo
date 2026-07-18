import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ description: 'Token de vérification reçu par email.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;
}
