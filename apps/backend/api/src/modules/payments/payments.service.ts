import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import Stripe = require('stripe');
import { DataSource, In, QueryFailedError, Repository } from 'typeorm';
import {
  BookingEntity,
  BookingPaymentStatus,
  BookingStatus,
} from '../../database/entities/bookings.entity';
import { NotificationType } from '../../database/entities/notifications.entity';
import {
  PaymentStatus,
  PaymentTransactionEntity,
} from '../../database/entities/payment-transactions.entity';
import {
  PayoutProvider,
  PayoutStatus,
  PayoutTransactionEntity,
} from '../../database/entities/payout-transactions.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { MarkPaymentPaidDto } from './dto/mark-payment-paid.dto';
import {
  ParcelEntity,
  ParcelStatus,
} from '../../database/entities/parcels.entity';
import {
  TripEntity,
  TripStatus,
} from '../../database/entities/trips.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { UserEntity } from '../../database/entities/users.entity';
import { EmailsService } from '../emails/emails.service';
import { AccountAccessService } from '../account-access/account-access.service';

type PaymentMetadata = Record<string, unknown>;
type PaymentEmailUser = {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
};

type PaymentEmailBookingDetails = BookingEntity & {
  parcel?: {
    title?: string;
    departureCountry?: string;
    departureCity?: string;
    arrivalCountry?: string;
    arrivalCity?: string;
  };
  trip?: {
    departureCountry?: string;
    departureCity?: string;
    arrivalCountry?: string;
    arrivalCity?: string;
  };
  sender?: PaymentEmailUser;
  traveler?: PaymentEmailUser;
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe;
  private readonly webAppUrl: string;

  constructor(
    @InjectRepository(PaymentTransactionEntity)
    private readonly paymentsRepository: Repository<PaymentTransactionEntity>,

    @InjectRepository(BookingEntity)
    private readonly bookingsRepository: Repository<BookingEntity>,

    @InjectRepository(TripEntity)
    private readonly tripsRepository: Repository<TripEntity>,

    @InjectRepository(ParcelEntity)
    private readonly parcelsRepository: Repository<ParcelEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    @InjectRepository(PayoutTransactionEntity)
    private readonly payoutsRepository: Repository<PayoutTransactionEntity>,

    private readonly notificationsService: NotificationsService,

    private readonly emailsService: EmailsService,

    private readonly auditLogsService: AuditLogsService,

    private readonly accountAccessService: AccountAccessService,

    private readonly dataSource: DataSource,
  ) {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

    if (!stripeSecretKey) {
      throw new Error(
        'STRIPE_SECRET_KEY est manquant dans le fichier .env du backend.',
      );
    }

    if (!stripeSecretKey.startsWith('sk_test_')) {
      throw new Error(
        'Pour le développement, utilise une clé Stripe de test qui commence par sk_test_.',
      );
    }

    this.stripe = new Stripe(stripeSecretKey);
    this.webAppUrl = process.env.STRIPE_WEB_APP_URL ?? 'http://localhost:3000';
  }

  /**
   * Détecte une erreur Stripe sans dépendre d'un `instanceof` sensible à la
   * version du SDK : toutes les erreurs Stripe portent un `type` du style
   * `StripeInvalidRequestError`, `StripeAPIError`, `StripeConnectionError`…
   */
  private asStripeError(error: unknown): {
    type?: string;
    code?: string;
    decline_code?: string;
    statusCode?: number;
    requestId?: string;
  } | null {
    if (!error || typeof error !== 'object') {
      return null;
    }

    const candidate = error as {
      type?: unknown;
      raw?: unknown;
      code?: string;
      decline_code?: string;
      statusCode?: number;
      requestId?: string;
    };

    const looksLikeStripe =
      (typeof candidate.type === 'string' &&
        candidate.type.startsWith('Stripe')) ||
      (candidate.raw !== null && typeof candidate.raw === 'object');

    return looksLikeStripe
      ? (candidate as {
          type?: string;
          code?: string;
          decline_code?: string;
          statusCode?: number;
          requestId?: string;
        })
      : null;
  }

  /**
   * Masque une erreur Stripe brute : **log serveur contrôlé** (jamais de secret,
   * de stack, de clé ni d'objet Stripe complet) + **exception NestJS propre**
   * avec un message utilisateur générique. Ne modifie aucun montant/statut :
   * elle est appelée uniquement dans un `catch` autour de l'appel SDK.
   *
   * @returns `never` — lève toujours.
   */
  private failStripe(
    error: unknown,
    context: {
      operation: string;
      userMessage: string;
      bookingId?: string;
      paymentId?: string;
      sessionId?: string;
    },
  ): never {
    // Ne jamais avaler une exception métier NestJS déjà propre.
    if (error instanceof BadRequestException) throw error;
    if (error instanceof NotFoundException) throw error;
    if (error instanceof ForbiddenException) throw error;

    const stripeError = this.asStripeError(error);
    const ctx =
      `op=${context.operation} bookingId=${context.bookingId ?? '-'} ` +
      `paymentId=${context.paymentId ?? '-'} sessionId=${context.sessionId ?? '-'}`;

    if (stripeError) {
      // Uniquement des champs contrôlés — aucun payload, aucun secret, aucune clé.
      this.logger.error(
        `Stripe error [type=${stripeError.type ?? 'unknown'} ` +
          `code=${stripeError.code ?? '-'} decline=${stripeError.decline_code ?? '-'} ` +
          `status=${stripeError.statusCode ?? '-'} requestId=${stripeError.requestId ?? '-'}] ${ctx}`,
      );

      // Erreur de paramètre (ex. « No such checkout.session ») => 400 propre,
      // sans exposer le détail Stripe. Autres cas (API/réseau/rate limit) => 503.
      if (stripeError.type === 'StripeInvalidRequestError') {
        throw new BadRequestException(context.userMessage);
      }

      throw new ServiceUnavailableException(context.userMessage);
    }

    // Erreur inattendue (non-Stripe) : log serveur (stack côté serveur seulement)
    // + message générique. Évite un 500 « Internal server error » nu.
    this.logger.error(
      `Unexpected error during Stripe operation ${ctx}`,
      error instanceof Error ? error.stack : undefined,
    );
    throw new ServiceUnavailableException(context.userMessage);
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret || webhookSecret === 'whsec_change_me') {
      throw new BadRequestException(
        'STRIPE_WEBHOOK_SECRET est manquant ou non configuré dans .env.',
      );
    }

    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
      );
    } catch (error) {
      // Log serveur contrôlé (pas de secret, pas de payload) puis message
      // générique — le détail de la vérification de signature ne fuit pas.
      const stripeError = this.asStripeError(error);
      this.logger.warn(
        `Stripe webhook signature verification failed ` +
          `[type=${stripeError?.type ?? 'unknown'} status=${stripeError?.statusCode ?? '-'}]`,
      );
      throw new BadRequestException('Signature Stripe invalide.');
    }

    // Paiement confirmé (synchrone ou asynchrone) : même traitement idempotent.
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      const session = event.data.object as Stripe.Checkout.Session;

      return this.handleCheckoutSessionCompleted(session);
    }

    // Paiement asynchrone échoué : on marque la transaction en échec sans
    // toucher aux règles de payout/refund.
    if (event.type === 'checkout.session.async_payment_failed') {
      const session = event.data.object as Stripe.Checkout.Session;

      return this.handleCheckoutSessionPaymentFailed(session);
    }

    // Échec de PaymentIntent : journalisation contrôlée, aucun effet destructif.
    if (event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object as Stripe.PaymentIntent;

      return {
        received: true,
        acknowledged: true,
        type: event.type,
        paymentIntentId: intent.id,
      };
    }

    // Événement signé mais non géré : accusé de réception propre, sans effet.
    return {
      received: true,
      ignored: true,
      type: event.type,
    };
  }

  /**
   * Marque un paiement en échec après un `async_payment_failed`.
   * Idempotent et non destructif : ne touche pas un paiement déjà `paid`,
   * `released` ou `refunded`.
   */
  private async handleCheckoutSessionPaymentFailed(
    session: Stripe.Checkout.Session,
  ) {
    const bookingId =
      session.metadata?.bookingId ?? session.client_reference_id ?? '';
    const paymentId = session.metadata?.paymentId ?? '';

    if (!bookingId) {
      return { received: true, ignored: true, reason: 'no_booking' };
    }

    const payment = await this.findStripeLinkedPayment(bookingId, paymentId);

    if (!payment) {
      return { received: true, ignored: true, reason: 'no_payment' };
    }

    if (
      [
        PaymentStatus.PAID,
        PaymentStatus.RELEASED,
        PaymentStatus.REFUNDED,
      ].includes(payment.status)
    ) {
      // Un paiement déjà encaissé/traité ne doit pas être régressé par un échec.
      return { received: true, ignored: true, reason: 'already_settled' };
    }

    payment.status = PaymentStatus.FAILED;
    payment.metadata = {
      ...this.toMetadata(payment.metadata),
      stripeCheckoutSessionId: session.id,
      stripePaymentStatus: session.payment_status,
      failedAt: new Date().toISOString(),
      confirmedBy: 'stripe_webhook',
    };

    const savedPayment = await this.paymentsRepository.save(payment);

    return {
      received: true,
      paid: false,
      failed: true,
      paymentId: savedPayment.id,
      bookingId,
    };
  }

  async initiateBookingPayment(
    bookingId: string,
    user: AuthenticatedUser,
    platform: 'web' | 'mobile' = 'web',
  ) {
    if (!bookingId) {
      throw new BadRequestException('bookingId est obligatoire');
    }

    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking introuvable');
    }

    this.validateBookingPaymentAccess(booking, user);
    this.validateBookingPayable(booking);

    await this.accountAccessService.assertCanPay(user);
    await this.accountAccessService.assertTravelerCanReceivePayment(
      booking.travelerId,
    );

    const existingPayment = await this.paymentsRepository.findOne({
      where: {
        bookingId: booking.id,
        status: In([
          PaymentStatus.PENDING,
          PaymentStatus.REQUIRES_ACTION,
          PaymentStatus.PAID,
        ]),
      },
      order: {
        createdAt: 'DESC',
      },
    });

    if (existingPayment?.status === PaymentStatus.PAID) {
      return {
        payment: existingPayment,
        checkout: null,
        paid: true,
        message: 'Ce booking est déjà payé.',
      };
    }

    const payment =
      existingPayment ??
      this.paymentsRepository.create({
        bookingId: booking.id,
        payerId: booking.senderId,
        travelerId: booking.travelerId,
        parcelId: booking.parcelId,
        tripId: booking.tripId,
        platformFixedFeeUsd: Number(booking.platformFixedFeeUsd),
        weightFeeUsd: Number(booking.weightFeeUsd),
        platformCommissionUsd: Number(booking.platformCommissionUsd),
        amountUsd: Number(booking.priceUsd),
        platformFeeUsd: Number(booking.platformFeeUsd),
        travelerPayoutUsd: Number(booking.travelerPayoutUsd),
        status: PaymentStatus.PENDING,
        metadata: {
          mode: 'stripe_test',
          stripeReady: true,
          note: 'Paiement Stripe Checkout en mode test.',
        },
      });

    const savedPayment = await this.paymentsRepository.save(payment);
    const checkout = await this.createStripeCheckoutSession(
      savedPayment,
      booking,
      platform,
    );

    savedPayment.status = PaymentStatus.REQUIRES_ACTION;
    savedPayment.metadata = {
      ...this.toMetadata(savedPayment.metadata),
      stripeCheckoutSessionId: checkout.sessionId,
      stripeCheckoutUrl: checkout.url,
      checkoutCreatedAt: new Date().toISOString(),
    };

    const updatedPayment = await this.paymentsRepository.save(savedPayment);

    booking.paymentStatus = BookingPaymentStatus.PENDING;
    await this.bookingsRepository.save(booking);

    return {
      payment: updatedPayment,
      checkout,
      paid: false,
      message: 'Session Stripe Checkout créée.',
    };
  }

  async confirmCheckoutSession(sessionId: string, user: AuthenticatedUser) {
    if (!sessionId) {
      throw new BadRequestException('sessionId est obligatoire');
    }

    let session: Stripe.Checkout.Session;
    try {
      session = await this.stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      this.failStripe(error, {
        operation: 'checkout.sessions.retrieve',
        userMessage:
          'Le paiement n’a pas pu être confirmé pour le moment. Vérifiez votre réservation ou réessayez.',
        sessionId,
      });
    }

    const bookingId =
      session.metadata?.bookingId ?? session.client_reference_id ?? '';

    const paymentId = session.metadata?.paymentId ?? '';

    if (!bookingId) {
      throw new BadRequestException(
        'Aucun booking ColiTrip associé à cette session Stripe.',
      );
    }

    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking introuvable');
    }

    this.validateBookingPaymentAccess(booking, user);

    const payment = await this.findStripeLinkedPayment(booking.id, paymentId);

    if (!payment) {
      throw new NotFoundException('Transaction de paiement introuvable');
    }

    if (session.payment_status !== 'paid') {
      payment.metadata = {
        ...this.toMetadata(payment.metadata),
        stripeCheckoutSessionId: session.id,
        stripePaymentStatus: session.payment_status,
        lastCheckedAt: new Date().toISOString(),
      };

      const savedPayment = await this.paymentsRepository.save(payment);

      return {
        paid: false,
        payment: savedPayment,
        booking,
        stripePaymentStatus: session.payment_status,
        message: 'Le paiement Stripe n’est pas encore confirmé.',
      };
    }

    const savedPayment = await this.completePaidPayment(payment, booking, {
      providerPaymentIntentId: this.getPaymentIntentId(session),
      metadata: {
        stripeCheckoutSessionId: session.id,
        stripePaymentStatus: session.payment_status,
        stripeMode: 'test',
        simulation: false,
        confirmedBy: 'success_return',
      },
      paidBy: user.id,
    });

    return {
      paid: true,
      payment: savedPayment,
      bookingId: booking.id,
      paymentStatus: BookingPaymentStatus.PAID,
      message: 'Paiement Stripe confirmé avec succès.',
    };
  }

  async markAsPaid(
    id: string,
    user: AuthenticatedUser,
    dto?: MarkPaymentPaidDto,
  ) {
    const payment = await this.paymentsRepository.findOne({
      where: { id },
    });

    if (!payment) {
      throw new NotFoundException('Transaction de paiement introuvable');
    }

    const booking = await this.bookingsRepository.findOne({
      where: { id: payment.bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking introuvable');
    }

    this.validateManualPaymentMarkPaidAccess(user);

    await this.accountAccessService.assertCanPay(user);
    await this.accountAccessService.assertTravelerCanReceivePayment(
      booking.travelerId,
    );

    if (payment.status === PaymentStatus.PAID) {
      return payment;
    }

    if (
      [
        PaymentStatus.CANCELLED,
        PaymentStatus.FAILED,
        PaymentStatus.REFUNDED,
      ].includes(payment.status)
    ) {
      throw new BadRequestException(
        `Cette transaction ne peut plus être marquée payée. Statut actuel : ${payment.status}`,
      );
    }

    return this.completePaidPayment(payment, booking, {
      providerPaymentIntentId:
        dto?.providerPaymentIntentId ?? payment.providerPaymentIntentId,
      metadata: {
        simulation: true,
        mode: 'manual_test',
      },
      paidBy: user.id,
    });
  }

  async findAll(user: AuthenticatedUser) {
    if (user.role === 'admin') {
      return this.paymentsRepository.find({
        order: { createdAt: 'DESC' },
      });
    }

    return this.paymentsRepository.find({
      where: [{ payerId: user.id }, { travelerId: user.id }],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const payment = await this.paymentsRepository.findOne({
      where: { id },
    });

    if (!payment) {
      throw new NotFoundException('Transaction de paiement introuvable');
    }

    if (
      user.role !== 'admin' &&
      payment.payerId !== user.id &&
      payment.travelerId !== user.id
    ) {
      throw new ForbiddenException(
        'Vous ne pouvez pas consulter cette transaction',
      );
    }

    return payment;
  }

  async getMyWallet(user: AuthenticatedUser) {
    const payments = await this.paymentsRepository.find({
      where: {
        travelerId: user.id,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    const totals = payments.reduce(
      (accumulator, payment) => {
        const travelerPayoutUsd = Number(payment.travelerPayoutUsd ?? 0);
        const amountUsd = Number(payment.amountUsd ?? 0);

        accumulator.totalTransactions += 1;
        accumulator.totalGrossUsd += Number.isFinite(amountUsd) ? amountUsd : 0;

        if (payment.status === PaymentStatus.RELEASED) {
          accumulator.releasedUsd += Number.isFinite(travelerPayoutUsd)
            ? travelerPayoutUsd
            : 0;
        }

        if (payment.status === PaymentStatus.PAID) {
          accumulator.pendingUsd += Number.isFinite(travelerPayoutUsd)
            ? travelerPayoutUsd
            : 0;
        }

        if (payment.status === PaymentStatus.REFUNDED) {
          accumulator.refundedUsd += Number.isFinite(travelerPayoutUsd)
            ? travelerPayoutUsd
            : 0;
        }

        if (
          [
            PaymentStatus.PENDING,
            PaymentStatus.REQUIRES_ACTION,
            PaymentStatus.FAILED,
            PaymentStatus.CANCELLED,
          ].includes(payment.status)
        ) {
          accumulator.inactiveUsd += Number.isFinite(travelerPayoutUsd)
            ? travelerPayoutUsd
            : 0;
        }

        return accumulator;
      },
      {
        totalTransactions: 0,
        totalGrossUsd: 0,
        releasedUsd: 0,
        pendingUsd: 0,
        refundedUsd: 0,
        inactiveUsd: 0,
      },
    );

    /**
     * Les versements déjà sortis doivent être déduits du montant encore
     * libérable : sans cela, `availableUsd` restait égal à `releasedUsd` et un
     * montant déjà versé apparaissait indéfiniment comme disponible (BUG-11),
     * avec un risque de double versement.
     *
     * Interprétation des statuts de payout :
     * - `PAYABLE`   : dû, aucun traitement engagé -> reste disponible ;
     * - `PENDING`   : virement en cours de traitement -> plus disponible ;
     * - `PAID`      : virement constaté -> plus disponible ;
     * - `FAILED` / `CANCELLED` : aucun versement effectué, la somme est
     *   toujours due -> reste disponible (donc non déduite).
     */
    const payouts = await this.payoutsRepository.find({
      where: {
        travelerId: user.id,
      },
    });

    const payoutTotals = payouts.reduce(
      (accumulator, payout) => {
        const amountUsd = Number(payout.amountUsd ?? 0);
        const safeAmountUsd = Number.isFinite(amountUsd) ? amountUsd : 0;

        if (payout.status === PayoutStatus.PAID) {
          accumulator.paidOutUsd += safeAmountUsd;
        }

        if (payout.status === PayoutStatus.PENDING) {
          accumulator.payoutProcessingUsd += safeAmountUsd;
        }

        if (payout.status === PayoutStatus.PAYABLE) {
          accumulator.payoutPayableUsd += safeAmountUsd;
        }

        return accumulator;
      },
      {
        paidOutUsd: 0,
        payoutProcessingUsd: 0,
        payoutPayableUsd: 0,
      },
    );

    // Jamais négatif : un payout ne peut pas dépasser le montant libéré, mais on
    // se protège d'un écart de données plutôt que d'afficher une dette au voyageur.
    const availableUsd = Math.max(
      totals.releasedUsd -
        payoutTotals.paidOutUsd -
        payoutTotals.payoutProcessingUsd,
      0,
    );

    return {
      currency: 'USD',
      summary: {
        ...totals,
        availableUsd: Number(availableUsd.toFixed(2)),
        pendingUsd: Number(totals.pendingUsd.toFixed(2)),
        releasedUsd: Number(totals.releasedUsd.toFixed(2)),
        refundedUsd: Number(totals.refundedUsd.toFixed(2)),
        inactiveUsd: Number(totals.inactiveUsd.toFixed(2)),
        totalGrossUsd: Number(totals.totalGrossUsd.toFixed(2)),
        paidOutUsd: Number(payoutTotals.paidOutUsd.toFixed(2)),
        payoutProcessingUsd: Number(
          payoutTotals.payoutProcessingUsd.toFixed(2),
        ),
        payoutPayableUsd: Number(payoutTotals.payoutPayableUsd.toFixed(2)),
      },
      transactions: payments.map((payment) => ({
        id: payment.id,
        bookingId: payment.bookingId,
        parcelId: payment.parcelId,
        tripId: payment.tripId,
        payerId: payment.payerId,
        travelerId: payment.travelerId,
        amountUsd: Number(payment.amountUsd ?? 0),
        platformFeeUsd: Number(payment.platformFeeUsd ?? 0),
        platformCommissionUsd: Number(payment.platformCommissionUsd ?? 0),
        travelerPayoutUsd: Number(payment.travelerPayoutUsd ?? 0),
        currency: payment.currency,
        provider: payment.provider,
        status: payment.status,
        metadata: payment.metadata,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt,
      })),
    };
  }

  async refundPaidBookingByBookingId(
    bookingId: string,
    user: AuthenticatedUser,
  ) {
    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking introuvable');
    }

    return this.refundPaidBooking(booking, user);
  }

  async refundPaidBooking(booking: BookingEntity, user: AuthenticatedUser) {
    this.validateBookingRefundAccess(booking, user);

    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        'Cette réservation n’est pas payée. Aucun remboursement Stripe n’est nécessaire.',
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

    const payment = await this.paymentsRepository.findOne({
      where: {
        bookingId: booking.id,
        status: PaymentStatus.PAID,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    if (!payment) {
      throw new NotFoundException(
        'Transaction payée introuvable pour cette réservation.',
      );
    }

    if (payment.status === PaymentStatus.REFUNDED) {
      booking.status = BookingStatus.CANCELLED;
      booking.paymentStatus = BookingPaymentStatus.REFUNDED;

      await this.bookingsRepository.save(booking);

      return {
        refunded: true,
        alreadyRefunded: true,
        booking,
        payment,
      };
    }

    if (!payment.providerPaymentIntentId) {
      throw new BadRequestException(
        'Aucun PaymentIntent Stripe n’est lié à cette transaction. Remboursement automatique impossible.',
      );
    }

    // Ne jamais rembourser au-delà du montant encaissé : on déduit les
    // remboursements partiels déjà appliqués (ex. via une résolution de litige
    // antérieure) et on ne rembourse que le solde restant.
    const alreadyRefundedUsd = this.sumPartialRefundsUsd(payment);
    const refundAmountUsd = this.round2Value(
      Number(payment.amountUsd) - alreadyRefundedUsd,
    );

    if (refundAmountUsd <= 0) {
      throw new BadRequestException(
        'Ce paiement a déjà été intégralement remboursé. Aucun remboursement complémentaire n’est possible.',
      );
    }

    let refund: Stripe.Refund;
    try {
      refund = await this.stripe.refunds.create({
        payment_intent: payment.providerPaymentIntentId,
        ...(alreadyRefundedUsd > 0
          ? { amount: Math.round(refundAmountUsd * 100) }
          : {}),
        reason: 'requested_by_customer',
        metadata: {
          source: 'coligo',
          bookingId: booking.id,
          paymentId: payment.id,
        },
      });
    } catch (error) {
      this.failStripe(error, {
        operation: 'refunds.create',
        userMessage:
          'Le remboursement n’a pas pu être effectué pour le moment. Réessayez ou contactez le support.',
        bookingId: booking.id,
        paymentId: payment.id,
      });
    }

    payment.status = PaymentStatus.REFUNDED;
    payment.metadata = {
      ...this.toMetadata(payment.metadata),
      stripeRefundId: refund.id,
      stripeRefundStatus: refund.status,
      refundedAt: new Date().toISOString(),
      refundedBy: user.id,
      refundedAmountUsd: refundAmountUsd,
      previousPartialRefundsUsd: alreadyRefundedUsd,
    };

    await this.restoreTripCapacityAfterRefund(payment, booking);

    booking.status = BookingStatus.CANCELLED;
    booking.paymentStatus = BookingPaymentStatus.REFUNDED;

    await this.bookingsRepository.save(booking);

    const savedPayment = await this.paymentsRepository.save(payment);

    await Promise.all([
      this.notificationsService.createForUser({
        userId: savedPayment.payerId,
        title: 'Remboursement confirmé',
        message: `Votre remboursement de ${refundAmountUsd.toFixed(
          2,
        )} USD a été initié.`,
        type: NotificationType.PAYMENT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: refundAmountUsd,
          status: savedPayment.status,
          stripeRefundId: refund.id,
        },
      }),

      this.notificationsService.createForUser({
        userId: savedPayment.travelerId,
        title: 'Réservation annulée et remboursée',
        message:
          'Une réservation payée a été annulée avant le début de la livraison. La capacité du trajet a été restaurée.',
        type: NotificationType.PAYMENT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: Number(savedPayment.amountUsd),
          status: savedPayment.status,
          stripeRefundId: refund.id,
        },
      }),
    ]);

    await this.auditLogsService.logPaymentAction({
      actor: user,
      action: 'refunded',
      paymentId: savedPayment.id,
      bookingId: booking.id,
      payerId: savedPayment.payerId,
      travelerId: savedPayment.travelerId,
      amountUsd: refundAmountUsd,
      reason: 'Remboursement complet de réservation.',
      metadata: {
        stripeRefundId: refund.id,
        stripeRefundStatus: refund.status,
        source: 'booking_refund',
        previousPartialRefundsUsd: alreadyRefundedUsd,
      },
    });

    await this.sendPaymentRefundedEmails(savedPayment, booking);

    return {
      refunded: true,
      refund,
      payment: savedPayment,
      booking,
    };
  }

  /**
   * Cœur ATOMIQUE de la libération du paiement voyageur, partagé par les deux
   * parcours (release normal et release après litige).
   *
   * Une seule transaction DB : verrou pessimiste sur la réservation ET sur le
   * paiement, réévaluation complète des conditions sous verrou, création du
   * payout puis basculement des statuts. Aucun appel externe (Stripe) — le
   * payout est un enregistrement interne manuel — donc aucune transaction n'est
   * tenue autour d'un appel réseau.
   *
   * Garanties :
   *  - échec à n'importe quelle étape ⇒ rollback intégral (aucun payout
   *    orphelin, aucun paiement/booking RELEASED sans payout) ;
   *  - le verrou sérialise les appels concurrents ; le second relit un statut
   *    déjà RELEASED et retourne de façon idempotente ;
   *  - l'unicité DB sur `bookingId` reste le dernier garde-fou : un 23505 fait
   *    rollback la transaction (aucun état partiel) et est traité comme un
   *    résultat idempotent.
   */
  private async runAtomicRelease(options: {
    bookingId: string;
    user: AuthenticatedUser;
    payoutSource: string;
    payoutNote: string;
    paymentReleaseMode: string;
    paymentReleaseNote: string;
    paymentExtraMetadata?: Record<string, unknown>;
    requireDelivered: boolean;
  }): Promise<{
    alreadyReleased: boolean;
    payout?: PayoutTransactionEntity;
    payment?: PaymentTransactionEntity;
  }> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const lockedBooking = await manager.findOne(BookingEntity, {
          where: { id: options.bookingId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!lockedBooking) {
          throw new NotFoundException('Booking introuvable');
        }

        // Idempotence sous verrou : une libération concurrente a déjà committé.
        if (lockedBooking.paymentStatus === BookingPaymentStatus.RELEASED) {
          const alreadyReleasedPayment = await manager
            .getRepository(PaymentTransactionEntity)
            .findOne({
              where: {
                bookingId: lockedBooking.id,
                status: PaymentStatus.RELEASED,
              },
              order: { createdAt: 'DESC' },
            });

          return {
            alreadyReleased: true,
            payment: alreadyReleasedPayment ?? undefined,
          };
        }

        if (
          options.requireDelivered &&
          lockedBooking.status !== BookingStatus.DELIVERED
        ) {
          throw new BadRequestException(
            `Le paiement ne peut être libéré qu’après livraison confirmée. Statut actuel : ${lockedBooking.status}`,
          );
        }

        if (lockedBooking.paymentStatus !== BookingPaymentStatus.PAID) {
          throw new BadRequestException(
            `Le paiement doit être payé avant d’être libéré. Statut paiement actuel : ${lockedBooking.paymentStatus}`,
          );
        }

        const lockedPayment = await manager.findOne(PaymentTransactionEntity, {
          where: {
            bookingId: lockedBooking.id,
            status: PaymentStatus.PAID,
          },
          order: { createdAt: 'DESC' },
          lock: { mode: 'pessimistic_write' },
        });

        if (!lockedPayment) {
          throw new NotFoundException(
            'Transaction payée introuvable pour cette réservation.',
          );
        }

        const payoutsRepository = manager.getRepository(
          PayoutTransactionEntity,
        );

        const existingPayout = await payoutsRepository.findOne({
          where: {
            bookingId: lockedBooking.id,
            status: In([
              PayoutStatus.PAYABLE,
              PayoutStatus.PENDING,
              PayoutStatus.PAID,
            ]),
          },
        });

        if (existingPayout) {
          throw new BadRequestException(
            'Un payout existe déjà pour ce booking. Impossible de libérer le paiement pour éviter un double versement.',
          );
        }

        const createdPayout = await payoutsRepository.save(
          payoutsRepository.create({
            bookingId: lockedBooking.id,
            travelerId: lockedBooking.travelerId,
            senderId: lockedBooking.senderId,
            parcelId: lockedBooking.parcelId,
            tripId: lockedBooking.tripId,
            amountUsd: Number(lockedBooking.travelerPayoutUsd),
            status: PayoutStatus.PAYABLE,
            provider: PayoutProvider.MANUAL,
            metadata: {
              stripeConnectEnabled: false,
              source: options.payoutSource,
              note: options.payoutNote,
            },
          }),
        );

        lockedPayment.status = PaymentStatus.RELEASED;
        lockedPayment.metadata = {
          ...this.toMetadata(lockedPayment.metadata),
          releasedAt: new Date().toISOString(),
          releasedBy: options.user.id,
          releaseMode: options.paymentReleaseMode,
          note: options.paymentReleaseNote,
          ...(options.paymentExtraMetadata ?? {}),
        };

        lockedBooking.paymentStatus = BookingPaymentStatus.RELEASED;

        const savedPayment = await manager.save(lockedPayment);
        await manager.save(lockedBooking);

        return {
          alreadyReleased: false,
          payout: createdPayout,
          payment: savedPayment,
        };
      });
    } catch (error) {
      if (this.isUniquePayoutViolation(error)) {
        // 23505 : la transaction a été annulée (rollback) → aucun état partiel.
        // Réponse idempotente cohérente avec le payout gagnant.
        const existingPayout = await this.payoutsRepository.findOne({
          where: { bookingId: options.bookingId },
        });
        const existingReleasedPayment = await this.paymentsRepository.findOne({
          where: {
            bookingId: options.bookingId,
            status: In([PaymentStatus.RELEASED, PaymentStatus.PAID]),
          },
          order: { createdAt: 'DESC' },
        });

        return {
          alreadyReleased: true,
          payout: existingPayout ?? undefined,
          payment: existingReleasedPayment ?? undefined,
        };
      }

      throw error;
    }
  }

    async releasePaidBookingByBookingId(
      bookingId: string,
      user: AuthenticatedUser,
    ) {
      const booking = await this.bookingsRepository.findOne({
        where: { id: bookingId },
      });

      if (!booking) {
        throw new NotFoundException('Booking introuvable');
      }

      return this.releasePaidBooking(booking, user);
    }

    async releasePaidBooking(booking: BookingEntity, user: AuthenticatedUser) {
      this.validateBookingReleaseAccess(user);

      await this.accountAccessService.assertTravelerCanReceivePayment(
        booking.travelerId,
      );

      if (booking.status !== BookingStatus.DELIVERED) {
        throw new BadRequestException(
          `Le paiement ne peut être libéré qu’après livraison confirmée. Statut actuel : ${booking.status}`,
        );
      }

      if (booking.paymentStatus === BookingPaymentStatus.RELEASED) {
        const alreadyReleasedPayment = await this.paymentsRepository.findOne({
          where: {
            bookingId: booking.id,
            status: PaymentStatus.RELEASED,
          },
          order: {
            createdAt: 'DESC',
          },
        });

        return {
          released: true,
          alreadyReleased: true,
          booking,
          payment: alreadyReleasedPayment,
        };
      }

      if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
        throw new BadRequestException(
          `Le paiement doit être payé avant d’être libéré. Statut paiement actuel : ${booking.paymentStatus}`,
        );
      }

      // Libération ENTIÈREMENT atomique. Aucun appel Stripe n'a lieu ici (le
      // payout est un enregistrement interne manuel) : on peut donc regrouper
      // TOUTES les écritures dans une seule transaction, sans risque de tenir un
      // verrou autour d'un appel externe.
      //
      // Sous verrou pessimiste (réservation + paiement), on réévalue l'ensemble
      // des conditions, on crée le payout puis on bascule les statuts. En cas
      // d'échec à n'importe quelle étape : rollback intégral → aucun payout
      // orphelin, aucun statut RELEASED sans payout, aucun état partiel. La
      // contrainte d'unicité DB sur `bookingId` reste le dernier garde-fou.
      const outcome = await this.runAtomicRelease({
        bookingId: booking.id,
        user,
        payoutSource: 'booking_release',
        payoutNote:
          'Versement à traiter par l’équipe ColiTrip. Aucun transfert automatique.',
        paymentReleaseMode: 'payout_prepared',
        paymentReleaseNote:
          'Payout créé au statut PAYABLE. Aucun transfert automatique : le virement Stripe Connect réel sera ajouté plus tard.',
        requireDelivered: true,
      });

      if (outcome.alreadyReleased) {
        return {
          released: true,
          alreadyReleased: true,
          booking,
          payment: outcome.payment,
          payout: outcome.payout,
        };
      }

      const payout = outcome.payout!;
      const savedPayment = outcome.payment!;

      // Reflète l'état final sur l'objet booking passé par l'appelant.
      booking.paymentStatus = BookingPaymentStatus.RELEASED;

      await Promise.all([
        this.notificationsService.createForUser({
          userId: savedPayment.travelerId,
          title: 'Paiement libérable',
          message: `Votre paiement voyageur de ${Number(
            savedPayment.travelerPayoutUsd,
          ).toFixed(
            2,
          )} USD est désormais libérable. Le versement sera traité par l’équipe ColiTrip.`,
          type: NotificationType.PAYOUT,
          data: {
            paymentId: savedPayment.id,
            bookingId: savedPayment.bookingId,
            amountUsd: Number(savedPayment.travelerPayoutUsd),
            status: savedPayment.status,
            payoutId: payout.id,
            payoutStatus: payout.status,
          },
        }),

        this.notificationsService.createForUser({
          userId: savedPayment.payerId,
          title: 'Livraison finalisée',
          message:
            'La livraison est terminée. Le versement du voyageur sera traité par l’équipe ColiTrip.',
          type: NotificationType.PAYMENT,
          data: {
            paymentId: savedPayment.id,
            bookingId: savedPayment.bookingId,
            amountUsd: Number(savedPayment.amountUsd),
            status: savedPayment.status,
            payoutId: payout.id,
            payoutStatus: payout.status,
          },
        }),
      ]);

      await this.auditLogsService.logPaymentAction({
        actor: user,
        action: 'released',
        paymentId: savedPayment.id,
        bookingId: booking.id,
        payerId: savedPayment.payerId,
        travelerId: savedPayment.travelerId,
        amountUsd: Number(savedPayment.travelerPayoutUsd),
        reason: 'Paiement voyageur libéré après livraison.',
        metadata: {
          releaseMode: 'internal_mvp',
          source: 'booking_release',
        },
      });

      await this.sendPaymentReleasedEmails(savedPayment, booking);

      return {
        released: true,
        booking,
        payment: savedPayment,
      };
    }

  async refundPaidBookingFromDispute(
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    this.validateBookingReleaseAccess(user);

    if (booking.paymentStatus === BookingPaymentStatus.REFUNDED) {
      const alreadyRefundedPayment = await this.paymentsRepository.findOne({
        where: {
          bookingId: booking.id,
          status: PaymentStatus.REFUNDED,
        },
        order: {
          createdAt: 'DESC',
        },
      });

      return {
        refunded: true,
        alreadyRefunded: true,
        booking,
        payment: alreadyRefundedPayment,
      };
    }

    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        `Le litige ne peut pas déclencher un remboursement complet car le paiement n’est pas au statut paid. Statut actuel : ${booking.paymentStatus}`,
      );
    }

    const payment = await this.paymentsRepository.findOne({
      where: {
        bookingId: booking.id,
        status: PaymentStatus.PAID,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    if (!payment) {
      throw new NotFoundException(
        'Transaction payée introuvable pour cette réservation.',
      );
    }

    if (!payment.providerPaymentIntentId) {
      throw new BadRequestException(
        'Aucun PaymentIntent Stripe n’est lié à cette transaction. Remboursement automatique impossible.',
      );
    }

    // Un remboursement complet ne doit jamais dépasser le montant réellement
    // encaissé : on déduit les remboursements partiels déjà effectués et on ne
    // rembourse que le solde restant (garde-fou backend, en plus du plafond
    // appliqué par Stripe au niveau du PaymentIntent).
    const alreadyRefundedUsd = this.sumPartialRefundsUsd(payment);
    const refundAmountUsd = this.round2Value(
      Number(payment.amountUsd) - alreadyRefundedUsd,
    );

    if (refundAmountUsd <= 0) {
      throw new BadRequestException(
        'Ce paiement a déjà été intégralement remboursé. Aucun remboursement complémentaire n’est possible.',
      );
    }

    let refund: Stripe.Refund;
    try {
      refund = await this.stripe.refunds.create({
        payment_intent: payment.providerPaymentIntentId,
        // Solde restant uniquement lorsque des remboursements partiels précèdent.
        ...(alreadyRefundedUsd > 0
          ? { amount: Math.round(refundAmountUsd * 100) }
          : {}),
        reason: 'requested_by_customer',
        metadata: {
          source: 'coligo_dispute',
          bookingId: booking.id,
          paymentId: payment.id,
          resolvedBy: user.id,
          resolution: 'refund_sender',
        },
      });
    } catch (error) {
      this.failStripe(error, {
        operation: 'refunds.create(dispute_refund_sender)',
        userMessage:
          'Le remboursement n’a pas pu être effectué pour le moment. Réessayez ou contactez le support.',
        bookingId: booking.id,
        paymentId: payment.id,
      });
    }

    payment.status = PaymentStatus.REFUNDED;
    payment.metadata = {
      ...this.toMetadata(payment.metadata),
      stripeRefundId: refund.id,
      stripeRefundStatus: refund.status,
      disputeRefundedAt: new Date().toISOString(),
      disputeRefundedBy: user.id,
      disputeResolution: 'refund_sender',
      refundedAmountUsd: refundAmountUsd,
      previousPartialRefundsUsd: alreadyRefundedUsd,
    };

    if (!booking.pickupConfirmedAt && !booking.deliveryConfirmedAt) {
      await this.restoreTripCapacityAfterRefund(payment, booking);
    }

    booking.paymentStatus = BookingPaymentStatus.REFUNDED;

    await this.bookingsRepository.save(booking);

    const savedPayment = await this.paymentsRepository.save(payment);

    await Promise.all([
      this.notificationsService.createForUser({
        userId: savedPayment.payerId,
        title: 'Litige résolu : remboursement',
        message: `Le litige a été résolu en votre faveur. Un remboursement de ${refundAmountUsd.toFixed(
          2,
        )} USD a été initié.`,
        type: NotificationType.PAYMENT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: refundAmountUsd,
          status: savedPayment.status,
          stripeRefundId: refund.id,
          source: 'dispute',
        },
      }),

      this.notificationsService.createForUser({
        userId: savedPayment.travelerId,
        title: 'Litige résolu : remboursement expéditeur',
        message:
          'Le litige a été résolu avec un remboursement complet de l’expéditeur.',
        type: NotificationType.DISPUTE,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: Number(savedPayment.amountUsd),
          status: savedPayment.status,
          stripeRefundId: refund.id,
          source: 'dispute',
        },
      }),
    ]);

    await this.auditLogsService.logPaymentAction({
      actor: user,
      action: 'refunded',
      paymentId: savedPayment.id,
      bookingId: booking.id,
      payerId: savedPayment.payerId,
      travelerId: savedPayment.travelerId,
      amountUsd: refundAmountUsd,
      reason: 'Remboursement complet après résolution de litige.',
      metadata: {
        stripeRefundId: refund.id,
        stripeRefundStatus: refund.status,
        source: 'dispute_refund',
        disputeResolution: 'refund_sender',
        previousPartialRefundsUsd: alreadyRefundedUsd,
      },
    });

    await this.sendPaymentRefundedEmails(savedPayment, booking);

    return {
      refunded: true,
      refund,
      booking,
      payment: savedPayment,
    };
  }

  async releasePaidBookingFromDispute(
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    this.validateBookingReleaseAccess(user);

    await this.accountAccessService.assertTravelerCanReceivePayment(
      booking.travelerId,
    );

    if (booking.status !== BookingStatus.DELIVERED) {
      throw new BadRequestException(
        `Le colis doit être livré avant de libérer le paiement. Statut actuel : ${booking.status}`,
      );
    }

    if (booking.paymentStatus === BookingPaymentStatus.RELEASED) {
      const alreadyReleasedPayment = await this.paymentsRepository.findOne({
        where: {
          bookingId: booking.id,
          status: PaymentStatus.RELEASED,
        },
        order: {
          createdAt: 'DESC',
        },
      });

      return {
        released: true,
        alreadyReleased: true,
        booking,
        payment: alreadyReleasedPayment,
      };
    }

    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        `Le litige ne peut pas libérer le paiement voyageur car le paiement n’est pas au statut paid. Statut actuel : ${booking.paymentStatus}`,
      );
    }

    // Libération ENTIÈREMENT atomique, identique au parcours normal (verrous +
    // transaction unique + création payout + statuts). Aucun appel Stripe ici.
    const outcome = await this.runAtomicRelease({
      bookingId: booking.id,
      user,
      payoutSource: 'dispute_release',
      payoutNote:
        'Versement à traiter par l’équipe ColiTrip. Aucun transfert automatique.',
      paymentReleaseMode: 'payout_prepared_from_dispute',
      paymentReleaseNote:
        'Payout créé au statut PAYABLE après résolution de litige. Aucun transfert automatique effectué.',
      paymentExtraMetadata: {
        disputeResolution: 'release_traveler_payment',
      },
      requireDelivered: true,
    });

    if (outcome.alreadyReleased) {
      return {
        released: true,
        alreadyReleased: true,
        booking,
        payment: outcome.payment,
        payout: outcome.payout,
      };
    }

    const payout = outcome.payout!;
    const savedPayment = outcome.payment!;

    booking.paymentStatus = BookingPaymentStatus.RELEASED;

    await Promise.all([
      this.notificationsService.createForUser({
        userId: savedPayment.travelerId,
        title: 'Litige résolu : paiement libérable',
        message: `Le litige a été résolu en votre faveur. Votre paiement de ${Number(
          savedPayment.travelerPayoutUsd,
        ).toFixed(
          2,
        )} USD est désormais libérable. Le versement sera traité par l’équipe ColiTrip.`,
        type: NotificationType.PAYOUT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: Number(savedPayment.travelerPayoutUsd),
          status: savedPayment.status,
          payoutId: payout.id,
          payoutStatus: payout.status,
          source: 'dispute',
        },
      }),

      this.notificationsService.createForUser({
        userId: savedPayment.payerId,
        title: 'Litige résolu : paiement voyageur libérable',
        message:
          'Le litige a été résolu en faveur du voyageur. Son versement sera traité par l’équipe ColiTrip.',
        type: NotificationType.DISPUTE,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: Number(savedPayment.amountUsd),
          status: savedPayment.status,
          payoutId: payout.id,
          payoutStatus: payout.status,
          source: 'dispute',
        },
      }),
    ]);

    await this.auditLogsService.logPaymentAction({
      actor: user,
      action: 'released',
      paymentId: savedPayment.id,
      bookingId: booking.id,
      payerId: savedPayment.payerId,
      travelerId: savedPayment.travelerId,
      amountUsd: Number(savedPayment.travelerPayoutUsd),
      reason:
        'Payout voyageur créé au statut PAYABLE après résolution de litige. Aucun transfert automatique effectué.',
      metadata: {
        releaseMode: 'payout_prepared_from_dispute',
        payoutId: payout.id,
        payoutStatus: payout.status,
        source: 'dispute_release',
        disputeResolution: 'release_traveler_payment',
      },
    });

    await this.sendPaymentReleasedEmails(savedPayment, booking);

    return {
      released: true,
      payout,
      booking,
      payment: savedPayment,
    };
  }

  async refundPaidBookingPartiallyFromDispute(
    booking: BookingEntity,
    user: AuthenticatedUser,
    amountUsd: number,
  ) {
    this.validateBookingReleaseAccess(user);

    if (booking.paymentStatus !== BookingPaymentStatus.PAID) {
      throw new BadRequestException(
        `Le remboursement partiel nécessite un paiement au statut paid. Statut actuel : ${booking.paymentStatus}`,
      );
    }

    const payment = await this.paymentsRepository.findOne({
      where: {
        bookingId: booking.id,
        status: PaymentStatus.PAID,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    if (!payment) {
      throw new NotFoundException(
        'Transaction payée introuvable pour cette réservation.',
      );
    }

    const amount = Number(amountUsd);
    const maxAmount = Number(payment.amountUsd);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException(
        'Le montant du remboursement partiel est invalide.',
      );
    }

    // Cumul des remboursements partiels déjà effectués (garde-fou anti
    // sur-remboursement au niveau ColiTrip, en plus du plafond Stripe).
    const existingMetadata = this.toMetadata(payment.metadata);
    const previousPartialRefunds = Array.isArray(
      existingMetadata.partialRefunds,
    )
      ? (existingMetadata.partialRefunds as Array<{ amountUsd?: number }>)
      : [];
    const alreadyRefundedUsd = previousPartialRefunds.reduce(
      (sum, entry) => sum + Number(entry?.amountUsd ?? 0),
      0,
    );
    const remainingRefundableUsd = this.round2Value(maxAmount - alreadyRefundedUsd);

    if (amount >= remainingRefundableUsd) {
      throw new BadRequestException(
        'Le remboursement partiel doit être inférieur au montant restant remboursable. Utilisez la décision remboursement complet.',
      );
    }

    if (!payment.providerPaymentIntentId) {
      throw new BadRequestException(
        'Aucun PaymentIntent Stripe n’est lié à cette transaction. Remboursement partiel automatique impossible.',
      );
    }

    let refund: Stripe.Refund;
    try {
      refund = await this.stripe.refunds.create({
        payment_intent: payment.providerPaymentIntentId,
        amount: Math.round(amount * 100),
        reason: 'requested_by_customer',
        metadata: {
          source: 'coligo_dispute',
          bookingId: booking.id,
          paymentId: payment.id,
          resolvedBy: user.id,
          resolution: 'partial_refund',
          partialRefundUsd: String(amount),
        },
      });
    } catch (error) {
      this.failStripe(error, {
        operation: 'refunds.create(dispute_partial_refund)',
        userMessage:
          'Le remboursement n’a pas pu être effectué pour le moment. Réessayez ou contactez le support.',
        bookingId: booking.id,
        paymentId: payment.id,
      });
    }

    /**
     * BUG-12 — le remboursement partiel doit réduire la part voyageur.
     *
     * Règle produit MVP : le remboursement est prélevé **d'abord sur la part
     * voyageur** ; la marge/commission ColiTrip absorbe le reste s'il dépasse.
     *
     *   nouvelle part = max(ancienne part - montant remboursé, 0)
     *
     * On réduit les DEUX sources de vérité :
     *  - `payment.travelerPayoutUsd` : lu par `getMyWallet` (pending/released) ;
     *  - `booking.travelerPayoutUsd` : lu par la création de payout au release.
     * Sans cela, un montant remboursé resterait payable au voyageur (déficit).
     */
    const nextTravelerPayoutUsd = this.round2Value(
      Math.max(Number(payment.travelerPayoutUsd ?? 0) - amount, 0),
    );

    payment.travelerPayoutUsd = nextTravelerPayoutUsd;
    booking.travelerPayoutUsd = this.round2Value(
      Math.max(Number(booking.travelerPayoutUsd ?? 0) - amount, 0),
    );

    const metadata = this.toMetadata(payment.metadata);
    const partialRefunds = Array.isArray(metadata.partialRefunds)
      ? metadata.partialRefunds
      : [];

    payment.metadata = {
      ...metadata,
      partialRefundedAt: new Date().toISOString(),
      partialRefundedBy: user.id,
      disputeResolution: 'partial_refund',
      partialRefundedTotalUsd: this.round2Value(alreadyRefundedUsd + amount),
      travelerPayoutAfterRefundUsd: nextTravelerPayoutUsd,
      partialRefunds: [
        ...partialRefunds,
        {
          amountUsd: amount,
          stripeRefundId: refund.id,
          stripeRefundStatus: refund.status,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    await this.bookingsRepository.save(booking);
    const savedPayment = await this.paymentsRepository.save(payment);

    await Promise.all([
      this.notificationsService.createForUser({
        userId: savedPayment.payerId,
        title: 'Litige résolu : remboursement partiel',
        message: `Le litige a été résolu avec un remboursement partiel de ${amount.toFixed(
          2,
        )} USD.`,
        type: NotificationType.PAYMENT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: amount,
          status: savedPayment.status,
          stripeRefundId: refund.id,
          source: 'dispute',
        },
      }),

      this.notificationsService.createForUser({
        userId: savedPayment.travelerId,
        title: 'Litige résolu : remboursement partiel',
        message:
          'Le litige a été résolu avec un remboursement partiel accordé à l’expéditeur.',
        type: NotificationType.DISPUTE,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: amount,
          status: savedPayment.status,
          stripeRefundId: refund.id,
          source: 'dispute',
        },
      }),
    ]);

    await this.auditLogsService.logPaymentAction({
      actor: user,
      action: 'partially_refunded',
      paymentId: savedPayment.id,
      bookingId: booking.id,
      payerId: savedPayment.payerId,
      travelerId: savedPayment.travelerId,
      amountUsd: amount,
      reason: 'Remboursement partiel après résolution de litige.',
      metadata: {
        stripeRefundId: refund.id,
        stripeRefundStatus: refund.status,
        source: 'dispute_partial_refund',
        disputeResolution: 'partial_refund',
      },
    });

    await this.sendPaymentPartiallyRefundedEmails(savedPayment, booking, amount);

    return {
      partiallyRefunded: true,
      refund,
      booking,
      payment: savedPayment,
    };
  }

  private async handleCheckoutSessionCompleted(
    session: Stripe.Checkout.Session,
  ) {
    const bookingId =
      session.metadata?.bookingId ?? session.client_reference_id ?? '';

    const paymentId = session.metadata?.paymentId ?? '';

    // Un event `checkout.session.completed` sans référence ColiTrip (event de test
    // Stripe CLI, autre intégration sur le même compte, session orpheline…) doit
    // être **acquitté et ignoré** (HTTP 200), jamais rejeté en 4xx : sinon Stripe
    // retente indéfiniment. Aucune donnée n'est modifiée.
    if (!bookingId) {
      return { received: true, ignored: true, reason: 'no_coligo_booking' };
    }

    const booking = await this.bookingsRepository.findOne({
      where: { id: bookingId },
    });

    if (!booking) {
      return { received: true, ignored: true, reason: 'booking_not_found' };
    }

    const payment = await this.findStripeLinkedPayment(booking.id, paymentId);

    if (!payment) {
      return { received: true, ignored: true, reason: 'payment_not_found' };
    }

    if (session.payment_status !== 'paid') {
      payment.metadata = {
        ...this.toMetadata(payment.metadata),
        stripeCheckoutSessionId: session.id,
        stripePaymentStatus: session.payment_status,
        lastWebhookAt: new Date().toISOString(),
      };

      const savedPayment = await this.paymentsRepository.save(payment);

      return {
        received: true,
        paid: false,
        paymentId: savedPayment.id,
        bookingId: booking.id,
        stripePaymentStatus: session.payment_status,
      };
    }

    const savedPayment = await this.completePaidPayment(payment, booking, {
      providerPaymentIntentId: this.getPaymentIntentId(session),
      metadata: {
        stripeCheckoutSessionId: session.id,
        stripePaymentStatus: session.payment_status,
        stripeMode: 'test',
        simulation: false,
        confirmedBy: 'stripe_webhook',
      },
      paidBy: booking.senderId,
    });

    return {
      received: true,
      paid: true,
      paymentId: savedPayment.id,
      bookingId: booking.id,
      paymentStatus: BookingPaymentStatus.PAID,
    };
  }

  private async findStripeLinkedPayment(bookingId: string, paymentId?: string) {
    if (paymentId) {
      const payment = await this.paymentsRepository.findOne({
        where: { id: paymentId },
      });

      if (payment) {
        return payment;
      }
    }

    return this.paymentsRepository.findOne({
      where: {
        bookingId,
        status: In([
          PaymentStatus.PENDING,
          PaymentStatus.REQUIRES_ACTION,
          PaymentStatus.PAID,
        ]),
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  /**
   * Construit les URL de retour Stripe Checkout selon la plateforme.
   *
   * - `web`    : `${WEB_APP_URL}${SUCCESS/CANCEL_PATH}`. Le chemin par défaut
   *   (`/bookings?payment=...`) préserve le comportement web existant.
   * - `mobile` : deep link `${MOBILE_APP_SCHEME}://payment/...`, à intercepter
   *   par l'app Flutter.
   *
   * Aucune URL n'est codée en dur : tout vient de variables d'environnement
   * (voir `.env.example`), avec des valeurs par défaut de développement.
   */
  private buildCheckoutReturnUrls(platform: 'web' | 'mobile') {
    if (platform === 'mobile') {
      const scheme = process.env.MOBILE_APP_SCHEME?.trim() || 'coligo';

      return {
        successUrl: `${scheme}://payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${scheme}://payment/cancel`,
      };
    }

    const successPath =
      process.env.STRIPE_CHECKOUT_SUCCESS_PATH?.trim() ||
      '/bookings?payment=success';
    const cancelPath =
      process.env.STRIPE_CHECKOUT_CANCEL_PATH?.trim() ||
      '/bookings?payment=cancelled';

    const separator = successPath.includes('?') ? '&' : '?';

    return {
      successUrl: `${this.webAppUrl}${successPath}${separator}session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${this.webAppUrl}${cancelPath}`,
    };
  }

  private async createStripeCheckoutSession(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
    platform: 'web' | 'mobile' = 'web',
  ) {
    const amountUsd = Number(payment.amountUsd);

    if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
      throw new BadRequestException(
        'Cette transaction ne contient aucun montant payable.',
      );
    }

    const amountInCents = Math.round(amountUsd * 100);

    if (amountInCents < 50) {
      throw new BadRequestException(
        'Le montant de paiement est trop faible pour Stripe.',
      );
    }

    const returnUrls = this.buildCheckoutReturnUrls(platform);

    let session: Stripe.Checkout.Session;
    try {
      session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      client_reference_id: booking.id,
      metadata: {
        source: 'coligo',
        bookingId: booking.id,
        paymentId: payment.id,
        senderId: booking.senderId,
        travelerId: booking.travelerId,
        currency: 'usd',
        senderTotalUsd: String(amountUsd),
        platformFixedFeeUsd: String(Number(payment.platformFixedFeeUsd ?? 0)),
        platformCommissionUsd: String(
          Number(payment.platformCommissionUsd ?? 0),
        ),
        platformFeeUsd: String(Number(payment.platformFeeUsd ?? 0)),
        travelerPayoutUsd: String(Number(payment.travelerPayoutUsd ?? 0)),
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: amountInCents,
            product_data: {
              name: 'Livraison ColiTrip',
              description: `Réservation ${booking.id}`,
            },
          },
        },
      ],
      success_url: returnUrls.successUrl,
      cancel_url: returnUrls.cancelUrl,
      });
    } catch (error) {
      this.failStripe(error, {
        operation: 'checkout.sessions.create',
        userMessage:
          'Impossible de préparer le paiement pour le moment. Réessayez dans quelques minutes.',
        bookingId: booking.id,
        paymentId: payment.id,
      });
    }

    if (!session.url) {
      throw new BadRequestException(
        'Stripe n’a pas retourné d’URL de paiement.',
      );
    }

    return {
      sessionId: session.id,
      url: session.url,
    };
  }

  private async completePaidPayment(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
    options: {
      providerPaymentIntentId?: string;
      metadata?: PaymentMetadata;
      paidBy: string;
    },
  ) {
    if (payment.status === PaymentStatus.PAID) {
      return payment;
    }

    payment.status = PaymentStatus.PAID;
    payment.providerPaymentIntentId =
      options.providerPaymentIntentId ?? payment.providerPaymentIntentId;

    payment.metadata = {
      ...this.toMetadata(payment.metadata),
      ...options.metadata,
      paidAt: new Date().toISOString(),
      paidBy: options.paidBy,
    };

    booking.paymentStatus = BookingPaymentStatus.PAID;

    await this.bookingsRepository.save(booking);

    const savedPayment = await this.paymentsRepository.save(payment);

    await Promise.all([
      this.notificationsService.createForUser({
        userId: savedPayment.payerId,
        title: 'Paiement confirmé',
        message: `Votre paiement de ${Number(savedPayment.amountUsd).toFixed(
          2,
        )} USD a été confirmé.`,
        type: NotificationType.PAYMENT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: Number(savedPayment.amountUsd),
          status: savedPayment.status,
        },
      }),

      this.notificationsService.createForUser({
        userId: savedPayment.travelerId,
        title: 'Paiement reçu pour une livraison',
        message:
          'Le paiement de l’expéditeur est confirmé. Vous pouvez poursuivre la livraison.',
        type: NotificationType.PAYMENT,
        data: {
          paymentId: savedPayment.id,
          bookingId: savedPayment.bookingId,
          amountUsd: Number(savedPayment.amountUsd),
          status: savedPayment.status,
        },
      }),
    ]);

    await this.sendPaymentConfirmedEmails(savedPayment, booking);

    return savedPayment;
  }

  private async deductTripCapacityAfterPayment(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
  ) {
    const metadata = this.toMetadata(payment.metadata);

    if (metadata.capacityDeductedAt) {
      return;
    }

    const [trip, parcel] = await Promise.all([
      this.tripsRepository.findOne({
        where: { id: booking.tripId },
      }),
      this.parcelsRepository.findOne({
        where: { id: booking.parcelId },
      }),
    ]);

    if (!trip) {
      throw new NotFoundException('Trajet introuvable pour cette réservation');
    }

    if (!parcel) {
      throw new NotFoundException('Colis introuvable pour cette réservation');
    }

    const parcelWeightKg = Number(parcel.weightKg ?? 0);

    if (!Number.isFinite(parcelWeightKg) || parcelWeightKg <= 0) {
      throw new BadRequestException(
        'Le poids du colis est invalide. Impossible de réduire la capacité du trajet.',
      );
    }

    const currentAvailableWeightKg = Number(trip.availableWeightKg ?? 0);
    const nextAvailableWeightKg = Math.max(
      0,
      Number((currentAvailableWeightKg - parcelWeightKg).toFixed(2)),
    );

    trip.availableWeightKg = nextAvailableWeightKg;

    if (nextAvailableWeightKg > 0) {
      trip.status = TripStatus.PUBLISHED;
    } else {
      trip.status = TripStatus.BOOKED;
    }

    payment.metadata = {
      ...metadata,
      capacityDeductedAt: new Date().toISOString(),
      capacityDeductionBookingId: booking.id,
      deductedWeightKg: parcelWeightKg,
      tripCapacityBeforeKg: currentAvailableWeightKg,
      tripCapacityAfterKg: nextAvailableWeightKg,
    };

    await this.tripsRepository.save(trip);
  }

  private async restoreTripCapacityAfterRefund(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
  ) {
    const metadata = this.toMetadata(payment.metadata);

    if (metadata.capacityRestoredAt) {
      return;
    }

    const [trip, parcel] = await Promise.all([
      this.tripsRepository.findOne({
        where: { id: booking.tripId },
      }),
      this.parcelsRepository.findOne({
        where: { id: booking.parcelId },
      }),
    ]);

    if (!trip) {
      throw new NotFoundException('Trajet introuvable pour cette réservation');
    }

    if (!parcel) {
      throw new NotFoundException('Colis introuvable pour cette réservation');
    }

    const deductedWeightKg = Number(
      metadata.deductedWeightKg ?? parcel.weightKg ?? 0,
    );

    if (!Number.isFinite(deductedWeightKg) || deductedWeightKg <= 0) {
      throw new BadRequestException(
        'Impossible de restaurer la capacité du trajet : poids remboursé invalide.',
      );
    }

    const currentAvailableWeightKg = Number(trip.availableWeightKg ?? 0);
    const nextAvailableWeightKg = Number(
      (currentAvailableWeightKg + deductedWeightKg).toFixed(2),
    );

    trip.availableWeightKg = nextAvailableWeightKg;
    trip.status =
      nextAvailableWeightKg > 0 ? TripStatus.PUBLISHED : TripStatus.BOOKED;

    parcel.status = ParcelStatus.PUBLISHED;

    payment.metadata = {
      ...metadata,
      capacityRestoredAt: new Date().toISOString(),
      restoredWeightKg: deductedWeightKg,
      tripCapacityBeforeRefundKg: currentAvailableWeightKg,
      tripCapacityAfterRefundKg: nextAvailableWeightKg,
    };

    await Promise.all([
      this.tripsRepository.save(trip),
      this.parcelsRepository.save(parcel),
    ]);
  }

  private async sendPaymentPartiallyRefundedEmails(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
    amountUsd: number,
  ) {
    await this.sendPaymentEmailToParticipants(payment, booking, (input) =>
      this.emailsService.sendPaymentRefundedEmail({
        ...input,
        amountUsd,
        status: 'partially_refunded',
      }),
    );
  }

  private async sendPaymentConfirmedEmails(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
  ) {
    await this.sendPaymentEmailToParticipants(payment, booking, (input) =>
      this.emailsService.sendPaymentConfirmedEmail(input),
    );
  }

  private async sendPaymentRefundedEmails(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
  ) {
    await this.sendPaymentEmailToParticipants(payment, booking, (input) =>
      this.emailsService.sendPaymentRefundedEmail(input),
    );
  }

  private async sendPaymentReleasedEmails(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
  ) {
    await this.sendPaymentEmailToParticipants(payment, booking, (input) =>
      this.emailsService.sendPaymentReleasedEmail(input),
    );
  }

  private async sendPaymentEmailToParticipants(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
    send: (input: {
      to: string;
      toUserId: string;
      userFirstName?: string;
      paymentId: string;
      bookingId: string;
      paymentUrl: string;
      amountUsd?: number;
      currency?: string;
      status?: string;
    }) => Promise<unknown>,
  ) {
    try {
      const participants = await this.getPaymentEmailParticipants(payment, booking);

      if (participants.length === 0) {
        return;
      }

      const amountUsd =
        payment.status === PaymentStatus.RELEASED
          ? this.toNumber(payment.travelerPayoutUsd)
          : this.toNumber(payment.amountUsd);

      await Promise.all(
        participants.map((participant) =>
          send({
            to: participant.email,
            toUserId: participant.id,
            userFirstName: participant.firstName,
            paymentId: payment.id,
            bookingId: booking.id,
            paymentUrl: this.buildPaymentUrl(payment.id, booking.id),
            amountUsd,
            currency: 'USD',
            status: payment.status,
          }),
        ),
      );
    } catch {
      return;
    }
  }

  private async getPaymentEmailParticipants(
    payment: PaymentTransactionEntity,
    booking: BookingEntity,
  ) {
    const bookingDetails = await this.findBookingDetailsForEmail(booking.id);

    const userIds = Array.from(
      new Set(
        [
          payment.payerId,
          payment.travelerId,
          booking.senderId,
          booking.travelerId,
          bookingDetails?.sender?.id,
          bookingDetails?.traveler?.id,
        ].filter(Boolean),
      ),
    ) as string[];

    if (userIds.length === 0) {
      return [];
    }

    const users = await this.usersRepository.findBy({
      id: In(userIds),
    });

    const unique = new Map<string, PaymentEmailUser & { email: string }>();

    users.forEach((user) => {
      const email = user.email?.trim();

      if (!email) {
        return;
      }

      unique.set(email.toLowerCase(), {
        id: user.id,
        email,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    });

    return Array.from(unique.values());
  }

  private async findBookingDetailsForEmail(bookingId: string) {
    return this.bookingsRepository.findOne({
      where: {
        id: bookingId,
      },
      relations: {
        parcel: true,
        trip: true,
        sender: true,
        traveler: true,
      },
    }) as Promise<PaymentEmailBookingDetails | null>;
  }

  private buildPaymentUrl(paymentId: string, bookingId: string) {
    const baseUrl =
      process.env.PUBLIC_WEB_APP_URL?.trim() ||
      process.env.STRIPE_WEB_APP_URL?.trim() ||
      'http://localhost:3000';

    return `${baseUrl.replace(
      /\/$/,
      '',
    )}/bookings?bookingId=${bookingId}&paymentId=${paymentId}`;
  }

  private toNumber(value: unknown) {
    const numberValue = Number(value ?? 0);

    if (!Number.isFinite(numberValue)) {
      return 0;
    }

    return numberValue;
  }

  private validateBookingRefundAccess(
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    if (user.role === 'admin') {
      return;
    }

    if (booking.senderId !== user.id && booking.travelerId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas rembourser cette réservation',
      );
    }
  }

  private validateBookingReleaseAccess(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut libérer le paiement voyageur.',
      );
    }
  }

  private validateManualPaymentMarkPaidAccess(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut marquer manuellement un paiement comme payé.',
      );
    }
  }

  private validateBookingPaymentAccess(
    booking: BookingEntity,
    user: AuthenticatedUser,
  ) {
    if (user.role === 'admin') {
      return;
    }

    if (booking.senderId !== user.id) {
      throw new ForbiddenException(
        'Seul l’expéditeur du colis peut initier ce paiement',
      );
    }
  }

  private validateBookingPayable(booking: BookingEntity) {
    if (
      [
        BookingPaymentStatus.PAID,
        BookingPaymentStatus.RELEASED,
        BookingPaymentStatus.REFUNDED,
        BookingPaymentStatus.FAILED,
      ].includes(booking.paymentStatus)
    ) {
      throw new BadRequestException(
        `Cette réservation ne peut pas être payée. Statut paiement actuel : ${booking.paymentStatus}`,
      );
    }

    if (booking.status !== BookingStatus.ACCEPTED) {
      throw new BadRequestException(
        `Le paiement est autorisé seulement après acceptation du booking. Statut actuel : ${booking.status}`,
      );
    }
  }

  private getPaymentIntentId(session: Stripe.Checkout.Session) {
    if (typeof session.payment_intent === 'string') {
      return session.payment_intent;
    }

    return undefined;
  }

  /** Arrondi monétaire à 2 décimales, robuste aux flottants. */
  private round2Value(value: number): number {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  /**
   * Détecte une violation de contrainte d'unicité PostgreSQL (code 23505).
   * Utilisé pour absorber, de façon idempotente, la course concurrente sur la
   * création du payout : la seconde insertion échoue et est traitée comme un
   * versement déjà libéré, sans nouvel effet financier.
   */
  private isUniquePayoutViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const code =
      (error as { code?: string }).code ??
      (error as { driverError?: { code?: string } }).driverError?.code;

    return code === '23505';
  }

  /**
   * Somme (arrondie) des remboursements partiels déjà enregistrés sur un
   * paiement, lue depuis `metadata.partialRefunds`. Sert de garde-fou backend
   * pour qu'un remboursement complet ultérieur ne dépasse jamais le montant
   * réellement encaissé.
   */
  private sumPartialRefundsUsd(payment: PaymentTransactionEntity): number {
    const metadata = this.toMetadata(payment.metadata);
    const partialRefunds = Array.isArray(metadata.partialRefunds)
      ? (metadata.partialRefunds as Array<{ amountUsd?: number }>)
      : [];

    return this.round2Value(
      partialRefunds.reduce(
        (sum, entry) => sum + Number(entry?.amountUsd ?? 0),
        0,
      ),
    );
  }

  private toMetadata(metadata: unknown): PaymentMetadata {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return {};
    }

    return metadata as PaymentMetadata;
  }
}