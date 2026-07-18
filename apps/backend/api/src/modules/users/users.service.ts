import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { RefreshTokenEntity } from '../../database/entities/refresh-tokens.entity';
import { ReviewEntity } from '../../database/entities/reviews.entity';
import {
  UserAccountStatus,
  UserEntity,
  UserRole,
} from '../../database/entities/users.entity';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { EmailsService } from '../emails/emails.service';
import { DeleteAccountDto } from '../auth/dto/delete-account.dto';
import { ModerateUserDto } from './dto/moderate-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    @InjectRepository(ReviewEntity)
    private readonly reviewsRepository: Repository<ReviewEntity>,

    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokensRepository: Repository<RefreshTokenEntity>,

    private readonly auditLogsService: AuditLogsService,

    private readonly emailsService: EmailsService,
  ) {}

  /**
   * Suppression de compte « soft » et conforme :
   * - PII anonymisées (email, nom, téléphone) ;
   * - `deletedAt` renseigné, statut `banned` (login refusé par le service auth) ;
   * - refresh tokens révoqués ;
   * - AUCUNE donnée financière supprimée (réservations, paiements, payouts,
   *   litiges restent pour l'audit comptable/légal).
   */
  async deleteMyAccount(actor: AuthenticatedUser, dto: DeleteAccountDto) {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: actor.id })
      .getOne();

    if (!user || user.deletedAt) {
      throw new NotFoundException('Compte introuvable.');
    }

    // Confirmation par mot de passe (obligatoire tant que l'utilisateur en a un).
    if (user.passwordHash) {
      if (!dto.password) {
        throw new BadRequestException(
          'Le mot de passe est requis pour supprimer le compte.',
        );
      }

      const passwordMatches = await bcrypt.compare(
        dto.password,
        user.passwordHash,
      );

      if (!passwordMatches) {
        throw new ForbiddenException('Mot de passe incorrect.');
      }
    }

    // Protection : ne pas supprimer le dernier administrateur actif.
    if (user.role === UserRole.ADMIN) {
      const activeAdmins = await this.usersRepository
        .createQueryBuilder('user')
        .where('user.role = :role', { role: UserRole.ADMIN })
        .andWhere('user.deletedAt IS NULL')
        .getCount();

      if (activeAdmins <= 1) {
        throw new BadRequestException(
          'Impossible de supprimer le dernier administrateur.',
        );
      }
    }

    const now = new Date();
    const anonymizedEmail = `deleted+${user.id}@coligo.invalid`;

    user.deletedAt = now;
    user.accountStatus = UserAccountStatus.BANNED;
    user.email = anonymizedEmail;
    user.firstName = 'Compte';
    user.lastName = 'supprimé';
    user.phone = null as unknown as undefined;
    // Mot de passe rendu inutilisable (hash aléatoire non dérivable).
    user.passwordHash = await bcrypt.hash(`deleted-${user.id}-${now.getTime()}`, 10);

    await this.usersRepository.save(user);

    // Révocation de toutes les sessions actives.
    await this.refreshTokensRepository
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ revokedAt: now })
      .where('userId = :userId', { userId: user.id })
      .andWhere('revokedAt IS NULL')
      .execute();

    return {
      success: true,
      message:
        'Votre compte a été supprimé. Vos données personnelles ont été anonymisées.',
    };
  }

  async findByEmail(email: string) {
    return this.usersRepository.findOne({
      where: { email },
    });
  }

  async findByEmailWithPassword(email: string): Promise<UserEntity | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  async create(data: Partial<UserEntity>) {
    const user = this.usersRepository.create(data);
    return this.usersRepository.save(user);
  }

  async findAll(actor: AuthenticatedUser) {
    if (actor.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut consulter la liste des utilisateurs.',
      );
    }

    const users = await this.usersRepository.find({
      order: { createdAt: 'DESC' },
    });

    return users.map((user) => this.toSafeUser(user));
  }

  async findOne(id: string, actor: AuthenticatedUser) {
    this.validateSelfOrAdmin(actor, id);

    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    return this.toSafeUser(user);
  }

  async findPublicProfile(id: string) {
    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    if (user.accountStatus === UserAccountStatus.BANNED) {
      throw new NotFoundException('Profil public introuvable');
    }

    const stats = await this.reviewsRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'averageRating')
      .addSelect('COUNT(review.id)', 'reviewCount')
      .where('review.targetUserId = :userId', { userId: id })
      .getRawOne<{
        averageRating: string | null;
        reviewCount: string;
      }>();

    const latestReviews = await this.reviewsRepository.find({
      where: {
        targetUserId: id,
      },
      order: {
        createdAt: 'DESC',
      },
      take: 3,
    });

    const averageRating = Number(stats?.averageRating ?? 0);
    const reviewCount = Number(stats?.reviewCount ?? 0);

    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      country: user.country,
      city: user.city,
      trustScore: user.trustScore,
      trustLevel: user.trustLevel,
      accountStatus: user.accountStatus,
      isEmailVerified: user.isEmailVerified,
      isKycVerified: user.isKycVerified,
      reputation: {
        averageRating: Number.isFinite(averageRating)
          ? Number(averageRating.toFixed(2))
          : 0,
        reviewCount,
        latestReviews: latestReviews.map((review) => ({
          id: review.id,
          bookingId: review.bookingId,
          reviewerId: review.reviewerId,
          rating: review.rating,
          comment: review.comment,
          type: review.type,
          createdAt: review.createdAt,
        })),
      },
    };
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthenticatedUser) {
    this.validateSelfOrAdmin(actor, id);

    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    const safeDto =
      actor.role === 'admin' ? dto : this.sanitizeUpdateDtoForNonAdmin(dto);

    Object.assign(user, safeDto);

    const updatedUser = await this.usersRepository.save(user);

    return this.toSafeUser(updatedUser);
  }

  async moderateUser(
    id: string,
    dto: ModerateUserDto,
    adminUser: AuthenticatedUser,
  ) {
    this.validateAdmin(adminUser);

    if (id === adminUser.id && dto.status === UserAccountStatus.BANNED) {
      throw new BadRequestException(
        'Un administrateur ne peut pas bannir son propre compte.',
      );
    }

    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    const previousStatus = user.accountStatus ?? UserAccountStatus.ACTIVE;

    user.accountStatus = dto.status;
    user.accountModeratedById = adminUser.id;
    user.accountModeratedAt = new Date();

    if (dto.status === UserAccountStatus.ACTIVE) {
      user.accountRestrictionReason = undefined;
      user.accountModerationNote = dto.adminNote?.trim() || undefined;
      user.restrictedUntil = undefined;
    } else {
      user.accountRestrictionReason =
        dto.reason?.trim() || this.getDefaultRestrictionReason(dto.status);
      user.accountModerationNote = dto.adminNote?.trim() || undefined;
      user.restrictedUntil = this.resolveRestrictedUntil(dto);
    }

    const updatedUser = await this.usersRepository.save(user);

    await this.auditLogsService.logUserModeration({
      actor: adminUser,
      targetUser: updatedUser,
      previousStatus,
      nextStatus: dto.status,
      reason: updatedUser.accountRestrictionReason,
      adminNote: updatedUser.accountModerationNote,
      restrictedUntil: updatedUser.restrictedUntil,
    });

    await this.sendAccountModerationEmailIfNeeded(
      updatedUser,
      previousStatus,
    );

    return this.toSafeUser(updatedUser);
  }

  private sanitizeUpdateDtoForNonAdmin(dto: UpdateUserDto): UpdateUserDto {
    const { role, email, trustScore, isEmailVerified, isKycVerified, ...allowedFields } =
      dto;

    return allowedFields;
  }

  private validateSelfOrAdmin(actor: AuthenticatedUser, targetId: string) {
    if (actor.role === 'admin') {
      return;
    }

    if (actor.id !== targetId) {
      throw new ForbiddenException(
        'Vous ne pouvez pas accéder à ce compte utilisateur.',
      );
    }
  }

  private async sendAccountModerationEmailIfNeeded(
    user: UserEntity,
    previousStatus: UserAccountStatus,
  ) {
    if (previousStatus === user.accountStatus) {
      return;
    }

    if (!user.email?.trim()) {
      return;
    }

    const emailInput = {
      to: user.email,
      toUserId: user.id,
      userFirstName: user.firstName,
      status: this.getAccountStatusLabel(user.accountStatus),
      reason: user.accountRestrictionReason,
      accountUrl: this.buildAccountUrl(),
    };

    if (user.accountStatus === UserAccountStatus.ACTIVE) {
      await this.emailsService.sendAccountReactivatedEmail(emailInput);
      return;
    }

    if (
      user.accountStatus === UserAccountStatus.RESTRICTED ||
      user.accountStatus === UserAccountStatus.WATCHLIST
    ) {
      await this.emailsService.sendAccountRestrictedEmail(emailInput);
      return;
    }

    if (
      user.accountStatus === UserAccountStatus.SUSPENDED ||
      user.accountStatus === UserAccountStatus.BANNED
    ) {
      await this.emailsService.sendAccountSuspendedEmail(emailInput);
    }
  }

  private buildAccountUrl() {
    const baseUrl =
      process.env.PUBLIC_WEB_APP_URL?.trim() || 'http://localhost:3000';

    return `${baseUrl.replace(/\/$/, '')}/account`;
  }

  private getAccountStatusLabel(status: UserAccountStatus) {
    const labels: Record<UserAccountStatus, string> = {
      [UserAccountStatus.ACTIVE]: 'actif',
      [UserAccountStatus.WATCHLIST]: 'sous surveillance',
      [UserAccountStatus.RESTRICTED]: 'restreint',
      [UserAccountStatus.SUSPENDED]: 'suspendu',
      [UserAccountStatus.BANNED]: 'banni',
    };

    return labels[status] ?? status;
  }

  private resolveRestrictedUntil(dto: ModerateUserDto) {
    if (
      dto.status !== UserAccountStatus.RESTRICTED &&
      dto.status !== UserAccountStatus.SUSPENDED
    ) {
      return undefined;
    }

    if (!dto.restrictedUntil) {
      return undefined;
    }

    const date = new Date(dto.restrictedUntil);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('La date de restriction est invalide.');
    }

    return date;
  }

  private getDefaultRestrictionReason(status: UserAccountStatus) {
    const reasons: Record<UserAccountStatus, string> = {
      [UserAccountStatus.ACTIVE]: 'Compte actif',
      [UserAccountStatus.WATCHLIST]: 'Compte placé sous surveillance',
      [UserAccountStatus.RESTRICTED]: 'Compte restreint par modération',
      [UserAccountStatus.SUSPENDED]: 'Compte suspendu temporairement',
      [UserAccountStatus.BANNED]: 'Compte banni de la plateforme',
    };

    return reasons[status];
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut modifier le statut d’un compte.',
      );
    }
  }

  private toSafeUser(user: UserEntity) {
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }
}