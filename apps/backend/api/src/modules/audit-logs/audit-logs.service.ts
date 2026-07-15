import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AuditAction,
  AuditLogEntity,
  AuditTargetType,
} from '../../database/entities/audit-logs.entity';
import { UserAccountStatus, UserEntity } from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';

type CreateAuditLogInput = {
  actor?: AuthenticatedUser | null;
  actorId?: string;
  targetUserId?: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId?: string;
  title: string;
  description?: string;
  reason?: string;
  adminNote?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class AuditLogsService {
  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditLogsRepository: Repository<AuditLogEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async create(input: CreateAuditLogInput) {
    const auditLog = this.auditLogsRepository.create({
      actorId: input.actor?.id ?? input.actorId,
      targetUserId: input.targetUserId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      title: input.title,
      description: input.description,
      reason: input.reason,
      adminNote: input.adminNote,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      metadata: input.metadata ?? {},
    });

    return this.auditLogsRepository.save(auditLog);
  }

  async findAll(user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.auditLogsRepository.find({
      relations: {
        actor: true,
        targetUser: true,
      },
      order: {
        createdAt: 'DESC',
      },
      take: 300,
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    this.validateAdmin(user);

    const auditLog = await this.auditLogsRepository.findOne({
      where: { id },
      relations: {
        actor: true,
        targetUser: true,
      },
    });

    if (!auditLog) {
      throw new NotFoundException('Journal d’audit introuvable');
    }

    return auditLog;
  }

  async logUserModeration(input: {
    actor: AuthenticatedUser;
    targetUser: UserEntity;
    previousStatus?: UserAccountStatus;
    nextStatus: UserAccountStatus;
    reason?: string;
    adminNote?: string;
    restrictedUntil?: Date;
  }) {
    const isReactivation = input.nextStatus === UserAccountStatus.ACTIVE;

    return this.create({
      actor: input.actor,
      targetUserId: input.targetUser.id,
      action: isReactivation
        ? AuditAction.USER_REACTIVATED
        : AuditAction.USER_MODERATED,
      targetType: AuditTargetType.USER,
      targetId: input.targetUser.id,
      title: isReactivation
        ? 'Compte réactivé'
        : `Compte ${this.getAccountStatusLabel(input.nextStatus)}`,
      description: `${this.getUserDisplayName(
        input.targetUser,
      )} est passé de "${this.getAccountStatusLabel(
        input.previousStatus,
      )}" à "${this.getAccountStatusLabel(input.nextStatus)}".`,
      reason: input.reason,
      adminNote: input.adminNote,
      metadata: {
        previousStatus: input.previousStatus,
        nextStatus: input.nextStatus,
        restrictedUntil: input.restrictedUntil?.toISOString(),
        targetUserEmail: input.targetUser.email,
        targetUserRole: input.targetUser.role,
      },
    });
  }

  async logMessageModeration(input: {
    actor: AuthenticatedUser;
    action: 'reported' | 'hidden' | 'resolved';
    messageId: string;
    bookingId?: string;
    senderId?: string;
    recipientId?: string;
    reason?: string;
    adminNote?: string;
    metadata?: Record<string, unknown>;
  }) {
    const action =
      input.action === 'reported'
        ? AuditAction.MESSAGE_REPORTED
        : input.action === 'hidden'
          ? AuditAction.MESSAGE_HIDDEN
          : AuditAction.MESSAGE_REPORT_RESOLVED;

    const title =
      input.action === 'reported'
        ? 'Message signalé'
        : input.action === 'hidden'
          ? 'Message masqué'
          : 'Signalement de message résolu';

    return this.create({
      actor: input.actor,
      targetUserId: input.senderId,
      action,
      targetType: AuditTargetType.MESSAGE,
      targetId: input.messageId,
      title,
      description: input.bookingId
        ? `Action de modération sur un message lié à la réservation ${input.bookingId}.`
        : 'Action de modération sur un message.',
      reason: input.reason,
      adminNote: input.adminNote,
      metadata: {
        bookingId: input.bookingId,
        senderId: input.senderId,
        recipientId: input.recipientId,
        ...input.metadata,
      },
    });
  }

  async logDisputeAction(input: {
    actor: AuthenticatedUser;
    action: 'under_review' | 'resolved';
    disputeId: string;
    bookingId?: string;
    senderId?: string;
    travelerId?: string;
    resolution?: string;
    reason?: string;
    adminNote?: string;
    metadata?: Record<string, unknown>;
  }) {
    return this.create({
      actor: input.actor,
      targetUserId: input.senderId,
      action:
        input.action === 'under_review'
          ? AuditAction.DISPUTE_UNDER_REVIEW
          : AuditAction.DISPUTE_RESOLVED,
      targetType: AuditTargetType.DISPUTE,
      targetId: input.disputeId,
      title:
        input.action === 'under_review'
          ? 'Litige mis en analyse'
          : 'Litige résolu',
      description: input.bookingId
        ? `Action appliquée sur le litige lié à la réservation ${input.bookingId}.`
        : 'Action appliquée sur un litige.',
      reason: input.reason,
      adminNote: input.adminNote,
      metadata: {
        bookingId: input.bookingId,
        senderId: input.senderId,
        travelerId: input.travelerId,
        resolution: input.resolution,
        ...input.metadata,
      },
    });
  }

  async logPaymentAction(input: {
    actor: AuthenticatedUser;
    action: 'refunded' | 'partially_refunded' | 'released';
    paymentId?: string;
    bookingId?: string;
    payerId?: string;
    travelerId?: string;
    amountUsd?: number;
    reason?: string;
    adminNote?: string;
    metadata?: Record<string, unknown>;
  }) {
    const action =
      input.action === 'refunded'
        ? AuditAction.PAYMENT_REFUNDED
        : input.action === 'partially_refunded'
          ? AuditAction.PAYMENT_PARTIALLY_REFUNDED
          : AuditAction.PAYMENT_RELEASED;

    const title =
      input.action === 'refunded'
        ? 'Paiement remboursé'
        : input.action === 'partially_refunded'
          ? 'Paiement partiellement remboursé'
          : 'Paiement voyageur libéré';

    return this.create({
      actor: input.actor,
      targetUserId: input.payerId,
      action,
      targetType: AuditTargetType.PAYMENT,
      targetId: input.paymentId,
      title,
      description: input.bookingId
        ? `Action de paiement appliquée sur la réservation ${input.bookingId}.`
        : 'Action de paiement appliquée.',
      reason: input.reason,
      adminNote: input.adminNote,
      metadata: {
        bookingId: input.bookingId,
        payerId: input.payerId,
        travelerId: input.travelerId,
        amountUsd: input.amountUsd,
        ...input.metadata,
      },
    });
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut consulter le journal d’audit.',
      );
    }
  }

  private getUserDisplayName(user: UserEntity) {
    const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

    return fullName || user.email || user.id;
  }

  private getAccountStatusLabel(status?: UserAccountStatus) {
    const labels: Record<string, string> = {
      [UserAccountStatus.ACTIVE]: 'actif',
      [UserAccountStatus.WATCHLIST]: 'sous surveillance',
      [UserAccountStatus.RESTRICTED]: 'restreint',
      [UserAccountStatus.SUSPENDED]: 'suspendu',
      [UserAccountStatus.BANNED]: 'banni',
    };

    return status ? labels[status] ?? status : 'inconnu';
  }
}