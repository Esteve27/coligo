import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import {
  PayoutStatus,
  PayoutTransactionEntity,
} from '../../database/entities/payout-transactions.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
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
      metadata: {
        mode: 'dev',
        stripeConnectReady: true,
        note: 'Ce payout sera remplacé plus tard par un vrai transfert Stripe Connect.',
      },
    });

    const savedPayout = await this.payoutsRepository.save(payout);

    await this.notificationsService.createForUser({
      userId: savedPayout.travelerId,
      title: 'Payout disponible',
      message: `Votre payout de ${Number(savedPayout.amountUsd).toFixed(
        2,
      )} USD est maintenant payable.`,
      type: NotificationType.PAYOUT,
      data: {
        payoutId: savedPayout.id,
        bookingId: savedPayout.bookingId,
        amountUsd: Number(savedPayout.amountUsd),
        status: savedPayout.status,
      },
    });

    return savedPayout;
  }

  async markAsPaid(
    id: string,
    user: AuthenticatedUser,
    dto?: MarkPayoutPaidDto,
  ) {
    this.validateAdmin(user);

    const payout = await this.payoutsRepository.findOne({
      where: { id },
    });

    if (!payout) {
      throw new NotFoundException('Payout introuvable');
    }

    if (payout.status === PayoutStatus.PAID) {
      return payout;
    }

    if (
      [PayoutStatus.CANCELLED, PayoutStatus.FAILED].includes(payout.status)
    ) {
      throw new BadRequestException(
        `Ce payout ne peut plus être marqué payé. Statut actuel : ${payout.status}`,
      );
    }

    payout.status = PayoutStatus.PAID;
    payout.providerTransferId =
      dto?.providerTransferId ?? payout.providerTransferId;
    payout.metadata = {
      ...payout.metadata,
      paidAt: new Date().toISOString(),
      paidBy: user.id,
      simulation: true,
    };

    const savedPayout = await this.payoutsRepository.save(payout);

    await this.notificationsService.createForUser({
      userId: savedPayout.travelerId,
      title: 'Payout payé',
      message: `Votre payout de ${Number(savedPayout.amountUsd).toFixed(
        2,
      )} USD a été marqué comme payé.`,
      type: NotificationType.PAYOUT,
      data: {
        payoutId: savedPayout.id,
        bookingId: savedPayout.bookingId,
        amountUsd: Number(savedPayout.amountUsd),
        status: savedPayout.status,
        providerTransferId: savedPayout.providerTransferId ?? null,
      },
    });

    return savedPayout;
  }

  async findAll(user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return this.payoutsRepository.find({
        order: { createdAt: 'DESC' },
      });
    }

    if (user.role === 'traveler') {
      return this.payoutsRepository.find({
        where: { travelerId: user.id },
        order: { createdAt: 'DESC' },
      });
    }

    return [];
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const payout = await this.payoutsRepository.findOne({
      where: { id },
    });

    if (!payout) {
      throw new NotFoundException('Payout introuvable');
    }

    if (user.role !== 'admin' && payout.travelerId !== user.id) {
      throw new BadRequestException(
        'Vous ne pouvez pas consulter ce payout',
      );
    }

    return payout;
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new BadRequestException(
        'Seul un administrateur peut effectuer cette action',
      );
    }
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