import { IsIn, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

/**
 * Corps de POST /payments/create-checkout-session.
 *
 * ValidationPipe globale = `whitelist` + `forbidNonWhitelisted`. `bookingId` est
 * désormais **obligatoire** (l'endpoint créait une session Checkout Stripe à
 * partir de ce booking — un `bookingId` manquant/vide était de toute façon une
 * erreur). `platform` optionnel ('web' par défaut).
 *
 * `@IsUUID` : l'id de booking est une clé primaire uuid. Sans lui, un id mal
 * formé (ex. `"123"`) atteignait la couche DB et provoquait un **500** ; il
 * renvoie désormais un **400** propre.
 *
 * ⚠️ Aucune règle de paiement modifiée : seule la validation du corps change.
 */
export class CreateCheckoutSessionDto {
  @IsUUID()
  @IsNotEmpty()
  bookingId!: string;

  @IsOptional()
  @IsIn(['web', 'mobile'])
  platform?: 'web' | 'mobile';
}
