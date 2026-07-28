import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { BookingEntity, BookingStatus } from '../../database/entities/bookings.entity';
import {
  MessageEntity,
  MessageModerationStatus,
  MessageStatus,
} from '../../database/entities/messages.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import {
  UserEntity,
  UserRole,
} from '../../database/entities/users.entity';
import {
  AiService,
  ColigoOpenAiModerationResult,
  MessageAiModerationResult,
} from '../ai/ai.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { ReportMessageDto } from './dto/report-message.dto';
import { ConversationAiAnalysisEntity } from '../../database/entities/conversation-ai-analyses.entity';
import { AccountAccessService } from '../account-access/account-access.service';

@Injectable()
export class MessagingService {
  constructor(
    @InjectRepository(MessageEntity)
    private readonly messagesRepository: Repository<MessageEntity>,

    @InjectRepository(ConversationAiAnalysisEntity)
    private readonly conversationAiAnalysesRepository: Repository<ConversationAiAnalysisEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    private readonly notificationsService: NotificationsService,
    private readonly auditLogsService: AuditLogsService,
    private readonly aiService: AiService,
    private readonly accountAccessService: AccountAccessService,
  ) {}

  async getUnreadCount(user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return {
        unread: 0,
      };
    }

    const unread = await this.messagesRepository.count({
      where: {
        recipientId: user.id,
        isRead: false,
        status: Not(MessageStatus.ARCHIVED),
      },
    });

