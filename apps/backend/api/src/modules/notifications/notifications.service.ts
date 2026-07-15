import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import {
  NotificationChannel,
  NotificationEntity,
  NotificationStatus,
  NotificationType,
} from '../../database/entities/notifications.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { CreateNotificationDto } from './dto/create-notification.dto';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notificationsRepository: Repository<NotificationEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async create(dto: CreateNotificationDto, user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.createForUser(dto);
  }

  async createForUser(dto: CreateNotificationDto) {
    this.validateCreateDto(dto);

    const targetUser = await this.usersRepository.findOne({
      where: { id: dto.userId },
    });

    if (!targetUser) {
      throw new NotFoundException('Utilisateur cible introuvable');
    }

    const notification = this.notificationsRepository.create({
      userId: dto.userId,
      title: dto.title,
      message: dto.message,
      type: dto.type ?? NotificationType.SYSTEM,
      channel: dto.channel ?? NotificationChannel.IN_APP,
      status: NotificationStatus.UNREAD,
      data: dto.data ?? {},
    });

    return this.notificationsRepository.save(notification);
  }

  async findMine(user: AuthenticatedUser) {
    return this.notificationsRepository.find({
      where: {
        userId: user.id,
        status: Not(NotificationStatus.ARCHIVED),
      },
      order: { createdAt: 'DESC' },
    });
  }

  async getMineUnreadCount(user: AuthenticatedUser) {
    const unread = await this.notificationsRepository.count({
      where: {
        userId: user.id,
        status: NotificationStatus.UNREAD,
      },
    });

    return {
      unread,
    };
  }

  async findAll(user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.notificationsRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const notification = await this.notificationsRepository.findOne({
      where: { id },
    });

    if (!notification) {
      throw new NotFoundException('Notification introuvable');
    }

    if (user.role !== 'admin' && notification.userId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas consulter cette notification',
      );
    }

    return notification;
  }

  async markAsRead(id: string, user: AuthenticatedUser) {
    const notification = await this.findOne(id, user);

    if (notification.status === NotificationStatus.ARCHIVED) {
      throw new BadRequestException(
        'Une notification archivée ne peut pas être marquée comme lue',
      );
    }

    notification.status = NotificationStatus.READ;
    notification.readAt = notification.readAt ?? new Date();

    return this.notificationsRepository.save(notification);
  }

  async markAllMineAsRead(user: AuthenticatedUser) {
    const unreadNotifications = await this.notificationsRepository.find({
      where: {
        userId: user.id,
        status: NotificationStatus.UNREAD,
      },
    });

    if (unreadNotifications.length === 0) {
      return {
        updated: 0,
      };
    }

    for (const notification of unreadNotifications) {
      notification.status = NotificationStatus.READ;
      notification.readAt = notification.readAt ?? new Date();
    }

    await this.notificationsRepository.save(unreadNotifications);

    return {
      updated: unreadNotifications.length,
    };
  }

  async archive(id: string, user: AuthenticatedUser) {
    const notification = await this.findOne(id, user);

    notification.status = NotificationStatus.ARCHIVED;

    return this.notificationsRepository.save(notification);
  }

  private validateCreateDto(dto: CreateNotificationDto) {
    if (!dto.userId) {
      throw new BadRequestException('userId est obligatoire');
    }

    if (!dto.title || dto.title.trim().length < 3) {
      throw new BadRequestException(
        'Le titre de la notification doit contenir au moins 3 caractères',
      );
    }

    if (!dto.message || dto.message.trim().length < 5) {
      throw new BadRequestException(
        'Le message de la notification doit contenir au moins 5 caractères',
      );
    }
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action',
      );
    }
  }
}