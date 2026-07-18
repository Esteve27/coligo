import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * Corps de POST /payments/confirm-checkout-session (fallback de confirmation ;
 * le webhook Stripe signé reste la source de vérité).
 *
 * ValidationPipe globale = `whitelist` + `forbidNonWhitelisted`. `sessionId`
 * (id de session Stripe Checkout, ex. `cs_test_...`) est **obligatoire** : sans
 * lui l'endpoint ne peut rien confirmer.
 *
 * ⚠️ Aucune règle de paiement/refund modifiée : seule la validation change.
 */
export class ConfirmCheckoutSessionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  sessionId!: string;
}
