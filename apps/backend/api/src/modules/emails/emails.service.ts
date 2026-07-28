import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  EmailLogEntity,
  EmailLogStatus,
  EmailLogType,
} from '../../database/entities/email-logs.entity';

type SendEmailInput = {
  type: EmailLogType;
  to: string;
  toUserId?: string;
  subject: string;
  text: string;
  html?: string;
  metadata?: Record<string, unknown>;
};

type SupportTicketEmailInput = {
  to: string;
  toUserId: string;
  userFirstName?: string;
  ticketId: string;
  ticketSubject: string;
  ticketStatus?: string;
  ticketUrl: string;
};

type BookingEmailInput = {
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
};

type PaymentEmailInput = {
  to: string;
  toUserId: string;
  userFirstName?: string;
  paymentId: string;
  bookingId: string;
  paymentUrl: string;
  amountUsd?: number;
  currency?: string;
  status?: string;
};

type DisputeEmailInput = {
  to: string;
  toUserId: string;
  userFirstName?: string;
  disputeId: string;
  bookingId?: string;
  disputeUrl: string;
  reason?: string;
  resolution?: string;
};

type AccountModerationEmailInput = {
  to: string;
  toUserId: string;
  userFirstName?: string;
  status: string;
  reason?: string;
  accountUrl: string;
};

type KycEmailInput = {
  to: string;
  toUserId: string;
  userFirstName?: string;
  kycId: string;
  status: string;
  rejectionReason?: string;
  kycUrl: string;
};

type AdminUserLike = {
  role: string;
};

@Injectable()
export class EmailsService {
  private readonly logger = new Logger(EmailsService.name);

  constructor(
    @InjectRepository(EmailLogEntity)
    private readonly emailLogsRepository: Repository<EmailLogEntity>,
  ) {}

  async sendEmail(input: SendEmailInput) {
    const provider = process.env.EMAIL_PROVIDER?.trim() || 'console';
    const from =
      process.env.EMAIL_FROM?.trim() || 'ColiTrip <no-reply@coligo.local>';

    if (!input.to?.trim()) {
      const skipped = this.emailLogsRepository.create({
        type: input.type,
        status: EmailLogStatus.SKIPPED,
        to: '',
        toUserId: input.toUserId,
        from,
        subject: input.subject,
        text: input.text,
        html: input.html,
        provider,
        error: 'Adresse email destinataire manquante.',
        metadata: input.metadata ?? {},
      });

      return this.emailLogsRepository.save(skipped);
    }

    const emailLog = await this.emailLogsRepository.save(
      this.emailLogsRepository.create({
        type: input.type,
        status: EmailLogStatus.PENDING,
        to: input.to.trim(),
        toUserId: input.toUserId,
        from,
        subject: input.subject.trim(),
        text: input.text.trim(),
        html: input.html?.trim(),
        provider,
        metadata: input.metadata ?? {},
      }),
    );

    try {
      if (provider === 'console') {
        this.sendWithConsole({
          from,
          to: input.to,
          subject: input.subject,
          text: input.text,
          html: input.html,
        });

        // Mode console : rien n'est réellement envoyé. On ne journalise donc
        // jamais « envoyé », sinon le back-office afficherait un faux succès.
        emailLog.status = EmailLogStatus.SKIPPED;
        emailLog.error =
          'Mode console : email affiché dans les logs serveur, aucun envoi réel. Configurez EMAIL_PROVIDER (resend ou brevo) pour envoyer réellement.';

        return this.emailLogsRepository.save(emailLog);
      }

      if (provider === 'resend') {
        const result = await this.sendWithResend({
          from,
          to: input.to,
          subject: input.subject,
          text: input.text,
          html: input.html,
        });

        emailLog.status = EmailLogStatus.SENT;
        emailLog.sentAt = new Date();
        emailLog.providerMessageId = result.id;

        return this.emailLogsRepository.save(emailLog);
      }

      if (provider === 'brevo') {
        const result = await this.sendWithBrevo({
          from,
          to: input.to,
          subject: input.subject,
          text: input.text,
          html: input.html,
        });

        emailLog.status = EmailLogStatus.SENT;
        emailLog.sentAt = new Date();
        emailLog.providerMessageId = result.messageId;

        return this.emailLogsRepository.save(emailLog);
      }

      emailLog.status = EmailLogStatus.SKIPPED;
      emailLog.error = `EMAIL_PROVIDER non supporté : ${provider}`;

      return this.emailLogsRepository.save(emailLog);
    } catch (error) {
      emailLog.status = EmailLogStatus.FAILED;
      emailLog.error =
        error instanceof Error ? error.message : 'Erreur email inconnue.';

      return this.emailLogsRepository.save(emailLog);
    }
  }

