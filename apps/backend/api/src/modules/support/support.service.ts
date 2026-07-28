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
  AuditTargetType,
} from '../../database/entities/audit-logs.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import { SupportTicketMessageEntity } from '../../database/entities/support-ticket-messages.entity';
import {
  SupportTicketEntity,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../../database/entities/support-tickets.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { EmailsService } from '../emails/emails.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateSupportTicketMessageDto } from './dto/create-support-ticket-message.dto';
import { CreateSupportTicketDto } from './dto/create-support-ticket.dto';
import { UpdateSupportTicketStatusDto } from './dto/update-support-ticket-status.dto';

@Injectable()
export class SupportService {
  constructor(
    @InjectRepository(SupportTicketEntity)
    private readonly ticketsRepository: Repository<SupportTicketEntity>,

    @InjectRepository(SupportTicketMessageEntity)
    private readonly messagesRepository: Repository<SupportTicketMessageEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    private readonly auditLogsService: AuditLogsService,
    private readonly notificationsService: NotificationsService,
    private readonly emailsService: EmailsService,
  ) {}

  async createTicket(dto: CreateSupportTicketDto, user: AuthenticatedUser) {
    const now = new Date();

    const ticket = this.ticketsRepository.create({
      requesterId: user.id,
      category: dto.category,
      priority: dto.priority ?? SupportTicketPriority.NORMAL,
      status: SupportTicketStatus.OPEN,
      subject: dto.subject.trim(),
      description: dto.description.trim(),
      relatedBookingId: dto.relatedBookingId,
      relatedParcelId: dto.relatedParcelId,
      relatedTripId: dto.relatedTripId,
      relatedPaymentId: dto.relatedPaymentId,
      relatedDisputeId: dto.relatedDisputeId,
      lastMessageAt: now,
      metadata: {},
    });

    const savedTicket = await this.ticketsRepository.save(ticket);

    await this.messagesRepository.save(
      this.messagesRepository.create({
        ticketId: savedTicket.id,
        senderId: user.id,
        message: dto.description.trim(),
        isAdmin: false,
        isInternalNote: false,
        metadata: {
          source: 'ticket_creation',
        },
      }),
    );

    await this.auditLogsService.create({
      actor: user,
      targetUserId: user.id,
      action: AuditAction.SUPPORT_TICKET_CREATED,
      targetType: AuditTargetType.SUPPORT_TICKET,
      targetId: savedTicket.id,
      title: 'Ticket support créé',
      description: `Ticket support créé : ${savedTicket.subject}`,
      metadata: {
        ticketId: savedTicket.id,
        category: savedTicket.category,
        priority: savedTicket.priority,
        relatedBookingId: savedTicket.relatedBookingId,
        relatedParcelId: savedTicket.relatedParcelId,
        relatedTripId: savedTicket.relatedTripId,
        relatedPaymentId: savedTicket.relatedPaymentId,
        relatedDisputeId: savedTicket.relatedDisputeId,
      },
    });

    await this.emailRequesterForTicketCreated(savedTicket, user);

    return this.findOne(savedTicket.id, user);
  }

  async findMyTickets(user: AuthenticatedUser) {
    const tickets = await this.ticketsRepository.find({
      where: {
        requesterId: user.id,
      },
      order: {
        lastMessageAt: 'DESC',
        createdAt: 'DESC',
      },
      take: 100,
    });

    // La note interne admin ne quitte jamais le back-office.
    return tickets.map((ticket) => this.sanitizeTicketForRequester(ticket));
  }

  async findAllForAdmin(user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.ticketsRepository.find({
      relations: {
        requester: true,
        assignedAdmin: true,
      },
      order: {
        lastMessageAt: 'DESC',
        createdAt: 'DESC',
      },
      take: 300,
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const ticket = await this.ticketsRepository.findOne({
      where: {
        id,
      },
      relations: {
        requester: true,
        assignedAdmin: true,
        messages: {
          sender: true,
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket support introuvable.');
    }

    if (user.role !== 'admin' && ticket.requesterId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez consulter que vos propres tickets support.',
      );
    }

    ticket.messages = [...(ticket.messages ?? [])].sort((first, second) => {
      return (
        new Date(first.createdAt).getTime() -
        new Date(second.createdAt).getTime()
      );
    });

    if (user.role === 'admin') {
      return ticket;
    }

    // Le demandeur ne reçoit ni les notes internes, ni la note admin du dossier.
    const visibleTicket = this.sanitizeTicketForRequester(ticket);

    visibleTicket.messages = (ticket.messages ?? [])
      .filter((message) => !message.isInternalNote)
      .map((message) => this.sanitizeMessageForRequester(message));

    return visibleTicket;
  }

  /** L'expéditeur d'un message est réduit à son identité affichable. */
  private sanitizeMessageForRequester(message: SupportTicketMessageEntity) {
    if (!message.sender) {
      return message;
    }

    return {
      ...message,
      sender: {
        id: message.sender.id,
        firstName: message.sender.firstName,
        lastName: message.sender.lastName,
      },
    } as SupportTicketMessageEntity;
  }

  /** Retire du ticket tout ce qui appartient au back-office. */
  private sanitizeTicketForRequester(ticket: SupportTicketEntity) {
    const { adminNote: _adminNote, ...visible } = ticket;

    return visible as SupportTicketEntity;
  }

  async replyToTicket(
    id: string,
    dto: CreateSupportTicketMessageDto,
    user: AuthenticatedUser,
  ) {
    const ticket = await this.findTicketForReply(id, user);

    if (ticket.status === SupportTicketStatus.CLOSED && user.role !== 'admin') {
      throw new BadRequestException(
        'Ce ticket est fermé. Créez un nouveau ticket si le problème continue.',
      );
    }

    const isAdmin = user.role === 'admin';
    const isInternalNote = isAdmin ? Boolean(dto.isInternalNote) : false;

    const message = await this.messagesRepository.save(
      this.messagesRepository.create({
        ticketId: ticket.id,
        senderId: user.id,
        message: dto.message.trim(),
        isAdmin,
        isInternalNote,
        metadata: {},
      }),
    );

    ticket.lastMessageAt = new Date();

    if (isAdmin) {
      ticket.assignedAdminId = ticket.assignedAdminId ?? user.id;

      if (ticket.status === SupportTicketStatus.OPEN) {
        ticket.status = SupportTicketStatus.IN_PROGRESS;
      }
    } else if (
      ticket.status === SupportTicketStatus.RESOLVED ||
      ticket.status === SupportTicketStatus.CLOSED
    ) {
      ticket.status = SupportTicketStatus.OPEN;
      ticket.resolvedAt = undefined;
      ticket.closedAt = undefined;
    }

    const savedTicket = await this.ticketsRepository.save(ticket);

    await this.auditLogsService.create({
      actor: user,
      targetUserId: savedTicket.requesterId,
      action: AuditAction.SUPPORT_TICKET_REPLIED,
      targetType: AuditTargetType.SUPPORT_TICKET,
      targetId: savedTicket.id,
      title: isAdmin ? 'Réponse admin au ticket' : 'Réponse utilisateur au ticket',
      description: `Réponse ajoutée au ticket : ${savedTicket.subject}`,
      metadata: {
        ticketId: savedTicket.id,
        messageId: message.id,
        isAdmin,
        isInternalNote: message.isInternalNote,
      },
    });

    if (isAdmin && !isInternalNote) {
      await this.notifyRequesterOfAdminReply(savedTicket, message);
      await this.emailRequesterForAdminReply(savedTicket);
    }

    if (!isAdmin) {
      await this.notifyAssignedAdminOfUserReply(savedTicket, message, user);
    }

    return this.findOne(savedTicket.id, user);
  }

  async updateTicketStatus(
    id: string,
    dto: UpdateSupportTicketStatusDto,
    user: AuthenticatedUser,
  ) {
    this.validateAdmin(user);

    const ticket = await this.ticketsRepository.findOne({
      where: {
        id,
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket support introuvable.');
    }

    const previousStatus = ticket.status;
    const previousPriority = ticket.priority;

    ticket.status = dto.status;
    ticket.priority = dto.priority ?? ticket.priority;
    ticket.adminNote = dto.adminNote ?? ticket.adminNote;
    ticket.assignedAdminId = dto.assignToMe
      ? user.id
      : ticket.assignedAdminId ?? user.id;

    if (dto.status === SupportTicketStatus.RESOLVED) {
      ticket.resolvedAt = new Date();
      ticket.closedAt = undefined;
    }

    if (dto.status === SupportTicketStatus.CLOSED) {
      ticket.closedAt = new Date();
      ticket.resolvedAt = ticket.resolvedAt ?? new Date();
    }

    if (
      dto.status === SupportTicketStatus.OPEN ||
      dto.status === SupportTicketStatus.IN_PROGRESS
    ) {
      ticket.resolvedAt = undefined;
      ticket.closedAt = undefined;
    }

    ticket.lastMessageAt = new Date();

    const savedTicket = await this.ticketsRepository.save(ticket);

    await this.auditLogsService.create({
      actor: user,
      targetUserId: savedTicket.requesterId,
      action: AuditAction.SUPPORT_TICKET_STATUS_UPDATED,
      targetType: AuditTargetType.SUPPORT_TICKET,
      targetId: savedTicket.id,
      title: 'Statut ticket support modifié',
      description: `Ticket "${savedTicket.subject}" passé de ${previousStatus} à ${savedTicket.status}.`,
      adminNote: dto.adminNote,
      metadata: {
        ticketId: savedTicket.id,
        previousStatus,
        nextStatus: savedTicket.status,
        previousPriority,
        nextPriority: savedTicket.priority,
        assignedAdminId: savedTicket.assignedAdminId,
      },
    });

    if (
      previousStatus !== savedTicket.status ||
      previousPriority !== savedTicket.priority
    ) {
      await this.notifyRequesterOfStatusUpdate(
        savedTicket,
        previousStatus,
        previousPriority,
      );

      await this.emailRequesterForStatusUpdate(savedTicket);
    }

    return this.findOne(savedTicket.id, user);
  }

  async getStatsForAdmin(user: AuthenticatedUser) {
    this.validateAdmin(user);

    const [total, open, inProgress, resolved, closed, urgent] =
      await Promise.all([
        this.ticketsRepository.count(),
        this.ticketsRepository.count({
          where: {
            status: SupportTicketStatus.OPEN,
          },
        }),
        this.ticketsRepository.count({
          where: {
            status: SupportTicketStatus.IN_PROGRESS,
          },
        }),
        this.ticketsRepository.count({
          where: {
            status: SupportTicketStatus.RESOLVED,
          },
        }),
        this.ticketsRepository.count({
          where: {
            status: SupportTicketStatus.CLOSED,
          },
        }),
        this.ticketsRepository.count({
          where: {
            priority: SupportTicketPriority.URGENT,
          },
        }),
      ]);

    return {
      total,
      open,
      inProgress,
      resolved,
      closed,
      urgent,
    };
  }

  private async notifyRequesterOfAdminReply(
    ticket: SupportTicketEntity,
    message: SupportTicketMessageEntity,
  ) {
    await this.notificationsService.createForUser({
      userId: ticket.requesterId,
      title: 'Réponse du support ColiTrip',
      message: `Le support ColiTrip a répondu à votre ticket : ${ticket.subject}.`,
      type: NotificationType.SYSTEM,
      data: {
        ticketId: ticket.id,
        messageId: message.id,
        status: ticket.status,
        category: ticket.category,
        priority: ticket.priority,
        url: `/support?ticketId=${ticket.id}`,
        source: 'support_ticket_reply',
      },
    });
  }

  private async notifyRequesterOfStatusUpdate(
    ticket: SupportTicketEntity,
    previousStatus: SupportTicketStatus,
    previousPriority: SupportTicketPriority,
  ) {
    await this.notificationsService.createForUser({
      userId: ticket.requesterId,
      title: 'Ticket support mis à jour',
      message: `Votre ticket "${ticket.subject}" est maintenant ${this.getStatusLabel(ticket.status)}.`,
      type: NotificationType.SYSTEM,
      data: {
        ticketId: ticket.id,
        previousStatus,
        nextStatus: ticket.status,
        previousPriority,
        nextPriority: ticket.priority,
        category: ticket.category,
        url: `/support?ticketId=${ticket.id}`,
        source: 'support_ticket_status_update',
      },
    });
  }

  private async notifyAssignedAdminOfUserReply(
    ticket: SupportTicketEntity,
    message: SupportTicketMessageEntity,
    user: AuthenticatedUser,
  ) {
    if (!ticket.assignedAdminId || ticket.assignedAdminId === user.id) {
      return;
    }

    await this.notificationsService.createForUser({
      userId: ticket.assignedAdminId,
      title: 'Réponse utilisateur au ticket',
      message: `L’utilisateur a répondu au ticket : ${ticket.subject}.`,
      type: NotificationType.SYSTEM,
      data: {
        ticketId: ticket.id,
        messageId: message.id,
        requesterId: ticket.requesterId,
        url: `/support?ticketId=${ticket.id}`,
        source: 'support_ticket_user_reply',
      },
    });
  }

  private async emailRequesterForTicketCreated(
    ticket: SupportTicketEntity,
    user: AuthenticatedUser,
  ) {
    const requester = await this.findRequester(ticket.requesterId);

    const to = requester?.email ?? user.email;

    if (!to) return;

    await this.emailsService.sendSupportTicketCreatedEmail({
      to,
      toUserId: ticket.requesterId,
      userFirstName: requester?.firstName,
      ticketId: ticket.id,
      ticketSubject: ticket.subject,
      ticketStatus: ticket.status,
      ticketUrl: this.buildTicketUrl(ticket.id),
    });
  }

  private async emailRequesterForAdminReply(ticket: SupportTicketEntity) {
    const requester = await this.findRequester(ticket.requesterId);

    if (!requester?.email) return;

    await this.emailsService.sendSupportTicketReplyEmail({
      to: requester.email,
      toUserId: ticket.requesterId,
      userFirstName: requester.firstName,
      ticketId: ticket.id,
      ticketSubject: ticket.subject,
      ticketStatus: ticket.status,
      ticketUrl: this.buildTicketUrl(ticket.id),
    });
  }

  private async emailRequesterForStatusUpdate(ticket: SupportTicketEntity) {
    const requester = await this.findRequester(ticket.requesterId);

    if (!requester?.email) return;

    await this.emailsService.sendSupportTicketStatusUpdatedEmail({
      to: requester.email,
      toUserId: ticket.requesterId,
      userFirstName: requester.firstName,
      ticketId: ticket.id,
      ticketSubject: ticket.subject,
      ticketStatus: this.getStatusLabel(ticket.status),
      ticketUrl: this.buildTicketUrl(ticket.id),
    });
  }

  private async findRequester(userId: string) {
    return this.usersRepository.findOne({
      where: {
        id: userId,
      },
    });
  }

  private buildTicketUrl(ticketId: string) {
    const baseUrl =
      process.env.PUBLIC_WEB_APP_URL?.trim() || 'http://localhost:3000';

    return `${baseUrl.replace(/\/$/, '')}/support?ticketId=${ticketId}`;
  }

  private getStatusLabel(status: SupportTicketStatus) {
    const labels: Record<SupportTicketStatus, string> = {
      [SupportTicketStatus.OPEN]: 'ouvert',
      [SupportTicketStatus.IN_PROGRESS]: 'en cours de traitement',
      [SupportTicketStatus.RESOLVED]: 'résolu',
      [SupportTicketStatus.CLOSED]: 'fermé',
    };

    return labels[status] ?? status;
  }

  private async findTicketForReply(id: string, user: AuthenticatedUser) {
    const ticket = await this.ticketsRepository.findOne({
      where: {
        id,
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket support introuvable.');
    }

    if (user.role !== 'admin' && ticket.requesterId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez répondre qu’à vos propres tickets support.',
      );
    }

    return ticket;
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action.',
      );
    }
  }
}