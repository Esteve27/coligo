import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BookingsService } from './bookings.service';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import { TripEntity, TripStatus } from '../../database/entities/trips.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';

/**
 * Régression de sécurité (PHASE 90-A).
 *
 * `PATCH /bookings/:id` acceptait un `paymentStatus` arbitraire dans le corps.
 * Avant correctif, le chemin `paymentStatus` de `BookingsService.update` ne
 * déclenchait AUCUN contrôle d'acteur : n'importe quel compte authentifié
 * pouvait marquer n'importe quelle réservation « payée » sans qu'aucun paiement
 * Stripe n'ait eu lieu (fraude : booking payable/livrable → payout voyageur).
 *
 * Ces tests figent la règle : seul un administrateur peut muter le statut de
 * paiement via ce PATCH générique ; les participants et les tiers sont refusés.
 */
describe('BookingsService.update — autorisation du statut de paiement', () => {
  const SENDER_ID = 'sender-1';
  const TRAVELER_ID = 'traveler-1';
  const OUTSIDER_ID = 'outsider-1';

  function buildBooking() {
    return {
      id: 'booking-1',
      senderId: SENDER_ID,
      travelerId: TRAVELER_ID,
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.UNPAID,
      parcelId: 'parcel-1',
      tripId: 'trip-1',
      currency: 'USD',
      priceUsd: 42,
    };
  }

  function buildService(booking: Record<string, unknown>) {
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(booking),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };

    const emailsService = {
      sendBookingPaidEmail: jest.fn().mockResolvedValue(undefined),
      sendBookingCreatedEmail: jest.fn().mockResolvedValue(undefined),
    };

    // `update` mute désormais la réservation dans une transaction verrouillée :
    // le manager renvoie et sauvegarde le MÊME objet booking (mutation partagée).
    const manager = {
      findOne: jest.fn().mockResolvedValue(booking),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };

    const noop = {} as never;

    const service = new BookingsService(
      bookingsRepository as never,
      noop, // matchesRepository
      noop, // tripsRepository
      noop, // parcelsRepository
      noop, // paymentsService
      noop, // notificationsService
      emailsService as never,
      noop, // accountAccessService
      dataSource as never,
    );

    return { service, bookingsRepository, emailsService, manager };
  }

  function actor(
    id: string,
    role: 'user' | 'admin' = 'user',
  ): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  it('refuse à l’expéditeur de marquer sa réservation payée', async () => {
    const booking = buildBooking();
    const { service, bookingsRepository } = buildService(booking);

    await expect(
      service.update(
        booking.id,
        { paymentStatus: BookingPaymentStatus.PAID },
        actor(SENDER_ID),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(bookingsRepository.save).not.toHaveBeenCalled();
    expect(booking.paymentStatus).toBe(BookingPaymentStatus.UNPAID);
  });

  it('refuse au voyageur de marquer la réservation payée', async () => {
    const booking = buildBooking();
    const { service } = buildService(booking);

    await expect(
      service.update(
        booking.id,
        { paymentStatus: BookingPaymentStatus.PAID },
        actor(TRAVELER_ID),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(booking.paymentStatus).toBe(BookingPaymentStatus.UNPAID);
  });

  it('refuse à un tiers non participant toute modification', async () => {
    const booking = buildBooking();
    const { service } = buildService(booking);

    await expect(
      service.update(
        booking.id,
        { paymentStatus: BookingPaymentStatus.PAID },
        actor(OUTSIDER_ID),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('autorise un administrateur à muter le statut de paiement', async () => {
    const booking = buildBooking();
    const { service, manager } = buildService(booking);

    const result = await service.update(
      booking.id,
      { paymentStatus: BookingPaymentStatus.PAID },
      actor('admin-1', 'admin'),
    );

    // La mutation passe par la transaction verrouillée (manager.save).
    expect(manager.save).toHaveBeenCalledTimes(1);
    expect((result as { paymentStatus: BookingPaymentStatus }).paymentStatus).toBe(
      BookingPaymentStatus.PAID,
    );
  });
});

/**
 * Régression marketplace (PHASE 90-A) : une réservation ne doit pas pouvoir
 * être créée sur un trajet expiré (date d'arrivée passée), même via un appel
 * API direct qui contournerait la marketplace.
 */
describe('BookingsService.create — trajet expiré', () => {
  const SENDER_ID = 'sender-1';

  function isoDate(offsetDays: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  it('refuse la réservation directe d’un trajet dont la date d’arrivée est passée', async () => {
    const parcel = {
      id: 'parcel-1',
      senderId: SENDER_ID,
      status: ParcelStatus.PUBLISHED,
      weightKg: 2,
    } as unknown as ParcelEntity;

    const expiredTrip = {
      id: 'trip-1',
      travelerId: 'traveler-1',
      status: TripStatus.PUBLISHED,
      availableWeightKg: 10,
      departureDate: isoDate(-4),
      arrivalDate: isoDate(-2), // arrivée passée → expiré
    } as unknown as TripEntity;

    const manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) => {
        if (entity === ParcelEntity) return parcel;
        if (entity === TripEntity) return expiredTrip;
        return null;
      }),
      save: jest.fn(),
      create: jest.fn(),
    };

    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };

    const noop = {} as never;
    const service = new BookingsService(
      noop, // bookingsRepository
      noop, // matchesRepository
      noop, // tripsRepository
      noop, // parcelsRepository
      noop, // paymentsService
      noop, // notificationsService
      noop, // emailsService
      noop, // accountAccessService
      dataSource as never,
    );

    const user: AuthenticatedUser = {
      id: SENDER_ID,
      email: `${SENDER_ID}@example.com`,
      role: 'user',
      accountStatus: UserAccountStatus.ACTIVE,
    };

    await expect(
      service.create({ parcelId: 'parcel-1', tripId: 'trip-1' }, user),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(manager.save).not.toHaveBeenCalled();
  });
});

/**
 * Capacité des trajets sur le cycle de vie des réservations
 * (PHASE 90-A, point 10/10).
 */
describe('BookingsService — capacité (déduction / restauration)', () => {
  const SENDER_ID = 'sender-1';
  const TRAVELER_ID = 'traveler-1';

  function isoDate(offsetDays: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function actor(id: string): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role: 'user',
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function buildManager(entities: {
    parcel?: unknown;
    trip?: unknown;
    lockedBooking?: unknown;
    existingBooking?: unknown;
    saveImpl?: (e: unknown) => Promise<unknown>;
  }) {
    const findOneCalls: Array<{ entity: unknown; options: any }> = [];

    const manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown, options: any) => {
        findOneCalls.push({ entity, options });
        if (entity === ParcelEntity) return entities.parcel ?? null;
        if (entity === TripEntity) return entities.trip ?? null;
        if (entity === BookingEntity) {
          // create() → findOne(BookingEntity) sans lock (doublon) ;
          // cancel() → findOne(BookingEntity) AVEC lock (réévaluation).
          return options?.lock
            ? entities.lockedBooking ?? null
            : entities.existingBooking ?? null;
        }
        return null;
      }),
      create: jest
        .fn()
        .mockImplementation((_entity: unknown, data: Record<string, unknown>) => ({
          id: 'booking-new',
          ...data,
        })),
      save:
        entities.saveImpl !== undefined
          ? jest.fn().mockImplementation(entities.saveImpl)
          : jest.fn().mockImplementation(async (e) => e),
      getRepository: jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        save: jest.fn(),
      }),
    };

    return { manager, findOneCalls };
  }

  function buildService(
    manager: unknown,
    repos: {
      bookingFindOne?: unknown;
      tripsSave?: jest.Mock;
      bookingsSave?: jest.Mock;
    } = {},
  ) {
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(repos.bookingFindOne ?? null),
      save: repos.bookingsSave ?? jest.fn().mockImplementation(async (e) => e),
    };
    const tripsRepository = {
      findOne: jest.fn(),
      save: repos.tripsSave ?? jest.fn(),
    };
    const accountAccessService = {
      assertCanCreateBooking: jest.fn().mockResolvedValue(undefined),
      assertTravelerCanReceiveBooking: jest.fn().mockResolvedValue(undefined),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendBookingCreatedEmail: jest.fn().mockResolvedValue(undefined),
      sendBookingCancelledEmail: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: unknown) => unknown) => cb(manager)),
    };
    const noop = {} as never;

    const service = new BookingsService(
      bookingsRepository as never,
      noop, // matchesRepository
      tripsRepository as never,
      noop, // parcelsRepository
      noop, // paymentsService
      notificationsService as never,
      emailsService as never,
      accountAccessService as never,
      dataSource as never,
    );

    return { service, bookingsRepository, tripsRepository, dataSource };
  }

  it('retire exactement le poids réservé à la création', async () => {
    const parcel = {
      id: 'parcel-1',
      senderId: SENDER_ID,
      status: ParcelStatus.PUBLISHED,
      weightKg: 3,
      departureCountry: 'France',
      arrivalCountry: 'USA',
    };
    const trip = {
      id: 'trip-1',
      travelerId: TRAVELER_ID,
      status: TripStatus.PUBLISHED,
      availableWeightKg: 10,
      pricePerKgUsd: 6.99,
      arrivalDate: isoDate(5),
      departureCountry: 'France',
      arrivalCountry: 'USA',
    };
    const { manager, findOneCalls } = buildManager({ parcel, trip });
    const { service } = buildService(manager, {
      bookingFindOne: { id: 'booking-new', travelerId: TRAVELER_ID, senderId: SENDER_ID },
    });

    await service.create(
      { parcelId: 'parcel-1', tripId: 'trip-1' },
      actor(SENDER_ID),
    );

    expect(trip.availableWeightKg).toBe(7); // 10 − 3, une seule fois
    // Verrous pessimistes posés sur le trajet ET le colis (anti-surréservation
    // et anti-double-réservation du même colis).
    const tripLock = findOneCalls.find((c) => c.entity === TripEntity);
    expect(tripLock?.options?.lock?.mode).toBe('pessimistic_write');
    const parcelLock = findOneCalls.find((c) => c.entity === ParcelEntity);
    expect(parcelLock?.options?.lock?.mode).toBe('pessimistic_write');
  });

  it('refuse une réservation plus lourde que la capacité disponible', async () => {
    const parcel = {
      id: 'parcel-1',
      senderId: SENDER_ID,
      status: ParcelStatus.PUBLISHED,
      weightKg: 20,
    };
    const trip = {
      id: 'trip-1',
      travelerId: TRAVELER_ID,
      status: TripStatus.PUBLISHED,
      availableWeightKg: 10,
      pricePerKgUsd: 6.99,
      arrivalDate: isoDate(5),
    };
    const { manager } = buildManager({ parcel, trip });
    const { service } = buildService(manager);

    await expect(
      service.create({ parcelId: 'parcel-1', tripId: 'trip-1' }, actor(SENDER_ID)),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(trip.availableWeightKg).toBe(10); // inchangé
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('restaure exactement le poids réservé à l’annulation', async () => {
    const booking = {
      id: 'booking-1',
      senderId: SENDER_ID,
      travelerId: TRAVELER_ID,
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.UNPAID,
      parcelId: 'parcel-1',
      tripId: 'trip-1',
    };
    const parcel = { id: 'parcel-1', weightKg: 3, status: ParcelStatus.BOOKED };
    const trip = {
      id: 'trip-1',
      availableWeightKg: 7,
      status: TripStatus.BOOKED,
    };
    const { manager } = buildManager({
      parcel,
      trip,
      lockedBooking: { ...booking },
    });
    const { service } = buildService(manager, { bookingFindOne: booking });

    await service.cancel('booking-1', actor(SENDER_ID));

    expect(trip.availableWeightKg).toBe(10); // 7 + 3, restauré une fois
  });

  it('restaure la capacité lors d’un refus par le voyageur', async () => {
    const booking = {
      id: 'booking-1',
      senderId: SENDER_ID,
      travelerId: TRAVELER_ID,
      status: BookingStatus.PENDING,
      paymentStatus: BookingPaymentStatus.UNPAID,
      parcelId: 'parcel-1',
      tripId: 'trip-1',
    };
    const parcel = { id: 'parcel-1', weightKg: 4, status: ParcelStatus.BOOKED };
    const trip = { id: 'trip-1', availableWeightKg: 6, status: TripStatus.BOOKED };
    const { manager } = buildManager({
      parcel,
      trip,
      lockedBooking: { ...booking },
    });
    const { service } = buildService(manager, { bookingFindOne: booking });

    // Le voyageur (destinataire de la réservation) refuse : c'est une annulation.
    await service.cancel('booking-1', actor(TRAVELER_ID));

    expect(trip.availableWeightKg).toBe(10);
  });

  it('ne restaure pas une seconde fois si la réservation est déjà annulée sous verrou', async () => {
    const booking = {
      id: 'booking-1',
      senderId: SENDER_ID,
      travelerId: TRAVELER_ID,
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.UNPAID,
      parcelId: 'parcel-1',
      tripId: 'trip-1',
    };
    const trip = { id: 'trip-1', availableWeightKg: 10, status: TripStatus.PUBLISHED };
    // Réévaluation sous verrou : une annulation concurrente a déjà committé.
    const { manager } = buildManager({
      parcel: { id: 'parcel-1', weightKg: 3 },
      trip,
      lockedBooking: { ...booking, status: BookingStatus.CANCELLED },
    });
    const { service } = buildService(manager, { bookingFindOne: booking });

    await service.cancel('booking-1', actor(SENDER_ID));

    expect(trip.availableWeightKg).toBe(10); // pas de double restauration
    // Aucune sauvegarde de trajet : la restauration n'a pas eu lieu.
    const savedTrip = manager.save.mock.calls.find(
      (call) => (call[0] as { id?: string })?.id === 'trip-1',
    );
    expect(savedTrip).toBeUndefined();
  });

  it('effectue un rollback (aucune écriture hors transaction) si la sauvegarde échoue', async () => {
    const booking = {
      id: 'booking-1',
      senderId: SENDER_ID,
      travelerId: TRAVELER_ID,
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.UNPAID,
      parcelId: 'parcel-1',
      tripId: 'trip-1',
    };
    const parcel = { id: 'parcel-1', weightKg: 3, status: ParcelStatus.BOOKED };
    const trip = { id: 'trip-1', availableWeightKg: 7, status: TripStatus.BOOKED };
    const { manager } = buildManager({
      parcel,
      trip,
      lockedBooking: { ...booking },
      saveImpl: async () => {
        throw new Error('DB write failed');
      },
    });
    const tripsSave = jest.fn();
    const bookingsSave = jest.fn();
    const { service } = buildService(manager, {
      bookingFindOne: booking,
      tripsSave,
      bookingsSave,
    });

    await expect(
      service.cancel('booking-1', actor(SENDER_ID)),
    ).rejects.toThrow('DB write failed');

    // Toutes les écritures passent par la transaction : aucune écriture directe
    // via les repositories → un vrai rollback DB annule tout ensemble.
    expect(tripsSave).not.toHaveBeenCalled();
    expect(bookingsSave).not.toHaveBeenCalled();
  });
});

/**
 * Création de réservation — validations métier (PHASE 90-B, point 4/10).
 */
describe('BookingsService.create — validations de réservation', () => {
  const SENDER = 'sender-x';
  const TRAVELER = 'traveler-x';

  function isoDay(offsetDays: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function person(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function make(overrides: {
    parcel?: Record<string, unknown>;
    trip?: Record<string, unknown>;
    existingBooking?: unknown;
    saveImpl?: (e: unknown) => Promise<unknown>;
  } = {}) {
    const parcel = {
      id: 'p',
      senderId: SENDER,
      status: ParcelStatus.PUBLISHED,
      weightKg: 3,
      category: 'documents',
      departureCountry: 'France',
      arrivalCountry: 'USA',
      ...overrides.parcel,
    };
    const trip = {
      id: 't',
      travelerId: TRAVELER,
      status: TripStatus.PUBLISHED,
      availableWeightKg: 10,
      pricePerKgUsd: 6.99,
      arrivalDate: isoDay(5),
      departureCountry: 'France',
      arrivalCountry: 'USA',
      acceptedCategories: [] as string[],
      ...overrides.trip,
    };

    const manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) => {
        if (entity === ParcelEntity) return parcel;
        if (entity === TripEntity) return trip;
        if (entity === BookingEntity) return overrides.existingBooking ?? null;
        return null;
      }),
      create: jest
        .fn()
        .mockImplementation((_e: unknown, data: Record<string, unknown>) => ({
          id: 'b-new',
          ...data,
        })),
      save: overrides.saveImpl
        ? jest.fn().mockImplementation(overrides.saveImpl)
        : jest.fn().mockImplementation(async (e) => e),
      getRepository: jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
        save: jest.fn(),
      }),
    };

    const bookingsRepository = {
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 'b-new', travelerId: TRAVELER, senderId: SENDER }),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const tripsRepository = { save: jest.fn() };
    const accountAccessService = {
      assertCanCreateBooking: jest.fn().mockResolvedValue(undefined),
      assertTravelerCanReceiveBooking: jest.fn().mockResolvedValue(undefined),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendBookingCreatedEmail: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: unknown) => unknown) => cb(manager)),
    };
    const noop = {} as never;

    const service = new BookingsService(
      bookingsRepository as never,
      noop, // matchesRepository
      tripsRepository as never,
      noop, // parcelsRepository
      noop, // paymentsService
      notificationsService as never,
      emailsService as never,
      accountAccessService as never,
      dataSource as never,
    );

    return { service, manager, tripsRepository, bookingsRepository };
  }

  it('crée une réservation valide (colis+trajet compatibles)', async () => {
    const { service } = make();
    const result = await service.create({ parcelId: 'p', tripId: 't' }, person(SENDER));
    expect((result as { id: string }).id).toBe('b-new');
  });

  it('refuse si l’utilisateur n’est pas le propriétaire du colis (ni admin)', async () => {
    const { service } = make();
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person('intruder')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse un colis non publiable', async () => {
    const { service } = make({ parcel: { status: ParcelStatus.BOOKED } });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse le self-transport (voyageur = expéditeur)', async () => {
    const { service } = make({ trip: { travelerId: SENDER } });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse une capacité insuffisante', async () => {
    const { service, manager } = make({ parcel: { weightKg: 50 } });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('refuse un trajet expiré', async () => {
    const { service } = make({ trip: { arrivalDate: isoDay(-2) } });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse une route incompatible (pays d’arrivée différents)', async () => {
    const { service } = make({ trip: { arrivalCountry: 'Canada' } });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse une catégorie non acceptée par le trajet', async () => {
    const { service } = make({
      trip: { acceptedCategories: ['electronics'] },
      parcel: { category: 'documents' },
    });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse un doublon (réservation active déjà existante)', async () => {
    const { service } = make({
      existingBooking: { id: 'dup', status: BookingStatus.ACCEPTED },
    });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('effectue un rollback (aucune écriture hors transaction) si une sauvegarde échoue', async () => {
    const { service, tripsRepository, bookingsRepository } = make({
      saveImpl: async () => {
        throw new Error('DB write failed');
      },
    });
    await expect(
      service.create({ parcelId: 'p', tripId: 't' }, person(SENDER)),
    ).rejects.toThrow('DB write failed');
    expect(tripsRepository.save).not.toHaveBeenCalled();
    expect(bookingsRepository.save).not.toHaveBeenCalled();
  });
});

/**
 * Acceptation / refus d'une réservation (PHASE 90-B, point 6/10).
 *
 * Accept = PATCH /bookings/:id { status: 'accepted' } (voyageur uniquement) ;
 * refus = cancel (voyageur/expéditeur, déjà couvert par le bloc « capacité »).
 * Ces tests figent l'autorisation, les transitions, l'atomicité et la
 * réévaluation sous verrou.
 */
describe('BookingsService.update — acceptation d’une réservation', () => {
  const SENDER = 'sender-a';
  const TRAVELER = 'traveler-a';

  function who(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function pendingBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'bk-1',
      senderId: SENDER,
      travelerId: TRAVELER,
      parcelId: 'p-1',
      tripId: 't-1',
      status: BookingStatus.PENDING,
      paymentStatus: BookingPaymentStatus.UNPAID,
      ...overrides,
    };
  }

  function build(opts: {
    booking?: unknown;
    locked?: unknown;
    managerSave?: (e: unknown) => Promise<unknown>;
  } = {}) {
    const booking = opts.booking ?? pendingBooking();
    const locked = opts.locked ?? booking;
    const parcel = { id: 'p-1', status: ParcelStatus.PUBLISHED };
    const trip = { id: 't-1', status: TripStatus.PUBLISHED };

    const parcelRepo = {
      findOne: jest.fn().mockResolvedValue(parcel),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const tripRepo = {
      findOne: jest.fn().mockResolvedValue(trip),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const manager = {
      findOne: jest.fn().mockResolvedValue(locked),
      save: opts.managerSave
        ? jest.fn().mockImplementation(opts.managerSave)
        : jest.fn().mockImplementation(async (e) => e),
      getRepository: jest
        .fn()
        .mockImplementation((entity: unknown) =>
          entity === ParcelEntity ? parcelRepo : tripRepo,
        ),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(booking),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const accountAccessService = {
      assertTravelerCanAcceptBooking: jest.fn().mockResolvedValue(undefined),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendBookingAcceptedEmail: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };
    const noop = {} as never;

    const service = new BookingsService(
      bookingsRepository as never,
      noop, // matchesRepository
      noop, // tripsRepository
      noop, // parcelsRepository
      noop, // paymentsService
      notificationsService as never,
      emailsService as never,
      accountAccessService as never,
      dataSource as never,
    );

    return { service, manager, parcelRepo, tripRepo, bookingsRepository };
  }

  it('accepte une réservation en attente (voyageur) et synchronise colis/trajet', async () => {
    const booking = pendingBooking();
    const { service, manager, parcelRepo, tripRepo } = build({ booking });

    const result = await service.update(
      'bk-1',
      { status: BookingStatus.ACCEPTED },
      who(TRAVELER),
    );

    expect((result as { status: BookingStatus }).status).toBe(
      BookingStatus.ACCEPTED,
    );
    expect(manager.save).toHaveBeenCalled();
    // Statuts colis/trajet mis à jour DANS la transaction (mêmes repos manager).
    expect(parcelRepo.save).toHaveBeenCalled();
    expect(tripRepo.save).toHaveBeenCalled();
  });

  it('refuse l’acceptation par l’expéditeur (action réservée au voyageur)', async () => {
    const { service } = build();
    await expect(
      service.update('bk-1', { status: BookingStatus.ACCEPTED }, who(SENDER)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse l’acceptation par un tiers non participant', async () => {
    const { service } = build();
    await expect(
      service.update('bk-1', { status: BookingStatus.ACCEPTED }, who('outsider')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejette une réservation inexistante', async () => {
    const { service, bookingsRepository } = build();
    bookingsRepository.findOne.mockResolvedValueOnce(null);
    await expect(
      service.update('missing', { status: BookingStatus.ACCEPTED }, who(TRAVELER)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('double acceptation : idempotente (aucun double effet)', async () => {
    const booking = pendingBooking({ status: BookingStatus.ACCEPTED });
    const { service } = build({ booking });
    const result = await service.update(
      'bk-1',
      { status: BookingStatus.ACCEPTED },
      who(TRAVELER),
    );
    expect((result as { status: BookingStatus }).status).toBe(
      BookingStatus.ACCEPTED,
    );
  });

  it('refuse d’accepter une réservation terminée (livrée)', async () => {
    const booking = pendingBooking({ status: BookingStatus.DELIVERED });
    const { service } = build({ booking });
    await expect(
      service.update('bk-1', { status: BookingStatus.ACCEPTED }, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse d’accepter une réservation annulée', async () => {
    const booking = pendingBooking({ status: BookingStatus.CANCELLED });
    const { service } = build({ booking });
    await expect(
      service.update('bk-1', { status: BookingStatus.ACCEPTED }, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse une transition interdite (PENDING → IN_TRANSIT direct)', async () => {
    const { service } = build();
    await expect(
      service.update('bk-1', { status: BookingStatus.IN_TRANSIT }, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('concurrence : réévalue le statut sous verrou (annulation concurrente ⇒ refus)', async () => {
    // Pré-validation OK (PENDING), mais sous verrou la réservation est annulée.
    const booking = pendingBooking(); // PENDING (pré-validation)
    const locked = pendingBooking({ status: BookingStatus.CANCELLED });
    const { service } = build({ booking, locked });
    await expect(
      service.update('bk-1', { status: BookingStatus.ACCEPTED }, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rollback : aucune écriture hors transaction si la sauvegarde échoue', async () => {
    const booking = pendingBooking();
    const { service, bookingsRepository } = build({
      booking,
      managerSave: async () => {
        throw new Error('DB write failed');
      },
    });
    await expect(
      service.update('bk-1', { status: BookingStatus.ACCEPTED }, who(TRAVELER)),
    ).rejects.toThrow('DB write failed');
    // La sauvegarde du booking passe par la transaction, pas par le repository.
    expect(bookingsRepository.save).not.toHaveBeenCalled();
  });
});

/**
 * Remise du colis — confirmPickup (PHASE 90-B, point 7/10).
 *
 * ACCEPTED + PAID + code de remise → PICKED_UP. Autorisation, transitions,
 * atomicité (transaction + verrou), anti-double-traitement sous verrou.
 */
describe('BookingsService.confirmPickup — remise du colis', () => {
  const SENDER = 'sender-b';
  const TRAVELER = 'traveler-b';
  const CODE = '123456';

  function who(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function acceptedPaidBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'bk-1',
      senderId: SENDER,
      travelerId: TRAVELER,
      parcelId: 'p-1',
      tripId: 't-1',
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.PAID,
      pickupCode: CODE,
      pickupConfirmedAt: undefined,
      ...overrides,
    };
  }

  function build(opts: {
    booking?: Record<string, unknown>;
    locked?: Record<string, unknown>;
    managerSave?: (e: unknown) => Promise<unknown>;
  } = {}) {
    const booking = opts.booking ?? acceptedPaidBooking();
    const locked = opts.locked ?? booking;
    const parcel = { id: 'p-1', status: ParcelStatus.BOOKED };
    const trip = { id: 't-1', status: TripStatus.BOOKED };

    const parcelRepo = {
      findOne: jest.fn().mockResolvedValue(parcel),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const tripRepo = {
      findOne: jest.fn().mockResolvedValue(trip),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const manager = {
      findOne: jest.fn().mockResolvedValue(locked),
      save: opts.managerSave
        ? jest.fn().mockImplementation(opts.managerSave)
        : jest.fn().mockImplementation(async (e) => e),
      getRepository: jest
        .fn()
        .mockImplementation((entity: unknown) =>
          entity === ParcelEntity ? parcelRepo : tripRepo,
        ),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(booking),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const accountAccessService = {
      assertTravelerCanConfirmDeliveryStep: jest
        .fn()
        .mockResolvedValue(undefined),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };
    const noop = {} as never;

    const service = new BookingsService(
      bookingsRepository as never,
      noop, // matchesRepository
      noop, // tripsRepository
      noop, // parcelsRepository
      noop, // paymentsService
      notificationsService as never,
      noop, // emailsService
      accountAccessService as never,
      dataSource as never,
    );

    return { service, manager, parcelRepo, tripRepo, bookingsRepository };
  }

  it('confirme la remise (voyageur, ACCEPTED + PAID + bon code) et synchronise colis/trajet', async () => {
    const booking = acceptedPaidBooking();
    const { service, manager, parcelRepo, tripRepo } = build({ booking });

    const result = await service.confirmPickup('bk-1', CODE, who(TRAVELER));

    expect((result as { status: BookingStatus }).status).toBe(
      BookingStatus.PICKED_UP,
    );
    expect(manager.save).toHaveBeenCalled();
    expect(parcelRepo.save).toHaveBeenCalled();
    expect(tripRepo.save).toHaveBeenCalled();
  });

  it('refuse la confirmation par l’expéditeur (réservée au voyageur)', async () => {
    const { service } = build();
    await expect(
      service.confirmPickup('bk-1', CODE, who(SENDER)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse la confirmation par un tiers non participant', async () => {
    const { service } = build();
    await expect(
      service.confirmPickup('bk-1', CODE, who('outsider')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejette une réservation inexistante', async () => {
    const { service, bookingsRepository } = build();
    bookingsRepository.findOne.mockResolvedValueOnce(null);
    await expect(
      service.confirmPickup('missing', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuse la remise d’une réservation non acceptée (pending)', async () => {
    const booking = acceptedPaidBooking({ status: BookingStatus.PENDING });
    const { service } = build({ booking });
    await expect(
      service.confirmPickup('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse la remise si le paiement n’est pas validé', async () => {
    const booking = acceptedPaidBooking({
      paymentStatus: BookingPaymentStatus.UNPAID,
    });
    const { service } = build({ booking });
    await expect(
      service.confirmPickup('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse une seconde remise (déjà confirmée)', async () => {
    const booking = acceptedPaidBooking({ pickupConfirmedAt: new Date() });
    const { service } = build({ booking });
    await expect(
      service.confirmPickup('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse un code de remise invalide', async () => {
    const { service, manager } = build();
    await expect(
      service.confirmPickup('bk-1', '000000', who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('anti-double-traitement : réévaluation sous verrou (déjà remise concurremment)', async () => {
    const booking = acceptedPaidBooking(); // pré-validation OK
    const locked = acceptedPaidBooking({ pickupConfirmedAt: new Date() });
    const { service } = build({ booking, locked });
    await expect(
      service.confirmPickup('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rollback : aucune écriture hors transaction si la sauvegarde échoue', async () => {
    const { service, bookingsRepository } = build({
      managerSave: async () => {
        throw new Error('DB write failed');
      },
    });
    await expect(
      service.confirmPickup('bk-1', CODE, who(TRAVELER)),
    ).rejects.toThrow('DB write failed');
    expect(bookingsRepository.save).not.toHaveBeenCalled();
  });
});

/**
 * Livraison du colis — confirmDelivery (PHASE 90-B, point 8/10).
 *
 * IN_TRANSIT + PAID + code de livraison → DELIVERED. Autorisation, transitions,
 * atomicité (transaction + verrou), anti-double-traitement, et surtout : la
 * livraison NE déclenche PAS de payout (elle le prépare seulement).
 */
describe('BookingsService.confirmDelivery — livraison du colis', () => {
  const SENDER = 'sender-c';
  const TRAVELER = 'traveler-c';
  const CODE = '654321';

  function who(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function inTransitBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'bk-1',
      senderId: SENDER,
      travelerId: TRAVELER,
      parcelId: 'p-1',
      tripId: 't-1',
      status: BookingStatus.IN_TRANSIT,
      paymentStatus: BookingPaymentStatus.PAID,
      deliveryCode: CODE,
      deliveryConfirmedAt: undefined,
      ...overrides,
    };
  }

  function build(opts: {
    booking?: Record<string, unknown>;
    locked?: Record<string, unknown>;
    managerSave?: (e: unknown) => Promise<unknown>;
  } = {}) {
    const booking = opts.booking ?? inTransitBooking();
    const locked = opts.locked ?? booking;
    const parcel = { id: 'p-1', status: ParcelStatus.IN_TRANSIT };
    const trip = { id: 't-1', status: TripStatus.IN_PROGRESS };

    const parcelRepo = {
      findOne: jest.fn().mockResolvedValue(parcel),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const tripRepo = {
      findOne: jest.fn().mockResolvedValue(trip),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const manager = {
      findOne: jest.fn().mockResolvedValue(locked),
      save: opts.managerSave
        ? jest.fn().mockImplementation(opts.managerSave)
        : jest.fn().mockImplementation(async (e) => e),
      getRepository: jest
        .fn()
        .mockImplementation((entity: unknown) =>
          entity === ParcelEntity ? parcelRepo : tripRepo,
        ),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(booking),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const accountAccessService = {
      assertTravelerCanConfirmDeliveryStep: jest
        .fn()
        .mockResolvedValue(undefined),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendBookingDeliveredEmail: jest.fn().mockResolvedValue(undefined),
    };
    // Vérifie que la livraison ne déclenche AUCUN payout / release (rule 19).
    const paymentsService = {
      releasePaidBooking: jest.fn(),
      releasePaidBookingByBookingId: jest.fn(),
      refundPaidBooking: jest.fn(),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };
    const noop = {} as never;

    const service = new BookingsService(
      bookingsRepository as never,
      noop, // matchesRepository
      noop, // tripsRepository
      noop, // parcelsRepository
      paymentsService as never,
      notificationsService as never,
      emailsService as never,
      accountAccessService as never,
      dataSource as never,
    );

    return {
      service,
      manager,
      parcelRepo,
      tripRepo,
      bookingsRepository,
      paymentsService,
    };
  }

  it('confirme la livraison (voyageur, IN_TRANSIT + PAID + bon code) et synchronise colis/trajet', async () => {
    const booking = inTransitBooking();
    const { service, manager, parcelRepo, tripRepo, paymentsService } = build({
      booking,
    });

    const result = await service.confirmDelivery('bk-1', CODE, who(TRAVELER));

    expect((result as { status: BookingStatus }).status).toBe(
      BookingStatus.DELIVERED,
    );
    expect(manager.save).toHaveBeenCalled();
    expect(parcelRepo.save).toHaveBeenCalled();
    expect(tripRepo.save).toHaveBeenCalled();
    // Rule 19 : aucun payout / release n'est déclenché par la livraison.
    expect(paymentsService.releasePaidBooking).not.toHaveBeenCalled();
    expect(
      paymentsService.releasePaidBookingByBookingId,
    ).not.toHaveBeenCalled();
  });

  it('refuse la confirmation par l’expéditeur (réservée au voyageur)', async () => {
    const { service } = build();
    await expect(
      service.confirmDelivery('bk-1', CODE, who(SENDER)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse la confirmation par un tiers non participant', async () => {
    const { service } = build();
    await expect(
      service.confirmDelivery('bk-1', CODE, who('outsider')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejette une réservation inexistante', async () => {
    const { service, bookingsRepository } = build();
    bookingsRepository.findOne.mockResolvedValueOnce(null);
    await expect(
      service.confirmDelivery('missing', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuse la livraison d’une réservation non en transit (encore remise)', async () => {
    const booking = inTransitBooking({ status: BookingStatus.PICKED_UP });
    const { service } = build({ booking });
    await expect(
      service.confirmDelivery('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse la livraison si le paiement n’est pas validé', async () => {
    const booking = inTransitBooking({
      paymentStatus: BookingPaymentStatus.UNPAID,
    });
    const { service } = build({ booking });
    await expect(
      service.confirmDelivery('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse une seconde livraison (déjà confirmée)', async () => {
    const booking = inTransitBooking({ deliveryConfirmedAt: new Date() });
    const { service } = build({ booking });
    await expect(
      service.confirmDelivery('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse un code de livraison invalide', async () => {
    const { service, manager } = build();
    await expect(
      service.confirmDelivery('bk-1', '000000', who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('anti-double-traitement : réévaluation sous verrou (déjà livrée concurremment)', async () => {
    const booking = inTransitBooking(); // pré-validation OK
    const locked = inTransitBooking({ deliveryConfirmedAt: new Date() });
    const { service } = build({ booking, locked });
    await expect(
      service.confirmDelivery('bk-1', CODE, who(TRAVELER)),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rollback : aucune écriture hors transaction si la sauvegarde échoue', async () => {
    const { service, bookingsRepository } = build({
      managerSave: async () => {
        throw new Error('DB write failed');
      },
    });
    await expect(
      service.confirmDelivery('bk-1', CODE, who(TRAVELER)),
    ).rejects.toThrow('DB write failed');
    expect(bookingsRepository.save).not.toHaveBeenCalled();
  });
});
