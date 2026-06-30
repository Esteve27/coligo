import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../../database/entities/audit-logs.entity';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { ConversationAiAnalysisEntity } from '../../database/entities/conversation-ai-analyses.entity';
import {
  DisputeEntity,
  DisputeStatus,
} from '../../database/entities/disputes.entity';
import {
  KycStatus,
  KycVerificationEntity,
} from '../../database/entities/kyc-verifications.entity';
import {
  MessageEntity,
  MessageModerationStatus,
  MessageStatus,
} from '../../database/entities/messages.entity';
import {
  PaymentStatus,
  PaymentTransactionEntity,
} from '../../database/entities/payment-transactions.entity';
import {
  PayoutStatus,
  PayoutTransactionEntity,
} from '../../database/entities/payout-transactions.entity';
import { ReviewEntity } from '../../database/entities/reviews.entity';
import {
  UserAccountStatus,
  UserEntity,
} from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';

type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

type RiskReason = {
  label: string;
  value: string | number;
  severity: RiskLevel;
};

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    @InjectRepository(PaymentTransactionEntity)
    private readonly paymentsRepository: Repository<PaymentTransactionEntity>,

    @InjectRepository(PayoutTransactionEntity)
    private readonly payoutsRepository: Repository<PayoutTransactionEntity>,

    @InjectRepository(DisputeEntity)
    private readonly disputesRepository: Repository<DisputeEntity>,

    @InjectRepository(KycVerificationEntity)
    private readonly kycRepository: Repository<KycVerificationEntity>,

    @InjectRepository(ReviewEntity)
    private readonly reviewsRepository: Repository<ReviewEntity>,

    @InjectRepository(MessageEntity)
    private readonly messagesRepository: Repository<MessageEntity>,

    @InjectRepository(AuditLogEntity)
    private readonly auditLogsRepository: Repository<AuditLogEntity>,

    @InjectRepository(ConversationAiAnalysisEntity)
    private readonly conversationAiAnalysesRepository: Repository<ConversationAiAnalysisEntity>,
  ) {}

  async getStats(user: AuthenticatedUser) {
    this.validateAdmin(user);

    const [
      totalUsers,
      senders,
      travelers,
      admins,
      totalBookings,
      pendingBookings,
      acceptedBookings,
      deliveredBookings,
      disputedBookings,
      paidBookings,
      totalPayments,
      paidPayments,
      totalPayouts,
      paidPayouts,
      openDisputes,
      resolvedDisputes,
      pendingKyc,
      approvedKyc,
      rejectedKyc,
      totalReviews,
    ] = await Promise.all([
      this.usersRepository.count(),
      this.countUsersByRole('sender'),
      this.countUsersByRole('traveler'),
      this.countUsersByRole('admin'),

      this.bookingsRepository.count(),
      this.countBookingsByStatus(BookingStatus.PENDING),
      this.countBookingsByStatus(BookingStatus.ACCEPTED),
      this.countBookingsByStatus(BookingStatus.DELIVERED),
      this.countBookingsByStatus(BookingStatus.DISPUTED),
      this.countBookingsByPaymentStatus(BookingPaymentStatus.PAID),

      this.paymentsRepository.count(),
      this.countPaymentsByStatus(PaymentStatus.PAID),

      this.payoutsRepository.count(),
      this.countPayoutsByStatus(PayoutStatus.PAID),

      this.countDisputesByStatus(DisputeStatus.OPEN),
      this.countDisputesByStatus(DisputeStatus.RESOLVED),

      this.countKycByStatus(KycStatus.PENDING),
      this.countKycByStatus(KycStatus.APPROVED),
      this.countKycByStatus(KycStatus.REJECTED),

      this.reviewsRepository.count(),
    ]);

    return {
      users: {
        total: totalUsers,
        senders,
        travelers,
        admins,
      },
      bookings: {
        total: totalBookings,
        pending: pendingBookings,
        accepted: acceptedBookings,
        delivered: deliveredBookings,
        disputed: disputedBookings,
        paid: paidBookings,
      },
      payments: {
        total: totalPayments,
        paid: paidPayments,
      },
      payouts: {
        total: totalPayouts,
        paid: paidPayouts,
      },
      disputes: {
        open: openDisputes,
        resolved: resolvedDisputes,
      },
      kyc: {
        pending: pendingKyc,
        approved: approvedKyc,
        rejected: rejectedKyc,
      },
      reviews: {
        total: totalReviews,
      },
    };
  }

  async getRevenue(user: AuthenticatedUser) {
    this.validateAdmin(user);

    const paidPayments = await this.paymentsRepository.find({
      where: { status: PaymentStatus.PAID },
    });

    const paidPayouts = await this.payoutsRepository.find({
      where: { status: PayoutStatus.PAID },
    });

    const payablePayouts = await this.payoutsRepository.find({
      where: { status: PayoutStatus.PAYABLE },
    });

    const totalGrossRevenueUsd = this.sumMoney(
      paidPayments.map((payment) => payment.amountUsd),
    );

    const totalPlatformFeesUsd = this.sumMoney(
      paidPayments.map((payment) => payment.platformFeeUsd),
    );

    const totalTravelerPayoutsPaidUsd = this.sumMoney(
      paidPayouts.map((payout) => payout.amountUsd),
    );

    const totalTravelerPayoutsPayableUsd = this.sumMoney(
      payablePayouts.map((payout) => payout.amountUsd),
    );

    const estimatedNetPlatformRevenueUsd = Number(
      (totalPlatformFeesUsd - totalTravelerPayoutsPayableUsd * 0).toFixed(2),
    );

    return {
      currency: 'USD',
      totalGrossRevenueUsd,
      totalPlatformFeesUsd,
      totalTravelerPayoutsPaidUsd,
      totalTravelerPayoutsPayableUsd,
      estimatedNetPlatformRevenueUsd,
      notes: {
        grossRevenue: 'Somme des paiements payés par les expéditeurs.',
        platformFees:
          'Somme des frais plateforme enregistrés dans les paiements payés.',
        payoutsPaid: 'Somme des payouts déjà marqués comme payés.',
        payoutsPayable: 'Somme des payouts préparés mais pas encore payés.',
      },
    };
  }

  async getActivity(user: AuthenticatedUser) {
    this.validateAdmin(user);

    const [
      latestBookings,
      latestPayments,
      latestPayouts,
      latestDisputes,
      latestKyc,
      latestReviews,
    ] = await Promise.all([
      this.bookingsRepository.find({
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.paymentsRepository.find({
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.payoutsRepository.find({
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.disputesRepository.find({
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.kycRepository.find({
        order: { createdAt: 'DESC' },
        take: 10,
      }),
      this.reviewsRepository.find({
        order: { createdAt: 'DESC' },
        take: 10,
      }),
    ]);

    return {
      latestBookings,
      latestPayments,
      latestPayouts,
      latestDisputes,
      latestKyc,
      latestReviews,
    };
  }

  async getRiskCenter(user: AuthenticatedUser) {
    this.validateAdmin(user);

    const users = await this.usersRepository.find({
      order: {
        createdAt: 'DESC',
      },
    });

    const riskItems = await Promise.all(
      users.map(async (targetUser) => {
        const [
          sentReportedMessages,
          sentHiddenMessages,
          openDisputes,
          resolvedDisputes,
          disputedBookings,
          refundedPayments,
          sensitiveAuditLogs,
          conversationAiAnalyses,
          latestAuditLog,
          latestReportedMessage,
          latestDispute,
        ] = await Promise.all([
          this.countSentReportedMessages(targetUser.id),
          this.countSentHiddenMessages(targetUser.id),
          this.countUserOpenDisputes(targetUser.id),
          this.countUserResolvedDisputes(targetUser.id),
          this.countUserDisputedBookings(targetUser.id),
          this.countUserRefundedPayments(targetUser.id),
          this.countSensitiveAuditLogs(targetUser.id),
          this.findUserConversationAiAnalyses(targetUser.id),
          this.findLatestAuditLog(targetUser.id),
          this.findLatestReportedMessage(targetUser.id),
          this.findLatestDispute(targetUser.id),
        ]);

        const openAiConversationRiskScore =
          this.calculateOpenAiConversationRiskScore(conversationAiAnalyses);

        const latestOpenAiConversationAnalysis = conversationAiAnalyses[0];

        const risk = this.computeUserRisk({
          user: targetUser,
          sentReportedMessages,
          sentHiddenMessages,
          openDisputes,
          resolvedDisputes,
          disputedBookings,
          refundedPayments,
          sensitiveAuditLogs,
          openAiConversationAnalyses: conversationAiAnalyses.length,
          openAiConversationRiskScore,
          latestOpenAiConversationAnalysis,
        });

        return {
          user: this.toRiskSafeUser(targetUser),
          riskScore: risk.score,
          riskLevel: risk.level,
          riskLabel: this.getRiskLevelLabel(risk.level),
          reasons: risk.reasons,
          indicators: {
            sentReportedMessages,
            sentHiddenMessages,
            openDisputes,
            resolvedDisputes,
            disputedBookings,
            refundedPayments,
            sensitiveAuditLogs,
            openAiConversationAnalyses: conversationAiAnalyses.length,
            openAiConversationRiskScore,
          },
          latestOpenAiConversationAnalysis: latestOpenAiConversationAnalysis
            ? {
                id: latestOpenAiConversationAnalysis.id,
                bookingId: latestOpenAiConversationAnalysis.bookingId,
                riskLevel: latestOpenAiConversationAnalysis.riskLevel,
                riskScore: latestOpenAiConversationAnalysis.riskScore,
                detectedIntents:
                  latestOpenAiConversationAnalysis.detectedIntents,
                recommendedAction:
                  latestOpenAiConversationAnalysis.recommendedAction,
                summary: latestOpenAiConversationAnalysis.summary,
                evidence: latestOpenAiConversationAnalysis.evidence,
                confidence: latestOpenAiConversationAnalysis.confidence,
                createdAt: latestOpenAiConversationAnalysis.createdAt,
              }
            : null,
          latestSensitiveActivity: this.resolveLatestSensitiveActivity({
            latestAuditLog,
            latestReportedMessage,
            latestDispute,
            latestOpenAiConversationAnalysis,
          }),
        };
      }),
    );

    const sortedItems = riskItems.sort((first, second) => {
      if (second.riskScore !== first.riskScore) {
        return second.riskScore - first.riskScore;
      }

      const firstDate = new Date(
        first.latestSensitiveActivity?.createdAt ?? 0,
      ).getTime();
      const secondDate = new Date(
        second.latestSensitiveActivity?.createdAt ?? 0,
      ).getTime();

      return secondDate - firstDate;
    });

    return {
      generatedAt: new Date().toISOString(),
      summary: {
        totalUsers: sortedItems.length,
        low: sortedItems.filter((item) => item.riskLevel === 'low').length,
        medium: sortedItems.filter((item) => item.riskLevel === 'medium')
          .length,
        high: sortedItems.filter((item) => item.riskLevel === 'high').length,
        critical: sortedItems.filter((item) => item.riskLevel === 'critical')
          .length,
      },
      items: sortedItems,
    };
  }

  private computeUserRisk(input: {
    user: UserEntity;
    sentReportedMessages: number;
    sentHiddenMessages: number;
    openDisputes: number;
    resolvedDisputes: number;
    disputedBookings: number;
    refundedPayments: number;
    sensitiveAuditLogs: number;
    openAiConversationAnalyses: number;
    openAiConversationRiskScore: number;
    latestOpenAiConversationAnalysis?: ConversationAiAnalysisEntity;
  }) {
    const reasons: RiskReason[] = [];
    let score = 0;

    const accountStatus = input.user.accountStatus ?? UserAccountStatus.ACTIVE;
    const trustScore = Number(input.user.trustScore ?? 50);

    const accountStatusScore = this.getAccountStatusRiskScore(accountStatus);

    if (accountStatusScore > 0) {
      score += accountStatusScore;
      reasons.push({
        label: 'Statut du compte',
        value: this.getAccountStatusLabel(accountStatus),
        severity: accountStatusScore >= 70 ? 'critical' : 'high',
      });
    }

    if (trustScore < 40) {
      score += 25;
      reasons.push({
        label: 'Score de confiance très faible',
        value: `${trustScore}/100`,
        severity: 'high',
      });
    } else if (trustScore < 60) {
      score += 12;
      reasons.push({
        label: 'Score de confiance faible',
        value: `${trustScore}/100`,
        severity: 'medium',
      });
    }

    if (input.sentReportedMessages > 0) {
      score += Math.min(input.sentReportedMessages * 15, 35);
      reasons.push({
        label: 'Messages envoyés signalés',
        value: input.sentReportedMessages,
        severity: input.sentReportedMessages >= 3 ? 'high' : 'medium',
      });
    }

    if (input.sentHiddenMessages > 0) {
      score += Math.min(input.sentHiddenMessages * 25, 50);
      reasons.push({
        label: 'Messages masqués par modération',
        value: input.sentHiddenMessages,
        severity: 'critical',
      });
    }

    if (input.openDisputes > 0) {
      score += Math.min(input.openDisputes * 12, 25);
      reasons.push({
        label: 'Litiges ouverts',
        value: input.openDisputes,
        severity: input.openDisputes >= 2 ? 'high' : 'medium',
      });
    }

    if (input.disputedBookings > 0) {
      score += Math.min(input.disputedBookings * 10, 25);
      reasons.push({
        label: 'Réservations en litige',
        value: input.disputedBookings,
        severity: input.disputedBookings >= 2 ? 'high' : 'medium',
      });
    }

    if (input.refundedPayments > 0) {
      score += Math.min(input.refundedPayments * 12, 30);
      reasons.push({
        label: 'Paiements remboursés liés au compte',
        value: input.refundedPayments,
        severity: input.refundedPayments >= 2 ? 'high' : 'medium',
      });
    }

    if (input.sensitiveAuditLogs > 0) {
      score += Math.min(input.sensitiveAuditLogs * 5, 20);
      reasons.push({
        label: 'Actions sensibles dans le journal d’audit',
        value: input.sensitiveAuditLogs,
        severity: input.sensitiveAuditLogs >= 4 ? 'high' : 'medium',
      });
    }

    if (input.openAiConversationRiskScore > 0) {
      score += Math.min(input.openAiConversationRiskScore, 100);

      const latestLevel =
        input.latestOpenAiConversationAnalysis?.riskLevel ?? 'medium';

      reasons.push({
        label: 'Analyse conversation OpenAI',
        value: `${input.openAiConversationRiskScore}/100`,
        severity:
          latestLevel === 'critical'
            ? 'critical'
            : latestLevel === 'high'
              ? 'high'
              : 'medium',
      });
    }

    if (input.openAiConversationAnalyses > 0) {
      reasons.push({
        label: 'Conversations analysées par OpenAI',
        value: input.openAiConversationAnalyses,
        severity:
          input.openAiConversationRiskScore >= 70 ? 'high' : 'medium',
      });
    }

    const finalScore = Math.min(Math.round(score), 100);

    return {
      score: finalScore,
      level: this.resolveRiskLevel(finalScore),
      reasons,
    };
  }

  private resolveRiskLevel(score: number): RiskLevel {
    if (score >= 75) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 25) return 'medium';

    return 'low';
  }

  private getRiskLevelLabel(level: RiskLevel) {
    const labels: Record<RiskLevel, string> = {
      low: 'Faible',
      medium: 'Moyen',
      high: 'Élevé',
      critical: 'Critique',
    };

    return labels[level];
  }

  private getAccountStatusRiskScore(status: UserAccountStatus) {
    const scores: Record<UserAccountStatus, number> = {
      [UserAccountStatus.ACTIVE]: 0,
      [UserAccountStatus.WATCHLIST]: 20,
      [UserAccountStatus.RESTRICTED]: 45,
      [UserAccountStatus.SUSPENDED]: 70,
      [UserAccountStatus.BANNED]: 100,
    };

    return scores[status] ?? 0;
  }

  private getAccountStatusLabel(status?: UserAccountStatus | string) {
    const labels: Record<string, string> = {
      active: 'Actif',
      watchlist: 'Sous surveillance',
      restricted: 'Restreint',
      suspended: 'Suspendu',
      banned: 'Banni',
    };

    return labels[status ?? 'active'] ?? status ?? 'Actif';
  }

  private countSentReportedMessages(userId: string) {
    return this.messagesRepository.count({
      where: {
        senderId: userId,
        isReported: true,
      },
    });
  }

  private countSentHiddenMessages(userId: string) {
    return this.messagesRepository
      .createQueryBuilder('message')
      .where('message.senderId = :userId', { userId })
      .andWhere(
        '(message.status = :archivedStatus OR message.moderationStatus = :hiddenStatus)',
        {
          archivedStatus: MessageStatus.ARCHIVED,
          hiddenStatus: MessageModerationStatus.HIDDEN,
        },
      )
      .getCount();
  }

  private countUserOpenDisputes(userId: string) {
    return this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .andWhere('dispute.status = :status', {
        status: DisputeStatus.OPEN,
      })
      .getCount();
  }

  private countUserResolvedDisputes(userId: string) {
    return this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .andWhere('dispute.status = :status', {
        status: DisputeStatus.RESOLVED,
      })
      .getCount();
  }

  private countUserDisputedBookings(userId: string) {
    return this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .andWhere('booking.status = :status', {
        status: BookingStatus.DISPUTED,
      })
      .getCount();
  }

  private countUserRefundedPayments(userId: string) {
    return this.paymentsRepository
      .createQueryBuilder('payment')
      .where('(payment.payerId = :userId OR payment.travelerId = :userId)', {
        userId,
      })
      .andWhere('payment.status = :status', {
        status: PaymentStatus.REFUNDED,
      })
      .getCount();
  }

  private countSensitiveAuditLogs(userId: string) {
    return this.auditLogsRepository
      .createQueryBuilder('audit')
      .where('audit.actorId = :actorId', { actorId: userId })
      .orWhere('audit.targetUserId = :targetUserId', { targetUserId: userId })
      .orWhere('audit.targetId = :targetIdText', { targetIdText: userId })
      .getCount();
  }

  private findLatestAuditLog(userId: string) {
    return this.auditLogsRepository
      .createQueryBuilder('audit')
      .where('audit.actorId = :actorId', { actorId: userId })
      .orWhere('audit.targetUserId = :targetUserId', { targetUserId: userId })
      .orWhere('audit.targetId = :targetIdText', { targetIdText: userId })
      .orderBy('audit.createdAt', 'DESC')
      .getOne();
  }

  private findLatestReportedMessage(userId: string) {
    return this.messagesRepository.findOne({
      where: {
        senderId: userId,
        isReported: true,
      },
      order: {
        reportedAt: 'DESC',
      },
    });
  }

  private findLatestDispute(userId: string) {
    return this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .orderBy('dispute.createdAt', 'DESC')
      .getOne();
  }

  private findUserConversationAiAnalyses(userId: string) {
    return this.conversationAiAnalysesRepository.find({
      where: {
        suspiciousUserId: userId,
      },
      order: {
        createdAt: 'DESC',
      },
      take: 10,
    });
  }

  private calculateOpenAiConversationRiskScore(
    analyses: ConversationAiAnalysisEntity[],
  ) {
    if (analyses.length === 0) {
      return 0;
    }

    const latestScores = analyses.slice(0, 5).map((analysis) => {
      const riskScore = Number(analysis.riskScore ?? 0);

      if (analysis.riskLevel === 'critical') {
        return Math.max(riskScore, 90);
      }

      if (analysis.riskLevel === 'high') {
        return Math.max(riskScore, 70);
      }

      if (analysis.riskLevel === 'medium') {
        return Math.max(riskScore, 40);
      }

      return Math.min(riskScore, 20);
    });

    const averageScore =
      latestScores.reduce((sum, score) => sum + score, 0) / latestScores.length;

    return Math.round(Math.min(averageScore, 100));
  }

  private resolveLatestSensitiveActivity(input: {
    latestAuditLog: AuditLogEntity | null;
    latestReportedMessage: MessageEntity | null;
    latestDispute: DisputeEntity | null;
    latestOpenAiConversationAnalysis?: ConversationAiAnalysisEntity;
  }) {
    const candidates = [
      input.latestAuditLog
        ? {
            type: 'audit',
            title: input.latestAuditLog.title,
            description: input.latestAuditLog.description,
            createdAt: input.latestAuditLog.createdAt,
            targetId: input.latestAuditLog.targetId,
          }
        : null,
      input.latestReportedMessage
        ? {
            type: 'message_report',
            title: 'Message signalé',
            description: input.latestReportedMessage.reportReason,
            createdAt:
              input.latestReportedMessage.reportedAt ??
              input.latestReportedMessage.createdAt,
            targetId: input.latestReportedMessage.id,
          }
        : null,
      input.latestDispute
        ? {
            type: 'dispute',
            title: 'Litige',
            description: input.latestDispute.reason,
            createdAt: input.latestDispute.createdAt,
            targetId: input.latestDispute.id,
          }
        : null,
      input.latestOpenAiConversationAnalysis
        ? {
            type: 'openai_conversation_analysis',
            title: 'Analyse conversation OpenAI',
            description: input.latestOpenAiConversationAnalysis.summary,
            createdAt: input.latestOpenAiConversationAnalysis.createdAt,
            targetId: input.latestOpenAiConversationAnalysis.id,
          }
        : null,
    ].filter(Boolean) as Array<{
      type: string;
      title?: string;
      description?: string;
      createdAt?: Date;
      targetId?: string;
    }>;

    if (candidates.length === 0) {
      return null;
    }

    return candidates.sort((first, second) => {
      const firstDate = new Date(first.createdAt ?? 0).getTime();
      const secondDate = new Date(second.createdAt ?? 0).getTime();

      return secondDate - firstDate;
    })[0];
  }

  private toRiskSafeUser(user: UserEntity) {
    const { passwordHash, ...safeUser } = user;

    return safeUser;
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action',
      );
    }
  }

  private countUsersByRole(role: string) {
    return this.usersRepository
      .createQueryBuilder('user')
      .where('user.role = :role', { role })
      .getCount();
  }

  private countBookingsByStatus(status: BookingStatus) {
    return this.bookingsRepository.count({
      where: { status },
    });
  }

  private countBookingsByPaymentStatus(paymentStatus: BookingPaymentStatus) {
    return this.bookingsRepository.count({
      where: { paymentStatus },
    });
  }

  private countPaymentsByStatus(status: PaymentStatus) {
    return this.paymentsRepository.count({
      where: { status },
    });
  }

  private countPayoutsByStatus(status: PayoutStatus) {
    return this.payoutsRepository.count({
      where: { status },
    });
  }

  private countDisputesByStatus(status: DisputeStatus) {
    return this.disputesRepository.count({
      where: { status },
    });
  }

  private countKycByStatus(status: KycStatus) {
    return this.kycRepository.count({
      where: { status },
    });
  }

  private sumMoney(values: Array<number | string | null | undefined>) {
    const total = values.reduce<number>((sum, value) => {
      return sum + Number(value ?? 0);
    }, 0);

    return Number(total.toFixed(2));
  }
}