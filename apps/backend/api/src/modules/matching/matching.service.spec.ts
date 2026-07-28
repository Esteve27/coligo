import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MatchingService } from './matching.service';
import { ParcelStatus } from '../../database/entities/parcels.entity';
import { TripStatus } from '../../database/entities/trips.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';

/**
 * Matching colis ↔ trajet (PHASE 90-B, point 3/10).
 *
 * Verrouille les garanties du moteur de suggestion : filtrage par statut/dates,
 * règles dures (capacité, pays, self-transport), exposition publique (le
 * destinataire n'est jamais exposé), et tri par score.
 */
describe('MatchingService', () => {
  function actor(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function futureDate(offsetDays = 5): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function buildService(options: {
    parcel?: unknown;
    trip?: unknown;
    trips?: unknown[];
    parcels?: unknown[];
  }) {
    const matchesRepository = { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn() };
    const tripsRepository = {
      findOne: jest.fn().mockResolvedValue(options.trip ?? null),
      find: jest.fn().mockResolvedValue(options.trips ?? []),
    };
    const parcelsRepository = {
      findOne: jest.fn().mockResolvedValue(options.parcel ?? null),
      find: jest.fn().mockResolvedValue(options.parcels ?? []),
    };
    const service = new MatchingService(
      matchesRepository as never,
      tripsRepository as never,
      parcelsRepository as never,
    );
    return { service, tripsRepository, parcelsRepository };
  }

  const compatibleParcel = {
    id: 'p1',
    senderId: 'sender-1',
    status: ParcelStatus.PUBLISHED,
    title: 'Livre',
    category: 'documents',
    weightKg: 3,
    departureCountry: 'France',
    departureCity: 'Paris',
    arrivalCountry: 'USA',
    arrivalCity: 'New York',
    recipientName: 'SECRET-NAME',
    recipientPhone: 'SECRET-PHONE',
    createdAt: new Date(),
  };

  const ownerTrip = {
    id: 't1',
    travelerId: 'traveler-1',
    status: TripStatus.PUBLISHED,
    departureDate: futureDate(),
    arrivalDate: futureDate(7),
    availableWeightKg: 10,
    pricePerKgUsd: 6.99,
    departureCountry: 'France',
    departureCity: 'Paris',
    arrivalCountry: 'USA',
    arrivalCity: 'New York',
    acceptedCategories: [],
  };

  describe('suggestForTrip', () => {
    it('interroge uniquement les colis PUBLISHED et n’expose jamais le destinataire', async () => {
      const { service, parcelsRepository } = buildService({
        trip: ownerTrip,
        parcels: [compatibleParcel],
      });

      const results = (await service.suggestForTrip(
        't1',
        actor('traveler-1'),
      )) as Array<{ parcel: Record<string, unknown>; score: number }>;

      // Requête scopée aux colis publiables (rule 8).
      expect(parcelsRepository.find).toHaveBeenCalledWith({
        where: { status: ParcelStatus.PUBLISHED },
      });
      // Un résultat, sans aucune donnée destinataire (rule 9).
      expect(results).toHaveLength(1);
      expect(results[0].parcel).not.toHaveProperty('recipientName');
      expect(results[0].parcel).not.toHaveProperty('recipientPhone');
      expect(results[0].score).toBeGreaterThanOrEqual(60);
    });

    it('exclut un colis trop lourd, incompatible ou en self-transport, et trie par score', async () => {
      const tooHeavy = { ...compatibleParcel, id: 'p2', weightKg: 50 };
      const wrongCountry = {
        ...compatibleParcel,
        id: 'p3',
        arrivalCountry: 'Canada',
      };
      const selfParcel = {
        ...compatibleParcel,
        id: 'p4',
        senderId: 'traveler-1', // voyageur = expéditeur → self-transport
      };
      const otherCity = {
        ...compatibleParcel,
        id: 'p5',
        departureCity: 'Lyon',
        arrivalCity: 'Boston',
      };

      const { service } = buildService({
        trip: ownerTrip,
        parcels: [tooHeavy, wrongCountry, selfParcel, otherCity, compatibleParcel],
      });

      const results = (await service.suggestForTrip(
        't1',
        actor('traveler-1'),
      )) as Array<{ parcel: { id: string }; score: number }>;

      const ids = results.map((r) => r.parcel.id);
      expect(ids).toContain('p1');
      expect(ids).toContain('p5');
      expect(ids).not.toContain('p2'); // capacité insuffisante
      expect(ids).not.toContain('p3'); // pays d'arrivée différent
      expect(ids).not.toContain('p4'); // self-transport
      // Tri décroissant : p1 (même villes = 100) avant p5 (villes différentes).
      expect(results[0].parcel.id).toBe('p1');
      for (let i = 1; i < results.length; i += 1) {
        expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
      }
    });

    it('refuse à un non-propriétaire de voir les suggestions du trajet', async () => {
      const { service } = buildService({ trip: ownerTrip });

      await expect(
        service.suggestForTrip('t1', actor('intruder')),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('suggestForParcel', () => {
    it('n’interroge que les trajets PUBLISHED et à venir', async () => {
      const { service, tripsRepository } = buildService({
        parcel: compatibleParcel,
        trips: [ownerTrip],
      });

      await service.suggestForParcel('p1', actor('sender-1'));

      const findArg = tripsRepository.find.mock.calls[0][0];
      expect(findArg.where.status).toBe(TripStatus.PUBLISHED);
      // Filtre de date (FindOperator MoreThanOrEqual) présent → trajets à venir.
      expect(findArg.where.departureDate).toBeDefined();
    });

    it('exclut un trajet en self-transport et trie par score', async () => {
      const selfTrip = { ...ownerTrip, id: 't-self', travelerId: 'sender-1' };
      const otherCityTrip = {
        ...ownerTrip,
        id: 't-other',
        departureCity: 'Lyon',
        arrivalCity: 'Boston',
      };
      const { service } = buildService({
        parcel: compatibleParcel,
        trips: [selfTrip, otherCityTrip, ownerTrip],
      });

      const results = (await service.suggestForParcel(
        'p1',
        actor('sender-1'),
      )) as Array<{ trip: { id: string }; score: number }>;

      const ids = results.map((r) => r.trip.id);
      expect(ids).not.toContain('t-self'); // self-transport
      expect(ids).toContain('t1');
      expect(ids).toContain('t-other');
      expect(results[0].trip.id).toBe('t1'); // meilleur score en tête
    });

    it('refuse à un non-propriétaire de voir les suggestions du colis', async () => {
      const { service } = buildService({ parcel: compatibleParcel });

      await expect(
        service.suggestForParcel('p1', actor('intruder')),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuse les suggestions pour un colis non publié', async () => {
      const bookedParcel = { ...compatibleParcel, status: ParcelStatus.BOOKED };
      const { service } = buildService({ parcel: bookedParcel });

      await expect(
        service.suggestForParcel('p1', actor('sender-1')),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
