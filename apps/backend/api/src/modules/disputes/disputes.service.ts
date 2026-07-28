import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  DisputeEntity,
  DisputeResolution,
  DisputeStatus,
} from '../../database/entities/disputes.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateDisputeDto } from './dto/create-dispute.dto';
import { ResolveDisputeDto } from './dto/resolve-dispute.dto';
import { PaymentsService } from '../payments/payments.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { EmailsService } from '../emails/emails.service';
import { AccountAccessService } from '../account-access/account-access.service';

type DisputeEmailActor = {
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
};

type BookingWithDisputeEmailActors = BookingEntity & {
  sender?: DisputeEmailActor;
  traveler?: DisputeEmailActor;
};

type DisputeWithEmailActors = DisputeEntity & {
  sender?: DisputeEmailActor;
  traveler?: DisputeEmailActor;
};

@Injectable()
export class DisputesService {
  constructor(
    @InjectRepository(DisputeEntity)
    private readonly disputesRepository: Repository<DisputeEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    private readonly notificationsService: NotificationsService,

    private readonly paymentsService: PaymentsService,

    private readonly auditLogsService: AuditLogsService,

    private readonly emailsService: EmailsService,

    private readonly accountAccessService: AccountAccessService,

    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateDisputeDto, user: AuthenticatedUser) {
    const booking = await this.bookingsRepository.findOne({
      where: { id: dto.bookingId },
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

    this.validateBookingActor(user, booking);
    this.validateBookingCanHaveDispute(booking);

    await this.accountAccessService.assertCanOpenDispute(user);

    // Ouverture atomique et sérialisée par un verrou pessimiste sur la
    // réservation : le contrôle « un seul litige actif » et le passage du
    // booking en DISPUTED + la création du litige se font sans fenêtre de
    // concurrence (pas de double litige) et sans état partiel (rollback complet
    // si l'une des écritures échoue).
    const savedDispute = await this.dataSource.transaction(async (manager) => {
      const lockedBooking = await manager.findOne(BookingEntity, {
        where: { id: booking.id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Réservation introuvable');
      }

      // Réévaluation de l'éligibilité sous verrou (le statut a pu changer).
      this.validateBookingCanHaveDispute(lockedBooking);

      const disputesRepository = manager.getRepository(DisputeEntity);

      const existingOpenDispute = await disputesRepository.findOne({
        where: {
          bookingId: lockedBooking.id,
          status: In([DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW]),
        },
      });

      if (existingOpenDispute) {
        throw new BadRequestException(
          'Un litige ouvert existe déjà pour cette réservation.',
        );
      }

      const dispute = disputesRepository.create({
        bookingId: lockedBooking.id,
        senderId: lockedBooking.senderId,
        travelerId: lockedBooking.travelerId,
        openedById: user.id,
        reason: dto.reason,
        message: dto.message.trim(),
        evidenceUrls: dto.evidenceUrls ?? [],
        status: DisputeStatus.OPEN,
        resolution: DisputeResolution.NONE,
      });

      lockedBooking.status = BookingStatus.DISPUTED;

      await manager.save(lockedBooking);

      return disputesRepository.save(dispute);
    });

    // Le `booking` chargé avant la transaction porte les relations (sender /
    // traveler) utilisées par les notifications et emails.
    await this.notifyDisputeOpened(savedDispute, booking, user);
    await this.sendDisputeOpenedEmails(
      savedDispute,
      booking as BookingWithDisputeEmailActors,
    );

    return this.findOne(savedDispute.id, user);
  }

  async findMine(user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return this.findAll(user);
    }

    return this.disputesRepository.find({
      where: [
        {
          senderId: user.id,
        },
        {
          travelerId: user.id,
        },
        {
          openedById: user.id,
        },
      ],
      relations: {
        booking: true,
        sender: true,
        traveler: true,
        openedBy: true,
        resolvedBy: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findAll(user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.disputesRepository.find({
      relations: {
        booking: true,
        sender: true,
        traveler: true,
        openedBy: true,
        resolvedBy: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const dispute = await this.disputesRepository.findOne({
      where: { id },
      relations: {
        booking: true,
        sender: true,
        traveler: true,
        openedBy: true,
        resolvedBy: true,
      },
    });

    if (!dispute) {
      throw new NotFoundException('Litige introuvable');
    }

    if (
      user.role !== 'admin' &&
      dispute.senderId !== user.id &&
      dispute.travelerId !== user.id &&
      dispute.openedById !== user.id
    ) {
      throw new ForbiddenException('Vous ne pouvez pas consulter ce litige.');
    }

    return dispute;
  }

  async markUnderReview(id: string, user: AuthenticatedUser) {
    this.validateAdmin(user);

    const dispute = await this.findOne(id, user);

    if (dispute.status !== DisputeStatus.OPEN) {
      throw new BadRequestException(
        `Ce litige ne peut pas être mis en analyse. Statut actuel : ${dispute.status}`,
      );
    }

    dispute.status = DisputeStatus.UNDER_REVIEW;

    const savedDispute = await this.disputesRepository.save(dispute);
    await this.auditLogsService.logDisputeAction({
      actor: user,
      action: 'under_review',
      disputeId: savedDispute.id,
      bookingId: savedDispute.bookingId,
      senderId: savedDispute.senderId,
      travelerId: savedDispute.travelerId,
      reason: 'Litige mis en analyse par un administrateur.',
    });

    await this.notifyDisputeUnderReview(savedDispute);

    return savedDispute;
  }

  async resolve(id: string, dto: ResolveDisputeDto, user: AuthenticatedUser) {
    this.validateAdmin(user);

    const dispute = await this.findOne(id, user);

    // Pré-contrôle rapide (hors verrou) : conserve le message existant.
    this.assertDisputeNotClosed(dispute);

    const booking = await this.findBookingForDispute(dispute);

    // Résolution sérialisée par un verrou pessimiste sur le litige : deux
    // résolutions concurrentes ne peuvent plus s'exécuter en parallèle (ce qui
    // aurait pu déclencher deux remboursements Stripe). La seconde attend le
    // verrou puis relit le statut « terminé » et est refusée proprement.
    const savedDispute = await this.dataSource.transaction(async (manager) => {
      const lockedDispute = await manager.findOne(DisputeEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedDispute) {
        throw new NotFoundException('Litige introuvable');
      }

      // Réévaluation autoritative sous verrou (anti-double-résolution).
      this.assertDisputeNotClosed(lockedDispute);

      await this.applyResolutionAction(lockedDispute, booking, dto, user);
      await this.applyBookingStatusAfterResolution(booking, dto);

      lockedDispute.status =
        dto.resolution === DisputeResolution.CLOSE_NO_ACTION
          ? DisputeStatus.REJECTED
          : DisputeStatus.RESOLVED;

      lockedDispute.resolution = dto.resolution;
      lockedDispute.adminNote = dto.adminNote?.trim() || undefined;
      lockedDispute.partialRefundUsd =
        dto.resolution === DisputeResolution.PARTIAL_REFUND
          ? dto.partialRefundUsd
          : undefined;
      lockedDispute.resolvedById = user.id;
      lockedDispute.resolvedAt = new Date();

      return manager.save(lockedDispute);
    });

    await this.auditLogsService.logDisputeAction({
      actor: user,
      action: 'resolved',
      disputeId: savedDispute.id,
      bookingId: savedDispute.bookingId,
      senderId: savedDispute.senderId,
      travelerId: savedDispute.travelerId,
      resolution: savedDispute.resolution,
      reason: String(dto.resolution),
      adminNote: savedDispute.adminNote,
      metadata: {
        partialRefundUsd: savedDispute.partialRefundUsd,
        status: savedDispute.status,
      },
    });

    await this.notifyDisputeResolved(savedDispute);
    await this.sendDisputeResolvedEmails(savedDispute);

    return this.findOne(savedDispute.id, user);
  }

  private async sendDisputeOpenedEmails(
    dispute: DisputeEntity,
    booking: BookingWithDisputeEmailActors,
  ) {
    await this.sendDisputeEmailToParticipants(
      [booking.sender, booking.traveler],
      (input) =>
        this.emailsService.sendDisputeOpenedEmail({
          ...input,
          disputeId: dispute.id,
          bookingId: dispute.bookingId,
          disputeUrl: this.buildDisputeUrl(dispute.id),
          reason: String(dispute.reason ?? 'Litige ouvert'),
        }),
    );
  }

  private async sendDisputeResolvedEmails(dispute: DisputeEntity) {
    const disputeWithActors =
      ((await this.disputesRepository.findOne({
        where: { id: dispute.id },
        relations: {
          sender: true,
          traveler: true,
        },
      })) as DisputeWithEmailActors | null) ??
      (dispute as DisputeWithEmailActors);

    await this.sendDisputeEmailToParticipants(
      [disputeWithActors.sender, disputeWithActors.traveler],
      (input) =>
        this.emailsService.sendDisputeResolvedEmail({
          ...input,
          disputeId: dispute.id,
          bookingId: dispute.bookingId,
          disputeUrl: this.buildDisputeUrl(dispute.id),
          resolution: String(dispute.resolution ?? 'Résolu'),
        }),
    );
  }

  private async sendDisputeEmailToParticipants(
    participants: Array<DisputeEmailActor | undefined>,
    send: (input: {
      to: string;
      toUserId: string;
      userFirstName?: string;
    }) => Promise<unknown>,
  ) {
    try {
      const uniqueParticipants = this.getUniqueDisputeEmailParticipants(
        participants,
      );

      if (uniqueParticipants.length === 0) {
        return;
      }

      await Promise.all(
        uniqueParticipants.map((participant) =>
          send({
            to: participant.email,
            toUserId: participant.id,
            userFirstName: participant.firstName,
          }),
        ),
      );
    } catch {
      return;
    }
  }

  private getUniqueDisputeEmailParticipants(
    participants: Array<DisputeEmailActor | undefined>,
  ) {
    const unique = new Map<
      string,
      Required<Pick<DisputeEmailActor, 'id' | 'email'>> & DisputeEmailActor
    >();

    participants.forEach((participant) => {
      const id = participant?.id?.trim();
      const email = participant?.email?.trim();

      if (!id || !email) {
        return;
      }

      unique.set(email.toLowerCase(), {
        ...participant,
        id,
        email,
      });
    });

    return Array.from(unique.values());
  }

  private buildDisputeUrl(disputeId: string) {
    const baseUrl =
      process.env.PUBLIC_WEB_APP_URL?.trim() || 'http://localhost:3000';

    return `${baseUrl.replace(/\/$/, '')}/disputes?disputeId=${disputeId}`;
  }

  /** Refuse une libération voyageur si aucune livraison réelle n'a été confirmée. */
  private assertDeliveryWasConfirmed(booking: BookingEntity) {
    if (!booking.deliveryConfirmedAt) {
      throw new BadRequestException(
        'Le paiement voyageur ne peut être libéré que si la livraison a été confirmée. Aucune livraison confirmée sur cette réservation : choisissez une autre décision.',
      );
    }
  }

  private async applyBookingStatusAfterResolution(
    booking: BookingEntity,
    dto: ResolveDisputeDto,
  ) {
    if (dto.resolution === DisputeResolution.REFUND_SENDER) {
      booking.status = BookingStatus.CANCELLED;
    }

    // Un remboursement partiel n'invente aucune livraison : le statut est
    // reconstruit à partir des confirmations réellement enregistrées.
    if (dto.resolution === DisputeResolution.PARTIAL_REFUND) {
      booking.status = this.resolveBookingStatusAfterNoAction(booking);
    }

    if (dto.resolution === DisputeResolution.CLOSE_NO_ACTION) {
      booking.status = this.resolveBookingStatusAfterNoAction(booking);
    }

    await this.bookingsRepository.save(booking);
  }

  private resolveBookingStatusAfterNoAction(booking: BookingEntity) {
    if (booking.deliveryConfirmedAt) {
      return BookingStatus.DELIVERED;
    }

    if (booking.pickupConfirmedAt) {
      return BookingStatus.IN_TRANSIT;
    }

    if (booking.paymentStatus === BookingPaymentStatus.PAID) {
      return BookingStatus.ACCEPTED;
    }

    return BookingStatus.PENDING;
  }

  private async findBookingForDispute(dispute: DisputeEntity) {
    if (!dispute.bookingId) {
      throw new BadRequestException(
        'Ce litige n’est lié à aucune réservation.',
      );
    }

    const booking = await this.bookingsRepository.findOne({
      where: { id: dispute.bookingId },
    });

    if (!booking) {
      throw new NotFoundException(
        'Réservation liée au litige introuvable.',
      );
    }

    return booking;
  }

  private async applyResolutionAction(
    dispute: DisputeEntity,
    booking: BookingEntity,
    dto: ResolveDisputeDto,
    user: AuthenticatedUser,
  ) {
    switch (dto.resolution) {
      case DisputeResolution.CLOSE_NO_ACTION:
        return;

      case DisputeResolution.REFUND_SENDER:
        await this.paymentsService.refundPaidBookingFromDispute(booking, user);
        return;

      case DisputeResolution.RELEASE_TRAVELER_PAYMENT:
        // L'ouverture du litige a masqué le statut réel de la réservation : on ne
        // le restaure que si une livraison a vraiment été confirmée avant.
        this.assertDeliveryWasConfirmed(booking);

        booking.status = BookingStatus.DELIVERED;
        await this.bookingsRepository.save(booking);

        await this.paymentsService.releasePaidBookingFromDispute(booking, user);
        return;

      case DisputeResolution.PARTIAL_REFUND:
        this.validatePartialRefundAmount(dto.partialRefundUsd);
        await this.paymentsService.refundPaidBookingPartiallyFromDispute(
          booking,
          user,
          Number(dto.partialRefundUsd),
        );
        return;

      default:
        throw new BadRequestException(
          `Décision de litige non supportée : ${dto.resolution}`,
        );
    }
  }

  private validatePartialRefundAmount(amount?: number) {
    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      throw new BadRequestException(
        'Le montant du remboursement partiel doit être supérieur à 0.',
      );
    }
  }

  private validateBookingActor(
    user: AuthenticatedUser,
    booking: BookingEntity,
  ) {
    if (user.role === 'admin') {
      return;
    }

    if (booking.senderId !== user.id && booking.travelerId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas ouvrir un litige sur cette réservation.',
      );
    }
  }

  private validateBookingCanHaveDispute(booking: BookingEntity) {
    if ([BookingStatus.CANCELLED, BookingStatus.DISPUTED].includes(booking.status)) {
      throw new BadRequestException(
        `Impossible d’ouvrir un litige pour une réservation au statut : ${booking.status}`,
      );
    }

    if (
      booking.status === BookingStatus.PENDING &&
      booking.paymentStatus !== BookingPaymentStatus.PAID
    ) {
      throw new BadRequestException(
        'Un litige peut être ouvert seulement après acceptation, paiement ou début de livraison. Pour une réservation en attente, utilisez l’annulation ou contactez le support.',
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

  /** Un litige terminé (résolu, rejeté, annulé) ne peut plus être re-résolu. */
  private assertDisputeNotClosed(dispute: DisputeEntity) {
    if (
      [
        DisputeStatus.RESOLVED,
        DisputeStatus.REJECTED,
        DisputeStatus.CANCELLED,
      ].includes(dispute.status)
    ) {
      throw new BadRequestException(
        `Ce litige est déjà terminé. Statut actuel : ${dispute.status}`,
      );
    }
  }

  private async notifyDisputeOpened(
    dispute: DisputeEntity,
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    const actorIds = Array.from(
      new Set([booking.senderId, booking.travelerId].filter(Boolean)),
    ) as string[];

    await Promise.all(
      actorIds.map((userId) =>
        this.notificationsService.createForUser({
          userId,
          title: 'Litige ouvert',
          message:
            userId === user.id
              ? 'Votre litige a été ouvert. L’équipe ColiTrip analysera le dossier.'
              : 'Un litige a été ouvert sur une réservation qui vous concerne.',
          type: NotificationType.DISPUTE,
          data: {
            disputeId: dispute.id,
            bookingId: booking.id,
            reason: dispute.reason,
            status: dispute.status,
          },
        }),
      ),
    );
  }

  private async notifyDisputeUnderReview(dispute: DisputeEntity) {
    await this.notifyBothActors(dispute, {
      title: 'Litige en analyse',
      message:
        'Votre litige est maintenant en cours d’analyse par l’équipe ColiTrip.',
    });
  }

  private async notifyDisputeResolved(dispute: DisputeEntity) {
    if (dispute.resolution === DisputeResolution.CLOSE_NO_ACTION) {
      await this.notifyBothActors(dispute, {
        title: 'Litige clôturé sans action',
        message:
          'Le litige lié à votre réservation a été clôturé sans action financière. Consultez le dossier pour voir la décision.',
      });

      return;
    }

    await this.notifyBothActors(dispute, {
      title: 'Litige résolu',
      message:
        'Le litige lié à votre réservation a été traité. Consultez le dossier pour voir la décision.',
    });
  }

  private async notifyBothActors(
    dispute: DisputeEntity,
    payload: {
      title: string;
      message: string;
    },
  ) {
    const userIds = Array.from(
      new Set([dispute.senderId, dispute.travelerId].filter(Boolean)),
    ) as string[];

    await Promise.all(
      userIds.map((userId) =>
        this.notificationsService.createForUser({
          userId,
          title: payload.title,
          message: payload.message,
          type: NotificationType.DISPUTE,
          data: {
            disputeId: dispute.id,
            bookingId: dispute.bookingId,
            reason: dispute.reason,
            status: dispute.status,
            resolution: dispute.resolution,
          },
        }),
      ),
    );
  }
}