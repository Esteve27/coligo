import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import {
  PayoutProvider,
  PayoutStatus,
  PayoutTransactionEntity,
} from '../../database/entities/payout-transactions.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { MarkPayoutFailedDto } from './dto/mark-payout-failed.dto';
import { MarkPayoutPaidDto } from './dto/mark-payout-paid.dto';

@Injectable()
export class PayoutsService {
  constructor(
    @InjectRepository(PayoutTransactionEntity)
    private readonly payoutsRepository: Repository<PayoutTransactionEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    private readonly notificationsService: NotificationsService,
  ) {}

  async prepareBookingPayout(bookingId: string, user: AuthenticatedUser) {
    this.validateAdmin(user);

    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking introuvable');
    }

    this.validateBookingPayable(booking);

    const existingPayout = await this.payoutsRepository.findOne({
      where: { bookingId: booking.id },
    });

    if (existingPayout) {
      throw new BadRequestException('Un payout existe déjà pour ce booking');
    }

    const payout = this.payoutsRepository.create({
      bookingId: booking.id,
      travelerId: booking.travelerId,
      senderId: booking.senderId,
      parcelId: booking.parcelId,
      tripId: booking.tripId,
      amountUsd: Number(booking.travelerPayoutUsd),
      status: PayoutStatus.PAYABLE,
      provider: PayoutProvider.MANUAL,
      metadata: {
        source: 'admin_prepare',
        stripeConnectEnabled: false,
        note: 'Versement à traiter manuellement par l’équipe ColiTrip. Aucun transfert automatique.',
      },
    });

    let savedPayout: PayoutTransactionEntity;
    try {
      savedPayout = await this.payoutsRepository.save(payout);
    } catch (error) {
      // Le contrôle `existingPayout` ci-dessus est sujet au TOCTOU : sous deux
      // préparations concurrentes, la contrainte d'unicité DB sur `bookingId`
      // fait échouer la seconde (23505). On renvoie alors la même erreur métier
      // que le contrôle séquentiel, sans créer de second versement.
      if (this.isUniquePayoutViolation(error)) {
        throw new BadRequestException('Un payout existe déjà pour ce booking');
      }

      throw error;
    }

    await this.notifyTraveler(savedPayout, {
      title: 'Versement à traiter',
      message: `Votre versement de ${this.formatAmount(
        savedPayout.amountUsd,
      )} USD est validé. Il sera traité par l’équipe ColiTrip : aucun transfert n’a encore été effectué.`,
    });

