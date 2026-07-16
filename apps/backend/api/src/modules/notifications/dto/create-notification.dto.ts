import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  NotificationChannel,
  NotificationType,
} from '../../../database/entities/notifications.entity';

/**
 * Corps de POST /notifications — **admin uniquement**
 * (`NotificationsService.create` appelle `validateAdmin`).
 *
 * Les décorateurs class-validator sont obligatoires : la ValidationPipe globale
 * tourne en `whitelist` + `forbidNonWhitelisted`, et une propriété sans aucun
 * décorateur n'est pas « whitelistée ». Les six champs étaient donc tous
 * rejetés ("property title should not exist"), rendant l'endpoint inutilisable.
 *
 * Les contraintes ci-dessous **reprennent à l'identique** les règles déjà
 * appliquées par `NotificationsService.validateCreateDto` (titre ≥ 3, message
 * ≥ 5) : aucune règle métier n'est ajoutée. Le service conserve sa validation
 * car `createForUser` est appelé **directement** par 9 services internes
 * (bookings, payments, payouts, kyc, disputes, support, messaging, reviews),
 * sans passer par la ValidationPipe.
 */
export class CreateNotificationDto {
  /** Cible : `users.id` est un `@PrimaryGeneratedColumn('uuid')`. */
  @IsUUID()
  userId!: string;

  /** Colonne `varchar` ; minimum 3 aligné sur `validateCreateDto`. */
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(255)
  title!: string;

  /** Colonne `text` (non bornée en base) ; minimum 5 aligné sur `validateCreateDto`. */
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  message!: string;

  /** Défaut appliqué par le service : `NotificationType.SYSTEM`. */
  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;

  /** Défaut appliqué par le service : `NotificationChannel.IN_APP`. */
  @IsOptional()
  @IsEnum(NotificationChannel)
  channel?: NotificationChannel;

  /** Colonne `jsonb`, défaut `{}`. */
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}
