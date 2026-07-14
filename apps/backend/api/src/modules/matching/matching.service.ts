import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { MatchEntity } from '../../database/entities/matches.entity';
import { CreateMatchDto } from './dto/create-match.dto';
import {
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import { TripEntity, TripStatus } from '../../database/entities/trips.entity';
import { calculateColigoPrice } from '../../common/constants/pricing.constants';

/** Score minimal pour proposer une correspondance déjà jugée compatible. */
const MIN_SUGGESTION_SCORE = 60;

/** Score minimal pour enregistrer un match explicite. */
const MIN_MATCH_SCORE = 30;

type MatchReasons = {
  sameDepartureCountry: boolean;
  sameArrivalCountry: boolean;
  sameDepartureCity: boolean;
  sameArrivalCity: boolean;
  enoughWeight: boolean;
  acceptedCategory: boolean;
};

/**
 * Vue colis exposée à un voyageur : ni destinataire, ni téléphone, ni donnée
 * de paiement. Le colis complet reste réservé à son expéditeur.
 */
type PublicParcelView = {
  id: string;
  senderId?: string;
  title?: string;
  category?: string;
  description?: string;
  weightKg?: number;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  status: ParcelStatus;
  createdAt: Date;
};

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

    // Un match ne peut exister que si les règles dures sont satisfaites :
    // le score seul laissait passer un trajet sans capacité suffisante.
    const blocking = this.getIncompatibilityReasons(trip, parcel);

    if (blocking.length > 0) {
      throw new BadRequestException(
        `Ce trajet et ce colis ne sont pas compatibles : ${blocking.join(' ')}`,
      );
    }

    const { score, reasons } = this.calculateScore(trip, parcel);

    if (score < MIN_MATCH_SCORE) {
      throw new BadRequestException(
        'This trip and parcel are not compatible enough to create a match.',
      );
    }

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

  /** Trajets compatibles avec un colis (vue expéditeur). */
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

    // Un trajet passé n'est jamais proposé. Les pays sont comparés en mémoire :
    // l'égalité SQL était sensible à la casse et aux accents.
    const trips = await this.tripsRepository.find({
      where: {
        status: TripStatus.PUBLISHED,
        departureDate: MoreThanOrEqual(this.getTodayDate()),
      },
    });

    return trips
      .filter((trip) => this.isCompatible(trip, parcel))
      .map((trip) => {
        const { score, reasons } = this.calculateScore(trip, parcel);

        return {
          trip,
          parcel,
          score,
          reasons,
          matchScore: score,
          matchReasons: this.buildMatchReasons(reasons),
          availableWeightKg: Number(trip.availableWeightKg ?? 0),
          estimatedPriceUsd: this.estimatePriceUsd(trip, parcel),
          isCompatible: true,
        };
      })
      .filter((result) => result.score >= MIN_SUGGESTION_SCORE)
      .sort((a, b) => b.score - a.score);
  }

  /** Colis compatibles avec un trajet (vue voyageur). */
  async suggestForTrip(tripId: string, user: AuthenticatedUser) {
    const trip = await this.tripsRepository.findOne({
      where: { id: tripId },
    });

    if (!trip) {
      throw new NotFoundException('Trajet introuvable');
    }

    if (user.role !== 'admin' && user.id !== trip.travelerId) {
      throw new ForbiddenException(
        'Vous ne pouvez pas consulter les suggestions de ce trajet.',
      );
    }

    if (trip.status !== TripStatus.PUBLISHED) {
      throw new BadRequestException(
        `Ce trajet ne peut plus recevoir de suggestions. Statut actuel : ${trip.status}`,
      );
    }

    if (this.isPastDate(trip.departureDate)) {
      throw new BadRequestException(
        'Ce trajet est déjà parti : aucune suggestion de colis.',
      );
    }

    const parcels = await this.parcelsRepository.find({
      where: { status: ParcelStatus.PUBLISHED },
    });

    return parcels
      .filter((parcel) => this.isCompatible(trip, parcel))
      .map((parcel) => {
        const { score, reasons } = this.calculateScore(trip, parcel);

        return {
          parcel: this.toPublicParcel(parcel),
          score,
          reasons,
          matchScore: score,
          matchReasons: this.buildMatchReasons(reasons),
          availableWeightKg: Number(trip.availableWeightKg ?? 0),
          estimatedPriceUsd: this.estimatePriceUsd(trip, parcel),
          isCompatible: true,
        };
      })
      .filter((result) => result.score >= MIN_SUGGESTION_SCORE)
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Règles dures : un trajet ne peut jamais être proposé s'il en viole une.
   * Le score ne rattrape pas une incompatibilité.
   */
  private isCompatible(trip: TripEntity, parcel: ParcelEntity) {
    return this.getIncompatibilityReasons(trip, parcel).length === 0;
  }

  private getIncompatibilityReasons(trip: TripEntity, parcel: ParcelEntity) {
    const reasons: string[] = [];

    if (trip.status !== TripStatus.PUBLISHED) {
      reasons.push('Le trajet n’est plus disponible.');
    }

    if (parcel.status !== ParcelStatus.PUBLISHED) {
      reasons.push('Le colis n’est plus disponible.');
    }

    if (trip.travelerId && parcel.senderId && trip.travelerId === parcel.senderId) {
      reasons.push('Un utilisateur ne peut pas transporter son propre colis.');
    }

    if (this.isPastDate(trip.departureDate)) {
      reasons.push('Le trajet est déjà parti.');
    }

    const departureMatches = this.sameValue(
      trip.departureCountry,
      parcel.departureCountry,
    );

    const arrivalMatches = this.sameValue(
      trip.arrivalCountry,
      parcel.arrivalCountry,
    );

    if (!departureMatches) {
      reasons.push('Les pays de départ ne correspondent pas.');
    }

    if (!arrivalMatches) {
      reasons.push('Les pays d’arrivée ne correspondent pas.');
    }

    const weightKg = Number(parcel.weightKg ?? 0);
    const availableWeightKg = Number(trip.availableWeightKg ?? 0);

    if (weightKg <= 0) {
      reasons.push('Le poids du colis est manquant ou invalide.');
    }

    // Règle éliminatoire : la capacité restante doit couvrir le colis.
    if (weightKg > availableWeightKg) {
      reasons.push('La capacité restante du trajet est insuffisante.');
    }

    if (!this.acceptsCategory(trip, parcel)) {
      reasons.push('La catégorie du colis n’est pas acceptée sur ce trajet.');
    }

    return reasons;
  }

  private acceptsCategory(trip: TripEntity, parcel: ParcelEntity) {
    const acceptedCategories = trip.acceptedCategories ?? [];

    // Aucune restriction déclarée : le trajet accepte toutes les catégories.
    if (acceptedCategories.length === 0) {
      return true;
    }

    if (!parcel.category) {
      return true;
    }

    return acceptedCategories.some(
      (category) => this.normalize(category) === this.normalize(parcel.category),
    );
  }

  private calculateScore(trip: TripEntity, parcel: ParcelEntity) {
    let score = 0;

    const reasons: MatchReasons = {
      sameDepartureCountry: false,
      sameArrivalCountry: false,
      sameDepartureCity: false,
      sameArrivalCity: false,
      enoughWeight: false,
      acceptedCategory: false,
    };

    if (this.sameValue(trip.departureCountry, parcel.departureCountry)) {
      score += 30;
      reasons.sameDepartureCountry = true;
    }

    if (this.sameValue(trip.arrivalCountry, parcel.arrivalCountry)) {
      score += 30;
      reasons.sameArrivalCountry = true;
    }

    // Une ville vide ne bloque pas : elle ne rapporte simplement aucun bonus.
    if (this.sameValue(trip.departureCity, parcel.departureCity)) {
      score += 15;
      reasons.sameDepartureCity = true;
    }

    if (this.sameValue(trip.arrivalCity, parcel.arrivalCity)) {
      score += 15;
      reasons.sameArrivalCity = true;
    }

    const weightKg = Number(parcel.weightKg ?? 0);
    const availableWeightKg = Number(trip.availableWeightKg ?? 0);

    if (weightKg > 0 && availableWeightKg >= weightKg) {
      score += 5;
      reasons.enoughWeight = true;
    }

    if (this.acceptsCategory(trip, parcel)) {
      score += 5;
      reasons.acceptedCategory = true;
    }

    return { score, reasons };
  }

  /** Raisons lisibles, sans exposer la mécanique interne du score. */
  private buildMatchReasons(reasons: MatchReasons) {
    const readable: string[] = [];

    if (reasons.sameDepartureCountry && reasons.sameArrivalCountry) {
      readable.push('Pays de départ et d’arrivée compatibles');
    }

    if (reasons.sameDepartureCity) {
      readable.push('Même ville de départ');
    }

    if (reasons.sameArrivalCity) {
      readable.push('Même ville d’arrivée');
    }

    if (reasons.enoughWeight) {
      readable.push('Capacité disponible suffisante');
    }

    if (reasons.acceptedCategory) {
      readable.push('Catégorie acceptée');
    }

    return readable;
  }

  /**
   * Estimation indicative, calculée avec les règles tarifaires officielles
   * (6,99 USD/kg, frais fixes 4,99 USD, commission 15 %). Aucun paiement créé.
   */
  private estimatePriceUsd(trip: TripEntity, parcel: ParcelEntity) {
    const weightKg = Number(parcel.weightKg ?? 0);

    if (weightKg <= 0) {
      return null;
    }

    return calculateColigoPrice(weightKg, Number(trip.pricePerKgUsd)).senderTotalUsd;
  }

  private toPublicParcel(parcel: ParcelEntity): PublicParcelView {
    return {
      id: parcel.id,
      senderId: parcel.senderId,
      title: parcel.title,
      category: parcel.category,
      description: parcel.description,
      weightKg: parcel.weightKg,
      departureCountry: parcel.departureCountry,
      departureCity: parcel.departureCity,
      arrivalCountry: parcel.arrivalCountry,
      arrivalCity: parcel.arrivalCity,
      status: parcel.status,
      createdAt: parcel.createdAt,
    };
  }

  /** Comparaison insensible à la casse, aux espaces et aux accents. */
  private normalize(value?: string | null) {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  private sameValue(left?: string | null, right?: string | null) {
    const normalizedLeft = this.normalize(left);
    const normalizedRight = this.normalize(right);

    if (!normalizedLeft || !normalizedRight) {
      return false;
    }

    return normalizedLeft === normalizedRight;
  }

  private getTodayDate() {
    const today = new Date();

    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');
  }

  private isPastDate(date?: string | null) {
    if (!date) {
      return false;
    }

    return String(date).slice(0, 10) < this.getTodayDate();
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
      throw new ForbiddenException(
        'Vous ne pouvez pas créer un match pour ces données.',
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
        `Ce trajet ne peut plus être matché. Statut actuel : ${trip.status}`,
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
      throw new ForbiddenException(
        'Vous ne pouvez pas consulter les suggestions de ce colis.',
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
