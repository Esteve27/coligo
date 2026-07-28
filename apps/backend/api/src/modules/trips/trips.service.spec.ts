import { BadRequestException } from '@nestjs/common';
import { TripsService } from './trips.service';
import { TripEntity, TripStatus } from '../../database/entities/trips.entity';

/**
 * Régression marketplace (PHASE 90-A).
 *
 * `TripsService.findAll` renvoyait TOUS les trajets, y compris annulés,
 * terminés, expirés (date d'arrivée passée) ou sans capacité. Ces tests figent
 * le filtre de visibilité marketplace.
 */
describe('TripsService.findAll — visibilité marketplace', () => {
  function isoDate(offsetDays: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function buildTrip(overrides: Partial<TripEntity>): TripEntity {
    return {
      id: 'trip',
      travelerId: 'traveler-1',
      status: TripStatus.PUBLISHED,
      availableWeightKg: 10,
      departureDate: isoDate(1),
      arrivalDate: isoDate(3),
      ...overrides,
    } as unknown as TripEntity;
  }

  function buildService(trips: TripEntity[]) {
    const tripsRepository = {
      find: jest.fn().mockResolvedValue(trips),
    };

    const service = new TripsService(
      tripsRepository as never,
      {} as never, // bookingsRepository
      {} as never, // accountAccessService
    );

    return { service, tripsRepository };
  }

  it('affiche un trajet futur avec capacité', async () => {
    const trip = buildTrip({ id: 'future', arrivalDate: isoDate(5) });
    const { service } = buildService([trip]);

    const result = (await service.findAll()) as TripEntity[];

    expect(result.map((t) => t.id)).toEqual(['future']);
  });

  it('masque un trajet dont la date d’arrivée est passée (expiré)', async () => {
    const future = buildTrip({ id: 'future', arrivalDate: isoDate(5) });
    const expired = buildTrip({ id: 'expired', arrivalDate: isoDate(-2) });
    const { service } = buildService([future, expired]);

    const result = (await service.findAll()) as TripEntity[];

    expect(result.map((t) => t.id)).toEqual(['future']);
  });

  it('masque un trajet annulé', async () => {
    const future = buildTrip({ id: 'future' });
    const cancelled = buildTrip({
      id: 'cancelled',
      status: TripStatus.CANCELLED,
    });
    const { service } = buildService([future, cancelled]);

    const result = (await service.findAll()) as TripEntity[];

    expect(result.map((t) => t.id)).toEqual(['future']);
  });

  it('masque un trajet terminé', async () => {
    const future = buildTrip({ id: 'future' });
    const completed = buildTrip({
      id: 'completed',
      status: TripStatus.COMPLETED,
    });
    const { service } = buildService([future, completed]);

    const result = (await service.findAll()) as TripEntity[];

    expect(result.map((t) => t.id)).toEqual(['future']);
  });

  it('masque un trajet sans capacité disponible', async () => {
    const future = buildTrip({ id: 'future' });
    const full = buildTrip({ id: 'full', availableWeightKg: 0 });
    const { service } = buildService([future, full]);

    const result = (await service.findAll()) as TripEntity[];

    expect(result.map((t) => t.id)).toEqual(['future']);
  });
});

/**
 * Publication d'un trajet — cohérence des dates (PHASE 90-B, point 1/10).
 *
 * Le backend acceptait un trajet dont la date d'arrivée précédait la date de
 * départ (état incohérent) : le mobile le refusait côté client, mais ni le web
 * ni l'API ne le validaient. Ces tests figent la règle backend.
 */
describe('TripsService — cohérence des dates de trajet', () => {
  function isoDate(offsetDays: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function baseCreateDto(overrides: Record<string, unknown> = {}) {
    return {
      travelerId: 'traveler-1',
      departureCountry: 'France',
      departureCity: 'Paris',
      arrivalCountry: 'USA',
      arrivalCity: 'New York',
      departureDate: isoDate(2),
      arrivalDate: isoDate(4),
      availableWeightKg: 10,
      pricePerKgLocal: 6.99,
      pricePerKgCurrency: 'USD',
      pricePerKgUsd: 6.99,
      grossAmountLocal: 0,
      platformCommissionRate: 0.15,
      platformFeeLocal: 0,
      travelerPayoutLocal: 0,
      grossAmountUsd: 0,
      platformFeeUsd: 0,
      travelerPayoutUsd: 0,
      paymentCurrency: 'USD',
      exchangeRateFromUsd: 1,
      ...overrides,
    } as never;
  }

  function buildService(existingTrip: unknown = null) {
    const tripsRepository = {
      findOne: jest.fn().mockResolvedValue(existingTrip),
      create: jest.fn().mockImplementation((e) => e),
      save: jest.fn().mockImplementation(async (e) => ({ id: 'trip-new', ...e })),
    };
    const accountAccessService = {
      assertCanCreateTrip: jest.fn().mockResolvedValue(undefined),
      assertCanModifyTrip: jest.fn().mockResolvedValue(undefined),
    };

    const service = new TripsService(
      tripsRepository as never,
      {} as never, // bookingsRepository
      accountAccessService as never,
    );

    return { service, tripsRepository };
  }

  it('refuse la création si l’arrivée précède le départ', async () => {
    const { service, tripsRepository } = buildService();

    await expect(
      service.create(
        baseCreateDto({ departureDate: isoDate(5), arrivalDate: isoDate(2) }),
        'traveler-1',
        'user',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tripsRepository.save).not.toHaveBeenCalled();
  });

  it('autorise la création lorsque arrivée = départ (même jour) et arrivée après', async () => {
    const sameDay = buildService();
    const created = await sameDay.service.create(
      baseCreateDto({ departureDate: isoDate(3), arrivalDate: isoDate(3) }),
      'traveler-1',
      'user',
    );
    expect((created as { id: string }).id).toBe('trip-new');

    const after = buildService();
    const created2 = await after.service.create(
      baseCreateDto({ departureDate: isoDate(3), arrivalDate: isoDate(6) }),
      'traveler-1',
      'user',
    );
    expect((created2 as { id: string }).id).toBe('trip-new');
  });

  it('refuse une mise à jour rendant l’arrivée antérieure au départ existant', async () => {
    const existingTrip = {
      id: 'trip-1',
      travelerId: 'traveler-1',
      departureDate: isoDate(5),
      arrivalDate: isoDate(7),
      traveler: undefined,
    };
    const tripsRepository = {
      findOne: jest.fn().mockResolvedValue(existingTrip),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const accountAccessService = {
      assertCanModifyTrip: jest.fn().mockResolvedValue(undefined),
    };
    const service = new TripsService(
      tripsRepository as never,
      { find: jest.fn().mockResolvedValue([]) } as never, // bookingsRepository
      accountAccessService as never,
    );

    await expect(
      service.update(
        'trip-1',
        { arrivalDate: isoDate(2) } as never, // arrivée avant le départ existant
        'traveler-1',
        'user',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tripsRepository.save).not.toHaveBeenCalled();
  });
});

/**
 * « Mes trajets » (PHASE 90-B, point 1/10).
 *
 * findAll (marketplace) masque les trajets réservés/terminés/expirés ; le
 * propriétaire doit malgré tout retrouver TOUS ses trajets via findMine.
 */
describe('TripsService.findMine — vue propriétaire complète', () => {
  it('renvoie tous les trajets du propriétaire sans filtre marketplace', async () => {
    const ownerTrips = [
      { id: 't1', travelerId: 'me', status: TripStatus.PUBLISHED },
      { id: 't2', travelerId: 'me', status: TripStatus.BOOKED, availableWeightKg: 0 },
      { id: 't3', travelerId: 'me', status: TripStatus.COMPLETED },
      { id: 't4', travelerId: 'me', status: TripStatus.CANCELLED },
    ];
    const tripsRepository = {
      find: jest.fn().mockResolvedValue(ownerTrips),
    };
    const service = new TripsService(
      tripsRepository as never,
      {} as never,
      {} as never,
    );

    const result = (await service.findMine('me')) as Array<{ id: string }>;

    // Aucun filtre de statut/capacité/expiration : les 4 trajets remontent.
    expect(result.map((t) => t.id)).toEqual(['t1', 't2', 't3', 't4']);
    // Le scope est bien le propriétaire.
    expect(tripsRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { travelerId: 'me' } }),
    );
  });
});
