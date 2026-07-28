import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { PaymentsService } from './payments.service';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import {
  PaymentStatus,
  PaymentTransactionEntity,
} from '../../database/entities/payment-transactions.entity';
import {
  PayoutStatus,
  PayoutTransactionEntity,
} from '../../database/entities/payout-transactions.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';

/**
 * Flux remboursement / payout (PHASE 90-A, point 7/10).
 *
 * Couvre : double remboursement refusé (idempotent), plafonnement au montant
 * payé (partiel > restant refusé + remboursement complet tenant compte des
 * partiels), remboursement partiel valide, et payout bloqué si litige ouvert.
 */
describe('PaymentsService — remboursements et payout', () => {
  const admin: AuthenticatedUser = {
    id: 'admin-1',
    email: 'admin@example.com',
    role: 'admin',
    accountStatus: UserAccountStatus.ACTIVE,
  };

  function buildService(
    payment?: Record<string, unknown>,
    opts: {
      lockedBooking?: unknown;
      lockedPayment?: unknown;
      existingPayout?: unknown;
      releasedPaymentUnderLock?: unknown;
      payoutSave?: (e: unknown) => Promise<unknown>;
      managerSave?: (e: unknown) => Promise<unknown>;
    } = {},
  ) {
    const stripeRefundCreate = jest
      .fn()
      .mockResolvedValue({ id: 're_1', status: 'succeeded' });

    const paymentsRepository = {
      findOne: jest.fn().mockResolvedValue(payment ?? null),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const payoutsRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockImplementation(async (e) => e),
      create: jest.fn().mockImplementation((e) => e),
    };
    const usersRepository = { findBy: jest.fn().mockResolvedValue([]) };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendPaymentRefundedEmail: jest.fn().mockResolvedValue(undefined),
      sendPaymentPartiallyRefundedEmail: jest.fn().mockResolvedValue(undefined),
      sendPaymentReleasedEmail: jest.fn().mockResolvedValue(undefined),
    };
    const auditLogsService = {
      logPaymentAction: jest.fn().mockResolvedValue(undefined),
    };
    const accountAccessService = {
      assertTravelerCanReceivePayment: jest.fn().mockResolvedValue(undefined),
    };

    // Manager transactionnel de la libération atomique (runAtomicRelease).
    const payoutTxRepo = {
      findOne: jest.fn().mockResolvedValue(opts.existingPayout ?? null),
      create: jest.fn().mockImplementation((e) => ({ id: 'payout-new', ...e })),
      save: opts.payoutSave
        ? jest.fn().mockImplementation(opts.payoutSave)
        : jest.fn().mockImplementation(async (e) => e),
    };
    const paymentTxRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(opts.releasedPaymentUnderLock ?? null),
    };
    const managerSave = opts.managerSave
      ? jest.fn().mockImplementation(opts.managerSave)
      : jest.fn().mockImplementation(async (e) => e);
    const manager = {
      findOne: jest.fn().mockImplementation(async (entity: unknown) => {
        if (entity === BookingEntity) return opts.lockedBooking ?? null;
        if (entity === PaymentTransactionEntity) {
          return opts.lockedPayment ?? null;
        }
        return null;
      }),
      getRepository: jest
        .fn()
        .mockImplementation((entity: unknown) =>
          entity === PayoutTransactionEntity ? payoutTxRepo : paymentTxRepo,
        ),
      save: managerSave,
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: typeof manager) => unknown) =>
          cb(manager),
        ),
    };
    const noop = {} as never;

    // Le constructeur exige une clé Stripe de test et instancie le SDK ; on la
    // fournit puis on remplace l'instance Stripe par un mock (aucun appel réel).
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_for_unit_tests';

    const service = new PaymentsService(
      paymentsRepository as never,
      bookingsRepository as never,
      noop, // tripsRepository
      noop, // parcelsRepository
      usersRepository as never,
      payoutsRepository as never,
      notificationsService as never,
      emailsService as never,
      auditLogsService as never,
      accountAccessService as never,
      dataSource as never,
    );

    (service as unknown as { stripe: unknown }).stripe = {
      refunds: { create: stripeRefundCreate },
    };

    return {
      service,
      stripeRefundCreate,
      paymentsRepository,
      bookingsRepository,
      payoutsRepository,
      manager,
      payoutTxRepo,
      managerSave,
      dataSource,
    };
  }

  it('est idempotent : un booking déjà remboursé ne relance aucun remboursement Stripe', async () => {
    const refundedPayment = {
      id: 'pay-1',
      status: PaymentStatus.REFUNDED,
      amountUsd: 18.97,
    };
    const { service, stripeRefundCreate } = buildService(refundedPayment);

    const booking = {
      id: 'booking-1',
      paymentStatus: BookingPaymentStatus.REFUNDED,
      senderId: 'sender-1',
      travelerId: 'traveler-1',
    } as never;

    const result = (await service.refundPaidBookingFromDispute(
      booking,
      admin,
    )) as { alreadyRefunded?: boolean };

    expect(result.alreadyRefunded).toBe(true);
    expect(stripeRefundCreate).not.toHaveBeenCalled();
  });

  it('refuse un remboursement partiel supérieur au montant payé', async () => {
    const payment = {
      id: 'pay-1',
      status: PaymentStatus.PAID,
      amountUsd: 18.97,
      travelerPayoutUsd: 11.88,
      providerPaymentIntentId: 'pi_1',
      metadata: {},
    };
    const { service, stripeRefundCreate } = buildService(payment);

    const booking = {
      id: 'booking-1',
      paymentStatus: BookingPaymentStatus.PAID,
      senderId: 'sender-1',
      travelerId: 'traveler-1',
      travelerPayoutUsd: 11.88,
    } as never;

    await expect(
      service.refundPaidBookingPartiallyFromDispute(booking, admin, 25),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(stripeRefundCreate).not.toHaveBeenCalled();
  });

  it('applique un remboursement partiel valide et réduit la part voyageur', async () => {
    const payment = {
      id: 'pay-1',
      status: PaymentStatus.PAID,
      amountUsd: 18.97,
      travelerPayoutUsd: 11.88,
      providerPaymentIntentId: 'pi_1',
      metadata: {},
    };
    const { service, stripeRefundCreate } = buildService(payment);

    const booking = {
      id: 'booking-1',
      paymentStatus: BookingPaymentStatus.PAID,
      senderId: 'sender-1',
      travelerId: 'traveler-1',
      travelerPayoutUsd: 11.88,
    } as Record<string, unknown>;

    const result = (await service.refundPaidBookingPartiallyFromDispute(
      booking as never,
      admin,
      5,
    )) as { partiallyRefunded?: boolean; payment: { travelerPayoutUsd: number } };

    expect(result.partiallyRefunded).toBe(true);
    expect(stripeRefundCreate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 500 }),
    );
    expect(result.payment.travelerPayoutUsd).toBe(6.88);
    expect(booking.travelerPayoutUsd).toBe(6.88);
  });

  it('un remboursement complet tient compte des partiels déjà effectués (jamais > payé)', async () => {
    const payment = {
      id: 'pay-1',
      status: PaymentStatus.PAID,
      amountUsd: 18.97,
      travelerPayoutUsd: 6.88,
      providerPaymentIntentId: 'pi_1',
      metadata: { partialRefunds: [{ amountUsd: 5 }] },
    };
    const { service, stripeRefundCreate } = buildService(payment);

    const booking = {
      id: 'booking-1',
      paymentStatus: BookingPaymentStatus.PAID,
      status: BookingStatus.DISPUTED,
      senderId: 'sender-1',
      travelerId: 'traveler-1',
      // Confirmée pour éviter la restauration de capacité (hors périmètre du test).
      pickupConfirmedAt: new Date(),
    } as never;

    await service.refundPaidBookingFromDispute(booking, admin);

    // 18.97 payé − 5 déjà remboursé = 13.97 → 1397 cents, jamais le montant plein.
    expect(stripeRefundCreate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1397 }),
    );
  });

  it('bloque la libération du payout lorsque le litige a mis la réservation en DISPUTED', async () => {
    const { service } = buildService();

    const booking = {
      id: 'booking-1',
      status: BookingStatus.DISPUTED,
      paymentStatus: BookingPaymentStatus.PAID,
      travelerId: 'traveler-1',
    } as never;

    await expect(
      service.releasePaidBooking(booking, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('une seconde release d’un booking déjà libéré est idempotente (aucun nouveau payout)', async () => {
    const releasedPayment = {
      id: 'pay-1',
      status: PaymentStatus.RELEASED,
      travelerPayoutUsd: 11.88,
    };
    const { service, dataSource } = buildService(releasedPayment);

    const booking = {
      id: 'booking-1',
      status: BookingStatus.DELIVERED,
      paymentStatus: BookingPaymentStatus.RELEASED,
      travelerId: 'traveler-1',
      travelerPayoutUsd: 11.88,
    } as never;

    const result = (await service.releasePaidBooking(booking, admin)) as {
      alreadyReleased?: boolean;
    };

    expect(result.alreadyReleased).toBe(true);
    // Pré-contrôle idempotent : la transaction n'est même pas ouverte.
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  // --- PHASE 90-B / 90-B.1 : clôture & payout ATOMIQUE ---

  function deliveredPaidBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'booking-1',
      status: BookingStatus.DELIVERED,
      paymentStatus: BookingPaymentStatus.PAID,
      senderId: 'sender-1',
      travelerId: 'traveler-1',
      parcelId: 'parcel-1',
      tripId: 'trip-1',
      travelerPayoutUsd: 11.88,
      ...overrides,
    } as never;
  }

  function paidPayment(overrides: Record<string, unknown> = {}) {
    return {
      id: 'pay-1',
      status: PaymentStatus.PAID,
      amountUsd: 18.97,
      travelerPayoutUsd: 11.88,
      payerId: 'sender-1',
      travelerId: 'traveler-1',
      metadata: {},
      ...overrides,
    };
  }

  function unique23505() {
    return new QueryFailedError(
      'INSERT INTO payout_transactions',
      [],
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
  }

  function nonAdmin(): AuthenticatedUser {
    return {
      id: 'user-1',
      email: 'user@example.com',
      role: 'user',
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  it('1. libération normale : payout créé + payment/booking RELEASED, tout dans la transaction', async () => {
    const lockedBooking = deliveredPaidBooking();
    const { service, payoutTxRepo, managerSave, dataSource } = buildService(
      paidPayment(),
      { lockedBooking, lockedPayment: paidPayment() },
    );
    const booking = deliveredPaidBooking();

    const result = (await service.releasePaidBooking(booking, admin)) as {
      released: boolean;
    };

    expect(result.released).toBe(true);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(payoutTxRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ amountUsd: 11.88, bookingId: 'booking-1' }),
    );
    expect(payoutTxRepo.save).toHaveBeenCalledTimes(1);
    // payment + booking sauvés DANS la transaction (manager), pas via les repos.
    expect(managerSave).toHaveBeenCalledTimes(2);
    expect(
      (lockedBooking as { paymentStatus: BookingPaymentStatus }).paymentStatus,
    ).toBe(BookingPaymentStatus.RELEASED);
    expect((booking as { paymentStatus: BookingPaymentStatus }).paymentStatus).toBe(
      BookingPaymentStatus.RELEASED,
    );
  });

  it('2. échec à la création du payout : rollback, aucun statut modifié', async () => {
    const lockedBooking = deliveredPaidBooking();
    const lockedPayment = paidPayment();
    const { service, managerSave } = buildService(paidPayment(), {
      lockedBooking,
      lockedPayment,
      payoutSave: async () => {
        throw new Error('payout insert failed');
      },
    });
    const booking = deliveredPaidBooking();

    await expect(service.releasePaidBooking(booking, admin)).rejects.toThrow(
      'payout insert failed',
    );

    // Rien n'est basculé : ni la réservation, ni le paiement, ni via manager.save.
    expect((booking as { paymentStatus: BookingPaymentStatus }).paymentStatus).toBe(
      BookingPaymentStatus.PAID,
    );
    expect(
      (lockedBooking as { paymentStatus: BookingPaymentStatus }).paymentStatus,
    ).toBe(BookingPaymentStatus.PAID);
    expect(lockedPayment.status).toBe(PaymentStatus.PAID);
    expect(managerSave).not.toHaveBeenCalled();
  });

  it('3. échec avant save du payment (après payout) : rollback complet, aucun statut persistant', async () => {
    const lockedBooking = deliveredPaidBooking();
    const lockedPayment = paidPayment();
    // manager.save échoue dès le 1er appel (le paiement).
    const { service } = buildService(paidPayment(), {
      lockedBooking,
      lockedPayment,
      managerSave: async () => {
        throw new Error('payment save failed');
      },
    });
    const booking = deliveredPaidBooking();

    await expect(service.releasePaidBooking(booking, admin)).rejects.toThrow(
      'payment save failed',
    );
    expect((booking as { paymentStatus: BookingPaymentStatus }).paymentStatus).toBe(
      BookingPaymentStatus.PAID,
    );
  });

  it('4. échec au save du booking (après save payment) : rollback complet', async () => {
    const lockedBooking = deliveredPaidBooking();
    const lockedPayment = paidPayment();
    let call = 0;
    const { service } = buildService(paidPayment(), {
      lockedBooking,
      lockedPayment,
      managerSave: async (e) => {
        call += 1;
        if (call >= 2) throw new Error('booking save failed'); // 2e save = booking
        return e;
      },
    });
    const booking = deliveredPaidBooking();

    await expect(service.releasePaidBooking(booking, admin)).rejects.toThrow(
      'booking save failed',
    );
    // La transaction rejette → l'appelant ne voit pas RELEASED.
    expect((booking as { paymentStatus: BookingPaymentStatus }).paymentStatus).toBe(
      BookingPaymentStatus.PAID,
    );
  });

  it('5. double appel séquentiel : le 2e est idempotent (déjà RELEASED, pas de transaction)', async () => {
    const { service, dataSource } = buildService({
      id: 'pay-1',
      status: PaymentStatus.RELEASED,
      travelerPayoutUsd: 11.88,
    });
    const booking = deliveredPaidBooking({
      paymentStatus: BookingPaymentStatus.RELEASED,
    });

    const result = (await service.releasePaidBooking(booking, admin)) as {
      alreadyReleased?: boolean;
    };

    expect(result.alreadyReleased).toBe(true);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('6. deux appels concurrents : 23505 sous verrou ⇒ rollback + réponse idempotente (un seul payout)', async () => {
    const existingPayout = { id: 'payout-existing', bookingId: 'booking-1' };
    const { service, payoutsRepository, payoutTxRepo } = buildService(
      paidPayment(),
      {
        lockedBooking: deliveredPaidBooking(),
        lockedPayment: paidPayment(),
        payoutSave: async () => {
          throw unique23505();
        },
      },
    );
    // Après le 23505, la relecture (hors transaction) renvoie le payout gagnant.
    payoutsRepository.findOne.mockResolvedValue(existingPayout);

    const result = (await service.releasePaidBooking(
      deliveredPaidBooking(),
      admin,
    )) as { alreadyReleased?: boolean; payout?: { id: string } };

    expect(result.alreadyReleased).toBe(true);
    expect(result.payout).toEqual(existingPayout);
    expect(payoutTxRepo.save).toHaveBeenCalledTimes(1); // une seule tentative
  });

  it('7. payout déjà existant (statuts cohérents) : idempotent, aucun doublon', async () => {
    // paymentStatus déjà RELEASED ⇒ pré-contrôle idempotent (règle métier existante).
    const { service, payoutTxRepo } = buildService({
      id: 'pay-1',
      status: PaymentStatus.RELEASED,
    });
    const result = (await service.releasePaidBooking(
      deliveredPaidBooking({ paymentStatus: BookingPaymentStatus.RELEASED }),
      admin,
    )) as { alreadyReleased?: boolean };

    expect(result.alreadyReleased).toBe(true);
    expect(payoutTxRepo.save).not.toHaveBeenCalled();
  });

  it('8. payout existant mais booking pas RELEASED : la règle métier existante refuse (pas de doublon)', async () => {
    // État possible via prepareBookingPayout : un payout PAYABLE existe alors que
    // le booking reste PAID. La release refuse (règle métier conservée).
    const { service, payoutTxRepo } = buildService(paidPayment(), {
      lockedBooking: deliveredPaidBooking(),
      lockedPayment: paidPayment(),
      existingPayout: { id: 'payout-existing', status: PayoutStatus.PAYABLE },
    });

    await expect(
      service.releasePaidBooking(deliveredPaidBooking(), admin),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(payoutTxRepo.save).not.toHaveBeenCalled();
  });

  it('9. releasePaidBookingFromDispute : même atomicité (payout + statuts dans la transaction)', async () => {
    const lockedBooking = deliveredPaidBooking();
    const { service, payoutTxRepo, managerSave } = buildService(paidPayment(), {
      lockedBooking,
      lockedPayment: paidPayment(),
    });

    const result = (await service.releasePaidBookingFromDispute(
      deliveredPaidBooking(),
      admin,
    )) as { released: boolean };

    expect(result.released).toBe(true);
    expect(payoutTxRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        bookingId: 'booking-1',
        metadata: expect.objectContaining({ source: 'dispute_release' }),
      }),
    );
    expect(payoutTxRepo.save).toHaveBeenCalledTimes(1);
    expect(managerSave).toHaveBeenCalledTimes(2);
    expect(
      (lockedBooking as { paymentStatus: BookingPaymentStatus }).paymentStatus,
    ).toBe(BookingPaymentStatus.RELEASED);
  });

  it('10. inéligible sous verrou (devenu REFUNDED pendant l’attente) : refus, aucune écriture', async () => {
    // Pré-contrôle OK (PAID), mais sous verrou la réservation est REFUNDED.
    const { service, payoutTxRepo, managerSave } = buildService(paidPayment(), {
      lockedBooking: deliveredPaidBooking({
        paymentStatus: BookingPaymentStatus.REFUNDED,
      }),
      lockedPayment: paidPayment(),
    });

    await expect(
      service.releasePaidBooking(deliveredPaidBooking(), admin),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(payoutTxRepo.save).not.toHaveBeenCalled();
    expect(managerSave).not.toHaveBeenCalled();
  });

  it('refuse la libération à un non-admin', async () => {
    const { service } = buildService();
    await expect(
      service.releasePaidBooking(deliveredPaidBooking(), nonAdmin()),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse la libération d’une réservation non livrée', async () => {
    const { service } = buildService();
    await expect(
      service.releasePaidBooking(
        deliveredPaidBooking({ status: BookingStatus.ACCEPTED }),
        admin,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuse la libération si le paiement n’est pas PAID', async () => {
    const { service } = buildService();
    await expect(
      service.releasePaidBooking(
        deliveredPaidBooking({ paymentStatus: BookingPaymentStatus.UNPAID }),
        admin,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejette une réservation inexistante (releasePaidBookingByBookingId)', async () => {
    const { service, bookingsRepository } = buildService();
    bookingsRepository.findOne.mockResolvedValueOnce(null);
    await expect(
      service.releasePaidBookingByBookingId('missing', admin),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

/**
 * Parcours de paiement d'une réservation (PHASE 90-B, point 5/10).
 *
 * initiate / confirm / markAsPaid : autorisation, montant backend, idempotence,
 * rollback, paiement échoué non marqué payé, endpoint manuel admin-only.
 */
describe('PaymentsService — parcours de paiement', () => {
  function person(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function payableBooking(overrides: Record<string, unknown> = {}) {
    return {
      id: 'booking-1',
      senderId: 'sender-1',
      travelerId: 'traveler-1',
      parcelId: 'parcel-1',
      tripId: 'trip-1',
      status: BookingStatus.ACCEPTED,
      paymentStatus: BookingPaymentStatus.UNPAID,
      currency: 'USD',
      priceUsd: 18.97,
      platformFixedFeeUsd: 4.99,
      weightFeeUsd: 13.98,
      platformCommissionUsd: 2.1,
      platformFeeUsd: 7.09,
      travelerPayoutUsd: 11.88,
      ...overrides,
    };
  }

  function buildFlow(opts: {
    booking?: unknown;
    existingPayment?: unknown;
    payment?: unknown;
    sessionCreate?: jest.Mock;
    sessionRetrieve?: jest.Mock;
  } = {}) {
    const sessionCreate =
      opts.sessionCreate ??
      jest.fn().mockResolvedValue({ id: 'cs_1', url: 'https://stripe.test/pay' });
    const stripe = {
      checkout: {
        sessions: {
          create: sessionCreate,
          retrieve: opts.sessionRetrieve ?? jest.fn(),
        },
      },
      refunds: { create: jest.fn() },
    };

    const paymentsRepository = {
      findOne: jest
        .fn()
        .mockResolvedValue(opts.payment ?? opts.existingPayment ?? null),
      create: jest.fn().mockImplementation((e) => ({ id: 'pay-new', ...e })),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const bookingsRepository = {
      findOne: jest.fn().mockResolvedValue(opts.booking ?? null),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const accountAccessService = {
      assertCanPay: jest.fn().mockResolvedValue(undefined),
      assertTravelerCanReceivePayment: jest.fn().mockResolvedValue(undefined),
    };
    const usersRepository = { findBy: jest.fn().mockResolvedValue([]) };
    const payoutsRepository = { findOne: jest.fn().mockResolvedValue(null) };
    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };
    const emailsService = {
      sendPaymentConfirmedEmail: jest.fn().mockResolvedValue(undefined),
    };
    const auditLogsService = {
      logPaymentAction: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: jest
        .fn()
        .mockImplementation(async (cb: (m: unknown) => unknown) => cb({})),
    };
    const noop = {} as never;

    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_for_unit_tests';

    const service = new PaymentsService(
      paymentsRepository as never,
      bookingsRepository as never,
      noop, // tripsRepository
      noop, // parcelsRepository
      usersRepository as never,
      payoutsRepository as never,
      notificationsService as never,
      emailsService as never,
      auditLogsService as never,
      accountAccessService as never,
      dataSource as never,
    );
    (service as unknown as { stripe: unknown }).stripe = stripe;

    return {
      service,
      stripe,
      sessionCreate,
      paymentsRepository,
      bookingsRepository,
    };
  }

  it('refuse l’initiation par un utilisateur non autorisé (ni expéditeur ni admin)', async () => {
    const { service, sessionCreate } = buildFlow({ booking: payableBooking() });
    await expect(
      service.initiateBookingPayment('booking-1', person('intruder')),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(sessionCreate).not.toHaveBeenCalled();
  });

  it('refuse l’initiation pour une réservation inexistante', async () => {
    const { service } = buildFlow({ booking: null });
    await expect(
      service.initiateBookingPayment('missing', person('sender-1')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuse de repayer une réservation déjà payée', async () => {
    const { service, sessionCreate } = buildFlow({
      booking: payableBooking({ paymentStatus: BookingPaymentStatus.PAID }),
    });
    await expect(
      service.initiateBookingPayment('booking-1', person('sender-1')),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(sessionCreate).not.toHaveBeenCalled();
  });

  it('crée une session Stripe avec le montant calculé côté backend (client ne l’impose pas)', async () => {
    const booking = payableBooking();
    const { service, sessionCreate, bookingsRepository } = buildFlow({ booking });

    const result = (await service.initiateBookingPayment(
      'booking-1',
      person('sender-1'),
    )) as { checkout: { url: string } | null; paid: boolean };

    const arg = sessionCreate.mock.calls[0][0];
    expect(arg.line_items[0].price_data.unit_amount).toBe(1897); // 18.97 USD
    expect(arg.line_items[0].price_data.currency).toBe('usd');
    expect(result.paid).toBe(false);
    const savedBooking = bookingsRepository.save.mock.calls
      .map((c) => c[0])
      .find((b) => b.id === 'booking-1');
    expect(savedBooking.paymentStatus).toBe(BookingPaymentStatus.PENDING);
  });

  it('réutilise le paiement existant en double soumission (aucun second paiement créé)', async () => {
    const existingPayment = {
      id: 'pay-1',
      bookingId: 'booking-1',
      status: PaymentStatus.REQUIRES_ACTION,
      amountUsd: 18.97,
      metadata: {},
    };
    const { service, paymentsRepository } = buildFlow({
      booking: payableBooking(),
      existingPayment,
    });

    await service.initiateBookingPayment('booking-1', person('sender-1'));

    expect(paymentsRepository.create).not.toHaveBeenCalled();
  });

  it('laisse la réservation UNPAID si Stripe échoue (aucun état partiel)', async () => {
    const booking = payableBooking();
    const sessionCreate = jest.fn().mockRejectedValue(
      Object.assign(new Error('stripe down'), { type: 'StripeAPIError' }),
    );
    const { service, bookingsRepository } = buildFlow({ booking, sessionCreate });

    await expect(
      service.initiateBookingPayment('booking-1', person('sender-1')),
    ).rejects.toBeDefined();

    expect(booking.paymentStatus).toBe(BookingPaymentStatus.UNPAID);
    const savedPending = bookingsRepository.save.mock.calls
      .map((c) => c[0])
      .some((b) => b.paymentStatus === BookingPaymentStatus.PENDING);
    expect(savedPending).toBe(false);
  });

  it('ne marque pas payé un paiement dont la session Stripe n’est pas payée', async () => {
    const payment = {
      id: 'pay-1',
      bookingId: 'booking-1',
      status: PaymentStatus.PENDING,
      amountUsd: 18.97,
      metadata: {},
    };
    const sessionRetrieve = jest.fn().mockResolvedValue({
      id: 'cs_1',
      payment_status: 'unpaid',
      metadata: { bookingId: 'booking-1', paymentId: 'pay-1' },
    });
    const { service } = buildFlow({
      booking: payableBooking(),
      payment,
      sessionRetrieve,
    });

    const result = (await service.confirmCheckoutSession(
      'cs_1',
      person('sender-1'),
    )) as { paid: boolean };

    expect(result.paid).toBe(false);
    expect(payment.status).toBe(PaymentStatus.PENDING); // jamais PAID
  });

  it('interdit la constatation manuelle (mark-paid) à un non-admin', async () => {
    const payment = {
      id: 'pay-1',
      bookingId: 'booking-1',
      status: PaymentStatus.PENDING,
    };
    const { service } = buildFlow({ booking: payableBooking(), payment });

    await expect(
      service.markAsPaid('pay-1', person('sender-1')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('mark-paid est idempotent sur un paiement déjà payé (aucun double effet)', async () => {
    const payment = {
      id: 'pay-1',
      bookingId: 'booking-1',
      status: PaymentStatus.PAID,
    };
    const { service, bookingsRepository } = buildFlow({
      booking: payableBooking({ paymentStatus: BookingPaymentStatus.PAID }),
      payment,
    });

    const result = await service.markAsPaid('pay-1', person('admin-1', 'admin'));

    expect((result as { status: PaymentStatus }).status).toBe(PaymentStatus.PAID);
    expect(bookingsRepository.save).not.toHaveBeenCalled();
  });
});
