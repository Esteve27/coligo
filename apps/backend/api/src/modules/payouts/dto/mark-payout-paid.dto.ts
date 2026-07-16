import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Corps de PATCH /payouts/:id/mark-paid.
 *
 * Les décorateurs class-validator sont obligatoires : la ValidationPipe globale
 * tourne en `whitelist` + `forbidNonWhitelisted`, et une propriété sans aucun
 * décorateur n'est pas « whitelistée ». Elle est donc rejetée
 * ("property providerTransferId should not exist"), ce qui rendait l'endpoint
 * inutilisable même avec un corps vide.
 *
 * Le champ reste **optionnel** : `PayoutsService.markAsPaid` réutilise la
 * référence déjà enregistrée sur le versement
 * (`dto?.providerTransferId?.trim() || payout.providerTransferId`) et refuse en
 * 400 si aucune des deux n'est disponible. La règle « une référence de virement
 * est obligatoire pour marquer un versement payé » reste portée par le service,
 * inchangée.
 */
export class MarkPayoutPaidDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  providerTransferId?: string;
}
