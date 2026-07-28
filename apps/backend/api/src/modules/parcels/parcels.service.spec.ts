import { BadRequestException } from '@nestjs/common';
import { ParcelsService } from './parcels.service';
import {
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import {
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';

/**
 * Régression métier (PHASE 90-A).
 *
 * `ParcelsService.update` ne considérait pas les champs de trajet
 * (departure/arrival country+city) comme du contenu sensible. Un expéditeur
 * pouvait donc modifier l'itinéraire de son colis ALORS QU'une réservation
 * active y était liée, sans déclencher `assertParcelCanBeUpdated`.
 *
 * Ces tests figent la règle : un changement de départ ou d'arrivée est bloqué
 * dès qu'un booking actif existe, mais reste autorisé sans booking actif ; les
 * champs non sensibles conservent leur comportement existant.
 */
describe('ParcelsService.update — trajet et réservation active', () => {
  const SENDER_ID = 'sender-1';

  function buildParcel(): ParcelEntity {
    return {
      id: 'parcel-1',
      senderId: SENDER_ID,
      title: 'Livre',
      category: 'documents',
      description: 'Roman de poche',
      specialInstructions: '',
      weightKg: 1,
      departureCountry: 'France',
      departureCity: 'Paris',
      arrivalCountry: 'USA',
      arrivalCity: 'New York',
      recipientName: 'Bob',
      recipientPhone: '+100000000',
      status: ParcelStatus.BOOKED,
    } as unknown as ParcelEntity;
  }

  function activeBooking() {
    return {
      id: 'booking-1',
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.PAID,
    };
  }

  function buildService(
    parcel: ParcelEntity,
    bookings: Array<Record<string, unknown>>,
  ) {
    const parcelsRepository = {
      findOne: jest.fn().mockResolvedValue(parcel),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };

    const bookingsRepository = {
      find: jest.fn().mockResolvedValue(bookings),
    };

    const accountAccessService = {
      assertCanModifyParcel: jest.fn().mockResolvedValue(undefined),
    };

    const service = new ParcelsService(
      parcelsRepository as never,
      bookingsRepository as never,
      accountAccessService as never,
    );

    return { service, parcelsRepository };
  }

  it('refuse la modification du DÉPART si un booking actif existe', async () => {
    const parcel = buildParcel();
    const { service, parcelsRepository } = buildService(parcel, [
      activeBooking(),
    ]);

    await expect(
      service.update(
        parcel.id,
        { departureCity: 'Lyon', complianceConfirmed: true },
        SENDER_ID,
        'user',
      ),
    ).rejects.toThrow(/réservation active/);

    expect(parcelsRepository.save).not.toHaveBeenCalled();
  });

  it('refuse la modification de l’ARRIVÉE si un booking actif existe', async () => {
    const parcel = buildParcel();
    const { service, parcelsRepository } = buildService(parcel, [
      activeBooking(),
    ]);

    await expect(
      service.update(
        parcel.id,
        { arrivalCountry: 'Canada', complianceConfirmed: true },
        SENDER_ID,
        'user',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(parcelsRepository.save).not.toHaveBeenCalled();
  });

  it('autorise la modification du trajet SANS booking actif', async () => {
    const parcel = buildParcel();
    const { service, parcelsRepository } = buildService(parcel, []);

    const result = (await service.update(
      parcel.id,
      { departureCity: 'Lyon', complianceConfirmed: true },
      SENDER_ID,
      'user',
    )) as ParcelEntity;

    expect(parcelsRepository.save).toHaveBeenCalledTimes(1);
    expect(result.departureCity).toBe('Lyon');
  });

  it('autorise un champ non sensible même avec un booking actif (règle existante)', async () => {
    const parcel = buildParcel();
    const { service, parcelsRepository } = buildService(parcel, [
      activeBooking(),
    ]);

    const result = (await service.update(
      parcel.id,
      { recipientName: 'Alice' },
      SENDER_ID,
      'user',
    )) as ParcelEntity;

    expect(parcelsRepository.save).toHaveBeenCalledTimes(1);
    expect(result.recipientName).toBe('Alice');
  });
});

/**
 * Publication d'un colis (PHASE 90-B, point 2/10).
 *
 * Verrouille les garanties fonctionnelles du parcours « Publier un colis » :
 *  - « Mes colis » ne doit PAS dépendre d'un filtre marketplace (contrairement
 *    aux trajets) : findAll renvoie les colis de TOUS les statuts ;
 *  - le poids doit être strictement positif côté backend.
 */
describe('ParcelsService — parcours de publication', () => {
  const SENDER_ID = 'sender-1';

  function buildService(options: {
    findResult?: unknown[];
    duplicate?: unknown;
  } = {}) {
    const parcelsRepository = {
      find: jest.fn().mockResolvedValue(options.findResult ?? []),
      findOne: jest.fn().mockResolvedValue(options.duplicate ?? null),
      create: jest.fn().mockImplementation((e) => e),
      save: jest.fn().mockImplementation(async (e) => ({ id: 'parcel-new', ...e })),
    };
    const bookingsRepository = { find: jest.fn().mockResolvedValue([]) };
    const accountAccessService = {
      assertCanCreateParcel: jest.fn().mockResolvedValue(undefined),
      assertCanModifyParcel: jest.fn().mockResolvedValue(undefined),
    };
    const service = new ParcelsService(
      parcelsRepository as never,
      bookingsRepository as never,
      accountAccessService as never,
    );
    return { service, parcelsRepository };
  }

  function baseCreateDto(overrides: Record<string, unknown> = {}) {
    return {
      senderId: SENDER_ID,
      title: 'Livre',
      category: 'documents',
      description: 'Roman de poche',
      weightKg: 2,
      declaredValueLocal: 10,
      declaredValueCurrency: 'USD',
      declaredValueUsd: 10,
      paymentCurrency: 'USD',
      exchangeRateFromUsd: 1,
      departureCountry: 'France',
      departureCity: 'Paris',
      arrivalCountry: 'USA',
      arrivalCity: 'New York',
      recipientName: 'Bob',
      recipientPhone: '+100000000',
      complianceConfirmed: true,
      ...overrides,
    } as never;
  }

  it('findAll renvoie les colis de TOUS les statuts (Mes colis complet, sans filtre marketplace)', async () => {
    const parcels = [
      { id: 'p1', senderId: SENDER_ID, status: ParcelStatus.PUBLISHED },
      { id: 'p2', senderId: SENDER_ID, status: ParcelStatus.BOOKED },
      { id: 'p3', senderId: SENDER_ID, status: ParcelStatus.DELIVERED },
      { id: 'p4', senderId: SENDER_ID, status: ParcelStatus.DISPUTED },
    ];
    const { service, parcelsRepository } = buildService({ findResult: parcels });

    const result = (await service.findAll({
      id: SENDER_ID,
      role: 'user',
    } as never)) as Array<{ id: string }>;

    expect(result.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    // Aucun filtre de statut dans la requête (sinon Mes colis perdrait des colis).
    const findArg = parcelsRepository.find.mock.calls[0][0];
    expect(findArg?.where).toBeUndefined();
  });

  it('crée un colis publiable avec un poids strictement positif', async () => {
    const { service, parcelsRepository } = buildService();

    const created = await service.create(baseCreateDto(), SENDER_ID, 'user');

    expect((created as { id: string }).id).toBe('parcel-new');
    expect(parcelsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: ParcelStatus.PUBLISHED, weightKg: 2 }),
    );
  });

  it('refuse un poids nul ou négatif', async () => {
    const { service, parcelsRepository } = buildService();

    await expect(
      service.create(baseCreateDto({ weightKg: 0 }), SENDER_ID, 'user'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(parcelsRepository.save).not.toHaveBeenCalled();
  });
});
