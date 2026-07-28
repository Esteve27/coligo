import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DisputesService } from './disputes.service';
import {
  DisputeReason,
  DisputeResolution,
  DisputeStatus,
} from '../../database/entities/disputes.entity';
import { DisputeEntity } from '../../database/entities/disputes.entity';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';

/**
 * Parcours litige (PHASE 90-A point 7 + PHASE 90-B point 9/10).
 *
 * Autorisation, éligibilité, unicité, résolution, et surtout atomicité +
 * concurrence : ouverture et résolution sont sérialisées par un verrou
 * pessimiste (anti-double-litige, anti-double-résolution/remboursement).
 */
describe('DisputesService', () => {
  const SENDER = 'sender-1';
  const TRAVELER = 'traveler-1';

  function actor(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function buildService(overrides: {
    disputeFindOne?: unknown;
    lockedDispute?: unknown;
    bookingFindOne?: unknown;
    lockedBooking?: unknown;
    existingOpenDispute?: unknown;
    managerSave?: (e: unknown) => Promise<unknown>;
  } = {}) {
    const disputesRepository = {
      findOne: jest.fn().mockResolvedValue(overrides.disputeFindOne ?? null),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(overrides.bookingFindOne ?? null),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const paymentsService = {
      refundPaidBookingFromDispute: jest.fn().mockResolvedValue(undefined),
      refundPaidBookingPartiallyFromDispute: jest.fn().mockResolvedValue(undefined),
      releasePaidBookingFromDispute: jest.fn().mockResolvedValue(undefined),
    };
    const accountAccessService = {
      assertCanOpenDispute: jest.fn().mockResolvedValue(undefined),
    };
    const auditLogsService = {
      logDisputeAction: jest.fn().mockResolvedValue(undefined),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendDisputeOpenedEmail: jest.fn().mockResolvedValue(undefined),
      sendDisputeResolvedEmail: jest.fn().mockResolvedValue(undefined),
    };

    // Repository transactionnel du litige (create → getRepository(DisputeEntity)).
    const disputeTxRepo = {
      findOne: jest.fn().mockResolvedValue(overrides.existingOpenDispute ?? null),
      create: jest.fn().mockImplementation((e) => ({ id: 'dispute-new', ...e })),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) => {
        if (entity === BookingEntity) {
          return overrides.lockedBooking ?? overrides.bookingFindOne ?? null;
        }
        if (entity === DisputeEntity) {
          return overrides.lockedDispute ?? overrides.disputeFindOne ?? null;
        }
        return null;
      }),
      getRepository: jest.fn().mockReturnValue(disputeTxRepo),
      save: overrides.managerSave
        ? jest.fn().mockImplementation(overrides.managerSave)
        : jest.fn().mockImplementation(async (e) => e),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };

    const service = new DisputesService(
      disputesRepository as never,
      bookingsRepository as never,
      notificationsService as never,
      paymentsService as never,
      auditLogsService as never,
      emailsService as never,
      accountAccessService as never,
      dataSource as never,
    );

    return {
      service,
      disputesRepository,
      bookingsRepository,
      paymentsService,
      manager,
      disputeTxRepo,
    };
  }

  function eligibleBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'booking-1',
      senderId: SENDER,
      travelerId: TRAVELER,
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.PAID,
      ...overrides,
    };
  }

  const createDto = {
    bookingId: 'booking-1',
    reason: DisputeReason.PARCEL_DAMAGED,
    message: 'Colis abîmé à la livraison.',
  };

  describe('create (ouverture)', () => {
    it('ouvre un litige valide pour l’expéditeur', async () => {
      const { service, manager, disputeTxRepo } = buildService({
        bookingFindOne: eligibleBooking(),
        disputeFindOne: {
          id: 'dispute-new',
          senderId: SENDER,
          travelerId: TRAVELER,
          openedById: SENDER,
          status: DisputeStatus.OPEN,
        },
      });

      const result = await service.create(createDto, actor(SENDER));

      expect(result).toBeDefined();
      expect(disputeTxRepo.save).toHaveBeenCalled(); // litige créé
      expect(manager.save).toHaveBeenCalled(); // booking → DISPUTED (transaction)
    });

    it('ouvre un litige valide pour le voyageur', async () => {
      const { service } = buildService({
        bookingFindOne: eligibleBooking(),
        disputeFindOne: {
          id: 'dispute-new',
          senderId: SENDER,
          travelerId: TRAVELER,
          openedById: TRAVELER,
          status: DisputeStatus.OPEN,
        },
      });

      await expect(
        service.create(createDto, actor(TRAVELER)),
      ).resolves.toBeDefined();
    });

    it('refuse à un tiers non participant d’ouvrir un litige', async () => {
      const { service } = buildService({ bookingFindOne: eligibleBooking() });
      await expect(
        service.create(createDto, actor('outsider')),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejette une réservation inexistante', async () => {
      const { service } = buildService({ bookingFindOne: null });
      await expect(
        service.create(createDto, actor(SENDER)),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuse une réservation non éligible (annulée)', async () => {
      const { service } = buildService({
        bookingFindOne: eligibleBooking({ status: BookingStatus.CANCELLED }),
      });
      await expect(
        service.create(createDto, actor(SENDER)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuse un doublon de litige actif (sous verrou)', async () => {
      const { service } = buildService({
        bookingFindOne: eligibleBooking(),
        existingOpenDispute: { id: 'dispute-existing', status: DisputeStatus.OPEN },
      });
      await expect(
        service.create(createDto, actor(SENDER)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rollback : aucune écriture hors transaction si la sauvegarde échoue', async () => {
      const { service, bookingsRepository } = buildService({
        bookingFindOne: eligibleBooking(),
        managerSave: async () => {
          throw new Error('DB write failed');
        },
      });
      await expect(service.create(createDto, actor(SENDER))).rejects.toThrow(
        'DB write failed',
      );
      // Le booking n'est pas passé DISPUTED via le repository (tout via la transaction).
      expect(bookingsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findOne (consultation)', () => {
    it('refuse à un tiers non participant de consulter un litige', async () => {
      const { service } = buildService({
        disputeFindOne: {
          id: 'dispute-1',
          senderId: SENDER,
          travelerId: TRAVELER,
          openedById: SENDER,
          status: DisputeStatus.OPEN,
        },
      });
      await expect(
        service.findOne('dispute-1', actor('outsider')),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('resolve (résolution)', () => {
    function openDispute(overrides: Record<string, unknown> = {}) {
      return {
        id: 'dispute-1',
        bookingId: 'booking-1',
        senderId: SENDER,
        travelerId: TRAVELER,
        openedById: SENDER,
        status: DisputeStatus.OPEN,
        ...overrides,
      };
    }

    it('refuse la résolution par un non-admin', async () => {
      const { service } = buildService({ disputeFindOne: openDispute() });
      await expect(
        service.resolve(
          'dispute-1',
          { resolution: DisputeResolution.CLOSE_NO_ACTION },
          actor(SENDER),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('résout un litige (remboursement expéditeur) et déclenche le remboursement une seule fois', async () => {
      const dispute = openDispute();
      const { service, paymentsService } = buildService({
        disputeFindOne: dispute,
        lockedDispute: dispute, // même objet : la mutation est visible
        bookingFindOne: eligibleBooking(),
      });

      await service.resolve(
        'dispute-1',
        { resolution: DisputeResolution.REFUND_SENDER },
        actor('admin-1', 'admin'),
      );

      expect(
        paymentsService.refundPaidBookingFromDispute,
      ).toHaveBeenCalledTimes(1);
      expect(dispute.status).toBe(DisputeStatus.RESOLVED);
    });

    it('refuse une seconde résolution d’un litige déjà terminé (sans effet financier)', async () => {
      const { service, paymentsService } = buildService({
        disputeFindOne: openDispute({ status: DisputeStatus.RESOLVED }),
      });
      await expect(
        service.resolve(
          'dispute-1',
          { resolution: DisputeResolution.REFUND_SENDER },
          actor('admin-1', 'admin'),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        paymentsService.refundPaidBookingFromDispute,
      ).not.toHaveBeenCalled();
    });

    it('concurrence : sous verrou le litige est déjà terminé ⇒ refus, aucun remboursement', async () => {
      // Pré-contrôle OK (OPEN), mais sous verrou une résolution concurrente a committé.
      const { service, paymentsService } = buildService({
        disputeFindOne: openDispute({ status: DisputeStatus.OPEN }),
        lockedDispute: openDispute({ status: DisputeStatus.RESOLVED }),
        bookingFindOne: eligibleBooking(),
      });
      await expect(
        service.resolve(
          'dispute-1',
          { resolution: DisputeResolution.REFUND_SENDER },
          actor('admin-1', 'admin'),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        paymentsService.refundPaidBookingFromDispute,
      ).not.toHaveBeenCalled();
    });
  });
});
