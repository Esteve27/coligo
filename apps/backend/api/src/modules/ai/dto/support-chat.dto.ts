import {
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ColigoSupportChatMessage } from '../ai.service';

/**
 * Contexte transmis par le client au chat support. C'est volontairement un sac
 * de clés libres (`Record<string, unknown>`) : le service ne lit que quelques
 * champs connus et ignore le reste. On ne le valide donc pas en profondeur
 * (`@IsObject` seulement) pour ne pas casser les clients web existants.
 */
export type SupportChatContext = Record<string, unknown> & {
  page?: string;
  url?: string;
  title?: string;
  routeGroup?: string;
  bookingId?: string;
  parcelId?: string;
  tripId?: string;
  paymentId?: string;
  disputeId?: string;
};

/**
 * Corps de POST /ai/support-chat.
 *
 * ValidationPipe globale = `whitelist` + `forbidNonWhitelisted` : sans DTO, le
 * corps n'était pas validé. Ce DTO impose les types des trois champs de haut
 * niveau (`message`, `conversation`, `context`) envoyés par le web
 * (`ai-support`, bouton flottant) sans les sur-contraindre. `message` reste
 * optionnel au niveau DTO — le contrôleur exige lui-même un message non vide
 * (message d'erreur métier conservé).
 */
export class SupportChatDto {
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  message?: string;

  @IsOptional()
  @IsArray()
  conversation?: ColigoSupportChatMessage[];

  @IsOptional()
  @IsObject()
  context?: SupportChatContext;
}
