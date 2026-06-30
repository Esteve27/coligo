import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchEntity } from '../../database/entities/matches.entity';
import { CreateMatchDto } from './dto/create-match.dto';
import {
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import { TripEntity, TripStatus } from '../../database/entities/trips.entity';

@Injectable()
export class MatchingService {
  constructor(
    @InjectRepository(MatchEntity)
    private readonly matchesRepository: Repository<MatchEntity>,

    @InjectRepository(TripEntity)
    private readonly tripsRepository: Repository<TripEntity>,

    @InjectRepository(ParcelEntity)
    private readonly parcelsRepository: Repository<ParcelEntity>,
  ) {}

  async create(dto: CreateMatchDto, user: AuthenticatedUser) {
    const trip = await this.tripsRepository.findOne({
      where: { id: dto.tripId },
    });

    if (!trip) {
      throw new NotFoundException('Trajet introuvable');
    }

    const parcel = await this.parcelsRepository.findOne({
      where: { id: dto.parcelId },
    });

    if (!parcel) {
      throw new NotFoundException('Colis introuvable');
    }

    this.validateMatchActor(user, trip, parcel);
    this.validateNoSelfTransport(trip, parcel);
    this.validateMatchAvailability(trip, parcel);
    await this.validateNoDuplicateMatch(trip.id, parcel.id);

    const { score, reasons } = this.calculateScore(trip, parcel);

    const match = this.matchesRepository.create({
      tripId: trip.id,
      parcelId: parcel.id,
      score,
      reasons,
    });

    return this.matchesRepository.save(match);
  }

  async findAll() {
    return this.matchesRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const match = await this.matchesRepository.findOne({
      where: { id },
    });

    if (!match) {
      throw new NotFoundException('Match introuvable');
    }

    return match;
  }

  async suggestForParcel(parcelId: string, user: AuthenticatedUser) {
    const parcel = await this.parcelsRepository.findOne({
      where: { id: parcelId },
    });

    if (!parcel) {
      throw new NotFoundException('Colis introuvable');
    }

    this.validateSuggestionsActor(user, parcel);

    if (parcel.status !== ParcelStatus.PUBLISHED) {
      throw new BadRequestException(
        `Ce colis ne peut plus recevoir de suggestions. Statut actuel : ${parcel.status}`,
      );
    }

    const trips = await this.tripsRepository.find({
      where: {
        status: TripStatus.PUBLISHED,
      },
    });

    return trips
      .filter((trip) => trip.travelerId !== parcel.senderId)
      .map((trip) => {
        const { score, reasons } = this.calculateScore(trip, parcel);

        return {
          trip,
          parcel,
          score,
          reasons,
        };
      })
      .filter((result) => result.score >= 50)
      .sort((a, b) => b.score - a.score);
  }

  private calculateScore(trip: TripEntity, parcel: ParcelEntity) {
    let score = 0;

    const reasons = {
      sameDepartureCountry: false,
      sameArrivalCountry: false,
      enoughWeight: false,
      acceptedCategory: false,
    };

    if (
      trip.departureCountry.toLowerCase() ===
      (parcel.departureCountry ?? '').toLowerCase()
    ) {
      score += 40;
      reasons.sameDepartureCountry = true;
    }

    if (
      trip.arrivalCountry.toLowerCase() ===
      (parcel.arrivalCountry ?? '').toLowerCase()
    ) {
      score += 40;
      reasons.sameArrivalCountry = true;
    }

    if (Number(trip.availableWeightKg) >= Number(parcel.weightKg)) {
      score += 15;
      reasons.enoughWeight = true;
    }

    if (
      !trip.acceptedCategories?.length ||
      (parcel.category
        ? (trip.acceptedCategories ?? []).includes(parcel.category)
        : false)
    ) {
      score += 5;
      reasons.acceptedCategory = true;
    }

    return {
      score,
      reasons,
    };
  }
    private validateMatchActor(
      user: AuthenticatedUser,
      trip: TripEntity,
      parcel: ParcelEntity,
    ) {
      if (user.role === 'admin') {
        return;
      }

      const isSender = user.id === parcel.senderId;
      const isTraveler = user.id === trip.travelerId;

      if (!isSender && !isTraveler) {
        throw new BadRequestException(
          'Vous ne pouvez pas créer un match pour ces données',
        );
      }
    }
    private validateMatchAvailability(trip: TripEntity, parcel: ParcelEntity) {
      if (parcel.status !== ParcelStatus.PUBLISHED) {
        throw new BadRequestException(
          `Ce colis ne peut plus être matché. Statut actuel : ${parcel.status}`,
        );
      }

      if (trip.status !== TripStatus.PUBLISHED) {
        throw new BadRequestException(
          `Cette destination ne peut plus être matchée. Statut actuel : ${trip.status}`,
        );
      }
    }
    private validateSuggestionsActor(
      user: AuthenticatedUser,
      parcel: ParcelEntity,
    ) {
      if (user.role === 'admin') {
        return;
      }

      if (user.id !== parcel.senderId) {
        throw new BadRequestException(
          'Vous ne pouvez pas consulter les suggestions de ce colis',
        );
      }
    }
    private validateNoSelfTransport(trip: TripEntity, parcel: ParcelEntity) {
      if (trip.travelerId === parcel.senderId) {
        throw new BadRequestException(
          'Un expéditeur ne peut pas matcher son colis avec sa propre destination',
        );
      }
    }

    private async validateNoDuplicateMatch(tripId: string, parcelId: string) {
      const existingMatch = await this.matchesRepository.findOne({
        where: {
          tripId,
          parcelId,
        },
      });

      if (existingMatch) {
        throw new BadRequestException(
          'Un match existe déjà pour cette destination et ce colis',
        );
      }
    }
}