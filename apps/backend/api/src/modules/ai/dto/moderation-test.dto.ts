import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';
import { ColigoConversationMessage } from '../ai.service';

/**
 * Corps de POST /ai/moderation-test — **admin uniquement** (outil de test).
 *
 * La ValidationPipe globale tourne en `whitelist` + `forbidNonWhitelisted` :
 * sans DTO décoré, le corps n'était pas validé du tout. Ce DTO impose les types
 * tout en gardant les deux champs réellement optionnels — le contrôleur exige
 * lui-même `content` non vide (message métier conservé).
 *
 * `conversation` n'est pas validé en profondeur (tableau de messages libre) pour
 * ne pas casser les appels existants.
 */
export class ModerationTestDto {
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  content?: string;

  @IsOptional()
  @IsArray()
  conversation?: ColigoConversationMessage[];
}
