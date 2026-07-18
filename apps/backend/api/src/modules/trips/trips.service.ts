import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  TripEntity,
  TripStatus,
} from '../../database/entities/trips.entity';
import { CreateTripDto } from './dto/create-trip.dto';
import { UpdateTripDto } from './dto/update-trip.dto';
import { AccountAccessService } from '../account-access/account-access.service';

@Injectable()
export class TripsService {
  constructor(
    @InjectRepository(TripEntity)
    private readonly tripsRepository: Repository<TripEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    private readonly accountAccessService: AccountAccessService,
  ) {}

  async create(dto: CreateTripDto, userId: string, userRole: string) {
    await this.accountAccessService.assertCanCreateTrip(
      { id: userId, role: userRole },
      dto.travelerId,
    );

    // Compte unique (PHASE 64-B) : plus de restriction « type de compte »
    // voyageur. Seule la propriété du trajet est vérifiée (le garde-fou de rôle
    // a été retiré de `assertCanCreateTrip`, qui applique déjà statut + KYC).
    if (userRole !== 'admin' && userId !== dto.travelerId) {
      throw new BadRequestException(
        'Vous ne pouvez publier un trajet que pour votre propre compte',
      );
    }

    const availableWeightKg = Number(dto.availableWeightKg);

    if (!Number.isFinite(availableWeightKg) || availableWeightKg <= 0) {
      throw new BadRequestException(
        'La capacité disponible du trajet est invalide.',
      );
    }

    const existingTrip = await this.tripsRepository.findOne({
      where: {
        travelerId: dto.travelerId,
        departureCountry: dto.departureCountry,
        departureCity: dto.departureCity,
        arrivalCountry: dto.arrivalCountry,
        arrivalCity: dto.arrivalCity,
        departureDate: dto.departureDate,
        arrivalDate: dto.arrivalDate,
        status: In([
          TripStatus.PUBLISHED,
          TripStatus.MATCHED,
          TripStatus.BOOKED,
          TripStatus.IN_PROGRESS,
        ]),
      },
    });

    if (existingTrip) {
      throw new BadRequestException(
        'Un trajet identique existe déjà pour ce voyageur. Supprimez l’ancien trajet ou publiez un trajet différent.',
      );
    }

    const trip = this.tripsRepository.create({
      travelerId: dto.travelerId,

      departureCountry: dto.departureCountry,
      departureCity: dto.departureCity,
      arrivalCountry: dto.arrivalCountry,
      arrivalCity: dto.arrivalCity,

      departureDate: dto.departureDate,
      arrivalDate: dto.arrivalDate,

      availableWeightKg,

      pricePerKgLocal: Number(dto.pricePerKgLocal ?? 0),
      pricePerKgCurrency: dto.pricePerKgCurrency,
      pricePerKgUsd: Number(dto.pricePerKgUsd ?? 0),

      grossAmountLocal: Number(dto.grossAmountLocal ?? 0),
      platformCommissionRate: Number(dto.platformCommissionRate ?? 0.15),
      platformFeeLocal: Number(dto.platformFeeLocal ?? 0),
      travelerPayoutLocal: Number(dto.travelerPayoutLocal ?? 0),

      grossAmountUsd: Number(dto.grossAmountUsd ?? 0),
      platformFeeUsd: Number(dto.platformFeeUsd ?? 0),
      travelerPayoutUsd: Number(dto.travelerPayoutUsd ?? 0),

      paymentCurrency: dto.paymentCurrency,
      exchangeRateFromUsd: Number(dto.exchangeRateFromUsd ?? 1),

      acceptedCategories: dto.acceptedCategories ?? [],
      notes: dto.notes,
      status: TripStatus.PUBLISHED,
    });

    return this.tripsRepository.save(trip);
  }

  async findAll() {
    const trips = await this.tripsRepository.find({
      relations: {
        traveler: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    return trips.map((trip) => this.toVisibleTrip(trip));
  }

  async findOne(id: string) {
    const trip = await this.tripsRepository.findOne({
      where: { id },
      relations: {
        traveler: true,
      },
    });

    if (!trip) {
      throw new NotFoundException('Trajet introuvable');
    }

    return this.toVisibleTrip(trip);
  }

  /** Identité publique du voyageur : ni email, ni téléphone, ni adresse. */
  private toVisibleTrip(trip: TripEntity) {
    if (!trip.traveler) {
      return trip;
    }

    return {
      ...trip,
      traveler: {
        id: trip.traveler.id,
        firstName: trip.traveler.firstName,
        lastName: trip.traveler.lastName,
        country: trip.traveler.country,
        city: trip.traveler.city,
        trustScore: trip.traveler.trustScore,
        trustLevel: trip.traveler.trustLevel,
        isKycVerified: trip.traveler.isKycVerified,
      },
    };
  }

  async update(
    id: string,
    dto: UpdateTripDto,
    userId: string,
    userRole: string,
  ) {
    const trip = await this.findOne(id);
    await this.accountAccessService.assertCanModifyTrip({
      id: userId,
      role: userRole,
    });

    if (userRole !== 'admin' && userId !== trip.travelerId) {
      throw new ForbiddenException(
        'Vous ne pouvez modifier que vos propres trajets',
      );
    }

    await this.assertTripCanBeUpdated(id);

    Object.assign(trip, dto);

    return this.tripsRepository.save(trip);
  }

  async remove(id: string, userId: string, userRole: string) {
    const trip = await this.findOne(id);
    await this.accountAccessService.assertCanModifyTrip({
      id: userId,
      role: userRole,
    });

    if (userRole !== 'admin' && userId !== trip.travelerId) {
      throw new ForbiddenException(
        'Vous ne pouvez supprimer que vos propres trajets',
      );
    }

    await this.assertTripCanBeDeleted(id);

    await this.tripsRepository.delete(id);

    return {
      deleted: true,
      id,
    };
  }

  private async assertTripCanBeUpdated(tripId: string) {
    const bookings = await this.bookingsRepository.find({
      where: {
        tripId,
      },
    });

    const activeBooking = bookings.find(
      (booking) =>
        ![BookingStatus.CANCELLED].includes(booking.status) &&
        ![BookingPaymentStatus.REFUNDED].includes(booking.paymentStatus),
    );

    if (activeBooking) {
      throw new BadRequestException(
        'Ce trajet ne peut pas être modifié car une réservation active y est associée.',
      );
    }
  }

  private async assertTripCanBeDeleted(tripId: string) {
    const bookings = await this.bookingsRepository.find({
      where: {
        tripId,
      },
    });

    if (bookings.length === 0) {
      return;
    }

    const paidBooking = bookings.find(
      (booking) =>
        booking.status !== BookingStatus.CANCELLED &&
        [
          BookingPaymentStatus.PAID,
          BookingPaymentStatus.RELEASED,
        ].includes(booking.paymentStatus),
    );

    if (paidBooking) {
      throw new BadRequestException(
        'Ce trajet ne peut pas être supprimé car une réservation payée y est associée.',
      );
    }

    const activeBooking = bookings.find(
      (booking) =>
        ![
          BookingStatus.CANCELLED,
        ].includes(booking.status),
    );

    if (activeBooking) {
      throw new BadRequestException(
        'Ce trajet est lié à une réservation active. Annulez d’abord la réservation avant de supprimer ce trajet.',
      );
    }
  }
}