  async sendSupportTicketCreatedEmail(input: SupportTicketEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.SUPPORT_TICKET_CREATED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Ticket support créé : ${input.ticketSubject}`,
      text: [
        `${firstName},`,
        '',
        'Votre demande support a bien été créée par ColiTrip Assistance.',
        '',
        `Sujet : ${input.ticketSubject}`,
        `Référence : ${input.ticketId}`,
        '',
        `Vous pouvez suivre votre demande ici : ${input.ticketUrl}`,
        '',
        'L’équipe ColiTrip vous répondra dès que possible.',
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Votre ticket support a été créé',
        intro:
          'Votre demande support a bien été créée par ColiTrip Assistance.',
        rows: [
          ['Sujet', input.ticketSubject],
          ['Référence', input.ticketId],
        ],
        ctaLabel: 'Voir mon ticket',
        ctaUrl: input.ticketUrl,
      }),
      metadata: {
        ticketId: input.ticketId,
        ticketSubject: input.ticketSubject,
        ticketUrl: input.ticketUrl,
      },
    });
  }

  async sendSupportTicketReplyEmail(input: SupportTicketEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.SUPPORT_TICKET_REPLIED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Réponse du support : ${input.ticketSubject}`,
      text: [
        `${firstName},`,
        '',
        'Le support ColiTrip a répondu à votre ticket.',
        '',
        `Sujet : ${input.ticketSubject}`,
        `Référence : ${input.ticketId}`,
        '',
        `Consultez la réponse ici : ${input.ticketUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Le support ColiTrip vous a répondu',
        intro: 'Une réponse a été ajoutée à votre ticket support.',
        rows: [
          ['Sujet', input.ticketSubject],
          ['Référence', input.ticketId],
        ],
        ctaLabel: 'Lire la réponse',
        ctaUrl: input.ticketUrl,
      }),
      metadata: {
        ticketId: input.ticketId,
        ticketSubject: input.ticketSubject,
        ticketUrl: input.ticketUrl,
      },
    });
  }

  async sendSupportTicketStatusUpdatedEmail(input: SupportTicketEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const status = input.ticketStatus ?? 'mis à jour';

    return this.sendEmail({
      type: EmailLogType.SUPPORT_TICKET_STATUS_UPDATED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Ticket support ${status} : ${input.ticketSubject}`,
      text: [
        `${firstName},`,
        '',
        `Votre ticket support est maintenant : ${status}.`,
        '',
        `Sujet : ${input.ticketSubject}`,
        `Référence : ${input.ticketId}`,
        '',
        `Voir le ticket : ${input.ticketUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Votre ticket support a été mis à jour',
        intro: `Votre ticket est maintenant : ${status}.`,
        rows: [
          ['Sujet', input.ticketSubject],
          ['Statut', status],
          ['Référence', input.ticketId],
        ],
        ctaLabel: 'Voir mon ticket',
        ctaUrl: input.ticketUrl,
      }),
      metadata: {
        ticketId: input.ticketId,
        ticketSubject: input.ticketSubject,
        ticketStatus: input.ticketStatus,
        ticketUrl: input.ticketUrl,
      },
    });
  }

  async sendBookingCreatedEmail(input: BookingEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const amount = this.formatUsd(input.amountUsd, input.currency);

    return this.sendEmail({
      type: EmailLogType.BOOKING_CREATED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Réservation créée`,
      text: [
        `${firstName},`,
        '',
        'Votre réservation ColiTrip a bien été créée.',
        '',
        `Référence réservation : ${input.bookingId}`,
        `Colis : ${input.parcelTitle ?? '—'}`,
        `Trajet : ${input.tripRoute ?? '—'}`,
        `Montant estimé : ${amount}`,
        '',
        `Voir la réservation : ${input.bookingUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Réservation créée',
        intro:
          'Votre demande de réservation a bien été enregistrée. Le voyageur pourra maintenant l’accepter ou la traiter selon le parcours ColiTrip.',
        rows: [
          ['Réservation', input.bookingId],
          ['Colis', input.parcelTitle ?? '—'],
          ['Trajet', input.tripRoute ?? '—'],
          ['Montant', amount],
        ],
        ctaLabel: 'Voir ma réservation',
        ctaUrl: input.bookingUrl,
      }),
      metadata: this.buildBookingMetadata(input),
    });
  }

  async sendBookingAcceptedEmail(input: BookingEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const amount = this.formatUsd(input.amountUsd, input.currency);

    return this.sendEmail({
      type: EmailLogType.BOOKING_ACCEPTED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Réservation acceptée`,
      text: [
        `${firstName},`,
        '',
        'Votre réservation ColiTrip a été acceptée.',
        '',
        `Référence réservation : ${input.bookingId}`,
        `Colis : ${input.parcelTitle ?? '—'}`,
        `Trajet : ${input.tripRoute ?? '—'}`,
        `Montant à payer : ${amount}`,
        '',
        `Voir la réservation : ${input.bookingUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Réservation acceptée',
        intro:
          'Bonne nouvelle : votre réservation a été acceptée. Vous pouvez maintenant suivre les prochaines étapes depuis votre espace ColiTrip.',
        rows: [
          ['Réservation', input.bookingId],
          ['Colis', input.parcelTitle ?? '—'],
          ['Trajet', input.tripRoute ?? '—'],
          ['Montant', amount],
        ],
        ctaLabel: 'Voir ma réservation',
        ctaUrl: input.bookingUrl,
      }),
      metadata: this.buildBookingMetadata(input),
    });
  }

  async sendBookingPaidEmail(input: BookingEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const amount = this.formatUsd(input.amountUsd, input.currency);

    return this.sendEmail({
      type: EmailLogType.BOOKING_PAID,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Réservation payée`,
      text: [
        `${firstName},`,
        '',
        'Le paiement de votre réservation ColiTrip est confirmé.',
        '',
        `Référence réservation : ${input.bookingId}`,
        `Montant payé : ${amount}`,
        `Colis : ${input.parcelTitle ?? '—'}`,
        `Trajet : ${input.tripRoute ?? '—'}`,
        '',
        `Voir la réservation : ${input.bookingUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Paiement confirmé',
        intro:
          'Le paiement de votre réservation a été confirmé. Le voyageur peut maintenant poursuivre le transport selon le processus ColiTrip.',
        rows: [
          ['Réservation', input.bookingId],
          ['Montant payé', amount],
          ['Colis', input.parcelTitle ?? '—'],
          ['Trajet', input.tripRoute ?? '—'],
        ],
        ctaLabel: 'Voir ma réservation',
        ctaUrl: input.bookingUrl,
      }),
      metadata: this.buildBookingMetadata(input),
    });
  }

  async sendBookingDeliveredEmail(input: BookingEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.BOOKING_DELIVERED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Livraison confirmée`,
      text: [
        `${firstName},`,
        '',
        'La livraison liée à votre réservation ColiTrip a été confirmée.',
        '',
        `Référence réservation : ${input.bookingId}`,
        `Colis : ${input.parcelTitle ?? '—'}`,
        `Trajet : ${input.tripRoute ?? '—'}`,
        '',
        `Voir la réservation : ${input.bookingUrl}`,
        '',
        'Merci d’utiliser ColiTrip.',
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Livraison confirmée',
        intro:
          'La livraison a été confirmée. Vous pouvez consulter le détail de la réservation et laisser un avis si cette option est disponible.',
        rows: [
          ['Réservation', input.bookingId],
          ['Colis', input.parcelTitle ?? '—'],
          ['Trajet', input.tripRoute ?? '—'],
        ],
        ctaLabel: 'Voir ma réservation',
        ctaUrl: input.bookingUrl,
      }),
      metadata: this.buildBookingMetadata(input),
    });
  }

  async sendBookingCancelledEmail(input: BookingEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.BOOKING_CANCELLED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Réservation annulée`,
      text: [
        `${firstName},`,
        '',
        'Votre réservation ColiTrip a été annulée.',
        '',
        `Référence réservation : ${input.bookingId}`,
        `Colis : ${input.parcelTitle ?? '—'}`,
        `Trajet : ${input.tripRoute ?? '—'}`,
        `Statut paiement : ${input.paymentStatus ?? '—'}`,
        '',
        `Voir la réservation : ${input.bookingUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Réservation annulée',
        intro:
          'Votre réservation a été annulée. Si un paiement était déjà effectué, les règles de remboursement ColiTrip s’appliquent selon le statut du dossier.',
        rows: [
          ['Réservation', input.bookingId],
          ['Colis', input.parcelTitle ?? '—'],
          ['Trajet', input.tripRoute ?? '—'],
          ['Paiement', input.paymentStatus ?? '—'],
        ],
        ctaLabel: 'Voir la réservation',
        ctaUrl: input.bookingUrl,
      }),
      metadata: this.buildBookingMetadata(input),
    });
  }

  async sendPaymentConfirmedEmail(input: PaymentEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const amount = this.formatUsd(input.amountUsd, input.currency);

    return this.sendEmail({
      type: EmailLogType.PAYMENT_CONFIRMED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Paiement confirmé`,
      text: [
        `${firstName},`,
        '',
        'Votre paiement ColiTrip a été confirmé.',
        '',
        `Référence paiement : ${input.paymentId}`,
        `Référence réservation : ${input.bookingId}`,
        `Montant : ${amount}`,
        '',
        `Voir le paiement : ${input.paymentUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Paiement confirmé',
        intro:
          'Votre paiement a été validé. Vous pouvez consulter les détails depuis votre espace ColiTrip.',
        rows: [
          ['Paiement', input.paymentId],
          ['Réservation', input.bookingId],
          ['Montant', amount],
        ],
        ctaLabel: 'Voir le paiement',
        ctaUrl: input.paymentUrl,
      }),
      metadata: this.buildPaymentMetadata(input),
    });
  }

  async sendPaymentRefundedEmail(input: PaymentEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const amount = this.formatUsd(input.amountUsd, input.currency);

    return this.sendEmail({
      type: EmailLogType.PAYMENT_REFUNDED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Remboursement confirmé`,
      text: [
        `${firstName},`,
        '',
        'Un remboursement a été initié pour votre paiement ColiTrip.',
        '',
        `Référence paiement : ${input.paymentId}`,
        `Référence réservation : ${input.bookingId}`,
        `Montant : ${amount}`,
        '',
        `Voir le paiement : ${input.paymentUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Remboursement confirmé',
        intro:
          'Un remboursement a été initié. Selon le fournisseur de paiement, le délai d’apparition sur le compte peut varier.',
        rows: [
          ['Paiement', input.paymentId],
          ['Réservation', input.bookingId],
          ['Montant', amount],
        ],
        ctaLabel: 'Voir le paiement',
        ctaUrl: input.paymentUrl,
      }),
      metadata: this.buildPaymentMetadata(input),
    });
  }

  async sendPaymentReleasedEmail(input: PaymentEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const amount = this.formatUsd(input.amountUsd, input.currency);

    return this.sendEmail({
      type: EmailLogType.PAYMENT_RELEASED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Paiement voyageur libérable`,
      text: [
        `${firstName},`,
        '',
        'Le paiement voyageur lié à cette réservation est désormais libérable.',
        'Le versement sera traité par l’équipe ColiTrip. Aucun transfert automatique n’est effectué.',
        '',
        `Référence paiement : ${input.paymentId}`,
        `Référence réservation : ${input.bookingId}`,
        `Montant : ${amount}`,
        '',
        `Voir le paiement : ${input.paymentUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Paiement voyageur libérable',
        intro:
          'Le paiement est désormais libérable après validation du processus ColiTrip. Le versement sera traité par l’équipe ColiTrip.',
        rows: [
          ['Paiement', input.paymentId],
          ['Réservation', input.bookingId],
          ['Montant', amount],
        ],
        ctaLabel: 'Voir le paiement',
        ctaUrl: input.paymentUrl,
      }),
      metadata: this.buildPaymentMetadata(input),
    });
  }

  async sendDisputeOpenedEmail(input: DisputeEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.DISPUTE_OPENED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Litige ouvert`,
      text: [
        `${firstName},`,
        '',
        'Un litige a été ouvert sur ColiTrip.',
        '',
        `Référence litige : ${input.disputeId}`,
        `Réservation : ${input.bookingId ?? '—'}`,
        `Motif : ${input.reason ?? '—'}`,
        '',
        `Voir le litige : ${input.disputeUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Litige ouvert',
        intro:
          'Un litige a été ouvert. L’équipe ColiTrip pourra examiner les informations liées au dossier.',
        rows: [
          ['Litige', input.disputeId],
          ['Réservation', input.bookingId ?? '—'],
          ['Motif', input.reason ?? '—'],
        ],
        ctaLabel: 'Voir le litige',
        ctaUrl: input.disputeUrl,
      }),
      metadata: {
        disputeId: input.disputeId,
        bookingId: input.bookingId,
        reason: input.reason,
        disputeUrl: input.disputeUrl,
      },
    });
  }

  async sendDisputeResolvedEmail(input: DisputeEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.DISPUTE_RESOLVED,
      to: input.to,
      toUserId: input.toUserId,
      subject: `ColiTrip — Litige résolu`,
      text: [
        `${firstName},`,
        '',
        'Un litige ColiTrip a été résolu.',
        '',
        `Référence litige : ${input.disputeId}`,
        `Réservation : ${input.bookingId ?? '—'}`,
        `Décision : ${input.resolution ?? '—'}`,
        '',
        `Voir le litige : ${input.disputeUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Litige résolu',
        intro:
          'Une décision a été appliquée au litige. Vous pouvez consulter le détail depuis votre espace ColiTrip.',
        rows: [
          ['Litige', input.disputeId],
          ['Réservation', input.bookingId ?? '—'],
          ['Décision', input.resolution ?? '—'],
        ],
        ctaLabel: 'Voir le litige',
        ctaUrl: input.disputeUrl,
      }),
      metadata: {
        disputeId: input.disputeId,
        bookingId: input.bookingId,
        resolution: input.resolution,
        disputeUrl: input.disputeUrl,
      },
    });
  }

  async sendKycApprovedEmail(input: KycEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: EmailLogType.SYSTEM,
      to: input.to,
      toUserId: input.toUserId,
      subject: 'ColiTrip — Vérification KYC approuvée',
      text: [
        `${firstName},`,
        '',
        "Votre vérification d'identité ColiTrip a été approuvée.",
        '',
        `Référence KYC : ${input.kycId}`,
        `Statut : ${input.status}`,
        '',
        `Voir mon espace : ${input.kycUrl}`,
        '',
        'Vous pouvez maintenant utiliser les fonctionnalités nécessitant une identité vérifiée.',
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Vérification KYC approuvée',
        intro:
          "Votre vérification d'identité ColiTrip a été approuvée. Vous pouvez maintenant utiliser les fonctionnalités nécessitant une identité vérifiée.",
        rows: [
          ['Référence KYC', input.kycId],
          ['Statut', input.status],
        ],
        ctaLabel: 'Voir mon espace',
        ctaUrl: input.kycUrl,
      }),
      metadata: {
        kind: 'kyc_approved',
        kycId: input.kycId,
        status: input.status,
        kycUrl: input.kycUrl,
      },
    });
  }

  async sendKycRejectedEmail(input: KycEmailInput) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';
    const reason = input.rejectionReason?.trim() || 'Raison non précisée';

    return this.sendEmail({
      type: EmailLogType.SYSTEM,
      to: input.to,
      toUserId: input.toUserId,
      subject: 'ColiTrip — Vérification KYC rejetée',
      text: [
        `${firstName},`,
        '',
        "Votre vérification d'identité ColiTrip a été rejetée.",
        '',
        `Référence KYC : ${input.kycId}`,
        `Statut : ${input.status}`,
        `Raison : ${reason}`,
        '',
        `Voir mon espace : ${input.kycUrl}`,
        '',
        'Vous pouvez soumettre une nouvelle vérification avec des informations corrigées.',
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: 'Vérification KYC rejetée',
        intro:
          "Votre vérification d'identité ColiTrip a été rejetée. Consultez la raison indiquée et soumettez une nouvelle demande corrigée.",
        rows: [
          ['Référence KYC', input.kycId],
          ['Statut', input.status],
          ['Raison', reason],
        ],
        ctaLabel: 'Voir mon espace',
        ctaUrl: input.kycUrl,
      }),
      metadata: {
        kind: 'kyc_rejected',
        kycId: input.kycId,
        status: input.status,
        rejectionReason: reason,
        kycUrl: input.kycUrl,
      },
    });
  }

  async sendAccountRestrictedEmail(input: AccountModerationEmailInput) {
    return this.sendAccountModerationEmail({
      ...input,
      type: EmailLogType.ACCOUNT_RESTRICTED,
      title: 'Compte restreint',
      subject: 'ColiTrip — Votre compte est restreint',
      intro:
        'Votre compte ColiTrip a été restreint. Certaines actions peuvent être temporairement bloquées.',
    });
  }

  async sendAccountSuspendedEmail(input: AccountModerationEmailInput) {
    return this.sendAccountModerationEmail({
      ...input,
      type: EmailLogType.ACCOUNT_SUSPENDED,
      title: 'Compte suspendu',
      subject: 'ColiTrip — Votre compte est suspendu',
      intro:
        'Votre compte ColiTrip a été suspendu. Vous pouvez consulter votre espace ou contacter le support si nécessaire.',
    });
  }

  async sendAccountReactivatedEmail(input: AccountModerationEmailInput) {
    return this.sendAccountModerationEmail({
      ...input,
      type: EmailLogType.ACCOUNT_REACTIVATED,
      title: 'Compte réactivé',
      subject: 'ColiTrip — Votre compte est réactivé',
      intro:
        'Votre compte ColiTrip a été réactivé. Vous pouvez reprendre vos actions normalement selon votre rôle.',
    });
  }

  async findAllForAdmin(user: AdminUserLike) {
    this.validateAdmin(user);

    return this.emailLogsRepository.find({
      order: {
        createdAt: 'DESC',
      },
      take: 300,
    });
  }

  async getStatsForAdmin(user: AdminUserLike) {
    this.validateAdmin(user);

    const [total, sent, failed, pending, skipped] = await Promise.all([
      this.emailLogsRepository.count(),
      this.emailLogsRepository.count({
        where: {
          status: EmailLogStatus.SENT,
        },
      }),
      this.emailLogsRepository.count({
        where: {
          status: EmailLogStatus.FAILED,
        },
      }),
      this.emailLogsRepository.count({
        where: {
          status: EmailLogStatus.PENDING,
        },
      }),
      this.emailLogsRepository.count({
        where: {
          status: EmailLogStatus.SKIPPED,
        },
      }),
    ]);

    return {
      total,
      sent,
      failed,
      pending,
      skipped,
    };
  }

  private validateAdmin(user: AdminUserLike) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut consulter les emails.',
      );
    }
  }

  private sendWithConsole(input: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
  }) {
    this.logger.log('========== EMAIL COLIGO ==========');
    this.logger.log(`From: ${input.from}`);
    this.logger.log(`To: ${input.to}`);
    this.logger.log(`Subject: ${input.subject}`);
    this.logger.log(input.text);
    this.logger.log('==================================');
  }

  private async sendWithResend(input: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
  }) {
    const apiKey = process.env.RESEND_API_KEY?.trim();

    if (!apiKey) {
      throw new Error('RESEND_API_KEY est manquant.');
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: input.from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });

    const data = (await response.json()) as { id?: string; message?: string };

    if (!response.ok) {
      throw new Error(data.message ?? 'Erreur Resend.');
    }

    return {
      id: data.id ?? '',
    };
  }

  private async sendWithBrevo(input: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
  }) {
    const apiKey = process.env.BREVO_API_KEY?.trim();

    if (!apiKey) {
      throw new Error('BREVO_API_KEY est manquant.');
    }

    const senderEmail = this.extractEmail(input.from);
    const senderName = this.extractName(input.from);

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [
          {
            email: input.to,
          },
        ],
        subject: input.subject,
        textContent: input.text,
        htmlContent: input.html,
      }),
    });

    const data = (await response.json()) as {
      messageId?: string;
      message?: string;
    };

    if (!response.ok) {
      throw new Error(data.message ?? 'Erreur Brevo.');
    }

    return {
      messageId: data.messageId ?? '',
    };
  }

  private async sendAccountModerationEmail(
    input: AccountModerationEmailInput & {
      type: EmailLogType;
      title: string;
      subject: string;
      intro: string;
    },
  ) {
    const firstName = input.userFirstName?.trim() || 'Bonjour';

    return this.sendEmail({
      type: input.type,
      to: input.to,
      toUserId: input.toUserId,
      subject: input.subject,
      text: [
        `${firstName},`,
        '',
        input.intro,
        '',
        `Statut : ${input.status}`,
        `Motif : ${input.reason ?? '—'}`,
        '',
        `Voir mon espace : ${input.accountUrl}`,
        '',
        'ColiTrip',
      ].join('\n'),
      html: this.renderBasicEmail({
        title: input.title,
        intro: input.intro,
        rows: [
          ['Statut', input.status],
          ['Motif', input.reason ?? '—'],
        ],
        ctaLabel: 'Voir mon espace',
        ctaUrl: input.accountUrl,
      }),
      metadata: {
        status: input.status,
        reason: input.reason,
        accountUrl: input.accountUrl,
      },
    });
  }

  private buildBookingMetadata(input: BookingEmailInput) {
    return {
      bookingId: input.bookingId,
      bookingUrl: input.bookingUrl,
      parcelTitle: input.parcelTitle,
      tripRoute: input.tripRoute,
      amountUsd: input.amountUsd,
      currency: input.currency,
      status: input.status,
      paymentStatus: input.paymentStatus,
    };
  }

  private buildPaymentMetadata(input: PaymentEmailInput) {
    return {
      paymentId: input.paymentId,
      bookingId: input.bookingId,
      paymentUrl: input.paymentUrl,
      amountUsd: input.amountUsd,
      currency: input.currency,
      status: input.status,
    };
  }

  private formatUsd(amount?: number, currency = 'USD') {
    const value = Number(amount ?? 0);

    if (!Number.isFinite(value) || value <= 0) {
      return `— ${currency}`;
    }

    return `${value.toFixed(2)} ${currency}`;
  }

  private extractEmail(value: string) {
    const match = value.match(/<([^>]+)>/);

    if (match?.[1]) {
      return match[1];
    }

    return value;
  }

  private extractName(value: string) {
    const match = value.match(/^([^<]+)</);

    if (match?.[1]) {
      return match[1].trim();
    }

    return 'ColiTrip';
  }

  private renderBasicEmail(input: {
    title: string;
    intro: string;
    rows: Array<[string, string]>;
    ctaLabel: string;
    ctaUrl: string;
  }) {
    const rows = input.rows
      .map(
        ([label, value]) => `
          <tr>
            <td style="padding:10px 0;color:#64748b;font-weight:700;">${this.escapeHtml(label)}</td>
            <td style="padding:10px 0;color:#0f172a;font-weight:800;text-align:right;">${this.escapeHtml(value)}</td>
          </tr>
        `,
      )
      .join('');

    return `
      <div style="margin:0;padding:0;background:#f4f9ff;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
        <div style="max-width:620px;margin:0 auto;padding:32px 16px;">
          <div style="background:linear-gradient(135deg,#0f6fd6,#11b5d8);border-radius:26px;padding:28px;color:#ffffff;">
            <div style="font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;opacity:.9;">ColiTrip</div>
            <h1 style="margin:12px 0 0;font-size:30px;line-height:1.05;">${this.escapeHtml(input.title)}</h1>
          </div>

          <div style="background:#ffffff;border:1px solid #dbeafe;border-radius:24px;margin-top:18px;padding:26px;">
            <p style="font-size:16px;line-height:1.6;margin:0 0 18px;">${this.escapeHtml(input.intro)}</p>

            <table style="width:100%;border-collapse:collapse;margin:18px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;">
              ${rows}
            </table>

            <a href="${this.escapeHtml(input.ctaUrl)}" style="display:inline-block;background:linear-gradient(135deg,#0f6fd6,#11b5d8);color:#ffffff;text-decoration:none;font-weight:800;border-radius:999px;padding:14px 22px;">
              ${this.escapeHtml(input.ctaLabel)}
            </a>

            <p style="font-size:13px;color:#64748b;line-height:1.6;margin:22px 0 0;">
              Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br />
              ${this.escapeHtml(input.ctaUrl)}
            </p>
          </div>

          <p style="font-size:12px;color:#64748b;text-align:center;margin:18px 0 0;">
            Message automatique envoyé par ColiTrip.
          </p>
        </div>
      </div>
    `;
  }

  private escapeHtml(value: string) {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }
}