import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Corps de PATCH /payments/:id/mark-paid — **admin uniquement**.
 *
 * Les décorateurs class-validator sont obligatoires : la ValidationPipe globale
 * tourne en `whitelist` + `forbidNonWhitelisted`, et une propriété sans aucun
 * décorateur n'est pas « whitelistée ». Elle est donc rejetée
 * ("property providerPaymentIntentId should not exist"), ce qui rendait
 * l'endpoint inutilisable même avec un corps vide.
 *
 * Le champ reste **optionnel** : `PaymentsService.markAsPaid` retombe sur la
 * valeur déjà enregistrée (`dto?.providerPaymentIntentId ??
 * payment.providerPaymentIntentId`).
 *
 * ⚠️ Cet endpoint est une **constatation manuelle hors Stripe** : il écrit
 * `metadata.simulation = true` et `mode = 'manual_test'`. Il ne doit **jamais**
 * servir à valider un encaissement Stripe réel — le chemin réel est
 * `confirm-checkout-session` (ou le webhook), qui interroge Stripe et n'écrit
 * `paid` que si Stripe le confirme.
 */
export class MarkPaymentPaidDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  providerPaymentIntentId?: string;
}