    return {
      unread,
    };
  }

  async findReportedMessages(user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.messagesRepository.find({
      where: {
        isReported: true,
      },
      relations: {
        booking: true,
        sender: true,
        recipient: true,
        reportedBy: true,
        moderatedBy: true,
      },
      order: {
        reportedAt: 'DESC',
      },
    });
  }

  async findMyConversations(user: AuthenticatedUser) {
    const bookings = await this.bookingsRepository.find({
      where:
        user.role === 'admin'
          ? {}
          : [
              {
                senderId: user.id,
              },
              {
                travelerId: user.id,
              },
            ],
      relations: {
        sender: true,
        traveler: true,
        parcel: true,
        trip: true,
      },
      order: {
        updatedAt: 'DESC',
      },
    });

    const conversations = await Promise.all(
      bookings.map(async (booking) => {
        const lastMessage = await this.messagesRepository.findOne({
          where:
            user.role === 'admin'
              ? {
                  bookingId: booking.id,
                }
              : {
                  bookingId: booking.id,
                  status: Not(MessageStatus.ARCHIVED),
                },
          relations: {
            sender: true,
            recipient: true,
          },
          order: {
            createdAt: 'DESC',
          },
        });

        const unreadCount =
          user.role === 'admin'
            ? 0
            : await this.messagesRepository.count({
                where: {
                  bookingId: booking.id,
                  recipientId: user.id,
                  isRead: false,
                  status: Not(MessageStatus.ARCHIVED),
                },
              });

        const isAdmin = user.role === 'admin';

        return {
          bookingId: booking.id,
          booking: isAdmin ? booking : this.sanitizeBooking(booking),
          lastMessage: isAdmin ? lastMessage : this.sanitizeMessage(lastMessage),
          unreadCount,
          otherUser: isAdmin
            ? this.getOtherUserForBooking(booking, user)
            : this.sanitizeUser(this.getOtherUserForBooking(booking, user)),
          updatedAt: lastMessage?.createdAt ?? booking.updatedAt,
        };
      }),
    );

    return conversations.sort((first, second) => {
      const firstDate = new Date(first.updatedAt).getTime();
      const secondDate = new Date(second.updatedAt).getTime();

      return secondDate - firstDate;
    });
  }

  async findBookingMessages(bookingId: string, user: AuthenticatedUser) {
    const booking = await this.findBookingOrFail(bookingId);

    this.validateBookingAccess(booking, user);

    await this.markUnreadMessagesAsReadForBooking(bookingId, user);

    const messages = await this.messagesRepository.find({
      where:
        user.role === 'admin'
          ? {
              bookingId,
            }
          : {
              bookingId,
              status: Not(MessageStatus.ARCHIVED),
            },
      relations: {
        sender: true,
        recipient: true,
        reportedBy: true,
        moderatedBy: true,
      },
      order: {
        createdAt: 'ASC',
      },
    });

    if (user.role === 'admin') {
      return {
        booking,
        otherUser: this.getOtherUserForBooking(booking, user),
        messages,
      };
    }

    return {
      booking: this.sanitizeBooking(booking),
      otherUser: this.sanitizeUser(this.getOtherUserForBooking(booking, user)),
      messages: messages.map((message) => this.sanitizeMessage(message)),
    };
  }

  async analyzeBookingConversationWithAi(
    bookingId: string,
    user: AuthenticatedUser,
  ) {
    this.validateAdmin(user);

    const booking = await this.findBookingOrFail(bookingId);

    const messages = await this.messagesRepository.find({
      where: {
        bookingId,
        status: Not(MessageStatus.ARCHIVED),
      },
      relations: {
        sender: true,
        recipient: true,
      },
      order: {
        createdAt: 'ASC',
      },
    });

    if (messages.length === 0) {
      throw new BadRequestException(
        'Impossible d’analyser une conversation vide.',
      );
    }

    const latestMessage = messages[messages.length - 1];

    const conversation = messages.slice(-30).map((message) => ({
      id: message.id,
      senderId: message.senderId,
      senderRole: message.sender?.role,
      senderLabel: this.getUserDisplayName(message.sender),
      content: message.content,
      createdAt: message.createdAt?.toISOString(),
    }));

    const aiAnalysis = await this.aiService.analyzeConversationModeration({
      latestMessage: latestMessage.content,
      conversation,
      context: {
        bookingId: booking.id,
        senderId: latestMessage.senderId,
        recipientId: latestMessage.recipientId,
        source: 'admin_full_conversation_scan',
      },
    });

    const suspiciousUserId = this.resolveSuspiciousUserIdFromConversation(
      messages,
      aiAnalysis.latestMessageFlagged,
      latestMessage.senderId,
    );

    const analysis = this.conversationAiAnalysesRepository.create({
      bookingId: booking.id,
      analyzedById: user.id,
      suspiciousUserId,
      provider: aiAnalysis.provider,
      model: aiAnalysis.model,
      flagged: aiAnalysis.flagged,
      latestMessageFlagged: aiAnalysis.latestMessageFlagged,
      riskLevel: aiAnalysis.riskLevel,
      riskScore: aiAnalysis.riskScore,
      detectedIntents: aiAnalysis.detectedIntents,
      summary: aiAnalysis.summary,
      evidence: aiAnalysis.evidence,
      recommendedAction: aiAnalysis.recommendedAction,
      userFacingWarning: aiAnalysis.userFacingWarning,
      adminReason: aiAnalysis.adminReason,
      confidence: aiAnalysis.confidence,
      shouldNotifyAdmin: aiAnalysis.shouldNotifyAdmin,
      shouldAutoRestrict: aiAnalysis.shouldAutoRestrict,
      rawAnalysis: aiAnalysis,
    });

    const savedAnalysis =
      await this.conversationAiAnalysesRepository.save(analysis);

    await this.auditLogsService.logMessageModeration({
      actor: user,
      action: 'reported',
      messageId: latestMessage.id,
      bookingId: booking.id,
      senderId: suspiciousUserId,
      recipientId: latestMessage.recipientId,
      reason: `Analyse conversation OpenAI : ${aiAnalysis.riskLevel}`,
      adminNote: aiAnalysis.adminReason,
      metadata: {
        source: 'admin_full_conversation_scan',
        conversationAiAnalysisId: savedAnalysis.id,
        provider: aiAnalysis.provider,
        model: aiAnalysis.model,
        flagged: aiAnalysis.flagged,
        latestMessageFlagged: aiAnalysis.latestMessageFlagged,
        riskLevel: aiAnalysis.riskLevel,
        riskScore: aiAnalysis.riskScore,
        detectedIntents: aiAnalysis.detectedIntents,
        recommendedAction: aiAnalysis.recommendedAction,
        evidence: aiAnalysis.evidence,
        confidence: aiAnalysis.confidence,
      },
    });

    return this.conversationAiAnalysesRepository.findOne({
      where: {
        id: savedAnalysis.id,
      },
      relations: {
        booking: true,
        analyzedBy: true,
        suspiciousUser: true,
      },
    });
  }

  async sendBookingMessage(
    bookingId: string,
    dto: CreateMessageDto,
    user: AuthenticatedUser,
  ) {
    const booking = await this.findBookingOrFail(bookingId);

    this.validateBookingAccess(booking, user);
    this.validateBookingCanReceiveMessages(booking);

    await this.accountAccessService.assertCanSendMessage(user);

    const content = dto.content.trim();

    if (!content) {
      throw new BadRequestException('Le message ne peut pas être vide.');
    }

    this.validateMessageContent(content);

    const recipientId = this.resolveRecipientId(booking, user);

    if (!recipientId) {
      throw new BadRequestException(
        'Impossible de déterminer le destinataire du message.',
      );
    }

    const aiAnalysis = await this.analyzeMessageConversationWithOpenAi({
      bookingId: booking.id,
      latestMessage: content,
      senderId: user.id,
      recipientId,
      senderRole: user.role,
      senderLabel: user.email ?? user.id,
      source: 'message_send',
    });

    const now = new Date();
    const shouldReportMessage = this.shouldReportMessageFromAi(aiAnalysis);

    const message = this.messagesRepository.create({
      bookingId: booking.id,
      senderId: user.id,
      recipientId,
      content,
      status: MessageStatus.SENT,
            moderationStatus: shouldReportMessage
        ? MessageModerationStatus.REPORTED
        : MessageModerationStatus.CLEAR,
      isReported: shouldReportMessage,
      reportReason: shouldReportMessage
        ? `Analyse OpenAI : ${aiAnalysis.summary || 'Message suspect'}`
        : undefined,
      reportMessage: shouldReportMessage ? aiAnalysis.adminReason : undefined,
      reportedAt: shouldReportMessage ? now : undefined,
      aiFlagged: shouldReportMessage,
      aiRiskLevel: aiAnalysis.riskLevel,
      aiRiskType: aiAnalysis.detectedIntents.join(', '),
      aiRecommendation: aiAnalysis.recommendedAction,
      aiReason: aiAnalysis.adminReason,
      aiConfidence: aiAnalysis.confidence,
      aiAnalysis,
      aiAnalyzedAt: now,
      metadata: {
        clientReference: dto.clientReference,
        aiModeration: aiAnalysis,
        aiProvider: aiAnalysis.provider,
        aiModel: aiAnalysis.model,
      },
    });

    const savedMessage = await this.messagesRepository.save(message);

    if (shouldReportMessage) {
      await this.auditLogsService.logMessageModeration({
        actor: user,
        action: 'reported',
        messageId: savedMessage.id,
        bookingId: savedMessage.bookingId,
        senderId: savedMessage.senderId,
        recipientId: savedMessage.recipientId,
        reason: savedMessage.reportReason,
        adminNote: savedMessage.reportMessage,
        metadata: {
          source: 'openai_conversation_moderation',
          provider: aiAnalysis.provider,
          model: aiAnalysis.model,
          riskLevel: aiAnalysis.riskLevel,
          riskScore: aiAnalysis.riskScore,
          detectedIntents: aiAnalysis.detectedIntents,
          recommendedAction: aiAnalysis.recommendedAction,
          evidence: aiAnalysis.evidence,
          confidence: aiAnalysis.confidence,
        },
      });

      await this.notifyAdminsOfReport(savedMessage, user);
    }

    await this.notifyRecipient(savedMessage, booking, user);

    const fullMessage = await this.findOneMessage(savedMessage.id);

    return user.role === 'admin'
      ? fullMessage
      : this.sanitizeMessage(fullMessage);
  }

  async markMessageAsRead(id: string, user: AuthenticatedUser) {
    const message = await this.findOneMessage(id);

    if (user.role !== 'admin' && message.recipientId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas marquer ce message comme lu.',
      );
    }

    message.isRead = true;
    message.status =
      message.status === MessageStatus.ARCHIVED
        ? MessageStatus.ARCHIVED
        : MessageStatus.READ;
    message.readAt = new Date();

    const savedMessage = await this.messagesRepository.save(message);

    return user.role === 'admin'
      ? savedMessage
      : this.sanitizeMessage(savedMessage);
  }

  async reportMessage(
    id: string,
    dto: ReportMessageDto,
    user: AuthenticatedUser,
  ) {
    const message = await this.findOneMessage(id);

    if (!message.booking) {
      message.booking = await this.findBookingOrFail(message.bookingId);
    }

    this.validateBookingAccess(message.booking, user);

    if (user.role !== 'admin' && message.senderId === user.id) {
      throw new BadRequestException(
        'Vous ne pouvez pas signaler votre propre message.',
      );
    }

    if (message.status === MessageStatus.ARCHIVED) {
      throw new BadRequestException('Ce message est déjà archivé.');
    }

    message.isReported = true;
    message.moderationStatus = MessageModerationStatus.REPORTED;
    message.reportedById = user.id;
    message.reportReason = dto.reason?.trim() || 'Signalement utilisateur';
    message.reportMessage = dto.message?.trim() || undefined;
    message.reportedAt = new Date();
    message.metadata = {
      ...this.toMetadata(message.metadata),
      lastReport: {
        reason: message.reportReason,
        message: message.reportMessage,
        reportedById: user.id,
        reportedAt: message.reportedAt.toISOString(),
      },
    };

    const savedMessage = await this.messagesRepository.save(message);

    await this.auditLogsService.logMessageModeration({
      actor: user,
      action: 'reported',
      messageId: savedMessage.id,
      bookingId: savedMessage.bookingId,
      senderId: savedMessage.senderId,
      recipientId: savedMessage.recipientId,
      reason: savedMessage.reportReason,
      adminNote: savedMessage.reportMessage,
    });

    await this.notifyAdminsOfReport(savedMessage, user);

    const reportedMessage = await this.findOneMessage(savedMessage.id);

    return user.role === 'admin'
      ? reportedMessage
      : this.sanitizeMessage(reportedMessage);
  }

  async analyzeMessageWithAi(id: string, user: AuthenticatedUser) {
    this.validateAdmin(user);

    const message = await this.findOneMessage(id);

    const aiAnalysis = await this.analyzeMessageConversationWithOpenAi({
      bookingId: message.bookingId,
      latestMessage: message.content,
      senderId: message.senderId,
      recipientId: message.recipientId,
      senderRole: message.sender?.role,
      senderLabel: this.getUserDisplayName(message.sender),
      source: 'manual_admin_analysis',
      latestMessageId: message.id,
    });

    const now = new Date();
    const shouldReportMessage = this.shouldReportMessageFromAi(aiAnalysis);

    message.aiFlagged = aiAnalysis.flagged;
    message.aiRiskLevel = aiAnalysis.riskLevel;
    message.aiRiskType = aiAnalysis.detectedIntents.join(', ');
    message.aiRecommendation = aiAnalysis.recommendedAction;
    message.aiReason = aiAnalysis.adminReason;
    message.aiConfidence = aiAnalysis.confidence;
    message.aiAnalysis = aiAnalysis;
    message.aiAnalyzedAt = now;
    message.metadata = {
      ...this.toMetadata(message.metadata),
      manualAiAnalysis: {
        analyzedById: user.id,
        analyzedAt: now.toISOString(),
        provider: aiAnalysis.provider,
        model: aiAnalysis.model,
        result: aiAnalysis,
      },
      aiModeration: aiAnalysis,
      aiProvider: aiAnalysis.provider,
      aiModel: aiAnalysis.model,
    };

    if (
      shouldReportMessage &&
      message.status !== MessageStatus.ARCHIVED &&
      message.moderationStatus !== MessageModerationStatus.HIDDEN
    ) {
      message.isReported = true;
      message.moderationStatus = MessageModerationStatus.REPORTED;
      message.reportReason = `Analyse OpenAI : ${
        aiAnalysis.summary || 'Message suspect'
      }`;
      message.reportMessage = aiAnalysis.adminReason;
      message.reportedAt = message.reportedAt ?? now;
    }

    const savedMessage = await this.messagesRepository.save(message);

    if (shouldReportMessage) {
      await this.auditLogsService.logMessageModeration({
        actor: user,
        action: 'reported',
        messageId: savedMessage.id,
        bookingId: savedMessage.bookingId,
        senderId: savedMessage.senderId,
        recipientId: savedMessage.recipientId,
        reason: savedMessage.reportReason,
        adminNote: savedMessage.reportMessage,
        metadata: {
          source: 'manual_openai_conversation_moderation',
          provider: aiAnalysis.provider,
          model: aiAnalysis.model,
          riskLevel: aiAnalysis.riskLevel,
          riskScore: aiAnalysis.riskScore,
          detectedIntents: aiAnalysis.detectedIntents,
          recommendedAction: aiAnalysis.recommendedAction,
          evidence: aiAnalysis.evidence,
          confidence: aiAnalysis.confidence,
        },
      });
    }

    return this.findOneMessage(savedMessage.id);
  }

  async archiveMessage(
    id: string,
    dto: ReportMessageDto,
    user: AuthenticatedUser,
  ) {
    this.validateAdmin(user);

    const message = await this.findOneMessage(id);

    message.status = MessageStatus.ARCHIVED;
    message.moderationStatus = MessageModerationStatus.HIDDEN;
    message.moderatedById = user.id;
    message.moderationNote =
      dto.adminNote?.trim() ||
      dto.message?.trim() ||
      'Message masqué par modération.';
    message.moderatedAt = new Date();
    message.metadata = {
      ...this.toMetadata(message.metadata),
      moderation: {
        action: 'archive',
        moderatedById: user.id,
        moderatedAt: message.moderatedAt.toISOString(),
        note: message.moderationNote,
      },
    };

    const savedMessage = await this.messagesRepository.save(message);

    await this.auditLogsService.logMessageModeration({
      actor: user,
      action: 'hidden',
      messageId: savedMessage.id,
      bookingId: savedMessage.bookingId,
      senderId: savedMessage.senderId,
      recipientId: savedMessage.recipientId,
      reason: savedMessage.reportReason,
      adminNote: savedMessage.moderationNote,
      metadata: {
        moderationStatus: savedMessage.moderationStatus,
        status: savedMessage.status,
      },
    });

    await this.notifyMessageModerated(savedMessage, 'archived');

    return this.findOneMessage(savedMessage.id);
  }

  async resolveMessageReport(
    id: string,
    dto: ReportMessageDto,
    user: AuthenticatedUser,
  ) {
    this.validateAdmin(user);

    const message = await this.findOneMessage(id);

    if (!message.isReported) {
      throw new BadRequestException(
        'Ce message n’a pas de signalement actif.',
      );
    }

    message.moderationStatus = MessageModerationStatus.RESOLVED;
    message.moderatedById = user.id;
    message.moderationNote =
      dto.adminNote?.trim() ||
      dto.message?.trim() ||
      'Signalement vérifié sans masquage du message.';
    message.moderatedAt = new Date();
    message.metadata = {
      ...this.toMetadata(message.metadata),
      moderation: {
        action: 'resolve_report',
        moderatedById: user.id,
        moderatedAt: message.moderatedAt.toISOString(),
        note: message.moderationNote,
      },
    };

    const savedMessage = await this.messagesRepository.save(message);

    await this.auditLogsService.logMessageModeration({
      actor: user,
      action: 'resolved',
      messageId: savedMessage.id,
      bookingId: savedMessage.bookingId,
      senderId: savedMessage.senderId,
      recipientId: savedMessage.recipientId,
      reason: savedMessage.reportReason,
      adminNote: savedMessage.moderationNote,
      metadata: {
        moderationStatus: savedMessage.moderationStatus,
        status: savedMessage.status,
      },
    });

    return this.findOneMessage(savedMessage.id);
  }

  private async findOneMessage(id: string) {
    const message = await this.messagesRepository.findOne({
      where: {
        id,
      },
      relations: {
        booking: true,
        sender: true,
        recipient: true,
        reportedBy: true,
        moderatedBy: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message introuvable');
    }

    return message;
  }

  private async findBookingOrFail(bookingId: string) {
    const booking = await this.bookingsRepository.findOne({
      where: {
        id: bookingId,
      },
      relations: {
        sender: true,
        traveler: true,
        parcel: true,
        trip: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Réservation introuvable');
    }

    return booking;
  }

  private validateBookingCanReceiveMessages(booking: BookingEntity) {
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException(
        'La messagerie est fermée pour une réservation annulée.',
      );
    }
  }

  /**
   * Identité publique d'un participant : ni email, ni téléphone.
   * Le correspondant n'a besoin que d'un nom pour la conversation.
   */
  private sanitizeUser(user?: UserEntity | null) {
    if (!user) return undefined;

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }

  /** Contexte colis sans destinataire ni téléphone. */
  private sanitizeParcel(parcel?: ParcelEntity | null) {
    if (!parcel) return undefined;

    return {
      id: parcel.id,
      title: parcel.title,
      category: parcel.category,
      weightKg: parcel.weightKg,
      departureCountry: parcel.departureCountry,
      departureCity: parcel.departureCity,
      arrivalCountry: parcel.arrivalCountry,
      arrivalCity: parcel.arrivalCity,
      status: parcel.status,
    };
  }

  /** Contexte opérationnel de la conversation : aucun code, aucun montant. */
  private sanitizeBooking(booking?: BookingEntity | null) {
    if (!booking) return undefined;

    return {
      id: booking.id,
      senderId: booking.senderId,
      travelerId: booking.travelerId,
      parcelId: booking.parcelId,
      tripId: booking.tripId,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      parcel: this.sanitizeParcel(booking.parcel),
      trip: booking.trip,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    };
  }

  /**
   * Message vu par un participant : le verdict de modération interne
   * (analyse IA, motif de signalement, note admin) ne quitte pas le back-office.
   */
  private sanitizeMessage(message?: MessageEntity | null) {
    if (!message) return undefined;

    return {
      id: message.id,
      bookingId: message.bookingId,
      senderId: message.senderId,
      recipientId: message.recipientId,
      content: message.content,
      status: message.status,
      moderationStatus: message.moderationStatus,
      isReported: message.isReported,
      isRead: message.isRead,
      readAt: message.readAt,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
      sender: this.sanitizeUser(message.sender),
      recipient: this.sanitizeUser(message.recipient),
    };
  }

  private validateBookingAccess(
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    if (user.role === 'admin') {
      return;
    }

    if (booking.senderId !== user.id && booking.travelerId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas accéder à cette conversation.',
      );
    }
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action.',
      );
    }
  }

  private resolveRecipientId(booking: BookingEntity, user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return booking.senderId || booking.travelerId;
    }

    if (booking.senderId === user.id) {
      return booking.travelerId;
    }

    if (booking.travelerId === user.id) {
      return booking.senderId;
    }

    return '';
  }

  private getOtherUserForBooking(
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    if (booking.senderId === user.id) {
      return booking.traveler;
    }

    if (booking.travelerId === user.id) {
      return booking.sender;
    }

    return booking.sender ?? booking.traveler;
  }

  private async markUnreadMessagesAsReadForBooking(
    bookingId: string,
    user: AuthenticatedUser,
  ) {
    if (user.role === 'admin') {
      return;
    }

    const unreadMessages = await this.messagesRepository
      .createQueryBuilder('message')
      .where('message.bookingId = :bookingId', { bookingId })
      .andWhere('message.recipientId = :recipientId', { recipientId: user.id })
      .andWhere('message.isRead = false')
      .andWhere('message.status != :archivedStatus', {
        archivedStatus: MessageStatus.ARCHIVED,
      })
      .getMany();

    if (unreadMessages.length === 0) {
      return;
    }

    const now = new Date();

    await Promise.all(
      unreadMessages.map((message) => {
        message.isRead = true;
        message.status = MessageStatus.READ;
        message.readAt = now;

        return this.messagesRepository.save(message);
      }),
    );
  }

  private resolveSuspiciousUserIdFromConversation(
    messages: MessageEntity[],
    latestMessageFlagged: boolean,
    latestSenderId: string,
  ) {
    if (latestMessageFlagged) {
      return latestSenderId;
    }

    const lastFlaggedMessage = [...messages]
      .reverse()
      .find(
        (message) =>
          message.aiFlagged ||
          message.isReported ||
          message.moderationStatus === MessageModerationStatus.REPORTED ||
          message.moderationStatus === MessageModerationStatus.HIDDEN,
      );

    return lastFlaggedMessage?.senderId ?? latestSenderId;
  }

  private async analyzeMessageConversationWithOpenAi(input: {
    bookingId: string;
    latestMessage: string;
    senderId: string;
    recipientId: string;
    senderRole?: string;
    senderLabel?: string;
    source: 'message_send' | 'manual_admin_analysis';
    latestMessageId?: string;
  }): Promise<ColigoOpenAiModerationResult> {
    const conversation = await this.buildOpenAiConversationContext({
      bookingId: input.bookingId,
      latestMessage: input.latestMessage,
      senderId: input.senderId,
      senderRole: input.senderRole,
      senderLabel: input.senderLabel,
      latestMessageId: input.latestMessageId,
    });

    try {
      return await this.aiService.analyzeConversationModeration({
        latestMessage: input.latestMessage,
        conversation,
        context: {
          bookingId: input.bookingId,
          senderId: input.senderId,
          recipientId: input.recipientId,
          source: input.source,
        },
      });
    } catch (error) {
      const localFallback = this.aiService.analyzeMessageModeration({
        content: input.latestMessage,
        bookingId: input.bookingId,
        senderId: input.senderId,
        recipientId: input.recipientId,
      });

      return {
        provider: 'openai',
        model: 'local-fallback',
        flagged: localFallback.flagged,
        latestMessageFlagged: localFallback.flagged,
        latestMessageReason: localFallback.reason,
        riskLevel: localFallback.riskLevel,
        riskScore: localFallback.riskScore,
        detectedIntents:
          localFallback.riskTypes.length > 0
            ? localFallback.riskTypes
            : ['none'],
        summary: localFallback.title,
        evidence: localFallback.matchedSignals,
        recommendedAction: localFallback.recommendation,
        userFacingWarning: localFallback.flagged
          ? 'Votre message semble enfreindre une règle ColiTrip. Merci de garder les échanges, paiements et arrangements dans la plateforme.'
          : '',
        adminReason: [
          'OpenAI n’a pas pu analyser ce message. Fallback local utilisé.',
          localFallback.reason,
          error instanceof Error ? `Erreur OpenAI : ${error.message}` : '',
        ]
          .filter(Boolean)
          .join(' '),
        confidence: localFallback.confidence,
        shouldNotifyAdmin: localFallback.flagged,
        shouldAutoRestrict: false,
      };
    }
  }

  private async buildOpenAiConversationContext(input: {
    bookingId: string;
    latestMessage: string;
    senderId: string;
    senderRole?: string;
    senderLabel?: string;
    latestMessageId?: string;
  }) {
    const previousMessages = await this.messagesRepository.find({
      where: {
        bookingId: input.bookingId,
        status: Not(MessageStatus.ARCHIVED),
      },
      relations: {
        sender: true,
      },
      order: {
        createdAt: 'ASC',
      },
    });

    const mappedMessages = previousMessages.slice(-29).map((message) => ({
      id: message.id,
      senderId: message.senderId,
      senderRole: message.sender?.role,
      senderLabel: this.getUserDisplayName(message.sender),
      content: message.content,
      createdAt: message.createdAt?.toISOString(),
    }));

    if (
      input.latestMessageId &&
      mappedMessages.some((message) => message.id === input.latestMessageId)
    ) {
      return mappedMessages.slice(-30);
    }

    return [
      ...mappedMessages,
      {
        senderId: input.senderId,
        senderRole: input.senderRole,
        senderLabel: input.senderLabel,
        content: input.latestMessage,
        createdAt: new Date().toISOString(),
      },
    ].slice(-30);
  }

  private getUserDisplayName(user?: UserEntity) {
    if (!user) {
      return 'Utilisateur';
    }

    const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

    return fullName || user.email || user.id;
  }

  private shouldReportMessageFromAi(aiAnalysis: ColigoOpenAiModerationResult) {
    return Boolean(aiAnalysis.latestMessageFlagged);
  }

  private validateMessageContent(content: string) {
    const normalized = this.normalizeContent(content);

    const emailRegex =
      /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

    const phoneRegex = /(?:\+?\d[\s().-]*){7,}/;

    if (emailRegex.test(content)) {
      throw new BadRequestException(
        'Pour votre sécurité, les adresses email ne peuvent pas être partagées dans la messagerie. Utilisez la messagerie ColiTrip.',
      );
    }

    if (phoneRegex.test(content)) {
      throw new BadRequestException(
        'Pour votre sécurité, les numéros de téléphone ne peuvent pas être partagés dans la messagerie. Utilisez la messagerie ColiTrip.',
      );
    }

    const externalContactTerms = [
      'whatsapp',
      'telegram',
      'signal',
      'snapchat',
      'instagram',
      'facebook',
      'messenger',
      'gmail',
      'hotmail',
      'outlook',
      'appel moi',
      'appelle moi',
      'call me',
      'text me',
      'ecris moi',
      'écris moi',
      'contacte moi',
      'contact moi',
      'mon num',
      'mon numéro',
      'mon numero',
    ];

    this.throwIfContainsAny(
      normalized,
      externalContactTerms,
      'La messagerie ColiTrip doit rester dans la plateforme. Les contacts externes ne sont pas autorisés.',
    );

    const paymentBypassTerms = [
      'cash',
      'argent comptant',
      'payer directement',
      'paiement direct',
      'en dehors de coligo',
      'hors coligo',
      'outside coligo',
      'western union',
      'moneygram',
      'paypal',
      'interac',
      'virement',
      'mandat cash',
      'moins cher sans coligo',
      'sans passer par coligo',
    ];

    this.throwIfContainsAny(
      normalized,
      paymentBypassTerms,
      'Les paiements doivent rester dans ColiTrip. Les arrangements de paiement hors plateforme sont interdits.',
    );

    const prohibitedItemTerms = [
      'arme',
      'armes',
      'munition',
      'munitions',
      'drogue',
      'cocaine',
      'cocaïne',
      'cannabis',
      'thc',
      'weed',
      'médicament',
      'medicament',
      'médicaments',
      'medicaments',
      'ordonnance',
      'passeport falsifié',
      'faux document',
      'alcool',
      'tabac',
      'cigarette',
      'dangerous product',
      'produit dangereux',
      'liquide inflammable',
      'explosif',
    ];

    this.throwIfContainsAny(
      normalized,
      prohibitedItemTerms,
      'Ce message semble mentionner un objet interdit ou risqué. ColiTrip ne permet pas ce type de transport.',
    );
  }

  private normalizeContent(content: string) {
    return content
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .trim();
  }

  private throwIfContainsAny(
    normalizedContent: string,
    terms: string[],
    message: string,
  ) {
    const matched = terms.some((term) =>
      normalizedContent.includes(this.normalizeContent(term)),
    );

    if (matched) {
      throw new BadRequestException(message);
    }
  }

  private async notifyRecipient(
    message: MessageEntity,
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    if (!message.recipientId || message.recipientId === user.id) {
      return;
    }

    const senderName = await this.getSenderDisplayName(user.id);

    await this.notificationsService.createForUser({
      userId: message.recipientId,
      title: 'Nouveau message',
      message: `${senderName} vous a envoyé un message concernant une réservation.`,
      type: NotificationType.SYSTEM,
      data: {
        messageId: message.id,
        bookingId: booking.id,
        senderId: user.id,
        source: 'messaging',
      },
    });
  }

  private async notifyAdminsOfReport(
    message: MessageEntity,
    user: AuthenticatedUser,
  ) {
    const admins = await this.usersRepository.find({
      where: {
        role: UserRole.ADMIN,
      },
    });

    if (admins.length === 0) {
      return;
    }

    const reporterName = await this.getSenderDisplayName(user.id);

    await Promise.all(
      admins.map((admin) =>
        this.notificationsService.createForUser({
          userId: admin.id,
          title: message.aiFlagged
            ? 'Message suspect détecté par IA'
            : 'Message signalé',
          message: message.aiFlagged
            ? 'L’analyse IA a signalé un message dans une conversation ColiTrip.'
            : `${reporterName} a signalé un message dans une conversation.`,
          type: NotificationType.SYSTEM,
          data: {
            messageId: message.id,
            bookingId: message.bookingId,
            reportedById: user.id,
            reason: message.reportReason,
            source: message.aiFlagged ? 'ai_premoderation' : 'message_report',
            aiRiskLevel: message.aiRiskLevel,
            aiRecommendation: message.aiRecommendation,
          },
        }),
      ),
    );
  }

  private async notifyMessageModerated(
    message: MessageEntity,
    action: 'archived',
  ) {
    const userIds = Array.from(
      new Set([message.senderId, message.recipientId].filter(Boolean)),
    ) as string[];

    await Promise.all(
      userIds.map((userId) =>
        this.notificationsService.createForUser({
          userId,
          title: 'Message modéré',
          message:
            action === 'archived'
              ? 'Un message lié à votre conversation a été masqué par modération.'
              : 'Un message lié à votre conversation a été vérifié par modération.',
          type: NotificationType.SYSTEM,
          data: {
            messageId: message.id,
            bookingId: message.bookingId,
            moderationStatus: message.moderationStatus,
            source: 'message_moderation',
          },
        }),
      ),
    );
  }

  private async getSenderDisplayName(userId: string) {
    const user = await this.usersRepository.findOne({
      where: {
        id: userId,
      },
    });

    if (!user) {
      return 'Un utilisateur';
    }

    const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

    return fullName || user.email || 'Un utilisateur';
  }

  private buildAiModerationMetadata(input: {
    existingMetadata: unknown;
    source: 'automatic_send_analysis' | 'manual_admin_analysis';
    aiAnalysis: MessageAiModerationResult;
    analyzedAt: Date;
    analyzedById?: string;
  }) {
    const metadata = this.toMetadata(input.existingMetadata);
    const existingHistory = Array.isArray(metadata.aiModerationHistory)
      ? metadata.aiModerationHistory
      : [];

    const historyEntry = {
      source: input.source,
      analyzedById: input.analyzedById,
      analyzedAt: input.analyzedAt.toISOString(),
      flagged: input.aiAnalysis.flagged,
      riskLevel: input.aiAnalysis.riskLevel,
      riskScore: input.aiAnalysis.riskScore,
      riskTypes: input.aiAnalysis.riskTypes,
      recommendation: input.aiAnalysis.recommendation,
      title: input.aiAnalysis.title,
      reason: input.aiAnalysis.reason,
      matchedSignals: input.aiAnalysis.matchedSignals,
      confidence: input.aiAnalysis.confidence,
    };

    return {
      ...metadata,
      aiModeration: input.aiAnalysis,
      manualAiAnalysis:
        input.source === 'manual_admin_analysis'
          ? {
              analyzedById: input.analyzedById,
              analyzedAt: input.analyzedAt.toISOString(),
              result: input.aiAnalysis,
            }
          : metadata.manualAiAnalysis,
      aiModerationHistory: [...existingHistory, historyEntry].slice(-30),
    };
  }

  private toMetadata(metadata: unknown) {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return {};
    }

    return metadata as Record<string, unknown>;
  }
}