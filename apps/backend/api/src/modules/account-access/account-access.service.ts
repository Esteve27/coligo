import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  UserAccountStatus,
  UserEntity,
  UserRole,
} from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';

type AccessActor = Pick<AuthenticatedUser, 'id' | 'role'>;

@Injectable()
export class AccountAccessService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  async assertCanCreateParcel(actor: AccessActor, senderId?: string) {
    if (actor.role !== UserRole.ADMIN && senderId && actor.id !== senderId) {
      // Refus d'autorisation (usurpation de compte), pas une erreur de payload.
      throw new ForbiddenException(
        'Vous ne pouvez publier un colis que pour votre propre compte.',
      );
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'PARCEL_CREATE_BLOCKED',
      actionLabel: 'publier un colis',
    });
  }

  async assertCanModifyParcel(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'PARCEL_MODIFICATION_BLOCKED',
      actionLabel: 'modifier ou supprimer un colis',
    });
  }

  async assertCanCreateTrip(actor: AccessActor, travelerId?: string) {
    // Compte unique (PHASE 64-B) : publier un trajet n'exige PLUS un « type de
    // compte » voyageur. Tout compte ColiTrip peut publier un trajet, sous réserve
    // des garde-fous réels ci-dessous : propriété du trajet, statut du compte et
    // vérification KYC (exigence de sécurité pour transporter, pas un type de
    // compte). « traveler » reste un rôle transactionnel, pas un compte séparé.
    if (actor.role !== UserRole.ADMIN && travelerId && actor.id !== travelerId) {
      // Refus d'autorisation (usurpation de compte), pas une erreur de payload.
      throw new ForbiddenException(
        'Vous ne pouvez publier un trajet que pour votre propre compte.',
      );
    }

    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'TRIP_CREATE_BLOCKED',
      actionLabel: 'publier un trajet',
    });

    this.assertKycVerified(user, {
      code: 'TRAVELER_KYC_REQUIRED',
      message:
        'Votre identité doit être vérifiée avant de proposer un trajet.',
    });
  }

  async assertCanModifyTrip(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'TRIP_MODIFICATION_BLOCKED',
      actionLabel: 'modifier ou supprimer un trajet',
    });

    this.assertKycVerified(user, {
      code: 'TRAVELER_KYC_REQUIRED',
      message:
        'Votre identité doit être vérifiée pour gérer vos trajets.',
    });
  }

  async assertCanCreateBooking(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'BOOKING_CREATE_BLOCKED',
      actionLabel: 'créer une réservation',
    });
  }

  async assertTravelerCanReceiveBooking(travelerId?: string) {
    if (!travelerId) {
      throw new BadRequestException(
        'Aucun voyageur n’est associé à ce trajet.',
      );
    }

    const traveler = await this.findUserOrFail(travelerId);

    this.assertAccountCanPerformSensitiveAction(traveler, {
      code: 'TRAVELER_ACCOUNT_BLOCKED',
      actionLabel: 'recevoir une réservation',
    });

    this.assertKycVerified(traveler, {
      code: 'TRAVELER_KYC_REQUIRED',
      message:
        'Le voyageur doit avoir une identité vérifiée avant de recevoir une réservation.',
    });
  }

  async assertTravelerCanAcceptBooking(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'BOOKING_ACCEPT_BLOCKED',
      actionLabel: 'accepter une réservation',
    });

    this.assertKycVerified(user, {
      code: 'TRAVELER_KYC_REQUIRED',
      message:
        'Votre identité doit être vérifiée avant d’accepter une réservation.',
    });
  }

  async assertTravelerCanConfirmDeliveryStep(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'DELIVERY_CONFIRMATION_BLOCKED',
      actionLabel: 'confirmer une étape de livraison',
    });

    this.assertKycVerified(user, {
      code: 'TRAVELER_KYC_REQUIRED',
      message:
        'Votre identité doit être vérifiée pour confirmer les étapes de livraison.',
    });
  }

  async assertCanPay(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'PAYMENT_BLOCKED',
      actionLabel: 'effectuer un paiement',
    });
  }

  async assertTravelerCanReceivePayment(travelerId?: string) {
    if (!travelerId) {
      throw new BadRequestException(
        'Aucun voyageur n’est associé à cette transaction.',
      );
    }

    const traveler = await this.findUserOrFail(travelerId);

    this.assertAccountCanPerformSensitiveAction(traveler, {
      code: 'TRAVELER_PAYMENT_BLOCKED',
      actionLabel: 'recevoir un paiement',
    });

    this.assertKycVerified(traveler, {
      code: 'TRAVELER_KYC_REQUIRED_FOR_PAYOUT',
      message:
        'Le voyageur doit avoir une identité vérifiée avant de recevoir un paiement.',
    });
  }

  async assertCanSendMessage(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'MESSAGE_SEND_BLOCKED',
      actionLabel: 'envoyer un message',
    });
  }

  async assertCanOpenDispute(actor: AccessActor) {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    const user = await this.findUserOrFail(actor.id);

    this.assertAccountCanPerformSensitiveAction(user, {
      code: 'DISPUTE_CREATE_BLOCKED',
      actionLabel: 'ouvrir un litige',
    });
  }

  async findUserOrFail(userId: string) {
    const user = await this.usersRepository.findOne({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable.');
    }

    return user;
  }

  private assertAccountCanPerformSensitiveAction(
    user: UserEntity,
    options: {
      code: string;
      actionLabel: string;
    },
  ) {
    const status = user.accountStatus ?? UserAccountStatus.ACTIVE;

    if (
      status === UserAccountStatus.ACTIVE ||
      status === UserAccountStatus.WATCHLIST
    ) {
      return;
    }

    const until = user.restrictedUntil
      ? ` jusqu’au ${user.restrictedUntil.toLocaleString('fr-CA')}`
      : '';

    if (status === UserAccountStatus.RESTRICTED) {
      throw new ForbiddenException({
        code: options.code,
        status,
        message: `Votre compte est restreint${until}. Vous ne pouvez pas ${options.actionLabel} pour le moment.`,
        reason:
          user.accountRestrictionReason ??
          'Compte restreint par l’équipe ColiTrip.',
      });
    }

    if (status === UserAccountStatus.SUSPENDED) {
      throw new ForbiddenException({
        code: options.code,
        status,
        message: `Votre compte est suspendu${until}. Vous ne pouvez pas ${options.actionLabel} pour le moment.`,
        reason:
          user.accountRestrictionReason ??
          'Compte suspendu par l’équipe ColiTrip.',
      });
    }

    if (status === UserAccountStatus.BANNED) {
      throw new ForbiddenException({
        code: options.code,
        status,
        message: `Votre compte est banni. Vous ne pouvez plus ${options.actionLabel} sur ColiTrip.`,
        reason:
          user.accountRestrictionReason ??
          'Compte banni par l’équipe ColiTrip.',
      });
    }

    throw new ForbiddenException({
      code: options.code,
      status,
      message: `Votre compte ne peut pas ${options.actionLabel} pour le moment.`,
      reason:
        user.accountRestrictionReason ??
        'Accès bloqué par l’équipe ColiTrip.',
    });
  }

  private assertKycVerified(
    user: UserEntity,
    options: {
      code: string;
      message: string;
    },
  ) {
    if (user.isKycVerified) {
      return;
    }

    throw new ForbiddenException({
      code: options.code,
      status: user.accountStatus ?? UserAccountStatus.ACTIVE,
      message: options.message,
      action: 'GO_TO_KYC',
      kycUrl: '/kyc',
    });
  }
}