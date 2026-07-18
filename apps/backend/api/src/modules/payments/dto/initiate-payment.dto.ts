import { IsIn, IsOptional } from 'class-validator';

/**
 * Corps de POST /payments/bookings/:bookingId/initiate.
 *
 * ValidationPipe globale = `whitelist` + `forbidNonWhitelisted`. Le seul champ
 * accepté est `platform` ('web' | 'mobile'), optionnel. Absent => `web` par
 * défaut (comportement historique inchangé, cf. `resolvePlatform`).
 *
 * ⚠️ Ne modifie **aucune** règle de paiement : c'est uniquement la validation du
 * corps de requête.
 */
export class InitiatePaymentDto {
  @IsOptional()
  @IsIn(['web', 'mobile'])
  platform?: 'web' | 'mobile';
}