    return savedPayout;
  }

  /** PAYABLE → PENDING : le versement entre en traitement. Aucun argent envoyé. */
  async markAsProcessing(id: string, user: AuthenticatedUser) {
    this.validateAdmin(user);

    const payout = await this.findPayoutOrFail(id);

    if (payout.status !== PayoutStatus.PAYABLE) {
      throw new BadRequestException(
        `Seul un versement à traiter peut passer en traitement. Statut actuel : ${payout.status}`,
      );
    }

    payout.status = PayoutStatus.PENDING;
    payout.metadata = {
      ...this.toMetadata(payout.metadata),
      processingAt: new Date().toISOString(),
      processingBy: user.id,
    };

    const savedPayout = await this.payoutsRepository.save(payout);

    await this.notifyTraveler(savedPayout, {
      title: 'Versement en traitement',
      message: `Votre versement de ${this.formatAmount(
        savedPayout.amountUsd,
      )} USD est en cours de traitement par l’équipe ColiTrip.`,
    });

    return savedPayout;
  }

  /** PAYABLE | PENDING → FAILED. */
  async markAsFailed(
    id: string,
    user: AuthenticatedUser,
    dto?: MarkPayoutFailedDto,
  ) {
    this.validateAdmin(user);

    const payout = await this.findPayoutOrFail(id);

    if (
      ![PayoutStatus.PAYABLE, PayoutStatus.PENDING].includes(payout.status)
    ) {
      throw new BadRequestException(
        `Ce versement ne peut plus être marqué en échec. Statut actuel : ${payout.status}`,
      );
    }

    const reason = dto?.reason?.trim();

    payout.status = PayoutStatus.FAILED;
    payout.metadata = {
      ...this.toMetadata(payout.metadata),
      failedAt: new Date().toISOString(),
      failedBy: user.id,
      failureReason: reason ?? null,
    };

    const savedPayout = await this.payoutsRepository.save(payout);

    await this.notifyTraveler(savedPayout, {
      title: 'Versement échoué',
      message: reason
        ? `Votre versement de ${this.formatAmount(
            savedPayout.amountUsd,
          )} USD a échoué. Motif : ${reason}`
        : `Votre versement de ${this.formatAmount(
            savedPayout.amountUsd,
          )} USD a échoué. L’équipe ColiTrip vous recontactera.`,
    });

    return savedPayout;
  }

  /**
   * PENDING → PAID. Constate un versement réellement exécuté hors plateforme :
   * ColiTrip n'effectue aucun transfert automatique tant que Stripe Connect
   * n'est pas branché. Une référence de virement est donc obligatoire.
   */
  async markAsPaid(
    id: string,
    user: AuthenticatedUser,
    dto?: MarkPayoutPaidDto,
  ) {
    this.validateAdmin(user);

    const payout = await this.findPayoutOrFail(id);

    if (payout.status === PayoutStatus.PAID) {
      return payout;
    }

    if (payout.status !== PayoutStatus.PENDING) {
      throw new BadRequestException(
        `Un versement doit d’abord être mis en traitement avant d’être marqué payé. Statut actuel : ${payout.status}`,
      );
    }

    const providerTransferId =
      dto?.providerTransferId?.trim() || payout.providerTransferId;

    if (!providerTransferId) {
      throw new BadRequestException(
        'Une référence de virement est obligatoire pour marquer un versement comme payé.',
      );
    }

    payout.status = PayoutStatus.PAID;
    payout.providerTransferId = providerTransferId;
    payout.metadata = {
      ...this.toMetadata(payout.metadata),
      paidAt: new Date().toISOString(),
      paidBy: user.id,
      transferMode: 'manual_external',
      note: 'Versement exécuté hors plateforme puis constaté ici. Aucun transfert Stripe Connect automatique.',
    };

    const savedPayout = await this.payoutsRepository.save(payout);

    await this.notifyTraveler(savedPayout, {
      title: 'Versement payé',
      message: `Votre versement de ${this.formatAmount(
        savedPayout.amountUsd,
      )} USD a été effectué par l’équipe ColiTrip.`,
    });

    return savedPayout;
  }

  async findAll(user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return this.payoutsRepository.find({
        order: { createdAt: 'DESC' },
      });
    }

    // Compte unique (PHASE 64-B) : tout compte non-admin voit SES versements,
    // scopés par `travelerId` (rôle transactionnel de transporteur), sans
    // dépendre d'un « type de compte » voyageur. Un compte « sender » qui a
    // transporté des colis récupère bien ses gains.
    return this.payoutsRepository.find({
      where: { travelerId: user.id },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const payout = await this.payoutsRepository.findOne({
      where: { id },
    });

    if (!payout) {
      throw new NotFoundException('Payout introuvable');
    }

    if (user.role !== 'admin' && payout.travelerId !== user.id) {
      throw new ForbiddenException('Vous ne pouvez pas consulter ce versement.');
    }

    return payout;
  }

  private async findPayoutOrFail(id: string) {
    const payout = await this.payoutsRepository.findOne({ where: { id } });

    if (!payout) {
      throw new NotFoundException('Versement introuvable');
    }

    return payout;
  }

  private toMetadata(metadata: unknown): Record<string, unknown> {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return {};
    }

    return metadata as Record<string, unknown>;
  }

  private formatAmount(amountUsd: number) {
    return Number(amountUsd).toFixed(2);
  }

  private async notifyTraveler(
    payout: PayoutTransactionEntity,
    payload: { title: string; message: string },
  ) {
    await this.notificationsService.createForUser({
      userId: payout.travelerId,
      title: payload.title,
      message: payload.message,
      type: NotificationType.PAYOUT,
      data: {
        payoutId: payout.id,
        bookingId: payout.bookingId,
        amountUsd: Number(payout.amountUsd),
        status: payout.status,
        providerTransferId: payout.providerTransferId ?? null,
      },
    });
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action.',
      );
    }
  }

  /** Violation de contrainte d'unicité PostgreSQL (code 23505). */
  private isUniquePayoutViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const code =
      (error as { code?: string }).code ??
      (error as { driverError?: { code?: string } }).driverError?.code;

    return code === '23505';
  }

  private validateBookingPayable(booking: BookingEntity) {
    const nonPayablePaymentStatuses = [
      BookingPaymentStatus.RELEASED,
      BookingPaymentStatus.REFUNDED,
      BookingPaymentStatus.FAILED,
      BookingPaymentStatus.UNPAID,
      BookingPaymentStatus.PENDING,
    ];

    if (
      nonPayablePaymentStatuses.includes(booking.paymentStatus) ||
      booking.paymentStatus !== BookingPaymentStatus.PAID
    ) {
      throw new BadRequestException(
        `Le payout ne peut être préparé que pour un paiement au statut PAID. Statut actuel : ${booking.paymentStatus}`,
      );
    }

    if (booking.status !== BookingStatus.DELIVERED) {
      throw new BadRequestException(
        `Le booking doit être livré avant payout. Statut actuel : ${booking.status}`,
      );
    }

    if (Number(booking.travelerPayoutUsd) <= 0) {
      throw new BadRequestException(
        'Le montant du payout voyageur doit être supérieur à 0',
      );
    }
  }
}