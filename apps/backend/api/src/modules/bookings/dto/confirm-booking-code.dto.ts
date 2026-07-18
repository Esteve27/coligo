import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Corps de PATCH /bookings/:id/confirm-pickup et /confirm-delivery.
 *
 * ValidationPipe globale = `whitelist` + `forbidNonWhitelisted` : sans DTO, le
 * corps `{ code }` n'était pas validé. Ce DTO impose que `code` soit une chaîne.
 *
 * `code` reste **optionnel** au niveau DTO pour préserver le message métier :
 * `BookingsService` renvoie déjà « Le code de ... est obligatoire. » (400) quand
 * il est vide/absent. Le durcissement se limite au **type** (un `code` non
 * string est désormais rejeté en 400).
 */
export class ConfirmBookingCodeDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  code?: string;
}
