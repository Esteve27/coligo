import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { PayoutsService } from './payouts.service';
import {
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';

/**
 * Sécurité et cohérence des payouts voyageur (PHASE 90-A, point 8/10).
 */
describe('PayoutsService.prepareBookingPayout', () => {
  function actor(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function buildService(options: {
    booking?: Record<string, unknown> | null;
    existingPayout?: unknown;
    saveImpl?: (entity: unknown) => Promise<unknown>;
  }) {
    const payoutsRepository = {
      findOne: jest.fn().mockResolvedValue(options.existingPayout ?? null),
      create: jest.fn().mockImplementation((e) => e),
      save:
        options.saveImpl !== undefined
          ? jest.fn().mockImplementation(options.saveImpl)
          : jest.fn().mockImplementation(async (e) => ({ id: 'payout-1', ...e })),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(options.booking ?? null),
    };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };

    const service = new PayoutsService(
      payoutsRepository as never,
      bookingsRepository as never,
      notificationsService as never,
    );

    return { service, payoutsRepository };
  }

  function deliveredPaidBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'booking-1',
      travelerId: 'traveler-1',
      senderId: 'sender-1',
      parcelId: 'parcel-1',
      tripId: 'trip-1',
      status: BookingStatus.DELIVERED,
      paymentStatus: BookingPaymentStatus.PAID,
      travelerPayoutUsd: 11.88,
      ...overrides,
    };
  }

  it('refuse un utilisateur non-admin', async () => {
    const { service, payoutsRepository } = buildService({
      booking: deliveredPaidBooking(),
    });

    await expect(
      service.prepareBookingPayout('booking-1', actor('user-1')),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(payoutsRepository.save).not.toHaveBeenCalled();
  });

  it('refuse un payout avant livraison', async () => {
    const { service } = buildService({
      booking: deliveredPaidBooking({ status: BookingStatus.ACCEPTED }),
    });

    await expect(
      service.prepareBookingPayout('booking-1', actor('admin-1', 'admin')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse un payout lorsque la réservation est en litige', async () => {
    const { service } = buildService({
      booking: deliveredPaidBooking({ status: BookingStatus.DISPUTED }),
    });

    await expect(
      service.prepareBookingPayout('booking-1', actor('admin-1', 'admin')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse un payout après remboursement complet', async () => {
    const { service } = buildService({
      booking: deliveredPaidBooking({
        paymentStatus: BookingPaymentStatus.REFUNDED,
      }),
    });

    await expect(
      service.prepareBookingPayout('booking-1', actor('admin-1', 'admin')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('calcule le montant côté backend depuis la part voyageur du booking', async () => {
    const { service, payoutsRepository } = buildService({
      booking: deliveredPaidBooking({ travelerPayoutUsd: 11.88 }),
    });

    const payout = (await service.prepareBookingPayout(
      'booking-1',
      actor('admin-1', 'admin'),
    )) as { amountUsd: number };

    expect(payoutsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ amountUsd: 11.88 }),
    );
    expect(payout.amountUsd).toBe(11.88);
  });

  it('reflète un remboursement partiel dans le montant payable', async () => {
    // La part voyageur du booking a déjà été réduite par un remboursement
    // partiel (11.88 − 5 = 6.88) : le payout ne doit verser que ce solde.
    const { service, payoutsRepository } = buildService({
      booking: deliveredPaidBooking({ travelerPayoutUsd: 6.88 }),
    });

    await service.prepareBookingPayout('booking-1', actor('admin-1', 'admin'));

    expect(payoutsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ amountUsd: 6.88 }),
    );
  });

  it('refuse un second payout concurrent via la violation d’unicité (23505)', async () => {
    const uniqueViolation = new QueryFailedError(
      'INSERT INTO payout_transactions',
      [],
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );

    const { service } = buildService({
      booking: deliveredPaidBooking(),
      // Le contrôle existingPayout passe (null), mais l'INSERT concurrent échoue.
      existingPayout: null,
      saveImpl: async () => {
        throw uniqueViolation;
      },
    });

    await expect(
      service.prepareBookingPayout('booking-1', actor('admin-1', 'admin')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
