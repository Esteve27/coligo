import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  BookingEntity,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  DisputeEntity,
  DisputeStatus,
} from '../../database/entities/disputes.entity';
import { MessageEntity } from '../../database/entities/messages.entity';
import { ParcelEntity } from '../../database/entities/parcels.entity';
import {
  PaymentStatus,
  PaymentTransactionEntity,
} from '../../database/entities/payment-transactions.entity';
import { TripEntity } from '../../database/entities/trips.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';

type UnknownRecord = Record<string, unknown>;

@Injectable()
export class AiSupportContextService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    @InjectRepository(TripEntity)
    private readonly tripsRepository: Repository<TripEntity>,

    @InjectRepository(ParcelEntity)
    private readonly parcelsRepository: Repository<ParcelEntity>,

    @InjectRepository(PaymentTransactionEntity)
    private readonly paymentsRepository: Repository<PaymentTransactionEntity>,

    @InjectRepository(DisputeEntity)
    private readonly disputesRepository: Repository<DisputeEntity>,

    @InjectRepository(MessageEntity)
    private readonly messagesRepository: Repository<MessageEntity>,
  ) {}

  async buildForUser(user: AuthenticatedUser) {
    const userId = user.id;

    const [
      profile,
      bookingSummary,
      latestBookings,
      tripSummary,
      latestTrips,
      parcelSummary,
      latestParcels,
      paymentSummary,
      latestPayments,
      disputeSummary,
      latestDisputes,
      unreadMessages,
    ] = await Promise.all([
      this.findUserProfile(user),
      this.getBookingSummary(userId),
      this.getLatestBookings(userId),
      this.getTripSummary(userId),
      this.getLatestTrips(userId),
      this.getParcelSummary(userId),
      this.getLatestParcels(userId),
      this.getPaymentSummary(userId),
      this.getLatestPayments(userId),
      this.getDisputeSummary(userId),
      this.getLatestDisputes(userId),
      this.getUnreadMessagesCount(userId),
    ]);

    return {
      generatedAt: new Date().toISOString(),
      profile,
      summary: {
        bookings: bookingSummary,
        trips: tripSummary,
        parcels: parcelSummary,
        payments: paymentSummary,
        disputes: disputeSummary,
        unreadMessages,
      },
      latest: {
        bookings: latestBookings,
        trips: latestTrips,
        parcels: latestParcels,
        payments: latestPayments,
        disputes: latestDisputes,
      },
      supportInstructions: [
        'Utiliser ces données pour aider l’utilisateur de manière concrète.',
        'Ne jamais inventer une donnée absente du contexte.',
        'Si une donnée précise manque, demander à l’utilisateur de consulter la page concernée.',
        'Ne jamais encourager les échanges hors plateforme.',
        'Ne jamais encourager les paiements hors ColiTrip.',
        'Ne jamais aider à contourner les règles ColiTrip.',
      ],
    };
  }

  private async findUserProfile(user: AuthenticatedUser) {
    const dbUser = await this.usersRepository.findOne({
      where: {
        id: user.id,
      },
    });

    const source = dbUser ?? user;

    return {
      id: this.getValue(source, ['id']),
      email: this.getValue(source, ['email']),
      role: this.getValue(source, ['role']),
      firstName: this.getValue(source, ['firstName']),
      lastName: this.getValue(source, ['lastName']),
      accountStatus: this.getValue(source, ['accountStatus']),
      accountRestrictionReason: this.getValue(source, [
        'accountRestrictionReason',
      ]),
      trustScore: this.getValue(source, ['trustScore']),
      trustLevel: this.getValue(source, ['trustLevel']),
      isKycVerified: this.getValue(source, ['isKycVerified']),
      country: this.getValue(source, ['country']),
      city: this.getValue(source, ['city']),
    };
  }

  private async getBookingSummary(userId: string) {
    const total = await this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .getCount();

    const pending = await this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .andWhere('booking.status = :status', {
        status: BookingStatus.PENDING,
      })
      .getCount();

    const accepted = await this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .andWhere('booking.status = :status', {
        status: BookingStatus.ACCEPTED,
      })
      .getCount();

    const delivered = await this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .andWhere('booking.status = :status', {
        status: BookingStatus.DELIVERED,
      })
      .getCount();

    const disputed = await this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .andWhere('booking.status = :status', {
        status: BookingStatus.DISPUTED,
      })
      .getCount();

    return {
      total,
      active: pending + accepted,
      pending,
      accepted,
      delivered,
      disputed,
    };
  }

  private async getLatestBookings(userId: string) {
    const bookings = await this.bookingsRepository
      .createQueryBuilder('booking')
      .where('(booking.senderId = :userId OR booking.travelerId = :userId)', {
        userId,
      })
      .orderBy('booking.createdAt', 'DESC')
      .take(5)
      .getMany();

    return bookings.map((booking) => {
      const item = booking as unknown as UnknownRecord;

      return {
        id: this.getValue(item, ['id']),
        status: this.getValue(item, ['status']),
        paymentStatus: this.getValue(item, ['paymentStatus']),
        senderId: this.getValue(item, ['senderId']),
        travelerId: this.getValue(item, ['travelerId']),
        tripId: this.getValue(item, ['tripId']),
        parcelId: this.getValue(item, ['parcelId']),
        totalPriceUsd: this.getValue(item, [
          'totalPriceUsd',
          'amountUsd',
          'priceUsd',
        ]),
        createdAt: this.getValue(item, ['createdAt']),
      };
    });
  }

  private async getTripSummary(userId: string) {
    const trips = await this.tripsRepository
      .createQueryBuilder('trip')
      .where('trip.travelerId = :userId', { userId })
      .getMany();

    return {
      total: trips.length,
      active: trips.filter((trip) => this.isProbablyActiveStatus(trip)).length,
    };
  }

  private async getLatestTrips(userId: string) {
    const trips = await this.tripsRepository
      .createQueryBuilder('trip')
      .where('trip.travelerId = :userId', { userId })
      .orderBy('trip.createdAt', 'DESC')
      .take(5)
      .getMany();

    return trips.map((trip) => {
      const item = trip as unknown as UnknownRecord;

      return {
        id: this.getValue(item, ['id']),
        status: this.getValue(item, ['status']),
        originCountry: this.getValue(item, ['originCountry', 'fromCountry']),
        originCity: this.getValue(item, ['originCity', 'fromCity']),
        destinationCountry: this.getValue(item, [
          'destinationCountry',
          'toCountry',
        ]),
        destinationCity: this.getValue(item, ['destinationCity', 'toCity']),
        departureDate: this.getValue(item, ['departureDate']),
        arrivalDate: this.getValue(item, ['arrivalDate']),
        availableWeightKg: this.getValue(item, [
          'availableWeightKg',
          'availableWeight',
          'capacityKg',
        ]),
        createdAt: this.getValue(item, ['createdAt']),
      };
    });
  }

  private async getParcelSummary(userId: string) {
    const parcels = await this.parcelsRepository
      .createQueryBuilder('parcel')
      .where('parcel.senderId = :userId', { userId })
      .getMany();

    return {
      total: parcels.length,
      active: parcels.filter((parcel) => this.isProbablyActiveStatus(parcel))
        .length,
    };
  }

  private async getLatestParcels(userId: string) {
    const parcels = await this.parcelsRepository
      .createQueryBuilder('parcel')
      .where('parcel.senderId = :userId', { userId })
      .orderBy('parcel.createdAt', 'DESC')
      .take(5)
      .getMany();

    return parcels.map((parcel) => {
      const item = parcel as unknown as UnknownRecord;

      return {
        id: this.getValue(item, ['id']),
        title: this.getValue(item, ['title', 'name']),
        status: this.getValue(item, ['status']),
        weightKg: this.getValue(item, ['weightKg', 'weight']),
        originCountry: this.getValue(item, ['originCountry', 'fromCountry']),
        originCity: this.getValue(item, ['originCity', 'fromCity']),
        destinationCountry: this.getValue(item, [
          'destinationCountry',
          'toCountry',
        ]),
        destinationCity: this.getValue(item, ['destinationCity', 'toCity']),
        createdAt: this.getValue(item, ['createdAt']),
      };
    });
  }

  private async getPaymentSummary(userId: string) {
    const total = await this.paymentsRepository
      .createQueryBuilder('payment')
      .where('(payment.payerId = :userId OR payment.travelerId = :userId)', {
        userId,
      })
      .getCount();

    const paid = await this.paymentsRepository
      .createQueryBuilder('payment')
      .where('(payment.payerId = :userId OR payment.travelerId = :userId)', {
        userId,
      })
      .andWhere('payment.status = :status', {
        status: PaymentStatus.PAID,
      })
      .getCount();

    const refunded = await this.paymentsRepository
      .createQueryBuilder('payment')
      .where('(payment.payerId = :userId OR payment.travelerId = :userId)', {
        userId,
      })
      .andWhere('payment.status = :status', {
        status: PaymentStatus.REFUNDED,
      })
      .getCount();

    return {
      total,
      paid,
      refunded,
    };
  }

  private async getLatestPayments(userId: string) {
    const payments = await this.paymentsRepository
      .createQueryBuilder('payment')
      .where('(payment.payerId = :userId OR payment.travelerId = :userId)', {
        userId,
      })
      .orderBy('payment.createdAt', 'DESC')
      .take(5)
      .getMany();

    return payments.map((payment) => {
      const item = payment as unknown as UnknownRecord;

      return {
        id: this.getValue(item, ['id']),
        bookingId: this.getValue(item, ['bookingId']),
        status: this.getValue(item, ['status']),
        amountUsd: this.getValue(item, ['amountUsd']),
        platformFeeUsd: this.getValue(item, ['platformFeeUsd']),
        payerId: this.getValue(item, ['payerId']),
        travelerId: this.getValue(item, ['travelerId']),
        createdAt: this.getValue(item, ['createdAt']),
      };
    });
  }

  private async getDisputeSummary(userId: string) {
    const total = await this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .getCount();

    const open = await this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .andWhere('dispute.status = :status', {
        status: DisputeStatus.OPEN,
      })
      .getCount();

    const resolved = await this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .andWhere('dispute.status = :status', {
        status: DisputeStatus.RESOLVED,
      })
      .getCount();

    return {
      total,
      open,
      resolved,
    };
  }

  private async getLatestDisputes(userId: string) {
    const disputes = await this.disputesRepository
      .createQueryBuilder('dispute')
      .where(
        '(dispute.senderId = :userId OR dispute.travelerId = :userId OR dispute.openedById = :userId)',
        { userId },
      )
      .orderBy('dispute.createdAt', 'DESC')
      .take(5)
      .getMany();

    return disputes.map((dispute) => {
      const item = dispute as unknown as UnknownRecord;

      return {
        id: this.getValue(item, ['id']),
        bookingId: this.getValue(item, ['bookingId']),
        status: this.getValue(item, ['status']),
        reason: this.getValue(item, ['reason']),
        resolution: this.getValue(item, ['resolution']),
        senderId: this.getValue(item, ['senderId']),
        travelerId: this.getValue(item, ['travelerId']),
        openedById: this.getValue(item, ['openedById']),
        createdAt: this.getValue(item, ['createdAt']),
      };
    });
  }

  private async getUnreadMessagesCount(userId: string) {
    return this.messagesRepository
      .createQueryBuilder('message')
      .where('message.recipientId = :userId', { userId })
      .andWhere('message.isRead = :isRead', { isRead: false })
      .getCount();
  }

  private isProbablyActiveStatus(entity: unknown) {
    const status = String(
      this.getValue(entity, ['status']) ?? '',
    ).toLowerCase();

    if (!status) {
      return false;
    }

    const inactiveStatuses = [
      'cancelled',
      'canceled',
      'deleted',
      'archived',
      'completed',
      'delivered',
      'expired',
      'rejected',
      'closed',
      'resolved',
    ];

    return !inactiveStatuses.includes(status);
  }

  private getValue(source: unknown, keys: string[]) {
    const record = source as UnknownRecord;

    for (const key of keys) {
      const value = record?.[key];

      if (value !== undefined && value !== null && value !== '') {
        return value;
      }
    }

    return undefined;
  }
}