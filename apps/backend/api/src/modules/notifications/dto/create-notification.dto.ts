import {
  NotificationChannel,
  NotificationType,
} from '../../../database/entities/notifications.entity';

export class CreateNotificationDto {
  userId!: string;
  title!: string;
  message!: string;
  type?: NotificationType;
  channel?: NotificationChannel;
  data?: Record<string, unknown>;
}