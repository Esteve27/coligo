import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  MatchEntity,
  MatchStatus,
} from '../../database/entities/matches.entity';
import {
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import {
  TripEntity,
  TripStatus,
} from '../../database/entities/trips.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { PaymentsService } from '../payments/payments.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { NotificationType } from '../../database/entities/notifications.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailsService } from '../emails/emails.service';
import { AccountAccessService } from '../account-access/account-access.service';
import { calculateColigoPrice } from '../../common/constants/pricing.constants';

const BOOKING_CURRENCY = 'USD';

type BookingEmailActor = {
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
};

type BookingEmailParcel = {
  title?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
};

type BookingEmailTrip = {
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
};

type BookingWithEmailRelations = BookingEntity & {
  sender?: BookingEmailActor;
  traveler?: BookingEmailActor;
  parcel?: BookingEmailParcel;
  trip?: BookingEmailTrip;
};

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    @InjectRepository(MatchEntity)
    private readonly matchesRepository: Repository<MatchEntity>,

    @InjectRepository(TripEntity)
    private readonly tripsRepository: Repository<TripEntity>,

    @InjectRepository(ParcelEntity)
    private readonly parcelsRepository: Repository<ParcelEntity>,

    private readonly paymentsService: PaymentsService,

    private readonly notificationsService: NotificationsService,

    private readonly emailsService: EmailsService,

    private readonly accountAccessService: AccountAccessService,

    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateBookingDto, user: AuthenticatedUser) {
    let parcelId = dto.parcelId;
    let tripId = dto.tripId;
    const matchId = dto.matchId;

    if (matchId) {
      const match = await this.matchesRepository.findOne({
        where: { id: matchId },
      });

      if (!match) {
        throw new NotFoundException('Match introuvable');
      }

      parcelId = match.parcelId;
      tripId = match.tripId;

      if (match.status && match.status !== MatchStatus.RECOMMENDED) {
        throw new BadRequestException(
          'Ce match ne peut plus être converti en réservation',
        );
      }
    }

    if (!parcelId || !tripId) {
      throw new BadRequestException(
        'La réservation doit contenir un colis et un trajet',
      );
    }

    const bookingId = await this.dataSource.transaction(async (manager) => {
      /**
       * Verrou pessimiste sur la ligne du COLIS : il empêche qu'un même colis
       * soit réservé en double par deux réservations concurrentes, y compris sur
       * DEUX trajets différents (le verrou du trajet ne couvre pas ce cas).
       *
       * Aucune relation n'est chargée ici : TypeORM traduirait `relations` en
       * LEFT JOIN et PostgreSQL refuse `FOR UPDATE` sur le côté nullable d'une
       * jointure externe. Le `sender` n'est de toute façon pas utilisé dans cette
       * transaction (seules des colonnes du colis le sont) ; les relations
       * complètes sont rechargées après commit par `findOne(bookingId)`.
       */
      const parcel = await manager.findOne(ParcelEntity, {
        where: { id: parcelId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!parcel) {
        throw new NotFoundException('Colis introuvable');
      }

      /**
       * Verrou pessimiste sur la ligne du trajet : il protège `availableWeightKg`
       * contre deux réservations concurrentes (surréservation). Il doit rester.
       *
       * Aucune relation ne doit être chargée ici : TypeORM traduirait
       * `relations` en LEFT JOIN, et PostgreSQL refuse `FOR UPDATE` sur le côté
       * nullable d'une jointure externe (erreur 500 — BUG-06). Le voyageur est
       * de toute façon inutile dans cette transaction : seule la colonne
       * `trip.travelerId` est lue, et les relations complètes sont rechargées
       * après le commit par `findOne(bookingId)`.
       */
      const trip = await manager.findOne(TripEntity, {
        where: { id: tripId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!trip) {
        throw new NotFoundException('Trajet introuvable');
      }

      this.validateBookingCreator(user, parcel);
      this.validateBookingCreation(trip, parcel);
      await this.accountAccessService.assertCanCreateBooking(user);
      await this.accountAccessService.assertTravelerCanReceiveBooking(
        trip.travelerId,
      );

      const existingBooking = await manager.findOne(BookingEntity, {
        where: {
          parcelId: parcel.id,
          tripId: trip.id,
        },
      });

      if (
        existingBooking &&
        existingBooking.status !== BookingStatus.CANCELLED
      ) {
        throw new BadRequestException(
          'Une réservation existe déjà pour ce colis et ce trajet',
        );
      }

      const computed = this.computeBookingAmounts(parcel, trip);

      const booking = manager.create(BookingEntity, {
        matchId,
        parcelId: parcel.id,
        tripId: trip.id,
        senderId: parcel.senderId ?? dto.senderId,
        travelerId: trip.travelerId ?? dto.travelerId,

        status: BookingStatus.PENDING,
        paymentStatus: BookingPaymentStatus.UNPAID,

        pickupCode: this.generateBookingCode(),
        deliveryCode: this.generateBookingCode(),

        currency: BOOKING_CURRENCY,

        priceLocal: computed.senderTotalUsd,
        transportPriceLocal: computed.transportPriceUsd,
        platformFeeLocal: computed.platformFeeUsd,
        platformFixedFeeLocal: computed.platformFixedFeeUsd,
        platformCommissionLocal: computed.platformCommissionUsd,
        platformCommissionRate: computed.platformCommissionRate,
        travelerPayoutLocal: computed.travelerPayoutUsd,
        weightFeeLocal: computed.weightFeeUsd,

        priceUsd: computed.senderTotalUsd,
        transportPriceUsd: computed.transportPriceUsd,
        platformFeeUsd: computed.platformFeeUsd,
        platformFixedFeeUsd: computed.platformFixedFeeUsd,
        platformCommissionUsd: computed.platformCommissionUsd,
        travelerPayoutUsd: computed.travelerPayoutUsd,
        weightFeeUsd: computed.weightFeeUsd,
      });

      const parcelWeightKg = Number(parcel.weightKg ?? 0);
      const currentAvailableWeightKg = Number(trip.availableWeightKg ?? 0);
      const nextAvailableWeightKg = Math.max(
        0,
        currentAvailableWeightKg - parcelWeightKg,
      );

      trip.availableWeightKg = nextAvailableWeightKg;
      trip.status =
        nextAvailableWeightKg <= 0 ? TripStatus.BOOKED : TripStatus.PUBLISHED;

      parcel.status = ParcelStatus.BOOKED;

      if (matchId) {
        const match = await manager.findOne(MatchEntity, {
          where: { id: matchId },
        });

        if (match) {
          match.status = MatchStatus.ACCEPTED;
          await manager.save(match);
        }
      }

      await manager.save(parcel);
      await manager.save(trip);

      const savedBooking = await manager.save(booking);

      return savedBooking.id;
    });

    const refreshedBooking = await this.findOne(bookingId);

    await this.notifyBookingCreated(refreshedBooking);
    await this.sendBookingCreatedEmails(refreshedBooking);

    return refreshedBooking;
  }

  async findAll(user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return this.bookingsRepository.find({
        relations: {
          parcel: true,
          trip: true,
          sender: true,
          traveler: true,
        },
        order: {
          createdAt: 'DESC',
        },
      });
    }

    return this.bookingsRepository.find({
      where: [
        {
          senderId: user.id,
        },
        {
          travelerId: user.id,
        },
      ],
      relations: {
        parcel: true,
        trip: true,
        sender: true,
        traveler: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findOne(id: string) {
    const booking = await this.bookingsRepository.findOne({
      where: { id },
      relations: {
        parcel: true,
        trip: true,
        sender: true,
        traveler: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Réservation introuvable');
    }

    return booking;
  }

  async findOneForUser(id: string, user: AuthenticatedUser) {
    const booking = await this.findOne(id);

    this.validateBookingAccess(user, booking);

    return booking;
  }

  async update(id: string, dto: UpdateBookingDto, user: AuthenticatedUser) {
    if (dto.status === BookingStatus.CANCELLED) {
      return this.cancel(id, user);
    }

    const booking = await this.findOne(id);

    // Autorisation générale : seuls l'expéditeur, le voyageur ou un admin
    // peuvent agir sur une réservation. Sans ce contrôle, le chemin
    // `paymentStatus` ci-dessous (qui ne déclenchait aucune validation
    // d'acteur) était accessible à n'importe quel compte authentifié.
    this.validateBookingAccess(user, booking);

    const previousStatus = booking.status;
    const previousPaymentStatus = booking.paymentStatus;

    // Pré-validations rapides (hors verrou) : elles conservent les messages
    // d'erreur existants pour le cas courant. Les contrôles autoritatifs sont
    // rejoués sous verrou dans la transaction ci-dessous.
    if (dto.status) {
      this.validateStatusActor(user, booking, dto.status);
      this.validateStatusTransition(booking, dto.status);

      if (dto.status === BookingStatus.ACCEPTED) {
        await this.accountAccessService.assertTravelerCanAcceptBooking(user);
      }
    }

    if (dto.paymentStatus) {
      // Le statut de paiement est piloté par Stripe (webhook / confirmation de
      // session) ou, en secours, par l'action admin `payments/:id/mark-paid`.
      // Un participant ne doit jamais pouvoir déclarer un paiement « payé » via
      // ce PATCH générique : cela contournerait tout encaissement réel et
      // rendrait un booking payable/livrable sans qu'aucun euro n'ait transité.
      this.validatePaymentStatusMutationActor(user);
    }

    // Transition atomique et sérialisée par un verrou pessimiste sur la
    // réservation : une acceptation et une annulation concurrentes ne peuvent
    // plus se croiser, et un échec de sauvegarde ne laisse jamais le booking et
    // les statuts colis/trajet divergents (rollback complet).
    await this.dataSource.transaction(async (manager) => {
      const lockedBooking = await manager.findOne(BookingEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Réservation introuvable');
      }

      if (dto.status) {
        // Réévaluation autoritative sous verrou : le statut a pu changer entre la
        // pré-validation et l'obtention du verrou (annulation concurrente…).
        this.validateStatusTransition(lockedBooking, dto.status);

        lockedBooking.status = dto.status;

        await this.syncRelatedStatuses(lockedBooking, dto.status, manager);
      }

      if (dto.paymentStatus) {
        lockedBooking.paymentStatus = dto.paymentStatus;
      }

      await manager.save(lockedBooking);
    });

    const refreshedBooking = await this.findOne(id);

    if (dto.status && dto.status !== previousStatus) {
      await this.notifyBookingStatusChanged(refreshedBooking, dto.status);
      await this.sendBookingStatusEmail(refreshedBooking, dto.status);
    }

    if (
      dto.paymentStatus &&
      dto.paymentStatus !== previousPaymentStatus &&
      dto.paymentStatus === BookingPaymentStatus.PAID
    ) {
      await this.sendBookingPaidEmails(refreshedBooking);
    }

    return refreshedBooking;
  }

  async cancel(id: string, user: AuthenticatedUser) {
    const booking = await this.findOne(id);

    this.validateCancellationActor(user, booking);

    if (booking.status === BookingStatus.CANCELLED) {
      return booking;
    }

    this.validateBookingCanBeCancelledWithoutRefund(booking);

    // Toute l'annulation (statut + restauration de capacité + match) est
    // atomique et sérialisée par un verrou pessimiste sur la réservation. Cela
    // rend le contrôle « déjà annulée » atomique : deux annulations concurrentes
    // ne peuvent plus restaurer deux fois la capacité (règles 5/11), et un échec
    // de sauvegarde laisse booking ET trip inchangés — pas d'état divergent
    // (règle 10).
    await this.dataSource.transaction(async (manager) => {
      const lockedBooking = await manager.findOne(BookingEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Réservation introuvable');
      }

      // Réévaluation sous verrou : une annulation concurrente a pu committer
      // avant l'obtention du verrou. On ne restaure alors pas une seconde fois.
      if (lockedBooking.status === BookingStatus.CANCELLED) {
        return;
      }

      this.validateBookingCanBeCancelledWithoutRefund(lockedBooking);

      lockedBooking.status = BookingStatus.CANCELLED;

      if (
        [BookingPaymentStatus.PENDING, BookingPaymentStatus.UNPAID].includes(
          lockedBooking.paymentStatus,
        )
      ) {
        lockedBooking.paymentStatus = BookingPaymentStatus.UNPAID;
      }

      await this.restoreRelatedEntitiesAfterCancellation(lockedBooking, manager);

      if (lockedBooking.matchId) {
        await this.restoreMatchAfterCancellation(lockedBooking.matchId, manager);
      }

      await manager.save(lockedBooking);
    });

    const refreshedBooking = await this.findOne(id);

    await this.sendBookingCancelledEmails(refreshedBooking);

    return refreshedBooking;
  }

  async cancelWithRefund(id: string, user: AuthenticatedUser) {
    const booking = await this.findOne(id);

    this.validateCancellationActor(user, booking);
    this.validateBookingCanBeCancelledWithRefund(booking);

    await this.paymentsService.refundPaidBooking(booking, user);

    if (booking.matchId) {
      await this.restoreMatchAfterCancellation(booking.matchId);
    }

    return this.findOne(id);
  }

  async releasePayment(id: string, user: AuthenticatedUser) {
    const booking = await this.findOne(id);

    this.validateBookingAccess(user, booking);

    await this.accountAccessService.assertTravelerCanReceivePayment(
      booking.travelerId,
    );

    await this.paymentsService.releasePaidBooking(booking, user);

    return this.findOne(id);
  }

  async confirmPickup(id: string, code: string, user: AuthenticatedUser) {
    const booking = await this.findOne(id);

    this.validateTravelerActionActor(user, booking);

    await this.accountAccessService.assertTravelerCanConfirmDeliveryStep(user);

    // Pré-validations rapides (hors verrou) : conservent les messages d'erreur
    // existants pour le cas courant. Les contrôles autoritatifs (statut, code,
    // « déjà remis ») sont rejoués sous verrou dans la transaction ci-dessous.
    this.validatePickupCanBeConfirmed(booking);
    this.validateSubmittedCode(code, booking.pickupCode, 'remise');

    // Remise atomique et sérialisée par un verrou pessimiste sur la réservation :
    // deux confirmations concurrentes ne peuvent pas être traitées deux fois
    // (anti-double-traitement), et un échec de sauvegarde ne laisse jamais le
    // booking et les statuts colis/trajet divergents (rollback complet).
    await this.dataSource.transaction(async (manager) => {
      const lockedBooking = await manager.findOne(BookingEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Réservation introuvable');
      }

      // Réévaluation autoritative sous verrou : une confirmation concurrente a
      // pu committer avant l'obtention du verrou (`pickupConfirmedAt`).
      this.validatePickupCanBeConfirmed(lockedBooking);
      this.validateSubmittedCode(code, lockedBooking.pickupCode, 'remise');

      lockedBooking.status = BookingStatus.PICKED_UP;
      lockedBooking.pickupConfirmedAt = new Date();

      await this.syncRelatedStatuses(
        lockedBooking,
        BookingStatus.PICKED_UP,
        manager,
      );

      await manager.save(lockedBooking);
    });

    const refreshedBooking = await this.findOne(id);

    await this.notifyPickupConfirmed(refreshedBooking);

    return refreshedBooking;
  }

  async confirmDelivery(id: string, code: string, user: AuthenticatedUser) {
    const booking = await this.findOne(id);

    this.validateTravelerActionActor(user, booking);

    await this.accountAccessService.assertTravelerCanConfirmDeliveryStep(user);

    // Pré-validations rapides (hors verrou) : conservent les messages d'erreur
    // existants pour le cas courant. Les contrôles autoritatifs (statut, code,
    // « déjà livrée ») sont rejoués sous verrou dans la transaction ci-dessous.
    this.validateDeliveryCanBeConfirmed(booking);
    this.validateSubmittedCode(code, booking.deliveryCode, 'livraison');

    // Livraison atomique et sérialisée par un verrou pessimiste sur la
    // réservation : deux confirmations concurrentes ne peuvent pas être traitées
    // deux fois (anti-double-traitement), et un échec de sauvegarde ne laisse
    // jamais le booking et les statuts colis/trajet divergents (rollback
    // complet). La livraison ne déclenche aucun payout : elle se contente de
    // marquer DELIVERED, ce qui rend le versement libérable ultérieurement.
    await this.dataSource.transaction(async (manager) => {
      const lockedBooking = await manager.findOne(BookingEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedBooking) {
        throw new NotFoundException('Réservation introuvable');
      }

      // Réévaluation autoritative sous verrou : une confirmation concurrente a
      // pu committer avant l'obtention du verrou (`deliveryConfirmedAt`).
      this.validateDeliveryCanBeConfirmed(lockedBooking);
      this.validateSubmittedCode(code, lockedBooking.deliveryCode, 'livraison');

      lockedBooking.status = BookingStatus.DELIVERED;
      lockedBooking.deliveryConfirmedAt = new Date();

      await this.syncRelatedStatuses(
        lockedBooking,
        BookingStatus.DELIVERED,
        manager,
      );

      await manager.save(lockedBooking);
    });

    const refreshedBooking = await this.findOne(id);

    await this.notifyDeliveryConfirmed(refreshedBooking);
    await this.sendBookingDeliveredEmails(refreshedBooking);

    return refreshedBooking;
  }

  /**
   * Source de vérité unique du prix : voir calculateColigoPrice.
   * Un trajet peut proposer son propre tarif au kilo ; la commission et les
   * frais fixes ColiTrip restent ceux des règles officielles.
   */
  private computeBookingAmounts(parcel: ParcelEntity, trip: TripEntity) {
    const weightKg = Number(parcel.weightKg ?? 0);

    return calculateColigoPrice(weightKg, Number(trip.pricePerKgUsd));
  }

  private validateBookingCreation(trip: TripEntity, parcel: ParcelEntity) {
    if (
      trip.travelerId &&
      parcel.senderId &&
      trip.travelerId === parcel.senderId
    ) {
      throw new BadRequestException(
        'Un utilisateur ne peut pas transporter son propre colis',
      );
    }

    if (parcel.status && parcel.status !== ParcelStatus.PUBLISHED) {
      throw new BadRequestException(
        `Ce colis ne peut pas être réservé. Statut actuel : ${parcel.status}`,
      );
    }

    if (trip.status && trip.status !== TripStatus.PUBLISHED) {
      throw new BadRequestException(
        `Ce trajet ne peut pas être réservé. Statut actuel : ${trip.status}`,
      );
    }

    // Un trajet dont la date d'arrivée est passée est expiré : il ne peut plus
    // être réservé, même via un appel API direct qui contournerait la
    // marketplace (laquelle masque déjà ces trajets côté findAll).
    if (this.isTripExpired(trip)) {
      throw new BadRequestException(
        'Ce trajet est expiré : sa date d’arrivée est passée. Il ne peut plus être réservé.',
      );
    }

    const parcelWeight = Number(parcel.weightKg ?? 0);
    const tripCapacity = Number(trip.availableWeightKg ?? 0);

    if (tripCapacity < parcelWeight) {
      throw new BadRequestException(
        'Le poids disponible du trajet est insuffisant pour ce colis',
      );
    }

    // Compatibilité de route : le trajet et le colis doivent partager le même
    // pays de départ ET d'arrivée. Le matching applique déjà cette règle dure ;
    // on la réapplique à la réservation pour qu'un POST /bookings direct (qui
    // contournerait le matching) ne crée pas une réservation incohérente.
    if (
      !this.sameRouteValue(trip.departureCountry, parcel.departureCountry) ||
      !this.sameRouteValue(trip.arrivalCountry, parcel.arrivalCountry)
    ) {
      throw new BadRequestException(
        'Le trajet et le colis ne suivent pas la même route (pays de départ et d’arrivée).',
      );
    }

    // Catégorie : si le trajet restreint les catégories acceptées, celle du
    // colis doit en faire partie (mêmes règles que le matching).
    const acceptedCategories = trip.acceptedCategories ?? [];

    if (acceptedCategories.length > 0 && parcel.category) {
      const isAccepted = acceptedCategories.some(
        (category) =>
          this.normalizeMatchingText(category) ===
          this.normalizeMatchingText(parcel.category),
      );

      if (!isAccepted) {
        throw new BadRequestException(
          'Ce trajet n’accepte pas la catégorie de ce colis.',
        );
      }
    }
  }

  /** Normalisation identique au moteur de matching (casse, accents, espaces). */
  private normalizeMatchingText(value?: string | null): string {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .toLowerCase();
  }

  private sameRouteValue(left?: string | null, right?: string | null): boolean {
    const normalizedLeft = this.normalizeMatchingText(left);
    const normalizedRight = this.normalizeMatchingText(right);

    return (
      Boolean(normalizedLeft) &&
      Boolean(normalizedRight) &&
      normalizedLeft === normalizedRight
    );
  }

  /** Un trajet dont la date d'arrivée est passée est expiré et non réservable. */
  private isTripExpired(trip: TripEntity): boolean {
    const arrivalIsoDate = this.normalizeIsoDate(trip.arrivalDate);

    if (!arrivalIsoDate) {
      return false;
    }

    return arrivalIsoDate < new Date().toISOString().slice(0, 10);
  }

  private normalizeIsoDate(value: unknown): string | null {
    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      return Number.isNaN(value.getTime())
        ? null
        : value.toISOString().slice(0, 10);
    }

    const normalized = String(value).trim().slice(0, 10);

    return normalized.length === 10 ? normalized : null;
  }

  private validateBookingCreator(user: AuthenticatedUser, parcel: ParcelEntity) {
    if (user.role === 'admin') {
      return;
    }

    if (user.id !== parcel.senderId) {
      throw new ForbiddenException(
        'Seul l’expéditeur du colis peut créer cette réservation',
      );
    }
  }

  private validateBookingAccess(user: AuthenticatedUser, booking: BookingEntity) {
    if (user.role === 'admin') {
      return;
    }

    if (booking.senderId !== user.id && booking.travelerId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas consulter cette réservation',
      );
    }
  }

  private validateStatusActor(
    user: AuthenticatedUser,
    booking: BookingEntity,
    nextStatus: BookingStatus,
  ) {
    if (user.role === 'admin') {
      return;
    }

    const isSender = user.id === booking.senderId;
    const isTraveler = user.id === booking.travelerId;

    if (!isSender && !isTraveler) {
      throw new ForbiddenException(
        'Vous ne pouvez pas modifier cette réservation',
      );
    }

    const travelerOnlyStatuses = [
      BookingStatus.ACCEPTED,
      BookingStatus.PICKED_UP,
      BookingStatus.IN_TRANSIT,
      BookingStatus.DELIVERED,
    ];

    if (travelerOnlyStatuses.includes(nextStatus) && !isTraveler) {
      throw new ForbiddenException(
        'Seul le voyageur peut avancer ce statut de livraison',
      );
    }
  }

  private validateStatusTransition(
    booking: BookingEntity,
    nextStatus: BookingStatus,
  ) {
    if (nextStatus === booking.status) {
      return;
    }

    if (
      [
        BookingStatus.CANCELLED,
        BookingStatus.DELIVERED,
        BookingStatus.DISPUTED,
      ].includes(booking.status)
    ) {
      throw new BadRequestException(
        `Cette réservation ne peut plus être modifiée. Statut actuel : ${booking.status}`,
      );
    }

    if (nextStatus === BookingStatus.PICKED_UP) {
      throw new BadRequestException(
        'La récupération du colis doit être confirmée avec le code de remise.',
      );
    }

    if (nextStatus === BookingStatus.DELIVERED) {
      throw new BadRequestException(
        'La livraison doit être confirmée avec le code de livraison.',
      );
    }

    if (nextStatus === BookingStatus.ACCEPTED) {
      if (booking.status !== BookingStatus.PENDING) {
        throw new BadRequestException(
          `La réservation ne peut être acceptée que depuis le statut pending. Statut actuel : ${booking.status}`,
        );
      }

      return;
    }

    if (nextStatus === BookingStatus.IN_TRANSIT) {
      if (booking.status !== BookingStatus.PICKED_UP) {
        throw new BadRequestException(
          'Le colis doit être récupéré avant de passer en transit.',
        );
      }

      if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
        throw new BadRequestException(
          'La livraison ne peut pas commencer tant que le paiement n’est pas confirmé.',
        );
      }

      return;
    }

    if (nextStatus === BookingStatus.DISPUTED) {
      return;
    }

    throw new BadRequestException(
      `Transition de réservation non supportée : ${booking.status} → ${nextStatus}`,
    );
  }

  private validateCancellationActor(
    user: AuthenticatedUser,
    booking: BookingEntity,
  ) {
    if (user.role === 'admin') {
      return;
    }

    const isSender = user.id === booking.senderId;
    const isTraveler = user.id === booking.travelerId;

    if (!isSender && !isTraveler) {
      throw new ForbiddenException(
        'Vous ne pouvez pas annuler cette réservation',
      );
    }
  }

  private validatePaymentStatusMutationActor(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut modifier directement le statut de paiement d’une réservation. Le paiement réel passe par Stripe.',
      );
    }
  }

  private validateTravelerActionActor(
    user: AuthenticatedUser,
    booking: BookingEntity,
  ) {
    if (user.role === 'admin') {
      return;
    }

    if (booking.travelerId !== user.id) {
      throw new ForbiddenException(
        'Seul le voyageur peut confirmer cette étape.',
      );
    }
  }

  private validatePickupCanBeConfirmed(booking: BookingEntity) {
    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        'La remise du colis ne peut pas être confirmée tant que le paiement n’est pas validé.',
      );
    }

    if (booking.status !== BookingStatus.ACCEPTED) {
      throw new BadRequestException(
        `Le code de remise peut être utilisé seulement quand la réservation est acceptée. Statut actuel : ${booking.status}`,
      );
    }

    if (booking.pickupConfirmedAt) {
      throw new BadRequestException('La remise du colis est déjà confirmée.');
    }
  }

  private validateDeliveryCanBeConfirmed(booking: BookingEntity) {
    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        'La livraison ne peut pas être confirmée tant que le paiement n’est pas validé.',
      );
    }

    if (booking.status !== BookingStatus.IN_TRANSIT) {
      throw new BadRequestException(
        `Le code de livraison peut être utilisé seulement quand le colis est en transit. Statut actuel : ${booking.status}`,
      );
    }

    if (booking.deliveryConfirmedAt) {
      throw new BadRequestException('La livraison est déjà confirmée.');
    }
  }

  private validateSubmittedCode(
    submittedCode: string,
    expectedCode: string | undefined,
    codeType: string,
  ) {
    const normalizedSubmittedCode = submittedCode.trim();
    const normalizedExpectedCode = expectedCode?.trim() ?? '';

    if (!normalizedSubmittedCode) {
      throw new BadRequestException(`Le code de ${codeType} est obligatoire.`);
    }

    if (!normalizedExpectedCode) {
      throw new BadRequestException(
        `Aucun code de ${codeType} n’est associé à cette réservation.`,
      );
    }

    if (normalizedSubmittedCode !== normalizedExpectedCode) {
      throw new BadRequestException(`Code de ${codeType} invalide.`);
    }
  }

  private validateBookingCanBeCancelledWithoutRefund(booking: BookingEntity) {
    if (
      [BookingPaymentStatus.PAID, BookingPaymentStatus.RELEASED].includes(
        booking.paymentStatus,
      )
    ) {
      throw new BadRequestException(
        'Cette réservation est déjà payée. Utilisez l’annulation avec remboursement.',
      );
    }

    if (
      [
        BookingStatus.PICKED_UP,
        BookingStatus.IN_TRANSIT,
        BookingStatus.DELIVERED,
        BookingStatus.DISPUTED,
      ].includes(booking.status)
    ) {
      throw new BadRequestException(
        `Impossible d’annuler cette réservation car son statut est : ${booking.status}`,
      );
    }
  }

  private validateBookingCanBeCancelledWithRefund(booking: BookingEntity) {
    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        'Cette réservation n’est pas payée. Utilisez l’annulation simple.',
      );
    }

    if (
      [
        BookingStatus.PICKED_UP,
        BookingStatus.IN_TRANSIT,
        BookingStatus.DELIVERED,
        BookingStatus.DISPUTED,
      ].includes(booking.status)
    ) {
      throw new BadRequestException(
        `Impossible de rembourser automatiquement cette réservation car son statut est : ${booking.status}`,
      );
    }

    if (
      ![BookingStatus.PENDING, BookingStatus.ACCEPTED].includes(booking.status)
    ) {
      throw new BadRequestException(
        `Cette réservation ne peut pas être annulée avec remboursement. Statut actuel : ${booking.status}`,
      );
    }
  }

  private async restoreRelatedEntitiesAfterCancellation(
    booking: BookingEntity,
    manager: EntityManager,
  ) {
    const parcel = booking.parcelId
      ? await manager.findOne(ParcelEntity, {
          where: { id: booking.parcelId },
        })
      : null;

    // Verrou pessimiste sur le trajet : sérialise la restauration de capacité
    // avec une création de réservation concurrente (qui verrouille la même
    // ligne), évitant toute perte/écrasement de mise à jour sur availableWeightKg.
    const trip = booking.tripId
      ? await manager.findOne(TripEntity, {
          where: { id: booking.tripId },
          lock: { mode: 'pessimistic_write' },
        })
      : null;

    if (parcel) {
      parcel.status = ParcelStatus.PUBLISHED;
      await manager.save(parcel);
    }

    if (trip) {
      const parcelWeightKg = Number(parcel?.weightKg ?? 0);
      const currentAvailableWeightKg = Number(trip.availableWeightKg ?? 0);
      const nextAvailableWeightKg = currentAvailableWeightKg + parcelWeightKg;

      trip.availableWeightKg = nextAvailableWeightKg;
      trip.status =
        nextAvailableWeightKg > 0 ? TripStatus.PUBLISHED : TripStatus.BOOKED;

      await manager.save(trip);
    }
  }

  private async restoreMatchAfterCancellation(
    matchId: string,
    manager?: EntityManager,
  ) {
    const matchesRepository = manager
      ? manager.getRepository(MatchEntity)
      : this.matchesRepository;

    const match = await matchesRepository.findOne({
      where: { id: matchId },
    });

    if (!match) {
      return;
    }

    match.status = MatchStatus.RECOMMENDED;

    await matchesRepository.save(match);
  }

  private async syncRelatedStatuses(
    booking: BookingEntity,
    status: BookingStatus,
    manager?: EntityManager,
  ) {
    // Lorsqu'un manager transactionnel est fourni (ex. acceptation), les lectures
    // et écritures colis/trajet passent par la même transaction que le booking :
    // statut booking et statuts colis/trajet sont donc mis à jour de façon
    // atomique (rollback complet si l'une échoue).
    const parcelsRepository = manager
      ? manager.getRepository(ParcelEntity)
      : this.parcelsRepository;
    const tripsRepository = manager
      ? manager.getRepository(TripEntity)
      : this.tripsRepository;

    const parcel = booking.parcelId
      ? await parcelsRepository.findOne({
          where: { id: booking.parcelId },
        })
      : null;

    const trip = booking.tripId
      ? await tripsRepository.findOne({
          where: { id: booking.tripId },
        })
      : null;

    if (!parcel || !trip) {
      return;
    }

    switch (status) {
      case BookingStatus.PENDING:
      case BookingStatus.ACCEPTED:
        parcel.status = ParcelStatus.BOOKED;
        trip.status = TripStatus.BOOKED;
        break;

      case BookingStatus.PICKED_UP:
        parcel.status = ParcelStatus.PICKED_UP;
        trip.status = TripStatus.IN_PROGRESS;
        break;

      case BookingStatus.IN_TRANSIT:
        parcel.status = ParcelStatus.IN_TRANSIT;
        trip.status = TripStatus.IN_PROGRESS;
        break;

      case BookingStatus.DELIVERED:
        parcel.status = ParcelStatus.DELIVERED;
        trip.status = TripStatus.COMPLETED;
        break;

      case BookingStatus.CANCELLED:
        parcel.status = ParcelStatus.PUBLISHED;
        trip.status = TripStatus.PUBLISHED;
        break;

      case BookingStatus.DISPUTED:
        parcel.status = ParcelStatus.DISPUTED;
        trip.status = TripStatus.IN_PROGRESS;
        break;

      default:
        break;
    }

    await parcelsRepository.save(parcel);
    await tripsRepository.save(trip);
  }

  private async notifyBookingCreated(booking: BookingEntity) {
    if (!booking.travelerId) return;

    await this.notificationsService.createForUser({
      userId: booking.travelerId,
      title: 'Nouvelle réservation',
      message:
        'Un expéditeur a réservé votre trajet. Vous pouvez accepter ou refuser la réservation.',
      type: NotificationType.BOOKING,
      data: {
        bookingId: booking.id,
        parcelId: booking.parcelId,
        tripId: booking.tripId,
      },
    });
  }

  private async notifyBookingStatusChanged(
    booking: BookingEntity,
    nextStatus: BookingStatus,
  ) {
    if (nextStatus === BookingStatus.ACCEPTED && booking.senderId) {
      await this.notificationsService.createForUser({
        userId: booking.senderId,
        title: 'Réservation acceptée',
        message:
          'Le voyageur a accepté votre réservation. Vous pouvez maintenant procéder au paiement.',
        type: NotificationType.BOOKING,
        data: {
          bookingId: booking.id,
          parcelId: booking.parcelId,
          tripId: booking.tripId,
          status: nextStatus,
        },
      });
    }

    if (nextStatus === BookingStatus.IN_TRANSIT && booking.senderId) {
      await this.notificationsService.createForUser({
        userId: booking.senderId,
        title: 'Colis en transit',
        message:
          'Votre colis est maintenant en transit vers sa destination.',
        type: NotificationType.BOOKING,
        data: {
          bookingId: booking.id,
          parcelId: booking.parcelId,
          tripId: booking.tripId,
          status: nextStatus,
        },
      });
    }

    if (nextStatus === BookingStatus.DISPUTED) {
      await this.notifyBothBookingActors(booking, {
        title: 'Litige signalé',
        message:
          'Un litige a été signalé sur cette réservation. Une intervention sera nécessaire.',
        type: NotificationType.DISPUTE,
        status: nextStatus,
      });
    }
  }

  private async notifyPickupConfirmed(booking: BookingEntity) {
    if (!booking.senderId) return;

    await this.notificationsService.createForUser({
      userId: booking.senderId,
      title: 'Colis remis au voyageur',
      message:
        'Le code de remise a été validé. Le voyageur a confirmé la récupération du colis.',
      type: NotificationType.BOOKING,
      data: {
        bookingId: booking.id,
        parcelId: booking.parcelId,
        tripId: booking.tripId,
        status: BookingStatus.PICKED_UP,
      },
    });
  }

  private async notifyDeliveryConfirmed(booking: BookingEntity) {
    await this.notifyBothBookingActors(booking, {
      title: 'Livraison confirmée',
      message:
        'Le code de livraison a été validé. La réservation est maintenant marquée comme livrée.',
      type: NotificationType.BOOKING,
      status: BookingStatus.DELIVERED,
    });
  }

  private async notifyBothBookingActors(
    booking: BookingEntity,
    payload: {
      title: string;
      message: string;
      type: NotificationType;
      status: BookingStatus;
    },
  ) {
    const userIds = Array.from(
      new Set([booking.senderId, booking.travelerId].filter(Boolean)),
    ) as string[];

    await Promise.all(
      userIds.map((userId) =>
        this.notificationsService.createForUser({
          userId,
          title: payload.title,
          message: payload.message,
          type: payload.type,
          data: {
            bookingId: booking.id,
            parcelId: booking.parcelId,
            tripId: booking.tripId,
            status: payload.status,
          },
        }),
      ),
    );
  }

  private async sendBookingCreatedEmails(booking: BookingEntity) {
    await this.sendBookingEmailToParticipants(booking, (input) =>
      this.emailsService.sendBookingCreatedEmail(input),
    );
  }

  private async sendBookingAcceptedEmails(booking: BookingEntity) {
    await this.sendBookingEmailToParticipants(booking, (input) =>
      this.emailsService.sendBookingAcceptedEmail(input),
    );
  }

  private async sendBookingPaidEmails(booking: BookingEntity) {
    await this.sendBookingEmailToParticipants(booking, (input) =>
      this.emailsService.sendBookingPaidEmail(input),
    );
  }

  private async sendBookingDeliveredEmails(booking: BookingEntity) {
    await this.sendBookingEmailToParticipants(booking, (input) =>
      this.emailsService.sendBookingDeliveredEmail(input),
    );
  }

  private async sendBookingCancelledEmails(booking: BookingEntity) {
    await this.sendBookingEmailToParticipants(booking, (input) =>
      this.emailsService.sendBookingCancelledEmail(input),
    );
  }

  private async sendBookingStatusEmail(
    booking: BookingEntity,
    nextStatus: BookingStatus,
  ) {
    if (nextStatus === BookingStatus.ACCEPTED) {
      await this.sendBookingAcceptedEmails(booking);
      return;
    }

    if (nextStatus === BookingStatus.DELIVERED) {
      await this.sendBookingDeliveredEmails(booking);
      return;
    }

    if (nextStatus === BookingStatus.CANCELLED) {
      await this.sendBookingCancelledEmails(booking);
    }
  }

  private async sendBookingEmailToParticipants(
    booking: BookingEntity,
    send: (input: {
      to: string;
      toUserId: string;
      userFirstName?: string;
      bookingId: string;
      bookingUrl: string;
      parcelTitle?: string;
      tripRoute?: string;
      amountUsd?: number;
      currency?: string;
      status?: string;
      paymentStatus?: string;
    }) => Promise<unknown>,
  ) {
    try {
      const bookingWithRelations = booking as BookingWithEmailRelations;

      const participants = this.getUniqueEmailParticipants([
        bookingWithRelations.sender,
        bookingWithRelations.traveler,
      ]);

      if (participants.length === 0) {
        return;
      }

      const emailBase = {
        bookingId: booking.id,
        bookingUrl: this.buildBookingUrl(booking.id),
        parcelTitle: this.getBookingParcelTitle(bookingWithRelations),
        tripRoute: this.getBookingTripRoute(bookingWithRelations),
        amountUsd: this.toNumber(booking.priceUsd ?? booking.priceLocal),
        currency: booking.currency ?? BOOKING_CURRENCY,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
      };

      await Promise.all(
        participants.map((participant) =>
          send({
            ...emailBase,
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

  private getUniqueEmailParticipants(participants: Array<BookingEmailActor | undefined>) {
    const unique = new Map<string, Required<Pick<BookingEmailActor, 'id' | 'email'>> & BookingEmailActor>();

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

  private buildBookingUrl(bookingId: string) {
    const baseUrl =
      process.env.PUBLIC_WEB_APP_URL?.trim() ||
      process.env.STRIPE_WEB_APP_URL?.trim() ||
      'http://localhost:3000';

    return `${baseUrl.replace(/\/$/, '')}/bookings?bookingId=${bookingId}`;
  }

  private getBookingParcelTitle(booking: BookingWithEmailRelations) {
    return booking.parcel?.title ?? 'Colis ColiTrip';
  }

  private getBookingTripRoute(booking: BookingWithEmailRelations) {
    const parcel = booking.parcel;
    const trip = booking.trip;

    const departure =
      trip?.departureCity ??
      parcel?.departureCity ??
      trip?.departureCountry ??
      parcel?.departureCountry ??
      'Départ';

    const arrival =
      trip?.arrivalCity ??
      parcel?.arrivalCity ??
      trip?.arrivalCountry ??
      parcel?.arrivalCountry ??
      'Arrivée';

    return `${departure} → ${arrival}`;
  }

  private toNumber(value: unknown) {
    const numberValue = Number(value ?? 0);

    if (!Number.isFinite(numberValue)) {
      return 0;
    }

    return numberValue;
  }

  private generateBookingCode() {
    // Ces codes à 6 chiffres autorisent la remise du colis puis, in fine, la
    // libération du paiement voyageur : ils ne doivent pas être prédictibles.
    // `Math.random` n'est pas cryptographique ; on tire donc le code via
    // `crypto.randomInt` (même format 6 chiffres, borne haute exclusive).
    return String(randomInt(100000, 1000000));
  }
}